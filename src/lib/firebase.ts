import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Course, Language, ThemeMode, TargetGrade, ThemeTone } from '../types';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity validation required by Firebase guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}

const VALID_TONES: ThemeTone[] = ['sage', 'forest', 'mint', 'moss'];
const VALID_GRADES: TargetGrade[] = ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D'];

function sanitizeCourseId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  return cleaned || `course_${Date.now().toString(36)}`;
}

function sanitizeCoursePayload(course: Course, ownerId: string) {
  const themeTone: ThemeTone = VALID_TONES.includes(course.themeTone) ? course.themeTone : 'sage';
  const targetGrade: TargetGrade = VALID_GRADES.includes(course.targetGrade)
    ? course.targetGrade
    : 'A';

  return {
    ownerId: ownerId.slice(0, 128),
    code: (course.code || 'COURSE').trim().slice(0, 32),
    title: (course.title || 'Untitled Course').trim().slice(0, 160),
    instructor: (course.instructor || '').trim().slice(0, 120),
    semester: (course.semester || '').trim().slice(0, 64),
    credits: Math.max(0, Math.min(20, Number(course.credits) || 0)),
    themeTone,
    hasSyllabus: Boolean(course.hasSyllabus),
    targetGrade,
    timeline: (course.timeline || []).slice(0, 40),
    tasks: (course.tasks || []).slice(0, 100),
    gradeItems: (course.gradeItems || []).slice(0, 25),
    flashcards: (course.flashcards || []).slice(0, 80),
    quizzes: (course.quizzes || []).slice(0, 50),
    conceptNodes: (course.conceptNodes || []).slice(0, 60),
    sources: (course.sources || []).slice(0, 30),
  };
}

export async function ensureUserProfile(
  user: User,
  language: Language,
  theme: ThemeMode
): Promise<{ language: Language; theme: ThemeMode }> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ownerId: user.uid,
        displayName: (user.displayName || 'Student').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        language,
        theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { language, theme };
    }
    const data = snap.data();
    return {
      language: data.language === 'th' ? 'th' : 'en',
      theme: data.theme === 'dark' ? 'dark' : 'light',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveUserPreferences(
  uid: string,
  language: Language,
  theme: ThemeMode
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      language,
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchUserCourses(uid: string): Promise<Course[]> {
  const colPath = `users/${uid}/courses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'courses'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        code: String(data.code || ''),
        title: String(data.title || 'Untitled Course'),
        instructor: String(data.instructor || ''),
        semester: String(data.semester || ''),
        credits: Number(data.credits ?? 3),
        themeTone: VALID_TONES.includes(data.themeTone) ? data.themeTone : 'sage',
        hasSyllabus: Boolean(data.hasSyllabus),
        targetGrade: VALID_GRADES.includes(data.targetGrade) ? data.targetGrade : 'A',
        timeline: Array.isArray(data.timeline) ? data.timeline : [],
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        gradeItems: Array.isArray(data.gradeItems) ? data.gradeItems : [],
        flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
        quizzes: Array.isArray(data.quizzes) ? data.quizzes : [],
        conceptNodes: Array.isArray(data.conceptNodes) ? data.conceptNodes : [],
        sources: Array.isArray(data.sources) ? data.sources : [],
        isSample: false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function createCourseInFirestore(uid: string, course: Course): Promise<Course> {
  const safeId = sanitizeCourseId(course.id);
  const docPath = `users/${uid}/courses/${safeId}`;
  const sanitized = sanitizeCoursePayload(course, uid);
  try {
    await setDoc(doc(db, 'users', uid, 'courses', safeId), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...course,
      ...sanitized,
      id: safeId,
      isSample: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCourseTasksInFirestore(
  uid: string,
  courseId: string,
  tasks: Course['tasks']
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      tasks: tasks.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateCourseGradesInFirestore(
  uid: string,
  courseId: string,
  gradeItems: Course['gradeItems'],
  targetGrade: TargetGrade
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      gradeItems: gradeItems.slice(0, 25),
      targetGrade,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateCourseFlashcardsInFirestore(
  uid: string,
  courseId: string,
  flashcards: Course['flashcards']
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      flashcards: flashcards.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateCourseSyllabusInFirestore(
  uid: string,
  courseId: string,
  course: Course
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  const sanitized = sanitizeCoursePayload(course, uid);
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      code: sanitized.code,
      title: sanitized.title,
      instructor: sanitized.instructor,
      semester: sanitized.semester,
      credits: sanitized.credits,
      hasSyllabus: sanitized.hasSyllabus,
      timeline: sanitized.timeline,
      tasks: sanitized.tasks,
      gradeItems: sanitized.gradeItems,
      sources: sanitized.sources,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateCourseMaterialsInFirestore(
  uid: string,
  courseId: string,
  course: Course
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  const sanitized = sanitizeCoursePayload(course, uid);
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      flashcards: sanitized.flashcards,
      quizzes: sanitized.quizzes,
      conceptNodes: sanitized.conceptNodes,
      sources: sanitized.sources,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateCourseMetadataInFirestore(
  uid: string,
  courseId: string,
  meta: Pick<Course, 'code' | 'title' | 'instructor' | 'semester' | 'credits' | 'themeTone'>
): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  const themeTone: ThemeTone = VALID_TONES.includes(meta.themeTone) ? meta.themeTone : 'sage';
  try {
    await updateDoc(doc(db, 'users', uid, 'courses', courseId), {
      code: (meta.code || 'COURSE').trim().slice(0, 32),
      title: (meta.title || 'Untitled Course').trim().slice(0, 160),
      instructor: (meta.instructor || '').trim().slice(0, 120),
      semester: (meta.semester || '').trim().slice(0, 64),
      credits: Math.max(0, Math.min(20, Number(meta.credits) || 0)),
      themeTone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCourseFromFirestore(uid: string, courseId: string): Promise<void> {
  const docPath = `users/${uid}/courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
