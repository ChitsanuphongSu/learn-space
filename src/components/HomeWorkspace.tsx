import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Upload,
  ArrowUpRight,
  Trash2,
  BookmarkPlus,
  Check,
  Calendar,
  AlertCircle,
  ListChecks,
  GraduationCap,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Course, CourseTask, Language, TimelineEntry, WorkspaceTab } from '../types';
import { t } from '../i18n/translations';
import { getCourseToneStyle } from '../lib/courseTones';
import { CourseCardMotif } from './CourseCardMotif';
import { ConfirmDialog } from './ConfirmDialog';
import { FeatureRoadmap } from './FeatureRoadmap';
import type { HomeNavSection } from './TopBar';
import {
  computeLetterGrade,
  computeWeightedTotal,
  loadGradeScalePreset,
} from '../lib/gradeMath';
import { isCardDueForReview } from '../lib/spacedRepetition';
import {
  computeDateCountdown,
  formatCountdownLabel,
  getCountdownTextClass,
} from '../lib/dateUtils';

const LETTER_GPA_POINTS: Record<string, number> = {
  A: 4.0,
  'B+': 3.5,
  B: 3.0,
  'C+': 2.5,
  C: 2.0,
  'D+': 1.5,
  D: 1.0,
  F: 0.0,
};

interface HomeWorkspaceProps {
  lang: Language;
  user: User | null;
  searchQuery: string;
  onClearSearch: () => void;
  userCourses: Course[];
  sampleCourses: Course[];
  onActiveSectionChange?: (section: HomeNavSection) => void;
  onSelectCourse: (course: Course, initialTab?: WorkspaceTab) => void;
  onOpenWizard: (initialFile?: File | null) => void;
  onSaveSampleToAccount: (course: Course) => Promise<void>;
  onDeleteCourse: (courseId: string) => Promise<void>;
}

export function HomeWorkspace({
  lang,
  user,
  searchQuery,
  onClearSearch,
  userCourses,
  sampleCourses,
  onActiveSectionChange,
  onSelectCourse,
  onOpenWizard,
  onSaveSampleToAccount,
  onDeleteCourse,
}: HomeWorkspaceProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [savingSampleId, setSavingSampleId] = useState<string | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [digestTab, setDigestTab] = useState<'deadlines' | 'tasks' | 'dueCards'>('deadlines');
  const [showSamplesForActiveUser, setShowSamplesForActiveUser] = useState(false);

  // Scroll-Spy for TopBar section tracking (#workspace-top, #my-courses, #how-it-works)
  useEffect(() => {
    if (!onActiveSectionChange) return;
    let rafId: number | null = null;

    const evaluateScrollPosition = () => {
      const roadmapEl = document.getElementById('how-it-works');
      const coursesEl = document.getElementById('my-courses');
      const triggerY = 180;

      // Also detect if scrolled near very bottom of document
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60;

      if (roadmapEl && (roadmapEl.getBoundingClientRect().top <= triggerY || nearBottom)) {
        onActiveSectionChange('roadmap');
      } else if (coursesEl && coursesEl.getBoundingClientRect().top <= triggerY) {
        onActiveSectionChange('courses');
      } else {
        onActiveSectionChange('workspace');
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        evaluateScrollPosition();
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [onActiveSectionChange]);

  const uniqueSemesters = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    userCourses.forEach((c) => {
      const sem = (c.semester || '').trim();
      if (sem && !seen.has(sem)) {
        seen.add(sem);
        list.push(sem);
      }
    });
    return list;
  }, [userCourses]);

  useEffect(() => {
    if (selectedSemester !== 'all' && !uniqueSemesters.includes(selectedSemester)) {
      setSelectedSemester('all');
    }
  }, [selectedSemester, uniqueSemesters]);

  const isSampleAlreadySaved = (sample: Course) =>
    userCourses.some(
      (uc) =>
        uc.code.trim().toLowerCase() === sample.code.trim().toLowerCase() &&
        uc.title.trim().toLowerCase() === sample.title.trim().toLowerCase()
    );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filterCourse = (c: Course) => {
    if (!normalizedQuery) return true;
    return (
      c.title.toLowerCase().includes(normalizedQuery) ||
      c.code.toLowerCase().includes(normalizedQuery) ||
      c.instructor.toLowerCase().includes(normalizedQuery) ||
      c.semester.toLowerCase().includes(normalizedQuery)
    );
  };

  const semesterFilteredUserCourses = useMemo(() => {
    if (selectedSemester === 'all') return userCourses;
    return userCourses.filter((c) => (c.semester || '').trim() === selectedSemester);
  }, [userCourses, selectedSemester]);

  const visibleUserCourses = semesterFilteredUserCourses.filter(filterCourse);
  const visibleSampleCourses = sampleCourses.filter(filterCourse);
  const hasNoSearchMatches =
    Boolean(normalizedQuery) && visibleUserCourses.length === 0 && visibleSampleCourses.length === 0;
  const hasPersonalCourses = userCourses.length > 0;
  const isSignedInEmpty = Boolean(user) && !hasPersonalCourses;
  const userFirstName = (user?.displayName || user?.email?.split('@')[0] || 'Student')
    .trim()
    .split(/\s+/)[0];

  // Cross-course academic intelligence computes strictly from real personal courses (never mock data)
  const digestScopeCourses = hasPersonalCourses ? semesterFilteredUserCourses : [];

  const {
    projectedGpa,
    gradedCredits,
    upcomingDeadlines,
    pendingTasks,
    dueCardsByCourse,
    totalDueCards,
  } = useMemo(() => {
    let qualityPoints = 0;
    let creditsWithGrades = 0;
    const deadlines: Array<{ course: Course; entry: TimelineEntry }> = [];
    const tasks: Array<{ course: Course; task: CourseTask }> = [];
    const dueByCourse: Array<{ course: Course; dueCount: number }> = [];
    let dueSum = 0;

    digestScopeCourses.forEach((course) => {
      if (course.gradeItems.length > 0 && course.credits > 0) {
        const preset = loadGradeScalePreset(course.id);
        const totalScore = computeWeightedTotal(course.gradeItems);
        const letter = computeLetterGrade(totalScore, preset);
        const pts = LETTER_GPA_POINTS[letter] ?? 0;
        qualityPoints += pts * course.credits;
        creditsWithGrades += course.credits;
      }

      course.timeline.forEach((entry) => {
        if (entry.isExam || Boolean(entry.deadlineLabel)) {
          deadlines.push({ course, entry });
        }
      });

      course.tasks.forEach((task) => {
        if (!task.completed) {
          tasks.push({ course, task });
        }
      });

      const courseDue = course.flashcards.filter((fc) => isCardDueForReview(fc)).length;
      if (courseDue > 0) {
        dueByCourse.push({ course, dueCount: courseDue });
        dueSum += courseDue;
      }
    });

    deadlines.sort((a, b) => {
      if (a.entry.week !== b.entry.week) return a.entry.week - b.entry.week;
      if (a.entry.isExam !== b.entry.isExam) return a.entry.isExam ? -1 : 1;
      return 0;
    });

    tasks.sort((a, b) => (b.task.weightPercent || 0) - (a.task.weightPercent || 0));
    dueByCourse.sort((a, b) => b.dueCount - a.dueCount);

    return {
      projectedGpa: creditsWithGrades > 0 ? qualityPoints / creditsWithGrades : null,
      gradedCredits: creditsWithGrades,
      upcomingDeadlines: deadlines,
      pendingTasks: tasks,
      dueCardsByCourse: dueByCourse,
      totalDueCards: dueSum,
    };
  }, [digestScopeCourses]);

  const showGpaxLabel =
    hasPersonalCourses && selectedSemester === 'all' && uniqueSemesters.length > 1;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      onOpenWizard(dropped);
    }
  };

  const renderCourseCard = (course: Course, isSample: boolean) => {
    const completedTasks = course.tasks.filter((tk) => tk.completed).length;
    const totalTasks = course.tasks.length;
    const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const nextMilestone = [...course.timeline]
      .sort((a, b) => a.week - b.week)
      .find((w) => w.isExam || Boolean(w.deadlineLabel));
    const toneStyle = getCourseToneStyle(course.themeTone);

    return (
      <article
        key={course.id}
        className="group ls-card-interactive bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] hover:border-[#15803D] dark:hover:border-[#86EFAC] rounded-2xl p-5 shadow-[0_1px_3px_rgba(20,38,28,0.04)] flex flex-col justify-between"
      >
        <div>
          <button
            type="button"
            onClick={() => onSelectCourse(course)}
            className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-xl"
          >
            <CourseCardMotif tone={course.themeTone} />

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5B6B63] dark:text-[#A3B2AA]">
                <span className={`font-mono-num font-semibold ${toneStyle.accentText}`}>
                  {course.code || 'COURSE'}
                </span>
                <span className="tabular-nums truncate">
                  {course.credits} {t(lang, 'credits')} · {course.semester || '2026'}
                </span>
              </div>

              <h3 className="mt-1.5 text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] group-hover:text-[#15803D] dark:group-hover:text-[#86EFAC] transition-colors line-clamp-2 leading-snug">
                {course.title}
              </h3>

              {course.instructor && (
                <p className="mt-1 text-xs text-[#5B6B63] dark:text-[#A3B2AA] truncate">
                  {course.instructor}
                </p>
              )}
            </div>
          </button>

          {/* Subtle task progress bar & upcoming milestone */}
          <div className="mt-4 pt-3.5 border-t border-[#EDF3EF] dark:border-[#252C28] space-y-2.5">
            {totalTasks > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#5B6B63] dark:text-[#A3B2AA] tabular-nums">
                  <span>
                    {completedTasks}/{totalTasks} {t(lang, 'tasksDone')}
                  </span>
                  <span className="font-mono-num">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E8F1EC] dark:bg-[#242B27] overflow-hidden">
                  <div
                    className="h-full bg-[#15803D] dark:bg-[#86EFAC] rounded-full transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6B63] dark:text-[#A3B2AA] tabular-nums">
              {totalTasks === 0 && (
                <>
                  <span>0 {t(lang, 'tasksDone')}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                {course.flashcards.length} {t(lang, 'cards')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {course.quizzes.length} {t(lang, 'quizzes')}
              </span>
            </div>

            {nextMilestone && (
              <div className="flex items-center gap-1.5 text-xs text-[#4B5B53] dark:text-[#B0BEB6] truncate">
                <Calendar className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                <span className="truncate">
                  {t(lang, 'nextUpLabel')}: {nextMilestone.deadlineLabel || nextMilestone.topic}
                  {nextMilestone.dueDate ? ` (${nextMilestone.dueDate})` : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectCourse(course)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline whitespace-nowrap"
          >
            <span>{t(lang, 'quickOpen')}</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>

          {isSample ? (
            (() => {
              const alreadySaved = isSampleAlreadySaved(course);
              return (
                <button
                  type="button"
                  disabled={savingSampleId === course.id || alreadySaved}
                  onClick={async () => {
                    setSavingSampleId(course.id);
                    try {
                      await onSaveSampleToAccount(course);
                    } finally {
                      setSavingSampleId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#374B40] dark:text-[#C8D6CE] hover:bg-[#ECFDF5] dark:hover:bg-[#222B26] transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  {alreadySaved ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                      <span>{t(lang, 'syncedAccount')}</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>{t(lang, 'saveToAccount')}</span>
                    </>
                  )}
                </button>
              );
            })()
          ) : (
            <button
              type="button"
              onClick={() => setCourseToDelete(course)}
              aria-label={t(lang, 'deleteCourse')}
              title={t(lang, 'deleteCourse')}
              className="p-2 rounded-lg text-[#73857C] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2E1B1B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 pb-20">
      {/* Zone 1 (#workspace-top): Active Student Compact Drop Strip | Editorial Asymmetric Signed-In Welcome */}
      <div id="workspace-top" className="scroll-mt-28">
        {hasPersonalCourses ? (
          <section className="pt-5 pb-6">
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenWizard(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenWizard(null);
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`w-full rounded-2xl border border-dashed px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                isDragging
                  ? 'border-[#15803D] bg-[#E8F8EE] dark:bg-[#172B21]'
                  : 'border-[#BFE3CE] dark:border-[#2F473A] bg-white dark:bg-[#1A1E1C] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] dark:bg-[#1E3A2C] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] truncate">
                    {t(lang, 'compactDropTitle')}
                  </p>
                  <p className="text-xs text-[#5B6B63] dark:text-[#A3B2AA] truncate">
                    {t(lang, 'dropCardSubtitle')}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'newCourse')}</span>
              </span>
            </div>
          </section>
        ) : isSignedInEmpty ? (
          <section className="pt-7 pb-10">
            <div className="mb-6 space-y-2">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-mono-num font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
                  01 / {t(lang, 'navWorkspace')}
                </span>
                <span aria-hidden="true" className="w-6 h-px bg-[#BFD3C8] dark:bg-[#2F4037]" />
                <span className="text-[#4B5E54] dark:text-[#9BA8A1]">
                  {t(lang, 'syncedAccount')}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#14261C] dark:text-[#F1F5F3]">
                {t(lang, 'welcomeUserHeading', { name: userFirstName })}
              </h1>
              <p className="text-sm sm:text-base text-[#3E5047] dark:text-[#A8B7AF] max-w-2xl leading-relaxed">
                {t(lang, 'welcomeUserSubtitle')}
              </p>
            </div>

            {/* Asymmetric 12-Col Desk Setup (7-col Tactile Dropzone + 5-col Auto-Build Spec Ledger) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenWizard(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenWizard(null);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`lg:col-span-7 rounded-2xl border-2 border-dashed p-7 sm:p-9 flex flex-col items-center justify-center text-center cursor-pointer ls-card-interactive ls-dot-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                  isDragging
                    ? 'border-[#15803D] bg-[#E8F8EE] dark:bg-[#172B21]'
                    : 'border-[#B5DAC5] dark:border-[#2F4A3B] bg-white dark:bg-[#1A1E1C] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] dark:bg-[#1E3A2C] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center mb-4">
                  <Upload className="w-5 h-5" />
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'dropCardTitle')}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[#4B5D54] dark:text-[#A3B2AA] max-w-md leading-relaxed">
                  {t(lang, 'dropCardSubtitle')}
                </p>
                <span className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors">
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'newCourse')}</span>
                </span>
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3.5">
                  <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                    {t(lang, 'autoGeneratedPreviewTitle')}
                  </p>
                  <ul className="divide-y divide-[#E8F0EC] dark:divide-[#252C28] text-xs sm:text-sm">
                    <li className="py-2 first:pt-0 flex items-center justify-between gap-2">
                      <span className="text-[#14261C] dark:text-[#E7EFEA] font-medium">
                        {t(lang, 'tabTimeline')}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                        14 {t(lang, 'weeks')} · .ics
                      </span>
                    </li>
                    <li className="py-2 flex items-center justify-between gap-2">
                      <span className="text-[#14261C] dark:text-[#E7EFEA] font-medium">
                        {t(lang, 'tabGrades')}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                        What-If · GPAX
                      </span>
                    </li>
                    <li className="py-2 flex items-center justify-between gap-2">
                      <span className="text-[#14261C] dark:text-[#E7EFEA] font-medium">
                        {t(lang, 'tabPractice')}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                        SM-2 · AI +5
                      </span>
                    </li>
                    <li className="py-2 last:pb-0 flex items-center justify-between gap-2">
                      <span className="text-[#14261C] dark:text-[#E7EFEA] font-medium">
                        {t(lang, 'tabCanvas')}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                        Visual Map · .md
                      </span>
                    </li>
                  </ul>
                </div>

                {sampleCourses.length > 0 && (
                  <div className="pt-3.5 border-t border-[#E8F0EC] dark:border-[#252C28] flex flex-wrap items-center gap-2 text-xs text-[#4B5E54] dark:text-[#A3B2AA]">
                    <span>{t(lang, 'noFilesYetPrompt')}</span>
                    {sampleCourses.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onSelectCourse(sc, 'overview')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4F8F6] dark:bg-[#141816] border border-[#D5E2DB] dark:border-[#2B332F] hover:border-[#15803D] dark:hover:border-[#86EFAC] font-medium text-[#14261C] dark:text-[#F1F5F3] transition-colors"
                      >
                        <span className="font-mono-num text-[#15803D] dark:text-[#86EFAC]">
                          {sc.code}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {/* Cross-Course Academic Snapshot & Deadline Digest (only for real personal courses) */}
        {!hasNoSearchMatches && hasPersonalCourses && digestScopeCourses.length > 0 && (
          <section className="mb-12 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-4 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA]">
                    {t(lang, 'semesterOverviewTitle')}
                  </span>
                  {selectedSemester !== 'all' && (
                    <span className="text-[11px] font-medium text-[#15803D] dark:text-[#86EFAC] truncate max-w-[160px]">
                      {selectedSemester}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5B6B63] dark:text-[#A3B2AA]">
                      {t(lang, showGpaxLabel ? 'projectedGpaxLabel' : 'projectedGpaLabel')}
                    </p>
                    <p className="mt-1 font-mono-num text-3xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                      {projectedGpa !== null ? projectedGpa.toFixed(2) : '—'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#172820] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#5B6B63] dark:text-[#A3B2AA] tabular-nums">
                  {gradedCredits > 0
                    ? t(lang, 'gradedCreditsSub', { credits: gradedCredits })
                    : t(lang, 'noGradedCoursesSub')}
                </p>
              </div>

              <div className="pt-3.5 border-t border-[#EDF3EF] dark:border-[#252C28] grid grid-cols-3 gap-2.5">
                <div>
                  <p className="text-[11px] text-[#5B6B63] dark:text-[#A3B2AA] truncate">
                    {t(lang, 'upcomingExamsCountLabel')}
                  </p>
                  <p className="mt-0.5 font-mono-num text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {upcomingDeadlines.length}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5B6B63] dark:text-[#A3B2AA] truncate">
                    {t(lang, 'openTasksSummaryLabel')}
                  </p>
                  <p className="mt-0.5 font-mono-num text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {pendingTasks.length}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5B6B63] dark:text-[#A3B2AA] truncate">
                    {t(lang, 'dueCardsSummaryLabel')}
                  </p>
                  <p className="mt-0.5 font-mono-num text-lg font-semibold text-[#15803D] dark:text-[#86EFAC]">
                    {totalDueCards}
                  </p>
                </div>
                <p className="col-span-3 text-[11px] text-[#6B7E74] dark:text-[#8E9E96] tabular-nums">
                  {t(lang, 'acrossCoursesSub', { count: digestScopeCourses.length })}
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-5 flex flex-col justify-between shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
                  <h2 className="text-sm sm:text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'crossCourseDigestTitle')}
                  </h2>

                  <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center p-0.5 rounded-xl bg-[#EEF4F0] dark:bg-[#151817] border border-[#DCE6E0] dark:border-[#2B332F]">
                    <button
                      type="button"
                      onClick={() => setDigestTab('deadlines')}
                      className={`px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums text-center ${
                        digestTab === 'deadlines'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'digestExamsTab')} ({upcomingDeadlines.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigestTab('tasks')}
                      className={`px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums text-center ${
                        digestTab === 'tasks'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'digestTasksTab')} ({pendingTasks.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigestTab('dueCards')}
                      className={`px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums text-center ${
                        digestTab === 'dueCards'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'digestDueCardsTab')} ({totalDueCards})
                    </button>
                  </div>
                </div>

                {digestTab === 'deadlines' ? (
                  upcomingDeadlines.length === 0 ? (
                    <div className="py-8 text-center text-xs sm:text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                      {t(lang, 'noCrossDeadlines')}
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF3EF] dark:divide-[#252C28]">
                      {upcomingDeadlines.slice(0, 4).map(({ course, entry }) => {
                        const tone = getCourseToneStyle(course.themeTone);
                        const countdown = computeDateCountdown(
                          entry.dueDate || entry.deadlineLabel,
                          course.semester
                        );
                        return (
                          <li key={`${course.id}-${entry.id}`}>
                            <button
                              type="button"
                              aria-label={t(lang, 'openTimelineAria', {
                                code: course.code || course.title,
                              })}
                              onClick={() => onSelectCourse(course, 'timeline')}
                              className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-[#F5FAF7] dark:hover:bg-[#202724] transition-colors flex items-center justify-between gap-3 text-left"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <span
                                  className={`font-mono-num text-xs font-semibold shrink-0 mt-0.5 ${tone.accentText}`}
                                >
                                  {course.code || 'COURSE'}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                                    {entry.deadlineLabel || entry.topic}
                                  </p>
                                  <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums truncate">
                                    {t(lang, 'weekLabel')} {String(entry.week).padStart(2, '0')}
                                    {entry.dueDate ? ` · ${entry.dueDate}` : ''}
                                    {countdown && (
                                      <span
                                        className={`ml-1.5 font-medium ${getCountdownTextClass(countdown.urgency)}`}
                                      >
                                        · {formatCountdownLabel(countdown, lang)}
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {entry.isExam ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">{t(lang, 'examLabel')}</span>
                                  </span>
                                ) : (
                                  <Calendar className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                                )}
                                <ChevronRight className="w-4 h-4 text-[#73857C] dark:text-[#8E9E96]" />
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )
                ) : digestTab === 'tasks' ? (
                  pendingTasks.length === 0 ? (
                    <div className="py-8 text-center text-xs sm:text-sm text-[#15803D] dark:text-[#86EFAC]">
                      {t(lang, 'noCrossTasks')}
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF3EF] dark:divide-[#252C28]">
                      {pendingTasks.slice(0, 4).map(({ course, task }) => {
                        const tone = getCourseToneStyle(course.themeTone);
                        const countdown = computeDateCountdown(task.dueLabel, course.semester);
                        return (
                          <li key={`${course.id}-${task.id}`}>
                            <button
                              type="button"
                              aria-label={t(lang, 'openChecklistAria', {
                                code: course.code || course.title,
                              })}
                              onClick={() => onSelectCourse(course, 'checklist')}
                              className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-[#F5FAF7] dark:hover:bg-[#202724] transition-colors flex items-center justify-between gap-3 text-left"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <span
                                  className={`font-mono-num text-xs font-semibold shrink-0 mt-0.5 ${tone.accentText}`}
                                >
                                  {course.code || 'COURSE'}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                                    {task.title}
                                  </p>
                                  <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums truncate">
                                    {task.dueLabel}
                                    {task.weightPercent > 0
                                      ? ` · ${task.weightPercent}% ${t(lang, 'weightUnit')}`
                                      : ''}
                                    {countdown && (
                                      <span
                                        className={`ml-1.5 font-medium ${getCountdownTextClass(countdown.urgency)}`}
                                      >
                                        · {formatCountdownLabel(countdown, lang)}
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <ListChecks className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                                <ChevronRight className="w-4 h-4 text-[#73857C] dark:text-[#8E9E96]" />
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )
                ) : dueCardsByCourse.length === 0 ? (
                  <div className="py-8 text-center text-xs sm:text-sm text-[#15803D] dark:text-[#86EFAC]">
                    {t(lang, 'noCrossDueCards')}
                  </div>
                ) : (
                  <ul className="divide-y divide-[#EDF3EF] dark:divide-[#252C28]">
                    {dueCardsByCourse.slice(0, 4).map(({ course, dueCount }) => {
                      const tone = getCourseToneStyle(course.themeTone);
                      return (
                        <li key={`due-${course.id}`}>
                          <button
                            type="button"
                            aria-label={t(lang, 'openPracticeAria', {
                              code: course.code || course.title,
                            })}
                            onClick={() => onSelectCourse(course, 'practice')}
                            className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-[#F5FAF7] dark:hover:bg-[#202724] transition-colors flex items-center justify-between gap-3 text-left"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className={`font-mono-num text-xs font-semibold shrink-0 mt-0.5 ${tone.accentText}`}
                              >
                                {course.code || 'COURSE'}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                                  {course.title}
                                </p>
                                <p className="text-xs text-[#15803D] dark:text-[#86EFAC] tabular-nums">
                                  {t(lang, 'cardsDueCountLabel', { count: dueCount })}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Layers className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                              <ChevronRight className="w-4 h-4 text-[#73857C] dark:text-[#8E9E96]" />
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {hasNoSearchMatches ? (
        <section className="mb-16 bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-10 text-center">
          <Search className="w-6 h-6 text-[#6B7E74] dark:text-[#96A59D] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'noSearchResults')}
          </p>
          <button
            type="button"
            onClick={onClearSearch}
            className="mt-4 px-4 py-2 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
          >
            {t(lang, 'clearSearch')}
          </button>
        </section>
      ) : (
        <>
          {/* Zone 2 (#my-courses): Personal Courses Shelf (Always present so Navbar 'รายวิชาของฉัน' tracks accurately) */}
          <section
            id="my-courses"
            className="pt-8 pb-12 border-t border-[#D3E0D9] dark:border-[#242D29] scroll-mt-24"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="space-y-1">
                <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
                  02 / {t(lang, 'navMyCourses')}
                </p>
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'yourCourses')}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-[#E8F1EC] dark:bg-[#222926] text-xs text-[#3E5047] dark:text-[#A3B2AA] font-mono-num">
                    {visibleUserCourses.length}
                  </span>
                </div>
              </div>

              {/* Semester Filter Pills */}
              {uniqueSemesters.length > 0 && (
                <div
                  role="group"
                  aria-label={t(lang, 'semesterLabel')}
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSemester('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap tabular-nums border ${
                      selectedSemester === 'all'
                        ? 'bg-[#E7F7EE] dark:bg-[#1B2E24] border-[#A7F3D0] dark:border-[#2C4B3B] text-[#14532D] dark:text-[#A7F3D0]'
                        : 'bg-white dark:bg-[#1A1E1C] border-[#DFE8E3] dark:border-[#2A322E] text-[#4B5B53] dark:text-[#A3B2AA] hover:border-[#86EFAC]'
                    }`}
                  >
                    {t(lang, 'allSemesters')} ({userCourses.length})
                  </button>
                  {uniqueSemesters.map((sem) => {
                    const count = userCourses.filter(
                      (c) => (c.semester || '').trim() === sem
                    ).length;
                    const active = selectedSemester === sem;
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSelectedSemester(sem)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap tabular-nums border ${
                          active
                            ? 'bg-[#E7F7EE] dark:bg-[#1B2E24] border-[#A7F3D0] dark:border-[#2C4B3B] text-[#14532D] dark:text-[#A7F3D0]'
                            : 'bg-white dark:bg-[#1A1E1C] border-[#DFE8E3] dark:border-[#2A322E] text-[#4B5B53] dark:text-[#A3B2AA] hover:border-[#86EFAC]'
                        }`}
                      >
                        {sem} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {visibleUserCourses.length > 0 ? (
              <div
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  visibleUserCourses.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                } gap-5`}
              >
                {visibleUserCourses.map((course) => renderCourseCard(course, false))}
              </div>
            ) : (
              <div className="rounded-2xl bg-white/80 dark:bg-[#181C1A] border border-[#D8E4DD] dark:border-[#27302C] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <h3 className="text-sm sm:text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'emptyShelfTitle')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4B5E54] dark:text-[#A3B2AA] leading-relaxed">
                    {t(lang, 'emptyShelfDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenWizard(null)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'newCourse')}</span>
                </button>
              </div>
            )}

            {/* Quiet Expandable Sample Drawer when Student has courses (or searching samples) */}
            {Boolean(normalizedQuery) && visibleSampleCourses.length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#E5EEE9] dark:border-[#252C28]">
                <h3 className="text-sm font-semibold text-[#4B5E54] dark:text-[#A3B2AA] mb-4">
                  {t(lang, 'sampleCourses')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {visibleSampleCourses.map((course) => renderCourseCard(course, true))}
                </div>
              </div>
            )}

            {hasPersonalCourses && !normalizedQuery && visibleSampleCourses.length > 0 && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setShowSamplesForActiveUser((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#4B5E54] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
                >
                  {showSamplesForActiveUser ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {showSamplesForActiveUser
                      ? t(lang, 'hideSamplesDrawer')
                      : t(lang, 'showSamplesDrawer')}
                  </span>
                </button>

                {showSamplesForActiveUser && (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5">
                    {visibleSampleCourses.map((course) => renderCourseCard(course, true))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Zone 3 (#how-it-works): Bespoke Connected-Line Interactive Feature Roadmap */}
          <FeatureRoadmap
            lang={lang}
            userCourses={userCourses}
            sampleCourses={sampleCourses}
            onOpenWizard={() => onOpenWizard(null)}
            onSelectCourse={(course, tab) => onSelectCourse(course, tab)}
          />
        </>
      )}

      {/* Course Deletion Confirmation Dialog (with Undo reassurance) */}
      <ConfirmDialog
        isOpen={Boolean(courseToDelete)}
        title={t(lang, 'confirmDeleteCourseTitle', {
          title: courseToDelete?.title || '',
        })}
        description={t(lang, 'confirmDeleteCourseDesc', {
          code: courseToDelete?.code || 'COURSE',
        })}
        confirmLabel={t(lang, 'deleteCourse')}
        cancelLabel={t(lang, 'cancelBtn')}
        tone="danger"
        onCancel={() => setCourseToDelete(null)}
        onConfirm={async () => {
          if (!courseToDelete) return;
          const targetId = courseToDelete.id;
          setCourseToDelete(null);
          await onDeleteCourse(targetId);
        }}
      />
    </main>
  );
}
