import React, { useMemo, useState } from 'react';
import { Calendar, Check, Plus, Trash2, ListChecks, Pencil, X } from 'lucide-react';
import type { CourseTask, Language, TaskCategory } from '../../types';
import { t } from '../../i18n/translations';
import { ConfirmDialog } from '../ConfirmDialog';
import {
  computeDateCountdown,
  formatCountdownLabel,
  formatIsoToShortDateLabel,
  getCountdownTextClass,
} from '../../lib/dateUtils';

interface ChecklistWidgetProps {
  lang: Language;
  semester?: string;
  tasks: CourseTask[];
  onChangeTasks: (nextTasks: CourseTask[]) => void;
  onNotifyUndo?: (text: string, onUndo: () => void) => void;
}

export function ChecklistWidget({
  lang,
  semester,
  tasks,
  onChangeTasks,
  onNotifyUndo,
}: ChecklistWidgetProps) {
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<TaskCategory>('assignment');
  const [newDue, setNewDue] = useState('');
  const [newWeight, setNewWeight] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<TaskCategory>('assignment');
  const [editDue, setEditDue] = useState('');
  const [editWeight, setEditWeight] = useState('0');
  const [confirmDiscardTask, setConfirmDiscardTask] = useState(false);

  const requestCancelTaskEdit = (orig: CourseTask) => {
    const dirty =
      editTitle !== orig.title ||
      editCategory !== orig.category ||
      editDue !== (orig.dueLabel || '') ||
      editWeight !== String(orig.weightPercent || 0);
    if (dirty) {
      setConfirmDiscardTask(true);
    } else {
      setEditingId(null);
    }
  };

  const completedCount = tasks.filter((tk) => tk.completed).length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const categoryLabel = (cat: TaskCategory) => {
    switch (cat) {
      case 'exam':
        return t(lang, 'catExam');
      case 'project':
        return t(lang, 'catProject');
      case 'lab':
        return t(lang, 'catLab');
      case 'reading':
        return t(lang, 'catReading');
      default:
        return t(lang, 'catAssignment');
    }
  };

  const handleToggle = (id: string) => {
    onChangeTasks(
      tasks.map((tk) => (tk.id === id ? { ...tk, completed: !tk.completed } : tk))
    );
  };

  const handleDelete = (id: string) => {
    const previousTasks = tasks;
    const nextTasks = tasks.filter((tk) => tk.id !== id);
    if (editingId === id) setEditingId(null);
    onChangeTasks(nextTasks);
    onNotifyUndo?.(t(lang, 'taskDeletedToast'), () => onChangeTasks(previousTasks));
  };

  const startEdit = (task: CourseTask) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditDue(task.dueLabel || '');
    setEditWeight(String(task.weightPercent || 0));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const trimmed = editTitle.trim().slice(0, 160);
    if (!trimmed) return;
    const parsedWeight = Math.max(0, Math.min(100, Math.round(Number(editWeight) || 0)));

    onChangeTasks(
      tasks.map((tk) =>
        tk.id === editingId
          ? {
              ...tk,
              title: trimmed,
              category: editCategory,
              dueLabel: editDue.trim().slice(0, 64),
              weightPercent: parsedWeight,
            }
          : tk
      )
    );
    setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim().slice(0, 160);
    if (!trimmed) return;
    const parsedWeight = Math.max(0, Math.min(100, Math.round(Number(newWeight) || 0)));
    const created: CourseTask = {
      id: `task-${Date.now().toString(36)}`,
      title: trimmed,
      category: newCategory,
      dueLabel: newDue.trim().slice(0, 64) || t(lang, 'customDueLabel'),
      weightPercent: parsedWeight,
      completed: false,
    };
    onChangeTasks([created, ...tasks].slice(0, 100));
    setNewTitle('');
    setNewDue('');
    setNewWeight('');
  };

  const visibleTasks = useMemo(() => {
    const filtered = tasks.filter((tk) => {
      if (filter === 'todo' && tk.completed) return false;
      if (filter === 'done' && !tk.completed) return false;
      if (categoryFilter !== 'all' && tk.category !== categoryFilter) return false;
      return true;
    });

    if (filter === 'all') {
      return [
        ...filtered.filter((tk) => !tk.completed),
        ...filtered.filter((tk) => tk.completed),
      ];
    }
    return filtered;
  }, [tasks, filter, categoryFilter]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'tabChecklist')}
          </h2>
          <p className="mt-1 text-sm text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
            {completedCount} / {tasks.length} {t(lang, 'tasksDone')} ({progressPct}%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label={t(lang, 'allCategories')}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | TaskCategory)}
            className="px-3 py-1.5 text-xs font-medium rounded-xl bg-white dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          >
            <option value="all">{t(lang, 'allCategories')}</option>
            <option value="assignment">{t(lang, 'catAssignment')}</option>
            <option value="lab">{t(lang, 'catLab')}</option>
            <option value="project">{t(lang, 'catProject')}</option>
            <option value="exam">{t(lang, 'catExam')}</option>
            <option value="reading">{t(lang, 'catReading')}</option>
          </select>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E]">
            {(['all', 'todo', 'done'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  filter === tab
                    ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                    : 'text-[#5B6B63] dark:text-[#9BA8A1]'
                }`}
              >
                {tab === 'all'
                  ? t(lang, 'filterAllTasks')
                  : tab === 'todo'
                  ? t(lang, 'filterTodo')
                  : t(lang, 'filterDone')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-[#E3EDE7] dark:bg-[#222825] overflow-hidden">
        <div
          className="h-full bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Add Task Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-[0_1px_2px_rgba(20,38,28,0.03)]"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={t(lang, 'addTaskPlaceholder')}
          maxLength={160}
          className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC]"
        />
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
          className="px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
        >
          <option value="assignment">{t(lang, 'catAssignment')}</option>
          <option value="lab">{t(lang, 'catLab')}</option>
          <option value="project">{t(lang, 'catProject')}</option>
          <option value="exam">{t(lang, 'catExam')}</option>
          <option value="reading">{t(lang, 'catReading')}</option>
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newDue}
            onChange={(e) => setNewDue(e.target.value)}
            placeholder={t(lang, 'dueDateOptionalPlaceholder')}
            maxLength={48}
            className="flex-1 sm:w-32 px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
          />
          <label
            title={t(lang, 'pickDateAria')}
            className="relative p-2 rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#5B6B63] dark:text-[#A3B2AA] hover:border-[#15803D] hover:text-[#15803D] dark:hover:text-[#86EFAC] cursor-pointer shrink-0 transition-colors"
          >
            <Calendar className="w-4 h-4 pointer-events-none" />
            <input
              type="date"
              aria-label={t(lang, 'pickDateAria')}
              onChange={(e) => {
                const formatted = formatIsoToShortDateLabel(e.target.value, lang);
                if (formatted) setNewDue(formatted);
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] focus-within:border-[#15803D]">
          <span className="text-xs text-[#5B6B63] dark:text-[#9BA8A1] whitespace-nowrap">
            {t(lang, 'weightShortLabel')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            value={newWeight}
            onChange={(e) => setNewWeight(e.target.value)}
            placeholder="0"
            aria-label={t(lang, 'weightPercentLabel')}
            className="w-11 bg-transparent text-sm font-mono-num text-right text-[#14261C] dark:text-[#F1F5F3] focus:outline-none"
          />
          <span className="text-xs text-[#5B6B63] dark:text-[#9BA8A1]">%</span>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'addTaskBtn')}</span>
        </button>
      </form>

      {/* Task List */}
      {visibleTasks.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl p-10 text-center space-y-3">
          <ListChecks className="w-7 h-7 text-[#6B7E74] mx-auto" />
          <p className="text-sm text-[#5B6B63] dark:text-[#9BA8A1]">
            {t(lang, 'noTasksInView')}
          </p>
          {(filter !== 'all' || categoryFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setCategoryFilter('all');
              }}
              className="px-3.5 py-1.5 rounded-xl border border-[#DCE6E0] dark:border-[#2B312E] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926]"
            >
              {t(lang, 'filterAllTasks')}
            </button>
          )}
        </div>
      ) : (
        <ul className="bg-white dark:bg-[#1B1E1D] border border-[#E2EAE6] dark:border-[#2B312E] rounded-2xl divide-y divide-[#EDF2EF] dark:divide-[#262C29] shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
          {visibleTasks.map((task) => {
            const isEditing = editingId === task.id;
            return (
              <li
                key={task.id}
                className="px-5 py-4 hover:bg-[#FAFDFB] dark:hover:bg-[#1E2321] transition-colors"
              >
                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#CFE3D8] dark:border-[#2C3A33] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as TaskCategory)}
                        className="px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                      >
                        <option value="assignment">{t(lang, 'catAssignment')}</option>
                        <option value="lab">{t(lang, 'catLab')}</option>
                        <option value="project">{t(lang, 'catProject')}</option>
                        <option value="exam">{t(lang, 'catExam')}</option>
                        <option value="reading">{t(lang, 'catReading')}</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={64}
                            value={editDue}
                            onChange={(e) => setEditDue(e.target.value)}
                            placeholder={t(lang, 'dueLabelPlaceholder')}
                            className="w-36 px-3 py-1.5 text-xs rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                          />
                          <label
                            title={t(lang, 'pickDateAria')}
                            className="relative p-1.5 rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#5B6B63] dark:text-[#A3B2AA] hover:border-[#15803D] hover:text-[#15803D] cursor-pointer shrink-0 transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5 pointer-events-none" />
                            <input
                              type="date"
                              aria-label={t(lang, 'pickDateAria')}
                              onChange={(e) => {
                                const formatted = formatIsoToShortDateLabel(e.target.value, lang);
                                if (formatted) setEditDue(formatted);
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </label>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs text-[#5B6B63] dark:text-[#A3B2AA]">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editWeight}
                            onChange={(e) => setEditWeight(e.target.value)}
                            aria-label={t(lang, 'weightUnit')}
                            className="w-16 px-2.5 py-1.5 text-xs font-mono-num text-right rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
                          />
                          <span>% {t(lang, 'weightUnit')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[11px] font-medium text-[#B45309] dark:text-[#FCD34D]">
                          {t(lang, 'statusEditingMode')}
                        </span>
                        <button
                          type="button"
                          onClick={() => requestCancelTaskEdit(task)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#ECF3EE] dark:hover:bg-[#232A26]"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{t(lang, 'cancelBtn')}</span>
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t(lang, 'saveChanges')}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => handleToggle(task.id)}
                      className="flex items-start gap-3.5 text-left flex-1 min-w-0 group"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          task.completed
                            ? 'bg-[#15803D] border-[#15803D] text-white dark:bg-[#86EFAC] dark:border-[#86EFAC] dark:text-[#121212]'
                            : 'border-[#B8C9C0] dark:border-[#3A4640] group-hover:border-[#15803D]'
                        }`}
                      >
                        {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium leading-snug ${
                            task.completed
                              ? 'line-through text-[#7B8D84] dark:text-[#6C7A73]'
                              : 'text-[#14261C] dark:text-[#F1F5F3]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#5B6B63] dark:text-[#9BA8A1] tabular-nums">
                          <span>{categoryLabel(task.category)}</span>
                          {task.dueLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{task.dueLabel}</span>
                              {!task.completed &&
                                (() => {
                                  const cd = computeDateCountdown(task.dueLabel, semester);
                                  if (!cd) return null;
                                  return (
                                    <span
                                      className={`font-medium ${getCountdownTextClass(cd.urgency)}`}
                                    >
                                      ({formatCountdownLabel(cd, lang)})
                                    </span>
                                  );
                                })()}
                            </>
                          )}
                          {task.weightPercent > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">
                                {task.weightPercent}% {t(lang, 'weightUnit')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(task)}
                        title={t(lang, 'editTaskBtn')}
                        aria-label={t(lang, 'editTaskBtn')}
                        className="p-2 rounded-lg text-[#7A8C83] hover:text-[#15803D] dark:hover:text-[#86EFAC] hover:bg-[#EEF6F1] dark:hover:bg-[#232B27] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(task.id)}
                        title={t(lang, 'deleteTaskAria')}
                        aria-label={t(lang, 'deleteTaskAria')}
                        className="p-2 rounded-lg text-[#7A8C83] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={confirmDiscardTask}
        title={t(lang, 'confirmDiscardEditTitle')}
        description={t(lang, 'confirmDiscardEditDesc')}
        confirmLabel={t(lang, 'confirmCancelActionBtn')}
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone="warning"
        onCancel={() => setConfirmDiscardTask(false)}
        onConfirm={() => {
          setConfirmDiscardTask(false);
          setEditingId(null);
        }}
      />
    </section>
  );
}
