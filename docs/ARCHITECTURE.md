# LearnSpace System Architecture

This document explains how LearnSpace's frontend, Express AI proxy, and Firebase persistence work together.

---

## 1. High-Level Architecture

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        Browser (React 19 SPA)                            │
│                                                                          │
│  App.tsx (Root State: Auth, Courses, Sample Overrides, Toast, Wizard)    │
│   ├── TopBar.tsx (3-zone header: Brand, Home Links, New Course CTA)      │
│   ├── WorkspaceToolbar.tsx (Search / Course Switcher, Lang, Theme, Auth) │
│   ├── HomeWorkspace.tsx (Course Grid, Dropzone, Sample Showcase)         │
│   ├── CourseDashboard.tsx (Sidebar / Sticky Mobile Tabs + 6 Stage Views) │
│   │     ├── Overview Stage (KPIs, Sample Banner, Deadlines, Quick Tasks) │
│   │     ├── TimelineWidget.tsx                                           │
│   │     ├── ChecklistWidget.tsx                                          │
│   │     ├── GradeSimulatorWidget.tsx                                     │
│   │     ├── PracticeWidget.tsx                                           │
│   │     └── ConceptCanvasWidget.tsx                                      │
│   └── AddCourseWizard.tsx (2-Step Upload/Paste + AbortController)        │
└───────────────┬─────────────────────────────────────────┬────────────────┘
                │ Multipart FormData (PDF/Img/Text)       │ Firebase SDK v13
                ▼                                         ▼
┌────────────────────────────────────┐   ┌─────────────────────────────────┐
│  Express Server (server.ts :3000)  │   │  Firebase Cloud Services        │
│  - Vite Middleware (dev)           │   │  - Google Auth (signInWithPopup)│
│  - Static dist/ (prod)             │   │  - Firestore DB                 │
│  - Multer memoryStorage (<= 18 MB) │   │    /users/{uid}                 │
│  - @google/genai Interactions API  │   │    /users/{uid}/courses/{id}    │
│    Model: gemini-helium            │   └─────────────────────────────────┘
│    thinking_level: minimal         │
│    Strict JSON response_format     │
└────────────────────────────────────┘
```

---

## 2. State Ownership & Data Flow

### Root State (`src/App.tsx`)
`LearnSpaceApp` (wrapped in `ErrorBoundary`) is the single source of truth for top-level application state:
- **Preferences**: `lang` (`'en' | 'th'`) and `theme` (`'light' | 'dark'`), initialized from `localStorage` and hydrated from `/users/{uid}` upon Google Sign-In.
- **Auth**: `user` and `authReady` driven by `onAuthStateChanged(auth, ...)`.
- **Courses**:
  - `userCourses`: Loaded from `localStorage` (`ls_guest_courses_v1`) when signed out, or from Firestore (`fetchUserCourses(uid)`) when signed in.
  - `sampleOverrides`: Ephemeral per-session edits to built-in sample courses (`src/data/sampleCourses.ts`). Cleared on language toggle so localized samples refresh cleanly.
- **Navigation**:
  - `activeCourseId` + `activeIsSample`: `null` renders `HomeWorkspace`; non-null renders `CourseDashboard`.
- **Global Toast**:
  - Supports `'ok' | 'err'` notifications plus an optional inline action button (used by `ChecklistWidget` for **Undo Delete**).

### Guest-to-Cloud Migration Flow
When an anonymous user creates courses locally and later signs in with Google:
1. `ensureUserProfile()` creates `/users/{uid}` if missing (required by `firestore.rules` parent profile check).
2. `loadGuestCourses()` reads `ls_guest_courses_v1`.
3. Each guest course is uploaded via `createCourseInFirestore(uid, ...)`.
4. Only successfully migrated course IDs are removed from `localStorage` (partial-failure safe—failed migrations remain locally and are not lost).
5. `fetchUserCourses(uid)` hydrates the unified cloud workspace and shows a confirmation toast.

### Debounced Cloud Writes
To prevent excessive Firestore writes during rapid interactions (dragging grade sliders, toggling multiple checkboxes, editing timeline items):
- `mutateActiveCourse()` applies optimistic UI updates immediately.
- `scheduleCloudWrite(key, fn)` debounces Firestore `updateDoc` calls by **1000ms** per `(action-type, courseId)` key.
- Structural writes (creating a course, deleting a course, syncing a syllabus via wizard, adding materials via wizard, editing course metadata) write immediately and await confirmation.

---

## 3. Wizard & AI Ingestion Flow (`AddCourseWizard.tsx`)

`AddCourseWizard` supports 3 modes via `WizardMode`:
1. `'create'`: 2-step flow (Step 1: Syllabus upload/paste or manual info → Step 2: Study materials upload/paste or skip).
2. `'sync-syllabus'`: Jumps straight to syllabus ingestion and merges `timeline`, `tasks`, `gradeItems`, and metadata into the active course.
3. `'add-material'`: Jumps straight to lecture slides/photos/notes ingestion and appends newly generated `flashcards`, `quizzes`, `conceptNodes`, and `sources` to the active course.

**Resilience Features**:
- Uses `AbortController` so students can cancel in-flight analysis at any moment.
- Displays a live elapsed-second counter (`{sec}s`) and 3 progressive status cues (`Reading` → `Structuring` → `Building widgets`).
- Enforces client-side 5-file batch limit with feedback notice before posting to Express.

---

## 4. Module Directory Reference

| File | Responsibility |
| --- | --- |
| `server.ts` | Express server, Multer upload validation, Gemini Interactions API proxy, Vite dev middleware / static prod server |
| `src/App.tsx` | Auth lifecycle, guest migration, debounced Firestore writes, root navigation, global Toast |
| `src/types.ts` | Core domain types (`Course`, `TimelineEntry`, `CourseTask`, `GradeItem`, `Flashcard`, `QuizQuestion`, `ConceptNode`, `SourceDoc`) |
| `src/lib/firebase.ts` | Firebase initialization, sanitization/clamping helpers, typed Firestore CRUD functions, structured error logging |
| `src/lib/courseTones.ts` | Maps the 4 Firestore-valid tone keys (`sage`, `mint`, `forest`, `moss`) to Tailwind classes and SVG strokes |
| `src/i18n/translations.ts` | Complete `en` and `th` string tables + `t(lang, key, params)` helper |
| `src/data/sampleCourses.ts` | Bilingual interactive sample courses (`CS301`, `BIO204`) |
| `src/components/TopBar.tsx` | Minimal 3-zone top navigation bar |
| `src/components/WorkspaceToolbar.tsx` | Contextual search (Home) / Back + Quick Course Switcher (Course) + Language / Theme / Auth |
| `src/components/HomeWorkspace.tsx` | Returning-user/hero header, drag-and-drop file launcher, user courses grid, sample courses grid |
| `src/components/CourseDashboard.tsx` | Course sidebar (desktop), sticky mobile widget tabs, Sample Mode banner, Overview stage, Edit Course modal |
| `src/components/ErrorBoundary.tsx` | Localized crash fallback with reload action |
