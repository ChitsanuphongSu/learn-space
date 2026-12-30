import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  FileText,
  Lock,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import type { Course, Language, ThemeMode, WorkspaceTab } from '../types';
import { t } from '../i18n/translations';
import { getCourseToneStyle } from '../lib/courseTones';
import { computeLetterGrade } from '../lib/gradeMath';
import { CourseCardMotif } from './CourseCardMotif';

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

function GoogleGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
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
  const [previewFinalScore, setPreviewFinalScore] = useState(84);
  const [previewCardFlipped, setPreviewCardFlipped] = useState(false);

  // Interactive preview grade calculation: Labs 20% (86 locked) + Midterm 35% (78 locked) + Final 45% (interactive)
  const previewTotal = 86 * 0.2 + 78 * 0.35 + previewFinalScore * 0.45;
  const previewLetter = computeLetterGrade(previewTotal, 'standard80');
  const primarySample = sampleCourses[0];

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F8F6] dark:bg-[#111413] text-[#1C2621] dark:text-[#F1F5F3] transition-colors">
      {/* Floating Architectural Paper Header (ui-ux-pro-max floating spacing + quiet secondary Sign-In) */}
      <div className="sticky top-3 z-30 px-3 sm:px-6 lg:px-8 pt-3">
        <header className="max-w-[1280px] mx-auto px-3.5 sm:px-5 h-14 rounded-2xl bg-[#FAFDFB]/92 dark:bg-[#171B19]/92 backdrop-blur-md border border-[#D5E2DB] dark:border-[#27302C] shadow-[0_8px_24px_-16px_rgba(20,38,28,0.16)] dark:shadow-[0_10px_28px_-16px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-lg"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg bg-[#15803D] dark:bg-[#193B29] border border-[#166534]/20 dark:border-[#2F6A4A] flex items-center justify-center shrink-0"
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
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3E5047] dark:text-[#A8B7AF]"
          >
            <button
              type="button"
              onClick={() => scrollTo('features')}
              className="hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-md px-1 py-0.5"
            >
              {t(lang, 'landingNavFeatures')}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('how-it-works')}
              className="hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-md px-1 py-0.5"
            >
              {t(lang, 'landingNavHow')}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('sample-courses')}
              className="hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-md px-1 py-0.5"
            >
              {t(lang, 'landingNavSamples')}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center p-0.5 rounded-xl bg-[#EEF4F0] dark:bg-[#111513] border border-[#D5E2DB] dark:border-[#2B332F]"
            >
              <button
                type="button"
                onClick={() => onToggleLanguage('th')}
                className={`px-2 py-1 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                  lang === 'th'
                    ? 'bg-white dark:bg-[#23392D] text-[#14532D] dark:text-[#ECFDF5] shadow-2xs'
                    : 'text-[#4B5E54] dark:text-[#A3B2AA]'
                }`}
              >
                ไทย
              </button>
              <button
                type="button"
                onClick={() => onToggleLanguage('en')}
                className={`px-2 py-1 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                  lang === 'en'
                    ? 'bg-white dark:bg-[#23392D] text-[#14532D] dark:text-[#ECFDF5] shadow-2xs'
                    : 'text-[#4B5E54] dark:text-[#A3B2AA]'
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
              className="p-2 rounded-xl bg-white dark:bg-[#1D2220] border border-[#D5E2DB] dark:border-[#2D3631] text-[#374B40] dark:text-[#C8D6CE] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1D2220] border border-[#C5D8CE] dark:border-[#32423A] hover:border-[#15803D] dark:hover:border-[#86EFAC] text-[#14261C] dark:text-[#F1F5F3] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
            >
              <GoogleGlyph className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'signInGoogle')}</span>
              <span className="sm:hidden">{lang === 'th' ? 'เข้าสู่ระบบ' : 'Sign in'}</span>
            </button>
          </div>
        </header>
      </div>

      <main id="top" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Swiss Editorial Hero + Live Desk Specimen */}
        <section className="pt-9 pb-14 lg:pt-14 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            {/* Editorial Academic Index Line (replaces generic AI pulsing dot badge) */}
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono-num font-semibold tracking-[0.12em] uppercase text-[#15803D] dark:text-[#86EFAC]">
                00 / LEARNSPACE
              </span>
              <span aria-hidden="true" className="w-8 h-px bg-[#B9CFC3] dark:bg-[#2F4037]" />
              <span className="font-medium text-[#3E5047] dark:text-[#A8B7AF] truncate">
                {t(lang, 'landingEyebrow')}
              </span>
            </div>

            <h1
              className="text-3xl sm:text-4xl lg:text-[46px] font-semibold tracking-[-0.03em] text-[#112218] dark:text-[#F3F7F5] leading-[1.13]"
              style={{ textWrap: 'balance' }}
            >
              {t(lang, 'landingHeroTitle')}
            </h1>

            <p className="text-sm sm:text-base text-[#3D4F46] dark:text-[#AEBEB6] leading-[1.7] max-w-xl">
              {t(lang, 'landingHeroSubtitle')}
            </p>

            {/* Primary High-Contrast Emerald CTA + Quiet Secondary Live Sandbox CTA */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-3 pl-2.5 pr-5 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold shadow-[0_6px_18px_-6px_rgba(21,128,61,0.45)] transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#15803D]"
              >
                <span className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <GoogleGlyph className="w-4 h-4" />
                </span>
                <span>{t(lang, 'landingPrimaryCta')}</span>
                <ArrowRight className="w-4 h-4 text-[#BBF7D0]" />
              </button>

              {primarySample && (
                <button
                  type="button"
                  onClick={() => onSelectCourse(primarySample, 'overview')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white dark:bg-[#191E1C] border border-[#CFE0D7] dark:border-[#2C3731] hover:border-[#15803D] dark:hover:border-[#86EFAC] text-sm font-medium text-[#14261C] dark:text-[#E7EFEA] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                >
                  <span>{t(lang, 'landingSecondaryCta')}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC]" />
                </button>
              )}
            </div>

            {/* Architectural 3-Column Ruled Spec Ledger */}
            <dl className="pt-5 border-t border-[#D3E0D9] dark:border-[#242D29] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-[#D3E0D9] dark:sm:divide-[#242D29]">
              <div className="sm:pr-4">
                <dt className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4D6157] dark:text-[#8EA198]">
                  {t(lang, 'landingSpec1Label')}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#14261C] dark:text-[#E5ECE8]">
                  {t(lang, 'landingSpec1Value')}
                </dd>
              </div>
              <div className="sm:px-4">
                <dt className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4D6157] dark:text-[#8EA198]">
                  {t(lang, 'landingSpec2Label')}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#14261C] dark:text-[#E5ECE8]">
                  {t(lang, 'landingSpec2Value')}
                </dd>
              </div>
              <div className="sm:pl-4">
                <dt className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4D6157] dark:text-[#8EA198]">
                  {t(lang, 'landingSpec3Label')}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#14261C] dark:text-[#E5ECE8]">
                  {t(lang, 'landingSpec3Value')}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Interactive Academic Desk Sheet Specimen */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl p-3.5 sm:p-5 bg-[#E6F0EA] dark:bg-[#151B18] border border-[#CBE0D4] dark:border-[#25312B] ls-dot-canvas">
              <div className="bg-white dark:bg-[#1A1E1C] border border-[#D3E2DA] dark:border-[#2B342F] rounded-2xl overflow-hidden shadow-[0_14px_34px_-18px_rgba(20,38,28,0.2)] dark:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.72)]">
                {/* Specimen Top Metadata Strip */}
                <div className="px-4 sm:px-5 py-3 border-b border-[#E5EEE9] dark:border-[#252C28] flex flex-wrap items-center justify-between gap-2 bg-[#F9FCFA] dark:bg-[#161A18]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#E7F7EE] dark:bg-[#1E3529] font-mono-num text-xs font-semibold text-[#14532D] dark:text-[#86EFAC]">
                      CS301
                    </span>
                    <span className="text-xs font-medium text-[#2F4138] dark:text-[#C5D3CB] truncate">
                      {lang === 'th' ? 'โครงสร้างข้อมูลและอัลกอริทึม' : 'Algorithms & Data Structures'}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] font-medium text-[#15803D] dark:text-[#86EFAC]">
                    [ {t(lang, 'landingPreviewBadge')} ]
                  </span>
                </div>

                {/* Tactile Segmented Mode Switcher */}
                <div className="px-4 sm:px-5 pt-3.5">
                  <div className="grid grid-cols-3 p-1 rounded-xl bg-[#EDF4F0] dark:bg-[#131715] border border-[#D8E5DE] dark:border-[#252D29]">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('grade')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                        previewTab === 'grade'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-2xs'
                          : 'text-[#4B5E54] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabGrade')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('cards')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                        previewTab === 'cards'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-2xs'
                          : 'text-[#4B5E54] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabCards')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('timeline')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                        previewTab === 'timeline'
                          ? 'bg-white dark:bg-[#23392D] text-[#14261C] dark:text-[#ECFDF5] shadow-2xs'
                          : 'text-[#4B5E54] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      {t(lang, 'landingPreviewTabTimeline')}
                    </button>
                  </div>
                </div>

                {/* Specimen Interactive Body */}
                <div className="p-4 sm:p-5 min-h-[264px] flex flex-col justify-between">
                  {previewTab === 'grade' ? (
                    <div className="space-y-4">
                      <div className="flex items-end justify-between gap-3 pb-3.5 border-b border-[#E8F0EC] dark:border-[#252C28]">
                        <div>
                          <p className="text-xs font-medium text-[#4B5E54] dark:text-[#9BA8A1]">
                            {t(lang, 'projectedGrade')}
                          </p>
                          <div className="mt-0.5 flex items-baseline gap-2">
                            <span className="font-mono-num text-3xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                              {previewLetter}
                            </span>
                            <span className="font-mono-num text-sm font-medium text-[#3E5047] dark:text-[#B0C0B8]">
                              {previewTotal.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#EEF5F1] dark:bg-[#222926] font-mono-num text-[11px] font-medium text-[#374B40] dark:text-[#C5D3CB]">
                            A ≥ 80.0%
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between text-[#3E5047] dark:text-[#A8B7AF]">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
                            <span>{lang === 'th' ? 'แล็บและงานเก็บ (20%)' : 'Labs & Problem Sets (20%)'}</span>
                          </span>
                          <span className="font-mono-num font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                            86%
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#3E5047] dark:text-[#A8B7AF]">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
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
                            className="font-semibold text-[#14261C] dark:text-[#F1F5F3]"
                          >
                            {t(lang, 'landingPreviewSliderLabel')} (45%)
                          </label>
                          <span className="font-mono-num font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {previewFinalScore}%
                          </span>
                        </div>
                        <div className="relative flex items-center h-5">
                          <div className="w-full h-2 rounded-full bg-[#DCE9E2] dark:bg-[#2A332F] overflow-hidden pointer-events-none">
                            <div
                              className="h-full rounded-full bg-[#15803D] dark:bg-[#86EFAC]"
                              style={{ width: `${((previewFinalScore - 40) / 60) * 100}%` }}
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
                        className={`w-full text-left rounded-xl border p-4 min-h-[152px] flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                          previewCardFlipped
                            ? 'bg-[#F2FBF6] dark:bg-[#16241D] border-[#86EFAC] dark:border-[#2F5741]'
                            : 'bg-[#F9FCFA] dark:bg-[#151918] border-[#D5E3DC] dark:border-[#2B322E] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {previewCardFlipped ? t(lang, 'answerSide') : t(lang, 'questionSide')} · WK 06
                          </span>
                          <RotateCcw className="w-3.5 h-3.5 text-[#4B5E54] dark:text-[#9BA8A1]" />
                        </div>
                        <p className="text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] leading-relaxed my-2">
                          {previewCardFlipped
                            ? t(lang, 'landingPreviewCardAnswer')
                            : t(lang, 'landingPreviewCardPrompt')}
                        </p>
                        <span className="text-[11px] font-medium text-[#4B5E54] dark:text-[#96A89F]">
                          {t(lang, 'clickToFlip')}
                        </span>
                      </button>

                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        <div className="py-1.5 rounded-lg bg-[#FEF6F6] dark:bg-[#241616] border border-[#F3CACA] dark:border-[#4B2525]">
                          <span className="block text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                            {t(lang, 'sm2Again')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#7A3E3E] dark:text-[#CFA3A3]">
                            10m
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#FFFBF2] dark:bg-[#231E15] border border-[#EED7B3] dark:border-[#483A22]">
                          <span className="block text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
                            {t(lang, 'sm2Hard')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#785832] dark:text-[#C9B38C]">
                            1d
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#F2FBF6] dark:bg-[#17271F] border border-[#BCE6CE] dark:border-[#284B39]">
                          <span className="block text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC]">
                            {t(lang, 'sm2Good')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-[#3F624F] dark:text-[#96BFA7]">
                            3d
                          </span>
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#15803D] text-white">
                          <span className="block text-[11px] font-semibold">
                            {t(lang, 'sm2Easy')}
                          </span>
                          <span className="block text-[10px] font-mono-num text-white/85">
                            4d
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E8F0EC] dark:divide-[#252C28] text-sm">
                      <li className="py-2.5 first:pt-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'ส่ง Lab 2: Priority Scheduler' : 'Lab 2: Priority Scheduler'}
                          </p>
                          <p className="text-xs text-[#4B5E54] dark:text-[#9BA8A1] tabular-nums">
                            {t(lang, 'weekLabel')} 05 · {lang === 'th' ? '11 ก.ย.' : 'Sep 11'}
                          </p>
                        </div>
                        <span className="font-mono-num text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] shrink-0">
                          5%
                        </span>
                      </li>
                      <li className="py-2.5 px-3 -mx-3 rounded-xl bg-[#FFFBEB] dark:bg-[#231E15]/85 border border-[#F5E0B7] dark:border-[#46381F] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'สอบกลางภาค (Midterm 30%)' : 'Midterm Examination (30%)'}
                          </p>
                          <p className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D] tabular-nums">
                            {t(lang, 'weekLabel')} 07 · {lang === 'th' ? '25 ก.ย.' : 'Sep 25'}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#362B16] text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D] shrink-0">
                          {t(lang, 'examLabel')}
                        </span>
                      </li>
                      <li className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                            {lang === 'th' ? 'สอบปลายภาค (Final 35%)' : 'Final Examination (35%)'}
                          </p>
                          <p className="text-xs text-[#4B5E54] dark:text-[#9BA8A1] tabular-nums">
                            {t(lang, 'weekLabel')} 14 · {lang === 'th' ? '20 พ.ย.' : 'Nov 20'}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#EEF5F1] dark:bg-[#222926] font-mono-num text-[11px] font-medium text-[#374B40] dark:text-[#C5D3CB] shrink-0">
                          .ics
                        </span>
                      </li>
                    </ul>
                  )}
                </div>

                {/* Specimen Bottom Bar -> Launch Real Course Dashboard */}
                {primarySample && (
                  <div className="px-4 sm:px-5 py-2.5 border-t border-[#E5EEE9] dark:border-[#252C28] bg-[#F9FCFA] dark:bg-[#161A18] flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                      14 {t(lang, 'weeks')} · {primarySample.flashcards.length} {t(lang, 'cards')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCourse(primarySample, 'overview')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded"
                    >
                      <span>{t(lang, 'landingOpenFullSample')}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric 12-Column Bento Showcase (#features — Show, Don't Tell; zero uniform icon boxes) */}
        <section id="features" className="py-16 border-t border-[#D3E0D9] dark:border-[#232B27] scroll-mt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end mb-10">
            <div className="lg:col-span-4">
              <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
                01 / {t(lang, 'landingFeaturesEyebrow')}
              </p>
            </div>
            <div className="lg:col-span-8">
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#112218] dark:text-[#F1F5F3] leading-snug"
                style={{ textWrap: 'balance' }}
              >
                {t(lang, 'landingFeaturesTitle')}
              </h2>
            </div>
          </div>

          {/* Alternating Asymmetric Rhythm: [7 + 5] -> [5 + 7] -> [6 + 6] */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tile 1 (col-span-7): AI Syllabus & Slide Ingestion Pipeline Specimen */}
            <article className="lg:col-span-7 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                  01.A · TQF &amp; MULTIMODAL PARSER
                </span>
                <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingFeat1Title')}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed max-w-xl">
                  {t(lang, 'landingFeat1Desc')}
                </p>
              </div>

              {/* Embedded Pipeline Artifact */}
              <div className="rounded-xl p-4 bg-[#F3F8F5] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] ls-dot-canvas grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
                <div className="sm:col-span-5 space-y-2">
                  <div className="px-3 py-2 rounded-lg bg-white dark:bg-[#1B201E] border border-[#D3E2DA] dark:border-[#2C3530] flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#14261C] dark:text-[#E7EFEA] truncate">
                      <FileText className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                      <span className="truncate font-mono-num">TQF3_CS301.pdf</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[#4B5E54] dark:text-[#96A89F]">PDF</span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-white dark:bg-[#1B201E] border border-[#D3E2DA] dark:border-[#2C3530] flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#14261C] dark:text-[#E7EFEA] truncate">
                      <FileText className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                      <span className="truncate font-mono-num">Lecture04_Board.jpg</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[#4B5E54] dark:text-[#96A89F]">IMG</span>
                  </div>
                </div>

                <div className="sm:col-span-1 flex items-center justify-center">
                  <ArrowRight className="w-4 h-4 text-[#15803D] dark:text-[#86EFAC] rotate-90 sm:rotate-0" />
                </div>

                <div className="sm:col-span-5 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
                  <div className="px-2.5 py-2 rounded-lg bg-[#E7F7EE] dark:bg-[#1B3125] text-[#14532D] dark:text-[#A7F3D0] font-semibold">
                    14 {t(lang, 'weeks')}
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#1B201E] border border-[#D3E2DA] dark:border-[#2C3530] text-[#14261C] dark:text-[#E7EFEA] font-medium">
                    Rubric 100%
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#1B201E] border border-[#D3E2DA] dark:border-[#2C3530] text-[#14261C] dark:text-[#E7EFEA] font-medium">
                    SM-2 Deck
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#1B201E] border border-[#D3E2DA] dark:border-[#2C3530] text-[#14261C] dark:text-[#E7EFEA] font-medium">
                    Concept Map
                  </div>
                </div>
              </div>
            </article>

            {/* Tile 2 (col-span-5): What-If Grade Simulator & Semester GPA Specimen */}
            <article className="lg:col-span-5 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                  01.B · GRADE &amp; GPAX ENGINE
                </span>
                <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingFeat3Title')}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                  {t(lang, 'landingFeat3Desc')}
                </p>
              </div>

              {/* Embedded Grade & GPA Meter */}
              <div className="rounded-xl p-4 bg-[#F7FAF8] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-[#4B5E54] dark:text-[#96A89F]">
                      {t(lang, 'projectedGpaLabel')}
                    </span>
                    <span className="font-mono-num text-2xl font-semibold text-[#15803D] dark:text-[#86EFAC]">
                      3.75
                    </span>
                  </div>
                  <div className="flex items-center gap-1 font-mono-num text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-[#15803D] text-white font-semibold">A≥80</span>
                    <span className="px-2 py-0.5 rounded bg-white dark:bg-[#1E2421] border border-[#D3E2DA] dark:border-[#2E3732] text-[#4B5E54] dark:text-[#A3B2AA]">
                      A≥85
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white dark:bg-[#1E2421] border border-[#D3E2DA] dark:border-[#2E3732] text-[#4B5E54] dark:text-[#A3B2AA]">
                      A≥90
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2.5 w-full rounded-full bg-[#E3EDE7] dark:bg-[#222A26] overflow-hidden flex">
                    <div className="h-full bg-[#15803D] dark:bg-[#4ADE80]" style={{ width: '55%' }} />
                    <div className="h-full bg-[#86EFAC] dark:bg-[#1F4D35]" style={{ width: '31%' }} />
                  </div>
                  <div className="flex items-center justify-between font-mono-num text-[11px] text-[#3E5047] dark:text-[#A3B2AA]">
                    <span>{lang === 'th' ? 'คะแนนที่ล็อกแล้ว 55%' : 'Locked 55%'}</span>
                    <span className="text-[#15803D] dark:text-[#86EFAC] font-semibold">
                      {lang === 'th' ? 'เป้า Final ≥ 79%' : 'Need ≥ 79% Final'}
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* Tile 3 (col-span-5): SM-2 Spaced Repetition & Mobile Focus Specimen */}
            <article className="lg:col-span-5 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                  01.C · SM-2 ACTIVE RECALL
                </span>
                <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingFeat4Title')}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                  {t(lang, 'landingFeat4Desc')}
                </p>
              </div>

              {/* Embedded SM-2 Interval Progression Curve */}
              <div className="rounded-xl p-4 bg-[#F7FAF8] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] flex items-end justify-between gap-2.5 h-28">
                {[
                  { label: t(lang, 'sm2Again'), ivl: '10m', h: 'h-7', bar: 'bg-[#FCA5A5] dark:bg-[#7F1D1D]' },
                  { label: t(lang, 'sm2Hard'), ivl: '1d', h: 'h-11', bar: 'bg-[#FCD34D] dark:bg-[#78350F]' },
                  { label: t(lang, 'sm2Good'), ivl: '3d', h: 'h-14', bar: 'bg-[#6EE7B7] dark:bg-[#1E563B]' },
                  { label: t(lang, 'sm2Easy'), ivl: '7d', h: 'h-18', bar: 'bg-[#15803D] dark:bg-[#4ADE80]' },
                ].map((b) => (
                  <div key={b.ivl} className="flex-1 flex flex-col items-center gap-1">
                    <span className="font-mono-num text-[10px] font-semibold text-[#14261C] dark:text-[#E5ECE8]">
                      {b.ivl}
                    </span>
                    <div className={`w-full max-w-[44px] ${b.h} rounded-t-md ${b.bar}`} />
                    <span className="text-[10px] text-[#4B5E54] dark:text-[#9BA8A1] truncate max-w-full">
                      {b.label}
                    </span>
                  </div>
                ))}
              </div>
            </article>

            {/* Tile 4 (col-span-7): Spatial Concept Map & Markdown Sheet Specimen */}
            <article className="lg:col-span-7 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-2 max-w-xl">
                  <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                    01.D · SPATIAL CONCEPT CANVAS
                  </span>
                  <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                    {t(lang, 'landingFeat6Title')}
                  </h3>
                  <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                    {t(lang, 'landingFeat6Desc')}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#EEF5F1] dark:bg-[#212825] font-mono-num text-[11px] font-medium text-[#14532D] dark:text-[#A7F3D0]">
                  {t(lang, 'viewOutlineBtn')} ↔ {t(lang, 'viewVisualMapBtn')} · .md
                </span>
              </div>

              {/* Embedded Connected Spatial Node Tree */}
              <div className="rounded-xl p-4 bg-[#F3F8F5] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] ls-dot-canvas overflow-hidden">
                <svg viewBox="0 0 460 92" className="w-full h-22" role="img" aria-label="Concept node graph preview">
                  <path
                    d="M126 46 C 162 46, 166 22, 202 22"
                    fill="none"
                    className="stroke-[#15803D] dark:stroke-[#86EFAC]"
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                  />
                  <path
                    d="M126 46 C 162 46, 166 70, 202 70"
                    fill="none"
                    className="stroke-[#15803D] dark:stroke-[#86EFAC]"
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                  />
                  <path
                    d="M316 22 C 340 22, 344 22, 366 22"
                    fill="none"
                    className="stroke-[#15803D] dark:stroke-[#86EFAC]"
                    strokeWidth="1.4"
                    strokeDasharray="3 3"
                    strokeOpacity="0.55"
                  />
                  <rect x="8" y="29" width="118" height="34" rx="9" className="fill-[#15803D] dark:fill-[#1F4E34]" />
                  <text x="67" y="50" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="600">
                    Graph Algorithms
                  </text>

                  <rect
                    x="202"
                    y="6"
                    width="114"
                    height="32"
                    rx="8"
                    className="fill-white dark:fill-[#1D2420] stroke-[#86EFAC] dark:stroke-[#3A6B4F]"
                    strokeWidth="1.4"
                  />
                  <text
                    x="259"
                    y="26"
                    textAnchor="middle"
                    className="fill-[#14261C] dark:fill-[#ECFDF5]"
                    fontSize="11"
                    fontWeight="600"
                  >
                    Shortest Paths
                  </text>

                  <rect
                    x="202"
                    y="54"
                    width="114"
                    height="32"
                    rx="8"
                    className="fill-white dark:fill-[#1D2420] stroke-[#CBE0D4] dark:stroke-[#2D3833]"
                    strokeWidth="1.2"
                  />
                  <text
                    x="259"
                    y="74"
                    textAnchor="middle"
                    className="fill-[#374B40] dark:fill-[#B8C7BF]"
                    fontSize="11"
                    fontWeight="500"
                  >
                    Minimum Spanning
                  </text>

                  <rect
                    x="366"
                    y="6"
                    width="86"
                    height="32"
                    rx="8"
                    className="fill-[#E7F7EE] dark:fill-[#183124] stroke-[#86EFAC] dark:stroke-[#3A6B4F]"
                    strokeWidth="1.2"
                  />
                  <text
                    x="409"
                    y="26"
                    textAnchor="middle"
                    className="fill-[#14532D] dark:fill-[#A7F3D0]"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    Dijkstra
                  </text>
                </svg>
              </div>
            </article>

            {/* Tile 5 (col-span-6): Exam Timeline & RFC 5545 .ics Calendar Sync */}
            <article className="lg:col-span-6 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                  01.E · EXAM RAIL &amp; CALENDAR RFC 5545
                </span>
                <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingFeat2Title')}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                  {t(lang, 'landingFeat2Desc')}
                </p>
              </div>

              <div className="rounded-xl p-3.5 bg-[#F7FAF8] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#1E2421] border border-[#D3E2DA] dark:border-[#2D3631] flex flex-col items-center justify-center shrink-0">
                    <span className="font-mono-num text-[10px] font-semibold uppercase text-[#B45309] dark:text-[#FCD34D]">
                      SEP
                    </span>
                    <span className="font-mono-num text-sm font-bold text-[#14261C] dark:text-[#F1F5F3] leading-none mt-0.5">
                      25
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#14261C] dark:text-[#F1F5F3] truncate">
                      {lang === 'th' ? 'สอบกลางภาค CS301 (30%)' : 'CS301 Midterm Exam (30%)'}
                    </p>
                    <p className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                      {t(lang, 'countdownInDays', { days: 3 })}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E2421] border border-[#CFE0D7] dark:border-[#2F3A34] font-mono-num text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>.ics</span>
                </span>
              </div>
            </article>

            {/* Tile 6 (col-span-6): Adaptive Mini-Quizzes & Weak-Topic AI Generator */}
            <article className="lg:col-span-6 bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                  01.F · DIAGNOSTIC QUIZ LOOP
                </span>
                <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {t(lang, 'landingFeat5Title')}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                  {t(lang, 'landingFeat5Desc')}
                </p>
              </div>

              <div className="rounded-xl p-3.5 bg-[#F7FAF8] dark:bg-[#141816] border border-[#DCE8E1] dark:border-[#242C28] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg bg-[#E7F7EE] dark:bg-[#1B3125] font-mono-num text-xs font-semibold text-[#14532D] dark:text-[#86EFAC]">
                    4 / 5
                  </span>
                  <span className="text-xs font-medium text-[#374B40] dark:text-[#C5D3CB]">
                    {lang === 'th' ? 'จุดที่ผิด: Negative Cycles' : 'Weak spot: Negative Cycles'}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#15803D] text-white text-xs font-medium">
                  {t(lang, 'focusWeakTopicsBtn')}
                </span>
              </div>
            </article>
          </div>
        </section>

        {/* Swiss Ruled Editorial Workflow Ledger (#how-it-works — breaks repetitive card-box fatigue) */}
        <section id="how-it-works" className="py-16 border-t border-[#D3E0D9] dark:border-[#232B27] scroll-mt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end mb-10">
            <div className="lg:col-span-4">
              <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
                {t(lang, 'landingHowEyebrow')}
              </p>
            </div>
            <div className="lg:col-span-8">
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#112218] dark:text-[#F1F5F3]"
                style={{ textWrap: 'balance' }}
              >
                {t(lang, 'landingHowTitle')}
              </h2>
            </div>
          </div>

          <div className="border-y border-[#CAD9D1] dark:border-[#26302B] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#CAD9D1] dark:divide-[#26302B]">
            {[
              {
                num: '01',
                tag: 'GOOGLE CLOUD SYNC',
                title: t(lang, 'landingHow1Title'),
                desc: t(lang, 'landingHow1Desc'),
              },
              {
                num: '02',
                tag: 'PDF · SLIDES · PHOTOS',
                title: t(lang, 'landingHow2Title'),
                desc: t(lang, 'landingHow2Desc'),
              },
              {
                num: '03',
                tag: 'DAILY EXAM READINESS',
                title: t(lang, 'landingHow3Title'),
                desc: t(lang, 'landingHow3Desc'),
              },
            ].map((step, idx) => (
              <div
                key={step.num}
                className={`py-7 ${
                  idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
                } space-y-3`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono-num text-3xl font-light text-[#15803D] dark:text-[#86EFAC]">
                    {step.num}
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[#4D6157] dark:text-[#8EA198]">
                    {step.tag}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Live Sample Courses Sandbox (#sample-courses — featuring bespoke discipline SVG motifs) */}
        {sampleCourses.length > 0 && (
          <section id="sample-courses" className="py-16 border-t border-[#D3E0D9] dark:border-[#232B27] scroll-mt-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end mb-8">
              <div className="lg:col-span-4">
                <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
                  {t(lang, 'landingSamplesEyebrow')}
                </p>
              </div>
              <div className="lg:col-span-8">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#112218] dark:text-[#F1F5F3]">
                  {t(lang, 'landingSamplesTitle')}
                </h2>
                <p className="mt-1.5 text-sm text-[#3E5047] dark:text-[#A8B7AF]">
                  {t(lang, 'landingSamplesSubtitle')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {sampleCourses.map((course) => {
                const tone = getCourseToneStyle(course.themeTone);
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => onSelectCourse(course, 'overview')}
                    className="group ls-card-interactive text-left bg-white dark:bg-[#1A1E1C] border border-[#D5E2DB] dark:border-[#2A322E] hover:border-[#15803D] dark:hover:border-[#86EFAC] rounded-2xl p-5 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                  >
                    <div className="w-full space-y-4">
                      <CourseCardMotif tone={course.themeTone} heightClass="h-24" />

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-mono-num font-semibold ${tone.accentText}`}>
                            {course.code} · {course.credits} {t(lang, 'credits')}
                          </span>
                          <span className="text-[#4B5E54] dark:text-[#9BA8A1] truncate">
                            {course.semester}
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-[#14261C] dark:text-[#F1F5F3] group-hover:text-[#15803D] dark:group-hover:text-[#86EFAC] transition-colors">
                          {course.title}
                        </h3>
                      </div>
                    </div>

                    <div className="w-full pt-3.5 border-t border-[#E8F0EC] dark:border-[#252C28] flex items-center justify-between gap-3 text-xs">
                      <span className="text-[#4B5E54] dark:text-[#A3B2AA] tabular-nums">
                        {course.timeline.length} {t(lang, 'weeks')} · {course.flashcards.length}{' '}
                        {t(lang, 'cards')} · {course.quizzes.length} {t(lang, 'quizzes')}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-[#86EFAC] shrink-0">
                        <span>{t(lang, 'quickOpen')}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Asymmetric Split Editorial Closing Ledger (replaces centered AI SaaS dark pill box) */}
        <section className="py-12">
          <div className="rounded-3xl bg-[#13241B] dark:bg-[#16231C] border border-[#233F30] dark:border-[#284536] p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#86EFAC]">
                {t(lang, 'landingClosingEyebrow')}
              </p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#F5F8F6] leading-snug"
                style={{ textWrap: 'balance' }}
              >
                {t(lang, 'landingBottomTitle')}
              </h2>
              <p className="text-sm sm:text-base text-[#C2D6CB] max-w-xl leading-relaxed">
                {t(lang, 'landingBottomSubtitle')}
              </p>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-[#254434] lg:pl-8 space-y-4">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-white hover:bg-[#ECFDF5] text-[#112218] text-sm font-semibold transition-colors shadow-sm disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86EFAC]"
              >
                <GoogleGlyph className="w-4 h-4" />
                <span>{t(lang, 'landingPrimaryCta')}</span>
                <ArrowRight className="w-4 h-4 text-[#15803D]" />
              </button>

              <ul className="space-y-1.5 text-xs text-[#C8DBD0]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                  <span>{t(lang, 'landingGuarantee1')}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                  <span>{t(lang, 'landingGuarantee2')}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                  <span>{t(lang, 'landingGuarantee3')}</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8E4DD] dark:border-[#232A27] py-8 mt-4">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4B5E54] dark:text-[#96A89F]">
          <span>{t(lang, 'landingFooterNote')}</span>
          <span className="font-mono-num">TH / EN · TQF3 · SM-2 · PWA</span>
        </div>
      </footer>
    </div>
  );
}
