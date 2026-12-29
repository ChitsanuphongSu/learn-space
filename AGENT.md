# AGENT.md — AI Coding Agent Handoff & Operating Guide

Read this file first before making any code changes in **LearnSpace**. It defines the non-negotiable architectural invariants, Firestore rules constraints, AI API contracts, UI guidelines, and verification workflow.

---

## 1. Quick Orientation

- **Runtime**: Single-server full-stack app (`server.ts` runs Express on port `3000`, mounting Vite middleware in dev and serving `dist/` in production).
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`). No client router library—navigation is state-driven (`activeCourseId` in `src/App.tsx`, `activeTab` in `src/components/CourseDashboard.tsx`).
- **AI Processing**: All Gemini calls live exclusively on the server in `server.ts` via `@google/genai` (`ai.interactions.create`). Never call Gemini from client code or expose `GEMINI_API_KEY`.
- **Persistence**: Firebase Auth (Google Sign-In) + Cloud Firestore (`src/lib/firebase.ts`), with `localStorage` fallback for guest users (`ls_guest_courses_v1`).

---

## 2. Critical Invariants (Do Not Break)

### A. Firestore Security Rules Are Strict & Action-Scoped
Before adding, renaming, or removing **any** field on `UserProfile` or `Course`, inspect `firestore.rules` and `firebase-blueprint.json`:
1. **Zero Shadow Fields**: `isValidCourse` and `isValidUserProfile` enforce both `keys().hasAll([...])` and `keys().hasOnly([...])`. Adding a new field in `src/lib/firebase.ts` without updating `firestore.rules` **and deploying rules** will cause `PERMISSION_DENIED`.
2. **Named Update Branches**: `courses/{courseId}` updates are only permitted if `affectedKeys()` matches one of the 6 explicitly allowed action branches in `firestore.rules` (lines 157–169):
   - Tasks only: `['tasks', 'updatedAt']`
   - Grades only: `['gradeItems', 'targetGrade', 'updatedAt']`
   - Flashcards only: `['flashcards', 'updatedAt']`
   - Syllabus / Timeline sync: `['code', 'title', 'instructor', 'semester', 'credits', 'hasSyllabus', 'timeline', 'tasks', 'gradeItems', 'sources', 'updatedAt']`
   - Study Materials sync: `['flashcards', 'quizzes', 'conceptNodes', 'sources', 'updatedAt']`
   - Course Metadata edit: `['code', 'title', 'instructor', 'semester', 'credits', 'themeTone', 'updatedAt']`
3. **Enum Constraints**:
   - `themeTone` MUST stay one of `'sage' | 'forest' | 'mint' | 'moss'` (UI labels/colors are mapped in `src/lib/courseTones.ts` so visual tones can evolve without breaking Firestore validation).
   - `targetGrade` MUST stay one of `'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D'`.
4. **Length & Array Bounds**: Always clamp strings and slice arrays in `src/lib/firebase.ts` and `server.ts` to stay within the caps defined in `docs/DATABASE.md`.
5. **Verified Email & Parent Profile**: Writes require `email_verified == true` and an existing `/users/{userId}` document. Always call `ensureUserProfile()` before creating courses.

### B. Gemini API Integration (`server.ts`)
- Model: `gemini-helium` via `ai.interactions.create` with `generation_config: { thinking_level: 'minimal' }`, `store: false`, and `response_format: { type: 'text', mime_type: 'application/json', schema }`.
- Keep `thinking_level: 'minimal'` unless a specific task requires deeper reasoning—higher thinking levels significantly increase syllabus parsing latency (>45s).
- Preserve `runStructuredInteraction()` retry logic for `503`, `429`, `ECONNRESET`, and `ETIMEDOUT`.
- Never return raw stack traces to the client; route all errors through `normalizeErrorResponse(err, language)`.

### C. Bilingual Parity (`th` & `en`)
- Every user-facing string MUST live in `src/i18n/translations.ts` under **both** `en` and `th` objects.
- Keep `en` and `th` key sets identical (`TranslationKey` is derived from `translations.en`).
- Use `t(lang, 'key', params)` for interpolation. Avoid hardcoded English-only or Thai-only copy in components.

### D. UI & Design System Rules
- **Theme**: Soft sage light canvas (`#F5F8F6`) and deep charcoal-green dark canvas (`#111413`). Use Tailwind dark variants (`dark:...`) powered by `@custom-variant dark (&:where(.dark, .dark *));`.
- **No Native Browser Dialogs**: Never use `window.alert`, `window.confirm`, or `window.open`. Use inline confirmations, modals, or the global dismissible Toast in `src/App.tsx`.
- **Clean Academic Aesthetic**:
  - Keep `TopBar` minimal (brand + section links + primary CTA). Put workspace controls in `WorkspaceToolbar`.
  - Avoid loud decorative badges/pills on static metadata and avoid thick `border-l-4` accent stripes.
  - Use `font-mono-num` or `tabular-nums` for scores, weights, percentages, week numbers, and counts.
  - Never add unsolicited AI chatbots or floating assistant widgets.

### E. State & Debounced Persistence
- Frequent edits (checklist toggles, grade sliders, timeline edits, flashcard mastery) update React state immediately and use `scheduleCloudWrite(key, fn)` (1000ms debounce in `src/App.tsx`) to conserve Firestore write quota.
- Sample courses (`course.isSample === true`) are editable in-session via `sampleOverrides` in `src/App.tsx`, and are NEVER written to Firestore until the user clicks "Save to my workspace".

---

## 3. Common Tasks Cheat Sheet

| Goal | Primary Files to Touch |
| --- | --- |
| Add a new UI string | `src/i18n/translations.ts` (both `en` & `th`) |
| Modify course card colors | `src/lib/courseTones.ts` (keep keys `sage`/`mint`/`forest`/`moss`) |
| Adjust AI extraction prompts or schemas | `server.ts` (`POST /api/analyze-syllabus` or `/api/analyze-material`) |
| Add/modify a study widget | `src/components/widgets/*`, wire in `src/components/CourseDashboard.tsx` |
| Add a new persisted field on `Course` | `src/types.ts` → `src/lib/firebase.ts` → `firestore.rules` → `firebase-blueprint.json` → deploy rules |
| Add a per-course client-only preference | `localStorage` (pattern: `ls_<feature>_<courseId>`, see `loadGradeScalePreset` in `GradeSimulatorWidget.tsx`) |

---

## 4. Verification Checklist Before Finishing Any Turn

1. Run TypeScript type check:
   ```bash
   npm run lint
   ```
2. Run production bundle build:
   ```bash
   npm run build
   ```
3. If `server.ts` was changed, restart the server and verify:
   ```bash
   curl -s http://localhost:3000/api/health
   # Expected: {"ok":true,"model":"gemini-helium"}
   ```
4. If `firestore.rules` was changed, audit against `security_spec.md` and deploy rules before testing cloud writes.
5. Verify both **Thai (`ไทย`)** and **English (`EN`)**, and both **Light** and **Dark** modes, plus mobile viewport responsiveness (`< 1024px`).

---

## 5. Files You Should Read Next

- Architecture & data flow: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- Backend API & AI schemas: [`docs/API.md`](./docs/API.md)
- Firestore schema & security rules: [`docs/DATABASE.md`](./docs/DATABASE.md)
- Design tokens & styling rules: [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)
- Current roadmap & next tasks: [`PLAN.md`](./PLAN.md)
