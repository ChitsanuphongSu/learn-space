import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Language, QuizQuestion } from '../../types';
import { t } from '../../i18n/translations';
import { ConfirmDialog } from '../ConfirmDialog';

interface QuizEditorFormProps {
  lang: Language;
  mode: 'add' | 'edit';
  initialQuestion?: QuizQuestion | null;
  onSave: (payload: Omit<QuizQuestion, 'id'>) => void;
  onCancel: () => void;
}

export function QuizEditorForm({
  lang,
  mode,
  initialQuestion,
  onSave,
  onCancel,
}: QuizEditorFormProps) {
  const [topic, setTopic] = useState(initialQuestion?.topic || '');
  const [question, setQuestion] = useState(initialQuestion?.question || '');
  const [options, setOptions] = useState<[string, string, string, string]>(() => [
    initialQuestion?.options[0] || '',
    initialQuestion?.options[1] || '',
    initialQuestion?.options[2] || '',
    initialQuestion?.options[3] || '',
  ]);
  const [correctIndex, setCorrectIndex] = useState<number>(initialQuestion?.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(initialQuestion?.explanation || '');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const requestCancel = () => {
    const dirty = initialQuestion
      ? topic !== initialQuestion.topic ||
        question !== initialQuestion.question ||
        explanation !== (initialQuestion.explanation || '') ||
        correctIndex !== initialQuestion.correctIndex ||
        options.some((opt, idx) => opt !== (initialQuestion.options[idx] || ''))
      : topic.trim().length > 0 ||
        question.trim().length > 0 ||
        explanation.trim().length > 0 ||
        options.some((opt) => opt.trim().length > 0);
    if (dirty) {
      setConfirmDiscard(true);
    } else {
      onCancel();
    }
  };

  useEffect(() => {
    setTopic(initialQuestion?.topic || '');
    setQuestion(initialQuestion?.question || '');
    setOptions([
      initialQuestion?.options[0] || '',
      initialQuestion?.options[1] || '',
      initialQuestion?.options[2] || '',
      initialQuestion?.options[3] || '',
    ]);
    setCorrectIndex(initialQuestion?.correctIndex ?? 0);
    setExplanation(initialQuestion?.explanation || '');
  }, [initialQuestion, mode]);

  const handleOptionChange = (idx: number, val: string) => {
    setOptions((prev) => {
      const next = [...prev] as [string, string, string, string];
      next[idx] = val.slice(0, 200);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQuestion = question.trim().slice(0, 320);
    const cleanOptions = options.map((opt) => opt.trim().slice(0, 200));
    if (!cleanQuestion || cleanOptions.some((opt) => !opt)) return;

    onSave({
      topic: topic.trim().slice(0, 80) || t(lang, 'customTopicLabel'),
      question: cleanQuestion,
      options: cleanOptions,
      correctIndex: Math.max(0, Math.min(3, correctIndex)),
      explanation: explanation.trim().slice(0, 420),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#1B1E1D] border border-[#CFE3D8] dark:border-[#2C3A33] rounded-2xl p-5 space-y-3.5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {mode === 'edit' ? t(lang, 'editQuizBtn') : t(lang, 'addQuizBtn')}
          </h3>
          <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[10px] font-medium text-[#B45309] dark:text-[#FCD34D]">
            {t(lang, 'statusEditingMode')}
          </span>
        </div>
        <button
          type="button"
          onClick={requestCancel}
          aria-label={t(lang, 'cancelBtn')}
          className="p-1 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#232A26]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        type="text"
        maxLength={80}
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder={t(lang, 'quizTopicPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
      />

      <textarea
        rows={2}
        required
        maxLength={320}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder={t(lang, 'quizQuestionPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-none"
      />

      <div className="space-y-2">
        <p className="text-xs font-medium text-[#5B6B63] dark:text-[#9BA8A1]">
          {t(lang, 'quizCorrectOptionLabel')}
        </p>
        {options.map((opt, idx) => {
          const isCorrect = correctIndex === idx;
          return (
            <div key={idx} className="flex items-center gap-2.5">
              <input
                type="radio"
                name="quiz-correct-option"
                checked={isCorrect}
                onChange={() => setCorrectIndex(idx)}
                aria-label={`${t(lang, 'quizCorrectOptionLabel')} ${idx + 1}`}
                className="w-4 h-4 accent-[#15803D] shrink-0 cursor-pointer"
              />
              <span className="font-mono-num text-xs font-semibold text-[#5B6B63] dark:text-[#9BA8A1] w-4">
                {idx + 1}.
              </span>
              <input
                type="text"
                required
                maxLength={200}
                value={opt}
                onChange={(e) => handleOptionChange(idx, e.target.value)}
                placeholder={t(lang, 'quizOptionPlaceholder', { num: idx + 1 })}
                className={`flex-1 px-3 py-1.5 text-sm rounded-xl border text-[#14261C] dark:text-[#F1F5F3] focus:outline-none transition-colors ${
                  isCorrect
                    ? 'bg-[#ECFDF5]/65 dark:bg-[#16271F] border-[#15803D] dark:border-[#86EFAC]'
                    : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] focus:border-[#15803D]'
                }`}
              />
            </div>
          );
        })}
      </div>

      <textarea
        rows={2}
        maxLength={420}
        value={explanation}
        onChange={(e) => setExplanation(e.target.value)}
        placeholder={t(lang, 'quizExplanationPlaceholder')}
        className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-none"
      />

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={requestCancel}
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

      <ConfirmDialog
        isOpen={confirmDiscard}
        title={t(lang, 'confirmDiscardEditTitle')}
        description={t(lang, 'confirmDiscardEditDesc')}
        confirmLabel={t(lang, 'confirmCancelActionBtn')}
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onCancel();
        }}
      />
    </form>
  );
}
