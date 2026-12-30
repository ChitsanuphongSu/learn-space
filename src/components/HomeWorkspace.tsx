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
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Course, CourseTask, Language, ThemeTone, TimelineEntry, WorkspaceTab } from '../types';
import { t } from '../i18n/translations';
import { getCourseToneStyle } from '../lib/courseTones';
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
  onSelectCourse: (course: Course, initialTab?: WorkspaceTab) => void;
  onOpenWizard: (initialFile?: File | null) => void;
  onSaveSampleToAccount: (course: Course) => Promise<void>;
  onDeleteCourse: (courseId: string) => Promise<void>;
}

function CourseCardMotif({ tone }: { tone: ThemeTone }) {
  const colors = getCourseToneStyle(tone);

  return (
    <div
      className={`h-24 w-full rounded-xl ${colors.bannerBg} overflow-hidden relative flex items-center justify-end`}
    >
      {tone === 'sage' && (
        /* Algorithmic Graph Constellation Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <path d="M26 70 L78 30 L138 56 L192 24 L218 64" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.45" />
          <path d="M78 30 L114 78 L192 24" fill="none" stroke={colors.stroke} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.35" />
          <circle cx="26" cy="70" r="4" fill={colors.stroke} fillOpacity="0.55" />
          <circle cx="78" cy="30" r="6" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.5" />
          <circle cx="138" cy="56" r="5" fill={colors.stroke} fillOpacity="0.6" />
          <circle cx="192" cy="24" r="8" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.5" />
          <circle cx="114" cy="78" r="3.5" fill={colors.stroke} fillOpacity="0.4" />
          <circle cx="218" cy="64" r="4" fill={colors.stroke} fillOpacity="0.45" />
          <line x1="20" y1="22" x2="54" y2="22" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.28" />
          <line x1="20" y1="32" x2="42" y2="32" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.2" />
        </svg>
      )}

      {tone === 'mint' && (
        /* Molecular Orbital & Helix Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <ellipse cx="176" cy="48" rx="44" ry="20" transform="rotate(-22 176 48)" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.42" />
          <ellipse cx="176" cy="48" rx="44" ry="20" transform="rotate(28 176 48)" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.34" />
          <circle cx="176" cy="48" r="14" fill={colors.fill} fillOpacity="0.72" />
          <circle cx="176" cy="48" r="5" fill={colors.stroke} fillOpacity="0.75" />
          <circle cx="138" cy="34" r="3.5" fill={colors.stroke} fillOpacity="0.55" />
          <circle cx="212" cy="64" r="3.5" fill={colors.stroke} fillOpacity="0.55" />
          <path d="M24 62 Q 52 34, 80 62 T 124 62" fill="none" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.35" />
        </svg>
      )}

      {tone === 'forest' && (
        /* Editorial Architectural Columns Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <rect x="132" y="42" width="18" height="44" rx="4" fill={colors.fill} fillOpacity="0.8" />
          <rect x="158" y="26" width="18" height="60" rx="4" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.45" />
          <rect x="184" y="16" width="18" height="70" rx="4" fill={colors.fill} fillOpacity="0.9" />
          <path d="M24 72 L78 52 L114 60 L166 28" fill="none" stroke={colors.stroke} strokeWidth="1.4" strokeOpacity="0.5" />
          <circle cx="78" cy="52" r="3.5" fill={colors.stroke} fillOpacity="0.6" />
          <circle cx="166" cy="28" r="4" fill={colors.stroke} fillOpacity="0.75" />
        </svg>
      )}

      {tone === 'moss' && (
        /* Geometric Compass Arcs Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <circle cx="184" cy="48" r="38" fill={colors.fill} fillOpacity="0.45" />
          <circle cx="184" cy="48" r="24" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.5" />
          <circle cx="184" cy="48" r="10" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeDasharray="3 3" strokeOpacity="0.55" />
          <path d="M24 76 A 64 64 0 0 1 116 24" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.4" />
          <line x1="24" y1="76" x2="184" y2="48" stroke={colors.stroke} strokeWidth="1" strokeOpacity="0.28" />
        </svg>
      )}
    </div>
  );
}

export function HomeWorkspace({
  lang,
  user,
  searchQuery,
  onClearSearch,
  userCourses,
  sampleCourses,
  onSelectCourse,
  onOpenWizard,
  onSaveSampleToAccount,
  onDeleteCourse,
}: HomeWorkspaceProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [savingSampleId, setSavingSampleId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [digestTab, setDigestTab] = useState<'deadlines' | 'tasks' | 'dueCards'>('deadlines');
  const [showSamplesForActiveUser, setShowSamplesForActiveUser] = useState(false);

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
    const isDeleting = confirmDeleteId === course.id;
    const toneStyle = getCourseToneStyle(course.themeTone);

    return (
      <article
        key={course.id}
        className="group ls-card-interactive bg-white dark:bg-[#1A1E1C] border border-[#DCE7E1] dark:border-[#2A322E] hover:border-[#86EFAC] dark:hover:border-[#3E634E] rounded-2xl p-5 shadow-[0_1px_3px_rgba(20,38,28,0.04)] flex flex-col justify-between"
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
                  <span>
                    0 {t(lang, 'tasksDone')}
                  </span>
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
          ) : isDeleting ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onDeleteCourse(course.id);
                  setConfirmDeleteId(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] transition-colors whitespace-nowrap"
              >
                {t(lang, 'deleteCourse')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-2 py-1 rounded-lg text-xs text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#252B28]"
              >
                {t(lang, 'cancelBtn')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteId(course.id)}
              aria-label={t(lang, 'deleteCourse')}
              className="p-2 rounded-lg text-[#73857C] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2E1B1B] transition-colors"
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
      {/* 3-State Top Section: Active Student Compact Strip | Signed-In Empty Welcome | Guest Landing Hero */}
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
            <span className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] whitespace-nowrap">
              {user ? t(lang, 'syncedAccount') : t(lang, 'guestPreview')}
            </span>
          </div>
        </section>
      ) : isSignedInEmpty ? (
        <section className="pt-8 pb-12 max-w-2xl mx-auto">
          <div className="text-center mb-6">
            <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] tracking-wide mb-2">
              {t(lang, 'syncedAccount')} · {t(lang, 'brand')}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3]">
              {t(lang, 'welcomeUserHeading', { name: userFirstName })}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#44564D] dark:text-[#A8B7AF] leading-relaxed">
              {t(lang, 'welcomeUserSubtitle')}
            </p>
          </div>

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
            className={`w-full rounded-2xl border-2 border-dashed p-8 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer ls-card-interactive ls-dot-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
              isDragging
                ? 'border-[#15803D] bg-[#E8F8EE] dark:bg-[#172B21]'
                : 'border-[#BFE3CE] dark:border-[#2F473A] bg-white dark:bg-[#1A1E1C] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] dark:bg-[#1E3A2C] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center mb-4 shadow-[0_1px_2px_rgba(20,38,28,0.06)]">
              <Upload className="w-5 h-5" />
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
              {t(lang, 'dropCardTitle')}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#4B5D54] dark:text-[#A3B2AA] max-w-md leading-relaxed">
              {t(lang, 'dropCardSubtitle')}
            </p>
            <span className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#15803D] text-white text-sm font-medium">
              <Upload className="w-4 h-4" />
              <span>{t(lang, 'newCourse')}</span>
            </span>
          </div>

          {sampleCourses.length > 0 && (
            <div
              id="sample-courses"
              className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-[#52645B] dark:text-[#A3B2AA] scroll-mt-20"
            >
              <span>{t(lang, 'noFilesYetPrompt')}</span>
              {sampleCourses.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectCourse(sc, 'overview')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#1A1E1C] border border-[#DCE7E1] dark:border-[#2A322E] hover:border-[#15803D] dark:hover:border-[#86EFAC] font-medium text-[#14261C] dark:text-[#F1F5F3] transition-colors"
                >
                  <span className="font-mono-num text-[#15803D] dark:text-[#86EFAC]">
                    {sc.code}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="pt-7 pb-9 lg:pt-9 lg:pb-11 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] tracking-wide mb-2">
              {user ? t(lang, 'syncedAccount') : t(lang, 'guestPreview')} · {t(lang, 'brand')}
            </p>
            <h1
              className="text-3xl sm:text-4xl lg:text-[40px] font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] leading-[1.16] max-w-2xl"
              style={{ textWrap: 'balance' }}
            >
              {t(lang, 'heroTitle')}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#44564D] dark:text-[#A8B7AF] leading-relaxed max-w-xl">
              {t(lang, 'heroSubtitle')}
            </p>

            <ul className="mt-4 space-y-1.5 text-xs sm:text-sm text-[#374B40] dark:text-[#C5D3CB]">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                <span>{t(lang, 'heroBullet1')}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                <span>{t(lang, 'heroBullet2')}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                <span>{t(lang, 'heroBullet3')}</span>
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenWizard(null)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors shadow-[0_1px_2px_rgba(20,38,28,0.12)]"
              >
                <Upload className="w-4 h-4" />
                <span>{t(lang, 'newCourse')}</span>
              </button>
              {sampleCourses[0] && (
                <button
                  type="button"
                  onClick={() => onSelectCourse(sampleCourses[0], 'overview')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#CFE0D7] dark:border-[#2E3A34] hover:border-[#15803D] dark:hover:border-[#86EFAC] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] transition-colors"
                >
                  <span>{t(lang, 'trySampleBtn')}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex">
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
              className={`w-full rounded-2xl border-2 border-dashed p-7 flex flex-col items-center justify-center text-center cursor-pointer ls-card-interactive ls-dot-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                isDragging
                  ? 'border-[#15803D] bg-[#E8F8EE] dark:bg-[#172B21]'
                  : 'border-[#BFE3CE] dark:border-[#2F473A] bg-white dark:bg-[#1A1E1C] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] dark:bg-[#1E3A2C] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center mb-3.5 shadow-[0_1px_2px_rgba(20,38,28,0.06)]">
                <Upload className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                {t(lang, 'dropCardTitle')}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#4B5D54] dark:text-[#A3B2AA] max-w-xs leading-relaxed">
                {t(lang, 'dropCardSubtitle')}
              </p>
            </div>
          </div>
        </section>
      )}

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
          {/* Cross-Course Academic Snapshot & Deadline Digest (only for real personal courses) */}
          {hasPersonalCourses && digestScopeCourses.length > 0 && (
            <section className="mb-12 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Projected GPA + Pending Workload Snapshot */}
              <div className="lg:col-span-4 bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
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

              {/* Right: Interactive Cross-Course Deadlines & Priority Tasks Feed */}
              <div className="lg:col-span-8 bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-5 flex flex-col justify-between shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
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

                                <div className="flex items-center gap-2 shrink-0">
                                  {entry.isExam && (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                                      <AlertCircle className="w-3.5 h-3.5" />
                                      <span className="hidden sm:inline">
                                        {t(lang, 'examLabel')}
                                      </span>
                                    </span>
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

          {/* Personal / Cloud Courses */}
          {(visibleUserCourses.length > 0 || (!normalizedQuery && hasPersonalCourses)) && (
            <section className="mb-12">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'yourCourses')}
                  </h2>
                  <span className="text-xs text-[#5B6B63] dark:text-[#A3B2AA] font-mono-num">
                    {visibleUserCourses.length}
                  </span>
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

              {visibleUserCourses.length > 0 && (
                <div
                  className={`grid grid-cols-1 md:grid-cols-2 ${
                    visibleUserCourses.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                  } gap-5`}
                >
                  {visibleUserCourses.map((course) => renderCourseCard(course, false))}
                </div>
              )}
            </section>
          )}

          {/* Sample University Courses & Guide:
              - Guest Landing (!user && !hasPersonalCourses): visible cleanly below Hero
              - Signed-In Empty (user && !hasPersonalCourses): compact pills already shown above (hidden here unless searching)
              - Active Student (hasPersonalCourses): collapsed into a quiet expandable drawer unless searching */}
          {hasPersonalCourses && !normalizedQuery ? (
            <section
              id="sample-courses"
              className="pt-8 border-t border-[#DFE8E3] dark:border-[#252C28] scroll-mt-20"
            >
              <button
                type="button"
                onClick={() => setShowSamplesForActiveUser((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#52645B] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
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
                <div className="mt-6 space-y-10">
                  {visibleSampleCourses.length > 0 && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
                        <h2 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                          {t(lang, 'sampleCourses')}
                        </h2>
                        <p className="text-xs text-[#52645B] dark:text-[#A3B2AA]">
                          {t(lang, 'sampleNote')}
                        </p>
                      </div>
                      <div
                        className={`grid grid-cols-1 md:grid-cols-2 ${
                          visibleSampleCourses.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                        } gap-5`}
                      >
                        {visibleSampleCourses.map((course) => renderCourseCard(course, true))}
                      </div>
                    </div>
                  )}

                  <div id="how-it-works" className="grid grid-cols-1 md:grid-cols-3 gap-5 scroll-mt-20">
                    <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                      <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'howStep1Title')}
                      </h3>
                      <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                        {t(lang, 'howStep1Desc')}
                      </p>
                    </div>
                    <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                      <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'howStep2Title')}
                      </h3>
                      <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                        {t(lang, 'howStep2Desc')}
                      </p>
                    </div>
                    <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                      <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'howStep3Title')}
                      </h3>
                      <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                        {t(lang, 'howStep3Desc')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <>
              {(!isSignedInEmpty || Boolean(normalizedQuery)) && visibleSampleCourses.length > 0 && (
                <section id="sample-courses" className="mb-14 scroll-mt-20">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-5">
                    <h2 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'sampleCourses')}
                    </h2>
                    <p className="text-xs text-[#52645B] dark:text-[#A3B2AA]">
                      {t(lang, 'sampleNote')}
                    </p>
                  </div>
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 ${
                      visibleSampleCourses.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                    } gap-5`}
                  >
                    {visibleSampleCourses.map((course) => renderCourseCard(course, true))}
                  </div>
                </section>
              )}

              {/* Clean Editorial 3-Step Guide */}
              <section
                id="how-it-works"
                className="pt-10 border-t border-[#DFE8E3] dark:border-[#252C28] scroll-mt-20"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                    <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'howStep1Title')}
                    </h3>
                    <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                      {t(lang, 'howStep1Desc')}
                    </p>
                  </div>
                  <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                    <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'howStep2Title')}
                    </h3>
                    <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                      {t(lang, 'howStep2Desc')}
                    </p>
                  </div>
                  <div className="bg-white/75 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-5">
                    <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'howStep3Title')}
                    </h3>
                    <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                      {t(lang, 'howStep3Desc')}
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
