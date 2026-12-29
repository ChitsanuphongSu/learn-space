import type { Language } from '../types';
import { t } from '../i18n/translations';
import { inferAcademicYear, parseExplicitDueDate } from './icsExport';

const EN_SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const TH_SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

/**
 * Converts a native <input type="date"> ISO string ("2026-09-25")
 * into a concise localized label ("25 ก.ย." or "Sep 25").
 */
export function formatIsoToShortDateLabel(isoDate: string, lang: Language): string {
  const m = (isoDate || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return '';
  if (lang === 'th') {
    return `${day} ${TH_SHORT_MONTHS[monthIdx]}`;
  }
  return `${EN_SHORT_MONTHS[monthIdx]} ${day}`;
}

export interface CountdownInfo {
  daysDiff: number;
  urgency: 'overdue' | 'today' | 'soon' | 'upcoming';
}

/**
 * Computes day difference from today for any bilingual due label (e.g. "25 ก.ย.", "Sep 25",
 * "Week 7 · 25 ก.ย.", "2026-09-25"). Returns null if no explicit date is present or if
 * the date is outside a practical active countdown window (-14 to +60 days).
 */
export function computeDateCountdown(
  dueLabel: string,
  semester?: string,
  now: Date = new Date()
): CountdownInfo | null {
  if (!dueLabel || !dueLabel.trim()) return null;
  const baseYear = inferAcademicYear(semester);
  const parsed = parseExplicitDueDate(dueLabel, baseYear);
  if (!parsed) return null;

  const targetUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysDiff = Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));

  if (daysDiff < -14 || daysDiff > 60) return null;

  const urgency: CountdownInfo['urgency'] =
    daysDiff < 0 ? 'overdue' : daysDiff === 0 ? 'today' : daysDiff <= 3 ? 'soon' : 'upcoming';

  return { daysDiff, urgency };
}

export function formatCountdownLabel(info: CountdownInfo, lang: Language): string {
  if (info.daysDiff < 0) {
    return t(lang, 'countdownOverdue', { days: Math.abs(info.daysDiff) });
  }
  if (info.daysDiff === 0) {
    return t(lang, 'countdownToday');
  }
  if (info.daysDiff === 1) {
    return t(lang, 'countdownTomorrow');
  }
  return t(lang, 'countdownInDays', { days: info.daysDiff });
}

export function getCountdownTextClass(urgency: CountdownInfo['urgency']): string {
  switch (urgency) {
    case 'overdue':
      return 'text-[#B91C1C] dark:text-[#FCA5A5]';
    case 'today':
    case 'soon':
      return 'text-[#B45309] dark:text-[#FCD34D]';
    default:
      return 'text-[#15803D] dark:text-[#86EFAC]';
  }
}
