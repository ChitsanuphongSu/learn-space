import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  ensureUserProfile,
  saveUserPreferences,
  fetchUserCourses,
  createCourseInFirestore,
  updateCourseTasksInFirestore,
  updateCourseGradesInFirestore,
  updateCourseFlashcardsInFirestore,
  updateCourseSyllabusInFirestore,
  updateCourseMaterialsInFirestore,
  updateCourseMetadataInFirestore,
  deleteCourseFromFirestore,
} from './lib/firebase';
import { getSampleCourses } from './data/sampleCourses';
import { t } from './i18n/translations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar, type HomeNavSection } from './components/TopBar';
import { WorkspaceToolbar, type SyncIndicatorState } from './components/WorkspaceToolbar';
import { HomeWorkspace } from './components/HomeWorkspace';
import { LandingPage } from './components/LandingPage';
import type { CourseMetadataUpdate } from './components/CourseDashboard';
import type { WizardMode } from './components/AddCourseWizard';

const CourseDashboard = lazy(() =>
  import('./components/CourseDashboard').then((m) => ({ default: m.CourseDashboard }))
);
const AddCourseWizard = lazy(() =>
  import('./components/AddCourseWizard').then((m) => ({ default: m.AddCourseWizard }))
);
import type {
  ConceptNode,
  Course,
  CourseTask,
  Flashcard,
  GradeItem,
  Language,
  QuizQuestion,
  TargetGrade,
  ThemeMode,
  TimelineEntry,
  WorkspaceTab,
} from './types';

const GUEST_COURSES_KEY = 'ls_guest_courses_v1';
const VALID_TABS = new Set<WorkspaceTab>([
  'overview',
  'timeline',
  'checklist',
  'grades',
  'practice',
  'canvas',
]);

function readUrlNavState(): {
  courseId: string | null;
  isSample: boolean;
  tab: WorkspaceTab;
} {
  if (typeof window === 'undefined') {
    return { courseId: null, isSample: false, tab: 'overview' };
  }
  const params = new URLSearchParams(window.location.search);
  const courseId = params.get('course')?.trim() || null;
  const isSample = params.get('sample') === '1';
  const rawTab = params.get('tab') as WorkspaceTab | null;
  const tab: WorkspaceTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'overview';
  return {
    courseId,
    isSample: courseId ? isSample : false,
    tab: courseId ? tab : 'overview',
  };
}

function writeUrlNavState(
  courseId: string | null,
  isSample: boolean,
  tab: WorkspaceTab,
  mode: 'push' | 'replace'
) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!courseId) {
    url.searchParams.delete('course');
    url.searchParams.delete('sample');
    url.searchParams.delete('tab');
  } else {
    url.searchParams.set('course', courseId);
    if (isSample) {
      url.searchParams.set('sample', '1');
    } else {
      url.searchParams.delete('sample');
    }
    if (tab !== 'overview') {
      url.searchParams.set('tab', tab);
    } else {
      url.searchParams.delete('tab');
    }
  }
  const nextRelative = `${url.pathname}${url.search}${url.hash}`;
  const currRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextRelative === currRelative) return;
  if (mode === 'push') {
    window.history.pushState(null, '', nextRelative);
  } else {
    window.history.replaceState(null, '', nextRelative);
  }
}

function loadGuestCourses(): Course[] {
  try {
    const raw = localStorage.getItem(GUEST_COURSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCourses(courses: Course[]) {
  try {
    localStorage.setItem(GUEST_COURSES_KEY, JSON.stringify(courses.slice(0, 20)));
  } catch {
    // Ignore storage quota issues
  }
}

function LearnSpaceApp() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('ls_lang');
    return saved === 'th' ? 'th' : 'en';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('ls_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const langRef = useRef<Language>(lang);
  const themeRef = useRef<ThemeMode>(theme);
  langRef.current = lang;
  themeRef.current = theme;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);

  const [initialNav] = useState(() => readUrlNavState());
  const [userCourses, setUserCourses] = useState<Course[]>(() => loadGuestCourses());
  const [sampleOverrides, setSampleOverrides] = useState<Record<string, Course>>({});
  const [activeCourseId, setActiveCourseId] = useState<string | null>(initialNav.courseId);
  const [activeIsSample, setActiveIsSample] = useState(initialNav.isSample);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialNav.tab);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeHomeSection, setActiveHomeSection] = useState<HomeNavSection>('workspace');
  const [syncState, setSyncState] = useState<SyncIndicatorState>('saved');
  const scrollSpyLockUntilRef = useRef<number>(0);

  const userCoursesRef = useRef<Course[]>(userCourses);
  userCoursesRef.current = userCourses;

  // Wizard modal state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<WizardMode>('create');
  const [wizardInitialFile, setWizardInitialFile] = useState<File | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{
    kind: 'ok' | 'err';
    text: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (
    text: string,
    kind: 'ok' | 'err' = 'ok',
    action?: { label: string; onClick: () => void }
  ) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ text, kind, action });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
      toastTimerRef.current = null;
    }, action || kind === 'err' ? 5500 : 3800);
  };

  const handleNotifyUndo = (text: string, onUndo: () => void) => {
    showToast(text, 'ok', {
      label: t(lang, 'undoBtn'),
      onClick: () => {
        onUndo();
        setToast(null);
      },
    });
  };

  // Debounced cloud write queue storing latest-state flush callbacks
  const pendingWritesRef = useRef<
    Record<
      string,
      {
        timerId: number;
        courseId: string;
        flush: () => Promise<void>;
      }
    >
  >({});

  const cancelPendingWritesForCourse = (courseId: string, onlyPrefixes?: string[]) => {
    for (const [key, entry] of Object.entries(pendingWritesRef.current)) {
      if (entry.courseId !== courseId) continue;
      if (onlyPrefixes && !onlyPrefixes.some((prefix) => key.startsWith(prefix))) continue;
      window.clearTimeout(entry.timerId);
      delete pendingWritesRef.current[key];
    }
    if (Object.keys(pendingWritesRef.current).length === 0) {
      setSyncState((prev) => (prev === 'saving' ? 'saved' : prev));
    }
  };

  const flushAllPendingWrites = (): Promise<PromiseSettledResult<void>[]> => {
    const entries = Object.entries(pendingWritesRef.current);
    if (entries.length === 0) return Promise.resolve([]);
    setSyncState('saving');
    const promises: Promise<void>[] = [];
    for (const [key, entry] of entries) {
      window.clearTimeout(entry.timerId);
      delete pendingWritesRef.current[key];
      promises.push(
        entry.flush().catch((err) => {
          console.error('Flushed cloud save failed:', err);
          setSyncState('error');
        })
      );
    }
    return Promise.allSettled(promises).then((res) => {
      if (Object.keys(pendingWritesRef.current).length === 0) {
        setSyncState((prev) => (prev === 'error' ? 'error' : 'saved'));
      }
      return res;
    });
  };

  // Apply light/dark theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('ls_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('ls_lang', lang);
  }, [lang]);

  // Persist guest-created courses to localStorage when signed out
  useEffect(() => {
    if (authReady && !user) {
      saveGuestCourses(userCourses.filter((c) => !c.isSample));
    }
  }, [authReady, user, userCourses]);

  // Flush pending cloud writes on tab hide / page unload / unmount
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushAllPendingWrites();
      }
    };
    const onPageHide = () => {
      void flushAllPendingWrites();
    };
    window.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      void flushAllPendingWrites();
    };
  }, []);

  // Sync browser Back / Forward navigation with workspace state
  useEffect(() => {
    const onPopState = () => {
      const nav = readUrlNavState();
      setActiveCourseId(nav.courseId);
      setActiveIsSample(nav.isSample);
      setActiveTab(nav.tab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen to Firebase Auth state, migrate any guest courses, and load cloud courses
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const prefs = await ensureUserProfile(nextUser, langRef.current, themeRef.current);
          setLang(prefs.language);
          setTheme(prefs.theme);

          // Migrate any guest courses saved in localStorage up to Firestore (only removing succeeded ones)
          const localGuests = loadGuestCourses();
          const migratedIds = new Set<string>();
          if (localGuests.length > 0) {
            for (const gc of localGuests) {
              try {
                await createCourseInFirestore(nextUser.uid, {
                  ...gc,
                  ownerId: nextUser.uid,
                  isSample: false,
                });
                migratedIds.add(gc.id);
              } catch (migErr) {
                console.error('Guest course migration failed:', migErr);
              }
            }
            if (migratedIds.size > 0) {
              const remaining = localGuests.filter((gc) => !migratedIds.has(gc.id));
              if (remaining.length === 0) {
                localStorage.removeItem(GUEST_COURSES_KEY);
              } else {
                saveGuestCourses(remaining);
              }
              showToast(t(prefs.language, 'guestSyncedToast', { count: migratedIds.size }));
            }
          }

          const loaded = await fetchUserCourses(nextUser.uid);
          userCoursesRef.current = loaded;
          setUserCourses(loaded);
        } catch (err) {
          console.error('Failed loading user workspace:', err);
          showToast(t(langRef.current, 'cloudLoadErrorToast'), 'err');
        } finally {
          setWorkspaceLoaded(true);
        }
      } else {
        const guests = loadGuestCourses();
        userCoursesRef.current = guests;
        setUserCourses(guests);
        setWorkspaceLoaded(true);
      }
    });
    return unsubscribe;
  }, []);

  const baseSamples = useMemo(() => getSampleCourses(lang), [lang]);
  const sampleCourses = useMemo(
    () => baseSamples.map((sc) => sampleOverrides[sc.id] || sc),
    [baseSamples, sampleOverrides]
  );

  const activeCourse = useMemo(() => {
    if (!activeCourseId) return null;
    if (activeIsSample) {
      return sampleCourses.find((c) => c.id === activeCourseId) || null;
    }
    return userCourses.find((c) => c.id === activeCourseId) || null;
  }, [activeCourseId, activeIsSample, sampleCourses, userCourses]);

  const navigateToCourse = (
    course: Course,
    tab: WorkspaceTab = 'overview',
    historyMode: 'push' | 'replace' = 'push'
  ) => {
    const isSample = Boolean(course.isSample);
    setActiveCourseId(course.id);
    setActiveIsSample(isSample);
    setActiveTab(tab);
    writeUrlNavState(course.id, isSample, tab, historyMode);
  };

  const navigateHome = (historyMode: 'push' | 'replace' = 'push') => {
    setActiveCourseId(null);
    setActiveIsSample(false);
    setActiveTab('overview');
    writeUrlNavState(null, false, 'overview', historyMode);
  };

  const handleChangeTab = (nextTab: WorkspaceTab) => {
    setActiveTab(nextTab);
    if (activeCourseId) {
      writeUrlNavState(activeCourseId, activeIsSample, nextTab, 'replace');
    }
  };

  // Validate deep-linked course URL once workspace courses have finished loading
  useEffect(() => {
    if (!workspaceLoaded || !activeCourseId || activeCourse) return;
    const matchingSample = sampleCourses.find((c) => c.id === activeCourseId);
    if (matchingSample) {
      setActiveIsSample(true);
      writeUrlNavState(matchingSample.id, true, activeTab, 'replace');
      return;
    }
    navigateHome('replace');
  }, [workspaceLoaded, activeCourseId, activeCourse, sampleCourses, activeTab]);

  const handleToggleLanguage = (next: Language) => {
    setLang(next);
    setSampleOverrides({});
    if (user) {
      void saveUserPreferences(user.uid, next, theme).catch(() => {});
    }
  };

  const handleToggleTheme = (next: ThemeMode) => {
    setTheme(next);
    if (user) {
      void saveUserPreferences(user.uid, lang, next).catch(() => {});
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg, 'err');
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await flushAllPendingWrites();
      await signOutUser();
      if (!activeIsSample) {
        navigateHome('replace');
      }
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const scheduleCloudWrite = (key: string, courseId: string, flush: () => Promise<void>) => {
    if (pendingWritesRef.current[key]) {
      window.clearTimeout(pendingWritesRef.current[key].timerId);
    }
    setSyncState('saving');
    const timerId = window.setTimeout(() => {
      delete pendingWritesRef.current[key];
      void flush()
        .then(() => {
          if (Object.keys(pendingWritesRef.current).length === 0) {
            setSyncState('saved');
          }
        })
        .catch((err) => {
          console.error('Debounced save failed:', err);
          setSyncState('error');
          showToast(t(langRef.current, 'cloudSaveErrorToast'), 'err');
        });
    }, 900);
    pendingWritesRef.current[key] = { timerId, courseId, flush };
  };

  const handleCreateCourse = async (newCourse: Course) => {
    if (user) {
      setSyncState('saving');
      try {
        const saved = await createCourseInFirestore(user.uid, newCourse);
        const next = [saved, ...userCoursesRef.current];
        userCoursesRef.current = next;
        setUserCourses(next);
        setSyncState('saved');
        navigateToCourse(saved, 'overview', 'push');
      } catch (err) {
        setSyncState('error');
        throw err;
      }
    } else {
      const next = [newCourse, ...userCoursesRef.current];
      userCoursesRef.current = next;
      setUserCourses(next);
      navigateToCourse(newCourse, 'overview', 'push');
    }
    showToast(t(lang, 'courseCreatedToast', { code: newCourse.code }));
  };

  const handleSaveSampleToAccount = async (sample: Course) => {
    let currentUser = user;
    if (!currentUser) {
      try {
        const res = await signInWithGoogle();
        currentUser = res.user;
        await ensureUserProfile(currentUser, langRef.current, themeRef.current);
      } catch {
        return;
      }
    }

    const cloned: Course = {
      ...sample,
      id: `course_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      ownerId: currentUser.uid,
      isSample: false,
    };
    const saved = await createCourseInFirestore(currentUser.uid, cloned);
    const next = [saved, ...userCoursesRef.current];
    userCoursesRef.current = next;
    setUserCourses(next);
    navigateToCourse(saved, activeIsSample ? activeTab : 'overview', 'push');
    showToast(t(lang, 'savedCopyToast'));
  };

  const handleDeleteCourse = async (courseId: string) => {
    cancelPendingWritesForCourse(courseId);
    const previousCourses = userCoursesRef.current;
    const deletedIndex = previousCourses.findIndex((c) => c.id === courseId);
    const deletedCourse = deletedIndex >= 0 ? previousCourses[deletedIndex] : null;
    const nextCourses = previousCourses.filter((c) => c.id !== courseId);
    userCoursesRef.current = nextCourses;
    setUserCourses(nextCourses);

    if (activeCourseId === courseId && !activeIsSample) {
      navigateHome('replace');
    }

    if (user) {
      setSyncState('saving');
      try {
        await deleteCourseFromFirestore(user.uid, courseId);
        setSyncState('saved');
      } catch (err) {
        console.error('Delete failed:', err);
        userCoursesRef.current = previousCourses;
        setUserCourses(previousCourses);
        setSyncState('error');
        showToast(t(langRef.current, 'cloudDeleteErrorToast'), 'err');
        return;
      }
    }

    if (deletedCourse) {
      const currentUid = user?.uid || null;
      handleNotifyUndo(
        t(langRef.current, 'courseDeletedUndoToast', {
          code: deletedCourse.code || deletedCourse.title,
        }),
        () => {
          const base = userCoursesRef.current.filter((c) => c.id !== deletedCourse.id);
          const restoredList = [...base];
          restoredList.splice(Math.min(deletedIndex, restoredList.length), 0, deletedCourse);
          userCoursesRef.current = restoredList;
          setUserCourses(restoredList);
          if (currentUid) {
            setSyncState('saving');
            void createCourseInFirestore(currentUid, deletedCourse)
              .then(() => setSyncState('saved'))
              .catch((restoreErr) => {
                console.error('Undo course restore failed:', restoreErr);
                setSyncState('error');
                showToast(t(langRef.current, 'cloudSaveErrorToast'), 'err');
              });
          }
        }
      );
    }
  };

  const mutateActiveCourse = (updater: (c: Course) => Course): Course | null => {
    if (!activeCourse) return null;
    if (activeIsSample) {
      const updated = updater(activeCourse);
      setSampleOverrides((prev) => ({ ...prev, [activeCourse.id]: updated }));
      return updated;
    }
    let updatedCourse: Course | null = null;
    const nextList = userCoursesRef.current.map((c) => {
      if (c.id === activeCourse.id) {
        updatedCourse = updater(c);
        return updatedCourse;
      }
      return c;
    });
    userCoursesRef.current = nextList;
    setUserCourses(nextList);
    return updatedCourse;
  };

  const handleUpdateTasks = (nextTasks: CourseTask[]) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({ ...c, tasks: nextTasks }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`tasks-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        await updateCourseTasksInFirestore(uid, courseId, latest.tasks);
      });
    }
  };

  const handleUpdateGrades = (nextItems: GradeItem[], nextTarget: TargetGrade) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({ ...c, gradeItems: nextItems, targetGrade: nextTarget }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`grades-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        await updateCourseGradesInFirestore(uid, courseId, latest.gradeItems, latest.targetGrade);
      });
    }
  };

  const handleUpdateFlashcards = (nextCards: Flashcard[]) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({ ...c, flashcards: nextCards }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`cards-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        await updateCourseFlashcardsInFirestore(uid, courseId, latest.flashcards);
      });
    }
  };

  const handleUpdateQuizzes = (nextQuizzes: QuizQuestion[]) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({ ...c, quizzes: nextQuizzes }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`materials-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        cancelPendingWritesForCourse(courseId, [`cards-${courseId}`]);
        await updateCourseMaterialsInFirestore(uid, courseId, latest);
      });
    }
  };

  const handleUpdateConceptNodes = (nextNodes: ConceptNode[]) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({ ...c, conceptNodes: nextNodes }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`materials-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        cancelPendingWritesForCourse(courseId, [`cards-${courseId}`]);
        await updateCourseMaterialsInFirestore(uid, courseId, latest);
      });
    }
  };

  const handleUpdateTimeline = (nextTimeline: TimelineEntry[]) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    mutateActiveCourse((c) => ({
      ...c,
      timeline: nextTimeline,
      hasSyllabus: c.hasSyllabus || nextTimeline.length > 0,
    }));
    if (user && !activeIsSample) {
      const uid = user.uid;
      scheduleCloudWrite(`timeline-${courseId}`, courseId, async () => {
        const latest = userCoursesRef.current.find((c) => c.id === courseId);
        if (!latest) return;
        // Syllabus branch writes latest tasks and gradeItems too, preventing stale overwrites
        cancelPendingWritesForCourse(courseId, [`tasks-${courseId}`, `grades-${courseId}`]);
        await updateCourseSyllabusInFirestore(uid, courseId, latest);
      });
    }
  };

  const handleUpdateMetadata = async (meta: CourseMetadataUpdate) => {
    if (!activeCourse) return;
    const courseId = activeCourse.id;
    const prevMeta: CourseMetadataUpdate = {
      code: activeCourse.code,
      title: activeCourse.title,
      instructor: activeCourse.instructor,
      semester: activeCourse.semester,
      credits: activeCourse.credits,
      themeTone: activeCourse.themeTone,
    };
    mutateActiveCourse((c) => ({ ...c, ...meta }));
    if (user && !activeIsSample) {
      setSyncState('saving');
      try {
        await updateCourseMetadataInFirestore(user.uid, courseId, meta);
        setSyncState('saved');
      } catch (err) {
        setSyncState('error');
        throw err;
      }
    }
    const uid = user && !activeIsSample ? user.uid : null;
    handleNotifyUndo(t(lang, 'courseUpdatedToast'), () => {
      mutateActiveCourse((c) => ({ ...c, ...prevMeta }));
      if (uid) {
        setSyncState('saving');
        void updateCourseMetadataInFirestore(uid, courseId, prevMeta)
          .then(() => setSyncState('saved'))
          .catch(() => setSyncState('error'));
      }
    });
  };

  const handleCompleteSyncSyllabus = async (merged: Course) => {
    const previousCourse = activeCourse;
    cancelPendingWritesForCourse(merged.id, [
      `timeline-${merged.id}`,
      `tasks-${merged.id}`,
      `grades-${merged.id}`,
    ]);
    mutateActiveCourse(() => merged);
    if (user && !activeIsSample) {
      setSyncState('saving');
      try {
        await updateCourseSyllabusInFirestore(user.uid, merged.id, merged);
        setSyncState('saved');
      } catch (err) {
        setSyncState('error');
        throw err;
      }
    }
    if (previousCourse) {
      const uid = user && !activeIsSample ? user.uid : null;
      handleNotifyUndo(t(lang, 'syllabusSyncedToast'), () => {
        mutateActiveCourse(() => previousCourse);
        if (uid) {
          setSyncState('saving');
          void updateCourseSyllabusInFirestore(uid, previousCourse.id, previousCourse)
            .then(() => setSyncState('saved'))
            .catch(() => setSyncState('error'));
        }
      });
    } else {
      showToast(t(lang, 'syllabusSyncedToast'));
    }
  };

  const handleCompleteAddMaterial = async (merged: Course) => {
    const previousCourse = activeCourse;
    cancelPendingWritesForCourse(merged.id, [`cards-${merged.id}`, `materials-${merged.id}`]);
    mutateActiveCourse(() => merged);
    if (user && !activeIsSample) {
      setSyncState('saving');
      try {
        await updateCourseMaterialsInFirestore(user.uid, merged.id, merged);
        setSyncState('saved');
      } catch (err) {
        setSyncState('error');
        throw err;
      }
    }
    if (previousCourse) {
      const uid = user && !activeIsSample ? user.uid : null;
      handleNotifyUndo(t(lang, 'materialsAddedToast'), () => {
        mutateActiveCourse(() => previousCourse);
        if (uid) {
          setSyncState('saving');
          void updateCourseMaterialsInFirestore(uid, previousCourse.id, previousCourse)
            .then(() => setSyncState('saved'))
            .catch(() => setSyncState('error'));
        }
      });
    } else {
      showToast(t(lang, 'materialsAddedToast'));
    }
  };

  const openWizard = (mode: WizardMode, file?: File | null) => {
    setWizardMode(mode);
    setWizardInitialFile(file || null);
    setWizardOpen(true);
  };

  const handleSelectNavSection = (section: HomeNavSection) => {
    setActiveHomeSection(section);
    scrollSpyLockUntilRef.current = Date.now() + 750;
    const sectionId =
      section === 'courses'
        ? 'my-courses'
        : section === 'roadmap'
        ? 'how-it-works'
        : 'workspace-top';

    const scrollTarget = () => {
      if (section === 'workspace') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }
    };

    if (activeCourseId) {
      navigateHome('push');
      window.setTimeout(scrollTarget, 70);
    } else {
      scrollTarget();
    }
  };

  const handleScrollSpyChange = (nextSection: HomeNavSection) => {
    if (Date.now() < scrollSpyLockUntilRef.current) return;
    setActiveHomeSection((prev) => (prev === nextSection ? prev : nextSection));
  };

  const isResolvingDeepLink = !workspaceLoaded && Boolean(activeCourseId) && !activeCourse;
  const showLandingPage =
    !user && userCourses.length === 0 && !activeCourse && !isResolvingDeepLink;

  return (
    <div className="min-h-screen bg-[#F5F8F6] dark:bg-[#111413] text-[#1C2621] dark:text-[#F1F5F3] transition-colors">
      {showLandingPage ? (
        <LandingPage
          lang={lang}
          theme={theme}
          authLoading={!authReady}
          sampleCourses={sampleCourses}
          onSignIn={handleSignIn}
          onSelectCourse={(course, initialTab) =>
            navigateToCourse(course, initialTab || 'overview', 'push')
          }
          onToggleLanguage={handleToggleLanguage}
          onToggleTheme={handleToggleTheme}
        />
      ) : (
        <>
          <TopBar
            lang={lang}
            activeCourseCode={activeCourse?.code || activeCourse?.title || null}
            activeSection={activeHomeSection}
            userCoursesCount={userCourses.length}
            onSelectSection={handleSelectNavSection}
            onOpenWizard={() => openWizard('create', null)}
          />

          <WorkspaceToolbar
            lang={lang}
            theme={theme}
            user={user}
            authLoading={!authReady}
            syncState={syncState}
            activeCourse={activeCourse}
            activeTab={activeTab}
            userCourses={userCourses}
            sampleCourses={sampleCourses}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectCourse={(course) => navigateToCourse(course, 'overview', 'push')}
            onChangeTab={handleChangeTab}
            onBackToHome={() => navigateHome('push')}
            onToggleLanguage={handleToggleLanguage}
            onToggleTheme={handleToggleTheme}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />

          {isResolvingDeepLink ? (
            <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-20 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 text-[#15803D] dark:text-[#86EFAC] animate-spin mb-3" />
              <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                {t(lang, 'loadingCourseWorkspace')}
              </p>
            </div>
          ) : activeCourse ? (
            <Suspense
              fallback={
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-20 flex flex-col items-center justify-center text-center">
                  <Loader2 className="w-6 h-6 text-[#15803D] dark:text-[#86EFAC] animate-spin mb-3" />
                  <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                    {t(lang, 'loadingCourseWorkspace')}
                  </p>
                </div>
              }
            >
              <CourseDashboard
                course={activeCourse}
                lang={lang}
                activeTab={activeTab}
                onChangeTab={handleChangeTab}
                onBack={() => navigateHome('push')}
                onUpdateTasks={handleUpdateTasks}
                onUpdateGrades={handleUpdateGrades}
                onUpdateFlashcards={handleUpdateFlashcards}
                onUpdateQuizzes={handleUpdateQuizzes}
                onUpdateConceptNodes={handleUpdateConceptNodes}
                onUpdateTimeline={handleUpdateTimeline}
                onUpdateMetadata={handleUpdateMetadata}
                onNotifyUndo={handleNotifyUndo}
                onNotifyToast={(msg, kind = 'ok') => showToast(msg, kind)}
                onOpenSyncSyllabus={() => openWizard('sync-syllabus', null)}
                onOpenAddMaterial={() => openWizard('add-material', null)}
                onSaveSampleToAccount={handleSaveSampleToAccount}
              />
            </Suspense>
          ) : (
            <HomeWorkspace
              lang={lang}
              user={user}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              userCourses={userCourses}
              sampleCourses={sampleCourses}
              onActiveSectionChange={handleScrollSpyChange}
              onSelectCourse={(course, initialTab) =>
                navigateToCourse(course, initialTab || 'overview', 'push')
              }
              onOpenWizard={(file) => openWizard('create', file)}
              onSaveSampleToAccount={handleSaveSampleToAccount}
              onDeleteCourse={handleDeleteCourse}
            />
          )}

          {wizardOpen && (
            <Suspense fallback={null}>
              <AddCourseWizard
                isOpen={wizardOpen}
                mode={wizardMode}
                lang={lang}
                isSignedIn={Boolean(user)}
                initialFile={wizardInitialFile}
                existingCourse={activeCourse}
                onClose={() => setWizardOpen(false)}
                onCompleteCreate={handleCreateCourse}
                onCompleteSyncSyllabus={handleCompleteSyncSyllabus}
                onCompleteAddMaterial={handleCompleteAddMaterial}
              />
            </Suspense>
          )}
        </>
      )}

      {/* Quiet Dismissible Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 left-5 sm:left-auto z-50 sm:max-w-sm bg-white dark:bg-[#1E2421] border border-[#DCE8E1] dark:border-[#2F3A34] rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm text-[#14261C] dark:text-[#F1F5F3]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-[#FCA5A5] shrink-0" />
            )}
            <span className="leading-snug">{toast.text}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {toast.action && (
              <button
                type="button"
                onClick={toast.action.onClick}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] hover:bg-[#ECFDF5] dark:hover:bg-[#192D23] transition-colors whitespace-nowrap"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={t(lang, 'dismissToast')}
              className="p-1 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:bg-[#F3F7F5] dark:hover:bg-[#29312D] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LearnSpaceApp />
    </ErrorBoundary>
  );
}
