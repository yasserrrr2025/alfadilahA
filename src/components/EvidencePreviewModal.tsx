import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Maximize2,
  Minimize2,
  Paperclip,
  Printer,
  QrCode,
  User,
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
import { buildSchoolUrl } from '../services/schoolCloudSync';

interface EvidencePreviewModalProps {
  evidence: EvidenceItem | null;
  indicator?: IndicatorWithMeta;
  initiative?: InitiativeWithMeta;
  onClose: () => void;
}

function extractDriveFileId(driveFileId?: string, externalUrl?: string): string | null {
  if (driveFileId && driveFileId.trim()) return driveFileId.trim();
  if (!externalUrl) return null;
  const trimmed = externalUrl.trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/,
    /docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

function isDirectImageUrl(url?: string, fileType?: EvidenceItem['fileType']): boolean {
  if (!url) return false;
  if (/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)) return true;
  if (fileType === 'IMG' && !url.includes('drive.google.com') && !url.includes('docs.google.com')) {
    return true;
  }
  return false;
}

export const EvidencePreviewModal: React.FC<EvidencePreviewModalProps> = ({
  evidence,
  indicator,
  initiative,
  onClose,
}) => {
  const { state, schoolId } = usePortal();
  const [expandedViewer, setExpandedViewer] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const highlights = useMemo(
    () => (Array.isArray(evidence?.highlights) ? evidence.highlights.filter(Boolean) : []),
    [evidence]
  );

  const driveId = useMemo(
    () => extractDriveFileId(evidence?.driveFileId, evidence?.externalUrl),
    [evidence?.driveFileId, evidence?.externalUrl]
  );

  const openExternalHref =
    evidence?.externalUrl || (driveId ? `https://drive.google.com/file/d/${driveId}/view` : '');

  const qrTargetUrl = useMemo(() => {
    if (openExternalHref) return openExternalHref;
    if (indicator) return buildSchoolUrl(schoolId, `#/indicator/${indicator.id}`);
    return buildSchoolUrl(schoolId, '#/evidence');
  }, [openExternalHref, indicator, schoolId]);

  useEffect(() => {
    if (!evidence || !qrTargetUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(qrTargetUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#1D4ED8', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [evidence, qrTargetUrl]);

  useEffect(() => {
    const cleanup = () => document.body.classList.remove('printing-evidence');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  if (!evidence) return null;

  const isInit = isInitiativeEvidence(evidence);
  const reviewStatus = getEvidenceReviewStatus(evidence);

  const previewIframeUrl = driveId
    ? `https://drive.google.com/file/d/${driveId}/preview`
    : evidence.externalUrl && !isDirectImageUrl(evidence.externalUrl, evidence.fileType)
      ? evidence.externalUrl
      : null;

  const directImageUrl =
    !driveId && isDirectImageUrl(evidence.externalUrl, evidence.fileType)
      ? evidence.externalUrl || null
      : null;

  const handlePrintReport = () => {
    document.body.classList.add('printing-evidence');
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const handleDownloadSummary = () => {
    const content = [
      `بوابة بصمة إنجاز — ${state.profile.schoolName}`,
      state.profile.ministryCode ? `الرقم الوزاري: ${state.profile.ministryCode}` : '',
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
      `الملف المرفق: ${evidence.fileName || 'غير مرفق'} (${evidence.fileType} · ${evidence.fileSize})`,
      openExternalHref ? `رابط الملف: ${openExternalHref}` : '',
      indicator ? `المؤشر المرتبط: [${indicator.code}] ${indicator.officialText}` : '',
      ``,
      `الملخص التوثيقي:`,
      evidence.summary,
      ``,
      highlights.length > 0 ? `أبرز النقاط الموثقة:` : '',
      ...highlights.map((h, i) => `${i + 1}. ${h}`),
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(evidence.fileName || evidence.title || 'evidence').replace(/\.[^.]+$/, '')}-تقرير.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return createPortal(
    <div
      className="evidence-modal-root fixed inset-0 z-50 bg-[#050A18]/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-modal-title"
      onClick={onClose}
    >
      <div
        className={`evidence-modal-card w-full ${
          expandedViewer ? 'max-w-6xl' : 'max-w-4xl'
        } glass-modal rounded-3xl overflow-hidden my-auto transition-all duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar (Hidden on Print) */}
        <div className="px-5 sm:px-6 py-4 bg-white/50 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                تقرير ومعاينة الشاهد التوثيقي
              </p>
              <p className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] truncate">
                {evidence.fileName || 'بدون ملف مرفق'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(previewIframeUrl || directImageUrl) && (
              <button
                type="button"
                onClick={() => setExpandedViewer((prev) => !prev)}
                title={expandedViewer ? 'تصغير النافذة' : 'توسيع المعاينة'}
                className="p-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                {expandedViewer ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 Executive Report + Interactive File Viewer */}
        <div
          id="printable-evidence-sheet"
          className="p-5 sm:p-8 space-y-6 max-h-[78vh] overflow-y-auto"
        >
          {/* Official School Report Header Banner */}
          <div className="rounded-2xl bg-gradient-to-l from-[#1D4ED8] to-[#0F2A6B] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print-break-inside-avoid">
            <div className="flex items-center gap-3.5">
              {state.profile.logoDataUrl && (
                <div className="w-14 h-14 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                  <img
                    src={state.profile.logoDataUrl}
                    alt={`شعار ${state.profile.schoolName}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="space-y-1">
                <p className="text-[11px] text-[#2DD4BF] font-semibold">
                  {state.profile.educationDepartment}
                  {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
                </p>
                <p className="font-editorial text-lg sm:text-xl font-bold">
                  {state.profile.schoolName}
                </p>
                <p className="text-xs text-white/85">
                  {state.profile.stageLabel} · العام الدراسي {state.profile.academicYear}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
              <span className="px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold text-[#2DD4BF]">
                {isInit ? 'تقرير توثيق مبادرة مدرسية' : 'تقرير توثيق مؤشر تقويم'}
              </span>
              {indicator && (
                <span className="font-mono text-xs font-semibold text-white/95 tabular-nums">
                  رمز المؤشر: {indicator.code}
                </span>
              )}
              {isInit && (
                <span className="text-xs font-semibold text-white/95">
                  {initiative?.title || evidence.programName}
                </span>
              )}
            </div>
          </div>

          {/* Evidence Title & Status Badges */}
          <div className="space-y-3 print-break-inside-avoid">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-bold">
                {evidence.type}
              </span>
              {reviewStatus === 'معتمد' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  معتمد من مدير المدرسة
                </span>
              ) : reviewStatus === 'يحتاج تحسين' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                  <AlertCircle className="w-3.5 h-3.5" />
                  يحتاج تحسين
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8] font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  قيد المراجعة
                </span>
              )}
            </div>

            <h3
              id="evidence-modal-title"
              className="font-editorial text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F1F5F9] leading-snug"
            >
              {evidence.title}
            </h3>

            {evidence.summary && (
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                {evidence.summary}
              </p>
            )}
          </div>

          {/* Structured Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print-break-inside-avoid">
            <div className="p-3.5 rounded-2xl glass-subtle space-y-1">
              <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                المعلم المنفذ
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {evidence.teacherName}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl glass-subtle space-y-1">
              <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" />
                تاريخ التنفيذ
              </p>
              <p className="text-xs sm:text-sm font-mono font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {evidence.executionDate}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl glass-subtle space-y-1">
              <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                البرنامج / الجهة
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {evidence.programName || evidence.executingEntity}
              </p>
            </div>
          </div>

          {/* Official Indicator Text Box */}
          {indicator && (
            <div className="p-4 rounded-2xl glass-subtle border border-[#1D4ED8]/20 space-y-1 print-break-inside-avoid">
              <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                المجال: {indicator.domainName} · المعيار: {indicator.standardName}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                [{indicator.code}] {indicator.officialText}
              </p>
            </div>
          )}

          {/* Principal Review Note */}
          {evidence.reviewNote && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-1 text-xs print-break-inside-avoid">
              <p className="font-bold text-amber-800 dark:text-amber-300">
                ملاحظة مدير المدرسة {evidence.reviewedAt ? `· ${evidence.reviewedAt}` : ''}
              </p>
              <p className="text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                {evidence.reviewNote}
              </p>
            </div>
          )}

          {/* Highlights */}
          {highlights.length > 0 && (
            <div className="p-5 rounded-2xl glass-subtle space-y-3 print-break-inside-avoid">
              <h4 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                أبرز المخرجات والنقاط الموثقة
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-[#0F172A]/90 dark:text-[#E2E8F0]">
                {highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Official QR Code Verification & File Access Card (Visible on Screen & Crisp in Print!) */}
          <div className="p-5 rounded-2xl border border-[#1D4ED8]/25 bg-[#F0F6FF] dark:bg-[#0F1D3A] flex flex-col sm:flex-row items-center justify-between gap-5 print-break-inside-avoid">
            <div className="space-y-2 text-center sm:text-right flex-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                <QrCode className="w-4 h-4" />
                <span>الباركود الرسمي لاستعراض الملف المرفق</span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {openExternalHref
                  ? 'امسح رمز الاستجابة السريعة (QR Code) بكاميرا الجوال لاستعراض وتحميل وثيقة الشاهد الأصلية مباشرة.'
                  : 'امسح رمز الاستجابة السريعة (QR Code) للتحقق من الشاهد في بوابة المدرسة الرقمية.'}
              </p>
              <p className="text-[11px] font-mono text-[#0F172A] dark:text-[#F1F5F9]">
                الملف: {evidence.fileName || 'توثيق رقمي'} ({evidence.fileType} · {evidence.fileSize})
              </p>
            </div>
            {qrDataUrl && (
              <div className="p-2.5 rounded-2xl bg-white border border-black/10 shadow-xs shrink-0">
                <img
                  src={qrDataUrl}
                  alt="باركود استعراض الشاهد المرفق"
                  className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
                />
              </div>
            )}
          </div>

          {/* Print-Only Official Signature Footer */}
          <div className="hidden print-only-block pt-6 mt-4 border-t border-black/15 items-center justify-between text-xs text-[#0F172A] print-break-inside-avoid">
            <div className="space-y-1">
              <p className="font-bold">المعلم المنفذ</p>
              <p>{evidence.teacherName}</p>
            </div>
            <div className="space-y-1 text-left">
              <p className="font-bold">اعتماد مدير المدرسة</p>
              <p>{state.profile.principalName}</p>
            </div>
          </div>

          {/* Interactive Attached File Browser (Screen Only — Hidden on Print because QR replaces it cleanly!) */}
          <div className="no-print rounded-2xl border border-black/10 dark:border-white/12 overflow-hidden bg-white/70 dark:bg-[#0B1224]/70">
            <div className="px-4 py-3 bg-black/[0.03] dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8] shrink-0" />
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                  تصفح الملف المرفق مباشرة: {evidence.fileName || 'غير مرفق'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 font-mono text-[10px] font-semibold text-[#475569] dark:text-[#94A3B8] shrink-0">
                  {evidence.fileType} · {evidence.fileSize}
                </span>
              </div>
              {openExternalHref && (
                <a
                  href={openExternalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  فتح في نافذة مستقلة
                </a>
              )}
            </div>

            {directImageUrl ? (
              <div className="p-4 flex items-center justify-center bg-black/[0.02] dark:bg-black/25">
                <img
                  src={directImageUrl}
                  alt={evidence.title}
                  className="max-h-[540px] w-auto rounded-xl object-contain shadow-sm"
                />
              </div>
            ) : previewIframeUrl ? (
              <div className="relative w-full bg-white dark:bg-[#081020]">
                <iframe
                  src={previewIframeUrl}
                  title={`معاينة الملف: ${evidence.fileName}`}
                  className={`w-full ${expandedViewer ? 'h-[620px]' : 'h-[480px]'} border-0`}
                  allow="autoplay"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
              </div>
            ) : (
              <div className="p-8 text-center space-y-2">
                <FileText className="w-8 h-8 mx-auto text-[#475569]/50 dark:text-[#94A3B8]/50" />
                <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  هذا الشاهد موثق بالبيانات فقط ولا يحتوي على رابط ملف مرفوع في Google Drive بعد
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                  عند تفعيل «الرفع التلقائي للمعلمين بإيميل المدرسة» من تبويب الربط السحابي، سيُرفع كل
                  ملف PDF أو صورة تلقائياً ويظهر هنا للتصفح المباشر.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Actions Bar (Hidden on Print) */}
        <div className="px-5 sm:px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintReport}
              className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة التقرير المنسّق بالباركود
            </button>
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              تنزيل التقرير النصي
            </button>
            {openExternalHref && (
              <a
                href={openExternalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-glass-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                فتح الملف في Google Drive
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
