# LearnSpace Backend API Reference

All backend routes are served by `server.ts` (Express 4 on port `3000`). Gemini API keys remain strictly server-side via `process.env.GEMINI_API_KEY`.

---

## Common Configuration

- **AI SDK**: `@google/genai` (`ai.interactions.create`)
- **Model**: `gemini-helium`
- **Generation Config**: `{ thinking_level: 'minimal' }`, `store: false`
- **Output Mode**: Strict structured JSON (`response_format: { type: 'text', mime_type: 'application/json', schema }`)
- **Upload Engine**: `multer.memoryStorage()` (files are never written to disk)
- **Allowed MIME Types**: `application/pdf`, `image/png`, `image/jpeg`, `image/jpg`, `image/webp`, `text/plain`
- **Upload Limits**: Max `18 MB` per file, max `5` files per request
- **Rate Limit**: Sliding window of `10` AI requests per minute per client IP (`429 RATE_LIMITED` with `Retry-After` & `RateLimit-*` headers)
- **Retry Policy**: Up to 3 attempts with exponential backoff (`900ms`, `1800ms`) on transient errors (`503`, `429`, `UNAVAILABLE`, `RESOURCE_EXHAUSTED`, `ECONNRESET`, `ETIMEDOUT`)

---

## 1. `GET /api/health`

Health and active model verification endpoint.

### Response (`200 OK`)
```json
{
  "ok": true,
  "model": "gemini-helium"
}
```

---

## 2. `POST /api/analyze-syllabus`

Extracts structured course metadata, weekly timeline, checklist tasks, and grading rubric components from an uploaded syllabus file (PDF/image/txt) and/or pasted syllabus text.

### Request (`multipart/form-data`)
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `file` | File | Conditional* | Single syllabus file (`<= 18 MB`) |
| `syllabusText` | string | Conditional* | Pasted syllabus text (clamped to 45,000 chars) |
| `language` | `'th' \| 'en'` | No | Defaults to `'en'`; controls output language & error messages |
| `courseCode` | string | No | Optional hint (max 32 chars) |
| `courseTitle` | string | No | Optional hint (max 160 chars) |

*\*At least one of `file` or `syllabusText` is required.*

### Response (`200 OK`)
```json
{
  "code": "CS301",
  "title": "Data Structures and Algorithms",
  "instructor": "Assoc. Prof. Dr. Somchai",
  "semester": "1/2026",
  "credits": 3,
  "timeline": [
    {
      "id": "wk-m4x9a-0",
      "week": 1,
      "topic": "Algorithm Analysis & Big-O",
      "details": "Asymptotic complexity and recurrence relations",
      "deadlineLabel": "",
      "isExam": false,
      "dueDate": "Week 1"
    }
  ],
  "tasks": [
    {
      "id": "task-m4x9a-0",
      "title": "Lab 1: Linked Lists & Stacks",
      "category": "lab",
      "dueLabel": "Week 3",
      "weightPercent": 10,
      "completed": false
    }
  ],
  "gradeItems": [
    {
      "id": "grade-m4x9a-0",
      "label": "Midterm Exam",
      "weight": 30,
      "currentScore": 75,
      "maxScore": 100,
      "locked": false
    }
  ],
  "sourceName": "CS301_Syllabus.pdf"
}
```

### Server-Side Sanitization Bounds
- `timeline`: max 40 items (`week` 1–30, `topic` <= 140 chars, `details` <= 280 chars, `deadlineLabel` <= 100 chars, `dueDate` <= 48 chars)
- `tasks`: max 100 items (`category` normalized to `assignment | exam | project | lab | reading`, `weightPercent` 0–100)
- `gradeItems`: max 25 items (`weight` 1–100, `currentScore` initialized to `75`, `maxScore` 1–1000, `locked: false`)

---

## 3. `POST /api/analyze-material`

Generates active-recall flashcards, 4-option conceptual quizzes, and a hierarchical 3-level concept map from lecture slides, whiteboard photos, or study notes.

### Request (`multipart/form-data`)
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `files` | File[] | Conditional* | Up to 5 files (`<= 18 MB` each) |
| `materialText` | string | Conditional* | Pasted notes (clamped to 35,000 chars) |
| `courseTitle` | string | No | Context title for accurate domain terminology |
| `language` | `'th' \| 'en'` | No | Defaults to `'en'` |

*\*At least one of `files` or `materialText` is required.*

### Response (`200 OK`)
```json
{
  "flashcards": [
    {
      "id": "fc-m4x9b-0",
      "front": "What is the worst-case time complexity of Quicksort?",
      "back": "O(n²) when pivot choices are unbalanced; O(n log n) on average.",
      "topic": "Sorting",
      "mastered": false
    }
  ],
  "quizzes": [
    {
      "id": "qz-m4x9b-0",
      "question": "Which data structure uses LIFO ordering?",
      "options": ["Queue", "Stack", "Heap", "Graph"],
      "correctIndex": 1,
      "explanation": "A stack pushes and pops from the same top end (Last-In, First-Out).",
      "topic": "Linear Structures"
    }
  ],
  "conceptNodes": [
    {
      "id": "cn-m4x9b-0",
      "parentId": "",
      "label": "Core Data Structures",
      "summary": "Foundational ways to organize and query data efficiently.",
      "keyPoints": ["Time vs space trade-offs", "Contiguous vs linked memory"],
      "level": 0
    }
  ],
  "sourceNames": [
    { "name": "Lecture04_Trees.pdf", "type": "slide" }
  ]
}
```

### Server-Side Sanitization Bounds
- `flashcards`: max 30 per batch (`front` <= 240 chars, `back` <= 480 chars, `topic` <= 80 chars)
- `quizzes`: max 20 per batch (guaranteed 4 options per question, `correctIndex` clamped `0..3`)
- `conceptNodes`: max 30 per batch; IDs are remapped with a unique batch prefix (`cn-<timestamp>-<idx>`) so merging multiple study materials into the same course never collides node IDs or corrupts `parentId` references.

---

## 3.5. `POST /api/generate-quiz`

Generates up to 5 additional distinct 4-option multiple-choice questions from existing course context, optionally targeting weak/missed quiz topics.

### Request (`application/json`)
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `courseTitle` | string | Conditional* | Course title (max 160 chars) |
| `contextSummary` | string | Conditional* | Summary of concept nodes, flashcards, and timeline (clamped to 18,000 chars) |
| `focusTopics` | string[] | No | Up to 6 weak/missed topic labels |
| `existingQuestions` | string[] | No | Up to 30 existing question stems to prevent duplicates |
| `count` | number | No | `1` to `5` (defaults to `5`) |
| `language` | `'th' \| 'en'` | No | Defaults to `'en'` |

*\*At least one of `courseTitle` or `contextSummary` is required.*

### Response (`200 OK`)
```json
{
  "quizzes": [
    {
      "id": "qz-m5a1c-0",
      "question": "Why does Bellman-Ford relax edges V-1 times?",
      "options": ["...", "...", "...", "..."],
      "correctIndex": 1,
      "explanation": "Any simple shortest path in a V-vertex graph contains at most V-1 edges.",
      "topic": "Shortest Paths"
    }
  ]
}
```

---

## 4. Error Response Contract

All endpoints return bilingual error messages matching the request `language`:

```json
{
  "error": "Human-readable message in Thai or English",
  "code": "ERROR_CODE"
}
```

| HTTP Status | `code` | Cause |
| --- | --- | --- |
| `400` | `UPLOAD_ERROR` | Unsupported MIME type or file > 18 MB |
| `400` | `NO_INPUT` | Neither file nor text payload provided |
| `403` | `API_KEY_INVALID` | Invalid or unauthorized `GEMINI_API_KEY` |
| `429` | `RATE_LIMITED` | Upstream Gemini quota/rate limit reached |
| `500` | `MISSING_API_KEY` | `GEMINI_API_KEY` missing from server environment |
| `500` | `ANALYSIS_FAILED` | Malformed model output or unexpected server error |
| `503` | `MODEL_OVERLOADED` | Upstream model temporarily unavailable after retries |
