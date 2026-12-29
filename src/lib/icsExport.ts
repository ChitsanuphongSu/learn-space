import type { TimelineEntry } from '../types';

export interface CalendarExportCourseMeta {
  id: string;
  code: string;
  title: string;
  semester?: string;
  instructor?: string;
}

export interface CalendarExportOptions {
  scope: 'deadlines' | 'all';
  week1StartIso?: string; // YYYY-MM-DD fallback anchor for weeks without explicit day+month
}

interface SimpleDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const EN_MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const TH_MONTH_PATTERNS: Array<{ month: number; tokens: string[] }> = [
  { month: 1, tokens: ['มกราคม', 'ม.ค.', 'มค'] },
  { month: 2, tokens: ['กุมภาพันธ์', 'ก.พ.', 'กพ'] },
  { month: 3, tokens: ['มีนาคม', 'มี.ค.', 'มีค'] },
  { month: 4, tokens: ['เมษายน', 'เม.ย.', 'เมย'] },
  { month: 5, tokens: ['พฤษภาคม', 'พ.ค.', 'พค'] },
  { month: 6, tokens: ['มิถุนายน', 'มิ.ย.', 'มิย'] },
  { month: 7, tokens: ['กรกฎาคม', 'ก.ค.', 'กค'] },
  { month: 8, tokens: ['สิงหาคม', 'ส.ค.', 'สค'] },
  { month: 9, tokens: ['กันยายน', 'ก.ย.', 'กย'] },
  { month: 10, tokens: ['ตุลาคม', 'ต.ค.', 'ตค'] },
  { month: 11, tokens: ['พฤศจิกายน', 'พ.ย.', 'พย'] },
  { month: 12, tokens: ['ธันวาคม', 'ธ.ค.', 'ธค'] },
];

function normalizeYear(rawYear: number, fallbackYear: number): number {
  if (!Number.isFinite(rawYear) || rawYear <= 0) return fallbackYear;
  if (rawYear >= 2400) return rawYear - 543; // Buddhist Era (พ.ศ.) -> Gregorian
  if (rawYear < 100) {
    // 2-digit year: e.g. 69 (พ.ศ. 2569 -> 2026) or 26 (2026)
    return rawYear >= 50 ? 2500 + rawYear - 543 : 2000 + rawYear;
  }
  return rawYear;
}

export function inferAcademicYear(semester?: string): number {
  const currentYear = new Date().getFullYear();
  if (!semester) return currentYear;
  const match = semester.match(/\b(20\d{2}|25\d{2})\b/);
  if (!match) return currentYear;
  return normalizeYear(Number(match[1]), currentYear);
}

function isValidSimpleDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function addDays(d: SimpleDate, offsetDays: number): SimpleDate {
  const dt = new Date(Date.UTC(d.year, d.month - 1, d.day + offsetDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

export function toIsoDateInput(d: SimpleDate): string {
  const yyyy = String(d.year).padStart(4, '0');
  const mm = String(d.month).padStart(2, '0');
  const dd = String(d.day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseIsoDateInput(raw?: string): SimpleDate | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return isValidSimpleDate(year, month, day) ? { year, month, day } : null;
}

/**
 * Parses explicit bilingual date labels like "2026-09-25", "25/09/2569",
 * "Sep 25", "28 Aug", "25 ก.ย.", or "20 พฤศจิกายน 2569".
 * Rejects pure week labels like "Aug W1", "Week 3", or "ส.ค. สัปดาห์ 1".
 */
export function parseExplicitDueDate(raw: string, defaultYear: number): SimpleDate | null {
  const text = (raw || '').trim();
  if (!text) return null;

  // Reject strings where the only number is preceded by Week / W / สัปดาห์
  if (/(?:week|wk|สัปดาห์(?:ที่)?)\s*\d+/i.test(text) && !/\d{1,2}\s*[/-]\s*\d{1,2}/.test(text)) {
    const stripped = text.replace(/(?:week|wk|สัปดาห์(?:ที่)?)\s*\d+/gi, '').replace(/\bW\d+\b/gi, '');
    if (!/\d/.test(stripped)) return null;
  }
  if (/\bW\d+\b/i.test(text) && (text.match(/\d+/g) || []).length <= 1) {
    return null;
  }

  // 1) ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = text.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (iso) {
    const y = normalizeYear(Number(iso[1]), defaultYear);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (isValidSimpleDate(y, m, d)) return { year: y, month: m, day: d };
  }

  // 2) DD/MM/YYYY or DD/MM
  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (slash) {
    const d = Number(slash[1]);
    const m = Number(slash[2]);
    const y = slash[3] ? normalizeYear(Number(slash[3]), defaultYear) : defaultYear;
    if (isValidSimpleDate(y, m, d)) return { year: y, month: m, day: d };
  }

  // 3) Thai Month ("25 ก.ย.", "25 ก.ย. 2569", "20 พฤศจิกายน 69")
  for (const entry of TH_MONTH_PATTERNS) {
    for (const token of entry.tokens) {
      const idx = text.indexOf(token);
      if (idx === -1) continue;
      const before = text.slice(0, idx).trim();
      const after = text.slice(idx + token.length).trim();
      const dayMatch = before.match(/(\d{1,2})\s*$/) || after.match(/^(\d{1,2})\b/);
      if (!dayMatch) continue;
      const day = Number(dayMatch[1]);
      const yearAfter = after.match(/\b(\d{2,4})\b/);
      const year =
        yearAfter && yearAfter[1] !== dayMatch[1]
          ? normalizeYear(Number(yearAfter[1]), defaultYear)
          : defaultYear;
      if (isValidSimpleDate(year, entry.month, day)) {
        return { year, month: entry.month, day };
      }
    }
  }

  // 4) English Month ("Sep 25", "25 Sep 2026", "August 28, 2026")
  const enMonthFirst = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:[,\s]+(\d{4}))?\b/i
  );
  if (enMonthFirst) {
    const month = EN_MONTHS[enMonthFirst[1].toLowerCase()];
    const day = Number(enMonthFirst[2]);
    const year = enMonthFirst[3] ? normalizeYear(Number(enMonthFirst[3]), defaultYear) : defaultYear;
    if (month && isValidSimpleDate(year, month, day)) return { year, month, day };
  }

  const enDayFirst = text.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:[,\s]+(\d{4}))?\b/i
  );
  if (enDayFirst) {
    const day = Number(enDayFirst[1]);
    const month = EN_MONTHS[enDayFirst[2].toLowerCase()];
    const year = enDayFirst[3] ? normalizeYear(Number(enDayFirst[3]), defaultYear) : defaultYear;
    if (month && isValidSimpleDate(year, month, day)) return { year, month, day };
  }

  return null;
}

/**
 * Infers a reasonable Week 1 anchor date:
 * 1) Saved per-course start date in localStorage (if valid)
 * 2) Back-computed from the first timeline entry that has an explicit date
 * 3) Next upcoming Monday from today
 */
export function getDefaultWeek1StartIso(courseId: string, timeline: TimelineEntry[], semester?: string): string {
  try {
    const saved = localStorage.getItem(`ls_term_start_${courseId}`);
    if (saved && parseIsoDateInput(saved)) return saved;
  } catch {
    // Ignore storage issues
  }

  const baseYear = inferAcademicYear(semester);
  const sorted = [...timeline].sort((a, b) => a.week - b.week);
  for (const item of sorted) {
    const parsed =
      parseExplicitDueDate(item.dueDate, baseYear) ||
      parseExplicitDueDate(item.deadlineLabel, baseYear);
    if (parsed) {
      const weekOffset = Math.max(0, (item.week - 1) * 7);
      return toIsoDateInput(addDays(parsed, -weekOffset));
    }
  }

  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon
  const daysUntilMon = dayOfWeek === 1 ? 0 : dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  const monday: SimpleDate = addDays(
    { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() },
    daysUntilMon
  );
  return toIsoDateInput(monday);
}

export function saveWeek1StartIso(courseId: string, iso: string) {
  try {
    if (parseIsoDateInput(iso)) {
      localStorage.setItem(`ls_term_start_${courseId}`, iso);
    }
  } catch {
    // Ignore storage issues
  }
}

function formatIcsDate(d: SimpleDate): string {
  return `${String(d.year).padStart(4, '0')}${String(d.month).padStart(2, '0')}${String(d.day).padStart(2, '0')}`;
}

function formatIcsUtcTimestamp(dt: Date): string {
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mi = String(dt.getUTCMinutes()).padStart(2, '0');
  const ss = String(dt.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${mi}${ss}Z`;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Folds an RFC 5545 content line at 75 UTF-8 octets using CRLF + single space.
 */
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
      limit = 75;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join('\r\n');
}

export function buildCourseIcsContent(
  course: CalendarExportCourseMeta,
  timeline: TimelineEntry[],
  options: CalendarExportOptions
): { ics: string; exportedCount: number } {
  const baseYear = inferAcademicYear(course.semester);
  const fallbackAnchor =
    parseIsoDateInput(options.week1StartIso) ||
    parseIsoDateInput(getDefaultWeek1StartIso(course.id, timeline, course.semester)) || {
      year: baseYear,
      month: 8,
      day: 17,
    };

  const sorted = [...timeline].sort((a, b) => a.week - b.week);
  const entries =
    options.scope === 'deadlines'
      ? sorted.filter((item) => item.isExam || Boolean(item.deadlineLabel))
      : sorted;

  const dtStamp = formatIcsUtcTimestamp(new Date());
  const codePrefix = (course.code || 'COURSE').trim();
  const calName = `${codePrefix} — ${course.title}`.slice(0, 120);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LearnSpace//Academic Study Workspace//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];

  entries.forEach((entry, idx) => {
    const explicitDate =
      parseExplicitDueDate(entry.dueDate, baseYear) ||
      parseExplicitDueDate(entry.deadlineLabel, baseYear);
    const eventDate = explicitDate || addDays(fallbackAnchor, Math.max(0, (entry.week - 1) * 7));
    const nextDate = addDays(eventDate, 1);

    const primaryTitle = entry.deadlineLabel
      ? `${entry.deadlineLabel} (${entry.topic})`
      : `Week ${String(entry.week).padStart(2, '0')}: ${entry.topic}`;
    const summary = `[${codePrefix}] ${primaryTitle}`;

    const descParts = [
      `${codePrefix}: ${course.title}`,
      course.semester ? `Semester: ${course.semester}` : '',
      course.instructor ? `Instructor: ${course.instructor}` : '',
      `Week ${entry.week}: ${entry.topic}`,
      entry.deadlineLabel ? `Note: ${entry.deadlineLabel}` : '',
      entry.dueDate ? `Schedule Label: ${entry.dueDate}` : '',
      entry.details ? `Details: ${entry.details}` : '',
    ].filter(Boolean);

    const category = entry.isExam ? 'EXAM' : entry.deadlineLabel ? 'DEADLINE' : 'LECTURE';
    const cleanUidId = `${course.id}-${entry.id}-${idx}`.replace(/[^a-zA-Z0-9_-]/g, '');

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${cleanUidId}@learnspace.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(eventDate)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDate(nextDate)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    lines.push(`CATEGORIES:${category}`);

    if (entry.isExam || entry.deadlineLabel) {
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-P1D');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(summary)}`);
      lines.push('END:VALARM');
    }

    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');

  const folded = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  return { ics: folded, exportedCount: entries.length };
}

export function downloadCourseIcsFile(
  course: CalendarExportCourseMeta,
  timeline: TimelineEntry[],
  options: CalendarExportOptions
): number {
  const { ics, exportedCount } = buildCourseIcsContent(course, timeline, options);
  if (exportedCount === 0 || typeof document === 'undefined') return 0;

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeCode = (course.code || 'Course').trim().replace(/[^a-zA-Z0-9_-]+/g, '_');
  const suffix = options.scope === 'deadlines' ? 'Exams_Deadlines' : 'Timeline';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeCode}_${suffix}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return exportedCount;
}
