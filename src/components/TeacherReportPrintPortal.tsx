import React from 'react';
import { createPortal } from 'react-dom';
import { TeacherStats } from '../context/PortalContext';
import { SchoolProfile } from '../types/portal';

interface TeacherReportPrintPortalProps {
  profile: SchoolProfile;
  teachers: TeacherStats[];
  summary: {
    teachersCount: number;
    activeTeachersCount: number;
    teacherParticipationRate: number;
    totalEvidencesCount: number;
  };
  avgEvidencesPerTeacher: string | number;
  filterLabel?: string;
}

export const TeacherReportPrintPortal: React.FC<TeacherReportPrintPortalProps> = ({
  profile,
  teachers,
  summary,
  avgEvidencesPerTeacher,
  filterLabel,
}) => {
  const todayAr = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const totals = teachers.reduce(
    (acc, ts) => ({
      evidences: acc.evidences + ts.evidencesCount,
      indicators: acc.indicators + ts.indicatorEvidencesCount,
      initiatives: acc.initiatives + ts.initiativeEvidencesCount,
      approved: acc.approved + ts.approvedEvidencesCount,
    }),
    { evidences: 0, indicators: 0, initiatives: 0, approved: 0 }
  );

  return createPortal(
    <div
      dir="rtl"
      className="teacher-report-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-6 overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Official Letterhead (الكليشة الرسمية) — identical to Official Letters Generator */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-[#1D4ED8]">
          <div className="space-y-0.5 text-xs">
            <p className="font-bold text-[#0F172A]">المملكة العربية السعودية</p>
            <p className="text-[#0F172A]">وزارة التعليم · {profile.educationDepartment}</p>
            <p className="font-bold text-sm text-[#1D4ED8]">{profile.schoolName}</p>
            {profile.ministryCode && (
              <p className="font-mono text-[11px] text-[#475569]">
                الرقم الوزاري: {profile.ministryCode}
              </p>
            )}
          </div>

          {profile.logoDataUrl && (
            <img
              src={profile.logoDataUrl}
              alt="شعار المدرسة"
              className="w-16 h-16 object-contain shrink-0"
            />
          )}

          <div className="text-left text-xs text-[#475569] space-y-0.5">
            <p>التاريخ: {todayAr}</p>
            <p>العام الدراسي: {profile.academicYear}</p>
            {filterLabel && filterLabel !== 'الجميع' && (
              <p className="font-semibold text-[#1D4ED8]">التصنيف: {filterLabel}</p>
            )}
          </div>
        </div>

        {/* Report Heading */}
        <div className="text-center space-y-1 py-1">
          <h1 className="font-editorial text-2xl font-extrabold text-[#0F2A6B]">
            تقرير أداء المعلمين والإحصائية الشاملة
          </h1>
          <p className="text-xs text-[#475569]">
            توثيق إحصائي لمشاركات منسوبي المدرسة في مجالات التقويم المدرسي والمبادرات النوعية
          </p>
        </div>

        {/* 5 Executive Summary KPI Cards (Compact A4 Grid) */}
        <div className="grid grid-cols-5 gap-2.5 text-center">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 px-2">
            <p className="text-[10px] font-semibold text-[#475569]">إجمالي المعلمين</p>
            <p className="font-mono text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
              {summary.teachersCount}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 py-2.5 px-2">
            <p className="text-[10px] font-semibold text-[#1E40AF]">المعلمون المشاركون</p>
            <p className="font-mono text-lg font-extrabold text-[#1D4ED8] tabular-nums mt-0.5">
              {summary.activeTeachersCount}
            </p>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 py-2.5 px-2">
            <p className="text-[10px] font-semibold text-[#0F766E]">نسبة المشاركة</p>
            <p className="font-mono text-lg font-extrabold text-[#0D9488] tabular-nums mt-0.5">
              {summary.teacherParticipationRate}%
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 px-2">
            <p className="text-[10px] font-semibold text-[#475569]">إجمالي الشواهد</p>
            <p className="font-mono text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
              {summary.totalEvidencesCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 px-2">
            <p className="text-[10px] font-semibold text-[#475569]">المتوسط لكل معلم</p>
            <p className="font-mono text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
              {avgEvidencesPerTeacher}
            </p>
          </div>
        </div>

        {/* Full-Width Official Table */}
        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F2A6B] text-white">
                <th className="py-2.5 px-2.5 font-bold text-center w-9 border-l border-white/15">م</th>
                <th className="py-2.5 px-3 font-bold border-l border-white/15">اسم المعلم</th>
                <th className="py-2.5 px-2.5 font-bold border-l border-white/15">التخصص</th>
                <th className="py-2.5 px-2 font-bold text-center w-16 border-l border-white/15">
                  الإجمالي
                </th>
                <th className="py-2.5 px-2 font-bold text-center w-16 border-l border-white/15">
                  المؤشرات
                </th>
                <th className="py-2.5 px-2 font-bold text-center w-16 border-l border-white/15">
                  المبادرات
                </th>
                <th className="py-2.5 px-2 font-bold text-center w-16 border-l border-white/15">
                  المعتمدة
                </th>
                <th className="py-2.5 px-2.5 font-bold text-center w-28">التصنيف</th>
              </tr>
            </thead>
            <tbody>
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-500">
                    لا توجد بيانات معلمين مطابقة للتصفية الحالية.
                  </td>
                </tr>
              ) : (
                teachers.map((ts, idx) => (
                  <tr
                    key={ts.teacher.id}
                    className={`border-b border-slate-200 break-inside-avoid ${
                      idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                    }`}
                  >
                    <td className="py-2 px-2.5 text-center font-mono text-[11px] text-slate-500 border-l border-slate-200 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#0F172A] border-l border-slate-200">
                      {ts.teacher.name}
                    </td>
                    <td className="py-2 px-2.5 text-[11px] text-[#475569] border-l border-slate-200">
                      {ts.teacher.specialty}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-[#0F172A] border-l border-slate-200 tabular-nums">
                      {ts.evidencesCount}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-semibold text-[#1D4ED8] border-l border-slate-200 tabular-nums">
                      {ts.indicatorEvidencesCount}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-semibold text-[#0D9488] border-l border-slate-200 tabular-nums">
                      {ts.initiativeEvidencesCount}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-[#0F172A] border-l border-slate-200 tabular-nums">
                      {ts.approvedEvidencesCount}
                    </td>
                    <td className="py-2 px-2.5 text-center text-[11px] font-semibold">
                      <span
                        className={
                          ts.tierLabel === 'سفير التميز' || ts.tierLabel === 'مشارك متميز'
                            ? 'text-[#1D4ED8]'
                            : ts.tierLabel === 'نشط'
                              ? 'text-[#0D9488]'
                              : 'text-[#64748B]'
                        }
                      >
                        {ts.tierLabel}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {teachers.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-bold text-[#0F172A] border-t-2 border-[#1D4ED8]">
                  <td colSpan={3} className="py-2.5 px-3 text-xs border-l border-slate-200">
                    المجموع الكلي ({teachers.length} معلم)
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono border-l border-slate-200 tabular-nums">
                    {totals.evidences}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[#1D4ED8] border-l border-slate-200 tabular-nums">
                    {totals.indicators}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[#0D9488] border-l border-slate-200 tabular-nums">
                    {totals.initiatives}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono border-l border-slate-200 tabular-nums">
                    {totals.approved}
                  </td>
                  <td className="py-2.5 px-2.5 text-center text-[11px] text-[#0D9488]">
                    {summary.teacherParticipationRate}% مشاركة
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Official Signatures Footer (التوقيعات الرسمية) */}
        <div className="pt-8 flex items-start justify-between gap-8 break-inside-avoid">
          <div className="text-center space-y-1.5 text-xs min-w-[180px]">
            <p className="font-bold text-[#475569]">منسق التميز والجودة</p>
            <p className="font-bold text-sm text-[#0F172A]">
              {profile.excellenceCoordinator || '........................'}
            </p>
            <div className="w-40 h-px bg-slate-400 mx-auto pt-7" />
          </div>

          <div className="text-center space-y-1.5 text-xs min-w-[180px]">
            <p className="font-bold text-[#475569]">مدير المدرسة</p>
            <p className="font-bold text-sm text-[#0F172A]">{profile.principalName}</p>
            <div className="w-40 h-px bg-slate-400 mx-auto pt-7" />
          </div>
        </div>

        {/* Subtle Official Footer Note */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400">
          <span>صادر عن منصة بصمة إنجاز — بوابة التميز المدرسي</span>
          <span>
            {profile.schoolName} · {profile.academicYear}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};
