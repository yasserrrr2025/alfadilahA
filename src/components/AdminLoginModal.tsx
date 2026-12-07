import React, { useEffect, useState } from 'react';
import { Hash, KeyRound, Lock, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ open, onClose, onSuccess }) => {
  const { loginAdminWithMinistryCode, schoolId, hasActiveSchool, state } = usePortal();
  const [ministryCode, setMinistryCode] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setPin('');
      setMinistryCode(hasActiveSchool ? state.profile.ministryCode || schoolId : '');
    }
  }, [open, hasActiveSchool, schoolId, state.profile.ministryCode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await loginAdminWithMinistryCode(ministryCode, pin);
      if (res.ok) {
        setPin('');
        onSuccess();
      } else {
        setError(res.error || 'الرقم الوزاري أو الرمز السري غير صحيح.');
      }
    } finally {
      setSubmitting(false);
    }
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

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h2
              id="admin-login-title"
              className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]"
            >
              تسجيل دخول مدير المدرسة
            </h2>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
              أدخل <strong>الرقم الوزاري للمدرسة</strong> مع <strong>الرمز السري</strong> الخاص
              بمدير المدرسة للدخول مباشرة إلى لوحة تحكم مدرستك المعزولة.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-ministry-code-input"
                className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]"
              >
                الرقم الوزاري للمدرسة *
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-ministry-code-input"
                  required
                  type="text"
                  value={ministryCode}
                  onChange={(e) => {
                    setMinistryCode(e.target.value);
                    setError('');
                  }}
                  placeholder="مثال: 44102"
                  className="glass-input w-full pr-10 pl-4 py-2.5 text-sm font-mono rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-pin-input"
                className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]"
              >
                الرمز السري الخاص بمدير المدرسة *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#B58732] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-pin-input"
                  required
                  type="password"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setError('');
                  }}
                  placeholder="أدخل الرمز السري"
                  className="glass-input w-full pr-10 pl-4 py-2.5 text-sm font-mono rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
            </div>

            {error && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary w-full py-3 px-4 text-sm font-semibold rounded-xl disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'جاري التحقق من المدرسة...' : 'دخول إلى لوحة تحكم المدرسة'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
