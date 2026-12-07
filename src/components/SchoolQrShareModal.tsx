import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  Printer,
  QrCode,
  Send,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { buildSchoolUrl } from '../services/schoolCloudSync';

interface SchoolQrShareModalProps {
  open: boolean;
  onClose: () => void;
}

export const SchoolQrShareModal: React.FC<SchoolQrShareModalProps> = ({ open, onClose }) => {
  const { state, schoolId, teacherStatsList } = usePortal();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedMsg, setCopiedMsg] = useState<'invite' | 'remind' | null>(null);

  const teacherUrl = useMemo(() => buildSchoolUrl(schoolId, '#/teacher'), [schoolId]);
  const nonParticipating = useMemo(
    () => teacherStatsList.filter((ts) => ts.evidencesCount === 0),
    [teacherStatsList]
  );

  useEffect(() => {
    if (!open || !teacherUrl) return;
    let cancelled = false;
    QRCode.toDataURL(teacherUrl, {
      width: 340,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0F2A6B', light: '#FFFFFF' },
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
  }, [open, teacherUrl]);

  useEffect(() => {
    const cleanup = () => document.body.classList.remove('printing-qr-poster');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  if (!open) return null;

  const inviteText = [
    `السلام عليكم ورحمة الله وبركاته،`,
    `زملائي معلمي ${state.profile.schoolName} الكرام 🌟`,
    ``,
    `نأمل منكم الدخول إلى بوابة «بصمة إنجاز» للتميز المدرسي لرفع شواهد الأداء والمبادرات الخاصة بكم عبر الرابط المخصص لمدرستنا:`,
    teacherUrl,
    ``,
    `📌 طريقة الدخول:`,
    `1️⃣ اضغط على الرابط أعلاه`,
    `2️⃣ أدخل رقم السجل المدني الخاص بك`,
    `3️⃣ اختر المؤشر أو المبادرة وارفع الشاهد مباشرة`,
    ``,
    `مع خالص الشكر والتقدير،`,
    `إدارة ${state.profile.schoolName}`,
  ].join('\n');

  const reminderText = [
    `تذكير ودي لزملائنا معلمي ${state.profile.schoolName} 🌷`,
    `نذكّركم بأهمية رفع شواهد التميز المدرسي قبل موعد المراجعة عبر بوابة المعلمين المخصصة لمدرستنا:`,
    teacherUrl,
    ``,
    `الدخول مباشر برقم السجل المدني فقط، وفور اعتماد أول شاهد ستُصدر لك شهادة شكر وتقدير إلكترونية معتمدة.`,
    `شكراً لتعاونكم وجهودكم المتميزة 🌟`,
  ].join('\n');

  const handleCopyText = async (text: string, key: 'invite' | 'remind') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(key);
      setTimeout(() => setCopiedMsg(null), 2400);
    } catch {
      // ignore
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR-معلمي-${schoolId}.png`;
    a.click();
  };

  const handlePrintPoster = () => {
    document.body.classList.add('printing-qr-poster');
    setTimeout(() => window.print(), 60);
  };

  return createPortal(
    <div
      className="qr-poster-modal-root fixed inset-0 z-50 bg-[#050A18]/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="بطاقة QR ومشاركة واتساب للمعلمين"
      onClick={onClose}
    >
      <div
        className="qr-poster-modal-card w-full max-w-4xl glass-modal rounded-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="no-print px-6 py-4 bg-white/50 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                بطاقة QR ومشاركة واتساب للمعلمين
              </h2>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                جاهزة للطباعة في غرفة المعلمين أو الإرسال الفوري في قروب المدرسة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-7 max-h-[80vh] overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Printable QR Poster Card */}
          <div
            id="printable-qr-poster"
            className="lg:col-span-6 bg-white text-[#0F172A] rounded-3xl border-2 border-[#1D4ED8]/25 shadow-lg overflow-hidden"
          >
            <div className="bg-gradient-to-l from-[#1D4ED8] to-[#0F2A6B] text-white p-6 text-center space-y-2">
              {state.profile.logoDataUrl && (
                <div className="w-16 h-16 mx-auto rounded-2xl bg-white p-1.5 shadow-sm flex items-center justify-center">
                  <img
                    src={state.profile.logoDataUrl}
                    alt={`شعار ${state.profile.schoolName}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <p className="text-[11px] font-semibold text-[#5EEAD4]">
                {state.profile.educationDepartment}
                {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
              </p>
              <h3 className="font-editorial text-xl font-extrabold">{state.profile.schoolName}</h3>
              <p className="text-xs text-white/85">بوابة المعلمين لرفع شواهد التميز والمبادرات</p>
            </div>

            <div className="p-6 text-center space-y-5">
              {qrDataUrl && (
                <div className="inline-block p-3 rounded-2xl border-2 border-[#1D4ED8]/20 bg-white shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt="باركود دخول المعلمين"
                    className="w-52 h-52 object-contain mx-auto"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <p className="font-editorial text-base font-bold text-[#1D4ED8]">
                  امسح الباركود بكاميرا الجوال للدخول المباشر
                </p>
                <p className="text-xs text-[#475569] leading-relaxed">
                  1. امسح الرمز &nbsp;←&nbsp; 2. أدخل السجل المدني &nbsp;←&nbsp; 3. ارفع شواهدك
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 text-[11px] text-[#475569]">
                منصة «بصمة إنجاز» · العام الدراسي {state.profile.academicYear}
              </div>
            </div>
          </div>

          {/* WhatsApp & Sharing Controls (Screen Only) */}
          <div className="no-print lg:col-span-6 space-y-4">
            {/* Poster Actions */}
            <div className="glass-subtle rounded-2xl p-4 space-y-3">
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                طباعة أو حفظ بطاقة الباركود
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePrintPoster}
                  className="btn-glass-primary inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  طباعة البطاقة (A4)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="btn-glass-secondary inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  تنزيل صورة QR
                </button>
              </div>
            </div>

            {/* WhatsApp Group Invite */}
            <div className="glass-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                <MessageCircle className="w-4 h-4" />
                إرسال دعوة جاهزة لقروب واتساب المدرسة
              </div>
              <pre className="p-3 rounded-xl glass-input text-[11px] font-sans whitespace-pre-wrap leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] max-h-40 overflow-y-auto">
                {inviteText}
              </pre>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass-gold inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-xl"
                >
                  <Send className="w-3.5 h-3.5" />
                  إرسال عبر واتساب
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyText(inviteText, 'invite')}
                  className="btn-glass-secondary inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
                >
                  {copiedMsg === 'invite' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedMsg === 'invite' ? 'تم نسخ الرسالة' : 'نسخ نص الرسالة'}
                </button>
              </div>
            </div>

            {/* Non-Participating Teachers Reminder */}
            <div className="glass-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  <Users className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  تذكير المعلمين غير المشاركين بعد
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {nonParticipating.length} معلم
                </span>
              </div>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                أرسل رسالة تذكير مهذّبة عبر واتساب لتحفيز المعلمين على رفع أول شاهد والحصول على
                شهادة الشكر المعتمدة.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(reminderText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass-secondary inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] rounded-xl"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  تذكير عبر واتساب
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyText(reminderText, 'remind')}
                  className="btn-glass-secondary inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
                >
                  {copiedMsg === 'remind' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedMsg === 'remind' ? 'تم النسخ' : 'نسخ التذكير'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
