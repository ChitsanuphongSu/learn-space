import { Plus } from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

interface TopBarProps {
  lang: Language;
  activeCourseTitle: string | null;
  onGoHome: () => void;
  onJumpToSection: (sectionId: string) => void;
  onOpenWizard: () => void;
}

export function TopBar({
  lang,
  activeCourseTitle,
  onGoHome,
  onJumpToSection,
  onOpenWizard,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#121212]/90 backdrop-blur-md border-b border-[#E2EAE6] dark:border-[#262C29]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Bespoke brand mark + wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-[-0.02em] text-[#14261C] dark:text-[#F1F5F3] hover:text-[#15803D] dark:hover:text-[#86EFAC] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-lg px-1 py-0.5 -ml-1"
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
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5B53] dark:text-[#9BA8A1]"
        >
          <button
            type="button"
            onClick={onGoHome}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              !activeCourseTitle
                ? 'border-[#15803D] dark:border-[#86EFAC] text-[#14261C] dark:text-[#F1F5F3]'
                : 'border-transparent hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
            }`}
          >
            {t(lang, 'navWorkspace')}
          </button>
          <button
            type="button"
            onClick={() => onJumpToSection('sample-courses')}
            className="py-1 border-b-2 border-transparent hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors whitespace-nowrap shrink-0"
          >
            {t(lang, 'navSampleGuides')}
          </button>
          <button
            type="button"
            onClick={() => onJumpToSection('how-it-works')}
            className="py-1 border-b-2 border-transparent hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors whitespace-nowrap shrink-0"
          >
            {t(lang, 'navHowItWorks')}
          </button>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] dark:bg-[#166534] dark:hover:bg-[#15803D] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86EFAC]"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'newCourse')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
