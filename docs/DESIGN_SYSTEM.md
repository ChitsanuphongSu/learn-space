# LearnSpace Design System & UI Guidelines

LearnSpace is designed as a calm, eye-friendly academic workspace suitable for long study sessions in both Thai and English.

---

## 1. Color Palette (60 / 30 / 10 Rule)

### Light Mode (Default — Soft Sage Paper)
| Role | Hex | Usage |
| --- | --- | --- |
| Page Canvas | `#F5F8F6` | Root background (`App.tsx`) |
| Card Surface | `#FFFFFF` | Primary widget & course cards |
| Subtle Surface | `#F8FAF9` / `#EEF4F0` | Inputs, segmented control tracks, subtle hover surfaces |
| Border | `#DFE8E3` / `#E2EAE6` | Hairline 1px card & section dividers |
| Primary Text | `#14261C` / `#1C2621` | Headings and primary copy |
| Secondary Text | `#4B5B53` / `#5B6B63` | Descriptions, metadata, subtitles |
| Primary Accent | `#15803D` (hover `#166534`) | Primary CTAs, progress fills, active icons, sliders |
| Soft Accent Tint | `#ECFDF5` / `#E7F7EE` | Active tab fill, selected nodes, sample mode banner |
| Exam / Warning Accent | `#B45309` on `#FFFBEB`/65 | Exam week highlights & warnings |
| Destructive Accent | `#DC2626` on `#FEF2F2` | Delete hover states & incorrect quiz feedback |

### Dark Mode (Eye-Friendly Charcoal-Sage)
| Role | Hex | Usage |
| --- | --- | --- |
| Page Canvas | `#111413` | Root background |
| Card Surface | `#1A1E1C` / `#1B1E1D` | Primary widget & course cards |
| Subtle Surface | `#141716` / `#171B19` | Inputs and nested rows |
| Border | `#2A322E` / `#2B312E` | Hairline dark borders |
| Primary Text | `#F1F5F3` | Headings and primary copy |
| Secondary Text | `#9BA8A1` / `#A3B2AA` | Descriptions and metadata |
| Primary Accent | `#86EFAC` (text/slider) & `#15803D` (filled buttons) | High-contrast readable dark accents |
| Soft Accent Tint | `#17241D` / `#1B2E24` | Active navigation & selected states |

---

## 2. Course Card Tones (`src/lib/courseTones.ts`)

To preserve Firestore rule compatibility (`themeTone in ['sage', 'forest', 'mint', 'moss']`), the 4 Firestore keys are mapped to 4 distinct, calm pastel identities:

| Firestore Key | Display Label (EN / TH) | Accent Color (Light / Dark) |
| --- | --- | --- |
| `sage` | Sage Green / เขียวเซจ | `#15803D` / `#86EFAC` |
| `mint` | Mist Teal / ฟ้ามินต์ | `#0F766E` / `#5EEAD4` |
| `forest` | Warm Sand / ครีมอุ่น | `#B45309` / `#FCD34D` |
| `moss` | Soft Lavender / ม่วงพาสเทล | `#6D28D9` / `#C4B5FD` |

---

## 3. Typography (`index.html` & `src/index.css`)

- **Display / Headings (`--font-display`)**: `'Prompt', 'Plus Jakarta Sans', sans-serif`
- **Body (`--font-sans`)**: `'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif`
- **Numeric / Codes (`--font-mono` via `.font-mono-num`)**: `'IBM Plex Mono', monospace` with `font-variant-numeric: tabular-nums`

Always apply `font-mono-num` or `tabular-nums` to:
- Course codes (`CS301`), credit counts, week numbers (`01`, `02`)
- Percentages, grade weights, projected scores, quiz scores, and task counters

---

## 4. Layout & Responsive Conventions

- **Max Container Width**: `max-w-[1360px] mx-auto px-4 sm:px-6`
- **Header Hierarchy**:
  1. `TopBar` (`sticky top-0 z-30 h-16`): Strictly 3 zones — Brand (left), Section Links (center on desktop), Primary `+ New Course` CTA (right).
  2. `WorkspaceToolbar`: Contextual Search or Back + Course Switcher (left), Language + Theme + Google Account (right).
- **Course Dashboard (`CourseDashboard.tsx`)**:
  - Desktop (`>= lg`): 12-column grid — `lg:col-span-3` sticky sidebar + `lg:col-span-9` main stage.
  - Mobile (`< lg`): Compact course header + collapsible Info & Sources drawer + sticky horizontal scrollable widget tab bar (`sticky top-16 z-20`).
- **Concept Canvas Inspector**:
  - Desktop (`>= lg`): Persistent sticky right-side inspector (`lg:col-span-5`).
  - Mobile (`< lg`): Bottom sheet modal (`role="dialog"`, Escape & backdrop dismissible).

---

## 5. UX & Interaction Guardrails

1. **No Clipping on Bilingual Text**: Flashcards use a CSS Grid overlapping front/back layout (`col-start-1 row-start-1`) so cards grow smoothly with long Thai explanations instead of clipping inside a fixed height.
2. **Keyboard Accessibility**:
   - Modals and dropdowns close on `Escape` and outside click.
   - Flashcards support `Space` (flip), `ArrowLeft` / `ArrowRight` (navigate), plus touch swipe on mobile.
   - Quizzes support `1–4` (select option) and `Enter` (check / next question).
   - Global shortcuts ignore events when focus is inside `INPUT`, `TEXTAREA`, or `SELECT`.
3. **Reduced Motion**: `src/index.css` includes a `@media (prefers-reduced-motion: reduce)` rule disabling unnecessary animations and transitions.
4. **Custom Sliders**: `GradeSimulatorWidget` uses `.ls-slider` (supporting both WebKit and Firefox pseudo-elements) with a dynamic linear-gradient fill track and paired numeric `%` input for precision.
