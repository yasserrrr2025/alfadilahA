import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ open, onClose, onSuccess }) => {
  const { loginAsAdmin, state } = usePortal();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const hasCustomPin = Boolean(state.adminPin && state.adminPin.trim() !== '1447');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginAsAdmin(pin)) {
      setError('');
      setPin('');
      onSuccess();
    } else {
      setError(
        hasCustomPin
          ? 'الرمز السري غير صحيح لمدير هذه المدرسة.'
          : 'رمز الدخول غير صحيح. استخدم الرمز التجريبي 1447 أو زر الدخول السريع أدناه.'
      );
    }
  };

  const handleQuickLogin = () => {
    loginAsAdmin('1447');
    setError('');
    setPin('');
    onSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050E0B]/65 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-modal rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B5D44] dark:text-[#34D399]">
            <Lock className="w-4 h-4" />
            بوابة مدير المدرسة وفريق التميز
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-1.5">
            <h2
              id="admin-login-title"
              className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]"
            >
              تسجيل دخول مدير المدرسة
            </h2>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
              تتيح صفحة المدير لـ{state.profile.schoolName} إدارة المعلمين (يدوياً أو عبر Excel و
              Google Sheets)، مشاركة رابط دخول المعلم، متابعة تقارير الإنجاز، والربط مع Google Drive.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-pin-input"
                className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]"
              >
                {hasCustomPin ? (
                  <>الرمز السري الخاص بمدير {state.profile.schoolName}</>
                ) : (
                  <>
                    الرمز السري لصفحة المدير (الرمز التجريبي: <span className="font-mono">1447</span>)
                  </>
                )}
              </label>
              <input
                id="admin-pin-input"
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError('');
                }}
                placeholder={hasCustomPin ? 'أدخل الرمز السري الخاص بالمدرسة' : 'أدخل الرمز السري (1447)'}
                className="glass-input w-full px-4 py-2.5 text-sm font-mono rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                className="btn-glass-primary w-full py-2.5 px-4 text-sm font-semibold rounded-xl cursor-pointer"
              >
                دخول بالرمز السري
              </button>
              {!hasCustomPin && (
                <button
                  type="button"
                  onClick={handleQuickLogin}
                  className="btn-glass-secondary w-full py-2.5 px-4 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer"
                >
                  دخول تجريبي سريع كمدير المدرسة
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
