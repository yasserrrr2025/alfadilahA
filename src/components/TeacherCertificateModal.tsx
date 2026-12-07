import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Award, Check, Copy, Printer, X } from 'lucide-react';
import { TeacherStats, usePortal } from '../context/PortalContext';
import { buildSchoolUrl } from '../services/schoolCloudSync';

interface TeacherCertificateModalProps {
  stats: TeacherStats | null;
  onClose: () => void;
}

export const TeacherCertificateModal: React.FC<TeacherCertificateModalProps> = ({
  stats,
  onClose,
}) => {
  const { state, schoolId, initiativesWithMeta } = usePortal();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const portfolioUrl = stats
    ? buildSchoolUrl(schoolId, `#/teacher-portfolio/${encodeURIComponent(stats.teacher.id)}`)
    : '';

  useEffect(() => {
    if (!portfolioUrl) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(portfolioUrl, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1D4ED8',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [portfolioUrl]);

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('printing-certificate');
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  if (!stats) return null;

  const { teacher } = stats;
  const issueDate = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const contributedInitiatives = initiativesWithMeta
    .filter((init) =>
      stats.initiativeEvidences.some((ev) => ev.initiativeId === init.id)
    )
    .slice(0, 3);

  const handlePrintCertificate = () => {
    document.body.classList.add('printing-certificate');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-certificate');
      }, 400);
    }, 60);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(portfolioUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  return createPortal(
    <div
      className="certificate-modal-root fixed inset-0 z-50 bg-[#050A18]/70 backdrop-blur-md flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-modal-heading"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl glass-modal rounded-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Toolbar (hidden on print) */}
        <div className="no-print px-6 py-4 bg-white/40 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
            <h2
              id="certificate-modal-heading"
              className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              معاينة شهادة الشكر والتقدير — {teacher.name}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  تم نسخ رابط التحقق
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  نسخ رابط التحقق
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePrintCertificate}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة / حفظ الشهادة PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة الشهادة"
              className="p-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Certificate Sheet */}
        <div className="p-5 md:p-8 bg-[#EDF3F0] dark:bg-[#091411] overflow-y-auto max-h-[82vh] certificate-print-wrapper">
          <div
            id="printable-certificate-sheet"
            className="bg-white text-[#0F172A] rounded-2xl p-6 sm:p-10 md:p-12 border-2 border-[#1D4ED8] shadow-xl relative overflow-hidden"
          >
            {/* Inner Architectural Hairline Brass Frame */}
            <div className="border border-[#0D9488]/65 rounded-xl p-6 sm:p-9 md:p-10 space-y-8 relative">
              {/* Top Institutional Header */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-[#E3E7E5]">
                <div className="text-center sm:text-right space-y-1">
                  <p className="text-xs font-semibold text-[#475569]">
                    المملكة العربية السعودية · {state.profile.educationDepartment}
                    {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
                  </p>
                  <p className="font-editorial text-lg font-bold text-[#1D4ED8]">
                    {state.profile.schoolName}
                  </p>
                  <p className="text-xs text-[#475569]">{state.profile.stageLabel}</p>
                </div>

                <div className="flex flex-col items-center">
                  {state.profile.logoDataUrl ? (
                    <div className="w-16 h-16 rounded-2xl bg-white border border-[#1D4ED8]/20 p-1.5 flex items-center justify-center shadow-xs">
                      <img
                        src={state.profile.logoDataUrl}
                        alt={`شعار ${state.profile.schoolName}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8]/10 border border-[#1D4ED8]/25 flex items-center justify-center text-[#1D4ED8]">
                      <Award className="w-6 h-6" />
                    </div>
                  )}
                  <span className="text-[11px] font-semibold text-[#0D9488] mt-1.5">
                    بوابة بصمة إنجاز
                  </span>
                </div>

                <div className="text-center sm:text-left space-y-1">
                  <p className="text-xs text-[#475569]">العام الدراسي</p>
                  <p className="text-sm font-bold text-[#0F172A] tabular-nums">
                    {state.profile.academicYear}
                  </p>
                  <p className="text-xs text-[#475569] tabular-nums">التاريخ: {issueDate}</p>
                </div>
              </div>

              {/* Certificate Main Body */}
              <div className="text-center space-y-5 py-2">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0D9488]">
                    تقديراً للجهود الميدانية والإسهام الفاعل في مسيرة التميز المدرسي
                  </p>
                  <h3 className="font-editorial text-3xl sm:text-4xl font-bold text-[#1D4ED8]">
                    شهادة شكر وتقدير
                  </h3>
                  <div className="w-24 h-0.5 bg-[#0D9488]/70 mx-auto mt-3" />
                </div>

                <p className="text-sm sm:text-base text-[#475569] max-w-2xl mx-auto leading-relaxed">
                  تتقدم إدارة <strong className="text-[#0F172A]">{state.profile.schoolName}</strong>{' '}
                  بجزيل الشكر ووافر التقدير إلى الأستاذ الفاضل:
                </p>

                <div className="py-2 space-y-1">
                  <p className="font-editorial text-2xl sm:text-3xl font-bold text-[#0F172A]">
                    أ. {teacher.name}
                  </p>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    تخصص {teacher.specialty || 'تعليم عام'} <span aria-hidden="true">·</span>{' '}
                    <span className="font-semibold text-[#1D4ED8]">{stats.tierLabel}</span>
                  </p>
                </div>

                <p className="text-sm sm:text-[15px] text-[#0F172A]/90 max-w-2xl mx-auto leading-loose">
                  وذلك نظير عطائه المتميز ومشاركته الإيجابية في توثيق شواهد مؤشرات التقويم
                  المدرسي وتفعيل المبادرات النوعية، بما يسهم في الارتقاء بنواتج التعلم وجودة
                  البيئة التعليمية. سائلين الله له دوام التوفيق والسداد.
                </p>

                {/* Verified Quantitative Summary Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto pt-4">
                  <div className="p-3.5 rounded-xl bg-[#F5F8F6] border border-[#E2EAE6]">
                    <p className="text-[11px] text-[#475569]">إجمالي الشواهد</p>
                    <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                      {stats.evidencesCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F8F6] border border-[#E2EAE6]">
                    <p className="text-[11px] text-[#475569]">شواهد المؤشرات</p>
                    <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                      {stats.indicatorEvidencesCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F8F6] border border-[#E2EAE6]">
                    <p className="text-[11px] text-[#475569]">شواهد المبادرات</p>
                    <p className="font-mono text-2xl font-bold text-[#0D9488] tabular-nums mt-1">
                      {stats.initiativeEvidencesCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5F8F6] border border-[#E2EAE6]">
                    <p className="text-[11px] text-[#475569]">المعتمدة إدارياً</p>
                    <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                      {stats.approvedEvidencesCount}
                    </p>
                  </div>
                </div>

                {contributedInitiatives.length > 0 && (
                  <p className="text-xs text-[#475569] max-w-2xl mx-auto pt-1">
                    أبرز المبادرات المشارك بها:{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {contributedInitiatives.map((i) => i.title).join(' · ')}
                    </span>
                  </p>
                )}
              </div>

              {/* Signatures & QR Verification Footer */}
              <div className="pt-6 border-t border-[#E3E7E5] grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
                <div className="text-center space-y-1.5">
                  <p className="text-xs text-[#475569]">منسق التميز والجودة</p>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {state.profile.excellenceCoordinator}
                  </p>
                  <div className="w-28 h-px bg-[#CBD5D0] mx-auto pt-4" />
                </div>

                <div className="flex flex-col items-center justify-center gap-1.5">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`رمز التحقق الرقمي لملف إنجاز ${teacher.name}`}
                      className="w-24 h-24 rounded-lg border border-[#E2EAE6] p-1 bg-white"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-lg border border-[#E2EAE6] flex items-center justify-center text-[10px] text-[#475569]">
                      QR
                    </div>
                  )}
                  <p className="text-[10px] text-[#475569]">
                    امسح للتحقق من ملف الإنجاز الرقمي
                  </p>
                </div>

                <div className="text-center space-y-1.5">
                  <p className="text-xs text-[#475569]">مدير المدرسة</p>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {state.profile.principalName}
                  </p>
                  <div className="w-28 h-px bg-[#CBD5D0] mx-auto pt-4" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
