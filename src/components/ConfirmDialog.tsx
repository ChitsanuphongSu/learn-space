import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'warning',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const confirmBtnClass =
    tone === 'danger'
      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white focus-visible:ring-[#DC2626]'
      : tone === 'warning'
      ? 'bg-[#B45309] hover:bg-[#92400E] text-white focus-visible:ring-[#B45309]'
      : 'bg-[#15803D] hover:bg-[#166534] text-white focus-visible:ring-[#15803D]';

  const iconBadgeClass =
    tone === 'danger'
      ? 'bg-[#FEF2F2] dark:bg-[#2B1919] text-[#DC2626] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#4D2626]'
      : tone === 'warning'
      ? 'bg-[#FFFBEB] dark:bg-[#261F14] text-[#B45309] dark:text-[#FCD34D] border-[#FDE68A] dark:border-[#4A3B20]'
      : 'bg-[#ECFDF5] dark:bg-[#162920] text-[#15803D] dark:text-[#86EFAC] border-[#BBF7D0] dark:border-[#274B38]';

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-desc"
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1B1F1D] border border-[#D8E4DD] dark:border-[#2C3530] rounded-2xl p-6 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.35)] space-y-5">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBadgeClass}`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1.5">
            <h3
              id="ls-confirm-title"
              className="text-base font-semibold text-[#14261C] dark:text-[#F1F5F3] leading-snug"
            >
              {title}
            </h3>
            <p
              id="ls-confirm-desc"
              className="text-xs sm:text-sm text-[#4B5E54] dark:text-[#A3B2AA] leading-relaxed"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-[#F3F7F5] dark:bg-[#242B28] border border-[#DCE6E0] dark:border-[#303A35] text-xs sm:text-sm font-medium text-[#14261C] dark:text-[#F1F5F3] hover:bg-[#E7F0EB] dark:hover:bg-[#2B3430] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${confirmBtnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
