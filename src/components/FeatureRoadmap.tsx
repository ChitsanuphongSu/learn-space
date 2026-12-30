import React, { useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  GitBranch,
  Layers,
  Plus,
  Sliders,
  Upload,
} from 'lucide-react';
import type { Course, Language, WorkspaceTab } from '../types';
import { t } from '../i18n/translations';

interface FeatureRoadmapProps {
  lang: Language;
  userCourses: Course[];
  sampleCourses: Course[];
  onOpenWizard: () => void;
  onSelectCourse: (course: Course, tab: WorkspaceTab) => void;
}

interface RoadmapStation {
  num: string;
  tag: string;
  title: string;
  desc: string;
  actionLabel: string;
  targetNote: string;
  isUnlocked: boolean;
  unlockedCount: number;
  icon: React.ComponentType<{ className?: string }>;
  chips: string[];
  onLaunch: () => void;
}

export function FeatureRoadmap({
  lang,
  userCourses,
  sampleCourses,
  onOpenWizard,
  onSelectCourse,
}: FeatureRoadmapProps) {
  const [activeStationIdx, setActiveStationIdx] = useState<number>(0);

  const primaryPersonal = userCourses[0] || null;
  const fallbackSample = sampleCourses[0] || null;
  const launchTarget = primaryPersonal || fallbackSample;

  const targetBadgeText = primaryPersonal
    ? t(lang, 'roadmapTargetPersonal', { code: primaryPersonal.code || 'COURSE' })
    : fallbackSample
    ? t(lang, 'roadmapTargetSandbox', { code: fallbackSample.code })
    : '';

  const totalTimelines = userCourses.reduce((acc, c) => acc + c.timeline.length, 0);
  const totalGrades = userCourses.reduce((acc, c) => acc + c.gradeItems.length, 0);
  const totalPractice = userCourses.reduce(
    (acc, c) => acc + c.flashcards.length + c.quizzes.length,
    0
  );
  const totalNodes = userCourses.reduce((acc, c) => acc + c.conceptNodes.length, 0);

  const stations: RoadmapStation[] = [
    {
      num: '01',
      tag: t(lang, 'roadmapSt1Tag'),
      title: t(lang, 'roadmapSt1Title'),
      desc: t(lang, 'roadmapSt1Desc'),
      actionLabel: t(lang, 'roadmapSt1Action'),
      targetNote:
        userCourses.length > 0
          ? t(lang, 'roadmapDoneBadge', { count: userCourses.length })
          : t(lang, 'roadmapReadyBadge'),
      isUnlocked: userCourses.length > 0,
      unlockedCount: userCourses.length,
      icon: Upload,
      chips: lang === 'th' ? ['มคอ.3 PDF', 'สไลด์ & รูปกระดาน', 'ตั้งหน่วยกิต'] : ['TQF3 PDF', 'Slides & Photos', 'Credits & Term'],
      onLaunch: () => onOpenWizard(),
    },
    {
      num: '02',
      tag: t(lang, 'roadmapSt2Tag'),
      title: t(lang, 'roadmapSt2Title'),
      desc: t(lang, 'roadmapSt2Desc'),
      actionLabel: t(lang, 'roadmapSt2Action'),
      targetNote: targetBadgeText,
      isUnlocked: totalTimelines > 0,
      unlockedCount: totalTimelines,
      icon: Calendar,
      chips: lang === 'th' ? ['นับถอยหลังวันสอบ', 'เช็กลิสต์งาน', 'ส่งออก .ics'] : ['Exam Countdown', 'Task Checklist', 'RFC 5545 .ics'],
      onLaunch: () => {
        if (launchTarget) onSelectCourse(launchTarget, 'timeline');
        else onOpenWizard();
      },
    },
    {
      num: '03',
      tag: t(lang, 'roadmapSt3Tag'),
      title: t(lang, 'roadmapSt3Title'),
      desc: t(lang, 'roadmapSt3Desc'),
      actionLabel: t(lang, 'roadmapSt3Action'),
      targetNote: targetBadgeText,
      isUnlocked: totalGrades > 0,
      unlockedCount: totalGrades,
      icon: Sliders,
      chips: lang === 'th' ? ['ล็อกคะแนนจริง', 'เกณฑ์ 80/85/90%', 'GPA รายเทอม'] : ['Lock Confirmed', '80/85/90% Scales', 'Projected GPA'],
      onLaunch: () => {
        if (launchTarget) onSelectCourse(launchTarget, 'grades');
        else onOpenWizard();
      },
    },
    {
      num: '04',
      tag: t(lang, 'roadmapSt4Tag'),
      title: t(lang, 'roadmapSt4Title'),
      desc: t(lang, 'roadmapSt4Desc'),
      actionLabel: t(lang, 'roadmapSt4Action'),
      targetNote: targetBadgeText,
      isUnlocked: totalPractice > 0,
      unlockedCount: totalPractice,
      icon: Layers,
      chips: lang === 'th' ? ['SM-2 4 ระดับ', 'โหมดโฟกัสมือถือ', 'AI ควิซ +5 ข้อ'] : ['SM-2 Intervals', 'Mobile Focus Mode', '+5 Weak-Spot AI'],
      onLaunch: () => {
        if (launchTarget) onSelectCourse(launchTarget, 'practice');
        else onOpenWizard();
      },
    },
    {
      num: '05',
      tag: t(lang, 'roadmapSt5Tag'),
      title: t(lang, 'roadmapSt5Title'),
      desc: t(lang, 'roadmapSt5Desc'),
      actionLabel: t(lang, 'roadmapSt5Action'),
      targetNote: targetBadgeText,
      isUnlocked: totalNodes > 0,
      unlockedCount: totalNodes,
      icon: GitBranch,
      chips: lang === 'th' ? ['Outline ↔ แผนผังภาพ', 'แก้ไขโหนดอิสระ', 'ส่งออกชีท .md'] : ['Outline ↔ Visual Map', 'Node Editor', 'Export .md Sheet'],
      onLaunch: () => {
        if (launchTarget) onSelectCourse(launchTarget, 'canvas');
        else onOpenWizard();
      },
    },
  ];

  const scrollToStation = (idx: number) => {
    setActiveStationIdx(idx);
    document.getElementById(`ls-roadmap-st-${idx}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  return (
    <section
      id="how-it-works"
      className="pt-12 pb-6 border-t border-[#D3E0D9] dark:border-[#242D29] scroll-mt-24"
    >
      {/* Editorial Section Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end mb-8">
        <div className="lg:col-span-4">
          <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#86EFAC]">
            {t(lang, 'roadmapEyebrow')}
          </p>
        </div>
        <div className="lg:col-span-8 space-y-2">
          <h2
            className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#112218] dark:text-[#F1F5F3] leading-snug"
            style={{ textWrap: 'balance' }}
          >
            {t(lang, 'roadmapTitle')}
          </h2>
          <p className="text-sm text-[#3E5047] dark:text-[#A8B7AF] max-w-2xl leading-relaxed">
            {t(lang, 'roadmapSubtitle')}
          </p>
        </div>
      </div>

      {/* Top Horizontal Connected Subway / Station Map Bar */}
      <div className="mb-10 rounded-2xl bg-white dark:bg-[#191D1B] border border-[#D5E2DB] dark:border-[#29312D] p-4 sm:p-5 overflow-x-auto no-scrollbar">
        <div className="min-w-[620px] relative flex items-center justify-between">
          {/* Continuous Horizontal Track Line Behind Stations */}
          <div
            aria-hidden="true"
            className="absolute left-8 right-8 top-4 h-0.5 bg-[#D4E3DB] dark:bg-[#2B3630]"
          />
          <div
            aria-hidden="true"
            className="absolute left-8 top-4 h-0.5 bg-[#15803D] dark:bg-[#86EFAC] transition-all duration-300"
            style={{ width: `calc(${(activeStationIdx / (stations.length - 1)) * 100}% - 2rem)` }}
          />

          {stations.map((st, idx) => {
            const isActive = activeStationIdx === idx;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => scrollToStation(idx)}
                className="relative z-10 flex flex-col items-center gap-2 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] rounded-xl px-2 py-0.5"
              >
                <span
                  className={`w-8 h-8 rounded-full font-mono-num text-xs font-semibold flex items-center justify-center border-2 transition-colors ${
                    isActive
                      ? 'bg-[#15803D] border-[#15803D] text-white dark:bg-[#86EFAC] dark:border-[#86EFAC] dark:text-[#112218] shadow-[0_0_0_4px_rgba(21,128,61,0.14)]'
                      : st.isUnlocked
                      ? 'bg-[#ECFDF5] dark:bg-[#1A3125] border-[#15803D] dark:border-[#86EFAC] text-[#14532D] dark:text-[#86EFAC]'
                      : 'bg-white dark:bg-[#191D1B] border-[#BFD3C8] dark:border-[#34413A] text-[#4B5E54] dark:text-[#9BA8A1] group-hover:border-[#15803D]'
                  }`}
                >
                  {st.isUnlocked && !isActive ? <Check className="w-3.5 h-3.5" /> : st.num}
                </span>
                <span
                  className={`text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-[#14261C] dark:text-[#F1F5F3] font-semibold'
                      : 'text-[#4B5E54] dark:text-[#9BA8A1] group-hover:text-[#14261C] dark:group-hover:text-[#F1F5F3]'
                  }`}
                >
                  {st.actionLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Connected Winding Architectural Path Roadmap */}
      <div className="relative">
        {/* Continuous Vertical Path Spine Line (Left on mobile/tablet, Center on lg desktop) */}
        <div
          aria-hidden="true"
          className="absolute left-5 lg:left-1/2 top-4 bottom-4 w-0.5 -translate-x-1/2 bg-gradient-to-b from-[#15803D] via-[#52B788] to-[#B7D8C6] dark:from-[#86EFAC] dark:via-[#2F6F4E] dark:to-[#24322B]"
        />

        <ol className="space-y-6 lg:space-y-8 relative">
          {stations.map((st, idx) => {
            const Icon = st.icon;
            const isEven = idx % 2 === 0;
            const isFocused = activeStationIdx === idx;

            return (
              <li
                key={st.num}
                id={`ls-roadmap-st-${idx}`}
                onMouseEnter={() => setActiveStationIdx(idx)}
                className="relative pl-14 lg:pl-0 grid grid-cols-1 lg:grid-cols-12 items-center scroll-mt-28"
              >
                {/* Milestone Node Anchored Directly on the Continuous Line */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveStationIdx(idx);
                    st.onLaunch();
                  }}
                  aria-label={`${st.num} ${st.title}`}
                  className={`absolute left-5 lg:left-1/2 -translate-x-1/2 z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center font-mono-num text-xs font-semibold transition-colors ring-4 ring-[#F5F8F6] dark:ring-[#111413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                    isFocused || st.isUnlocked
                      ? 'bg-[#15803D] border-[#15803D] text-white dark:bg-[#1E4630] dark:border-[#86EFAC] dark:text-[#ECFDF5]'
                      : 'bg-white dark:bg-[#1A1F1C] border-[#9BB9A9] dark:border-[#3A4B42] text-[#14261C] dark:text-[#E5ECE8]'
                  }`}
                >
                  {st.num}
                </button>

                {/* Horizontal Branch Connector Line from Spine to Station Card */}
                <span
                  aria-hidden="true"
                  className={`hidden lg:block absolute top-1/2 -translate-y-1/2 h-0.5 w-10 bg-[#86C5A3] dark:bg-[#2F5943] ${
                    isEven ? 'right-1/2 mr-5' : 'left-1/2 ml-5'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="lg:hidden absolute left-10 top-1/2 -translate-y-1/2 h-0.5 w-4 bg-[#86C5A3] dark:bg-[#2F5943]"
                />

                {/* Alternating Left / Right Architectural Station Sheet */}
                <div
                  className={`${
                    isEven
                      ? 'lg:col-span-5 lg:col-start-1 lg:pr-4'
                      : 'lg:col-span-5 lg:col-start-8 lg:pl-4'
                  }`}
                >
                  <div
                    className={`ls-card-interactive bg-white dark:bg-[#1A1E1C] border rounded-2xl p-5 sm:p-6 space-y-4 ${
                      isFocused
                        ? 'border-[#15803D] dark:border-[#86EFAC] shadow-[0_10px_28px_-16px_rgba(21,128,61,0.28)]'
                        : 'border-[#D5E2DB] dark:border-[#2A322E] hover:border-[#15803D] dark:hover:border-[#86EFAC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#86EFAC]">
                        {st.tag}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          st.isUnlocked
                            ? 'bg-[#E7F7EE] dark:bg-[#1A3125] text-[#14532D] dark:text-[#A7F3D0]'
                            : 'bg-[#EEF4F0] dark:bg-[#222925] text-[#4B5E54] dark:text-[#A3B2AA]'
                        }`}
                      >
                        {st.isUnlocked && <Check className="w-3 h-3" />}
                        <span>{st.targetNote}</span>
                      </span>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-[#182B21] border border-[#CBEAD7] dark:border-[#274636] text-[#15803D] dark:text-[#86EFAC] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <h3 className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug">
                          {st.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#3E5047] dark:text-[#A8B7AF] leading-relaxed">
                          {st.desc}
                        </p>
                      </div>
                    </div>

                    {/* Capability Specimen Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {st.chips.map((chip) => (
                        <span
                          key={chip}
                          className="px-2.5 py-1 rounded-lg bg-[#F4F8F6] dark:bg-[#141816] border border-[#DCE7E1] dark:border-[#262E2A] text-[11px] font-medium text-[#374B40] dark:text-[#C5D3CB]"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>

                    {/* Direct Action Link to the Real Feature */}
                    <div className="pt-3 border-t border-[#E8F0EC] dark:border-[#252C28] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={st.onLaunch}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
                          idx === 0 && userCourses.length === 0
                            ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                            : 'bg-[#EEF7F2] dark:bg-[#1B2D23] hover:bg-[#DCFCE7] dark:hover:bg-[#223A2D] text-[#14532D] dark:text-[#A7F3D0]'
                        }`}
                      >
                        {idx === 0 && <Plus className="w-3.5 h-3.5" />}
                        <span>{st.actionLabel}</span>
                        {idx > 0 && <ArrowUpRight className="w-3.5 h-3.5" />}
                      </button>

                      <span className="font-mono-num text-[11px] text-[#5B6E64] dark:text-[#8E9E96]">
                        {idx + 1} / {stations.length}
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
