import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, FileText, RefreshCw, Upload, X } from 'lucide-react';
import { EvidenceItem } from '../types/portal';
import { usePortal } from '../context/PortalContext';
import { uploadFileViaSchoolBridge } from '../services/schoolCloudSync';
import { uploadFileToGoogleDrive } from '../services/googleWorkspace';

interface EvidenceRevisionModalProps {
  evidence: EvidenceItem | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function detectFileType(fileName: string): EvidenceItem['fileType'] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return 'XLSX';
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'PPTX';
  if (/\.(png|jpe?g|webp|gif)$/.test(lower)) return 'IMG';
  return 'PDF';
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const EvidenceRevisionModal: React.FC<EvidenceRevisionModalProps> = ({
  evidence,
  onClose,
  onSuccess,
}) => {
  const { state, schoolId, loggedInTeacher, googleConnected, updateEvidence } = usePortal();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [teacherNote, setTeacherNote] = useState('');
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (evidence) {
      setTitle(evidence.title || '');
      setSummary(evidence.summary || '');
      setExternalUrl(evidence.externalUrl || '');
      setTeacherNote('');
      setReplacementFile(null);
      setError('');
    }
  }, [evidence]);

  if (!evidence) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('يرجى إدخال عنوان الشاهد.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let nextFileName = evidence.fileName;
      let nextFileType = evidence.fileType;
      let nextFileSize = evidence.fileSize;
      let nextExternalUrl = externalUrl.trim() || evidence.externalUrl;
      let nextDriveFileId = evidence.driveFileId;

      if (replacementFile) {
        nextFileName = replacementFile.name;
        nextFileType = detectFileType(replacementFile.name);
        nextFileSize = formatFileSize(replacementFile.size);

        if (state.cloudConfig.driveBridgeReady && loggedInTeacher) {
          const uploaded = await uploadFileViaSchoolBridge({
            schoolId,
            teacherCivilId: loggedInTeacher.civilId,
            file: replacementFile,
          });
          nextFileName = uploaded.name;
          nextFileSize = uploaded.size;
          nextExternalUrl = uploaded.webViewLink;
          nextDriveFileId = uploaded.id;
        } else if (googleConnected) {
          const uploaded = await uploadFileToGoogleDrive(
            replacementFile,
            state.cloudConfig.driveFolderId || undefined
          );
          nextFileName = uploaded.name;
          nextFileSize = uploaded.size;
          nextExternalUrl = uploaded.webViewLink;
          nextDriveFileId = uploaded.id;
        }
      }

      updateEvidence({
        ...evidence,
        title: title.trim(),
        summary: summary.trim() || evidence.summary,
        fileName: nextFileName,
        fileType: nextFileType,
        fileSize: nextFileSize,
        externalUrl: nextExternalUrl,
        driveFileId: nextDriveFileId,
        reviewStatus: 'قيد المراجعة',
        revisionCount: (evidence.revisionCount || 0) + 1,
        revisedAt: new Date().toISOString().slice(0, 10),
        teacherRevisionNote: teacherNote.trim() || 'تم تنفيذ التعديلات المطلوبة وإعادة الإرسال.',
      });

      onSuccess('تم تعديل الشاهد وإعادة إرساله إلى مدير المدرسة للمراجعة والاعتماد.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التعديلات حالياً.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-[#050A18]/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="تعديل الشاهد وإعادة إرساله للاعتماد"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl glass-modal rounded-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white/50 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
            <RefreshCw className="w-4 h-4" />
            تعديل الشاهد وإعادة الإرسال للاعتماد
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {evidence.reviewNote && (
            <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-500/30 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  ملاحظة التحسين من مدير المدرسة:
                </p>
                <p className="text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                  {evidence.reviewNote}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              عنوان الشاهد *
            </label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              الملخص التوثيقي المعدّل
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="glass-input w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              رفع ملف مصحّح جديد (اختياري — يستبدل الملف السابق)
            </label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full p-4 rounded-2xl border border-dashed border-[#1D4ED8]/40 dark:border-[#38BDF8]/40 glass-subtle hover:bg-[#1D4ED8]/5 transition-colors flex items-center justify-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {replacementFile
                ? `تم اختيار الملف الجديد: ${replacementFile.name}`
                : `استبدال الملف الحالي (${evidence.fileName || 'بدون ملف'})`}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              أو رابط خارجي محدّث (اختياري)
            </label>
            <input
              type="url"
              dir="ltr"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="glass-input w-full px-3.5 py-2 text-xs font-mono rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              رد المعلم على ملاحظة المدير (اختياري)
            </label>
            <input
              type="text"
              value={teacherNote}
              onChange={(e) => setTeacherNote(e.target.value)}
              placeholder="مثال: تم إرفاق النسخة المعتمدة واستكمال التوثيق المطلوب"
              className="glass-input w-full px-3.5 py-2.5 text-xs rounded-xl"
            />
          </div>

          {error && (
            <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-glass-secondary px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'جاري الرفع وإعادة الإرسال...' : 'حفظ وإعادة إرسال للاعتماد'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
