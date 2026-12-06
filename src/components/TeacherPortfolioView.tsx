import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Printer,
  Upload,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { EvidenceItem, PortalRoute } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';

interface TeacherPortfolioViewProps {
  teacherId: string;
  onNavigate: (route: PortalRoute) => void;
}

export const TeacherPortfolioView: React.FC<TeacherPortfolioViewProps> = ({
  teacherId,
  onNavigate,
}) => {
  const { state, getTeacherStatsById, indicatorsWithMeta } = usePortal();
  const [copied, setCopied] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);

  const stats = getTeacherStatsById(teacherId);

  const handleCopyUrl = async () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}#/teacher-portfolio/${teacherId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!stats) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center space-y-5">
        <Award className="w-10 h-10 text-[#525856]/40 dark:text-[#9CA8A3]/40 mx-auto" />
        <h1 className="font-editorial text-3xl font-bold text-[#141716] dark:text-[#F1F5F3]">
          صفحة إنجاز المعلم غير متوفرة
        </h1>
        <p className="text-sm text-[#525856] dark:text-[#9CA8A3] max-w-md mx-auto leading-relaxed">
          لم يتم العثور على سجل لهذا المعلم في قائمة {state.profile.schoolName}، ربما تم حذفه أو أن
          الرابط غير مكتمل.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'reports' })}
            className="px-4 py-2.5 text-xs font-medium bg-[#0A4A36] text-white rounded-md hover:bg-[#073828] transition-colors cursor-pointer"
          >
            استعراض تقارير المدرسة
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="px-4 py-2.5 text-xs font-medium border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md cursor-pointer"
          >
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const { teacher, evidences, domainBreakdown } = stats;
  const maxDomainCount = Math.max(1, ...domainBreakdown.map((d) => d.count));

  return (
    <div className="pb-20">
      {/* Top Action Bar (hidden when printing) */}
      <div className="print:hidden max-w-5xl mx-auto px-5 sm:px-8 pt-6">
        <div className="glass-subtle rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'reports' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى التقارير والإحصائيات
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0B5D44] dark:text-[#34D399]" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  نسخ رابط صفحة الإنجاز
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'teacher' })}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              رفع شاهد جديد
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة / حفظ PDF
            </button>
          </div>
        </div>
      </div>

      {/* Main Institutional Achievement Monograph */}
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-10 space-y-10">
        {/* Institutional Header */}
        <header className="glass-panel rounded-3xl overflow-hidden">
          <div className="px-7 py-8 md:px-10 md:py-10 border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#525856] dark:text-[#9CA8A3]">
                <span>{state.profile.educationDepartment}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#0A4A36] dark:text-[#34D399]">
                  {state.profile.schoolName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{state.profile.stageLabel}</span>
              </div>
              <p className="text-xs font-semibold tracking-wide text-[#A67C2E]">
                ملف الإنجاز المهني الموثق — العام الدراسي {state.profile.academicYear}
              </p>
              <h1 className="font-editorial text-4xl md:text-5xl font-bold text-[#141716] dark:text-[#F1F5F3] leading-tight">
                أ. {teacher.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#525856] dark:text-[#9CA8A3]">
                <span>التخصص: {teacher.specialty}</span>
                <span aria-hidden="true">·</span>
                <span>
                  مستوى المشاركة:{' '}
                  <strong className="text-[#0A4A36] dark:text-[#34D399]">{stats.tierLabel}</strong>
                </span>
              </div>
            </div>

            <div className="shrink-0 text-right md:text-left space-y-1 text-xs text-[#525856] dark:text-[#9CA8A3]">
              <p>تاريخ الانضمام للسجل</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-[#141716] dark:text-[#F1F5F3]">
                {teacher.createdAt}
              </p>
            </div>
          </div>

          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#E3E1D8] dark:divide-[#1E2B27]">
            <div className="p-6">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">إجمالي الشواهد الموثقة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#141716] dark:text-[#F1F5F3] mt-1.5">
                {stats.evidencesCount}
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المؤشرات المغطاة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0A4A36] dark:text-[#34D399] mt-1.5">
                {stats.coveredIndicatorsCount}
                <span className="text-xs font-normal text-[#525856] dark:text-[#9CA8A3] mr-1">
                  / {state.indicators.length}
                </span>
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المجالات المشاركة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#A67C2E] mt-1.5">
                {stats.coveredDomainsCount}
                <span className="text-xs font-normal text-[#525856] dark:text-[#9CA8A3] mr-1">
                  / {state.domains.length}
                </span>
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">آخر تاريخ توثيق</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#141716] dark:text-[#F1F5F3] mt-2.5">
                {stats.lastUploadDate}
              </p>
            </div>
          </div>
        </header>

        {/* 4-Domain Contribution Breakdown */}
        <section className="glass-panel rounded-3xl p-7 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              توزيع مساهمات المعلم عبر مجالات التقويم المدرسي
            </h2>
            <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
              عدد الشواهد الموثقة في كل مجال من المجالات الأربعة وفق إطار هيئة تقويم التعليم والتدريب.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {domainBreakdown.map((item) => {
              const pct = item.count === 0 ? 0 : Math.round((item.count / maxDomainCount) * 100);
              return (
                <div key={item.domainId} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#141716] dark:text-[#F1F5F3]">
                      {item.domainName}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#0A4A36] dark:text-[#34D399] font-semibold">
                      {item.count} شاهد
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F0EFEA] dark:bg-[#1E2B27] overflow-hidden">
                    <div
                      className="h-full bg-[#0A4A36] dark:bg-[#34D399] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Chronological Archive of Evidences */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              أرشيف الشواهد والإنجازات الموثقة
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#525856] dark:text-[#9CA8A3]">
              {evidences.length} شاهد
            </span>
          </div>

          {evidences.length === 0 ? (
            <div className="p-10 glass-panel rounded-3xl text-center space-y-3">
              <FileText className="w-9 h-9 text-[#525856]/40 dark:text-[#9CA8A3]/40 mx-auto" />
              <p className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                لا توجد شواهد موثقة لهذا المعلم حتى الآن
              </p>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] max-w-md mx-auto leading-relaxed">
                بمجرد دخول المعلم عبر بوابة المعلم بالسجل المدني ورفع شواهده لأي مؤشر أداء، ستظهر
                تلقائياً ومصنفة هنا في ملف إنجازه الرسمي.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {evidences.map((ev, index) => {
                const ind = indicatorsWithMeta.find((i) => i.id === ev.indicatorId);
                return (
                  <article
                    key={ev.id}
                    className="p-6 glass-panel rounded-3xl space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#525856] dark:text-[#9CA8A3]">
                          <span className="font-mono tabular-nums text-[#A67C2E] font-semibold">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#0A4A36] dark:text-[#34D399]">
                            {ev.type}
                          </span>
                          {ind && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                                className="font-mono tabular-nums hover:underline cursor-pointer"
                              >
                                المؤشر {ind.code}
                              </button>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ev.executionDate}</span>
                        </div>
                        <h3 className="font-editorial text-xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                          {ev.title}
                        </h3>
                        {ind && (
                          <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
                            {ind.domainName} / {ind.standardName}
                          </p>
                        )}
                      </div>

                      <div className="print:hidden flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F8F8F5] dark:bg-[#0F1614] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:border-[#0A4A36] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة البطاقة
                        </button>
                        {ev.externalUrl && (
                          <a
                            href={ev.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0A4A36] dark:text-[#34D399] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Drive
                          </a>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
                      {ev.summary}
                    </p>

                    {ev.highlights.length > 0 && (
                      <ul className="space-y-1.5 pt-2 border-t border-[#E3E1D8] dark:border-[#1E2B27] text-xs text-[#141716]/90 dark:text-[#E2E8E5]">
                        {ev.highlights.map((hl, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono text-[#A67C2E] tabular-nums">
                              0{i + 1}.
                            </span>
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Official Certification & Print Signature Block */}
        <footer className="glass-panel rounded-3xl p-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
          <div className="space-y-2">
            <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">منسق التميز والجودة المدرسية</p>
            <p className="font-editorial text-xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              {state.profile.excellenceCoordinator}
            </p>
            <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
              {state.profile.schoolName} — {state.profile.academicYear}
            </p>
          </div>
          <div className="space-y-2 sm:text-left">
            <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
              اعتماد مدير {state.profile.schoolName}
            </p>
            <p className="font-editorial text-xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              {state.profile.principalName}
            </p>
            <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
              وثيقة إنجاز إلكترونية صادرة عن بوابة بصمة إنجاز
            </p>
          </div>
        </footer>
      </div>

      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={
          previewEvidence
            ? indicatorsWithMeta.find((i) => i.id === previewEvidence.indicatorId)
            : undefined
        }
        onClose={() => setPreviewEvidence(null)}
      />
    </div>
  );
};
