import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock, Download, Printer } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface ReportsViewProps {
  onNavigate: (route: PortalRoute) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ onNavigate }) => {
  const { state, summary, indicatorsWithMeta, teacherStatsList, exportEvidenceCsv } = usePortal();

  const domainChartData = summary.domainMetrics.map((dm) => ({
    name: dm.domain.shortName,
    'اكتمال التوثيق %': dm.completionRate,
    'الشواهد المرفوعة': dm.evidencesCount,
  }));

  const benchmarkChartData = state.benchmarks.map((m) => ({
    subject: m.subject,
    'ثانوية الفضيلة الأولى': m.schoolScore,
    'متوسط القطاع': m.sectorAverage,
    'المتوسط الوطني': m.nationalAverage,
  }));

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-12 pb-20">
      <div className="glass-panel rounded-3xl p-7 md:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            التحليل الإحصائي ومصفوفة الشواهد · {state.profile.schoolName}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            تقرير الأداء التفصيلي ومصفوفة المؤشرات
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            قراءة تحليلية شاملة لنسب اكتمال شواهد المؤشرات الأربعة، مشاركة المعلمين، ومقارنة
            مؤشرات التحصيل الثانوي بالمتوسطات المرجعية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 no-print">
          <button
            type="button"
            onClick={exportEvidenceCsv}
            className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            طباعة التقرير الرسمي
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 glass-panel rounded-2xl divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-black/8 dark:divide-white/10">
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">نسبة اكتمال توثيق المؤشرات</p>
          <p className="font-mono text-3xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
            {summary.completionRate}%
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
            {summary.completedIndicators} مكتمل · {summary.pendingIndicators} بانتظار الشواهد
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي الشواهد المرفوعة</p>
          <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {summary.publishedEvidencesCount}
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">عبر 4 مجالات تقويم معتمدة</p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">مشاركة المعلمين في التوثيق</p>
          <p className="font-mono text-3xl font-bold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
            {summary.teacherParticipationRate}%
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
            {summary.activeTeachersCount} مشارك من أصل {summary.teachersCount} معلم
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">متوسط القدرات العامة</p>
          <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {state.benchmarks[0]?.schoolScore.toFixed(1)}%
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
            {state.benchmarks[0]?.yearOverYearDelta} فوق المتوسط الوطني
          </p>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 print-break-inside-avoid">
        <div className="glass-panel rounded-3xl p-6 md:p-7 space-y-5">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              جاهزية توثيق المجالات الأربعة
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              نسبة اكتمال الشواهد في كل مجال تقويم مدرسي (تُحدّث تلقائياً مع كل رفع)
            </p>
          </div>
          <div className="h-[300px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={domainChartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.22} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(10, 22, 19, 0.92)',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                    direction: 'rtl',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="اكتمال التوثيق %" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 md:p-7 space-y-5">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              مؤشرات القدرات والتحصيلي مقارنة بالمتوسط الوطني
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              مقارنة أداء طلاب ثانوية الفضيلة الأولى بالقطاع والمتوسط الوطني العام
            </p>
          </div>
          <div className="h-[300px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={benchmarkChartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.22} vertical={false} />
                <XAxis dataKey="subject" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[50, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(10, 22, 19, 0.92)',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                    direction: 'rtl',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="ثانوية الفضيلة الأولى" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={30} />
                <Bar dataKey="متوسط القطاع" fill="#0D9488" radius={[6, 6, 0, 0]} maxBarSize={30} />
                <Bar dataKey="المتوسط الوطني" fill="#94A3B8" radius={[6, 6, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Top Contributing Teachers Public Honor Strip */}
      {teacherStatsList.length > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              إسهامات المعلمين وصفحات الإنجاز
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              اضغط على اسم أي معلم لاستعراض صفحة إنجازه المستقلة.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {teacherStatsList.slice(0, 8).map((ts) => (
              <button
                key={ts.teacher.id}
                type="button"
                onClick={() => onNavigate({ view: 'teacher-portfolio', teacherId: ts.teacher.id })}
                className="text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-2 cursor-pointer"
              >
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {ts.teacher.name}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{ts.teacher.specialty}</p>
                <div className="pt-2.5 border-t border-black/8 dark:border-white/10 flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                    {ts.evidencesCount} شواهد
                  </span>
                  <span className="text-[#475569] dark:text-[#94A3B8]">{ts.tierLabel}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Full Indicator Matrix */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            مصفوفة المؤشرات الرسمية وحالة استيفاء الشواهد
          </h2>
        </div>

        <div className="glass-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-white/40 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 text-xs font-bold text-[#475569] dark:text-[#94A3B8]">
                <th className="py-3.5 px-4 whitespace-nowrap">الرمز</th>
                <th className="py-3.5 px-4 whitespace-nowrap">المجال</th>
                <th className="py-3.5 px-4">النص الرسمي للمؤشر</th>
                <th className="py-3.5 px-4 whitespace-nowrap">الحالة</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-center">الشواهد</th>
                <th className="py-3.5 px-4 whitespace-nowrap">آخر تحديث</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/8 text-sm">
              {indicatorsWithMeta.map((ind) => (
                <tr
                  key={ind.id}
                  onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                  className="hover:bg-white/50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums whitespace-nowrap">
                    {ind.code}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                    {ind.domainName}
                  </td>
                  <td className="py-3.5 px-4 text-[#0F172A] dark:text-[#F1F5F9] max-w-md">
                    {ind.officialText}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {ind.isComplete ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        مكتمل
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                        <Clock className="w-3.5 h-3.5" />
                        بانتظار الشواهد
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-xs font-semibold tabular-nums">
                    {ind.publishedCount}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {ind.lastUpdated}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
