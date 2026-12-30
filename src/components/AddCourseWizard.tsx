import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  FileText,
  Image as ImageIcon,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { Course, Language, ThemeTone } from '../types';
import { t } from '../i18n/translations';
import { ConfirmDialog } from './ConfirmDialog';

export type WizardMode = 'create' | 'sync-syllabus' | 'add-material';

interface AddCourseWizardProps {
  isOpen: boolean;
  mode: WizardMode;
  lang: Language;
  isSignedIn: boolean;
  initialFile?: File | null;
  existingCourse?: Course | null;
  onClose: () => void;
  onCompleteCreate: (course: Course) => Promise<void>;
  onCompleteSyncSyllabus?: (updatedCourse: Course) => Promise<void>;
  onCompleteAddMaterial?: (updatedCourse: Course) => Promise<void>;
}

const TONES: ThemeTone[] = ['sage', 'mint', 'forest', 'moss'];
const MAX_FILE_BYTES = 18 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/plain',
]);

export function AddCourseWizard({
  isOpen,
  mode,
  lang,
  isSignedIn,
  initialFile,
  existingCourse,
  onClose,
  onCompleteCreate,
  onCompleteSyncSyllabus,
  onCompleteAddMaterial,
}: AddCourseWizardProps) {
  const [step, setStep] = useState<1 | 2>(mode === 'add-material' ? 2 : 1);
  const [syllabusInputTab, setSyllabusInputTab] = useState<'file' | 'text'>('file');
  const [materialInputTab, setMaterialInputTab] = useState<'file' | 'text'>('file');

  // Step 1 state
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseSemester, setCourseSemester] = useState('');
  const [courseCredits, setCourseCredits] = useState('3');
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [syllabusText, setSyllabusText] = useState('');
  const [extractedSyllabus, setExtractedSyllabus] = useState<{
    code: string;
    title: string;
    instructor: string;
    semester: string;
    credits: number;
    timeline: Course['timeline'];
    tasks: Course['tasks'];
    gradeItems: Course['gradeItems'];
    sourceName: string;
  } | null>(null);

  // Step 2 state
  const [materialFiles, setMaterialFiles] = useState<File[]>([]);
  const [materialText, setMaterialText] = useState('');

  const [dragTarget, setDragTarget] = useState<'none' | 'syllabus' | 'material'>('none');
  const [syncStrategy, setSyncStrategy] = useState<'merge' | 'replace'>('merge');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [titleHighlight, setTitleHighlight] = useState(false);
  const [confirmKind, setConfirmKind] = useState<'none' | 'abort-ai' | 'discard-draft' | 'replace-syllabus'>('none');

  const syllabusFileRef = useRef<HTMLInputElement>(null);
  const materialFilesRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_BYTES) {
      return t(lang, 'fileTooLarge', { name: file.name });
    }
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const allowedExt = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt']);
    if (!ALLOWED_TYPES.has(file.type) && !allowedExt.has(ext)) {
      return t(lang, 'unsupportedFileType', { name: file.name });
    }
    return null;
  };

  const cancelInFlightRequest = (notify = true) => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
    setElapsedSec(0);
    if (notify) {
      setErrorMsg(t(lang, 'analysisCancelledNotice'));
    }
  };

  useEffect(() => {
    if (!isLoading) {
      setElapsedSec(0);
      return;
    }
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLoading]);

  useEffect(() => {
    if (!isOpen) {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      return;
    }
    setStep(mode === 'add-material' ? 2 : 1);
    setErrorMsg('');
    setTitleHighlight(false);
    setConfirmKind('none');
    setIsLoading(false);
    setElapsedSec(0);
    setDragTarget('none');
    setSyncStrategy('merge');
    setExtractedSyllabus(null);
    setSyllabusText('');
    setMaterialText('');
    setCourseCode(existingCourse?.code || '');
    setCourseTitle(existingCourse?.title || '');
    setCourseSemester(existingCourse?.semester || t(lang, 'defaultSemesterLabel'));
    setCourseCredits(String(existingCourse?.credits ?? 3));

    if (initialFile && mode === 'create') {
      const err = validateFile(initialFile);
      if (err) {
        setErrorMsg(err);
        setSyllabusFile(null);
        setMaterialFiles([]);
      } else if (initialFile.type.startsWith('image/')) {
        setSyllabusFile(null);
        setMaterialFiles([initialFile]);
      } else {
        setSyllabusFile(initialFile);
        setMaterialFiles([]);
      }
    } else {
      setSyllabusFile(null);
      setMaterialFiles([]);
    }
  }, [isOpen, mode, initialFile, existingCourse]);

  const isWizardDirty =
    Boolean(syllabusFile) ||
    materialFiles.length > 0 ||
    syllabusText.trim().length > 0 ||
    materialText.trim().length > 0 ||
    Boolean(extractedSyllabus) ||
    (mode === 'create' && (courseCode.trim().length > 0 || courseTitle.trim().length > 0));

  const requestCloseWizard = () => {
    if (isLoading) {
      setConfirmKind('abort-ai');
      return;
    }
    if (isWizardDirty) {
      setConfirmKind('discard-draft');
      return;
    }
    onClose();
  };

  // Allow closing with Escape key (with confirmation if loading or dirty)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && confirmKind === 'none') {
        if (isLoading) {
          setConfirmKind('abort-ai');
        } else if (isWizardDirty) {
          setConfirmKind('discard-draft');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isLoading, isWizardDirty, confirmKind, onClose]);

  if (!isOpen) return null;

  const handleSelectSyllabusFile = (file: File | undefined) => {
    if (!file) return;
    const err = validateFile(file);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg('');
    setSyllabusFile(file);
  };

  const handleSelectMaterialFiles = (incoming: File[]) => {
    const valid: File[] = [];
    for (const f of incoming) {
      const err = validateFile(f);
      if (err) {
        setErrorMsg(err);
        return;
      }
      valid.push(f);
    }
    if (valid.length > 0) {
      const combinedCount = materialFiles.length + valid.length;
      if (combinedCount > 5) {
        setErrorMsg(t(lang, 'maxFilesNotice'));
      } else {
        setErrorMsg('');
      }
      setMaterialFiles((prev) => [...prev, ...valid].slice(0, 5));
    }
  };

  const handleMoveQueuedPhotoToSyllabus = () => {
    if (materialFiles.length === 0) return;
    const [first, ...rest] = materialFiles;
    setSyllabusFile(first);
    setMaterialFiles(rest);
    setSyllabusInputTab('file');
    setErrorMsg('');
  };

  const handleAnalyzeSyllabus = async (bypassReplaceConfirm = false) => {
    setErrorMsg('');
    if (syllabusInputTab === 'file' && !syllabusFile) {
      setErrorMsg(
        t(lang, mode === 'create' ? 'attachSyllabusOrSkipErr' : 'attachSyllabusErr')
      );
      return;
    }
    if (syllabusInputTab === 'text' && !syllabusText.trim()) {
      setErrorMsg(t(lang, 'pasteSyllabusErr'));
      return;
    }

    if (
      !bypassReplaceConfirm &&
      mode === 'sync-syllabus' &&
      syncStrategy === 'replace' &&
      existingCourse &&
      (existingCourse.timeline.length > 0 ||
        existingCourse.tasks.length > 0 ||
        existingCourse.gradeItems.length > 0)
    ) {
      setConfirmKind('replace-syllabus');
      return;
    }

    setIsLoading(true);
    setLoadingMsg(t(lang, 'analyzingSyllabus'));
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const formData = new FormData();
      if (syllabusInputTab === 'file' && syllabusFile) {
        formData.append('file', syllabusFile);
      }
      if (syllabusInputTab === 'text' && syllabusText.trim()) {
        formData.append('syllabusText', syllabusText.trim());
      }
      formData.append('language', lang);
      if (courseCode.trim()) formData.append('courseCode', courseCode.trim());
      if (courseTitle.trim()) formData.append('courseTitle', courseTitle.trim());

      const res = await fetch(`/api/analyze-syllabus?lang=${encodeURIComponent(lang)}`, {
        method: 'POST',
        headers: { 'X-Language': lang },
        body: formData,
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze syllabus.');
      }

      if (mode === 'sync-syllabus' && existingCourse && onCompleteSyncSyllabus) {
        const incomingTimeline: Course['timeline'] = Array.isArray(data.timeline)
          ? data.timeline
          : [];
        const incomingTasks: Course['tasks'] = Array.isArray(data.tasks) ? data.tasks : [];
        const incomingGrades: Course['gradeItems'] = Array.isArray(data.gradeItems)
          ? data.gradeItems
          : [];

        const shouldMerge =
          syncStrategy === 'merge' &&
          (existingCourse.timeline.length > 0 ||
            existingCourse.tasks.length > 0 ||
            existingCourse.gradeItems.length > 0);

        let nextTimeline = incomingTimeline;
        let nextTasks = incomingTasks;
        let nextGrades = incomingGrades;

        if (shouldMerge) {
          // Timeline: keep existing weeks and add newly extracted non-duplicate entries
          const seenWeeks = new Set(
            existingCourse.timeline.map(
              (w) => `${w.week}::${w.topic.trim().toLowerCase()}`
            )
          );
          const addedWeeks = incomingTimeline.filter(
            (w) => !seenWeeks.has(`${w.week}::${w.topic.trim().toLowerCase()}`)
          );
          nextTimeline = [...existingCourse.timeline, ...addedWeeks]
            .sort((a, b) => a.week - b.week)
            .slice(0, 40);

          // Tasks: preserve existing tasks (including completed checkboxes) and append new ones
          const seenTaskTitles = new Set(
            existingCourse.tasks.map((tk) => tk.title.trim().toLowerCase())
          );
          const addedTasks = incomingTasks.filter(
            (tk) => !seenTaskTitles.has(tk.title.trim().toLowerCase())
          );
          nextTasks = [...existingCourse.tasks, ...addedTasks].slice(0, 100);

          // Grades: preserve locked & existing scores, update unlocked weights, append new components
          if (existingCourse.gradeItems.length > 0) {
            const incomingByLabel = new Map(
              incomingGrades.map((g) => [g.label.trim().toLowerCase(), g])
            );
            const seenLabels = new Set<string>();
            const mergedExisting = existingCourse.gradeItems.map((ex) => {
              const key = ex.label.trim().toLowerCase();
              seenLabels.add(key);
              const match = incomingByLabel.get(key);
              if (!match || ex.locked) return ex;
              return {
                ...ex,
                weight: match.weight,
                maxScore: match.maxScore,
              };
            });
            const addedGrades = incomingGrades.filter(
              (g) => !seenLabels.has(g.label.trim().toLowerCase())
            );
            nextGrades = [...mergedExisting, ...addedGrades].slice(0, 25);
          }
        }

        const merged: Course = {
          ...existingCourse,
          code: data.code || existingCourse.code,
          title: data.title || existingCourse.title,
          instructor: data.instructor || existingCourse.instructor,
          semester: data.semester || existingCourse.semester,
          credits: Number.isFinite(data.credits) ? data.credits : existingCourse.credits,
          hasSyllabus: true,
          timeline: nextTimeline,
          tasks: nextTasks,
          gradeItems: nextGrades,
          sources: [
            ...existingCourse.sources,
            {
              id: `src-${Date.now().toString(36)}`,
              name: String(data.sourceName || 'Syllabus'),
              type: 'syllabus' as const,
              addedAt: t(lang, 'justNowLabel'),
            },
          ].slice(0, 30),
        };
        await onCompleteSyncSyllabus(merged);
        onClose();
        return;
      }

      setExtractedSyllabus(data);
      setCourseCode(data.code || courseCode);
      setCourseTitle(data.title || courseTitle);
      setStep(2);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process syllabus.');
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  const handleSkipSyllabus = () => {
    setErrorMsg('');
    if (!courseTitle.trim()) {
      setTitleHighlight(true);
      setErrorMsg(t(lang, 'enterTitleBeforeSkipErr'));
      titleInputRef.current?.focus();
      return;
    }
    setTitleHighlight(false);
    setExtractedSyllabus(null);
    setStep(2);
  };

  const handleFinishWithMaterials = async (skipMaterials: boolean) => {
    setErrorMsg('');
    const hasMaterialInput =
      !skipMaterials &&
      ((materialInputTab === 'file' && materialFiles.length > 0) ||
        (materialInputTab === 'text' && materialText.trim().length > 0));

    if (mode === 'add-material' && !hasMaterialInput) {
      setErrorMsg(t(lang, 'attachMaterialErr'));
      return;
    }

    let generatedFlashcards: Course['flashcards'] = [];
    let generatedQuizzes: Course['quizzes'] = [];
    let generatedConceptNodes: Course['conceptNodes'] = [];
    let newSources: Course['sources'] = [];

    if (hasMaterialInput) {
      setIsLoading(true);
      setLoadingMsg(t(lang, 'analyzingMaterials'));
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const formData = new FormData();
        if (materialInputTab === 'file') {
          materialFiles.forEach((f) => formData.append('files', f));
        } else {
          formData.append('materialText', materialText.trim());
        }
        formData.append(
          'courseTitle',
          extractedSyllabus?.title || courseTitle || existingCourse?.title || 'Course'
        );
        formData.append('language', lang);

        const res = await fetch(`/api/analyze-material?lang=${encodeURIComponent(lang)}`, {
          method: 'POST',
          headers: { 'X-Language': lang },
          body: formData,
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to analyze study materials.');
        }

        generatedFlashcards = data.flashcards || [];
        generatedQuizzes = data.quizzes || [];
        generatedConceptNodes = data.conceptNodes || [];
        newSources = (data.sourceNames || []).map(
          (s: { name: string; type: 'slide' | 'image' }, idx: number) => ({
            id: `src-${Date.now().toString(36)}-${idx}`,
            name: s.name,
            type: s.type,
            addedAt: t(lang, 'justNowLabel'),
          })
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Unable to process study materials.');
        setIsLoading(false);
        return;
      } finally {
        abortRef.current = null;
      }
    }

    try {
      setIsLoading(true);
      if (mode === 'add-material' && existingCourse && onCompleteAddMaterial) {
        const merged: Course = {
          ...existingCourse,
          flashcards: [...existingCourse.flashcards, ...generatedFlashcards].slice(0, 80),
          quizzes: [...existingCourse.quizzes, ...generatedQuizzes].slice(0, 50),
          conceptNodes:
            existingCourse.conceptNodes.length > 0 && generatedConceptNodes.length > 0
              ? existingCourse.conceptNodes.length + generatedConceptNodes.length <= 60
                ? [...existingCourse.conceptNodes, ...generatedConceptNodes]
                : generatedConceptNodes
              : generatedConceptNodes.length > 0
              ? generatedConceptNodes
              : existingCourse.conceptNodes,
          sources: [...existingCourse.sources, ...newSources].slice(0, 30),
        };
        await onCompleteAddMaterial(merged);
        onClose();
        return;
      }

      const nowSources: Course['sources'] = [];
      if (extractedSyllabus) {
        nowSources.push({
          id: `src-syl-${Date.now().toString(36)}`,
          name: extractedSyllabus.sourceName || 'Syllabus',
          type: 'syllabus',
          addedAt: t(lang, 'justNowLabel'),
        });
      }
      nowSources.push(...newSources);

      const parsedCredits = Math.max(0, Math.min(20, Number(courseCredits) || 0));
      const newCourse: Course = {
        id: `course_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        ownerId: 'local',
        code: (extractedSyllabus?.code || courseCode || 'COURSE').trim().slice(0, 32),
        title: (extractedSyllabus?.title || courseTitle || 'Untitled Course').trim().slice(0, 160),
        instructor: extractedSyllabus?.instructor || '',
        semester: (
          extractedSyllabus?.semester ||
          courseSemester.trim() ||
          t(lang, 'defaultSemesterLabel')
        ).slice(0, 64),
        credits: extractedSyllabus?.credits ?? parsedCredits,
        themeTone: TONES[Math.floor(Math.random() * TONES.length)],
        hasSyllabus: Boolean(extractedSyllabus),
        targetGrade: 'A',
        timeline: extractedSyllabus?.timeline || [],
        tasks: extractedSyllabus?.tasks || [],
        gradeItems: extractedSyllabus?.gradeItems || [],
        flashcards: generatedFlashcards,
        quizzes: generatedQuizzes,
        conceptNodes: generatedConceptNodes,
        sources: nowSources.slice(0, 30),
        isSample: false,
      };

      await onCompleteCreate(newCourse);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save course workspace.');
    } finally {
      setIsLoading(false);
    }
  };

  const modalTitle =
    mode === 'sync-syllabus'
      ? t(lang, 'modalSyncSyllabusTitle')
      : mode === 'add-material'
      ? t(lang, 'modalAddMaterialTitle')
      : t(lang, 'wizardTitle');

  const queuedImageFile =
    step === 1 && mode === 'create' && !syllabusFile && materialFiles.length > 0
      ? materialFiles[0]
      : null;

  const hasStep2MaterialInput =
    (materialInputTab === 'file' && materialFiles.length > 0) ||
    (materialInputTab === 'text' && materialText.trim().length > 0);

  const hasExistingSyllabusData =
    mode === 'sync-syllabus' &&
    Boolean(
      existingCourse &&
        (existingCourse.timeline.length > 0 ||
          existingCourse.tasks.length > 0 ||
          existingCourse.gradeItems.length > 0)
    );

  const activeStageIndex = elapsedSec < 3 ? 0 : elapsedSec < 8 ? 1 : 2;
  const progressStages = [
    t(lang, 'stageReadingDoc'),
    t(lang, 'stageStructuring'),
    t(lang, 'stageBuildingWidgets'),
  ];

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && confirmKind === 'none') {
          requestCloseWizard();
        }
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#EDF2EF] dark:border-[#262C29] flex items-center justify-between gap-4">
          <div>
            <h2
              id="wizard-modal-title"
              className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]"
            >
              {modalTitle}
            </h2>
            {mode === 'create' && (
              <div className="mt-1 flex items-center gap-3 text-xs">
                <span
                  className={
                    step === 1
                      ? 'font-semibold text-[#15803D] dark:text-[#86EFAC]'
                      : 'text-[#6B7E74] dark:text-[#8E9C95]'
                  }
                >
                  {t(lang, 'wizardStep1')}
                </span>
                <span className="text-[#B8C7BF] dark:text-[#424D47]" aria-hidden="true">
                  /
                </span>
                <span
                  className={
                    step === 2
                      ? 'font-semibold text-[#15803D] dark:text-[#86EFAC]'
                      : 'text-[#6B7E74] dark:text-[#8E9C95]'
                  }
                >
                  {t(lang, 'wizardStep2')}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={requestCloseWizard}
            aria-label={t(lang, 'cancelBtn')}
            className="p-2 rounded-xl text-[#5B6B63] dark:text-[#9BA8A1] hover:bg-[#F3F7F5] dark:hover:bg-[#252B28] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[76vh] overflow-y-auto">
          {!isSignedIn && mode === 'create' && (
            <p className="text-xs text-[#4B5B53] dark:text-[#9BA8A1] bg-[#F3F8F5] dark:bg-[#17211C] border border-[#DCEAE2] dark:border-[#283830] rounded-xl px-4 py-2.5">
              {t(lang, 'signInNotice')}
            </p>
          )}

          {queuedImageFile && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#ECFDF5] dark:bg-[#162920] border border-[#BFE8D1] dark:border-[#264636] px-4 py-3 text-xs text-[#14532D] dark:text-[#A7F3D0]">
              <div className="flex items-start gap-2">
                <ImageIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t(lang, 'queuedImageNotice', { name: queuedImageFile.name })}</span>
              </div>
              <button
                type="button"
                onClick={handleMoveQueuedPhotoToSyllabus}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-white dark:bg-[#213B2E] border border-[#B5E2C9] dark:border-[#2E523F] text-[#14532D] dark:text-[#A7F3D0] font-medium hover:bg-[#F6FBF8] transition-colors whitespace-nowrap"
              >
                {t(lang, 'useAsSyllabusPhoto')}
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 text-sm text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2B1919] border border-[#FECACA] dark:border-[#4D2626] rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-8 h-8 text-[#15803D] dark:text-[#86EFAC] animate-spin mb-4" />
              <p className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3]">{loadingMsg}</p>
              <p className="mt-1 text-xs font-mono-num text-[#5B6B63] dark:text-[#9BA8A1]">
                {t(lang, 'elapsedSeconds', { sec: elapsedSec })}
              </p>

              <ol className="mt-6 w-full max-w-xs space-y-2.5 text-left">
                {progressStages.map((label, idx) => {
                  const isDone = idx < activeStageIndex;
                  const isActive = idx === activeStageIndex;
                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-2.5 text-xs transition-colors ${
                        isDone || isActive
                          ? 'text-[#14261C] dark:text-[#F1F5F3] font-medium'
                          : 'text-[#84958C] dark:text-[#697871]'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isDone
                            ? 'text-[#15803D] dark:text-[#86EFAC]'
                            : isActive
                            ? 'text-[#15803D]/70 dark:text-[#86EFAC]/70'
                            : 'text-[#C8D6CF] dark:text-[#333D38]'
                        }`}
                      />
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ol>

              <button
                type="button"
                onClick={() => setConfirmKind('abort-ai')}
                className="mt-7 px-4 py-2 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#4B5B53] dark:text-[#A3B1AA] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
              >
                {t(lang, 'cancelAnalysisBtn')}
              </button>
            </div>
          ) : step === 1 ? (
            <>
              <div>
                <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'step1Heading')}
                </h3>
                <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                  {t(lang, 'step1Desc')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'courseCodeLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder={t(lang, 'courseCodePlaceholder')}
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                    {t(lang, 'courseTitleLabel')}
                  </label>
                  <input
                    ref={titleInputRef}
                    type="text"
                    maxLength={160}
                    value={courseTitle}
                    onChange={(e) => {
                      setCourseTitle(e.target.value);
                      if (titleHighlight && e.target.value.trim()) setTitleHighlight(false);
                    }}
                    placeholder={t(lang, 'courseTitlePlaceholder')}
                    className={`w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border text-[#14261C] dark:text-[#F1F5F3] focus:outline-none transition-colors ${
                      titleHighlight
                        ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20'
                        : 'border-[#DCE6E0] dark:border-[#2C332F] focus:border-[#15803D] dark:focus:border-[#86EFAC]'
                    }`}
                  />
                </div>
              </div>

              {mode === 'create' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                      {t(lang, 'semesterLabel')}
                    </label>
                    <input
                      type="text"
                      maxLength={64}
                      value={courseSemester}
                      onChange={(e) => setCourseSemester(e.target.value)}
                      placeholder={t(lang, 'defaultSemesterLabel')}
                      className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC]"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1] mb-1.5">
                      {t(lang, 'creditsLabel')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      {['1', '2', '3', '4'].map((cr) => (
                        <button
                          key={cr}
                          type="button"
                          onClick={() => setCourseCredits(cr)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-mono-num font-medium border transition-colors ${
                            courseCredits === cr
                              ? 'bg-[#ECFDF5] dark:bg-[#172A20] border-[#15803D] dark:border-[#86EFAC] text-[#14532D] dark:text-[#A7F3D0]'
                              : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] text-[#4B5B53] dark:text-[#9BA8A1] hover:border-[#86EFAC]'
                          }`}
                        >
                          {cr}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={courseCredits}
                        onChange={(e) => setCourseCredits(e.target.value)}
                        aria-label={t(lang, 'creditsLabel')}
                        className="w-16 px-2.5 py-2 text-sm font-mono-num text-center rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {hasExistingSyllabusData && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#4B5B53] dark:text-[#9BA8A1]">
                    {t(lang, 'syncModeLabel')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSyncStrategy('merge')}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        syncStrategy === 'merge'
                          ? 'bg-[#ECFDF5] dark:bg-[#162920] border-[#15803D] dark:border-[#86EFAC]'
                          : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] hover:border-[#86EFAC]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'syncModeMergeTitle')}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5B6B63] dark:text-[#9BA8A1] leading-relaxed">
                        {t(lang, 'syncModeMergeDesc')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSyncStrategy('replace')}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        syncStrategy === 'replace'
                          ? 'bg-[#FFFBEB] dark:bg-[#231E15] border-[#B45309] dark:border-[#FCD34D]'
                          : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] hover:border-[#B45309]/50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'syncModeReplaceTitle')}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5B6B63] dark:text-[#9BA8A1] leading-relaxed">
                        {t(lang, 'syncModeReplaceDesc')}
                      </p>
                    </button>
                  </div>
                </div>
              )}

              <div className="inline-flex items-center p-1 rounded-xl bg-[#F3F7F5] dark:bg-[#141716] border border-[#E2EAE6] dark:border-[#262C29]">
                <button
                  type="button"
                  onClick={() => setSyllabusInputTab('file')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    syllabusInputTab === 'file'
                      ? 'bg-white dark:bg-[#252C28] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'useSyllabusFile')}
                </button>
                <button
                  type="button"
                  onClick={() => setSyllabusInputTab('text')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    syllabusInputTab === 'text'
                      ? 'bg-white dark:bg-[#252C28] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'pasteSyllabusText')}
                </button>
              </div>

              {syllabusInputTab === 'file' ? (
                <div
                  onClick={() => syllabusFileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget('syllabus');
                  }}
                  onDragLeave={() => setDragTarget('none')}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget('none');
                    handleSelectSyllabusFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                    dragTarget === 'syllabus'
                      ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-[#172B21]'
                      : 'border-[#C7E4D3] dark:border-[#2E4237] bg-[#F8FCF9] dark:bg-[#151A17] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
                  }`}
                >
                  <input
                    ref={syllabusFileRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp,.txt"
                    className="hidden"
                    onChange={(e) => {
                      handleSelectSyllabusFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {syllabusFile ? (
                    <div className="flex items-center justify-between gap-3 text-left">
                      <div className="flex items-center gap-3 min-w-0">
                        {syllabusFile.type.startsWith('image/') ? (
                          <ImageIcon className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                        ) : (
                          <FileText className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {syllabusFile.name}
                          </p>
                          <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
                            {(syllabusFile.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSyllabusFile(null);
                        }}
                        className="p-1.5 rounded-lg text-[#6B7E74] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <Upload className="w-6 h-6 text-[#15803D] dark:text-[#86EFAC] mb-2" />
                      <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3]">
                        {t(lang, 'dropPdfHere')}
                      </p>
                      <p className="mt-1 text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                        {t(lang, 'dropPdfHint')}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <textarea
                  rows={6}
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  placeholder={t(lang, 'pasteTextPlaceholder')}
                  className="w-full px-4 py-3 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC] resize-y"
                />
              )}
            </>
          ) : (
            <>
              {extractedSyllabus && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#ECFDF5] dark:bg-[#162920] border border-[#BFE8D1] dark:border-[#264636] px-4 py-3 text-xs text-[#14532D] dark:text-[#A7F3D0]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      {t(lang, 'syllabusExtractedOk')}: {extractedSyllabus.code} — {extractedSyllabus.title}
                    </p>
                    <p className="mt-0.5 opacity-90 tabular-nums">
                      {t(lang, 'extractedSummary', {
                        weeks: extractedSyllabus.timeline.length,
                        tasks: extractedSyllabus.tasks.length,
                        grades: extractedSyllabus.gradeItems.length,
                      })}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'step2Heading')}
                </h3>
                <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                  {t(lang, 'step2Desc')}
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-[#F3F7F5] dark:bg-[#141716] border border-[#E2EAE6] dark:border-[#262C29]">
                <button
                  type="button"
                  onClick={() => setMaterialInputTab('file')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    materialInputTab === 'file'
                      ? 'bg-white dark:bg-[#252C28] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'useSyllabusFile')}
                </button>
                <button
                  type="button"
                  onClick={() => setMaterialInputTab('text')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    materialInputTab === 'text'
                      ? 'bg-white dark:bg-[#252C28] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'pasteNotesText')}
                </button>
              </div>

              {materialInputTab === 'file' ? (
                <div className="space-y-3">
                  <div
                    onClick={() => materialFilesRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragTarget('material');
                    }}
                    onDragLeave={() => setDragTarget('none')}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragTarget('none');
                      handleSelectMaterialFiles(Array.from(e.dataTransfer.files || []).slice(0, 5));
                    }}
                    className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                      dragTarget === 'material'
                        ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-[#172B21]'
                        : 'border-[#C7E4D3] dark:border-[#2E4237] bg-[#F8FCF9] dark:bg-[#151A17] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
                    }`}
                  >
                    <input
                      ref={materialFilesRef}
                      type="file"
                      multiple
                      accept=".pdf,image/png,image/jpeg,image/webp,.txt"
                      className="hidden"
                      onChange={(e) => {
                        handleSelectMaterialFiles(Array.from(e.target.files || []).slice(0, 5));
                        e.target.value = '';
                      }}
                    />
                    <Upload className="w-6 h-6 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-2" />
                    <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3]">
                      {t(lang, 'dropMaterialsHere')}
                    </p>
                    <p className="mt-1 text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                      {t(lang, 'dropMaterialsHint')}
                    </p>
                  </div>

                  {materialFiles.length > 0 && (
                    <ul className="divide-y divide-[#EDF2EF] dark:divide-[#262C29] border border-[#E2EAE6] dark:border-[#2B312E] rounded-xl">
                      {materialFiles.map((f, idx) => (
                        <li key={`${f.name}-${idx}`} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {f.type.startsWith('image/') ? (
                              <ImageIcon className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                            )}
                            <span className="text-sm text-[#14261C] dark:text-[#F1F5F3] truncate">
                              {f.name}
                            </span>
                            <span className="text-xs text-[#6B7E74] dark:text-[#8E9C95] tabular-nums shrink-0">
                              {(f.size / 1024 / 1024).toFixed(1)} MB
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setMaterialFiles((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-[#6B7E74] hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <textarea
                  rows={6}
                  value={materialText}
                  onChange={(e) => setMaterialText(e.target.value)}
                  placeholder={t(lang, 'pasteNotesPlaceholder')}
                  className="w-full px-4 py-3 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC] resize-y"
                />
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        {!isLoading && (
          <div className="px-6 py-4 border-t border-[#EDF2EF] dark:border-[#262C29] bg-[#FAFDFB] dark:bg-[#161918] flex flex-wrap items-center justify-between gap-3">
            {step === 1 ? (
              <>
                {mode === 'create' ? (
                  <button
                    type="button"
                    onClick={handleSkipSyllabus}
                    className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#ECF2EE] dark:hover:bg-[#232926] transition-colors whitespace-nowrap"
                  >
                    {t(lang, 'skipSyllabus')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={requestCloseWizard}
                    className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#ECF2EE] dark:hover:bg-[#232926] transition-colors"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {extractedSyllabus && mode === 'create' && (
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'continueToStep2')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeSyllabus(false)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    <span>{t(lang, 'analyzeSyllabusBtn')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <>
                {mode === 'create' ? (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#ECF2EE] dark:hover:bg-[#232926] transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t(lang, 'backBtn')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={requestCloseWizard}
                    className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1] hover:bg-[#ECF2EE] dark:hover:bg-[#232926] transition-colors"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {mode === 'create' && hasStep2MaterialInput && (
                    <button
                      type="button"
                      onClick={() => handleFinishWithMaterials(true)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'finishWithoutMaterials')}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      handleFinishWithMaterials(mode === 'create' && !hasStep2MaterialInput)
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    <span>
                      {mode === 'add-material'
                        ? t(lang, 'uploadAndMerge')
                        : hasStep2MaterialInput
                        ? t(lang, 'generateWorkspaceBtn')
                        : t(lang, 'finishWithoutMaterials')}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Wizard Cancel / AI Abort / Replace Syllabus Confirmation Guards */}
      <ConfirmDialog
        isOpen={confirmKind !== 'none'}
        title={
          confirmKind === 'abort-ai'
            ? t(lang, 'confirmAbortAiTitle')
            : confirmKind === 'replace-syllabus'
            ? t(lang, 'confirmReplaceSyllabusTitle')
            : t(lang, 'confirmDiscardWizardTitle')
        }
        description={
          confirmKind === 'abort-ai'
            ? t(lang, 'confirmAbortAiDesc')
            : confirmKind === 'replace-syllabus'
            ? t(lang, 'confirmReplaceSyllabusDesc', {
                code: existingCourse?.code || existingCourse?.title || 'COURSE',
              })
            : t(lang, 'confirmDiscardWizardDesc')
        }
        confirmLabel={
          confirmKind === 'abort-ai'
            ? t(lang, 'confirmAbortAiBtn')
            : confirmKind === 'replace-syllabus'
            ? t(lang, 'confirmProceedBtn')
            : t(lang, 'confirmCancelActionBtn')
        }
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone={confirmKind === 'replace-syllabus' ? 'warning' : 'danger'}
        onCancel={() => setConfirmKind('none')}
        onConfirm={() => {
          const kind = confirmKind;
          setConfirmKind('none');
          if (kind === 'abort-ai') {
            cancelInFlightRequest(true);
          } else if (kind === 'replace-syllabus') {
            void handleAnalyzeSyllabus(true);
          } else {
            onClose();
          }
        }}
      />
    </div>
  );
}
