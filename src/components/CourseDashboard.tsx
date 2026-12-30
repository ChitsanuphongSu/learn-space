import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Calendar,
  ListChecks,
  Sliders,
  Layers,
  GitBranch,
  Upload,
  FileText,
  Image as ImageIcon,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  AlertCircle,
  Pencil,
  X,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import type {
  ConceptNode,
  Course,
  CourseTask,
  Flashcard,
  GradeItem,
  Language,
  QuizQuestion,
  TargetGrade,
  ThemeTone,
  TimelineEntry,
  WorkspaceTab,
} from '../types';
import { t } from '../i18n/translations';
import { COURSE_TONE_LIST, getCourseToneLabel, getCourseToneStyle } from '../lib/courseTones';
import { ConfirmDialog } from './ConfirmDialog';
import {
  type GradeScalePreset,
  computeLetterGrade,
  computeWeightedTotal,
  loadGradeScalePreset,
  saveGradeScalePreset,
} from '../lib/gradeMath';

const TimelineWidget = lazy(() =>
  import('./widgets/TimelineWidget').then((m) => ({ default: m.TimelineWidget }))
);
const ChecklistWidget = lazy(() =>
  import('./widgets/ChecklistWidget').then((m) => ({ default: m.ChecklistWidget }))
);
const GradeSimulatorWidget = lazy(() =>
  import('./widgets/GradeSimulatorWidget').then((m) => ({ default: m.GradeSimulatorWidget }))
);
const PracticeWidget = lazy(() =>
  import('./widgets/PracticeWidget').then((m) => ({ default: m.PracticeWidget }))
);
const ConceptCanvasWidget = lazy(() =>
  import('./widgets/ConceptCanvasWidget').then((m) => ({ default: m.ConceptCanvasWidget }))
);

export type CourseMetadataUpdate = Pick<
  Course,
  'code' | 'title' | 'instructor' | 'semester' | 'credits' | 'themeTone'
>;

interface CourseDashboardProps {
  course: Course;
  lang: Language;
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  onBack: () => void;
  onUpdateTasks: (tasks: CourseTask[]) => void;
  onUpdateGrades: (items: GradeItem[], target: TargetGrade) => void;
  onUpdateFlashcards: (cards: Flashcard[]) => void;
  onUpdateQuizzes: (quizzes: QuizQuestion[]) => void;
  onUpdateConceptNodes: (nodes: ConceptNode[]) => void;
  onUpdateTimeline: (timeline: TimelineEntry[]) => void;
  onUpdateMetadata: (meta: CourseMetadataUpdate) => Promise<void>;
  onNotifyUndo: (text: string, onUndo: () => void) => void;
  onNotifyToast?: (text: string, kind?: 'ok' | 'err') => void;
  onOpenSyncSyllabus: () => void;
  onOpenAddMaterial: () => void;
  onSaveSampleToAccount: (course: Course) => Promise<void>;
}

export function CourseDashboard({
  course,
  lang,
  activeTab,
  onChangeTab,
  onUpdateTasks,
  onUpdateGrades,
  onUpdateFlashcards,
  onUpdateQuizzes,
  onUpdateConceptNodes,
  onUpdateTimeline,
  onUpdateMetadata,
  onNotifyUndo,
  onNotifyToast,
  onOpenSyncSyllabus,
  onOpenAddMaterial,
  onSaveSampleToAccount,
}: CourseDashboardProps) {
  const setActiveTab = onChangeTab;
  const [savingSample, setSavingSample] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [scalePreset, setScalePreset] = useState<GradeScalePreset>(() =>
    loadGradeScalePreset(course.id)
  );

  useEffect(() => {
    const activeBtn = mobileTabRefs.current[activeTab];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  // Edit Course Metadata modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editCode, setEditCode] = useState(course.code);
  const [editTitle, setEditTitle] = useState(course.title);
  const [editInstructor, setEditInstructor] = useState(course.instructor);
  const [editSemester, setEditSemester] = useState(course.semester);
  const [editCredits, setEditCredits] = useState(String(course.credits));
  const [editTone, setEditTone] = useState<ThemeTone>(course.themeTone);
  const [savingMeta, setSavingMeta] = useState(false);
  const [confirmDiscardMeta, setConfirmDiscardMeta] = useState(false);

  const isEditMetaDirty =
    editCode !== course.code ||
    editTitle !== course.title ||
    editInstructor !== course.instructor ||
    editSemester !== course.semester ||
    editCredits !== String(course.credits) ||
    editTone !== course.themeTone;

  const requestCloseEditModal = () => {
    if (savingMeta) return;
    if (isEditMetaDirty) {
      setConfirmDiscardMeta(true);
    } else {
      setEditOpen(false);
    }
  };

  useEffect(() => {
    setEditCode(course.code);
    setEditTitle(course.title);
    setEditInstructor(course.instructor);
    setEditSemester(course.semester);
    setEditCredits(String(course.credits));
    setEditTone(course.themeTone);
    setConfirmDiscardMeta(false);
  }, [course]);

  useEffect(() => {
    if (!editOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingMeta && !confirmDiscardMeta) {
        if (isEditMetaDirty) {
          setConfirmDiscardMeta(true);
        } else {
          setEditOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editOpen, savingMeta, confirmDiscardMeta, isEditMetaDirty]);

  useEffect(() => {
    setScalePreset(loadGradeScalePreset(course.id));
  }, [course.id]);

  const handleChangeScalePreset = (next: GradeScalePreset) => {
    setScalePreset(next);
    saveGradeScalePreset(course.id, next);
  };

  const completedTasks = course.tasks.filter((tk) => tk.completed).length;
  const taskProgressPct =
    course.tasks.length > 0 ? Math.round((completedTasks / course.tasks.length) * 100) : 0;
  const masteredCards = course.flashcards.filter((fc) => fc.mastered).length;
  const cardProgressPct =
    course.flashcards.length > 0 ? Math.round((masteredCards / course.flashcards.length) * 100) : 0;
  const weightedTotal = computeWeightedTotal(course.gradeItems);
  const letterGrade =
    course.gradeItems.length > 0 ? computeLetterGrade(weightedTotal, scalePreset) : '—';
  const upcomingDeadlines = course.timeline
    .filter((item) => item.isExam || Boolean(item.deadlineLabel))
    .slice(0, 4);
  const overviewTasks = [
    ...course.tasks.filter((tk) => !tk.completed),
    ...course.tasks.filter((tk) => tk.completed),
  ].slice(0, 5);

  const tabsList: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: t(lang, 'tabOverview'), shortLabel: t(lang, 'tabOverviewShort'), icon: LayoutGrid },
    { id: 'timeline', label: t(lang, 'tabTimeline'), shortLabel: t(lang, 'tabTimelineShort'), icon: Calendar },
    { id: 'checklist', label: t(lang, 'tabChecklist'), shortLabel: t(lang, 'tabChecklistShort'), icon: ListChecks },
    { id: 'grades', label: t(lang, 'tabGrades'), shortLabel: t(lang, 'tabGradesShort'), icon: Sliders },
    { id: 'practice', label: t(lang, 'tabPractice'), shortLabel: t(lang, 'tabPracticeShort'), icon: Layers },
    { id: 'canvas', label: t(lang, 'tabCanvas'), shortLabel: t(lang, 'tabCanvasShort'), icon: GitBranch },
  ];

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = editTitle.trim().slice(0, 160);
    if (!trimmedTitle) return;
    setSavingMeta(true);
    try {
      await onUpdateMetadata({
        code: editCode.trim().slice(0, 32) || 'COURSE',
        title: trimmedTitle,
        instructor: editInstructor.trim().slice(0, 120),
        semester: editSemester.trim().slice(0, 64),
        credits: Math.max(0, Math.min(20, Number(editCredits) || 0)),
        themeTone: editTone,
      });
      setEditOpen(false);
    } finally {
      setSavingMeta(false);
    }
  };

  const navItemClass = (tab: WorkspaceTab) =>
    `w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[#E7F7EE] dark:bg-[#1B2E24] text-[#14532D] dark:text-[#A7F3D0]'
        : 'text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#F3F7F5] dark:hover:bg-[#1F2422] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
    }`;

  const renderSourcesCard = () => (
    <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
        <span className="font-medium capitalize">{t(lang, 'sources')}</span>
        <span className="font-mono-num">{course.sources.length}</span>
      </div>

      {course.sources.length > 0 && (
        <ul className="space-y-2">
          {course.sources.slice(0, 6).map((src) => (
            <li
              key={src.id}
              className="flex items-center gap-2 text-xs text-[#374B40] dark:text-[#C4D3CB]"
            >
              {src.type === 'image' ? (
                <ImageIcon className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
              )}
              <span className="truncate">{src.name}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="pt-2 space-y-2">
        <button
          type="button"
          onClick={onOpenAddMaterial}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{t(lang, 'addMaterials')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSyncSyllabus}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>{t(lang, 'syncSyllabus')}</span>
        </button>
      </div>
    </div>
  );

  const toneStyle = getCourseToneStyle(course.themeTone);

  const practiceContextSummary = [
    course.conceptNodes
      .slice(0, 20)
      .map((n) => `${n.label}: ${n.summary} (${n.keyPoints.join('; ')})`)
      .join('\n'),
    course.flashcards
      .slice(0, 15)
      .map((c) => `[${c.topic}] Q: ${c.front} | A: ${c.back}`)
      .join('\n'),
    course.timeline
      .slice(0, 15)
      .map((w) => `Week ${w.week}: ${w.topic} ${w.details}`)
      .join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 15000);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 lg:py-6">
      {/* Compact Mobile Header + Sticky Horizontal Scrollable Widget Bar (< lg) */}
      <div className="lg:hidden space-y-3 mb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={`font-mono-num text-xs font-semibold ${toneStyle.accentText}`}>
              {course.code || 'COURSE'} · {course.credits} {t(lang, 'credits')}
            </p>
            <h1 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug">
              {course.title}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              aria-label={t(lang, 'editCourseInfo')}
              className="p-2 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-[#374B40] dark:text-[#C8D6CE]"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] shrink-0 whitespace-nowrap"
            >
              <span>{t(lang, 'courseInfoSources')}</span>
              {mobileDrawerOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {mobileDrawerOpen && (
          <div className="space-y-3 pt-1">
            {course.instructor && (
              <p className="text-xs text-[#5B6B63] dark:text-[#A3B2AA]">
                {course.instructor} · {course.semester}
              </p>
            )}
            {course.isSample && (
              <button
                type="button"
                disabled={savingSample}
                onClick={async () => {
                  setSavingSample(true);
                  try {
                    await onSaveSampleToAccount(course);
                  } finally {
                    setSavingSample(false);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#ECFDF5] dark:bg-[#192D23] text-[#14532D] dark:text-[#A7F3D0] text-xs font-medium"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'saveToAccount')}</span>
              </button>
            )}
            {renderSourcesCard()}
          </div>
        )}

        {/* Sticky Horizontal Widget Tab Bar with subtle scroll fade */}
        <div className="sticky top-14 z-20 -mx-4 px-4 py-2 bg-[#F5F8F6]/95 dark:bg-[#111413]/95 backdrop-blur-xs relative">
          <div
            role="tablist"
            aria-label="Course widgets"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-8"
          >
            {tabsList.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    mobileTabRefs.current[tab.id] = el;
                  }}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#E7F7EE] dark:bg-[#1B2E24] border-[#A7F3D0] dark:border-[#2C4B3B] text-[#14532D] dark:text-[#A7F3D0]'
                      : 'bg-white dark:bg-[#1A1E1C] border-[#DFE8E3] dark:border-[#2A322E] text-[#4B5B53] dark:text-[#A3B2AA]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-[#F5F8F6] dark:from-[#111413] to-transparent"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Left Course Sidebar (>= lg) */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 space-y-5">
          {/* Course Header Block */}
          <div className="bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <p className={`font-mono-num text-xs font-semibold ${toneStyle.accentText}`}>
                {course.code || 'COURSE'} · {course.credits} {t(lang, 'credits')}
              </p>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                title={t(lang, 'editCourseInfo')}
                aria-label={t(lang, 'editCourseInfo')}
                className="p-1.5 -mt-1 -mr-1 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
            <h1 className="mt-1.5 text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug">
              {course.title}
            </h1>
            {(course.instructor || course.semester) && (
              <p className="mt-1.5 text-xs text-[#52645B] dark:text-[#A3B2AA]">
                {[course.instructor, course.semester].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          {/* Widget Navigation */}
          <nav
            aria-label="Course widgets"
            className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-3 space-y-4"
          >
            <div>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={navItemClass('overview')}
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'tabOverview')}</span>
              </button>
            </div>

            <div className="space-y-1">
              <p className="px-3 text-xs font-medium text-[#73857C] dark:text-[#7E8D85]">
                {t(lang, 'syllabusSection')}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('timeline')}
                className={navItemClass('timeline')}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(lang, 'tabTimeline')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('checklist')}
                className={navItemClass('checklist')}
              >
                <ListChecks className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(lang, 'tabChecklist')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className={navItemClass('grades')}
              >
                <Sliders className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(lang, 'tabGrades')}</span>
              </button>
            </div>

            <div className="space-y-1">
              <p className="px-3 text-xs font-medium text-[#73857C] dark:text-[#7E8D85]">
                {t(lang, 'materialSection')}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('practice')}
                className={navItemClass('practice')}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(lang, 'tabPractice')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('canvas')}
                className={navItemClass('canvas')}
              >
                <GitBranch className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(lang, 'tabCanvas')}</span>
              </button>
            </div>
          </nav>

          {/* Sources & Upload Actions */}
          {renderSourcesCard()}
        </aside>

        {/* Main Generative UI Stage */}
        <main className="lg:col-span-9 min-w-0 space-y-5">
          {course.isSample && (
            <div className="bg-[#EEF8F2] dark:bg-[#17241D] border border-[#CFE7D8] dark:border-[#273E31] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#2A4B38] dark:text-[#C5DFD0] leading-snug">
                {t(lang, 'sampleBannerText')}
              </p>
              <button
                type="button"
                disabled={savingSample}
                onClick={async () => {
                  setSavingSample(true);
                  try {
                    await onSaveSampleToAccount(course);
                  } finally {
                    setSavingSample(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'saveToAccount')}</span>
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Top KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('checklist')}
                  className="ls-card-interactive text-left bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] hover:border-[#86EFAC] rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                      {t(lang, 'courseProgress')}
                    </p>
                    <p className="mt-2 font-mono-num text-2xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {completedTasks} / {course.tasks.length}
                    </p>
                    <div className="mt-3 h-1.5 w-full rounded-full bg-[#E8F1EC] dark:bg-[#232A26] overflow-hidden">
                      <div
                        className="h-full bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-300"
                        style={{ width: `${taskProgressPct}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1">
                    <span>{t(lang, 'tabChecklist')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="ls-card-interactive text-left bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] hover:border-[#86EFAC] rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                      {t(lang, 'projectedGrade')}
                    </p>
                    <p className="mt-2 font-mono-num text-2xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                      {letterGrade}{' '}
                      {course.gradeItems.length > 0 && (
                        <span className="text-sm font-normal text-[#5B6B63] dark:text-[#9BA8A1]">
                          ({weightedTotal.toFixed(1)}%)
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="mt-3 text-xs text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1">
                    <span>{t(lang, 'tabGrades')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('practice')}
                  className="ls-card-interactive text-left bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] hover:border-[#86EFAC] rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                      {t(lang, 'studyReadiness')}
                    </p>
                    <p className="mt-2 font-mono-num text-2xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {masteredCards} / {course.flashcards.length}
                    </p>
                    <div className="mt-3 h-1.5 w-full rounded-full bg-[#E8F1EC] dark:bg-[#232A26] overflow-hidden">
                      <div
                        className="h-full bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-300"
                        style={{ width: `${cardProgressPct}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1">
                    <span>{t(lang, 'tabPractice')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </p>
                </button>
              </div>

              {/* Upcoming Deadlines + Quick Tasks */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6 bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'nextDeadlines')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('timeline')}
                      className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                    >
                      {t(lang, 'viewAllLink')}
                    </button>
                  </div>

                  {upcomingDeadlines.length === 0 ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                        {t(lang, 'noSyllabusTitle')}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('timeline')}
                          className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                        >
                          {t(lang, 'addWeekBtn')}
                        </button>
                        <span className="text-[#CBD7D0] dark:text-[#333D38]" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={onOpenSyncSyllabus}
                          className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                        >
                          {t(lang, 'syncSyllabus')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF2EF] dark:divide-[#262C29]">
                      {upcomingDeadlines.map((dl) => (
                        <li
                          key={dl.id}
                          className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                              {dl.deadlineLabel || dl.topic}
                            </p>
                            <p className="mt-0.5 text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
                              {t(lang, 'weekLabel')} {dl.week}
                              {dl.dueDate ? ` · ${dl.dueDate}` : ''}
                            </p>
                          </div>
                          {dl.isExam && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FCD34D] shrink-0">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {t(lang, 'examLabel')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quick Checklist */}
                <div className="xl:col-span-6 bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'tabChecklist')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('checklist')}
                      className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                    >
                      {t(lang, 'viewAllLink')}
                    </button>
                  </div>

                  {course.tasks.length === 0 ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                        {t(lang, 'noSyllabusTitle')}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('checklist')}
                          className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                        >
                          {t(lang, 'addTaskBtn')}
                        </button>
                        <span className="text-[#CBD7D0] dark:text-[#333D38]" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={onOpenSyncSyllabus}
                          className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
                        >
                          {t(lang, 'syncSyllabus')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF2EF] dark:divide-[#262C29]">
                      {overviewTasks.map((task) => (
                        <li key={task.id} className="py-3 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTasks(
                                course.tasks.map((tk) =>
                                  tk.id === task.id ? { ...tk, completed: !tk.completed } : tk
                                )
                              )
                            }
                            className="w-full flex items-start gap-3 text-left group"
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                                task.completed
                                  ? 'bg-[#15803D] border-[#15803D] text-white dark:bg-[#86EFAC] dark:border-[#86EFAC] dark:text-[#121212]'
                                  : 'border-[#B8C9C0] dark:border-[#3A4640] group-hover:border-[#15803D]'
                              }`}
                            >
                              {task.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-sm truncate ${
                                  task.completed
                                    ? 'line-through text-[#7B8D84]'
                                    : 'text-[#14261C] dark:text-[#F1F5F3]'
                                }`}
                              >
                                {task.title}
                              </p>
                              <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
                                {task.dueLabel}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Study Material Launch Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() => setActiveTab('practice')}
                  className="text-left bg-[#F4FBF7] dark:bg-[#16221B] border border-[#CBEAD7] dark:border-[#273E31] hover:border-[#15803D] dark:hover:border-[#86EFAC] rounded-2xl p-6 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <Layers className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC]" />
                    <ArrowUpRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'tabPractice')}
                  </h3>
                  <p className="mt-1 text-xs text-[#4B5B53] dark:text-[#9BA8A1] tabular-nums">
                    {course.flashcards.length} {t(lang, 'cards')} · {course.quizzes.length}{' '}
                    {t(lang, 'quizzes')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('canvas')}
                  className="text-left bg-[#F4FBF7] dark:bg-[#16221B] border border-[#CBEAD7] dark:border-[#273E31] hover:border-[#15803D] dark:hover:border-[#86EFAC] rounded-2xl p-6 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <GitBranch className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC]" />
                    <ArrowUpRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'tabCanvas')}
                  </h3>
                  <p className="mt-1 text-xs text-[#4B5B53] dark:text-[#9BA8A1] tabular-nums">
                    {course.conceptNodes.length} {t(lang, 'conceptNodesCountLabel')}
                  </p>
                </button>
              </div>
            </div>
          )}

          <Suspense
            fallback={
              <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-12 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC] animate-spin" />
              </div>
            }
          >
            {activeTab === 'timeline' && (
              <TimelineWidget
                courseMeta={{
                  id: course.id,
                  code: course.code,
                  title: course.title,
                  semester: course.semester,
                  instructor: course.instructor,
                }}
                lang={lang}
                timeline={course.timeline}
                onChangeTimeline={onUpdateTimeline}
                onNotifyUndo={onNotifyUndo}
                onNotifyExport={(count) =>
                  onNotifyToast?.(t(lang, 'calendarExportedToast', { count }))
                }
                onSyncSyllabus={onOpenSyncSyllabus}
              />
            )}

            {activeTab === 'checklist' && (
              <ChecklistWidget
                lang={lang}
                semester={course.semester}
                tasks={course.tasks}
                onChangeTasks={onUpdateTasks}
                onNotifyUndo={onNotifyUndo}
              />
            )}

            {activeTab === 'grades' && (
              <GradeSimulatorWidget
                lang={lang}
                gradeItems={course.gradeItems}
                targetGrade={course.targetGrade}
                scalePreset={scalePreset}
                onChangeScalePreset={handleChangeScalePreset}
                onChangeGrades={onUpdateGrades}
                onNotifyUndo={onNotifyUndo}
                onSyncSyllabus={onOpenSyncSyllabus}
              />
            )}

            {activeTab === 'practice' && (
              <PracticeWidget
                courseId={course.id}
                courseTitle={course.title}
                contextSummary={practiceContextSummary}
                lang={lang}
                flashcards={course.flashcards}
                quizzes={course.quizzes}
                onChangeFlashcards={onUpdateFlashcards}
                onChangeQuizzes={onUpdateQuizzes}
                onNotifyUndo={onNotifyUndo}
                onNotifyToast={onNotifyToast}
                onAddMaterial={onOpenAddMaterial}
              />
            )}

            {activeTab === 'canvas' && (
              <ConceptCanvasWidget
                courseCode={course.code}
                courseTitle={course.title}
                lang={lang}
                nodes={course.conceptNodes}
                onChangeNodes={onUpdateConceptNodes}
                onNotifyUndo={onNotifyUndo}
                onNotifyToast={onNotifyToast}
                onAddMaterial={onOpenAddMaterial}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Edit Course Info Modal */}
      {editOpen && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !confirmDiscardMeta) requestCloseEditModal();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-course-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveMetadata}
            className="w-full max-w-lg bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#EDF2EF] dark:border-[#262C29] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2
                  id="edit-course-title"
                  className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]"
                >
                  {t(lang, 'editCourseInfo')}
                </h2>
                {isEditMetaDirty && (
                  <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[11px] font-medium text-[#B45309] dark:text-[#FCD34D]">
                    {t(lang, 'statusEditingMode')}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={savingMeta}
                onClick={requestCloseEditModal}
                className="p-1.5 rounded-lg text-[#5B6B63] dark:text-[#9BA8A1] hover:bg-[#F3F7F5] dark:hover:bg-[#252B28]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'courseCodeLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'courseTitleLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                  {t(lang, 'instructorLabel')}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={editInstructor}
                  onChange={(e) => setEditInstructor(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'semesterLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={editSemester}
                    onChange={(e) => setEditSemester(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'creditsLabel')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={editCredits}
                    onChange={(e) => setEditCredits(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-2">
                  {t(lang, 'cardThemeLabel')}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {COURSE_TONE_LIST.map((opt) => (
                    <button
                      key={opt.tone}
                      type="button"
                      onClick={() => setEditTone(opt.tone)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                        editTone === opt.tone
                          ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-[#192D23] text-[#14532D] dark:text-[#A7F3D0]'
                          : 'border-[#DFE8E3] dark:border-[#2B312E] text-[#4B5B53] dark:text-[#A3B2AA]'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${opt.swatch}`} />
                      <span>{getCourseToneLabel(opt.tone, lang)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#EDF2EF] dark:border-[#262C29] bg-[#FAFDFB] dark:bg-[#161918] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={savingMeta}
                onClick={requestCloseEditModal}
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#ECF2EE] dark:hover:bg-[#232926]"
              >
                {t(lang, 'cancelBtn')}
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {t(lang, 'saveChanges')}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDiscardMeta}
        title={t(lang, 'confirmDiscardEditTitle')}
        description={t(lang, 'confirmDiscardEditDesc')}
        confirmLabel={t(lang, 'confirmCancelActionBtn')}
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmDiscardMeta(false)}
        onConfirm={() => {
          setConfirmDiscardMeta(false);
          setEditCode(course.code);
          setEditTitle(course.title);
          setEditInstructor(course.instructor);
          setEditSemester(course.semester);
          setEditCredits(String(course.credits));
          setEditTone(course.themeTone);
          setEditOpen(false);
        }}
      />
    </div>
  );
}
