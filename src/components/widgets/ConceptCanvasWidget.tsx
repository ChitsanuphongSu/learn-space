import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  GitBranch,
  ListTree,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ConceptNode, Language } from '../../types';
import { t } from '../../i18n/translations';
import { downloadConceptMarkdown } from '../../lib/conceptExport';
import { ConfirmDialog } from '../ConfirmDialog';

interface ConceptCanvasWidgetProps {
  courseCode: string;
  courseTitle: string;
  lang: Language;
  nodes: ConceptNode[];
  onChangeNodes: (next: ConceptNode[]) => void;
  onNotifyUndo?: (text: string, onUndo: () => void) => void;
  onNotifyToast?: (text: string, kind?: 'ok' | 'err') => void;
  onAddMaterial: () => void;
}

export function ConceptCanvasWidget({
  courseCode,
  courseTitle,
  lang,
  nodes,
  onChangeNodes,
  onNotifyUndo,
  onNotifyToast,
  onAddMaterial,
}: ConceptCanvasWidgetProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'outline' | 'map'>('outline');

  // Node editor state (lives inside Inspector or empty-state creator)
  const [editorMode, setEditorMode] = useState<'closed' | 'edit' | 'add-root' | 'add-child'>('closed');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftKeyPoints, setDraftKeyPoints] = useState('');
  const [confirmState, setConfirmState] = useState<'none' | 'discard-node' | 'delete-branch'>('none');

  const nodeMap = useMemo(() => {
    const map = new Map<string, ConceptNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const roots = useMemo(() => {
    return nodes.filter((n) => !n.parentId || !nodeMap.has(n.parentId));
  }, [nodes, nodeMap]);

  const childrenMap = useMemo(() => {
    const map = new Map<string, ConceptNode[]>();
    nodes.forEach((n) => {
      if (n.parentId) {
        const list = map.get(n.parentId) || [];
        list.push(n);
        map.set(n.parentId, list);
      }
    });
    return map;
  }, [nodes]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const { directMatchIds, visibleIds } = useMemo(() => {
    if (!trimmedQuery) {
      return { directMatchIds: new Set<string>(), visibleIds: null as Set<string> | null };
    }
    const matches = new Set<string>();
    const visible = new Set<string>();

    nodes.forEach((n) => {
      const hit =
        n.label.toLowerCase().includes(trimmedQuery) ||
        (n.summary || '').toLowerCase().includes(trimmedQuery) ||
        n.keyPoints.some((kp) => kp.toLowerCase().includes(trimmedQuery));
      if (hit) {
        matches.add(n.id);
        let curr: ConceptNode | undefined = n;
        const guard = new Set<string>();
        while (curr && !guard.has(curr.id)) {
          guard.add(curr.id);
          visible.add(curr.id);
          curr = curr.parentId ? nodeMap.get(curr.parentId) : undefined;
        }
      }
    });

    return { directMatchIds: matches, visibleIds: visible };
  }, [nodes, nodeMap, trimmedQuery]);

  const [selectedId, setSelectedId] = useState<string>(() => roots[0]?.id || nodes[0]?.id || '');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  useEffect(() => {
    setSelectedId((curr) =>
      nodes.some((n) => n.id === curr) ? curr : roots[0]?.id || nodes[0]?.id || ''
    );
  }, [nodes, roots]);

  useEffect(() => {
    if (!mobileInspectorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileInspectorOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileInspectorOpen]);

  const selectedNode = nodes.find((n) => n.id === selectedId) || roots[0] || nodes[0] || null;
  const selectedChildren = selectedNode ? childrenMap.get(selectedNode.id) || [] : [];

  const openAddRoot = () => {
    if (nodes.length >= 60) {
      onNotifyToast?.(t(lang, 'nodeLimitReached'), 'err');
      return;
    }
    setDraftLabel('');
    setDraftSummary('');
    setDraftKeyPoints('');
    setEditorMode('add-root');
    if (nodes.length > 0 && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const openAddChild = () => {
    if (!selectedNode) return;
    if (nodes.length >= 60) {
      onNotifyToast?.(t(lang, 'nodeLimitReached'), 'err');
      return;
    }
    setDraftLabel('');
    setDraftSummary('');
    setDraftKeyPoints('');
    setEditorMode('add-child');
  };

  const openEditNode = (target: ConceptNode) => {
    setDraftLabel(target.label);
    setDraftSummary(target.summary || '');
    setDraftKeyPoints((target.keyPoints || []).join('\n'));
    setEditorMode('edit');
  };

  const closeEditor = () => {
    setEditorMode('closed');
    setConfirmState('none');
  };

  const requestCloseEditor = () => {
    if (editorMode === 'edit' && selectedNode) {
      const dirty =
        draftLabel !== selectedNode.label ||
        draftSummary !== (selectedNode.summary || '') ||
        draftKeyPoints !== (selectedNode.keyPoints || []).join('\n');
      if (dirty) {
        setConfirmState('discard-node');
        return;
      }
    } else if (editorMode === 'add-root' || editorMode === 'add-child') {
      const dirty =
        draftLabel.trim().length > 0 ||
        draftSummary.trim().length > 0 ||
        draftKeyPoints.trim().length > 0;
      if (dirty) {
        setConfirmState('discard-node');
        return;
      }
    }
    closeEditor();
  };

  const handleSaveNodeForm = (e: React.FormEvent) => {
    e.preventDefault();
    const label = draftLabel.trim().slice(0, 80);
    if (!label) return;
    const summary = draftSummary.trim().slice(0, 320);
    const keyPoints = draftKeyPoints
      .split(/\r?\n/)
      .map((line) => line.trim().slice(0, 180))
      .filter(Boolean)
      .slice(0, 5);

    if (editorMode === 'edit' && selectedNode) {
      onChangeNodes(
        nodes.map((n) =>
          n.id === selectedNode.id ? { ...n, label, summary, keyPoints } : n
        )
      );
      closeEditor();
      return;
    }

    const parentId = editorMode === 'add-child' && selectedNode ? selectedNode.id : '';
    const level =
      editorMode === 'add-child' && selectedNode
        ? Math.min(2, selectedNode.level + 1)
        : 0;

    const created: ConceptNode = {
      id: `cn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      parentId,
      label,
      summary,
      keyPoints,
      level,
    };

    const next = [...nodes, created].slice(0, 60);
    onChangeNodes(next);
    if (parentId) {
      setCollapsed((prev) => ({ ...prev, [parentId]: false }));
    }
    setSelectedId(created.id);
    closeEditor();
  };

  const countSubtreeDescendants = (rootId: string): number => {
    let count = 0;
    const queue = [...(childrenMap.get(rootId) || [])];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      visited.add(curr.id);
      count++;
      (childrenMap.get(curr.id) || []).forEach((k) => queue.push(k));
    }
    return count;
  };

  const performDeleteSelectedNode = () => {
    if (!selectedNode) return;
    const previousNodes = nodes;
    const toRemove = new Set<string>();
    const queue = [selectedNode.id];

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (toRemove.has(currId)) continue;
      toRemove.add(currId);
      const kids = childrenMap.get(currId) || [];
      kids.forEach((k) => queue.push(k.id));
    }

    const remaining = nodes.filter((n) => !toRemove.has(n.id));
    closeEditor();
    setMobileInspectorOpen(false);
    onChangeNodes(remaining);
    if (selectedNode.parentId && remaining.some((n) => n.id === selectedNode.parentId)) {
      setSelectedId(selectedNode.parentId);
    } else if (remaining[0]) {
      setSelectedId(remaining[0].id);
    }
    onNotifyUndo?.(t(lang, 'nodeDeletedToast'), () => onChangeNodes(previousNodes));
  };

  const handleDeleteSelectedNode = () => {
    if (!selectedNode) return;
    const descendantCount = countSubtreeDescendants(selectedNode.id);
    if (descendantCount > 0) {
      setConfirmState('delete-branch');
      return;
    }
    performDeleteSelectedNode();
  };

  const handleExportMarkdown = () => {
    const ok = downloadConceptMarkdown(courseCode, courseTitle, nodes, lang);
    if (ok) {
      onNotifyToast?.(t(lang, 'markdownExportedToast'), 'ok');
    }
  };

  const renderNodeEditorForm = (showHeaderClose = true) => (
    <form onSubmit={handleSaveNodeForm} className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {editorMode === 'edit'
              ? t(lang, 'editNodeBtn')
              : editorMode === 'add-child'
              ? t(lang, 'addChildNodeBtn')
              : t(lang, 'addRootNodeBtn')}
          </h3>
          <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#261F14] border border-[#FDE68A] dark:border-[#4A3B20] text-[10px] font-medium text-[#B45309] dark:text-[#FCD34D]">
            {t(lang, 'statusEditingMode')}
          </span>
        </div>
        {showHeaderClose && (
          <button
            type="button"
            onClick={requestCloseEditor}
            aria-label={t(lang, 'cancelBtn')}
            className="p-1 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#242B27]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
          {t(lang, 'nodeLabelInput')}
        </label>
        <input
          type="text"
          required
          maxLength={80}
          value={draftLabel}
          onChange={(e) => setDraftLabel(e.target.value)}
          placeholder={t(lang, 'nodeLabelPlaceholder')}
          className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D]"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
          {t(lang, 'nodeSummaryInput')}
        </label>
        <textarea
          rows={2}
          maxLength={320}
          value={draftSummary}
          onChange={(e) => setDraftSummary(e.target.value)}
          placeholder={t(lang, 'nodeSummaryPlaceholder')}
          className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-none"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] mb-1">
          {t(lang, 'nodeKeyPointsInput')}
        </label>
        <textarea
          rows={3}
          value={draftKeyPoints}
          onChange={(e) => setDraftKeyPoints(e.target.value)}
          placeholder={t(lang, 'nodeKeyPointsPlaceholder')}
          className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAF9] dark:bg-[#141716] border border-[#DCE6E0] dark:border-[#2C332F] text-[#14261C] dark:text-[#F1F5F3] focus:outline-none focus:border-[#15803D] resize-y"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={requestCloseEditor}
          className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#EEF4F0] dark:hover:bg-[#242B27]"
        >
          {t(lang, 'cancelBtn')}
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>
            {editorMode === 'edit'
              ? t(lang, 'saveChanges')
              : editorMode === 'add-child'
              ? t(lang, 'addChildNodeBtn')
              : t(lang, 'addRootNodeBtn')}
          </span>
        </button>
      </div>
    </form>
  );

  if (nodes.length === 0) {
    return (
      <section className="space-y-5 max-w-2xl mx-auto">
        {editorMode !== 'closed' && (
          <div className="bg-white dark:bg-[#1A1E1C] border border-[#CFE3D8] dark:border-[#2C3A33] rounded-2xl p-5 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
            {renderNodeEditorForm(true)}
          </div>
        )}
        <div className="bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-10 text-center">
          <GitBranch className="w-7 h-7 text-[#15803D] dark:text-[#86EFAC] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'noMaterialTitle')}
          </h3>
          <p className="mt-1.5 text-sm text-[#5B6B63] dark:text-[#A3B2AA] max-w-md mx-auto">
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
              onClick={openAddRoot}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addRootNodeBtn')}</span>
            </button>
          </div>
        </div>

        <ConfirmDialog
          isOpen={confirmState === 'discard-node'}
          title={t(lang, 'confirmDiscardEditTitle')}
          description={t(lang, 'confirmDiscardEditDesc')}
          confirmLabel={t(lang, 'confirmCancelActionBtn')}
          cancelLabel={t(lang, 'confirmStayBtn')}
          tone="warning"
          onCancel={() => setConfirmState('none')}
          onConfirm={closeEditor}
        />
      </section>
    );
  }

  const handleSelectNode = (nodeId: string) => {
    setSelectedId(nodeId);
    setEditorMode('closed');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const toggleCollapse = (nodeId: string) => {
    setCollapsed((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const handleExpandAll = () => setCollapsed({});
  const handleCollapseBranches = () => {
    const next: Record<string, boolean> = {};
    nodes.forEach((n) => {
      if (n.level === 1) next[n.id] = true;
    });
    setCollapsed(next);
  };

  const renderInspectorBody = (inMobileSheet = false) => {
    if (editorMode !== 'closed') {
      return renderNodeEditorForm(!inMobileSheet);
    }
    if (!selectedNode) return null;

    return (
      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC]">
              {t(lang, 'nodeInspector')}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEditNode(selectedNode)}
                title={t(lang, 'editNodeBtn')}
                aria-label={t(lang, 'editNodeBtn')}
                className="p-1.5 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:text-[#15803D] dark:hover:text-[#86EFAC] hover:bg-[#F3F7F5] dark:hover:bg-[#232A26] transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelectedNode}
                title={t(lang, 'deleteNodeBtn')}
                aria-label={t(lang, 'deleteNodeBtn')}
                className="p-1.5 rounded-lg text-[#6B7E74] dark:text-[#9BA8A1] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <h3 className="mt-1.5 text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug">
            {selectedNode.label}
          </h3>
          {selectedNode.summary && (
            <p className="mt-2.5 text-sm text-[#4B5B53] dark:text-[#A8B7AF] leading-relaxed">
              {selectedNode.summary}
            </p>
          )}
        </div>

        {selectedNode.keyPoints.length > 0 && (
          <div className="pt-4 border-t border-[#EDF2EF] dark:border-[#262C29]">
            <h4 className="text-xs font-semibold text-[#374B40] dark:text-[#C8D6CE] mb-3">
              {t(lang, 'keyTakeaways')}
            </h4>
            <ul className="space-y-2.5">
              {selectedNode.keyPoints.map((pt, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-[#1C2621] dark:text-[#E5ECE8]"
                >
                  <span className="font-mono-num text-xs text-[#15803D] dark:text-[#86EFAC] mt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {selectedChildren.length > 0 && (
          <div className="pt-4 border-t border-[#EDF2EF] dark:border-[#262C29]">
            <p className="text-xs text-[#5B6B63] dark:text-[#A3B2AA] mb-2.5 tabular-nums">
              {selectedChildren.length} {t(lang, 'subtopics')}
            </p>
            <div className="flex flex-col gap-1.5">
              {selectedChildren.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    setCollapsed((prev) => ({ ...prev, [selectedNode.id]: false }));
                    setSelectedId(child.id);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#ECFDF5] dark:hover:bg-[#1E2B24] transition-colors flex items-center justify-between"
                >
                  <span className="truncate">{child.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedNode.level < 2 && nodes.length < 60 && (
          <div className="pt-4 border-t border-[#EDF2EF] dark:border-[#262C29]">
            <button
              type="button"
              onClick={openAddChild}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4E2DB] dark:border-[#2F3834] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
              <span>{t(lang, 'addChildNodeBtn')}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const visibleRoots = visibleIds ? roots.filter((r) => visibleIds.has(r.id)) : roots;

  const renderBranch = (node: ConceptNode, depth: number) => {
    const allKids = childrenMap.get(node.id) || [];
    const kids = visibleIds ? allKids.filter((k) => visibleIds.has(k.id)) : allKids;
    const isCollapsed = visibleIds ? false : Boolean(collapsed[node.id]);
    const isSelected = selectedNode?.id === node.id;
    const isMatch = directMatchIds.has(node.id);

    return (
      <div key={node.id} className="relative">
        <div className="flex items-start gap-2">
          {kids.length > 0 ? (
            <button
              type="button"
              onClick={() => toggleCollapse(node.id)}
              aria-label={t(lang, isCollapsed ? 'expandBranchAria' : 'collapseBranchAria')}
              className="mt-2.5 p-1 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#EAF3EE] dark:hover:bg-[#242C28] shrink-0"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={() => handleSelectNode(node.id)}
            className={`flex-1 text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
              isSelected
                ? 'bg-[#ECFDF5] dark:bg-[#182D22] border-[#15803D] dark:border-[#86EFAC]'
                : isMatch
                ? 'bg-[#F0FDF4] dark:bg-[#16261E] border-[#86EFAC] dark:border-[#2E5B43]'
                : depth === 0
                ? 'bg-[#F5FBF8] dark:bg-[#19211D] border-[#C8E4D5] dark:border-[#2C3E34] hover:border-[#15803D]'
                : 'bg-transparent border-transparent hover:bg-[#F5FAF7] dark:hover:bg-[#1C2320]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-sm ${
                  depth === 0
                    ? 'font-semibold text-[#14261C] dark:text-[#F1F5F3]'
                    : depth === 1
                    ? 'font-semibold text-[#1C2E24] dark:text-[#E5EFEA]'
                    : 'font-medium text-[#2A3B32] dark:text-[#D5E0DA]'
                }`}
              >
                {node.label}
              </span>
              {kids.length > 0 && (
                <span className="text-xs font-mono-num text-[#52645B] dark:text-[#A3B2AA] shrink-0">
                  {kids.length}
                </span>
              )}
            </div>
            {depth <= 1 && node.summary && (
              <p className="mt-1 text-xs text-[#4A5C53] dark:text-[#A3B2AA] line-clamp-2 leading-relaxed">
                {node.summary}
              </p>
            )}
          </button>
        </div>

        {kids.length > 0 && !isCollapsed && (
          <div className="ml-5 pl-4 mt-1.5 space-y-1 border-l border-[#D5E4DC] dark:border-[#2B3731]">
            {kids.map((child) => renderBranch(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderVisualMapNode = (node: ConceptNode, depth: number) => {
    const allKids = childrenMap.get(node.id) || [];
    const kids = visibleIds ? allKids.filter((k) => visibleIds.has(k.id)) : allKids;
    const isSelected = selectedNode?.id === node.id;
    const isMatch = directMatchIds.has(node.id);

    return (
      <div key={node.id} className="flex items-center">
        <button
          type="button"
          onClick={() => handleSelectNode(node.id)}
          className={`ls-card-interactive text-left rounded-xl border px-3.5 py-2.5 shrink-0 transition-colors ${
            depth === 0 ? 'w-48 sm:w-52' : depth === 1 ? 'w-44 sm:w-48' : 'w-44'
          } ${
            isSelected
              ? 'bg-[#ECFDF5] dark:bg-[#182D22] border-[#15803D] dark:border-[#86EFAC] shadow-[0_2px_10px_rgba(21,128,61,0.12)]'
              : isMatch
              ? 'bg-[#F0FDF4] dark:bg-[#16261E] border-[#86EFAC] dark:border-[#2E5B43]'
              : depth === 0
              ? 'bg-[#15803D] dark:bg-[#1B3A29] border-[#15803D] dark:border-[#2E6245] text-white'
              : 'bg-white dark:bg-[#1B1F1D] border-[#DCE7E1] dark:border-[#2C3530] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
          }`}
        >
          <p
            className={`text-xs sm:text-sm leading-snug line-clamp-2 ${
              depth === 0 && !isSelected
                ? 'font-semibold text-white'
                : depth <= 1
                ? 'font-semibold text-[#14261C] dark:text-[#F1F5F3]'
                : 'font-medium text-[#24362D] dark:text-[#DCE6E0]'
            }`}
          >
            {node.label}
          </p>
          {node.keyPoints.length > 0 && (
            <p
              className={`mt-1 text-[11px] font-mono-num ${
                depth === 0 && !isSelected
                  ? 'text-white/80'
                  : 'text-[#52645B] dark:text-[#96A69E]'
              }`}
            >
              {node.keyPoints.length} {t(lang, 'keyTakeaways')}
            </p>
          )}
        </button>

        {kids.length > 0 && (
          <div className="flex items-center">
            <div aria-hidden="true" className="w-6 h-px bg-[#BDD4C7] dark:bg-[#35463D] shrink-0" />
            <div className="flex flex-col gap-3 border-l border-[#BDD4C7] dark:border-[#35463D] pl-5 py-1">
              {kids.map((child) => (
                <div key={child.id} className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -left-5 w-5 h-px bg-[#BDD4C7] dark:bg-[#35463D]"
                  />
                  {renderVisualMapNode(child, depth + 1)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#14261C] dark:text-[#F1F5F3]">
            {t(lang, 'canvasTitle')}
          </h2>
          <p className="mt-1 text-sm text-[#4A5C53] dark:text-[#A3B2AA]">
            <span className="hidden lg:inline">{t(lang, 'canvasSubtitle')}</span>
            <span className="lg:hidden">{t(lang, 'tapToInspect')}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Outline vs Visual Map Mode Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EEF4F0] dark:bg-[#1B1E1D] border border-[#DCE6E0] dark:border-[#2B312E]">
            <button
              type="button"
              onClick={() => setViewMode('outline')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'outline'
                  ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#52645B] dark:text-[#9BA8A1]'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>{t(lang, 'viewOutlineBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-[#28302C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#52645B] dark:text-[#9BA8A1]'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>{t(lang, 'viewVisualMapBtn')}</span>
            </button>
          </div>

          {viewMode === 'outline' && (
            <>
              <button
                type="button"
                onClick={handleExpandAll}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-[#374B40] dark:text-[#C8D6CE] hover:border-[#15803D] transition-colors whitespace-nowrap"
              >
                {t(lang, 'expandAll')}
              </button>
              <button
                type="button"
                onClick={handleCollapseBranches}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-[#374B40] dark:text-[#C8D6CE] hover:border-[#15803D] transition-colors whitespace-nowrap"
              >
                {t(lang, 'collapseAll')}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
            <span>{t(lang, 'exportMarkdownBtn')}</span>
          </button>
          <button
            type="button"
            disabled={nodes.length >= 60}
            onClick={openAddRoot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
            <span>{t(lang, 'addRootNodeBtn')}</span>
          </button>
        </div>
      </div>

      {/* Concept Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#6B7E74] dark:text-[#96A59D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t(lang, 'searchCanvasPlaceholder')}
          className="w-full pl-10 pr-9 py-2 text-sm rounded-xl bg-white dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2B332F] text-[#14261C] dark:text-[#F1F5F3] placeholder:text-[#7A8C83] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={t(lang, 'clearSearch')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#6B7E74] hover:text-[#14261C] dark:hover:text-[#F1F5F3]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Two-Zone Sandbox Layout: Interactive Mind Map Stage + Desktop Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`lg:col-span-7 bg-white dark:bg-[#161A18] border border-[#DFE8E3] dark:border-[#262D2A] rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,38,28,0.03)] ${
            viewMode === 'map' ? 'ls-dot-canvas overflow-x-auto' : 'space-y-5'
          }`}
        >
          {visibleRoots.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Search className="w-6 h-6 text-[#6B7E74] mx-auto" />
              <p className="text-sm text-[#5B6B63] dark:text-[#A3B2AA]">
                {t(lang, 'noCanvasMatches')}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-3.5 py-1.5 rounded-xl border border-[#DCE6E0] dark:border-[#2B312E] text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#F3F7F5] dark:hover:bg-[#232926]"
              >
                {t(lang, 'clearSearch')}
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <div className="min-w-max space-y-6 py-2">
              {visibleRoots.map((root) => renderVisualMapNode(root, 0))}
            </div>
          ) : (
            visibleRoots.map((root) => renderBranch(root, 0))
          )}
        </div>

        {/* Desktop Side Inspector (>= lg) */}
        <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20 bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-6 shadow-[0_1px_2px_rgba(20,38,28,0.03)]">
          {renderInspectorBody()}
        </aside>
      </div>

      {/* Mobile Inspector Bottom Sheet (< lg) */}
      {mobileInspectorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'nodeInspector')}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileInspectorOpen(false);
          }}
          className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div className="w-full max-h-[82vh] bg-white dark:bg-[#1A1E1C] border-t border-[#DFE8E3] dark:border-[#2A322E] rounded-t-2xl p-6 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-end mb-2">
              <button
                type="button"
                onClick={() => {
                  setEditorMode('closed');
                  setMobileInspectorOpen(false);
                }}
                aria-label={t(lang, 'closeInspector')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#242B27]"
              >
                <X className="w-4 h-4" />
                <span>{t(lang, 'closeInspector')}</span>
              </button>
            </div>
            {renderInspectorBody(true)}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmState !== 'none'}
        title={
          confirmState === 'delete-branch'
            ? t(lang, 'confirmDeleteNodeWithChildrenTitle', {
                label: selectedNode?.label || '',
                count: selectedNode ? countSubtreeDescendants(selectedNode.id) : 0,
              })
            : t(lang, 'confirmDiscardEditTitle')
        }
        description={
          confirmState === 'delete-branch'
            ? t(lang, 'confirmDeleteNodeWithChildrenDesc')
            : t(lang, 'confirmDiscardEditDesc')
        }
        confirmLabel={
          confirmState === 'delete-branch'
            ? t(lang, 'deleteNodeBtn')
            : t(lang, 'confirmCancelActionBtn')
        }
        cancelLabel={t(lang, 'confirmStayBtn')}
        tone={confirmState === 'delete-branch' ? 'danger' : 'warning'}
        onCancel={() => setConfirmState('none')}
        onConfirm={() => {
          const action = confirmState;
          setConfirmState('none');
          if (action === 'delete-branch') {
            performDeleteSelectedNode();
          } else {
            closeEditor();
          }
        }}
      />
    </section>
  );
}
