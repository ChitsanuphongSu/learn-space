import type { Language, ThemeTone } from '../types';

export interface CourseToneStyle {
  tone: ThemeTone;
  labelEn: string;
  labelTh: string;
  bannerBg: string;
  swatch: string;
  stroke: string;
  fill: string;
  accentText: string;
}

export const COURSE_TONES: Record<ThemeTone, CourseToneStyle> = {
  sage: {
    tone: 'sage',
    labelEn: 'Sage Green',
    labelTh: 'เขียวเซจ',
    bannerBg: 'bg-[#E9F6EE] dark:bg-[#16271F]',
    swatch: 'bg-[#86EFAC]',
    stroke: '#15803D',
    fill: '#A7F3D0',
    accentText: 'text-[#15803D] dark:text-[#86EFAC]',
  },
  mint: {
    tone: 'mint',
    labelEn: 'Mist Teal',
    labelTh: 'ฟ้ามินต์',
    bannerBg: 'bg-[#E7F5F6] dark:bg-[#142527]',
    swatch: 'bg-[#5EEAD4]',
    stroke: '#0F766E',
    fill: '#99F6E4',
    accentText: 'text-[#0F766E] dark:text-[#5EEAD4]',
  },
  forest: {
    tone: 'forest',
    labelEn: 'Warm Sand',
    labelTh: 'ครีมอุ่น',
    bannerBg: 'bg-[#FAF3E4] dark:bg-[#262016]',
    swatch: 'bg-[#FCD34D]',
    stroke: '#B45309',
    fill: '#FDE68A',
    accentText: 'text-[#B45309] dark:text-[#FCD34D]',
  },
  moss: {
    tone: 'moss',
    labelEn: 'Soft Lavender',
    labelTh: 'ม่วงพาสเทล',
    bannerBg: 'bg-[#F1EFFB] dark:bg-[#1E1A2C]',
    swatch: 'bg-[#C4B5FD]',
    stroke: '#6D28D9',
    fill: '#DDD6FE',
    accentText: 'text-[#6D28D9] dark:text-[#C4B5FD]',
  },
};

export const COURSE_TONE_LIST: CourseToneStyle[] = [
  COURSE_TONES.sage,
  COURSE_TONES.mint,
  COURSE_TONES.forest,
  COURSE_TONES.moss,
];

export function getCourseToneStyle(tone: ThemeTone): CourseToneStyle {
  return COURSE_TONES[tone] || COURSE_TONES.sage;
}

export function getCourseToneLabel(tone: ThemeTone, lang: Language): string {
  const style = getCourseToneStyle(tone);
  return lang === 'th' ? style.labelTh : style.labelEn;
}
