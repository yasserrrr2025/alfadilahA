import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Eye,
  FileText,
  KeyRound,
  Link as LinkIcon,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { EvidenceItem, EvidenceType, PortalRoute } from '../types/portal';
import { cleanCivilId } from '../services/smartExcel';
import { uploadFileToGoogleDrive } from '../services/googleWorkspace';
import { GoogleSignInButton } from './GoogleSignInButton';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { ConfirmActionModal } from './ConfirmActionModal';

interface TeacherPortalViewProps {
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
}

const EVIDENCE_TYPES: EvidenceType[] = [
  'وثيقة رسمية',
  'تقرير تحليلي',
  'محضر اجتماع',
  'معرض صور',
  'مبادرة نوعية',
  'شهادة اعتماد',
];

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

export const TeacherPortalView: React.FC<TeacherPortalViewProps> = ({
  onNavigate,
  onOpenAdmin,
}) => {
  const {
    state,
    loggedInTeacher,
    loginTeacherByCivilId,
    logoutTeacher,
    indicatorsWithMeta,
    getTeacherStatsById,
    addEvidence,
    deleteEvidence,
    googleConnected,
    googleUser,
    googleAuthLoading,
    connectGoogleWorkspace,
    disconnectGoogleWorkspace,
    updateCloudConfig,
  } = usePortal();

  // Login form state
  const [civilIdInput, setCivilIdInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Upload form state
  const [selectedDomainId, setSelectedDomainId] = useState<string>(state.domains[0]?.id || 'dom-1');
  const domainIndicators = useMemo(
    () => indicatorsWithMeta.filter((i) => i.domainId === selectedDomainId),
    [indicatorsWithMeta, selectedDomainId]
  );

  const [indicatorId, setIndicatorId] = useState<string>(
    indicatorsWithMeta[0]?.id || 'ind-1-1-1'
  );
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EvidenceType>('وثيقة رسمية');
  const [programName, setProgramName] = useState('');
  const [executionDate, setExecutionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [summary, setSummary] = useState('');
  const [highlightsRaw, setHighlightsRaw] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // Modals
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [confirmDriveUpload, setConfirmDriveUpload] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EvidenceItem | null>(null);

  const teacherStats = loggedInTeacher ? getTeacherStatsById(loggedInTeacher.id) : undefined;
  const activeIndicator = indicatorsWithMeta.find((i) => i.id === indicatorId);

  const handleDomainChange = (nextDomainId: string) => {
    setSelectedDomainId(nextDomainId);
    const firstInDomain = indicatorsWithMeta.find((i) => i.domainId === nextDomainId);
    if (firstInDomain) {
      setIndicatorId(firstInDomain.id);
    }
  };

  const handleTeacherLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginTeacherByCivilId(civilIdInput);
    if (!res.ok) {
      setLoginError(res.error || 'تعذر التحقق من السجل المدني.');
      return;
    }
    setLoginError('');
    setCivilIdInput('');
  };

  const commitEvidence = async (uploadToDrive: boolean) => {
    if (!loggedInTeacher) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      let finalFileName = selectedFile?.name || `${title.trim().slice(0, 32)}.pdf`;
      let finalFileType: EvidenceItem['fileType'] = selectedFile
        ? detectFileType(selectedFile.name)
        : 'PDF';
      let finalFileSize = selectedFile ? formatFileSize(selectedFile.size) : 'مرفق رقمي';
      let finalExternalUrl = externalUrl.trim() || undefined;
      let driveFileId: string | undefined;

      if (uploadToDrive && selectedFile && googleConnected) {
        const uploaded = await uploadFileToGoogleDrive(
          selectedFile,
          state.cloudConfig.driveFolderId || undefined
        );
        finalFileName = uploaded.name;
        finalFileSize = uploaded.size;
        finalExternalUrl = uploaded.webViewLink;
        driveFileId = uploaded.id;
        if (!state.cloudConfig.driveFolderName) {
          updateCloudConfig({ driveFolderName: 'شواهد ثانوية الفضيلة الأولى' });
        }
      }

      const highlights = highlightsRaw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      addEvidence({
        indicatorId,
        title: title.trim(),
        summary: summary.trim() || `شاهد توثيقي مرفوع من قبل المعلم ${loggedInTeacher.name} لدعم المؤشر.`,
        type,
        programName: programName.trim() || 'برنامج التميز المدرسي',
        teacherId: loggedInTeacher.id,
        teacherName: loggedInTeacher.name,
        teacherCivilId: loggedInTeacher.civilId,
        executingEntity: `${loggedInTeacher.specialty} — ${state.profile.schoolName}`,
        executionDate,
        publishStatus: 'منشور',
        fileName: finalFileName,
        fileType: finalFileType,
        fileSize: finalFileSize,
        externalUrl: finalExternalUrl,
        driveFileId,
        highlights,
      });

      setTitle('');
      setProgramName('');
      setSummary('');
      setHighlightsRaw('');
      setExternalUrl('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        kind: 'success',
        text: uploadToDrive
          ? 'تم رفع الملف إلى Google Drive وتوثيق الشاهد بنجاح في صفحة إنجازك ومصفوفة المؤشر.'
          : 'تم حفظ وتوثيق الشاهد بنجاح في صفحة إنجازك ومصفوفة المؤشر.',
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الشاهد.',
      });
    } finally {
      setSubmitting(false);
      setConfirmDriveUpload(false);
    }
  };

  const handleSubmitEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!title.trim()) {
      setFeedback({ kind: 'error', text: 'يرجى إدخال عنوان الشاهد أولاً.' });
      return;
    }
    if (!indicatorId) {
      setFeedback({ kind: 'error', text: 'يرجى اختيار مؤشر الأداء المرتبط بالشاهد.' });
      return;
    }

    if (selectedFile && googleConnected) {
      setConfirmDriveUpload(true);
      return;
    }
    void commitEvidence(false);
  };

  const handleCopyPortfolioLink = async () => {
    if (!loggedInTeacher) return;
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}#/teacher-portfolio/${loggedInTeacher.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  // ==========================================================
  // UNAUTHENTICATED VIEW: CIVIL ID LOGIN
  // ==========================================================
  if (!loggedInTeacher) {
    return (
      <div className="min-h-[75vh] py-14 md:py-20">
        <div className="max-w-xl mx-auto px-5 sm:px-8">
          <div className="glass-panel rounded-3xl overflow-hidden">
            <div className="px-7 py-7 bg-gradient-to-br from-[#0B5D44] to-[#063426] text-white space-y-2 border-b border-white/15">
              <div className="flex items-center gap-2 text-xs text-[#E5C17A] font-semibold">
                <KeyRound className="w-4 h-4" />
                <span>الدخول الموحد للمعلمين</span>
              </div>
              <h1 className="font-editorial text-3xl font-bold leading-snug">
                بوابة المعلم لرفع الشواهد
              </h1>
              <p className="text-xs text-white/80 leading-relaxed">
                {state.profile.schoolName} · {state.profile.stageLabel} · العام الدراسي{' '}
                {state.profile.academicYear}
              </p>
            </div>

            <div className="p-7 space-y-6">
              {state.teachers.length === 0 ? (
                <div className="p-5 rounded-2xl glass-subtle space-y-3">
                  <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                    لم يتم إضافة قائمة المعلمين بعد
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                    لتمكين المعلمين من الدخول بالسجل المدني ورفع شواهدهم، يرجى الدخول إلى صفحة مدير
                    المدرسة وإضافة أسماء المعلمين يدوياً أو عبر ملف إكسل أو Google Sheets.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      الانتقال إلى صفحة المدير
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'home' })}
                      className="text-xs font-medium text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white cursor-pointer"
                    >
                      العودة للرئيسية
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleTeacherLogin} className="space-y-5">
                  <div className="space-y-2">
                    <label
                      htmlFor="teacher-civil-id"
                      className="block text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]"
                    >
                      رقم السجل المدني (10 أرقام)
                    </label>
                    <input
                      id="teacher-civil-id"
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      autoFocus
                      value={civilIdInput}
                      onChange={(e) => {
                        setCivilIdInput(e.target.value);
                        if (loginError) setLoginError('');
                      }}
                      placeholder="10xxxxxxxx"
                      className="glass-input w-full px-4 py-3.5 text-base font-mono tabular-nums tracking-wider rounded-2xl text-[#101A17] dark:text-[#EDF4F1]"
                    />
                    <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                      أدخل رقم السجل المدني المسجل في كشف معلمي {state.profile.schoolName} (يقبل
                      الأرقام العربية والإنجليزية تلقائياً).
                    </p>
                  </div>

                  {loginError && (
                    <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                      {loginError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn-glass-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold rounded-2xl cursor-pointer"
                  >
                    <span>الدخول إلى بوابة رفع الشواهد</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </form>
              )}

              <div className="pt-5 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                <span>
                  إجمالي المعلمين المسجلين:{' '}
                  <strong className="font-mono tabular-nums text-[#101A17] dark:text-[#EDF4F1]">
                    {state.teachers.length}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'home' })}
                  className="text-[#0B5D44] dark:text-[#34D399] font-semibold hover:underline cursor-pointer"
                >
                  العودة إلى البوابة الرئيسية
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // AUTHENTICATED VIEW: TEACHER WORKSPACE
  // ==========================================================
  const myEvidences = teacherStats?.evidences || [];

  return (
    <div className="pb-20">
      {/* Header Banner */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
        <div className="glass-panel rounded-3xl p-7 md:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                <span className="font-bold text-[#0B5D44] dark:text-[#34D399]">
                  بوابة المعلم
                </span>
                <span aria-hidden="true">·</span>
                <span>{state.profile.schoolName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  السجل المدني: {cleanCivilId(loggedInTeacher.civilId)}
                </span>
              </div>
              <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                أهلاً بك، أ. {loggedInTeacher.name}
              </h1>
              <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9]">
                التخصص: {loggedInTeacher.specialty} · التصنيف الحالي:{' '}
                <strong className="text-[#0B5D44] dark:text-[#34D399]">
                  {teacherStats?.tierLabel || 'لم يرفع شواهد بعد'}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onNavigate({ view: 'teacher-portfolio', teacherId: loggedInTeacher.id })
                }
                className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
              >
                <Award className="w-4 h-4" />
                عرض صفحة إنجازي
              </button>
              <button
                type="button"
                onClick={handleCopyPortfolioLink}
                className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0A4A36] dark:text-[#34D399]" />
                    تم نسخ رابط صفحة الإنجاز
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
                onClick={logoutTeacher}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#525856] dark:text-[#9CA8A3] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                تسجيل الخروج
              </button>
            </div>
          </div>

          {/* 4-Column Teacher Personal KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#E3E1D8] dark:border-[#1E2B27] pt-6 gap-6">
            <div>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">الشواهد المرفوعة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#141716] dark:text-[#F1F5F3] mt-1">
                {teacherStats?.evidencesCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المؤشرات المغطاة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0A4A36] dark:text-[#34D399] mt-1">
                {teacherStats?.coveredIndicatorsCount ?? 0}
                <span className="text-sm font-normal text-[#525856] dark:text-[#9CA8A3] mr-1">
                  / {state.indicators.length}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المجالات المشاركة</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#A67C2E] mt-1">
                {teacherStats?.coveredDomainsCount ?? 0}
                <span className="text-sm font-normal text-[#525856] dark:text-[#9CA8A3] mr-1">
                  / {state.domains.length}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">آخر تاريخ توثيق</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#141716] dark:text-[#F1F5F3] mt-2">
                {teacherStats?.lastUploadDate || '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column (7 cols): Upload Evidence Form */}
        <section className="lg:col-span-7 glass-panel rounded-3xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                رفع شاهد جديد لمؤشر أداء
              </h2>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
                اختر المجال والمؤشر المناسب، ثم أرفق تفاصيل الشاهد ليُضاف فوراً إلى صفحة إنجازك.
              </p>
            </div>
          </div>

          {/* Optional Google Drive Connection Bar */}
          <div className="px-6 py-4 bg-[#F8F8F5] dark:bg-[#0F1614] border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  googleConnected ? 'text-[#0A4A36] dark:text-[#34D399]' : 'text-[#525856] dark:text-[#9CA8A3]'
                }`}
              />
              {googleConnected ? (
                <span className="text-[#141716] dark:text-[#F1F5F3]">
                  مرتبط بـ Google Drive ({googleUser?.email || 'متصل'}) — سيتم حفظ المرفقات مباشرة في
                  مجلد المدرسة.
                </span>
              ) : (
                <span className="text-[#525856] dark:text-[#9CA8A3]">
                  يمكنك ربط حساب Google لحفظ ملفات الشواهد مباشرة في Google Drive.
                </span>
              )}
            </div>
            {googleConnected ? (
              <button
                type="button"
                onClick={() => void disconnectGoogleWorkspace()}
                className="text-xs text-[#525856] dark:text-[#9CA8A3] hover:text-red-600 cursor-pointer"
              >
                فصل الحساب
              </button>
            ) : (
              <GoogleSignInButton
                onClick={() => void connectGoogleWorkspace()}
                loading={googleAuthLoading}
                label="ربط Google Drive"
              />
            )}
          </div>

          <form onSubmit={handleSubmitEvidence} className="p-6 space-y-5">
            {feedback && (
              <div
                className={`p-4 rounded-md text-xs leading-relaxed flex items-start gap-2.5 ${
                  feedback.kind === 'success'
                    ? 'bg-[#0A4A36]/10 dark:bg-[#34D399]/10 border border-[#0A4A36]/25 text-[#0A4A36] dark:text-[#34D399]'
                    : 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Domain Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]">
                1. اختر مجال التقويم المدرسي
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {state.domains.map((dom) => {
                  const active = dom.id === selectedDomainId;
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() => handleDomainChange(dom.id)}
                      className={`px-3 py-2.5 text-xs font-medium rounded-md border text-right transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0A4A36] text-white border-[#0A4A36]'
                          : 'bg-[#F8F8F5] dark:bg-[#0F1614] text-[#141716] dark:text-[#F1F5F3] border-[#E3E1D8] dark:border-[#24332E] hover:border-[#0A4A36]/50'
                      }`}
                    >
                      <span className="block text-[10px] opacity-75 font-mono">{dom.code}</span>
                      <span className="block truncate mt-0.5">{dom.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Indicator Selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="teacher-indicator"
                className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
              >
                2. اختر مؤشر الأداء المستهدف
              </label>
              <select
                id="teacher-indicator"
                value={indicatorId}
                onChange={(e) => setIndicatorId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
              >
                {domainIndicators.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    [{ind.code}] {ind.officialText} ({ind.publishedCount} شاهد)
                  </option>
                ))}
              </select>
              {activeIndicator && (
                <p className="text-[11px] text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
                  المعيار: {activeIndicator.standardName} · {activeIndicator.criteriaDescription}
                </p>
              )}
            </div>

            {/* Title & Type */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="ev-title"
                  className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
                >
                  عنوان الشاهد *
                </label>
                <input
                  id="ev-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: تقرير تطبيق استراتيجيات التعلم النشط لطلاب المسار العام"
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ev-type"
                  className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
                >
                  نوع الشاهد
                </label>
                <select
                  id="ev-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as EvidenceType)}
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
                >
                  {EVIDENCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Program & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="ev-program"
                  className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
                >
                  اسم البرنامج أو المبادرة
                </label>
                <input
                  id="ev-program"
                  type="text"
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder="مثال: برنامج رفع نواتج التعلم في القدرات"
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="ev-date"
                  className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
                >
                  تاريخ التنفيذ
                </label>
                <input
                  id="ev-date"
                  type="date"
                  value={executionDate}
                  onChange={(e) => setExecutionDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-summary"
                className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
              >
                ملخص الشاهد والأثر التربوي
              </label>
              <textarea
                id="ev-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="اكتب وصفاً موجزاً لإجراءات التنفيذ وأثر الشاهد على الطلاب أو بيئة المدرسة..."
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
              />
            </div>

            {/* Highlights */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-highlights"
                className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
              >
                أبرز المخرجات الموثقة (اختياري — كل نقطة في سطر)
              </label>
              <textarea
                id="ev-highlights"
                rows={2}
                value={highlightsRaw}
                onChange={(e) => setHighlightsRaw(e.target.value)}
                placeholder={`تطبيق 4 دروس نموذجية بحضور مشرف المادة\nتحسن متوسط درجات الطلاب بنسبة 14%`}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] dark:bg-[#0C1110] border border-[#E3E1D8] dark:border-[#24332E] rounded-md text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
              />
            </div>

            {/* File Upload + Optional External Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]">
                  إرفاق ملف الشاهد (PDF / Word / صور)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-3 border border-dashed border-[#0A4A36]/40 dark:border-[#34D399]/40 rounded-md bg-[#F8F8F5] dark:bg-[#0C1110] hover:bg-[#F0EFEA] dark:hover:bg-[#17211E] transition-colors cursor-pointer flex items-center gap-2.5 text-xs"
                >
                  <Upload className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399] shrink-0" />
                  <span className="truncate text-[#141716] dark:text-[#F1F5F3]">
                    {selectedFile ? selectedFile.name : 'اضغط لاختيار ملف من جهازك'}
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ev-link"
                  className="block text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]"
                >
                  رابط Google Drive إضافي (اختياري)
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-[#525856] dark:text-[#9CA8A3] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="ev-link"
                    type="url"
                    dir="ltr"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full pr-9 pl-3 py-2.5 text-xs bg-[#F8F8F5] dark:bg-[#0C1110] border border-[#E3E1D8] dark:border-[#24332E] rounded-md text-[#141716] dark:text-[#F1F5F3] focus:outline-none focus:border-[#0A4A36]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                يُوثَّق الشاهد باسمك تلقائياً ويظهر في تقرير المدير وصفحة إنجازك.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {submitting ? 'جاري الرفع والحفظ...' : 'اعتماد ورفع الشاهد'}
              </button>
            </div>
          </form>
        </section>

        {/* Left Column (5 cols): My Submitted Evidences */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              سجل شواهدي المرفوعة
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#525856] dark:text-[#9CA8A3]">
              {myEvidences.length} شاهد
            </span>
          </div>

          {myEvidences.length === 0 ? (
            <div className="p-8 glass-panel rounded-2xl text-center space-y-2">
              <FileText className="w-8 h-8 text-[#525856]/40 dark:text-[#9CA8A3]/40 mx-auto" />
              <p className="text-sm font-semibold text-[#141716] dark:text-[#F1F5F3]">
                لم ترفع أي شواهد حتى الآن
              </p>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
                ابدأ برفع أول شاهد من النموذج المجاور ليبدأ بناء صفحة إنجازك الرقمية في ثانوية
                الفضيلة الأولى.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myEvidences.map((ev) => {
                const ind = indicatorsWithMeta.find((i) => i.id === ev.indicatorId);
                return (
                  <article
                    key={ev.id}
                    className="p-5 glass-panel rounded-2xl space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                          <span className="font-mono tabular-nums text-[#A67C2E] font-semibold">
                            {ind?.code || ev.indicatorId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ev.type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ev.executionDate}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#141716] dark:text-[#F1F5F3] leading-snug">
                          {ev.title}
                        </h3>
                      </div>
                    </div>

                    <p className="text-xs text-[#525856] dark:text-[#9CA8A3] line-clamp-2 leading-relaxed">
                      {ev.summary}
                    </p>

                    <div className="pt-3 border-t border-[#E3E1D8] dark:border-[#1E2B27] flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="inline-flex items-center gap-1 text-[#0A4A36] dark:text-[#34D399] font-medium hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة
                        </button>
                        {ind && (
                          <button
                            type="button"
                            onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                            className="text-[#525856] dark:text-[#9CA8A3] hover:text-[#141716] dark:hover:text-white cursor-pointer"
                          >
                            عرض المؤشر
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Preview Modal */}
      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={
          previewEvidence
            ? indicatorsWithMeta.find((i) => i.id === previewEvidence.indicatorId)
            : undefined
        }
        onClose={() => setPreviewEvidence(null)}
      />

      {/* Explicit Confirmation before uploading to Google Drive */}
      <ConfirmActionModal
        open={confirmDriveUpload}
        title="رفع ملف الشاهد إلى Google Drive"
        description={`سيتم رفع الملف "${selectedFile?.name || ''}" مباشرة إلى مجلد "شواهد ثانوية الفضيلة الأولى" على حساب Google Drive المتصل وتوثيق رابطه في البوابة. هل ترغب في المتابعة؟`}
        confirmLabel="تأكيد الرفع إلى Drive"
        loading={submitting}
        onConfirm={() => void commitEvidence(true)}
        onCancel={() => setConfirmDriveUpload(false)}
      />

      {/* Confirm Delete Evidence */}
      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="حذف الشاهد الموثق"
        description={`هل أنت متأكد من حذف الشاهد "${deleteTarget?.title || ''}" من سجلك ومن مصفوفة المؤشر؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف الشاهد"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteEvidence(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
