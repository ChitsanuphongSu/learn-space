import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeLetterGrade,
  computeWeightedTotal,
} from '../src/components/widgets/GradeSimulatorWidget';
import {
  isCardDueForReview,
  reviewFlashcard,
  sortCardsByReviewPriority,
} from '../src/lib/spacedRepetition';
import {
  buildCourseIcsContent,
  inferAcademicYear,
  parseExplicitDueDate,
} from '../src/lib/icsExport';
import { buildConceptMarkdown } from '../src/lib/conceptExport';
import { createRateLimiter } from '../src/lib/rateLimiter';
import {
  computeDateCountdown,
  formatCountdownLabel,
  formatIsoToShortDateLabel,
} from '../src/lib/dateUtils';
import { translations } from '../src/i18n/translations';
import { dirtyDozenCases } from '../firestore.rules.test';
import type { ConceptNode, Flashcard, GradeItem, TimelineEntry } from '../src/types';

describe('Grade Simulator Math', () => {
  it('computes weighted total accurately for standard 100% and non-100% rubrics', () => {
    const items100: GradeItem[] = [
      { id: '1', label: 'Midterm', weight: 40, currentScore: 80, maxScore: 100 },
      { id: '2', label: 'Final', weight: 60, currentScore: 90, maxScore: 100 },
    ];
    assert.equal(computeWeightedTotal(items100), 86);

    const items50: GradeItem[] = [
      { id: '1', label: 'Lab', weight: 25, currentScore: 100, maxScore: 100 },
      { id: '2', label: 'Quiz', weight: 25, currentScore: 60, maxScore: 100 },
    ];
    assert.equal(computeWeightedTotal(items50), 80);
    assert.equal(computeWeightedTotal([]), 0);
  });

  it('maps letter grades accurately across standard80, strict85, and intl90 presets', () => {
    assert.equal(computeLetterGrade(82, 'standard80'), 'A');
    assert.equal(computeLetterGrade(82, 'strict85'), 'B+');
    assert.equal(computeLetterGrade(82, 'intl90'), 'B');
    assert.equal(computeLetterGrade(48, 'standard80'), 'F');
  });
});

describe('Spaced Repetition (SM-2 Lite)', () => {
  const baseCard: Flashcard = {
    id: 'fc-1',
    topic: 'Trees',
    front: 'AVL height bound?',
    back: 'O(log n)',
    mastered: false,
  };
  const now = new Date('2026-09-01T10:00:00.000Z');

  it('schedules short 10-minute retry on "again" and resets mastery', () => {
    const rated = reviewFlashcard({ ...baseCard, mastered: true, reps: 3 }, 'again', now);
    assert.equal(rated.mastered, false);
    assert.equal(rated.reps, 0);
    assert.equal(rated.intervalDays, 0);
    assert.equal(isCardDueForReview(rated, new Date('2026-09-01T10:05:00.000Z')), false);
    assert.equal(isCardDueForReview(rated, new Date('2026-09-01T10:11:00.000Z')), true);
  });

  it('graduates intervals progressively across "good" and "easy" reviews', () => {
    const firstGood = reviewFlashcard(baseCard, 'good', now);
    assert.equal(firstGood.intervalDays, 1);
    assert.equal(firstGood.mastered, false);

    const secondGood = reviewFlashcard(firstGood, 'good', new Date('2026-09-02T10:00:00.000Z'));
    assert.equal(secondGood.intervalDays, 3);
    assert.equal(secondGood.mastered, true);

    const easyCard = reviewFlashcard(baseCard, 'easy', now);
    assert.equal(easyCard.intervalDays, 4);
    assert.equal(easyCard.mastered, true);
  });

  it('prioritizes due and difficult cards ahead of mastered future cards', () => {
    const cards: Flashcard[] = [
      reviewFlashcard({ ...baseCard, id: 'easy-future' }, 'easy', now),
      reviewFlashcard({ ...baseCard, id: 'hard-due' }, 'again', new Date('2026-09-01T09:00:00.000Z')),
    ];
    const sorted = sortCardsByReviewPriority(cards, now);
    assert.equal(sorted[0].id, 'hard-due');
  });
});

describe('RFC 5545 Calendar Export (.ics)', () => {
  it('converts Thai Buddhist Era semesters and parses bilingual dates', () => {
    assert.equal(inferAcademicYear('ภาคเรียนที่ 1/2569'), 2026);
    assert.equal(inferAcademicYear('Term 1 / 2026'), 2026);

    assert.deepEqual(parseExplicitDueDate('25 ก.ย.', 2026), { year: 2026, month: 9, day: 25 });
    assert.deepEqual(parseExplicitDueDate('Sep 25', 2026), { year: 2026, month: 9, day: 25 });
    assert.equal(parseExplicitDueDate('Aug W1', 2026), null);
    assert.equal(parseExplicitDueDate('ส.ค. สัปดาห์ 1', 2026), null);
  });

  it('generates valid CRLF VCALENDAR with exclusive DTEND and VALARM for exams', () => {
    const timeline: TimelineEntry[] = [
      {
        id: 'w7',
        week: 7,
        topic: 'สอบกลางภาค (Midterm)',
        details: 'บทที่ 1-6',
        deadlineLabel: 'สอบกลางภาค 30%',
        isExam: true,
        dueDate: '25 ก.ย.',
      },
    ];
    const { ics, exportedCount } = buildCourseIcsContent(
      { id: 'c1', code: 'CS301', title: 'Algorithms', semester: 'ภาคเรียนที่ 1/2569' },
      timeline,
      { scope: 'deadlines' }
    );
    assert.equal(exportedCount, 1);
    assert.ok(ics.includes('\r\n'));
    assert.ok(ics.includes('DTSTART;VALUE=DATE:20260925'));
    assert.ok(ics.includes('DTEND;VALUE=DATE:20260926'));
    assert.ok(ics.includes('TRIGGER:-P1D'));
  });
});

describe('Concept Canvas Markdown Exporter', () => {
  it('renders hierarchical headings, summaries, and bullet takeaways cleanly', () => {
    const nodes: ConceptNode[] = [
      {
        id: 'root',
        parentId: '',
        label: 'Core Algorithms',
        summary: 'Foundational paradigms',
        keyPoints: ['Time complexity', 'Space trade-offs'],
        level: 0,
      },
      {
        id: 'child',
        parentId: 'root',
        label: 'Dynamic Programming',
        summary: 'Overlapping subproblems',
        keyPoints: ['Memoization'],
        level: 1,
      },
    ];
    const md = buildConceptMarkdown('CS301', 'Algorithms', nodes, 'en');
    assert.ok(md.includes('# CS301 — Algorithms'));
    assert.ok(md.includes('## Core Algorithms'));
    assert.ok(md.includes('### Dynamic Programming'));
    assert.ok(md.includes('- Memoization'));
  });
});

describe('Server Sliding-Window Rate Limiter', () => {
  it('enforces maxRequests per IP window and resets cleanly after windowMs', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 3 });
    assert.equal(limiter.check('203.0.113.10', 1000).allowed, true);
    assert.equal(limiter.check('203.0.113.10', 2000).allowed, true);
    assert.equal(limiter.check('203.0.113.10', 3000).allowed, true);

    const blocked = limiter.check('203.0.113.10', 4000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSec > 0);

    // Independent IP is unaffected
    assert.equal(limiter.check('203.0.113.99', 4000).allowed, true);

    // Window expires after 60s
    assert.equal(limiter.check('203.0.113.10', 62_000).allowed, true);
  });
});

describe('Bilingual Parity & Firestore Rules Invariants', () => {
  it('maintains 100% key parity between English and Thai dictionaries', () => {
    const enKeys = Object.keys(translations.en).sort();
    const thKeys = Object.keys(translations.th).sort();
    assert.deepEqual(enKeys, thKeys);
  });

  it('preserves all 12 Dirty Dozen security spec cases and strict Firestore rules', () => {
    assert.equal(dirtyDozenCases.length, 12);
    const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    assert.ok(rulesText.includes('allow read, write: if false;'));
    assert.ok(rulesText.includes('data.keys().hasOnly(['));
    assert.ok(rulesText.includes("'flashcards', 'quizzes', 'conceptNodes', 'sources', 'updatedAt'"));
  });
});

describe('Smart Date Picker Formatting & Countdown', () => {
  it('formats ISO picker dates into concise Thai and English short labels', () => {
    assert.equal(formatIsoToShortDateLabel('2026-09-25', 'th'), '25 ก.ย.');
    assert.equal(formatIsoToShortDateLabel('2026-09-25', 'en'), 'Sep 25');
    assert.equal(formatIsoToShortDateLabel('invalid', 'en'), '');
  });

  it('computes accurate countdown urgency for today, tomorrow, upcoming, and overdue dates', () => {
    const refNow = new Date('2026-09-22T09:00:00');
    const soon = computeDateCountdown('25 ก.ย.', 'ภาคเรียนที่ 1/2569', refNow);
    assert.deepEqual(soon, { daysDiff: 3, urgency: 'soon' });
    assert.equal(formatCountdownLabel(soon!, 'th'), 'อีก 3 วัน');

    const tomorrow = computeDateCountdown('Sep 23', 'Term 1 / 2026', refNow);
    assert.deepEqual(tomorrow, { daysDiff: 1, urgency: 'soon' });
    assert.equal(formatCountdownLabel(tomorrow!, 'en'), 'Tomorrow');

    const overdue = computeDateCountdown('20 ก.ย.', 'ภาคเรียนที่ 1/2569', refNow);
    assert.deepEqual(overdue, { daysDiff: -2, urgency: 'overdue' });
    assert.equal(formatCountdownLabel(overdue!, 'th'), 'เลยกำหนด 2 วัน');
  });
});
