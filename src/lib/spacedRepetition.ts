import type { Flashcard, FlashcardConfidence, Language } from '../types';

const TEN_MINUTES_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const STREAK_STORAGE_KEY = 'ls_study_streak_v1';

export interface StudyStreakState {
  streak: number;
  lastStudyDate: string; // YYYY-MM-DD in local time
}

function toLocalDateKey(dt: Date): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseLocalDateKey(key: string): Date | null {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function loadStudyStreak(now: Date = new Date()): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<StudyStreakState>;
    if (!parsed.lastStudyDate || typeof parsed.streak !== 'number' || parsed.streak <= 0) {
      return 0;
    }
    const lastDt = parseLocalDateKey(parsed.lastStudyDate);
    const todayDt = parseLocalDateKey(toLocalDateKey(now));
    if (!lastDt || !todayDt) return 0;
    const diffDays = Math.round((todayDt.getTime() - lastDt.getTime()) / DAY_MS);
    // Streak stays active if studied today (0) or yesterday (1)
    return diffDays <= 1 ? parsed.streak : 0;
  } catch {
    return 0;
  }
}

export function recordStudyActivity(now: Date = new Date()): number {
  if (typeof localStorage === 'undefined') return 1;
  const todayKey = toLocalDateKey(now);
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    let nextStreak = 1;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudyStreakState>;
      if (parsed.lastStudyDate === todayKey && typeof parsed.streak === 'number' && parsed.streak > 0) {
        return parsed.streak;
      }
      if (parsed.lastStudyDate && typeof parsed.streak === 'number' && parsed.streak > 0) {
        const lastDt = parseLocalDateKey(parsed.lastStudyDate);
        const todayDt = parseLocalDateKey(todayKey);
        if (lastDt && todayDt) {
          const diffDays = Math.round((todayDt.getTime() - lastDt.getTime()) / DAY_MS);
          if (diffDays === 1) {
            nextStreak = parsed.streak + 1;
          }
        }
      }
    }
    const payload: StudyStreakState = { streak: nextStreak, lastStudyDate: todayKey };
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(payload));
    return nextStreak;
  } catch {
    return 1;
  }
}

export function computeNextSm2Schedule(
  card: Flashcard,
  rating: FlashcardConfidence,
  now: Date = new Date()
): {
  intervalDays: number;
  easeFactor: number;
  reps: number;
  mastered: boolean;
  nextReviewAt: string;
} {
  const prevEase = typeof card.easeFactor === 'number' && card.easeFactor >= 1.3 ? card.easeFactor : 2.5;
  const prevReps = typeof card.reps === 'number' && card.reps >= 0 ? card.reps : card.mastered ? 2 : 0;
  const prevInterval =
    typeof card.intervalDays === 'number' && card.intervalDays >= 0
      ? card.intervalDays
      : card.mastered
      ? 3
      : 0;

  if (rating === 'again') {
    const easeFactor = Number(Math.max(1.3, prevEase - 0.2).toFixed(2));
    return {
      intervalDays: 0,
      easeFactor,
      reps: 0,
      mastered: false,
      nextReviewAt: new Date(now.getTime() + TEN_MINUTES_MS).toISOString(),
    };
  }

  if (rating === 'hard') {
    const intervalDays = prevInterval <= 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    const easeFactor = Number(Math.max(1.3, prevEase - 0.15).toFixed(2));
    return {
      intervalDays,
      easeFactor,
      reps: prevReps + 1,
      mastered: false,
      nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
    };
  }

  if (rating === 'good') {
    const reps = prevReps + 1;
    const intervalDays =
      reps === 1 ? 1 : reps === 2 ? 3 : Math.max(3, Math.round(prevInterval * prevEase));
    const easeFactor = Number(prevEase.toFixed(2));
    return {
      intervalDays,
      easeFactor,
      reps,
      mastered: intervalDays >= 3,
      nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
    };
  }

  // 'easy'
  const reps = prevReps + 1;
  const intervalDays =
    reps === 1 ? 4 : Math.max(4, Math.round(Math.max(2, prevInterval) * prevEase * 1.3));
  const easeFactor = Number(Math.min(3.0, prevEase + 0.15).toFixed(2));
  return {
    intervalDays,
    easeFactor,
    reps,
    mastered: true,
    nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
  };
}

export function reviewFlashcard(
  card: Flashcard,
  rating: FlashcardConfidence,
  now: Date = new Date()
): Flashcard {
  const next = computeNextSm2Schedule(card, rating, now);
  return {
    ...card,
    confidence: rating,
    intervalDays: next.intervalDays,
    easeFactor: next.easeFactor,
    reps: next.reps,
    mastered: next.mastered,
    nextReviewAt: next.nextReviewAt,
    lastReviewedAt: now.toISOString(),
  };
}

export function isCardDueForReview(card: Flashcard, now: Date = new Date()): boolean {
  if (!card.nextReviewAt) {
    return !card.mastered;
  }
  const ts = Date.parse(card.nextReviewAt);
  if (!Number.isFinite(ts)) {
    return !card.mastered;
  }
  return ts <= now.getTime();
}

export function formatIntervalPreview(
  card: Flashcard,
  rating: FlashcardConfidence,
  lang: Language
): string {
  const next = computeNextSm2Schedule(card, rating);
  if (next.intervalDays === 0) {
    return lang === 'th' ? '10 นาที' : '10m';
  }
  return lang === 'th' ? `${next.intervalDays} วัน` : `${next.intervalDays}d`;
}

export function sortCardsByReviewPriority(cards: Flashcard[], now: Date = new Date()): Flashcard[] {
  const weightConfidence = (c?: FlashcardConfidence): number => {
    if (c === 'again') return 0;
    if (c === 'hard') return 1;
    if (!c) return 2;
    if (c === 'good') return 3;
    return 4;
  };

  return [...cards].sort((a, b) => {
    const aDue = isCardDueForReview(a, now);
    const bDue = isCardDueForReview(b, now);
    if (aDue !== bDue) return aDue ? -1 : 1;

    const aConf = weightConfidence(a.confidence);
    const bConf = weightConfidence(b.confidence);
    if (aConf !== bConf) return aConf - bConf;

    const aTime = a.nextReviewAt ? Date.parse(a.nextReviewAt) : 0;
    const bTime = b.nextReviewAt ? Date.parse(b.nextReviewAt) : 0;
    if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) {
      return aTime - bTime;
    }
    return 0;
  });
}
