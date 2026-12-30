import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  GitBranch,
  Layers,
  Lock,
  Moon,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { Course, Language, ThemeMode, WorkspaceTab } from '../types';
import { t } from '../i18n/translations';
import { getCourseToneStyle } from '../lib/courseTones';
import { computeLetterGrade } from '../lib/gradeMath';

interface LandingPageProps {
  lang: Language;
  theme: ThemeMode;
  authLoading: boolean;
  sampleCourses: Course[];
  onSignIn: () => void;
  onSelectCourse: (course: Course, initialTab?: WorkspaceTab) => void;
  onToggleLanguage: (next: Language) => void;
  onToggleTheme: (next: ThemeMode) => void;
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.9 9.7 6.5 12 6.5c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2l-3.3 2.5c1.5 3.2 4.8 5.4 9 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l2.9 2.4c1.7-1.6 2.8-4 2.8-7.6z"
      />
    </svg>
  );
}

export function LandingPage({
  lang,
  theme,
  authLoading,
  sampleCourses,
  onSignIn,
  onSelectCourse,
  onToggleLanguage,
  onToggleTheme,
}: LandingPageProps) {
  const [previewTab, setPreviewTab] = useState<'grade' | 'cards' | 'timeline'>('grade');
  const [previewFinalScore, setPreviewFinalScore] = useState(82);
  const [previewCardFlipped, setPreviewCardFlipped] = useState(false);

  // Interactive preview grade calculation: Labs 20% (86 locked) + Midterm 35% (78 locked) + Final 45% (interactive)
  const previewTotal = 86 * 0.2 + 78 * 0.35 + previewFinalScore * 0.45;
  const previewLetter = computeLetterGrade(previewTotal, 'standard80');

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const features = [
    {
      icon: Sparkles,
      title: t(lang, 'landingFeat1Title'),
      desc: t(lang, 'landingFeat1Desc'),
    },
    {
      icon: Calendar,
      title: t(lang, 'landingFeat2Title'),
      desc: t(lang, 'landingFeat2Desc'),
    },
    {
      icon: Sliders,
      title: t(lang, 'landingFeat3Title'),
      desc: t(lang, 'landingFeat3Desc'),
    },
    {
      icon: Layers,
      title: t(lang, 'landingFeat4Title'),
      desc: t(lang, 'landingFeat4Desc'),
    },
    {
      icon: CheckCircle2,
      title: t(lang, 'landingFeat5Title'),
      desc: t(lang, 'landingFeat5Desc'),
    },
    {
      icon: GitBranch,
      title: t(lang, 'landingFeat6Title'),
      desc: t(lang, 'landingFeat6Desc'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F8F6] dark:bg-[#111413] text-[#1C2621] dark:text-[#F1F5F3] transition-colors">
      {/* Single Clean Sticky Landing Navbar */}
      <header className="sticky top-0 z-30 bg-[#F5F8F6]/90 dark:bg-[#111413]/90 backdrop-blur-md border-b border-[#E2EAE6] dark:border-[#232A27]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] whitespace-nowrap shrink-0"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg bg-[#15803D] dark:bg-[#193B29] border border-[#166534]/20 dark:border-[#2F6A4A] flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(20,38,28,0.12)]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
                <path
                  d="M4.5 6.5C4.5 5.67 5.17 5 6 5H10.5C11.88 5 13 6.12 13 7.5V18.5C13 17.67 12.33 17 11.5 17H6C5.17 17 4.5 16.33 4.5 15.5V6.5Z"
                  fill="#F5F8F6"
                />
                <path
                  d="M19.5 6.5C19.5 5.67 18.83 5 18 5H13.5C12.12 5 11 6.12 11 7.5V18.5C11 17.67 11.67 17 12.5 17H18C18.83 17 19.5 16.33 19.5 15.5V6.5Z"
                  fill="#A7F3D0"
                />
              </svg>
            </span>
            <span>{t(lang, 'brand')}</span>
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#44564D] dark:text-[#A3B2AA]"
          >
            <button
              type="button"
              onClick={() => scrollTo('features')}
              className="hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
            >
              {t(lang, 'landingNavFeatures')}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('how-it-works')}
              className="hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
            >
              {t(lang, 'landingNavHow')}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('sample-courses')}
              className="hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
            >
              {t(lang, 'landingNavSamples')}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#DCE6E0] dark:border-[#2B332F]"
            >
              <button
                type="button"
                onClick={() => onToggleLanguage('th')}
                className={`px-2 py-1 text-xs font-medium rounded-lg transition-colors ${
                  lang === 'th'
                    ? 'bg-[#E7F7EE] dark:bg-[#23392D] text-[#14532D] dark:text-[#ECFDF5]'
                    : 'text-[#52645B] dark:text-[#A3B2AA]'
                }`}
              >
                ไทย
              </button>
              <button
                type="button"
                onClick={() => onToggleLanguage('en')}
                className={`px-2 py-1 text-xs font-medium rounded-lg transition-colors ${
                  lang === 'en'
                    ? 'bg-[#E7F7EE] dark:bg-[#23392D] text-[#14532D] dark:text-[#ECFDF5]'
                    : 'text-[#52645B] dark:text-[#A3B2AA]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => onToggleTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
              title={theme === 'light' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
              className="p-2 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#DCE6E0] dark:border-[#2B332F] text-[#374B40] dark:text-[#C8D6CE] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium transition-colors shadow-[0_1px_2px_rgba(20,38,28,0.12)] whitespace-nowrap disabled:opacity-60"
            >
              <span>{t(lang, 'signInGoogle')}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Hero Section + Live Interactive Workspace Preview */}
        <section className="pt-10 pb-14 lg:pt-16 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="inline-flex items-center gap-2 text-xs font-medium text-[#15803D] dark:text-[#86EFAC] tracking-wide">
              <span className="w-2 h-2 rounded-full bg-[#15803D] dark:bg-[#86EFAC]" aria-hidden="true" />
              <span>{t(lang, 'landingEyebrow')}</span>
            </p>

            <h1
              className="text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-[-0.025em] text-[#14261C] dark:text-[#F1F5F3] leading-[1.14]"
              style={{ textWrap: 'balance' }}
            >
              {t(lang, 'landingHeroTitle')}
            </h1>

            <p className="text-sm sm:text-base text-[#44564D] dark:text-[#A8B7AF] leading-relaxed max-w-xl">
              {t(lang, 'landingHeroSubtitle')}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-white dark:bg-[#1A1E1C] border border-[#CFE0D7] dark:border-[#2F4037] hover:border-[#15803D] dark:hover:border-[#86EFAC] text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] shadow-[0_2px_8px_rgba(20,38,28,0.06)] transition-all disabled:opacity-60"
              >
                <GoogleGlyph />
                <span>{t(lang, 'landingPrimaryCta')}</span>
                <ArrowRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
              </button>

              {sampleCourses[0] && (
                <button
                  type="button"
                  onClick={() => onSelectCourse(sampleCourses[0], 'overview')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium text-[#374B40] dark:text-[#C5D3CB] hover:bg-[#E7F2EC] dark:hover:bg-[#1B231F] transition-colors"
                >
                  <span>{t(lang, 'landingSecondaryCta')}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                </button>
              )}
            </div>

            <p className="text-xs text-[#52645B] dark:text-[#8E9E96] flex flex-wrap items-center gap-x-2 gap-y-1">
              <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
              <span>{t(lang, 'landingTrustNote')}</span>
            </p>
          </div>

          {/* Right: Tactile Interactive Workspace Preview Window */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl p-4 sm:p-5 bg-[#EAF3EE]/70 dark:bg-[#161D1A] border border-[#D4E4DC] dark:border-[#26322C] ls-dot-canvas shadow-[0_14px_40px_-18px_rgba(20,38,28,0.16)] dark:shadow-[0_16px_44px_-18px_rgba(0,0,0,0.65)]">
              <div className="bg-white dark:bg-[#1A1E1C] border border-[#DCE7E1] dark:border-[#2A322E] rounded-2xl overflow-hidden">
                {/* Preview Window Chrome */}
                <div className="px-4 py-3 border-b border-[#EDF3EF] dark:border-[#252C28] flex flex-wrap items-center justify-between gap-2 bg-[#FAFDFB] dark:bg-[#171B19]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]">
                      CS301
                    </span>
                    <span className="text-xs text-[#52645B] dark:text-[#9BA8A1] truncate">
                      {lang === 'th' ? 'โครงสร้างข้อมูลและอัลกอริทึม' : 'Algorithms & Data Structures'}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#15803D] dark:text-[#86EFAC]">
                    {t(lang, 'landingPreviewBadge')}
                  </span>
                </div>

                {/* Preview Switcher Tabs */}
                <div className="px-4 pt-3.5">
                  <div className="grid grid-cols-3 p-0.5 rounded-xl bg-[#EEF4F0] dark:bg-[#141816] border border-[#DCE6E0] dark:border-[#262E2A]">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('grade')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        previewTab === 'grade'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabGrade')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('cards')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        previewTab === 'cards'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabCards')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('timeline')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        previewTab === 'timeline'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-xs'
                          : 'text-[#52645B] dark:text-[#A3B2AA]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabTimeline')}
                    </button>
                  </div>
                </div>

                {/* Preview Stage Body */}
                <div className="p-5 min-h-[268px] flex flex-col justify-between">
                  {previewTab === 'grade' ? (
                    <div className="space-y-4">
                      <div className="flex items-end justify-between gap-3 pb-3.5 border-b border-[#EDF3EF] dark:border-[#252C28]">
                        <div>
                          <p className="text-xs text-[#52645B] dark:text-[#9BA8A1]">
                            {t(lang, 'projectedGrade')}
                          </p>
                          <p className="mt-0.5 font-mono-num text-3xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {previewLetter}{' '}
                            <span className="text-sm font-normal text-[#52645B] dark:text-[#9BA8A1]">
                              ({previewTotal.toFixed(1)}%)
                            </span>
                          </p>
                        </div>
                        <span className="text-xs font-mono-num text-[#44564D] dark:text-[#A3B2AA]">
                          A ≥ 80%
                        </span>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between text-[#52645B] dark:text-[#A3B2AA]">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-[#15803D] dark:text-[#86EFAC]" />
                            <span>{lang === 'th' ? 'แล็บและงานเก็บ (20%)' : 'Labs & Sets (20%)'}</span>
                          </span>
                          <span className="font-mono-num font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                            86%
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#52645B] dark:text-[#A3B2AA]">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-[#15803D] dark:text-[#86EFAC]" />
                            <span>{lang === 'th' ? 'สอบกลางภาค (35%)' : 'Midterm Exam (35%)'}</span>
                          </span>
                          <span className="font-mono-num font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                            78%
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="landing-preview-slider"
                            className="font-medium text-[#14261C] dark:text-[#F1F5F3]"
                          >
                            {t(lang, 'landingPreviewSliderLabel')} (45%)
                          </label>
                          <span className="font-mono-num font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {previewFinalScore}%
                          </span>
                        </div>
                        <div className="relative flex items-center h-5">
                          <div className="w-full h-1.5 rounded-full bg-[#DCE9E2] dark:bg-[#2A332F] overflow-hidden pointer-events-none">
                            <div
                              className="h-full rounded-full bg-[#15803D] dark:bg-[#86EFAC]"
                              style={{ width: `${previewFinalScore}%` }}
                            />
                          </div>
                          <input
                            id="landing-preview-slider"
                            type="range"
                            min={40}
                            max={100}
                            value={previewFinalScore}
                            onChange={(e) => setPreviewFinalScore(Number(e.target.value))}
                            className="ls-slider absolute inset-0 w-full bg-transparent"
                          />
                        </div>
                      </div>
                    </div>
                  ) : previewTab === 'cards' ? (
                    <div className="space-y-3.5">
                      <button
                        type="button"
                        onClick={() => setPreviewCardFlipped((f) => !f)}
                        className={`w-full text-left rounded-xl border p-4 min-h-[156px] flex flex-col justify-between transition-colors ${
                          previewCardFlipped
                            ? 'bg-[#F4FBF7] dark:bg-[#17241D] border-[#A7F3D0] dark:border-[#2D4D3B]'
                            : 'bg-[#FAFDFB] dark:bg-[#151918] border-[#DCE7E1] dark:border-[#2B312E]'
                        }`}
                      >
                        <span className="text-[11px] font-medium text-[#15803D] dark:text-[#86EFAC]">
                          {previewCardFlipped ? t(lang, 'answerSide') : t(lang, 'questionSide')} · Graph Algorithms
                        </span>
                        <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] leading-relaxed my-2">
                          {previewCardFlipped
                            ? t(lang, 'landingPreviewCardAnswer')
                            : t(lang, 'landingPreviewCardPrompt')}
                        </p>
                        <span className="text-[11px] text-[#52645B] dark:text-[#8E9E96]">
                          {t(lang, 'clickToFlip')}
                        </span>
                      </button>

                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        <div className="py-1.5 rounded-lg bg-[#FEF7F7] dark:bg-[#241616] border border-[#F5D0D0] dark:border-[#4B2525]">
                          <span className="block text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                            {t(lang, 'sm2Again')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#7F4A4A] dark:text-[#C89A9A]">
                            10m
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#FFFDF7] dark:bg-[#231E15] border border-[#F2DEC0] dark:border-[#483A22]">
                          <span className="block text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
                            {t(lang, 'sm2Hard')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#7C5E3A] dark:text-[#C9B38C]">
                            1d
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#F4FBF7] dark:bg-[#17271F] border border-[#BFE8D1] dark:border-[#284B39]">
                          <span className="block text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {t(lang, 'sm2Good')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#4B6B5A] dark:text-[#96BFA7]">
                            3d
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#15803D] text-white">
                          <span className="block text-[11px] font-semibold">
                            {t(lang, 'sm2Easy')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-white/80">
                            4d
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF3EF] dark:divide-[#252C28] text-sm">
                      <li className="py-2.5 first:pt-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'ส่ง Lab 2: Priority Scheduler' : 'Lab 2: Priority Scheduler'}
                          </p>
                          <p className="text-xs text-[#52645B] dark:text-[#9BA8A1] tabular-nums">
                            {t(lang, 'weekLabel')} 05 · {lang === 'th' ? '11 ก.ย.' : 'Sep 11'}
                          </p>
                        </div>
                        <span className="text-xs font-mono-num text-[#15803D] dark:text-[#86EFAC] shrink-0">
                          5%
                        </span>
                      </li>
                      <li className="py-2.5 px-2.5 -mx-2.5 rounded-xl bg-[#FFFBEB]/80 dark:bg-[#231E15]/75 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'สอบกลางภาค (Midterm 30%)' : 'Midterm Examination (30%)'}
                          </p>
                          <p className="text-xs text-[#B45309] dark:text-[#FCD34D] tabular-nums">
                            {t(lang, 'weekLabel')} 07 · {lang === 'th' ? '25 ก.ย.' : 'Sep 25'}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D] shrink-0">
                          {t(lang, 'examLabel')}
                        </span>
                      </li>
                      <li className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'สอบปลายภาค (Final 35%)' : 'Final Examination (35%)'}
                          </p>
                          <p className="text-xs text-[#52645B] dark:text-[#9BA8A1] tabular-nums">
                            {t(lang, 'weekLabel')} 14 · {lang === 'th' ? '20 พ.ย.' : 'Nov 20'}
                          </p>
                        </div>
                        <span className="text-xs font-mono-num text-[#52645B] dark:text-[#9BA8A1] shrink-0">
                          .ics
                        </span>
                      </li>
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid (#features) */}
        <section id="features" className="py-14 border-t border-[#DFE8E3] dark:border-[#232A27] scroll-mt-16">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC] tracking-wide mb-2">
              {t(lang, 'landingFeaturesEyebrow')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] leading-snug">
              {t(lang, 'landingFeaturesTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2A322E] rounded-2xl p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#172820] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Step Workflow (#how-it-works) */}
        <section id="how-it-works" className="py-14 border-t border-[#DFE8E3] dark:border-[#232A27] scroll-mt-16">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] mb-9 max-w-xl">
            {t(lang, 'landingHowTitle')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { num: '01', title: t(lang, 'landingHow1Title'), desc: t(lang, 'landingHow1Desc') },
              { num: '02', title: t(lang, 'landingHow2Title'), desc: t(lang, 'landingHow2Desc') },
              { num: '03', title: t(lang, 'landingHow3Title'), desc: t(lang, 'landingHow3Desc') },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white/80 dark:bg-[#171B19] border border-[#E2ECE6] dark:border-[#252C28] rounded-2xl p-6"
              >
                <span className="font-mono-num text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]">
                  {step.num}
                </span>
                <h3 className="mt-2.5 text-base font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-[#44564D] dark:text-[#A3B2AA] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Sample Courses Playground (#sample-courses) */}
        {sampleCourses.length > 0 && (
          <section id="sample-courses" className="py-14 border-t border-[#DFE8E3] dark:border-[#232A27] scroll-mt-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingSamplesTitle')}
                </h2>
                <p className="mt-1 text-sm text-[#44564D] dark:text-[#A3B2AA]">
                  {t(lang, 'landingSamplesSubtitle')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {sampleCourses.map((course) => {
                const tone = getCourseToneStyle(course.themeTone);
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => onSelectCourse(course, 'overview')}
                    className="group ls-card-interactive text-left bg-white dark:bg-[#1A1E1C] border border-[#DCE7E1] dark:border-[#2A322E] hover:border-[#15803D] dark:hover:border-[#86EFAC] rounded-2xl p-5 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={`font-mono-num font-semibold ${tone.accentText}`}>
                          {course.code}
                        </span>
                        <span className="text-[#52645B] dark:text-[#9BA8A1] tabular-nums">
                          · {course.credits} {t(lang, 'credits')}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] group-hover:text-[#15803D] dark:group-hover:text-[#86EFAC] transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-xs text-[#52645B] dark:text-[#A3B2AA] tabular-nums flex flex-wrap items-center gap-x-2">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5" />
                          {course.timeline.length} {t(lang, 'weeks')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {course.flashcards.length} {t(lang, 'cards')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {course.quizzes.length} {t(lang, 'quizzes')}
                        </span>
                      </p>
                    </div>
                    <ArrowUpRight className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC] shrink-0 mt-0.5" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom Conversion Banner */}
        <section className="py-12">
          <div className="rounded-3xl bg-[#14261C] dark:bg-[#172820] border border-[#1E3B2B] dark:border-[#264234] px-6 sm:px-10 py-10 sm:py-12 text-center space-y-4">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F5F8F6]">
              {t(lang, 'landingBottomTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#B7CEC1] max-w-xl mx-auto leading-relaxed">
              {t(lang, 'landingBottomSubtitle')}
            </p>
            <div className="pt-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-white hover:bg-[#ECFDF5] text-[#14261C] text-sm font-semibold transition-colors shadow-sm disabled:opacity-60"
              >
                <GoogleGlyph />
                <span>{t(lang, 'landingPrimaryCta')}</span>
                <ArrowRight className="w-4 h-4 text-[#15803D]" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2EAE6] dark:border-[#232A27] py-8 mt-4">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#52645B] dark:text-[#8E9E96]">
          <span>{t(lang, 'landingFooterNote')}</span>
          <span className="font-mono-num">TH / EN · PWA Ready</span>
        </div>
      </footer>
    </div>
  );
}
