import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  LogIn,
  LogOut,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Course, Language, ThemeMode } from '../types';
import { t } from '../i18n/translations';
import { getCourseToneStyle } from '../lib/courseTones';

interface WorkspaceToolbarProps {
  lang: Language;
  theme: ThemeMode;
  user: User | null;
  authLoading: boolean;
  activeCourse: Course | null;
  userCourses: Course[];
  sampleCourses: Course[];
  searchQuery: string;
  onSearchChange: (next: string) => void;
  onSelectCourse: (course: Course) => void;
  onBackToHome: () => void;
  onToggleLanguage: (next: Language) => void;
  onToggleTheme: (next: ThemeMode) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function WorkspaceToolbar({
  lang,
  theme,
  user,
  authLoading,
  activeCourse,
  userCourses,
  sampleCourses,
  searchQuery,
  onSearchChange,
  onSelectCourse,
  onBackToHome,
  onToggleLanguage,
  onToggleTheme,
  onSignIn,
  onSignOut,
}: WorkspaceToolbarProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSwitcherOpen(false);
  }, [activeCourse?.id]);

  useEffect(() => {
    if (!switcherOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwitcherOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [switcherOpen]);

  const activeTone = activeCourse ? getCourseToneStyle(activeCourse.themeTone) : null;

  return (
    <div className="bg-white/75 dark:bg-[#151917]/85 border-b border-[#E3ECE7] dark:border-[#232A27]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4">
        {/* Left Zone: Search (Home) or Back + Quick Course Switcher (Course) */}
        {activeCourse ? (
          <div className="w-full md:flex-1 min-w-0 flex items-center gap-2 overflow-visible">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4B5B53] dark:text-[#A3B2AA] hover:bg-[#ECF3EE] dark:hover:bg-[#222926] hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t(lang, 'backToWorkspace')}</span>
            </button>
            <span className="text-[#B8C7BF] dark:text-[#3D4742] shrink-0" aria-hidden="true">
              /
            </span>

            {/* Quick Course Switcher Dropdown */}
            <div ref={switcherRef} className="relative min-w-0 flex-1 max-w-full md:max-w-[340px] lg:max-w-[460px]">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={switcherOpen}
                aria-label={t(lang, 'switchCourse')}
                onClick={() => setSwitcherOpen((o) => !o)}
                className="inline-flex items-center gap-2 max-w-full px-2.5 py-1.5 rounded-lg hover:bg-[#ECF3EE] dark:hover:bg-[#222926] transition-colors text-left"
              >
                <span className={`font-mono-num text-xs font-semibold shrink-0 ${activeTone?.accentText}`}>
                  {activeCourse.code || 'COURSE'}
                </span>
                <span className="text-xs sm:text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] truncate min-w-0">
                  {activeCourse.title}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#5B6B63] dark:text-[#A3B2AA] shrink-0 transition-transform ${
                    switcherOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {switcherOpen && (
                <div
                  role="listbox"
                  aria-label={t(lang, 'switchCourse')}
                  className="absolute left-0 mt-2 w-72 sm:w-80 max-h-96 overflow-y-auto bg-white dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2C3530] rounded-2xl shadow-lg p-2 z-40 space-y-2"
                >
                  {userCourses.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-medium text-[#6B7E74] dark:text-[#8E9E96]">
                        {t(lang, 'yourCourses')}
                      </p>
                      <div className="space-y-0.5">
                        {userCourses.map((c) => {
                          const selected = c.id === activeCourse.id && !activeCourse.isSample;
                          const cTone = getCourseToneStyle(c.themeTone);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                onSelectCourse(c);
                                setSwitcherOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
                                selected
                                  ? 'bg-[#E7F7EE] dark:bg-[#1B2E24]'
                                  : 'hover:bg-[#F3F7F5] dark:hover:bg-[#242B27]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className={`font-mono-num text-[11px] font-semibold ${cTone.accentText}`}>
                                  {c.code || 'COURSE'}
                                </p>
                                <p className="text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                                  {c.title}
                                </p>
                              </div>
                              {selected && (
                                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {sampleCourses.length > 0 && (
                    <div className={userCourses.length > 0 ? 'pt-1.5 border-t border-[#EDF3EF] dark:border-[#262D2A]' : ''}>
                      <p className="px-2.5 py-1 text-[11px] font-medium text-[#6B7E74] dark:text-[#8E9E96]">
                        {t(lang, 'sampleCourses')}
                      </p>
                      <div className="space-y-0.5">
                        {sampleCourses.map((c) => {
                          const selected = c.id === activeCourse.id && Boolean(activeCourse.isSample);
                          const cTone = getCourseToneStyle(c.themeTone);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                onSelectCourse(c);
                                setSwitcherOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
                                selected
                                  ? 'bg-[#E7F7EE] dark:bg-[#1B2E24]'
                                  : 'hover:bg-[#F3F7F5] dark:hover:bg-[#242B27]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className={`font-mono-num text-[11px] font-semibold ${cTone.accentText}`}>
                                  {c.code || 'COURSE'}
                                </p>
                                <p className="text-xs font-medium text-[#14261C] dark:text-[#F1F5F3] truncate">
                                  {c.title}
                                </p>
                              </div>
                              {selected && (
                                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="relative flex-1 min-w-[210px] max-w-md">
            <Search className="w-4 h-4 text-[#6B7E74] dark:text-[#96A59D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t(lang, 'searchCourses')}
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-white dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2B332F] text-[#14261C] dark:text-[#F1F5F3] placeholder:text-[#7A8C83] focus:outline-none focus:border-[#15803D] dark:focus:border-[#86EFAC] transition-colors"
            />
          </div>
        )}

        {/* Right Zone: Consistent Controls across every screen */}
        <div className="w-full md:w-auto flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
          {/* Language Switcher */}
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-0.5 rounded-xl bg-[#EEF4F0] dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2B332F]"
          >
            <button
              type="button"
              onClick={() => onToggleLanguage('th')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                lang === 'th'
                  ? 'bg-white dark:bg-[#28312C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#5B6B63] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
              }`}
            >
              ไทย
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-white dark:bg-[#28312C] text-[#14261C] dark:text-[#F1F5F3] shadow-xs'
                  : 'text-[#5B6B63] dark:text-[#A3B2AA] hover:text-[#14261C] dark:hover:text-[#F1F5F3]'
              }`}
            >
              EN
            </button>
          </div>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={() => onToggleTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
            title={theme === 'light' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#EEF4F0] dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2B332F] text-[#374B40] dark:text-[#C8D6CE] hover:border-[#86EFAC] transition-colors whitespace-nowrap"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {theme === 'light' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
            </span>
          </button>

          {/* Google Account Action */}
          {authLoading ? (
            <div className="h-9 w-28 sm:w-36 rounded-xl bg-[#E8EFEA] dark:bg-[#222825] animate-pulse" />
          ) : user ? (
            <div className="inline-flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-white dark:bg-[#1B1F1D] border border-[#DCE6E0] dark:border-[#2B332F]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Student'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#A7F3D0] text-[#14532D] text-xs font-semibold flex items-center justify-center">
                  {(user.displayName || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[#1C2621] dark:text-[#E5ECE8] max-w-[120px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title={t(lang, 'signOut')}
                aria-label={t(lang, 'signOut')}
                className="p-1.5 rounded-lg text-[#5B6B63] dark:text-[#A3B2AA] hover:bg-[#F3F7F5] dark:hover:bg-[#262D2A] hover:text-[#14261C] dark:hover:text-[#F1F5F3] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B1F1D] border border-[#D4E2DB] dark:border-[#2F3834] text-[#14261C] dark:text-[#F1F5F3] hover:border-[#15803D] dark:hover:border-[#86EFAC] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" />
              <span>{t(lang, 'signInGoogle')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
