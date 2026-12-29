import type { ConceptNode, Language } from '../types';

export function buildConceptMarkdown(
  courseCode: string,
  courseTitle: string,
  nodes: ConceptNode[],
  lang: Language = 'en'
): string {
  const headerTitle = [courseCode.trim(), courseTitle.trim()].filter(Boolean).join(' — ') || 'Concept Map';
  const subtitle =
    lang === 'th' ? 'สรุปแผนผังแนวคิดจาก LearnSpace' : 'Concept Outline exported from LearnSpace';

  const lines: string[] = [`# ${headerTitle}`, `_${subtitle}_`, ''];
  if (nodes.length === 0) {
    return lines.join('\n');
  }

  const nodeMap = new Map<string, ConceptNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const childrenMap = new Map<string, ConceptNode[]>();
  nodes.forEach((n) => {
    if (n.parentId && nodeMap.has(n.parentId)) {
      const arr = childrenMap.get(n.parentId) || [];
      arr.push(n);
      childrenMap.set(n.parentId, arr);
    }
  });

  const roots = nodes.filter((n) => !n.parentId || !nodeMap.has(n.parentId));
  const visited = new Set<string>();

  const renderNode = (node: ConceptNode, depth: number) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);

    const headingHashes = '#'.repeat(Math.min(6, depth + 2));
    lines.push(`${headingHashes} ${node.label.trim()}`);
    if (node.summary.trim()) {
      lines.push('');
      lines.push(node.summary.trim());
    }
    if (node.keyPoints.length > 0) {
      lines.push('');
      node.keyPoints.forEach((pt) => {
        if (pt.trim()) {
          lines.push(`- ${pt.trim()}`);
        }
      });
    }
    lines.push('');

    const kids = childrenMap.get(node.id) || [];
    kids.forEach((child) => renderNode(child, depth + 1));
  };

  roots.forEach((root) => renderNode(root, 0));

  // Render any remaining disconnected nodes safely
  nodes.forEach((n) => {
    if (!visited.has(n.id)) {
      renderNode(n, 1);
    }
  });

  return `${lines.join('\n').trim()}\n`;
}

export function downloadConceptMarkdown(
  courseCode: string,
  courseTitle: string,
  nodes: ConceptNode[],
  lang: Language = 'en'
): boolean {
  if (nodes.length === 0 || typeof document === 'undefined') return false;
  const md = buildConceptMarkdown(courseCode, courseTitle, nodes, lang);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeCode = (courseCode || 'Course').trim().replace(/[^a-zA-Z0-9_-]+/g, '_');

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeCode}_Concept_Outline.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
