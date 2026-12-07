import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Award, CheckCircle2, FileText, Printer, QrCode, X } from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';
import { buildSchoolUrl } from '../services/schoolCloudSync';

interface SchoolAccreditationDossierModalProps {
  open: boolean;
  onClose: () => void;
}

export const SchoolAccreditationDossierModal: React.FC<SchoolAccreditationDossierModalProps> = ({
  open,
  onClose,
}) => {
  const { state, schoolId, summary, indicatorsWithMeta } = usePortal();
  const [onlyApproved, setOnlyApproved] = useState(false);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [generatingQr, setGeneratingQr] = useState(false);

  const indicatorById = useMemo(
    () => new Map(indicatorsWithMeta.map((i) => [i.id, i])),
    [indicatorsWithMeta]
  );

  const targetEvidences = useMemo(() => {
    return state.evidences.filter((ev) => {
      if (ev.publishStatus !== 'منشور') return false;
      if (onlyApproved && getEvidenceReviewStatus(ev) !== 'معتمد') return false;
      return true;
    });
  }, [state.evidences, onlyApproved]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGeneratingQr(true);

    const buildAll = async () => {
      const next: Record<string, string> = {};
      for (const ev of targetEvidences) {
        const url =
          ev.externalUrl ||
          (ev.driveFileId ? `https://drive.google.com/file/d/${ev.driveFileId}/view` : '') ||
          (ev.indicatorId
            ? buildSchoolUrl(schoolId, `#/indicator/${ev.indicatorId}`)
            : buildSchoolUrl(schoolId, '#/evidence'));
        try {
          next[ev.id] = await QRCode.toDataURL(url, {
            width: 150,
            margin: 1,
            color: { dark: '#0F2A6B', light: '#FFFFFF' },
          });
        } catch {
          // ignore individual QR error
        }
      }
      if (!cancelled) {
        setQrMap(next);
        setGeneratingQr(false);
      }
    };

    void buildAll();
    return () => {
      cancelled = true;
    };
  }, [open, targetEvidences, schoolId]);

  useEffect(() => {
    const cleanup = () => document.body.classList.remove('printing-dossier');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  if (!open) return null;

  const issueDate = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrintDossier = () => {
    document.body.classList.add('printing-dossier');
    setTimeout(() => window.print(), 80);
  };

  return createPortal(
    <div
      className="dossier-modal-root fixed inset-0 z-50 bg-[#050A18]/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="ملف الاعتماد المدرسي الشامل"
      onClick={onClose}
    >
      <div
        className="dossier-modal-card w-full max-w-5xl glass-modal rounded-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar (Hidden on Print) */}
        <div className="no-print px-6 py-4 bg-white/55 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                ملف الاعتماد المدرسي الشامل (A4 بالباركود)
              </h2>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                جاهز للتسليم لفريق التقويم الخارجي — {targetEvidences.length} شاهد موثق
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-xl glass-subtle text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setOnlyApproved(false)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  !onlyApproved
                    ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                جميع الشواهد ({summary.publishedEvidencesCount})
              </button>
              <button
                type="button"
                onClick={() => setOnlyApproved(true)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  onlyApproved
                    ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                المعتمدة فقط ({summary.approvedEvidencesCount})
              </button>
            </div>

            <button
              type="button"
              disabled={generatingQr}
              onClick={handlePrintDossier}
              className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl disabled:opacity-60 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {generatingQr ? 'جاري توليد الباركود...' : 'طباعة / حفظ الملف PDF'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 School Accreditation Dossier */}
        <div
          id="printable-dossier-sheet"
          className="p-6 sm:p-10 space-y-8 max-h-[80vh] overflow-y-auto bg-white text-[#0F172A]"
        >
          {/* Official Header */}
          <div className="rounded-2xl bg-gradient-to-l from-[#1D4ED8] to-[#0F2A6B] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print-break-inside-avoid">
            <div className="flex items-center gap-4">
              {state.profile.logoDataUrl && (
                <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src={state.profile.logoDataUrl}
                    alt={`شعار ${state.profile.schoolName}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#5EEAD4]">
                  المملكة العربية السعودية · {state.profile.educationDepartment}
                  {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-extrabold">
                  ملف الاعتماد والتميز المدرسي الشامل
                </h1>
                <p className="text-xs text-white/85">
                  {state.profile.schoolName} · {state.profile.stageLabel} · العام الدراسي{' '}
                  {state.profile.academicYear}
                </p>
              </div>
            </div>
            <div className="text-right sm:text-left text-xs space-y-1 shrink-0">
              <p className="font-bold text-[#5EEAD4]">تاريخ الإصدار</p>
              <p>{issueDate}</p>
              <p className="text-white/80">مدير المدرسة: {state.profile.principalName}</p>
            </div>
          </div>

          {/* Executive KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print-break-inside-avoid">
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
              <p className="text-[11px] font-semibold text-[#475569]">اكتمال المؤشرات</p>
              <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">
                {summary.completionRate}%
              </p>
              <p className="text-[11px] text-[#475569]">
                {summary.completedIndicators} / {summary.indicatorsCount} مؤشر
              </p>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
              <p className="text-[11px] font-semibold text-[#475569]">الشواهد الموثقة</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {summary.publishedEvidencesCount}
              </p>
              <p className="text-[11px] text-[#0D9488] font-semibold">
                معتمد: {summary.approvedEvidencesCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
              <p className="text-[11px] font-semibold text-[#475569]">مشاركة المعلمين</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {summary.teacherParticipationRate}%
              </p>
              <p className="text-[11px] text-[#475569]">
                {summary.activeTeachersCount} من {summary.teachersCount} معلم
              </p>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
              <p className="text-[11px] font-semibold text-[#475569]">المبادرات النوعية</p>
              <p className="font-mono text-2xl font-bold text-[#0D9488] tabular-nums">
                {summary.initiativesCount}
              </p>
              <p className="text-[11px] text-[#475569]">مبادرات مدرسية منشورة</p>
            </div>
          </div>

          {/* 4 ETEC Domains Table */}
          <div className="space-y-3 print-break-inside-avoid">
            <h3 className="font-editorial text-lg font-bold text-[#0F172A] border-r-4 border-[#1D4ED8] pr-3">
              أولاً: ملخص مجالات التقويم المدرسي الأربعة
            </h3>
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-[#475569] border-b border-slate-200">
                    <th className="py-3 px-4">المجال</th>
                    <th className="py-3 px-4 text-center">المعايير</th>
                    <th className="py-3 px-4 text-center">المؤشرات المكتملة</th>
                    <th className="py-3 px-4 text-center">الشواهد</th>
                    <th className="py-3 px-4 text-center">نسبة الاكتمال</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {summary.domainMetrics.map((dm) => (
                    <tr key={dm.domain.id}>
                      <td className="py-3 px-4 font-bold text-[#0F172A]">{dm.domain.name}</td>
                      <td className="py-3 px-4 text-center font-mono">{dm.standardsCount}</td>
                      <td className="py-3 px-4 text-center font-mono">
                        {dm.completedIndicators} / {dm.indicatorsCount}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{dm.evidencesCount}</td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-[#1D4ED8]">
                        {dm.completionRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Evidences Registry with Individual Scannable QR Codes */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-editorial text-lg font-bold text-[#0F172A] border-r-4 border-[#0D9488] pr-3">
                ثانياً: سجل الشواهد الموثقة (مع باركود مباشر لكل شاهد)
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569]">
                <QrCode className="w-3.5 h-3.5 text-[#1D4ED8]" />
                امسح أي باركود لاستعراض الملف الأصلي
              </span>
            </div>

            {targetEvidences.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-[#475569]">
                لا توجد شواهد مطابقة للفلتر المحدد حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {targetEvidences.map((ev) => {
                  const ind = ev.indicatorId ? indicatorById.get(ev.indicatorId) : undefined;
                  const status = getEvidenceReviewStatus(ev);
                  const isInit = isInitiativeEvidence(ev);
                  return (
                    <div
                      key={ev.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 flex items-center justify-between gap-4 print-break-inside-avoid"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                          <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 text-[#1D4ED8] font-mono">
                            {isInit ? 'مبادرة' : `مؤشر ${ind?.code || '—'}`}
                          </span>
                          {status === 'معتمد' && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              معتمد
                            </span>
                          )}
                          <span className="font-mono text-[#475569]">{ev.executionDate}</span>
                        </div>
                        <p className="text-sm font-bold text-[#0F172A] leading-snug line-clamp-2">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-[#475569] truncate">
                          المعلم: {ev.teacherName} · {ev.type}
                        </p>
                        <p className="text-[10px] font-mono text-[#475569] truncate">
                          {ev.fileName}
                        </p>
                      </div>

                      {qrMap[ev.id] && (
                        <div className="p-1.5 rounded-xl bg-white border border-slate-200 shrink-0 text-center">
                          <img
                            src={qrMap[ev.id]}
                            alt={`باركود ${ev.title}`}
                            className="w-20 h-20 object-contain"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Official Signature Footer */}
          <div className="pt-6 mt-6 border-t border-slate-300 grid grid-cols-2 gap-6 text-center text-xs print-break-inside-avoid">
            <div className="space-y-2">
              <p className="font-bold text-[#475569]">منسق التميز والجودة</p>
              <p className="font-bold text-[#0F172A]">{state.profile.excellenceCoordinator}</p>
              <div className="w-36 h-px bg-slate-300 mx-auto pt-6" />
            </div>
            <div className="space-y-2">
              <p className="font-bold text-[#475569]">اعتماد مدير المدرسة</p>
              <p className="font-bold text-[#0F172A]">{state.profile.principalName}</p>
              <div className="w-36 h-px bg-slate-300 mx-auto pt-6" />
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
