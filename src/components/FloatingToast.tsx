import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface FloatingToastProps {
  message: string | null;
  type?: 'ok' | 'err';
  onClose: () => void;
  autoHideMs?: number;
}

export const FloatingToast: React.FC<FloatingToastProps> = ({
  message,
  type = 'ok',
  onClose,
  autoHideMs = 6000,
}) => {
  useEffect(() => {
    if (!message || !autoHideMs) return;
    const timer = window.setTimeout(onClose, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [message, autoHideMs, onClose]);

  if (!message) return null;

  const isOk = type === 'ok';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:right-auto sm:left-6 z-50 max-w-md toast-enter no-print"
    >
      <div
        className={`glass-modal rounded-2xl p-4 flex items-start gap-3 border shadow-2xl ${
          isOk
            ? 'border-[#0B5D44]/30 dark:border-[#34D399]/35'
            : 'border-red-500/35 dark:border-red-400/35'
        }`}
      >
        <span
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
            isOk
              ? 'bg-[#0B5D44]/12 dark:bg-[#34D399]/15 text-[#0B5D44] dark:text-[#34D399]'
              : 'bg-red-500/12 dark:bg-red-400/15 text-red-600 dark:text-red-400'
          }`}
        >
          {isOk ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
        </span>

        <p className="text-xs sm:text-[13px] font-medium text-[#101A17] dark:text-[#EDF4F1] leading-relaxed flex-1 pt-1">
          {message}
        </p>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الإشعار"
          className="p-1 rounded-lg text-[#4B5D57] dark:text-[#9CB0A9] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
