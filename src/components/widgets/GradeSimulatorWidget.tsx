import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  RotateCcw,
  Sliders,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Check,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { GradeItem, Language, TargetGrade } from '../../types';
import { t } from '../../i18n/translations';
import { ConfirmDialog } from '../ConfirmDialog';
import {
  GRADE_SCALES,
  type GradeScalePreset,
  computeLetterGrade,
  computeWeightedTotal,
  loadGradeScalePreset,
  saveGradeScalePreset,
} from '../../lib/gradeMath';

export {
  GRADE_SCALES,
  type GradeScalePreset,
  computeLetterGrade,
  computeWeightedTotal,
  loadGradeScalePreset,
  saveGradeScalePreset,
};

interface GradeSimulatorWidgetProps {
  lang: Language;
  gradeItems: GradeItem[];
  targetGrade: TargetGrade;
  scalePreset: GradeScalePreset;
  onChangeScalePreset: (next: GradeScalePreset) => void;
  onChangeGrades: (items: GradeItem[], nextTarget: TargetGrade) => void;
  onNotifyUndo?: (text: string, onUndo: () => void) => void;
  onSyncSyllabus: () => void;
}

export function GradeSimulatorWidget({
  lang,
  gradeItems,
  targetGrade,
  scalePreset,
  onChangeScalePreset,
  onChangeGrades,
  onNotifyUndo,
  onSyncSyllabus,
}: GradeSimulatorWidgetProps) {
  const [isEditingRubric, setIsEditingRubric] = useState(false);
  const [rubricSnapshot, setRubricSnapshot] = useState<GradeItem[] | null>(null);
  const [confirmAction, setConfirmAction] = useState<'none' | 'reset-scores' | 'cancel-rubric'>('none');
  const [newLabel, setNewLabel] = useState('');
  const [newWeight, setNewWeight] = useState('20');
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});
  const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});

  const toggleRubricEdit = () => {
    if (isEditingRubric) {
      // Commit & normalize any remaining drafts cleanly before exiting edit mode
      const normalized = gradeItems.map((it, idx) => {
        const rawLabel = labelDrafts[it.id] !== undefined ? labelDrafts[it.id].trim() : it.label.trim();
        const rawWeight = weightDrafts[it.id];
        const parsedW = rawWeight !== undefined ? Math.round(Number(rawWeight)) : it.weight;
        return {
          ...it,
          label: rawLabel.slice(0, 80) || it.label.trim() || `Component ${idx + 1}`,
          weight: Number.isFinite(parsedW) && parsedW >= 1 ? Math.min(100, parsedW) : it.weight || 10,
        };
      });
      onChangeGrades(normalized, targetGrade);
      setWeightDrafts({});
      setLabelDrafts({});
      setRubricSnapshot(null);
      setIsEditingRubric(false);
    } else {
      const nextWeights: Record<string, string> = {};
      const nextLabels: Record<string, string> = {};
      gradeItems.forEach((it) => {
        nextWeights[it.id] = String(it.weight);
        nextLabels[it.id] = it.label;
      });
      setRubricSnapshot(gradeItems.map((it) => ({ ...it })));
      setWeightDrafts(nextWeights);
      setLabelDrafts(nextLabels);
      setIsEditingRubric(true);
    }
  };

  const requestCancelRubricEdit = () => {
    const isChanged =
      rubricSnapshot && JSON.stringify(rubricSnapshot) !== JSON.stringify(gradeItems);
    if (isChanged) {
      setConfirmAction('cancel-rubric');
      return;
    }
    setWeightDrafts({});
    setLabelDrafts({});
    setRubricSnapshot(null);
    setIsEditingRubric(false);
  };

  const handleAddComponent = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim().slice(0, 80);
    const parsedW = Math.round(Number(newWeight));
    const weight = Number.isFinite(parsedW) && parsedW >= 1 ? Math.min(100, parsedW) : 10;
    if (!label) return;

    const added: GradeItem = {
      id: `grade-${Date.now().toString(36)}`,
      label,
      weight,
      currentScore: 75,
      maxScore: 100,
      locked: false,
    };
    const nextItems = [...gradeItems, added].slice(0, 25);
    const wasEmpty = gradeItems.length === 0;
    onChangeGrades(nextItems, targetGrade);
    setWeightDrafts((prev) => ({ ...prev, [added.id]: String(added.weight) }));
    setLabelDrafts((prev) => ({ ...prev, [added.id]: added.label }));
    if (wasEmpty && weight < 100) {
      setIsEditingRubric(true);
    }
    setNewLabel('');
    setNewWeight(String(Math.max(10, Math.min(100, 100 - nextItems.reduce((s, i) => s + i.weight, 0)) || 20)));
  };

  const handleDraftLabelChange = (id: string, val: string) => {
    const sliced = val.slice(0, 80);
    setLabelDrafts((prev) => ({ ...prev, [id]: sliced }));
    if (sliced.trim()) {
      onChangeGrades(
        gradeItems.map((it) => (it.id === id ? { ...it, label: sliced } : it)),
        targetGrade
      );
    }
  };

  const handleDraftLabelBlur = (id: string, idx: number) => {
    const current = (labelDrafts[id] ?? '').trim();
    const fallback = gradeItems.find((it) => it.id === id)?.label.trim() || `Component ${idx + 1}`;
    const finalLabel = current || fallback;
    setLabelDrafts((prev) => ({ ...prev, [id]: finalLabel }));
    onChangeGrades(
      gradeItems.map((it) => (it.id === id ? { ...it, label: finalLabel } : it)),
      targetGrade
    );
  };

  const handleDraftWeightChange = (id: string, raw: string) => {
    if (raw !== '' && !/^\d{0,3}$/.test(raw)) return;
    setWeightDrafts((prev) => ({ ...prev, [id]: raw }));
    if (raw !== '') {
      const parsed = Math.round(Number(raw));
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
        onChangeGrades(
          gradeItems.map((it) => (it.id === id ? { ...it, weight: parsed } : it)),
          targetGrade
        );
      }
    }
  };

  const handleDraftWeightBlur = (id: string) => {
    const raw = weightDrafts[id];
    const existing = gradeItems.find((it) => it.id === id)?.weight ?? 10;
    const parsed = raw !== undefined && raw !== '' ? Math.round(Number(raw)) : existing;
    const clamped = Number.isFinite(parsed) ? Math.max(1, Math.min(100, parsed)) : existing;
    setWeightDrafts((prev) => ({ ...prev, [id]: String(clamped) }));
    onChangeGrades(
      gradeItems.map((it) => (it.id === id ? { ...it, weight: clamped } : it)),
      targetGrade
    );
  };

  const handleDeleteComponent = (id: string) => {
    const previousItems = gradeItems;
    const removed = gradeItems.find((it) => it.id === id);
    setWeightDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setLabelDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    onChangeGrades(
      gradeItems.filter((it) => it.id !== id),
      targetGrade
    );
    if (removed) {
      onNotifyUndo?.(
        t(lang, 'gradeItemDeletedUndoToast', { label: removed.label }),
        () => {
          onChangeGrades(previousItems, targetGrade);
          setWeightDrafts((prev) => ({ ...prev, [removed.id]: String(removed.weight) }));
          setLabelDrafts((prev) => ({ ...prev, [removed.id]: removed.label }));
        }
      );
    }
  };

  const applyTemplate = (preset: 'lecture' | 'lab' | 'exams') => {
    const base = Date.now().toString(36);
    const items: GradeItem[] =
      preset === 'lecture'
        ? [
            { id: `grade-${base}-1`, label: t(lang, 'tplMidterm'), weight: 30, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-2`, label: t(lang, 'tplFinal'), weight: 40, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-3`, label: t(lang, 'tplAssignments'), weight: 30, currentScore: 75, maxScore: 100, locked: false },
          ]
        : preset === 'lab'
        ? [
            { id: `grade-${base}-1`, label: t(lang, 'tplMidterm'), weight: 25, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-2`, label: t(lang, 'tplFinal'), weight: 35, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-3`, label: t(lang, 'tplLabs'), weight: 20, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-4`, label: t(lang, 'tplProject'), weight: 20, currentScore: 75, maxScore: 100, locked: false },
          ]
        : [
            { id: `grade-${base}-1`, label: t(lang, 'tplMidterm'), weight: 40, currentScore: 75, maxScore: 100, locked: false },
            { id: `grade-${base}-2`, label: t(lang, 'tplFinal'), weight: 60, currentScore: 75, maxScore: 100, locked: false },
          ];
    onChangeGrades(items, targetGrade);
  };

  if (gradeItems.length === 0) {
    return (
      <section className="space-y-6">
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-8 sm:p-10 text-center">
          <Sliders className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'gradeSimTitle')}
          </h3>
          <p className="mt-1.5 text-sm text-[#5B6B63] dark:text-[#9BA8A1] max-w-md mx-auto">
            {t(lang, 'manualGradeEmptyHint')}
          </p>

          <form
            onSubmit={handleAddComponent}
            className="mt-6 max-w-lg mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-left"
          >
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={t(lang, 'componentNamePlaceholder')}
              maxLength={80}
              className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={100}
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                aria-label={t(lang, 'weightPercentLabel')}
                className="w-20 px-3 py-2 text-sm font-mono-num rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
              />
              <span className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">%</span>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addGradeComponent')}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EDF3EF] dark:border-[#262C29] max-w-lg mx-auto space-y-2.5">
            <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
              {t(lang, 'quickTemplatesLabel')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => applyTemplate('lecture')}
                className="px-3 py-1.5 rounded-xl bg-[#F4FBF7] dark:bg-[#17261E] border border-[#CFE7D8] dark:border-[#284334] text-xs font-medium text-[#14532D] dark:text-[#A7F3D0] hover:border-[#15803D] transition-colors whitespace-nowrap"
              >
                {t(lang, 'tplStandardLecture')}
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('lab')}
                className="px-3 py-1.5 rounded-xl bg-[#F4FBF7] dark:bg-[#17261E] border border-[#CFE7D8] dark:border-[#284334] text-xs font-medium text-[#14532D] dark:text-[#A7F3D0] hover:border-[#15803D] transition-colors whitespace-nowrap"
              >
                {t(lang, 'tplLabProject')}
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('exams')}
                className="px-3 py-1.5 rounded-xl bg-[#F4FBF7] dark:bg-[#17261E] border border-[#CFE7D8] dark:border-[#284334] text-xs font-medium text-[#14532D] dark:text-[#A7F3D0] hover:border-[#15803D] transition-colors whitespace-nowrap"
              >
                {t(lang, 'tplExamOnly')}
              </button>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={onSyncSyllabus}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#86EFAC] hover:underline"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t(lang, 'syncSyllabus')}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activeScale = GRADE_SCALES[scalePreset] || GRADE_SCALES.standard80;
  const totalWeight = gradeItems.reduce((acc, it) => acc + it.weight, 0);
  const simulatedTotal = computeWeightedTotal(gradeItems);
  const estimatedLetter = computeLetterGrade(simulatedTotal, scalePreset);

  const targetThreshold = activeScale.find((g) => g.grade === targetGrade)?.min ?? 80;

  const lockedWeight = gradeItems
    .filter((it) => it.locked)
    .reduce((acc, it) => acc + it.weight, 0);
  const lockedEarned = gradeItems
    .filter((it) => it.locked)
    .reduce((acc, it) => acc + (it.currentScore * it.weight) / 100, 0);
  const unlockedWeight = Math.max(0, totalWeight - lockedWeight);

  const normalizedTargetPoints = (targetThreshold * totalWeight) / 100;
  const neededPointsRemaining = normalizedTargetPoints - lockedEarned;
  const neededAvgOnUnlocked =
    unlockedWeight > 0 ? (neededPointsRemaining / unlockedWeight) * 100 : null;

  const handleScoreChange = (id: string, val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    onChangeGrades(
      gradeItems.map((it) => (it.id === id ? { ...it, currentScore: clamped } : it)),
      targetGrade
    );
  };

  const handleToggleLock = (id: string) => {
    onChangeGrades(
      gradeItems.map((it) => (it.id === id ? { ...it, locked: !it.locked } : it)),
      targetGrade
    );
  };

  const performReset = () => {
    const previousItems = gradeItems;
    onChangeGrades(
      gradeItems.map((it) => (it.locked ? it : { ...it, currentScore: 75 })),
      targetGrade
    );
    onNotifyUndo?.(t(lang, 'gradesResetUndoToast'), () =>
      onChangeGrades(previousItems, targetGrade)
    );
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
              {t(lang, 'gradeSimTitle')}
            </h2>
            {isEditingRubric && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                {t(lang, 'statusEditingMode')}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
            {t(lang, 'gradeSimSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditingRubric && (
            <button
              type="button"
              onClick={requestCancelRubricEdit}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E] text-[#4B5E54] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#242B27] transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t(lang, 'cancelBtn')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleRubricEdit}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
              isEditingRubric
                ? 'bg-[#15803D] border-[#15803D] text-white'
                : 'bg-[#F3F7F5] dark:bg-[#1B1E1D] border-[#E2EAE6] dark:border-[#2B312E] text-[#374B40] dark:text-[#C4D3CB] hover:border-[#15803D]'
            }`}
          >
            {isEditingRubric ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t(lang, 'doneEditing')}</span>
              </>
            ) : (
              <>
                <Pencil className="w-3.5 h-3.5" />
                <span>{t(lang, 'editRubric')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('reset-scores')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#F3F7F5] dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] text-[#374B40] dark:text-[#C4D3CB] hover:border-[#15803D] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(lang, 'resetScores')}</span>
          </button>
        </div>
      </div>

      {/* Summary & Target Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-6 flex flex-col justify-between">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">{t(lang, 'currentTotal')}</p>
              <p className="mt-1 font-mono-num text-3xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                {simulatedTotal.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">
                {t(lang, 'estimatedGrade')}
              </p>
              <p className="mt-1 font-mono-num text-3xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                {estimatedLetter}
              </p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#EDF2EF] dark:border-[#262C29] space-y-4">
            {/* Grading Scale Cutoff Selector */}
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ls-grade-scale-select"
                className="text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] whitespace-nowrap"
              >
                {t(lang, 'gradingScaleLabel')}
              </label>
              <select
                id="ls-grade-scale-select"
                value={scalePreset}
                onChange={(e) => onChangeScalePreset(e.target.value as GradeScalePreset)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F5F8F6] dark:bg-[#141816] border border-[#DCE6E0] dark:border-[#2C3430] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
              >
                <option value="standard80">{t(lang, 'scaleStandard80')}</option>
                <option value="strict85">{t(lang, 'scaleStrict85')}</option>
                <option value="intl90">{t(lang, 'scaleIntl90')}</option>
              </select>
            </div>

            <div>
              <p className="text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-2">
                {t(lang, 'targetGradeLabel')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeScale.map(({ grade }) => (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => onChangeGrades(gradeItems, grade)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono-num font-medium transition-colors ${
                      targetGrade === grade
                        ? 'bg-[#15803D] text-white dark:bg-[#86EFAC] dark:text-[#121212]'
                        : 'bg-[#F3F7F5] dark:bg-[#232926] text-[#4B5B53] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                    }`}
                  >
                    {grade}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 text-xs leading-relaxed">
              {simulatedTotal >= targetThreshold ? (
                <p className="flex items-start gap-2 text-[#15803D] dark:text-[#86EFAC]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {t(lang, 'targetInsightAchieved')} ({targetGrade} ≥ {targetThreshold}%)
                  </span>
                </p>
              ) : neededAvgOnUnlocked !== null && neededAvgOnUnlocked <= 100 ? (
                <p className="text-[#374B40] dark:text-[#C4D3CB]">
                  {t(lang, 'targetInsightPossible', {
                    grade: targetGrade,
                    threshold: targetThreshold,
                    needed: Math.max(0, Math.ceil(neededAvgOnUnlocked)),
                    weight: unlockedWeight,
                  })}
                </p>
              ) : (
                <p className="flex items-start gap-2 text-[#B45309] dark:text-[#FCD34D]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {t(lang, 'targetInsightHard', {
                      grade: targetGrade,
                      threshold: targetThreshold,
                    })}
                  </span>
                </p>
              )}
            </div>

            {totalWeight !== 100 && (
              <p className="mt-3 text-xs font-medium text-[#B45309] dark:text-[#FCD34D] tabular-nums">
                {t(lang, 'totalWeightWarn', { sum: totalWeight })}
              </p>
            )}
          </div>
        </div>

        {/* Sliders & Rubric Editor Deck */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl divide-y divide-[#EDF2EF] dark:divide-[#262C29]">
          {gradeItems.map((item, idx) => {
            const pct = Math.max(0, Math.min(100, Math.round(item.currentScore)));
            const contribution = ((pct * item.weight) / 100).toFixed(1);
            return (
              <div key={item.id} className="p-5 space-y-3">
                {isEditingRubric ? (
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                    <input
                      type="text"
                      value={labelDrafts[item.id] ?? item.label}
                      maxLength={80}
                      onChange={(e) => handleDraftLabelChange(item.id, e.target.value)}
                      onBlur={() => handleDraftLabelBlur(item.id, idx)}
                      className="flex-1 min-w-[160px] px-3 py-1.5 text-sm rounded-lg bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={weightDrafts[item.id] ?? String(item.weight)}
                        onChange={(e) => handleDraftWeightChange(item.id, e.target.value)}
                        onBlur={() => handleDraftWeightBlur(item.id)}
                        aria-label={`${item.label} weight percent`}
                        className="w-16 px-2.5 py-1.5 text-sm text-right font-mono-num rounded-lg bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                      />
                      <span className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComponent(item.id)}
                      aria-label={`Remove ${item.label}`}
                      className="p-2 rounded-lg text-[#7A8C83] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] block truncate">
                          {item.label}
                        </span>
                        <p className="text-xs text-[#5B6B63] dark:text-[#A3B2AA] font-mono-num mt-0.5">
                          {item.weight}% {t(lang, 'weightUnit')} · +{contribution} pts
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="inline-flex items-center rounded-lg bg-[#F5F8F6] dark:bg-[#141816] border border-[#DCE6E0] dark:border-[#2C3430] px-2 py-1 focus-within:border-[#15803D] dark:focus-within:border-[#86EFAC]">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            disabled={Boolean(item.locked)}
                            value={pct}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) handleScoreChange(item.id, n);
                            }}
                            aria-label={`${item.label} exact score percentage`}
                            className="w-10 bg-transparent text-right font-mono-num text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] focus:outline-none disabled:opacity-55 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-xs font-mono-num text-[#5B6B63] dark:text-[#9BA8A1] ml-0.5">
                            %
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleLock(item.id)}
                          title={item.locked ? t(lang, 'unlockScore') : t(lang, 'lockScore')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            item.locked
                              ? 'bg-[#ECFDF5] dark:bg-[#1C3327] text-[#15803D] dark:text-[#86EFAC]'
                              : 'bg-[#F3F7F5] dark:bg-[#232926] text-[#5B6B63] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                          }`}
                        >
                          {item.locked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {item.locked ? t(lang, 'unlockScore') : t(lang, 'lockScore')}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="relative flex items-center h-5">
                      <div className="w-full h-1.5 rounded-full bg-[#DCE9E2] dark:bg-[#2A332F] overflow-hidden pointer-events-none">
                        <div
                          className={`h-full rounded-full transition-all duration-100 ${
                            item.locked
                              ? 'bg-[#15803D]/50 dark:bg-[#86EFAC]/45'
                              : 'bg-[#15803D] dark:bg-[#86EFAC]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        disabled={Boolean(item.locked)}
                        value={pct}
                        onChange={(e) => handleScoreChange(item.id, Number(e.target.value))}
                        aria-label={`${item.label} percentage`}
                        className="ls-slider absolute inset-0 w-full bg-transparent disabled:opacity-50"
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {isEditingRubric && gradeItems.length < 25 && (
            <form
              onSubmit={handleAddComponent}
              className="p-4 bg-[#FAFDFB] dark:bg-[#161A18] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={t(lang, 'componentNamePlaceholder')}
                maxLength={80}
                className="flex-1 px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  aria-label={t(lang, 'weightPercentLabel')}
                  className="w-20 px-3 py-2 text-sm font-mono-num rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                />
                <span className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">%</span>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'addGradeComponent')}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmAction !== 'none'}
        title={
          confirmAction === 'reset-scores'
            ? t(lang, 'confirmResetGradesTitle')
            : t(lang, 'confirmDiscardEditTitle')
        }
        description={
          confirmAction === 'reset-scores'
            ? t(lang, 'confirmResetGradesDesc')
            : t(lang, 'confirmDiscardEditDesc')
        }
        confirmLabel={
          confirmAction === 'reset-scores'
            ? t(lang, 'resetScores')
            : t(lang, 'confirmCancelActionBtn')
        }
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmAction('none')}
        onConfirm={() => {
          const action = confirmAction;
          setConfirmAction('none');
          if (action === 'reset-scores') {
            performReset();
          } else {
            if (rubricSnapshot) {
              onChangeGrades(rubricSnapshot, targetGrade);
            }
            setWeightDrafts({});
            setLabelDrafts({});
            setRubricSnapshot(null);
            setIsEditingRubric(false);
          }
        }}
      />
    </section>
  );
}
