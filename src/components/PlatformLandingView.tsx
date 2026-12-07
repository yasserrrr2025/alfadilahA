import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Cloud,
  Hash,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';
import { cleanCivilId } from '../services/smartExcel';

interface PlatformLandingViewProps {
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
}

export const PlatformLandingView: React.FC<PlatformLandingViewProps> = ({
  onNavigate,
  onOpenAdmin,
}) => {
  const { setActiveSchoolId } = usePortal();
  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  const handleOpenSchoolByCode = (targetView: 'home' | 'teacher') => {
    const clean = cleanCivilId(lookupCode) || lookupCode.trim();
    if (!clean) {
      setLookupError('يرجى إدخال الرقم الوزاري للمدرسة أولاً.');
      return;
    }
    setLookupError('');
    setActiveSchoolId(clean);
    onNavigate({ view: targetView });
  };

  return (
    <div className="min-h-[78vh] py-12 md:py-20 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-12">
        {/* Hero */}
        <section className="text-center space-y-6 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-subtle text-xs font-bold text-[#B58732] dark:text-[#E5C17A]">
            <Sparkles className="w-3.5 h-3.5" />
            منصة «بصمة إنجاز» للتميز والاعتماد المدرسي
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold text-[#101A17] dark:text-[#EDF4F1] leading-[1.22]">
            بوابة مستقلة ومعزولة
            <span className="block text-gradient-emerald mt-1">لكل مدرسة في دقائق</span>
          </h1>

          <p className="text-sm sm:text-base text-[#4B5D57] dark:text-[#9CB0A9] leading-[1.85] max-w-2xl mx-auto">
            أنشئ بوابة مدرستك الخاصة بالرقم الوزاري، شارك رابط المعلمين المخصص للدخول بالسجل المدني،
            واحفظ كافة شواهد التميز تلقائياً داخل مجلد Google Drive المرتبط بإيميل مدرستك.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'create-school' })}
              className="btn-glass-primary inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold rounded-2xl cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              إنشاء بوابة مدرستك الآن
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="btn-glass-secondary inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-[#101A17] dark:text-[#EDF4F1] rounded-2xl cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399]" />
              دخول مدير المدرسة (بالرقم الوزاري)
            </button>
          </div>
        </section>

        {/* Quick School Lookup by Ministry Code */}
        <section className="max-w-2xl mx-auto glass-panel rounded-3xl p-6 sm:p-7 space-y-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
              لديك مدرسة مسجّلة بالفعل؟
            </h2>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
              أدخل الرقم الوزاري للمدرسة للانتقال مباشرة إلى بوابتها العامة أو بوابة دخول المعلمين:
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Hash className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="numeric"
                value={lookupCode}
                onChange={(e) => {
                  setLookupCode(e.target.value);
                  setLookupError('');
                }}
                placeholder="أدخل الرقم الوزاري للمدرسة (مثال: 44102)"
                className="glass-input w-full pr-10 pl-4 py-3 text-sm font-mono rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={() => handleOpenSchoolByCode('teacher')}
              className="btn-glass-primary inline-flex items-center justify-center gap-1.5 px-5 py-3 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              دخول المعلمين
            </button>
            <button
              type="button"
              onClick={() => handleOpenSchoolByCode('home')}
              className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 px-5 py-3 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
            >
              بوابة المدرسة
            </button>
          </div>

          {lookupError && <p className="text-xs text-red-600 dark:text-red-400">{lookupError}</p>}
        </section>

        {/* 3 Core Highlights */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#0B5D44]/10 dark:bg-[#34D399]/15 text-[#0B5D44] dark:text-[#34D399] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
              عزل كامل لكل مدرسة
            </h3>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
              كل مدرسة تُربط برقمها الوزاري ورمزها السري المستقل دون أي تداخل في المعلمين أو الشواهد
              أو كلمات المرور مع أي مدرسة أخرى.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#B58732]/12 dark:bg-[#E5C17A]/15 text-[#B58732] dark:text-[#E5C17A] flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
              دخول فوري للمعلمين
            </h3>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
              يدخل المعلم عبر رابط مدرسته المخصص برقم السجل المدني فقط ويرفع شواهده للمؤشرات
              والمبادرات من جواله خلال ثوانٍ.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#0B5D44]/10 dark:bg-[#34D399]/15 text-[#0B5D44] dark:text-[#34D399] flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
              حفظ تلقائي في Drive المدرسة
            </h3>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
              تُحفظ ملفات PDF والصور تلقائياً داخل مجلد Google Drive المرتبط بإيميل المدرسة مع
              تقرير توثيقي منسّق ومعاينة فورية للمدير.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
