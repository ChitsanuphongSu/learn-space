# LearnSpace Database & Persistence Reference

LearnSpace uses **Cloud Firestore** for authenticated users and **browser `localStorage`** for guest workspaces and lightweight client preferences.

See also: [`firebase-blueprint.json`](../firebase-blueprint.json), [`firestore.rules`](../firestore.rules), and [`security_spec.md`](../security_spec.md).

---

## 1. Firestore Collection Hierarchy

```text
/users/{userId}
  └── /courses/{courseId}
```

All other document paths are denied by the global catch-all rule (`match /{document=**} { allow read, write: if false; }`).

---

## 2. Document Schemas & Hard Limits

### `/users/{userId}` (`UserProfile`)
Strict key whitelist (`hasAll` + `hasOnly`):

| Field | Type | Validation / Cap |
| --- | --- | --- |
| `ownerId` | `string` | Immutable; must equal `request.auth.uid`, matches `^[a-zA-Z0-9_\-]+$`, max 128 chars |
| `displayName` | `string` | max 120 chars |
| `photoURL` | `string` | max 500 chars |
| `language` | `string` | `'th' \| 'en'` |
| `theme` | `string` | `'light' \| 'dark'` |
| `createdAt` | `timestamp` | Must equal `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Must equal `request.time` on create & update |

**Allowed Update Branches (`users/{userId}`)**:
1. Preferences: `['language', 'theme', 'updatedAt']`
2. Profile metadata: `['displayName', 'photoURL', 'updatedAt']`

### `/users/{userId}/courses/{courseId}` (`Course`)
Strict key whitelist (`hasAll` + `hasOnly`). Every read/write requires an existing parent `/users/{userId}` document (`hasValidParentProfile(userId)`).

| Field | Type | Validation / Cap |
| --- | --- | --- |
| `ownerId` | `string` | Immutable; must equal `request.auth.uid` |
| `code` | `string` | max 32 chars |
| `title` | `string` | 1–160 chars |
| `instructor` | `string` | max 120 chars |
| `semester` | `string` | max 64 chars |
| `credits` | `number` | `0` to `20` |
| `themeTone` | `string` | `'sage' \| 'forest' \| 'mint' \| 'moss'` |
| `hasSyllabus` | `boolean` | `true \| false` |
| `targetGrade` | `string` | `'A' \| 'B+' \| 'B' \| 'C+' \| 'C' \| 'D+' \| 'D'` |
| `timeline` | `list<map>` | max **40** entries (`TimelineEntry`) |
| `tasks` | `list<map>` | max **100** entries (`CourseTask`) |
| `gradeItems` | `list<map>` | max **25** entries (`GradeItem`) |
| `flashcards` | `list<map>` | max **80** entries (`Flashcard`) |
| `quizzes` | `list<map>` | max **50** entries (`QuizQuestion`) |
| `conceptNodes` | `list<map>` | max **60** entries (`ConceptNode`) |
| `sources` | `list<map>` | max **30** entries (`SourceDoc`) |
| `createdAt` | `timestamp` | Must equal `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Must equal `request.time` on create & update |

---

## 3. Allowed Course Update Action Branches

To prevent accidental overwrites or shadow-field injection, `firestore.rules` enforces that every `updateDoc` on `/users/{userId}/courses/{courseId}` only modifies keys from one of these 6 branches:

| Client Helper (`src/lib/firebase.ts`) | Allowed `affectedKeys()` |
| --- | --- |
| `updateCourseTasksInFirestore` | `['tasks', 'updatedAt']` |
| `updateCourseGradesInFirestore` | `['gradeItems', 'targetGrade', 'updatedAt']` |
| `updateCourseFlashcardsInFirestore` | `['flashcards', 'updatedAt']` |
| `updateCourseSyllabusInFirestore` *(also used for Timeline edits)* | `['code', 'title', 'instructor', 'semester', 'credits', 'hasSyllabus', 'timeline', 'tasks', 'gradeItems', 'sources', 'updatedAt']` |
| `updateCourseMaterialsInFirestore` | `['flashcards', 'quizzes', 'conceptNodes', 'sources', 'updatedAt']` |
| `updateCourseMetadataInFirestore` | `['code', 'title', 'instructor', 'semester', 'credits', 'themeTone', 'updatedAt']` |

> **Important for AI Agents**: If you add a new targeted update helper (e.g., updating only `quizzes` or `conceptNodes`), either pass it through `updateCourseMaterialsInFirestore` or add a new explicit `affectedKeys().hasOnly([...])` branch to `firestore.rules` and deploy the rules.

---

## 4. Browser `localStorage` Keys

| Key | Value Format | Scope / Purpose |
| --- | --- | --- |
| `ls_lang` | `'en' \| 'th'` | Active UI language (synced to Firestore when signed in) |
| `ls_theme` | `'light' \| 'dark'` | Active color theme (synced to Firestore when signed in) |
| `ls_guest_courses_v1` | JSON array of `Course[]` (max 20) | Offline/guest-created courses before Google Sign-In; auto-migrated on login |
| `ls_grade_scale_<courseId>` | `'standard80' \| 'strict85' \| 'intl90'` | Per-course grading scale preset shared by `GradeSimulatorWidget` & `CourseDashboard` Overview |
