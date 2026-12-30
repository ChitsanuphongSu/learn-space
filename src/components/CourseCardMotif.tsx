import type { ThemeTone } from '../types';
import { getCourseToneStyle } from '../lib/courseTones';

interface CourseCardMotifProps {
  tone: ThemeTone;
  heightClass?: string;
}

export function CourseCardMotif({ tone, heightClass = 'h-24' }: CourseCardMotifProps) {
  const colors = getCourseToneStyle(tone);

  return (
    <div
      className={`${heightClass} w-full rounded-xl ${colors.bannerBg} overflow-hidden relative flex items-center justify-end`}
    >
      {tone === 'sage' && (
        /* Algorithmic Graph Constellation Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <path d="M26 70 L78 30 L138 56 L192 24 L218 64" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.45" />
          <path d="M78 30 L114 78 L192 24" fill="none" stroke={colors.stroke} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.35" />
          <circle cx="26" cy="70" r="4" fill={colors.stroke} fillOpacity="0.55" />
          <circle cx="78" cy="30" r="6" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.5" />
          <circle cx="138" cy="56" r="5" fill={colors.stroke} fillOpacity="0.6" />
          <circle cx="192" cy="24" r="8" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.5" />
          <circle cx="114" cy="78" r="3.5" fill={colors.stroke} fillOpacity="0.4" />
          <circle cx="218" cy="64" r="4" fill={colors.stroke} fillOpacity="0.45" />
          <line x1="20" y1="22" x2="54" y2="22" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.28" />
          <line x1="20" y1="32" x2="42" y2="32" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.2" />
        </svg>
      )}

      {tone === 'mint' && (
        /* Molecular Orbital & Helix Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <ellipse cx="176" cy="48" rx="44" ry="20" transform="rotate(-22 176 48)" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.42" />
          <ellipse cx="176" cy="48" rx="44" ry="20" transform="rotate(28 176 48)" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.34" />
          <circle cx="176" cy="48" r="14" fill={colors.fill} fillOpacity="0.72" />
          <circle cx="176" cy="48" r="5" fill={colors.stroke} fillOpacity="0.75" />
          <circle cx="138" cy="34" r="3.5" fill={colors.stroke} fillOpacity="0.55" />
          <circle cx="212" cy="64" r="3.5" fill={colors.stroke} fillOpacity="0.55" />
          <path d="M24 62 Q 52 34, 80 62 T 124 62" fill="none" stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.35" />
        </svg>
      )}

      {tone === 'forest' && (
        /* Editorial Architectural Columns Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <rect x="132" y="42" width="18" height="44" rx="4" fill={colors.fill} fillOpacity="0.8" />
          <rect x="158" y="26" width="18" height="60" rx="4" fill={colors.fill} stroke={colors.stroke} strokeWidth="1.2" strokeOpacity="0.45" />
          <rect x="184" y="16" width="18" height="70" rx="4" fill={colors.fill} fillOpacity="0.9" />
          <path d="M24 72 L78 52 L114 60 L166 28" fill="none" stroke={colors.stroke} strokeWidth="1.4" strokeOpacity="0.5" />
          <circle cx="78" cy="52" r="3.5" fill={colors.stroke} fillOpacity="0.6" />
          <circle cx="166" cy="28" r="4" fill={colors.stroke} fillOpacity="0.75" />
        </svg>
      )}

      {tone === 'moss' && (
        /* Geometric Compass Arcs Motif */
        <svg viewBox="0 0 240 96" className="w-full h-full opacity-90 dark:opacity-65" aria-hidden="true">
          <circle cx="184" cy="48" r="38" fill={colors.fill} fillOpacity="0.45" />
          <circle cx="184" cy="48" r="24" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.5" />
          <circle cx="184" cy="48" r="10" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeDasharray="3 3" strokeOpacity="0.55" />
          <path d="M24 76 A 64 64 0 0 1 116 24" fill="none" stroke={colors.stroke} strokeWidth="1.25" strokeOpacity="0.4" />
          <line x1="24" y1="76" x2="184" y2="48" stroke={colors.stroke} strokeWidth="1" strokeOpacity="0.28" />
        </svg>
      )}
    </div>
  );
}
