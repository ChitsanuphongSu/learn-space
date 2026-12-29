# PLAN.md — LearnSpace Development Roadmap & Handoff Backlog

This document tracks what has been completed across the initial build and two full QA/UX refinement rounds, and outlines the prioritized next milestones for future development.

---

## 1. Completed Milestones

### Phase 1: Foundation, Auth & Database (Done)
- [x] React 19 + Vite 8 + Tailwind CSS v4 + Express (`server.ts`) full-stack architecture.
- [x] Firebase Authentication (Google Sign-In) & Cloud Firestore setup (`src/lib/firebase.ts`).
- [x] Hardened owner-isolated `firestore.rules` with zero-shadow-field validation, bounded arrays, and action-scoped updates (`security_spec.md`, `firebase-blueprint.json`).
- [x] Bilingual i18n framework (`th` / `en`) and Light / Dark theme switching with user preference persistence.
- [x] Guest preview mode (`localStorage`) with automatic partial-safe migration upon Google Sign-In.
- [x] Two rich bilingual sample courses (`CS301` & `BIO204`) pre-populated with all widgets.

### Phase 2: Multimodal AI Extraction Pipeline (Done)
- [x] Server-side Express endpoints `/api/analyze-syllabus` and `/api/analyze-material` with Multer in-memory upload validation (PDF, PNG, JPG, WEBP, TXT; max 18 MB/file, up to 5 files).
- [x] Migrated to `@google/genai` Interactions API (`gemini-helium`, `thinking_level: 'minimal'`, `store: false`, strict JSON `response_format`) reducing analysis latency from ~49s–60s+ to ~9s.
- [x] Exponential backoff retries for transient `503` / `429` errors and bilingual error normalization.
- [x] Cancelable 2-step `AddCourseWizard` (`AbortController`), live elapsed timer, 3-stage progress cues, and paste-text fallback.

### Phase 3: Core Interactive Widgets & Round 1 UX Polish (Done)
- [x] Unified `WorkspaceToolbar` with search (Home) or navigation (Course) + consistent theme/language/account controls.
- [x] Distinct pastel course tones (`sage`, `mint`, `forest`, `moss`) via `src/lib/courseTones.ts`.
- [x] Course Metadata editing modal (code, title, instructor, semester, credits, tone).
- [x] Editable Grade Simulator rubric (add/remove/rename/reweight items, filled slider track, direct `%` numeric input, lockable scores, target feasibility).
- [x] Auto-sizing 3D Flashcards (zero text clipping for long Thai/English answers) + Review-Only filter fix.
- [x] Concept Canvas with desktop side inspector + mobile bottom-sheet inspector (`< lg`).
- [x] Sticky mobile widget tab bar, localized `ErrorBoundary`, and dismissible global Toast.

### Phase 4: Round 2 Power-User & Usability Upgrades (Done)
- [x] **Quick Course Switcher** dropdown in `WorkspaceToolbar` (lists user courses + sample courses).
- [x] **Smarter Overview**: Sample Mode quiet banner, KPI progress bars, uncompleted-first Quick Checklist, and inline empty-state CTAs.
- [x] **Editable Timeline**: Visual vertical timeline rail with exam highlights, deadline filter empty state, and inline add/edit/delete weeks persisted to Firestore/localStorage.
- [x] **Upgraded Checklist**: Category filter, uncompleted-first sorting, inline task editing (title/category/due/weight), and **Undo Delete** via global Toast action.
- [x] **Grade Scale Presets**: Selectable `A ≥ 80%`, `A ≥ 85%`, `A ≥ 90%` per course, synced between Grade Simulator and Overview KPI.
- [x] **Supercharged Practice Deck**: Custom flashcard add/edit/delete, mobile touch swipe navigation, Quiz keyboard shortcuts (`1–4`, `Enter`), missed-question review summary, and **Retake Missed Only**.
- [x] **Concept Canvas Search**: Real-time filtering across node label/summary/keyPoints with ancestor path preservation and auto-expansion.

### Phase 5: Reliability, Cross-Course Intelligence & Active Study Engine (Done)
- [x] **Race-Free Cloud Sync & URL Navigation**: Synchronous `userCoursesRef` debounced writes with tab-hide/unload auto-flush, delete rollback, Sync Syllabus Merge-vs-Replace protection, and deep-linked `?course=...&tab=...` URL history support.
- [x] **RFC 5545 Calendar Export (`.ics`)**: Bilingual Thai (พ.ศ.) & English date parser, week-1 anchor inference, 1-day `VALARM` reminders, and `.ics` download popover in `TimelineWidget.tsx`.
- [x] **Home Cross-Course Intelligence**: Semester filter pills, live credit-weighted Projected GPA / GPAX (`4.0` scale), and interactive Cross-Course Deadlines & Priority Tasks digest with direct widget tab jump.
- [x] **Spaced Repetition (SM-2 Lite) & Study Streak**: `Again / Hard / Good / Easy` recall ratings with live interval previews, `Due Now` priority queue, keyboard shortcuts (`1–4`), and daily study streak badge.
- [x] **Quiz Customizer & AI `+5 Questions`**: Manual 4-option quiz add/edit/delete (with Undo) plus `/api/generate-quiz` targeting course context or missed quiz topics.
- [x] **Interactive Concept Canvas Editor & Markdown Export**: Add root/child topics, edit node summaries & takeaways, delete branches with Undo, and export clean `.md` study outlines.
- [x] **API Rate Limiting & Automated Unit Tests**: Per-IP sliding-window rate limiter on all AI endpoints (`429 RATE_LIMITED`) and `npm test` suite covering grade math, SM-2, `.ics`, Markdown export, rate limiting, i18n parity, and Firestore rules invariants.
- [x] **Code Splitting & PWA Offline Support**: `React.lazy` route/widget splitting + Vite vendor chunks (`vendor-firebase`, `vendor-react`, `vendor-icons`), Web App Manifest, Service Worker static caching, and Firestore `persistentLocalCache` for offline study.

---

## 2. Prioritized Next Backlog (For Next AI Agent)

### Priority 1 — High-Impact Student Workflows
1. **Calendar Export (`.ics`) for Timeline & Exam Dates**
   - *Goal*: Let students export course timeline deadlines and exams to Google Calendar / Apple Calendar.
   - *Scope*: Pure client-side `.ics` generator (`src/lib/icsExport.ts`) triggered by an "Export Calendar" button in `TimelineWidget.tsx`.
   - *Acceptance*: Generates RFC 5545 compliant VEVENT entries for dated/exam timeline items without backend changes.

2. **Spaced Repetition (SM-2 Lite) & Study Streak Tracking**
   - *Goal*: Evolve Flashcard `mastered: boolean` or add optional `nextReviewAt` / `confidence` (`hard | good | easy`) for smarter review queues.
   - *Scope*: Update `Flashcard` interface in `src/types.ts`, add confidence buttons on the card back face in `PracticeWidget.tsx`.
   - *Note*: Verify `firestore.rules` array item validation (currently checks `items[0] is map` + max 80 items, so adding extra keys inside flashcard objects works without breaking rules!).

3. **Quiz Question Customizer & AI "Generate More Questions"**
   - *Goal*: Allow students to edit/delete AI-generated quiz questions, add manual questions, or request 5 additional questions on a specific weak topic from existing course context.
   - *Scope*: Add inline quiz editor in `PracticeWidget.tsx`; optional `/api/generate-more-practice` endpoint in `server.ts`.
   - *Note*: Persisting manual quiz edits requires adding a `['quizzes', 'updatedAt']` branch to `firestore.rules` (or reusing `updateCourseMaterialsInFirestore`).

### Priority 2 — Cross-Course Intelligence & Organization
4. **Cross-Course Weekly Deadline Digest on Home Workspace**
   - *Goal*: Show a compact "Upcoming Across All Courses" strip on `HomeWorkspace.tsx` aggregating exams and uncompleted tasks across all active courses.
   - *Scope*: Pure frontend aggregation in `HomeWorkspace.tsx`, clicking an item jumps directly into that course's Timeline or Checklist tab.

5. **Semester Grouping & Archive Course**
   - *Goal*: Filter/group courses by `semester` on `HomeWorkspace.tsx` so students with 6+ courses across multiple terms stay organized.
   - *Scope*: Client-side semester filter pills derived from existing `course.semester` strings (zero Firestore schema changes required).

6. **Concept Canvas Interactive Editing & Export**
   - *Goal*: Allow students to add/edit/delete nodes on the Concept Canvas and export the concept outline as clean Markdown or printable study sheet.
   - *Scope*: Inline node editor in `ConceptCanvasWidget.tsx` + Markdown export helper.

### Priority 3 — Engineering Hardening & Testing
7. **Automated Unit & Integration Tests (Vitest + Playwright)**
   - *Goal*: Add unit tests for `computeWeightedTotal`, `computeLetterGrade`, `firestore.rules` (`firestore.rules.test.ts`), and E2E tests for core flows (sample course walkthrough, rubric editing, flashcard swipe/flip, checklist undo).
8. **Server Rate Limiting & Auth Verification on `/api/*`**
   - *Goal*: Add lightweight per-IP rate limiting (e.g., `express-rate-limit`) on `/api/analyze-syllabus` and `/api/analyze-material` to protect Gemini API quota in public deployments.
9. **PWA / Offline Study Support**
   - *Goal*: Add Web App Manifest + Service Worker caching static assets and Firestore offline persistence (`enableIndexedDbPersistence` / `persistentLocalCache`) so students can review flashcards on transit without internet.

---

## 3. Known Limitations & Technical Notes
- **Server-Side Storage**: Uploaded PDFs/images are processed in RAM (`multer.memoryStorage()`) and discarded immediately after Gemini extracts structured JSON; raw files are not stored in Cloud Storage (only metadata `SourceDoc` is stored).
- **Large Multi-Page PDFs**: Files up to 18 MB are accepted, but very large scanned PDFs (50+ pages) may take longer or hit model context limits; consider adding client-side page-range guidance or PDF size warnings if needed.
- **Grade Scale Preset Sync**: `scalePreset` (`standard80` / `strict85` / `intl90`) is currently stored per course in `localStorage` (`ls_grade_scale_<courseId>`) rather than Firestore to avoid schema churn. If cross-device sync for grading scales is requested later, add `gradeScale` to `Course`, `firebase-blueprint.json`, and `firestore.rules` together.
