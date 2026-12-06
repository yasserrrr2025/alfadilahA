import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { EvidenceItem } from '../types/portal';
import {
  getEvidenceReviewStatus,
  IndicatorWithMeta,
  InitiativeWithMeta,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';

interface EvidencePreviewModalProps {
  evidence: EvidenceItem | null;
  indicator?: IndicatorWithMeta;
  initiative?: InitiativeWithMeta;
  onClose: () => void;
}

export const EvidencePreviewModal: React.FC<EvidencePreviewModalProps> = ({
  evidence,
  indicator,
  initiative,
  onClose,
}) => {
  const { state } = usePortal();

  if (!evidence) return null;

  const isInit = isInitiativeEvidence(evidence);
  const reviewStatus = getEvidenceReviewStatus(evidence);

  const handleDownloadSummary = () => {
    const content = [
      `بوابة بصمة إنجاز — ${state.profile.schoolName}`,
      `=================================================`,
      `مسار الشاهد: ${isInit ? 'مبادرة مدرسية نوعية' : 'مؤشر تقويم مدرسي'}`,
      `عنوان الشاهد: ${evidence.title}`,
      `نوع الشاهد: ${evidence.type}`,
      isInit
        ? `المبادرة المرتبطة: ${initiative?.title || evidence.programName}`
        : `البرنامج / الفعالية: ${evidence.programName}`,
      `المعلم المنفذ: ${evidence.teacherName}`,
      `الجهة المنفذة: ${evidence.executingEntity}`,
      `تاريخ التنفيذ: ${evidence.executionDate}`,
      `حالة النشر: ${evidence.publishStatus}`,
      `حالة الاعتماد الإداري: ${reviewStatus}`,
      evidence.reviewNote ? `ملاحظة مدير المدرسة: ${evidence.reviewNote}` : '',
      `الملف المرفق: ${evidence.fileName} (${evidence.fileType} · ${evidence.fileSize})`,
      evidence.externalUrl ? `رابط Google Drive: ${evidence.externalUrl}` : '',
      indicator ? `المؤشر المرتبط: [${indicator.code}] ${indicator.officialText}` : '',
      ``,
      `الملخص التوثيقي:`,
      evidence.summary,
      ``,
      `أبرز النقاط الموثقة:`,
      ...evidence.highlights.map((h, i) => `${i + 1}. ${h}`),
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${evidence.fileName.replace(/\.[^.]+$/, '')}-توثيق.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050E0B]/65 backdrop-blur-md flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl glass-modal rounded-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399] shrink-0" />
            <span className="text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9] truncate">
              معاينة وثيقة الشاهد · {evidence.fileName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="p-1.5 text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 md:p-10 space-y-8 max-h-[75vh] overflow-y-auto">
          <div className="pb-6 border-b border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                {state.profile.educationDepartment}
              </p>
              <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                {state.profile.schoolName} — {state.profile.stageLabel}
              </p>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                العام الدراسي {state.profile.academicYear}
              </p>
            </div>
            <div className="text-right sm:text-left space-y-1 shrink-0">
              <p className="text-xs text-[#B58732] dark:text-[#E5C17A] font-bold">
                {isInit ? 'بطاقة توثيق شاهد مبادرة' : 'بطاقة توثيق شاهد مؤشر'}
              </p>
              {indicator && (
                <p className="text-xs font-mono tabular-nums text-[#4B5D57] dark:text-[#9CB0A9]">
                  المؤشر {indicator.code}
                </p>
              )}
              {isInit && (
                <p className="text-xs font-semibold text-[#0B5D44] dark:text-[#34D399]">
                  {initiative?.title || evidence.programName}
                </p>
              )}
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
                تاريخ التنفيذ: {evidence.executionDate}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
              <span className="font-semibold text-[#0B5D44] dark:text-[#34D399]">
                {evidence.type}
              </span>
              <span aria-hidden="true">·</span>
              <span>{evidence.programName}</span>
              <span aria-hidden="true">·</span>
              {reviewStatus === 'معتمد' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#0B5D44] dark:text-[#34D399]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  معتمد من المدير
                </span>
              ) : reviewStatus === 'يحتاج تحسين' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  ملاحظة تحسين
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  قيد المراجعة
                </span>
              )}
            </div>
            <h3
              id="evidence-modal-title"
              className="font-editorial text-2xl md:text-3xl font-bold text-[#101A17] dark:text-[#EDF4F1] leading-snug"
            >
              {evidence.title}
            </h3>
            <p className="text-[15px] leading-relaxed text-[#4B5D57] dark:text-[#9CB0A9] max-w-2xl">
              {evidence.summary}
            </p>
          </div>

          {evidence.reviewNote && (
            <div className="p-4 rounded-2xl glass-subtle space-y-1 text-xs">
              <p className="font-bold text-[#B58732] dark:text-[#E5C17A]">
                ملاحظة مدير المدرسة {evidence.reviewedAt ? `· ${evidence.reviewedAt}` : ''}
              </p>
              <p className="text-[#101A17] dark:text-[#EDF4F1] leading-relaxed">
                {evidence.reviewNote}
              </p>
            </div>
          )}

          {evidence.highlights.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                أبرز المخرجات والنقاط الموثقة
              </h4>
              <ul className="space-y-2.5 text-sm text-[#101A17]/90 dark:text-[#E2ECE8]">
                {evidence.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[#B58732] dark:text-[#E5C17A] tabular-nums mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-6 border-t border-black/8 dark:border-white/10 text-sm">
            <div>
              <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المعلم المنفذ</dt>
              <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                {evidence.teacherName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">الجهة المنفذة</dt>
              <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                {evidence.executingEntity}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">الملف المرفق</dt>
              <dd className="font-mono text-xs text-[#101A17] dark:text-[#EDF4F1] mt-1">
                {evidence.fileName} ({evidence.fileType} · {evidence.fileSize})
              </dd>
            </div>
            {indicator && (
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المجال والمعيار المرتبط</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {indicator.domainName} / {indicator.standardName}
                </dd>
              </div>
            )}
            {initiative && (
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المبادرة والمجال المرتبط</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {initiative.title} ({initiative.domainName})
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="px-6 py-4 bg-white/35 dark:bg-white/[0.02] border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              تنزيل بطاقة الشاهد
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة
            </button>
            {evidence.externalUrl && (
              <a
                href={evidence.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] hover:underline whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                فتح في Google Drive
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
