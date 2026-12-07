import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Printer,
  Upload,
} from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';
import { EvidenceItem, PortalRoute } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { TeacherCertificateModal } from './TeacherCertificateModal';

interface TeacherPortfolioViewProps {
  teacherId: string;
  onNavigate: (route: PortalRoute) => void;
}

export const TeacherPortfolioView: React.FC<TeacherPortfolioViewProps> = ({
  teacherId,
  onNavigate,
}) => {
  const { state, getTeacherStatsById, indicatorsWithMeta, initiativesWithMeta } = usePortal();
  const [copied, setCopied] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);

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
        <Award className="w-10 h-10 text-[#475569]/40 dark:text-[#94A3B8]/40 mx-auto" />
        <h1 className="font-editorial text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          صفحة إنجاز المعلم غير متوفرة
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed">
          لم يتم العثور على سجل لهذا المعلم في قائمة {state.profile.schoolName}، ربما تم حذفه أو أن
          الرابط غير مكتمل.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'reports' })}
            className="btn-glass-primary px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
          >
            استعراض تقارير المدرسة
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="btn-glass-secondary px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
          >
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const { teacher, indicatorEvidences, initiativeEvidences, domainBreakdown } = stats;
  const maxDomainCount = Math.max(1, ...domainBreakdown.map((d) => d.count));

  const renderReviewStatus = (ev: EvidenceItem) => {
    const status = getEvidenceReviewStatus(ev);
    if (status === 'معتمد') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          معتمد من المدير
        </span>
      );
    }
    if (status === 'يحتاج تحسين') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
          <AlertCircle className="w-3.5 h-3.5" />
          ملاحظة تحسين
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[#475569] dark:text-[#94A3B8]">
        <Clock className="w-3.5 h-3.5" />
        قيد المراجعة
      </span>
    );
  };

  return (
    <div className="pb-20">
      {/* Top Action Bar (hidden when printing) */}
      <div className="print:hidden max-w-5xl mx-auto px-5 sm:px-8 pt-6">
        <div className="glass-subtle rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'reports' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى التقارير والإحصائيات
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCertificate(true)}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              شهادة شكر وتقدير (QR)
            </button>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  نسخ رابط الإنجاز
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'teacher' })}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              رفع شاهد جديد
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة الملف
            </button>
          </div>
        </div>
      </div>

      {/* Main Institutional Achievement Monograph */}
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-10 space-y-10">
        {/* Institutional Header */}
        <header className="glass-panel rounded-3xl overflow-hidden">
          <div className="px-7 py-8 md:px-10 md:py-10 border-b border-black/8 dark:border-white/10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <span>{state.profile.educationDepartment}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                  {state.profile.schoolName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{state.profile.stageLabel}</span>
              </div>
              <p className="text-xs font-semibold tracking-wide text-[#0D9488] dark:text-[#2DD4BF]">
                ملف الإنجاز المهني الموثق — العام الدراسي {state.profile.academicYear}
              </p>
              <h1 className="font-editorial text-4xl md:text-5xl font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                أ. {teacher.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#475569] dark:text-[#94A3B8]">
                <span>التخصص: {teacher.specialty}</span>
                <span aria-hidden="true">·</span>
                <span>
                  مستوى التميز:{' '}
                  <strong className="text-[#1D4ED8] dark:text-[#38BDF8]">{stats.tierLabel}</strong>
                </span>
              </div>
            </div>

            <div className="shrink-0 text-right md:text-left space-y-1 text-xs text-[#475569] dark:text-[#94A3B8]">
              <p>تاريخ الانضمام للسجل</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {teacher.createdAt}
              </p>
            </div>
          </div>

          {/* 4-Column Independent KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-black/8 dark:divide-white/10">
            <div className="p-6">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي الشواهد الموثقة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] mt-1.5">
                {stats.evidencesCount}
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">شواهد المؤشرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#38BDF8] mt-1.5">
                {stats.indicatorEvidencesCount}
                <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] mr-1">
                  ({stats.coveredIndicatorsCount} مؤشر)
                </span>
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">شواهد المبادرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#2DD4BF] mt-1.5">
                {stats.initiativeEvidencesCount}
                <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] mr-1">
                  ({stats.coveredInitiativesCount} مبادرة)
                </span>
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">المعتمدة من المدير</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#38BDF8] mt-1.5">
                {stats.approvedEvidencesCount}
              </p>
            </div>
          </div>
        </header>

        {/* 4-Domain Contribution Breakdown */}
        <section className="glass-panel rounded-3xl p-7 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              توزيع مساهمات المعلم عبر مجالات التميز المدرسي
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              توزيع الشواهد (المؤشرات والمبادرات) حسب المجالات الأربعة وفق إطار التقويم المدرسي.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {domainBreakdown.map((item) => {
              const pct = item.count === 0 ? 0 : Math.round((item.count / maxDomainCount) * 100);
              return (
                <div key={item.domainId} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.domainName}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#38BDF8] font-semibold">
                      {item.count} شاهد
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] dark:bg-[#38BDF8] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 1: School Initiatives Contributions (Independent) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                مسار مستقل عن المؤشرات
              </p>
              <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                مساهمات وشواهد المبادرات المدرسية
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
              {initiativeEvidences.length} شاهد
            </span>
          </div>

          {initiativeEvidences.length === 0 ? (
            <div className="p-8 glass-panel rounded-3xl text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                لا توجد شواهد مرفوعة للمبادرات المدرسية حتى الآن
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                تظهر هنا جميع شواهد المشاركة الميدانية للمعلم في المبادرات النوعية لثانوية الفضيلة
                الأولى.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {initiativeEvidences.map((ev, index) => {
                const init = ev.initiativeId
                  ? initiativesWithMeta.find((i) => i.id === ev.initiativeId)
                  : undefined;
                return (
                  <article
                    key={ev.id}
                    className="p-6 glass-panel rounded-3xl space-y-4 print-break-inside-avoid"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                          <span className="font-mono tabular-nums text-[#0D9488] dark:text-[#2DD4BF] font-semibold">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          {init ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ view: 'initiatives', initiativeId: init.id })
                              }
                              className="font-semibold text-[#0D9488] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                            >
                              {init.title}
                            </button>
                          ) : (
                            <span className="font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                              {ev.programName}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ev.executionDate}</span>
                          <span aria-hidden="true">·</span>
                          {renderReviewStatus(ev)}
                        </div>
                        <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {ev.title}
                        </h3>
                      </div>

                      <div className="print:hidden flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="btn-glass-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة البطاقة
                        </button>
                        {ev.externalUrl && (
                          <a
                            href={ev.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Drive
                          </a>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                      {ev.summary}
                    </p>

                    {ev.reviewNote && (
                      <div className="p-3.5 rounded-xl glass-subtle text-xs">
                        <span className="font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                          ملاحظة مدير المدرسة:{' '}
                        </span>
                        <span className="text-[#0F172A] dark:text-[#F1F5F9]">{ev.reviewNote}</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Evaluation Indicators Evidences (Independent) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                التقويم والاعتماد المدرسي
              </p>
              <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                شواهد مؤشرات التقويم المدرسي
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
              {indicatorEvidences.length} شاهد
            </span>
          </div>

          {indicatorEvidences.length === 0 ? (
            <div className="p-10 glass-panel rounded-3xl text-center space-y-3">
              <FileText className="w-9 h-9 text-[#475569]/40 dark:text-[#94A3B8]/40 mx-auto" />
              <p className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                لا توجد شواهد مؤشرات موثقة لهذا المعلم حتى الآن
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                بمجرد دخول المعلم عبر بوابة المعلم بالسجل المدني ورفع شواهده لأي مؤشر أداء، ستظهر
                تلقائياً ومصنفة هنا في ملف إنجازه الرسمي.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {indicatorEvidences.map((ev, index) => {
                const ind = indicatorsWithMeta.find((i) => i.id === ev.indicatorId);
                return (
                  <article
                    key={ev.id}
                    className="p-6 glass-panel rounded-3xl space-y-4 print-break-inside-avoid"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                          <span className="font-mono tabular-nums text-[#0D9488] dark:text-[#2DD4BF] font-semibold">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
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
                          <span aria-hidden="true">·</span>
                          {renderReviewStatus(ev)}
                        </div>
                        <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {ev.title}
                        </h3>
                        {ind && (
                          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                            {ind.domainName} / {ind.standardName}
                          </p>
                        )}
                      </div>

                      <div className="print:hidden flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="btn-glass-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة البطاقة
                        </button>
                        {ev.externalUrl && (
                          <a
                            href={ev.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Drive
                          </a>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                      {ev.summary}
                    </p>

                    {ev.reviewNote && (
                      <div className="p-3.5 rounded-xl glass-subtle text-xs">
                        <span className="font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                          ملاحظة مدير المدرسة:{' '}
                        </span>
                        <span className="text-[#0F172A] dark:text-[#F1F5F9]">{ev.reviewNote}</span>
                      </div>
                    )}

                    {ev.highlights.length > 0 && (
                      <ul className="space-y-1.5 pt-2 border-t border-black/8 dark:border-white/10 text-xs text-[#0F172A]/90 dark:text-[#E2E8F0]">
                        {ev.highlights.map((hl, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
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
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              منسق التميز والجودة المدرسية
            </p>
            <p className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {state.profile.excellenceCoordinator}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {state.profile.schoolName} — {state.profile.academicYear}
            </p>
          </div>
          <div className="space-y-2 sm:text-left">
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              اعتماد مدير {state.profile.schoolName}
            </p>
            <p className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {state.profile.principalName}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              وثيقة إنجاز إلكترونية صادرة عن بوابة بصمة إنجاز
            </p>
          </div>
        </footer>
      </div>

      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={
          previewEvidence && !isInitiativeEvidence(previewEvidence)
            ? indicatorsWithMeta.find((i) => i.id === previewEvidence.indicatorId)
            : undefined
        }
        initiative={
          previewEvidence && isInitiativeEvidence(previewEvidence) && previewEvidence.initiativeId
            ? initiativesWithMeta.find((i) => i.id === previewEvidence.initiativeId)
            : undefined
        }
        onClose={() => setPreviewEvidence(null)}
      />

      <TeacherCertificateModal
        stats={showCertificate ? stats : null}
        onClose={() => setShowCertificate(false)}
      />
    </div>
  );
};
