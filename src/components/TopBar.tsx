import { Plus } from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

export type HomeNavSection = 'workspace' | 'courses' | 'roadmap';

interface TopBarProps {
  lang: Language;
  activeCourseCode: string | null;
  activeSection: HomeNavSection;
  userCoursesCount: number;
  onSelectSection: (section: HomeNavSection) => void;
  onOpenWizard: () => void;
}

export function TopBar({
  lang,
  activeCourseCode,
  activeSection,
  userCoursesCount,
  onSelectSection,
  onOpenWizard,
}: TopBarProps) {
  const navItems: Array<{
    id: HomeNavSection;
    label: string;
    badge?: number;
  }> = [
    { id: 'workspace', label: t(lang, 'navWorkspace') },
    {
      id: 'courses',
      label: t(lang, 'navMyCourses'),
      badge: userCoursesCount,
    },
    { id: 'roadmap', label: t(lang, 'navFeatureRoadmap') },
  ];

  const isHome = !activeCourseCode;

  return (
    <header className="sticky top-0 z-30 bg-white/94 dark:bg-[#111413]/94 backdrop-blur-md border-b border-[#DCE6E0] dark:border-[#232A27]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand mark + active course context badge */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onSelectSection('workspace')}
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

          {activeCourseCode && (
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#ECFDF5] dark:bg-[#182C21] border border-[#BFE8D1] dark:border-[#294A38] font-mono-num text-xs font-medium text-[#14532D] dark:text-[#A7F3D0] truncate max-w-[180px]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#86EFAC]" aria-hidden="true" />
              <span className="truncate">
                {t(lang, 'viewingCourseBadge', { code: activeCourseCode })}
              </span>
            </span>
          )}
        </div>

        {/* Zone 2: Tracked Primary Navigation (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-[#EEF4F0]/90 dark:bg-[#181C1A] border border-[#DCE6E0] dark:border-[#272F2B]"
        >
          {navItems.map((item) => {
            const isActive = isHome && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                  isActive
                    ? 'bg-white dark:bg-[#23392D] text-[#14532D] dark:text-[#ECFDF5] shadow-2xs font-semibold'
                    : 'text-[#4B5E54] dark:text-[#9BA8A1] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 rounded-md font-mono-num text-[11px] ${
                      isActive
                        ? 'bg-[#E7F7EE] dark:bg-[#182B21] text-[#15803D] dark:text-[#86EFAC]'
                        : 'bg-[#E2ECE6] dark:bg-[#222926] text-[#4B5E54] dark:text-[#9BA8A1]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86EFAC]"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'newCourse')}</span>
          </button>
        </div>
      </div>

      {/* Mobile Tracked Section Rail (visible on Home < md) */}
      {isHome && (
        <div className="md:hidden px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap border ${
                  isActive
                    ? 'bg-[#ECFDF5] dark:bg-[#1C3226] border-[#A7F3D0] dark:border-[#2F5741] text-[#14532D] dark:text-[#ECFDF5] font-semibold'
                    : 'bg-white dark:bg-[#181C1A] border-[#DCE6E0] dark:border-[#28302C] text-[#4B5E54] dark:text-[#9BA8A1]'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span className="font-mono-num text-[11px] opacity-80">({item.badge})</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
