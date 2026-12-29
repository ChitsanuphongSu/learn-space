# LearnSpace — Interactive Study Workspace

**LearnSpace** is a bilingual (Thai & English) interactive study workspace for university students. Upload a course syllabus (มคอ. 3 / PDF / text) or lecture study materials (PDF slides, notes, or whiteboard photos), and LearnSpace transforms them into structured, interactive **Generative UI** widgets—Timeline Trackers, Task Checklists, Grade Simulators, Active-Recall Flashcards, Mini-Quizzes, and Hierarchical Concept Canvases.

---

## Key Features

### Course Workspace & Navigation
- **Bilingual UI (ไทย / EN)** with instant toggle and cloud preference sync.
- **Eye-Friendly Light & Dark Themes** built on a soft sage paper canvas (`#F5F8F6` light / `#111413` dark).
- **Guest Mode + Cloud Sync**: Explore 2 built-in interactive sample courses immediately, create courses locally in `localStorage`, or sign in with Google to sync everything to Firebase Firestore (with automatic local-to-cloud migration).
- **Quick Course Switcher** in the persistent workspace toolbar to jump between courses from any screen.
- **Add Course & Sync Wizard**: Drag-and-drop or paste text with live progress stages, elapsed timer, and cancelable AI analysis (`AbortController`).

### Interactive Study Widgets
1. **Course Overview**: KPI summary cards with progress bars, projected grade synced with your grading scale, upcoming exam/deadline feed, and uncompleted-first quick checklist.
2. **Timeline Tracker**: Visual vertical rail with exam-week highlights, deadline filtering, and inline add/edit/delete week entries.
3. **Actionable Checklist**: Status & category filters, uncompleted-first sorting, inline task editing (title, category, due label, weight %), and toast **Undo** on delete.
4. **What-If Grade Simulator**: Interactive score sliders + direct `%` input, lockable confirmed scores, live target-grade feasibility calculator, customizable grading rubric editor, and selectable grading scale presets (`A ≥ 80%`, `A ≥ 85%`, `A ≥ 90%`).
5. **Practice Deck (Flashcards & Mini-Quiz)**:
   - 3D auto-sizing flashcards with mobile swipe gestures, keyboard shortcuts (`Space`, `←`, `→`), review-only filter, shuffle, and custom card create/edit/delete.
   - Interactive multiple-choice quizzes with keyboard shortcuts (`1–4`, `Enter`), instant explanations, missed-question review, and **Retake Missed Only**.
6. **Concept Canvas**: Expandable hierarchical concept map with real-time search (preserving ancestor paths), desktop side inspector, and mobile bottom-sheet inspector.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React |
| Backend Server | Node.js, Express 4, Multer (in-memory upload), `tsx` |
| AI Engine | `@google/genai` (Interactions API — `gemini-helium`, structured JSON output) |
| Auth & Database | Firebase Authentication (Google Sign-In) + Cloud Firestore |
| Testing / Security | Firestore Security Rules (`firestore.rules`) + ESLint Security Rules plugin |

---

## Project Structure

```text
.
├── AGENT.md                  # AI Coding Agent operating rules & invariants
├── PLAN.md                   # Roadmap, completed milestones, and next backlog
├── README.md                 # Project overview & quickstart
├── docs/
│   ├── ARCHITECTURE.md       # System architecture, data flows & module map
│   ├── API.md                # Backend API endpoints, payloads & error contracts
│   ├── DATABASE.md           # Firestore schema, rules branches & localStorage keys
│   └── DESIGN_SYSTEM.md      # Palette, typography, tone tokens & UI guardrails
├── server.ts                 # Express server (Gemini API proxy + Vite/static host)
├── firestore.rules           # Production Firestore security rules
├── firebase-blueprint.json   # Canonical Firestore entity schema
├── security_spec.md          # Security invariants & adversarial test matrix
├── src/
│   ├── App.tsx               # Root state, Auth sync, Guest migration, Toast & routing
│   ├── types.ts              # Shared TypeScript domain interfaces
│   ├── index.css             # Tailwind v4 entry, fonts, 3D card & slider styles
│   ├── i18n/
│   │   └── translations.ts   # Complete EN & TH translation dictionary
│   ├── data/
│   │   └── sampleCourses.ts  # Built-in bilingual interactive sample courses
│   ├── lib/
│   │   ├── firebase.ts       # Firebase Auth + sanitized Firestore CRUD helpers
│   │   └── courseTones.ts    # 4 pastel course card theme mappings
│   └── components/
│       ├── TopBar.tsx
│       ├── WorkspaceToolbar.tsx
│       ├── HomeWorkspace.tsx
│       ├── CourseDashboard.tsx
│       ├── AddCourseWizard.tsx
│       ├── ErrorBoundary.tsx
│       └── widgets/
│           ├── TimelineWidget.tsx
│           ├── ChecklistWidget.tsx
│           ├── GradeSimulatorWidget.tsx
│           ├── PracticeWidget.tsx
│           └── ConceptCanvasWidget.tsx
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- A Gemini API key (`GEMINI_API_KEY`)
- A Firebase project configured in `firebase-applet-config.json` (with Google Auth + Firestore enabled)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your server secrets:

```bash
cp .env.example .env
```

Required variables:
- `GEMINI_API_KEY`: Server-side Gemini API key (never expose to the client bundle).
- `APP_URL`: Hosted application base URL (optional in local dev).
- `PORT`: Server port (defaults to `3000`).

### 3. Run Locally
```bash
npm run dev
```
The Express server mounts Vite middleware in development and listens on `http://localhost:3000`.

### 4. Type-Check & Production Build
```bash
npm run lint    # Runs tsc --noEmit
npm run build   # Builds client assets to dist/
NODE_ENV=production npm start
```

---

## Documentation Index

- **[AGENT.md](./AGENT.md)** — Start here if you are an AI coding agent working on this repository.
- **[PLAN.md](./PLAN.md)** — Implementation status and prioritized next tasks.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — End-to-end architecture and state flow.
- **[docs/API.md](./docs/API.md)** — Express endpoints and Gemini structured JSON schemas.
- **[docs/DATABASE.md](./docs/DATABASE.md)** — Firestore collections, write rules, and local storage.
- **[docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)** — Visual design tokens and UI conventions.
- **[security_spec.md](./security_spec.md)** — Security invariants and adversarial test cases.
