import type { GradeItem, TargetGrade } from '../types';

export type GradeScalePreset = 'standard80' | 'strict85' | 'intl90';

export const GRADE_SCALES: Record<GradeScalePreset, Array<{ grade: TargetGrade; min: number }>> = {
  standard80: [
    { grade: 'A', min: 80 },
    { grade: 'B+', min: 75 },
    { grade: 'B', min: 70 },
    { grade: 'C+', min: 65 },
    { grade: 'C', min: 60 },
    { grade: 'D+', min: 55 },
    { grade: 'D', min: 50 },
  ],
  strict85: [
    { grade: 'A', min: 85 },
    { grade: 'B+', min: 80 },
    { grade: 'B', min: 75 },
    { grade: 'C+', min: 70 },
    { grade: 'C', min: 65 },
    { grade: 'D+', min: 60 },
    { grade: 'D', min: 55 },
  ],
  intl90: [
    { grade: 'A', min: 90 },
    { grade: 'B+', min: 85 },
    { grade: 'B', min: 80 },
    { grade: 'C+', min: 75 },
    { grade: 'C', min: 70 },
    { grade: 'D+', min: 65 },
    { grade: 'D', min: 60 },
  ],
};

export function loadGradeScalePreset(courseId: string): GradeScalePreset {
  if (typeof localStorage === 'undefined') return 'standard80';
  try {
    const val = localStorage.getItem(`ls_grade_scale_${courseId}`);
    if (val === 'strict85' || val === 'intl90') return val;
    return 'standard80';
  } catch {
    return 'standard80';
  }
}

export function saveGradeScalePreset(courseId: string, preset: GradeScalePreset) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`ls_grade_scale_${courseId}`, preset);
  } catch {
    // Ignore storage issues
  }
}

export function computeLetterGrade(score: number, preset: GradeScalePreset = 'standard80'): string {
  const scale = GRADE_SCALES[preset] || GRADE_SCALES.standard80;
  for (const row of scale) {
    if (score >= row.min) return row.grade;
  }
  return 'F';
}

export function computeWeightedTotal(items: GradeItem[]): number {
  const totalWeight = items.reduce((acc, it) => acc + (Number(it.weight) || 0), 0);
  if (totalWeight <= 0) return 0;
  const weightedSum = items.reduce((acc, it) => {
    const pct = Math.max(0, Math.min(100, Number(it.currentScore) || 0));
    return acc + (pct * (Number(it.weight) || 0)) / 100;
  }, 0);
  return totalWeight === 100 ? weightedSum : (weightedSum / totalWeight) * 100;
}
