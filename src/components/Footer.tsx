import React from 'react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface FooterProps {
  routeView?: PortalRoute['view'];
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ routeView, onNavigate, onOpenAdmin }) => {
  const { state, hasActiveSchool, isAdmin, loggedInTeacher } = usePortal();
  const isReviewerMode = hasActiveSchool && routeView === 'reviewer';
  const isTeacherMode =
    !isAdmin &&
    !isReviewerMode &&
    hasActiveSchool &&
    (routeView === 'teacher' || Boolean(loggedInTeacher));
  const showSchoolDirectory =
    hasActiveSchool && routeView !== 'create-school' && !isTeacherMode && !isReviewerMode;

  return (
    <footer className="mt-8 border-t border-white/60 dark:border-white/10 bg-white/55 dark:bg-[#081020]/65 backdrop-blur-xl no-print">
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-3">
          <p className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {hasActiveSchool && routeView !== 'create-school'
              ? state.profile.schoolName
              : 'منصة بصمة إنجاز'}
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-sm">
            بوابة «بصمة إنجاز» للتميز والاعتماد المدرسي — منظومة توثيقية لمجالات التقويم المدرسي،
            بوابة المعلمين، وصفحات الإنجاز الشخصي وفق معايير هيئة تقويم التعليم والتدريب.
          </p>
          <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#38BDF8]">
            {hasActiveSchool && routeView !== 'create-school'
              ? state.profile.stageLabel
              : 'منصة متعددة المدارس — بوابة معزولة لكل مدرسة'}
          </p>
        </div>

        {showSchoolDirectory ? (
          <>
            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">أقسام البوابة</h3>
              <ul className="grid grid-cols-2 gap-y-2.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'home' })}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    الرئيسية
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'domains' })}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    مجالات التقويم
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'evidence' })}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    مكتبة الشواهد
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'teacher' })}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    بوابة المعلم (السجل المدني)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'initiatives' })}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    المبادرات المدرسية
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                  >
                    صفحة مدير المدرسة
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">التواصل المؤسسي</h3>
              <div className="space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                <p>{state.profile.educationDepartment}</p>
                <p>{state.profile.location}</p>
                <p className="font-mono">{state.profile.contactEmail}</p>
              </div>
            </div>
          </>
        ) : isReviewerMode ? (
          <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
            <span>بوابة فريق التقويم الخارجي (للعرض فقط) — {state.profile.schoolName}</span>
          </div>
        ) : isTeacherMode ? (
          <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
            <span>بوابة المعلم الخاصة — {state.profile.schoolName}</span>
          </div>
        ) : (
          <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'create-school' })}
              className="btn-glass-primary px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              إنشاء بوابة مدرستك الجديدة
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="btn-glass-secondary px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              دخول مدير المدرسة بالرقم الوزاري
            </button>
          </div>
        )}
      </div>

      <div className="border-t border-black/5 dark:border-white/8">
        <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
          <span>
            جميع الحقوق محفوظة © {state.profile.academicYear} ·{' '}
            {hasActiveSchool ? state.profile.schoolName : 'منصة بصمة إنجاز'}
          </span>
          <span>منظومة التميز المدرسي — بنين</span>
        </div>
      </div>
    </footer>
  );
};
