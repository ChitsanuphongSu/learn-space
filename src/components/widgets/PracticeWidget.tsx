import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Layers,
  Upload,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Flame,
  Sparkles,
  Loader2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { Flashcard, FlashcardConfidence, Language, QuizQuestion } from '../../types';
import { t } from '../../i18n/translations';
import {
  formatIntervalPreview,
  isCardDueForReview,
  loadStudyStreak,
  recordStudyActivity,
  reviewFlashcard,
  sortCardsByReviewPriority,
} from '../../lib/spacedRepetition';
import { QuizEditorForm } from './QuizEditorForm';
import { ConfirmDialog } from '../ConfirmDialog';

interface PracticeWidgetProps {
  courseId: string;
  courseTitle: string;
  contextSummary: string;
  lang: Language;
  flashcards: Flashcard[];
  quizzes: QuizQuestion[];
  onChangeFlashcards: (next: Flashcard[]) => void;
  onChangeQuizzes: (next: QuizQuestion[]) => void;
  onNotifyUndo?: (text: string, onUndo: () => void) => void;
  onNotifyToast?: (text: string, kind?: 'ok' | 'err') => void;
  onAddMaterial: () => void;
}

const SM2_RATINGS: FlashcardConfidence[] = ['again', 'hard', 'good', 'easy'];

export function PracticeWidget({
  courseId,
  courseTitle,
  contextSummary,
  lang,
  flashcards,
  quizzes,
  onChangeFlashcards,
  onChangeQuizzes,
  onNotifyUndo,
  onNotifyToast,
  onAddMaterial,
}: PracticeWidgetProps) {
  const [subTab, setSubTab] = useState<'flashcards' | 'quiz'>(() =>
    flashcards.length === 0 && quizzes.length > 0 ? 'quiz' : 'flashcards'
  );
  const [deckFilter, setDeckFilter] = useState<'all' | 'due' | 'unmastered'>('all');
  const [studyStreak, setStudyStreak] = useState<number>(() => loadStudyStreak());
  const [focusMode, setFocusMode] = useState(false);

  // Flashcard state
  const [order, setOrder] = useState<string[]>(() => flashcards.map((c) => c.id));
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Custom flashcard editor state
  const [editorMode, setEditorMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardTopic, setCardTopic] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [confirmCardDiscard, setConfirmCardDiscard] = useState(false);

  // Custom quiz editor & AI generation state
  const [quizEditorMode, setQuizEditorMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const quizAbortRef = useRef<AbortController | null>(null);

  // Touch swipe tracking for mobile flashcards
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const justSwipedRef = useRef(false);

  // Quiz session state
  const [missedOnlyIds, setMissedOnlyIds] = useState<string[] | null>(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [isChecked, setIsChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    return () => {
      quizAbortRef.current?.abort();
    };
  }, []);

  // Reset state cleanly when switching courses
  useEffect(() => {
    quizAbortRef.current?.abort();
    setIsGeneratingQuiz(false);
    setSubTab(flashcards.length === 0 && quizzes.length > 0 ? 'quiz' : 'flashcards');
    setDeckFilter('all');
    setOrder(flashcards.map((c) => c.id));
    setCardIdx(0);
    setIsFlipped(false);
    setEditorMode('closed');
    setEditingCardId(null);
    setQuizEditorMode('closed');
    setEditingQuizId(null);
    setMissedOnlyIds(null);
    setQuizIdx(0);
    setSelectedOpt(null);
    setIsChecked(false);
    setScore(0);
    setUserAnswers({});
    setQuizFinished(false);
    setFocusMode(false);
    setStudyStreak(loadStudyStreak());
  }, [courseId]);

  // Keep card order synced when flashcards are added/edited/removed
  useEffect(() => {
    setOrder((prev) => {
      const idSet = new Set(flashcards.map((c) => c.id));
      const kept = prev.filter((id) => idSet.has(id));
      const added = flashcards.map((c) => c.id).filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [flashcards]);

  const dueCount = useMemo(
    () => flashcards.filter((c) => isCardDueForReview(c)).length,
    [flashcards]
  );
  const masteredCount = useMemo(
    () => flashcards.filter((c) => c.mastered).length,
    [flashcards]
  );

  const orderedCards = useMemo(() => {
    const byOrder = order
      .map((id) => flashcards.find((c) => c.id === id))
      .filter((c): c is Flashcard => Boolean(c));
    if (deckFilter === 'due') {
      return sortCardsByReviewPriority(byOrder.filter((c) => isCardDueForReview(c)));
    }
    if (deckFilter === 'unmastered') {
      return byOrder.filter((c) => !c.mastered);
    }
    return byOrder;
  }, [order, flashcards, deckFilter]);

  const activeQuizPool = useMemo(() => {
    if (!missedOnlyIds) return quizzes;
    const set = new Set(missedOnlyIds);
    const subset = quizzes.filter((q) => set.has(q.id));
    return subset.length > 0 ? subset : quizzes;
  }, [quizzes, missedOnlyIds]);

  const activeQuestion = activeQuizPool[quizIdx] || null;

  useEffect(() => {
    if (cardIdx >= orderedCards.length && orderedCards.length > 0) {
      setCardIdx(0);
      setIsFlipped(false);
    }
  }, [cardIdx, orderedCards.length]);

  useEffect(() => {
    if (quizIdx >= activeQuizPool.length && activeQuizPool.length > 0 && !quizFinished) {
      setQuizIdx(Math.max(0, activeQuizPool.length - 1));
      setSelectedOpt(null);
      setIsChecked(false);
    }
  }, [quizIdx, activeQuizPool.length, quizFinished]);

  const handleRateCard = (cardId: string, rating: FlashcardConfidence) => {
    const target = flashcards.find((c) => c.id === cardId);
    if (!target) return;
    const updatedCard = reviewFlashcard(target, rating);
    const nextList = flashcards.map((c) => (c.id === cardId ? updatedCard : c));

    const staysInCurrentView =
      deckFilter === 'all' ||
      (deckFilter === 'due' && isCardDueForReview(updatedCard)) ||
      (deckFilter === 'unmastered' && !updatedCard.mastered);

    setIsFlipped(false);
    setStudyStreak(recordStudyActivity());
    onChangeFlashcards(nextList);

    if (staysInCurrentView && orderedCards.length > 1) {
      setCardIdx((i) => (i + 1) % orderedCards.length);
    }
  };

  const handleCheckQuiz = () => {
    if (selectedOpt === null || !activeQuestion) return;
    setIsChecked(true);
    setUserAnswers((prev) => ({ ...prev, [activeQuestion.id]: selectedOpt }));
    if (selectedOpt === activeQuestion.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= activeQuizPool.length) {
      setQuizFinished(true);
      setStudyStreak(recordStudyActivity());
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedOpt(null);
      setIsChecked(false);
    }
  };

  const handleRestartQuiz = (subsetIds: string[] | null = null) => {
    setMissedOnlyIds(subsetIds);
    setQuizIdx(0);
    setSelectedOpt(null);
    setIsChecked(false);
    setScore(0);
    setUserAnswers({});
    setQuizFinished(false);
  };

  // Keyboard shortcuts for Flashcards (Space / Arrows / 1-4 SM-2 ratings) & Quiz (1-4 / Enter) & Escape Focus Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusMode) {
        setFocusMode(false);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (subTab === 'flashcards' && editorMode === 'closed' && orderedCards.length > 0) {
        const curr = orderedCards[cardIdx] || orderedCards[0];
        if (e.code === 'Space') {
          e.preventDefault();
          setIsFlipped((prev) => !prev);
        } else if (e.code === 'ArrowRight') {
          setIsFlipped(false);
          setCardIdx((i) => (i + 1) % orderedCards.length);
        } else if (e.code === 'ArrowLeft') {
          setIsFlipped(false);
          setCardIdx((i) => (i - 1 + orderedCards.length) % orderedCards.length);
        } else if (isFlipped && curr && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          const rating = SM2_RATINGS[Number(e.key) - 1];
          if (rating) handleRateCard(curr.id, rating);
        }
      } else if (
        subTab === 'quiz' &&
        quizEditorMode === 'closed' &&
        !quizFinished &&
        activeQuestion
      ) {
        if (!isChecked && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < activeQuestion.options.length) {
            e.preventDefault();
            setSelectedOpt(idx);
          }
        } else if (e.key === 'Enter') {
          if (!isChecked && selectedOpt !== null) {
            e.preventDefault();
            handleCheckQuiz();
          } else if (isChecked) {
            e.preventDefault();
            handleNextQuiz();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    subTab,
    editorMode,
    quizEditorMode,
    orderedCards,
    cardIdx,
    isFlipped,
    quizFinished,
    activeQuestion,
    isChecked,
    selectedOpt,
    quizIdx,
    activeQuizPool.length,
    focusMode,
  ]);

  const openAddCard = () => {
    setSubTab('flashcards');
    setEditorMode('add');
    setEditingCardId(null);
    setCardTopic('');
    setCardFront('');
    setCardBack('');
  };

  const openEditCard = (card: Flashcard) => {
    setEditorMode('edit');
    setEditingCardId(card.id);
    setCardTopic(card.topic);
    setCardFront(card.front);
    setCardBack(card.back);
  };

  const closeCardEditor = () => {
    setEditorMode('closed');
    setEditingCardId(null);
    setConfirmCardDiscard(false);
  };

  const requestCloseCardEditor = () => {
    if (editorMode === 'edit' && editingCardId) {
      const orig = flashcards.find((c) => c.id === editingCardId);
      const dirty =
        orig &&
        (cardTopic !== orig.topic || cardFront !== orig.front || cardBack !== orig.back);
      if (dirty) {
        setConfirmCardDiscard(true);
        return;
      }
    } else if (editorMode === 'add') {
      const dirty =
        cardTopic.trim().length > 0 || cardFront.trim().length > 0 || cardBack.trim().length > 0;
      if (dirty) {
        setConfirmCardDiscard(true);
        return;
      }
    }
    closeCardEditor();
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    const front = cardFront.trim().slice(0, 220);
    const back = cardBack.trim().slice(0, 420);
    const topic = cardTopic.trim().slice(0, 80) || t(lang, 'customTopicLabel');
    if (!front || !back) return;

    if (editorMode === 'edit' && editingCardId) {
      onChangeFlashcards(
        flashcards.map((c) => (c.id === editingCardId ? { ...c, topic, front, back } : c))
      );
    } else {
      const created: Flashcard = {
        id: `fc-${Date.now().toString(36)}`,
        topic,
        front,
        back,
        mastered: false,
      };
      onChangeFlashcards([created, ...flashcards].slice(0, 80));
      setOrder((prev) => [created.id, ...prev]);
      setDeckFilter('all');
      setCardIdx(0);
      setIsFlipped(false);
    }
    closeCardEditor();
  };

  const handleDeleteCard = (cardId: string) => {
    const previousCards = flashcards;
    setIsFlipped(false);
    onChangeFlashcards(flashcards.filter((c) => c.id !== cardId));
    if (editingCardId === cardId) closeCardEditor();
    onNotifyUndo?.(t(lang, 'cardDeletedToast'), () => onChangeFlashcards(previousCards));
  };

  // --- Quiz CRUD & AI Generation Handlers ---
  const openAddQuiz = () => {
    setSubTab('quiz');
    setQuizEditorMode('add');
    setEditingQuizId(null);
  };

  const openEditQuiz = (q: QuizQuestion) => {
    setQuizEditorMode('edit');
    setEditingQuizId(q.id);
  };

  const closeQuizEditor = () => {
    setQuizEditorMode('closed');
    setEditingQuizId(null);
  };

  const handleSaveQuiz = (payload: Omit<QuizQuestion, 'id'>) => {
    if (quizEditorMode === 'edit' && editingQuizId) {
      onChangeQuizzes(
        quizzes.map((q) => (q.id === editingQuizId ? { ...q, ...payload } : q))
      );
    } else {
      const created: QuizQuestion = {
        id: `qz-${Date.now().toString(36)}`,
        ...payload,
      };
      const next = [...quizzes, created].slice(0, 50);
      onChangeQuizzes(next);
      setMissedOnlyIds(null);
      setQuizFinished(false);
      setQuizIdx(next.length - 1);
      setSelectedOpt(null);
      setIsChecked(false);
    }
    closeQuizEditor();
  };

  const handleDeleteQuiz = (questionId: string) => {
    const previousQuizzes = quizzes;
    const next = quizzes.filter((q) => q.id !== questionId);
    if (editingQuizId === questionId) closeQuizEditor();
    setSelectedOpt(null);
    setIsChecked(false);
    onChangeQuizzes(next);
    onNotifyUndo?.(t(lang, 'quizDeletedToast'), () => onChangeQuizzes(previousQuizzes));
  };

  const handleGenerateMoreQuiz = async (focusTopics: string[] = []) => {
    if (isGeneratingQuiz) {
      quizAbortRef.current?.abort();
      quizAbortRef.current = null;
      setIsGeneratingQuiz(false);
      return;
    }

    const remainingSlots = 50 - quizzes.length;
    if (remainingSlots <= 0) {
      onNotifyToast?.(t(lang, 'quizLimitReached'), 'err');
      return;
    }

    setSubTab('quiz');
    setIsGeneratingQuiz(true);
    const controller = new AbortController();
    quizAbortRef.current = controller;

    try {
      const res = await fetch(`/api/generate-quiz?lang=${encodeURIComponent(lang)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Language': lang,
        },
        body: JSON.stringify({
          courseTitle,
          language: lang,
          focusTopics,
          contextSummary,
          existingQuestions: quizzes.map((q) => q.question).slice(0, 30),
          count: Math.min(5, remainingSlots),
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate quiz questions.');
      }

      const incoming: QuizQuestion[] = Array.isArray(data.quizzes) ? data.quizzes : [];
      if (incoming.length > 0) {
        const merged = [...quizzes, ...incoming].slice(0, 50);
        const addedIds = incoming.map((q) => q.id);
        onChangeQuizzes(merged);
        handleRestartQuiz(focusTopics.length > 0 ? addedIds : null);
        if (focusTopics.length === 0) {
          setQuizIdx(Math.max(0, merged.length - incoming.length));
        }
        onNotifyToast?.(t(lang, 'aiQuizAddedToast', { count: incoming.length }), 'ok');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      onNotifyToast?.(
        err instanceof Error ? err.message : 'Failed to generate questions.',
        'err'
      );
    } finally {
      quizAbortRef.current = null;
      setIsGeneratingQuiz(false);
    }
  };

  const renderCardEditorForm = () => (
    <form
      onSubmit={handleSaveCard}
      className="bg-white dark:bg-[#1B1E1D] border border-[#CFE3D8] dark:border-[#2C3A33] rounded-2xl p-5 space-y-3.5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {editorMode === 'edit' ? t(lang, 'editCardBtn') : t(lang, 'addCardBtn')}
          </h3>
          <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[10px] font-medium text-[#B45309] dark:text-[#FCD34D]">
            {t(lang, 'statusEditingMode')}
          </span>
        </div>
        <button
          type="button"
          onClick={requestCloseCardEditor}
          aria-label={t(lang, 'cancelBtn')}
          className="p-1 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#232A26]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        type="text"
        maxLength={80}
        value={cardTopic}
        onChange={(e) => setCardTopic(e.target.value)}
        placeholder={t(lang, 'cardTopicPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
      />
      <textarea
        rows={2}
        required
        maxLength={220}
        value={cardFront}
        onChange={(e) => setCardFront(e.target.value)}
        placeholder={t(lang, 'cardFrontPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-none"
      />
      <textarea
        rows={3}
        required
        maxLength={420}
        value={cardBack}
        onChange={(e) => setCardBack(e.target.value)}
        placeholder={t(lang, 'cardBackPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-none"
      />

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={requestCloseCardEditor}
          className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#EEF4F0] dark:hover:bg-[#232A26]"
        >
          {t(lang, 'cancelBtn')}
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{t(lang, 'saveChanges')}</span>
        </button>
      </div>
    </form>
  );

  if (
    flashcards.length === 0 &&
    quizzes.length === 0 &&
    editorMode === 'closed' &&
    quizEditorMode === 'closed'
  ) {
    return (
      <section className="space-y-5 max-w-2xl mx-auto">
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center">
          <Layers className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'noMaterialTitle')}
          </h3>
          <p className="mt-1.5 text-sm text-[#5B6B63] dark:text-[#9BA8A1] max-w-md mx-auto">
            {t(lang, 'noMaterialDesc')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onAddMaterial}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>{t(lang, 'addMaterials')}</span>
            </button>
            <button
              type="button"
              onClick={openAddCard}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addCardBtn')}</span>
            </button>
            <button
              type="button"
              onClick={openAddQuiz}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addQuizBtn')}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activeCard = orderedCards[cardIdx] || orderedCards[0] || null;
  const editingQuizObj = editingQuizId ? quizzes.find((q) => q.id === editingQuizId) || null : null;

  const handleShuffle = () => {
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
    setCardIdx(0);
    setIsFlipped(false);
  };

  const handleToggleMastered = (cardId: string) => {
    const target = flashcards.find((c) => c.id === cardId);
    if (!target) return;
    if ((deckFilter === 'unmastered' || deckFilter === 'due') && !target.mastered) {
      setIsFlipped(false);
    }
    setStudyStreak(recordStudyActivity());
    onChangeFlashcards(
      flashcards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              mastered: !c.mastered,
              nextReviewAt: !c.mastered
                ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
                : undefined,
            }
          : c
      )
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    justSwipedRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || orderedCards.length <= 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      justSwipedRef.current = true;
      setIsFlipped(false);
      if (dx < 0) {
        setCardIdx((i) => (i + 1) % orderedCards.length);
      } else {
        setCardIdx((i) => (i - 1 + orderedCards.length) % orderedCards.length);
      }
      window.setTimeout(() => {
        justSwipedRef.current = false;
      }, 250);
    }
  };

  const missedQuestions = quizFinished
    ? activeQuizPool.filter((q) => userAnswers[q.id] !== q.correctIndex)
    : [];

  return (
    <section
      className={
        focusMode
          ? 'fixed inset-0 z-50 bg-[#F5F8F6] dark:bg-[#111413] overflow-y-auto px-4 py-3 sm:p-6'
          : 'space-y-6'
      }
    >
      {focusMode ? (
        <div className="max-w-2xl mx-auto mb-4 flex items-center justify-between gap-2 pb-3 border-b border-[#DCE7E1] dark:border-[#252C28]">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="text-xs sm:text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] truncate">
              {courseTitle}
            </span>
            {studyStreak > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-mono-num font-medium text-[#15803D] dark:text-[#86EFAC] shrink-0">
                <Flame className="w-3.5 h-3.5" />
                <span>{studyStreak}d</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] transition-colors whitespace-nowrap shrink-0"
          >
            <Minimize2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
            <span>{t(lang, 'exitFocusBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
              {t(lang, 'tabPractice')}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
              <span>
                {masteredCount}/{flashcards.length} {t(lang, 'mastered')} · {quizzes.length}{' '}
                {t(lang, 'quizzes')}
              </span>
              {studyStreak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono-num font-medium text-[#15803D] dark:text-[#86EFAC]">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{t(lang, 'studyStreakBadge', { count: studyStreak })}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E]">
              <button
                type="button"
                onClick={() => setSubTab('flashcards')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                  subTab === 'flashcards'
                    ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                    : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                }`}
              >
                {t(lang, 'flashcardsTab')} ({flashcards.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('quiz')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                  subTab === 'quiz'
                    ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                    : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                }`}
              >
                {t(lang, 'quizTab')} ({quizzes.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFocusMode(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
              <span>{t(lang, 'focusModeBtn')}</span>
            </button>

            {subTab === 'flashcards' ? (
              <button
                type="button"
                disabled={flashcards.length >= 80}
                onClick={openAddCard}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                <span>{t(lang, 'addCardBtn')}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={quizzes.length >= 50}
                  onClick={openAddQuiz}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                  <span>{t(lang, 'addQuizBtn')}</span>
                </button>
                <button
                  type="button"
                  disabled={!isGeneratingQuiz && quizzes.length >= 50}
                  onClick={() => handleGenerateMoreQuiz([])}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ECFDF5] dark:bg-[#172A20] border border-[#BFE8D1] dark:border-[#284B39] text-xs font-medium text-[#14532D] dark:text-[#A7F3D0] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap disabled:opacity-45"
                >
                  {isGeneratingQuiz ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t(lang, 'generatingMoreQuiz')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t(lang, 'generateMoreQuizBtn')}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'flashcards' ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {editorMode !== 'closed' && renderCardEditorForm()}

          {flashcards.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF4F0] dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E]">
                <button
                  type="button"
                  onClick={() => {
                    setDeckFilter('all');
                    setCardIdx(0);
                    setIsFlipped(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    deckFilter === 'all'
                      ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'filterAllCards')} ({flashcards.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeckFilter('due');
                    setCardIdx(0);
                    setIsFlipped(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    deckFilter === 'due'
                      ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                      : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                  }`}
                >
                  {t(lang, 'filterDueCards')} ({dueCount})
                </button>
                {flashcards.length - masteredCount !== dueCount && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeckFilter('unmastered');
                      setCardIdx(0);
                      setIsFlipped(false);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      deckFilter === 'unmastered'
                        ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                        : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                    }`}
                  >
                    {t(lang, 'filterUnmastered')} ({flashcards.length - masteredCount})
                  </button>
                )}
              </div>

              {activeCard && (
                <div className="flex items-center gap-3">
                  <span>
                    {activeCard.topic} · {cardIdx + 1} / {orderedCards.length}
                  </span>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1.5 hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>{t(lang, 'shuffleDeck')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {flashcards.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center space-y-3">
              <Layers className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto" />
              <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                {t(lang, 'noMaterialDesc')}
              </p>
            </div>
          ) : !activeCard ? (
            <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center">
              <CheckCircle2 className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-3" />
              <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3]">
                {t(lang, deckFilter === 'due' ? 'allDueDoneNote' : 'allMasteredNote')}
              </p>
              <button
                type="button"
                onClick={() => setDeckFilter('all')}
                className="mt-4 px-4 py-2 rounded-xl border border-[#DCE6E0] dark:border-[#2B312E] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926]"
              >
                {t(lang, 'filterAllCards')}
              </button>
            </div>
          ) : (
            <>
              <div className="h-1.5 w-full rounded-full bg-[#E3EDE7] dark:bg-[#232A26] overflow-hidden">
                <div
                  className="h-full bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-200"
                  style={{ width: `${Math.round(((cardIdx + 1) / orderedCards.length) * 100)}%` }}
                />
              </div>

              {/* Auto-sizing CSS Grid 3D Flip Card with Mobile Touch Swipe */}
              <div
                role="button"
                tabIndex={0}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                onClick={() => {
                  if (justSwipedRef.current) return;
                  setIsFlipped((prev) => !prev);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsFlipped((prev) => !prev);
                }}
                className="perspective-1200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-2xl"
              >
                <div
                  className={`grid transition-transform duration-300 preserve-3d ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front Face */}
                  <div
                    aria-hidden={isFlipped}
                    className={`col-start-1 row-start-1 backface-hidden bg-white dark:bg-[#1B1E1D] border border-[#DCE7E1] dark:border-[#2B312E] rounded-2xl flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(20,38,28,0.04)] transition-opacity duration-200 ${
                      focusMode ? 'min-h-[210px] sm:min-h-[260px] p-5 sm:p-8' : 'min-h-[260px] p-7 sm:p-8'
                    } ${isFlipped ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                      <span className="font-medium text-[#15803D] dark:text-[#86EFAC]">
                        {t(lang, 'questionSide')}
                      </span>
                      {activeCard.mastered && (
                        <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#86EFAC]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t(lang, 'mastered')}
                          {activeCard.intervalDays ? ` · ${activeCard.intervalDays}d` : ''}
                        </span>
                      )}
                    </div>

                    <p className="text-lg sm:text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3] text-center leading-relaxed break-words">
                      {activeCard.front}
                    </p>

                    <p className="text-xs text-center text-[#73857C] dark:text-[#8E9C95]">
                      {t(lang, 'swipeHint')}
                    </p>
                  </div>

                  {/* Back Face */}
                  <div
                    aria-hidden={!isFlipped}
                    className={`col-start-1 row-start-1 backface-hidden rotate-y-180 bg-[#F4FBF7] dark:bg-[#17241D] border border-[#A7F3D0] dark:border-[#2D4D3B] rounded-2xl flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(20,38,28,0.04)] transition-opacity duration-200 ${
                      focusMode ? 'min-h-[210px] sm:min-h-[260px] p-5 sm:p-8' : 'min-h-[260px] p-7 sm:p-8'
                    } ${isFlipped ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#15803D] dark:text-[#86EFAC]">
                      <span className="font-medium">{t(lang, 'answerSide')}</span>
                      <span className="truncate max-w-[180px]">{activeCard.topic}</span>
                    </div>

                    <p className="text-base sm:text-lg text-[#14261C] dark:text-[#ECF5F0] text-center leading-relaxed break-words">
                      {activeCard.back}
                    </p>

                    <p className="text-xs text-center text-[#4B6B5A] dark:text-[#8AB39C]">
                      {t(lang, 'sm2ShortcutHint')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Spaced Repetition (SM-2 Lite) Recall Rating Bar when Flipped */}
              {isFlipped && (
                <div className="bg-white dark:bg-[#1B1E1D] border border-[#DCE7E1] dark:border-[#2B312E] rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
                  <p className="text-xs font-medium text-center text-[#4B5B53] dark:text-[#A3B2AA]">
                    {t(lang, 'sm2PromptLabel')}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleRateCard(activeCard.id, 'again')}
                      className="px-3 py-2 rounded-xl border border-[#F5D0D0] dark:border-[#4B2525] bg-[#FEF7F7] dark:bg-[#241616] hover:border-[#DC2626] text-center transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                        1 · {t(lang, 'sm2Again')}
                      </span>
                      <span className="block text-[11px] font-mono-num text-[#7F4A4A] dark:text-[#C89A9A] mt-0.5">
                        {formatIntervalPreview(activeCard, 'again', lang)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRateCard(activeCard.id, 'hard')}
                      className="px-3 py-2 rounded-xl border border-[#F2DEC0] dark:border-[#483A22] bg-[#FFFDF7] dark:bg-[#231E15] hover:border-[#B45309] text-center transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]">
                        2 · {t(lang, 'sm2Hard')}
                      </span>
                      <span className="block text-[11px] font-mono-num text-[#7C5E3A] dark:text-[#C9B38C] mt-0.5">
                        {formatIntervalPreview(activeCard, 'hard', lang)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRateCard(activeCard.id, 'good')}
                      className="px-3 py-2 rounded-xl border border-[#BFE8D1] dark:border-[#284B39] bg-[#F4FBF7] dark:bg-[#17271F] hover:border-[#15803D] text-center transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]">
                        3 · {t(lang, 'sm2Good')}
                      </span>
                      <span className="block text-[11px] font-mono-num text-[#4B6B5A] dark:text-[#96BFA7] mt-0.5">
                        {formatIntervalPreview(activeCard, 'good', lang)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRateCard(activeCard.id, 'easy')}
                      className="px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-center transition-colors"
                    >
                      <span className="block text-xs font-semibold">
                        4 · {t(lang, 'sm2Easy')}
                      </span>
                      <span className="block text-[11px] font-mono-num text-white/85 mt-0.5">
                        {formatIntervalPreview(activeCard, 'easy', lang)}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Card Navigation Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIdx((i) => (i - 1 + orderedCards.length) % orderedCards.length);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{t(lang, 'prevCard')}</span>
                </button>

                {!isFlipped && (
                  <button
                    type="button"
                    onClick={() => handleToggleMastered(activeCard.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                      activeCard.mastered
                        ? 'bg-[#D1FAE5] dark:bg-[#1E3B2C] text-[#14532D] dark:text-[#A7F3D0]'
                        : 'bg-[#15803D] hover:bg-[#166534] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {activeCard.mastered ? t(lang, 'needsReview') : t(lang, 'markMastered')}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIdx((i) => (i + 1) % orderedCards.length);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
                >
                  <span>{t(lang, 'nextCard')}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quiet Card Management Row */}
              <div className="flex items-center justify-center gap-4 pt-1 text-xs text-[#6B7E74] dark:text-[#8E9E96]">
                <button
                  type="button"
                  onClick={() => openEditCard(activeCard)}
                  className="inline-flex items-center gap-1 hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t(lang, 'editCardBtn')}</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCard(activeCard.id)}
                  className="inline-flex items-center gap-1 hover:text-[#DC2626] dark:hover:text-[#FCA5A5] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'deleteCardBtn')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-5">
          {quizEditorMode !== 'closed' && (
            <QuizEditorForm
              lang={lang}
              mode={quizEditorMode}
              initialQuestion={editingQuizObj}
              onSave={handleSaveQuiz}
              onCancel={closeQuizEditor}
            />
          )}

          {quizzes.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center space-y-4">
              <Layers className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto" />
              <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
                {t(lang, 'noMaterialDesc')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={openAddQuiz}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'addQuizBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateMoreQuiz([])}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                  <span>{t(lang, 'generateMoreQuizBtn')}</span>
                </button>
              </div>
            </div>
          ) : quizFinished ? (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-8 text-center shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
                <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC]">
                  {t(lang, 'quizScoreSummary')}
                </p>
                <p className="mt-2 font-mono-num text-4xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {score} / {activeQuizPool.length}
                </p>
                <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
                  {Math.round((score / Math.max(1, activeQuizPool.length)) * 100)}%
                </p>

                {missedQuestions.length === 0 && (
                  <p className="mt-3 text-sm font-medium text-[#15803D] dark:text-[#86EFAC]">
                    {t(lang, 'perfectQuizNote')}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  {missedQuestions.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRestartQuiz(missedQuestions.map((q) => q.id))}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{t(lang, 'retakeMissedBtn', { count: missedQuestions.length })}</span>
                      </button>

                      {quizzes.length < 50 && (
                        <button
                          type="button"
                          disabled={isGeneratingQuiz}
                          onClick={() =>
                            handleGenerateMoreQuiz(
                              Array.from(new Set(missedQuestions.map((q) => q.topic)))
                            )
                          }
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ECFDF5] dark:bg-[#172A20] border border-[#BFE8D1] dark:border-[#284B39] text-[#14532D] dark:text-[#A7F3D0] text-sm font-medium hover:border-[#15803D] transition-colors disabled:opacity-50"
                        >
                          {isGeneratingQuiz ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          <span>
                            {isGeneratingQuiz
                              ? t(lang, 'generatingMoreQuiz')
                              : t(lang, 'focusWeakTopicsBtn')}
                          </span>
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRestartQuiz(null)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      missedQuestions.length > 0
                        ? 'border border-[#D4E2DB] dark:border-[#2F3834] text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926]'
                        : 'bg-[#15803D] hover:bg-[#166534] text-white'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t(lang, 'quizRestart')}</span>
                  </button>
                </div>
              </div>

              {missedQuestions.length > 0 && (
                <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'reviewMissedHeading')} ({missedQuestions.length})
                  </h3>
                  <ul className="divide-y divide-[#EDF2EF] dark:divide-[#262C29]">
                    {missedQuestions.map((q) => {
                      const pickedIdx = userAnswers[q.id];
                      const pickedText =
                        pickedIdx !== undefined && q.options[pickedIdx] !== undefined
                          ? q.options[pickedIdx]
                          : '—';
                      const correctText = q.options[q.correctIndex] || '—';

                      return (
                        <li key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                          <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] leading-snug">
                            {q.question}
                          </p>
                          <div className="space-y-1 text-xs">
                            <p className="text-[#B91C1C] dark:text-[#FCA5A5]">
                              <span className="font-semibold">{t(lang, 'yourAnswerLabel')}: </span>
                              {pickedText}
                            </p>
                            <p className="text-[#15803D] dark:text-[#86EFAC]">
                              <span className="font-semibold">
                                {t(lang, 'correctAnswerLabel')}:{' '}
                              </span>
                              {correctText}
                            </p>
                          </div>
                          {q.explanation && (
                            <p className="text-xs text-[#4B5B53] dark:text-[#A8B7AF] leading-relaxed pt-0.5">
                              {q.explanation}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : activeQuestion ? (
            <>
              <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#5B6B63] dark:text-[#A3B2AA] tabular-nums">
                    <span>{activeQuestion.topic}</span>
                    <span>
                      {quizIdx + 1} / {activeQuizPool.length}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E3EDE7] dark:bg-[#232A26] overflow-hidden">
                    <div
                      className="h-full bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-200"
                      style={{
                        width: `${Math.round(((quizIdx + 1) / activeQuizPool.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <h3 className="text-base sm:text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-relaxed">
                  {activeQuestion.question}
                </h3>

                <div className="space-y-2.5">
                  {activeQuestion.options.map((opt, idx) => {
                    const isSelected = selectedOpt === idx;
                    const isCorrectOpt = idx === activeQuestion.correctIndex;
                    let style =
                      'border-[#E2EAE6] dark:border-[#2B312E] hover:border-[#86EFAC] bg-[#FAFDFB] dark:bg-[#151817]';

                    if (isChecked) {
                      if (isCorrectOpt) {
                        style =
                          'border-[#15803D] bg-[#ECFDF5] dark:bg-[#162C21] dark:border-[#86EFAC]';
                      } else if (isSelected && !isCorrectOpt) {
                        style =
                          'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#2C1919] dark:border-[#F87171]';
                      }
                    } else if (isSelected) {
                      style =
                        'border-[#15803D] bg-[#F0FDF4] dark:bg-[#182920] dark:border-[#86EFAC]';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isChecked}
                        onClick={() => setSelectedOpt(idx)}
                        className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-colors flex items-start gap-3 ${style}`}
                      >
                        <span className="font-mono-num text-xs font-semibold text-[#5B6B63] dark:text-[#9BA8A1] mt-0.5">
                          {idx + 1}.
                        </span>
                        <span className="flex-1 text-[#14261C] dark:text-[#F1F5F3]">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isChecked && (
                  <div className="rounded-xl bg-[#F6FAF8] dark:bg-[#161E1A] border border-[#DCEAE2] dark:border-[#28352E] p-4 space-y-1.5">
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        selectedOpt === activeQuestion.correctIndex
                          ? 'text-[#15803D] dark:text-[#86EFAC]'
                          : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {selectedOpt === activeQuestion.correctIndex ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t(lang, 'quizCorrect')}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>{t(lang, 'quizIncorrect')}</span>
                        </>
                      )}
                    </div>
                    {activeQuestion.explanation && (
                      <p className="text-sm text-[#374B40] dark:text-[#C4D3CB] leading-relaxed">
                        {activeQuestion.explanation}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="hidden sm:inline text-xs text-[#73857C] dark:text-[#8E9C95]">
                    {t(lang, 'quizShortcutHint')}
                  </span>
                  {!isChecked ? (
                    <button
                      type="button"
                      disabled={selectedOpt === null}
                      onClick={handleCheckQuiz}
                      className="ml-auto px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors disabled:opacity-45"
                    >
                      {t(lang, 'quizSubmit')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="ml-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
                    >
                      <span>
                        {quizIdx + 1 >= activeQuizPool.length
                          ? t(lang, 'quizFinishBtn')
                          : t(lang, 'quizNext')}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Quiet Quiz Question Management Row */}
              <div className="flex items-center justify-center gap-4 pt-1 text-xs text-[#6B7E74] dark:text-[#8E9E96]">
                <button
                  type="button"
                  onClick={() => openEditQuiz(activeQuestion)}
                  className="inline-flex items-center gap-1 hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t(lang, 'editQuizBtn')}</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => handleDeleteQuiz(activeQuestion.id)}
                  className="inline-flex items-center gap-1 hover:text-[#DC2626] dark:hover:text-[#FCA5A5] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'deleteQuizBtn')}</span>
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmCardDiscard}
        title={t(lang, 'confirmDiscardEditTitle')}
        description={t(lang, 'confirmDiscardEditDesc')}
        confirmLabel={t(lang, 'confirmCancelActionBtn')}
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmCardDiscard(false)}
        onConfirm={closeCardEditor}
      />
    </section>
  );
}
