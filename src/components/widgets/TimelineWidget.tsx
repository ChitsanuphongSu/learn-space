import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  AlertCircle,
  Upload,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Download,
} from 'lucide-react';
import type { Language, TimelineEntry } from '../../types';
import { t } from '../../i18n/translations';
import { ConfirmDialog } from '../ConfirmDialog';
import {
  type CalendarExportCourseMeta,
  downloadCourseIcsFile,
  getDefaultWeek1StartIso,
  saveWeek1StartIso,
} from '../../lib/icsExport';
import {
  computeDateCountdown,
  formatCountdownLabel,
  formatIsoToShortDateLabel,
  getCountdownTextClass,
} from '../../lib/dateUtils';

interface TimelineWidgetProps {
  courseMeta: CalendarExportCourseMeta;
  lang: Language;
  timeline: TimelineEntry[];
  onChangeTimeline: (next: TimelineEntry[]) => void;
  onNotifyUndo?: (text: string, onUndo: () => void) => void;
  onNotifyExport?: (exportedCount: number) => void;
  onSyncSyllabus: () => void;
}

interface TimelineFormState {
  week: string;
  topic: string;
  details: string;
  dueDate: string;
  deadlineLabel: string;
  isExam: boolean;
}

export function TimelineWidget({
  courseMeta,
  lang,
  timeline,
  onChangeTimeline,
  onNotifyUndo,
  onNotifyExport,
  onSyncSyllabus,
}: TimelineWidgetProps) {
  const [filter, setFilter] = useState<'all' | 'deadlines'>('all');
  const [addingNew, setAddingNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDiscardForm, setConfirmDiscardForm] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'deadlines' | 'all'>('deadlines');
  const [week1StartIso, setWeek1StartIso] = useState<string>(() =>
    getDefaultWeek1StartIso(courseMeta.id, timeline, courseMeta.semester)
  );
  const exportPopoverRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<TimelineFormState>({
    week: '1',
    topic: '',
    details: '',
    dueDate: '',
    deadlineLabel: '',
    isExam: false,
  });

  const sortedTimeline = [...timeline].sort((a, b) => a.week - b.week);
  const deadlinesCount = sortedTimeline.filter(
    (item) => item.isExam || Boolean(item.deadlineLabel)
  ).length;

  useEffect(() => {
    setWeek1StartIso(getDefaultWeek1StartIso(courseMeta.id, timeline, courseMeta.semester));
    setExportOpen(false);
  }, [courseMeta.id]);

  useEffect(() => {
    if (deadlinesCount === 0 && exportScope === 'deadlines') {
      setExportScope('all');
    }
  }, [deadlinesCount, exportScope]);

  useEffect(() => {
    if (!exportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportPopoverRef.current && !exportPopoverRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [exportOpen]);

  const handleDownloadIcs = () => {
    const effectiveScope = deadlinesCount === 0 ? 'all' : exportScope;
    saveWeek1StartIso(courseMeta.id, week1StartIso);
    const count = downloadCourseIcsFile(courseMeta, sortedTimeline, {
      scope: effectiveScope,
      week1StartIso,
    });
    setExportOpen(false);
    if (count > 0) {
      onNotifyExport?.(count);
    }
  };

  const openAddForm = () => {
    const nextWeek =
      sortedTimeline.length > 0 ? Math.min(30, sortedTimeline[sortedTimeline.length - 1].week + 1) : 1;
    setEditingId(null);
    setForm({
      week: String(nextWeek),
      topic: '',
      details: '',
      dueDate: '',
      deadlineLabel: '',
      isExam: false,
    });
    setAddingNew(true);
  };

  const openEditForm = (entry: TimelineEntry) => {
    setAddingNew(false);
    setEditingId(entry.id);
    setForm({
      week: String(entry.week),
      topic: entry.topic,
      details: entry.details || '',
      dueDate: entry.dueDate || '',
      deadlineLabel: entry.deadlineLabel || '',
      isExam: Boolean(entry.isExam),
    });
  };

  const closeForm = () => {
    setAddingNew(false);
    setEditingId(null);
    setConfirmDiscardForm(false);
  };

  const requestCloseForm = () => {
    if (editingId) {
      const orig = timeline.find((w) => w.id === editingId);
      const dirty =
        orig &&
        (form.week !== String(orig.week) ||
          form.topic !== orig.topic ||
          form.details !== (orig.details || '') ||
          form.dueDate !== (orig.dueDate || '') ||
          form.deadlineLabel !== (orig.deadlineLabel || '') ||
          form.isExam !== Boolean(orig.isExam));
      if (dirty) {
        setConfirmDiscardForm(true);
        return;
      }
    } else if (addingNew) {
      const dirty =
        form.topic.trim().length > 0 ||
        form.details.trim().length > 0 ||
        form.dueDate.trim().length > 0 ||
        form.deadlineLabel.trim().length > 0;
      if (dirty) {
        setConfirmDiscardForm(true);
        return;
      }
    }
    closeForm();
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTopic = form.topic.trim().slice(0, 140);
    if (!trimmedTopic) return;
    const parsedWeek = Math.max(1, Math.min(30, Math.round(Number(form.week)) || 1));

    const payload: Omit<TimelineEntry, 'id'> = {
      week: parsedWeek,
      topic: trimmedTopic,
      details: form.details.trim().slice(0, 260),
      dueDate: form.dueDate.trim().slice(0, 48),
      deadlineLabel: form.deadlineLabel.trim().slice(0, 90),
      isExam: form.isExam,
    };

    let next: TimelineEntry[];
    if (editingId) {
      next = timeline.map((item) => (item.id === editingId ? { ...item, ...payload } : item));
    } else {
      const created: TimelineEntry = {
        id: `wk-${Date.now().toString(36)}`,
        ...payload,
      };
      next = [...timeline, created].slice(0, 40);
    }

    next.sort((a, b) => a.week - b.week);
    onChangeTimeline(next);
    closeForm();
  };

  const handleDelete = (id: string) => {
    const previousTimeline = timeline;
    onChangeTimeline(timeline.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
    onNotifyUndo?.(t(lang, 'weekDeletedToast'), () => onChangeTimeline(previousTimeline));
  };

  const renderForm = (isInlineEdit = false) => (
    <form
      onSubmit={handleSubmitForm}
      className={`${
        isInlineEdit
          ? 'bg-[#F8FAF9] dark:bg-[#151918] border border-[#CFE3D8] dark:border-[#2C3A33] rounded-xl p-4 space-y-3'
          : 'bg-white dark:bg-[#1B1E1D] border border-[#CFE3D8] dark:border-[#2C3A33] rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(20,38,28,0.03)]'
      }`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
            {t(lang, 'weekNumberLabel')}
          </label>
          <input
            type="number"
            min={1}
            max={30}
            required
            value={form.week}
            onChange={(e) => setForm((f) => ({ ...f, week: e.target.value }))}
            className="w-full px-3 py-2 text-sm font-mono-num rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          />
        </div>
        <div className="sm:col-span-7">
          <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
            {t(lang, 'topicLabel')}
          </label>
          <input
            type="text"
            required
            maxLength={140}
            value={form.topic}
            onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
            placeholder={t(lang, 'weekTopicPlaceholder')}
            className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
            {t(lang, 'dueDateLabel')}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={48}
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              placeholder={t(lang, 'weekDatePlaceholder')}
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
            />
            <label
              title={t(lang, 'pickDateAria')}
              className="relative p-2 rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#5B6B63] dark:text-[#A3B2AA] hover:border-[#15803D] hover:text-[#15803D] dark:hover:text-[#86EFAC] cursor-pointer shrink-0 transition-colors"
            >
              <Calendar className="w-4 h-4 pointer-events-none" />
              <input
                type="date"
                aria-label={t(lang, 'pickDateAria')}
                onChange={(e) => {
                  const formatted = formatIsoToShortDateLabel(e.target.value, lang);
                  if (formatted) {
                    setForm((f) => ({ ...f, dueDate: formatted }));
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
            {t(lang, 'detailsLabel')}
          </label>
          <input
            type="text"
            maxLength={260}
            value={form.details}
            onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))}
            placeholder={t(lang, 'weekDetailsPlaceholder')}
            className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
            {t(lang, 'deadlineNoteLabel')}
          </label>
          <input
            type="text"
            maxLength={90}
            value={form.deadlineLabel}
            onChange={(e) => setForm((f) => ({ ...f, deadlineLabel: e.target.value }))}
            placeholder={t(lang, 'weekDeadlinePlaceholder')}
            className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374B40] dark:text-[#C8D6CE] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isExam}
              onChange={(e) => setForm((f) => ({ ...f, isExam: e.target.checked }))}
              className="w-4 h-4 rounded accent-[#B45309]"
            />
            <span>{t(lang, 'markAsExam')}</span>
          </label>
          <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[11px] font-medium text-[#B45309] dark:text-[#FCD34D]">
            {t(lang, 'statusEditingMode')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestCloseForm}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#ECF3EE] dark:hover:bg-[#232A26] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t(lang, 'cancelBtn')}</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{editingId ? t(lang, 'saveChanges') : t(lang, 'addWeekBtn')}</span>
          </button>
        </div>
      </div>
    </form>
  );

  if (sortedTimeline.length === 0) {
    return (
      <section className="space-y-5">
        {addingNew && renderForm(false)}
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center">
          <Calendar className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'noSyllabusTitle')}
          </h3>
          <p className="mt-1.5 text-sm text-[#5B6B63] dark:text-[#9BA8A1] max-w-md mx-auto">
            {t(lang, 'noSyllabusDesc')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onSyncSyllabus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>{t(lang, 'syncSyllabus')}</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addWeekBtn')}</span>
            </button>
          </div>
        </div>

        <ConfirmDialog
          isOpen={confirmDiscardForm}
          title={t(lang, 'confirmDiscardEditTitle')}
          description={t(lang, 'confirmDiscardEditDesc')}
          confirmLabel={t(lang, 'confirmCancelActionBtn')}
          cancelLabel={t(lang, 'confirmStayBtn')}
          tone="warning"
          onCancel={() => setConfirmDiscardForm(false)}
          onConfirm={closeForm}
        />
      </section>
    );
  }

  const filtered =
    filter === 'deadlines'
      ? sortedTimeline.filter((item) => item.isExam || Boolean(item.deadlineLabel))
      : sortedTimeline;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'tabTimeline')}
          </h2>
          <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
            {sortedTimeline.length} {t(lang, 'weeks')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#5B6B63] dark:text-[#9BA8A1]'
              }`}
            >
              {t(lang, 'filterAllWeeks')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('deadlines')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                filter === 'deadlines'
                  ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#5B6B63] dark:text-[#9BA8A1]'
              }`}
            >
              {t(lang, 'filterDeadlines')}
            </button>
          </div>

          <div ref={exportPopoverRef} className="relative">
            <button
              type="button"
              aria-expanded={exportOpen}
              aria-haspopup="dialog"
              onClick={() => {
                if (!exportOpen) {
                  setExportScope(deadlinesCount > 0 ? 'deadlines' : 'all');
                }
                setExportOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
              <span>{t(lang, 'exportCalendarBtn')}</span>
            </button>

            {exportOpen && (
              <div
                role="dialog"
                aria-label={t(lang, 'exportCalendarTitle')}
                className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2C3530] rounded-2xl shadow-lg p-4 z-30 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'exportCalendarTitle')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setExportOpen(false)}
                    aria-label={t(lang, 'cancelBtn')}
                    className="p-1 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:bg-[#F3F7F5] dark:hover:bg-[#252B28]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#5B6B63] dark:text-[#9BA8A1]">
                    {t(lang, 'exportScopeLabel')}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      disabled={deadlinesCount === 0}
                      onClick={() => setExportScope('deadlines')}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-medium transition-colors disabled:opacity-45 ${
                        exportScope === 'deadlines' && deadlinesCount > 0
                          ? 'bg-[#ECFDF5] dark:bg-[#172A20] border-[#15803D] dark:border-[#86EFAC] text-[#14532D] dark:text-[#A7F3D0]'
                          : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] text-[#374B40] dark:text-[#C8D6CE]'
                      }`}
                    >
                      {t(lang, 'exportDeadlinesOnly', { count: deadlinesCount })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportScope('all')}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-medium transition-colors ${
                        exportScope === 'all' || deadlinesCount === 0
                          ? 'bg-[#ECFDF5] dark:bg-[#172A20] border-[#15803D] dark:border-[#86EFAC] text-[#14532D] dark:text-[#A7F3D0]'
                          : 'bg-[#F8FAF9] dark:bg-[#141716] border-[#DCE6E0] dark:border-[#2C332F] text-[#374B40] dark:text-[#C8D6CE]'
                      }`}
                    >
                      {t(lang, 'exportAllWeeks', { count: sortedTimeline.length })}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5B6B63] dark:text-[#9BA8A1] mb-1">
                    {t(lang, 'week1StartLabel')}
                  </label>
                  <input
                    type="date"
                    value={week1StartIso}
                    onChange={(e) => setWeek1StartIso(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono-num rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t(lang, 'downloadIcsBtn')}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
            <span>{t(lang, 'addWeekBtn')}</span>
          </button>
        </div>
      </div>

      {addingNew && renderForm(false)}

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center space-y-3">
          <Calendar className="w-7 h-7 text-[#6B7E74] mx-auto" />
          <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
            {t(lang, 'noDeadlinesFiltered')}
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE6E0] dark:border-[#2B312E] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926]"
          >
            {t(lang, 'showAllWeeksBtn')}
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
          <ol className="relative space-y-3">
            {/* Calm Vertical Rail */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute left-[15px] top-4 bottom-4 w-px bg-[#DCE7E1] dark:bg-[#2C3530]"
            />

            {filtered.map((entry) => {
              const isEditing = editingId === entry.id;
              const isExam = Boolean(entry.isExam);
              const hasDeadline = Boolean(entry.deadlineLabel);
              const countdown = computeDateCountdown(
                entry.dueDate || entry.deadlineLabel,
                courseMeta.semester
              );

              return (
                <li key={entry.id} className="relative sm:pl-10">
                  {/* Rail Node Marker */}
                  <span
                    aria-hidden="true"
                    className={`hidden sm:flex items-center justify-center absolute left-[9px] top-5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-[#1B1E1D] ${
                      isExam
                        ? 'bg-[#D97706] dark:bg-[#FBBF24]'
                        : hasDeadline
                        ? 'bg-[#15803D] dark:bg-[#86EFAC]'
                        : 'bg-[#C4D6CC] dark:bg-[#415048]'
                    }`}
                  />

                  {isEditing ? (
                    renderForm(true)
                  ) : (
                    <div
                      className={`group rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-4 transition-colors ${
                        isExam
                          ? 'bg-[#FFFBEB]/75 dark:bg-[#231E15]/65 border border-[#F3DFA2] dark:border-[#493D23]'
                          : 'border-b border-[#EDF3EF] dark:border-[#242B27] hover:bg-[#F7FBF9] dark:hover:bg-[#1C211F] rounded-none first:rounded-t-xl last:border-b-0'
                      }`}
                    >
                      <div className="sm:w-24 shrink-0">
                        <div
                          className={`font-mono-num text-sm font-semibold ${
                            isExam
                              ? 'text-[#B45309] dark:text-[#FCD34D]'
                              : 'text-[#15803D] dark:text-[#86EFAC]'
                          }`}
                        >
                          {t(lang, 'weekLabel')} {String(entry.week).padStart(2, '0')}
                        </div>
                        {entry.dueDate && (
                          <div className="mt-0.5 text-xs text-[#6B7E74] dark:text-[#8E9C95] tabular-nums">
                            {entry.dueDate}
                          </div>
                        )}
                        {countdown && (
                          <div
                            className={`mt-0.5 text-[11px] font-medium tabular-nums ${getCountdownTextClass(countdown.urgency)}`}
                          >
                            {formatCountdownLabel(countdown, lang)}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug">
                          {entry.topic}
                        </h3>
                        {entry.details && (
                          <p className="mt-1 text-sm text-[#4B5B53] dark:text-[#9BA8A1] leading-relaxed">
                            {entry.details}
                          </p>
                        )}
                        {(isExam || hasDeadline) && (
                          <div
                            className={`mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium ${
                              isExam
                                ? 'text-[#B45309] dark:text-[#FCD34D]'
                                : 'text-[#15803D] dark:text-[#86EFAC]'
                            }`}
                          >
                            {isExam ? (
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {isExam ? `${t(lang, 'examLabel')} · ` : `${t(lang, 'deadlineLabel')} · `}
                              {entry.deadlineLabel || entry.topic}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditForm(entry)}
                          title={t(lang, 'editWeekBtn')}
                          aria-label={t(lang, 'editWeekBtn')}
                          className="p-2 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:text-[#15803D] dark:hover:text-[#86EFAC] hover:bg-white dark:hover:bg-[#232A26] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          title={t(lang, 'deleteWeekBtn')}
                          aria-label={t(lang, 'deleteWeekBtn')}
                          className="p-2 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDiscardForm}
        title={t(lang, 'confirmDiscardEditTitle')}
        description={t(lang, 'confirmDiscardEditDesc')}
        confirmLabel={t(lang, 'confirmCancelActionBtn')}
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmDiscardForm(false)}
        onConfirm={closeForm}
      />
    </section>
  );
}
