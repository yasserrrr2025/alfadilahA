import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Eye,
  FileText,
  KeyRound,
  Lightbulb,
  Link as LinkIcon,
  LogOut,
  Plus,
  Send,
  ShieldCheck,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';
import {
  EvidenceItem,
  EvidenceTargetKind,
  EvidenceType,
  PortalRoute,
} from '../types/portal';
import { cleanCivilId } from '../services/smartExcel';
import { uploadFileToGoogleDrive } from '../services/googleWorkspace';
import { buildSchoolUrl, uploadFileViaSchoolBridge } from '../services/schoolCloudSync';
import { GoogleSignInButton } from './GoogleSignInButton';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { ConfirmActionModal } from './ConfirmActionModal';
import { TeacherCertificateModal } from './TeacherCertificateModal';
import { FloatingToast } from './FloatingToast';

interface TeacherPortalViewProps {
  preselectInitiativeId?: string;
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
  preselectInitiativeId,
  onNavigate,
  onOpenAdmin,
}) => {
  const {
    state,
    schoolId,
    cloudDbStatus,
    cloudDbError,
    loggedInTeacher,
    loginTeacherByCivilId,
    logoutTeacher,
    indicatorsWithMeta,
    initiativesWithMeta,
    getTeacherStatsById,
    addEvidence,
    deleteEvidence,
    submitInitiativeProposal,
    googleConnected,
    googleUser,
    googleAuthLoading,
    connectGoogleWorkspace,
    disconnectGoogleWorkspace,
    updateCloudConfig,
  } = usePortal();

  const publishedInitiatives = useMemo(
    () => initiativesWithMeta.filter((i) => i.published),
    [initiativesWithMeta]
  );

  // Login form state
  const [civilIdInput, setCivilIdInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Upload form target mode (Indicator vs Initiative — strictly independent)
  const [targetKind, setTargetKind] = useState<EvidenceTargetKind>(
    preselectInitiativeId ? 'initiative' : 'indicator'
  );
  const [selectedDomainId, setSelectedDomainId] = useState<string>(state.domains[0]?.id || 'dom-1');
  const domainIndicators = useMemo(
    () => indicatorsWithMeta.filter((i) => i.domainId === selectedDomainId),
    [indicatorsWithMeta, selectedDomainId]
  );

  const [indicatorId, setIndicatorId] = useState<string>(
    indicatorsWithMeta[0]?.id || 'ind-1'
  );
  const [initiativeId, setInitiativeId] = useState<string>(
    preselectInitiativeId || publishedInitiatives[0]?.id || ''
  );

  const [title, setTitle] = useState('');
  const [type, setType] = useState<EvidenceType>(
    preselectInitiativeId ? 'مبادرة نوعية' : 'وثيقة رسمية'
  );
  const [programName, setProgramName] = useState('');
  const [executionDate, setExecutionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [summary, setSummary] = useState('');
  const [highlightsRaw, setHighlightsRaw] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadFormSectionRef = useRef<HTMLElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // My evidences filter
  const [historyFilter, setHistoryFilter] = useState<'all' | 'indicator' | 'initiative'>('all');

  // Teacher initiative proposal inline panel
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propSubtitle, setPropSubtitle] = useState('');
  const [propDomainId, setPropDomainId] = useState<string>(state.domains[0]?.id || 'dom-1');
  const [propDescription, setPropDescription] = useState('');
  const [propImpact, setPropImpact] = useState('');
  const [propAudience, setPropAudience] = useState('طلاب المرحلة الثانوية');
  const [propFeedback, setPropFeedback] = useState('');

  // Modals
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [confirmDriveUpload, setConfirmDriveUpload] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EvidenceItem | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);

  useEffect(() => {
    if (preselectInitiativeId && publishedInitiatives.some((i) => i.id === preselectInitiativeId)) {
      setTargetKind('initiative');
      setInitiativeId(preselectInitiativeId);
      setType('مبادرة نوعية');
    }
  }, [preselectInitiativeId, publishedInitiatives]);

  const teacherStats = loggedInTeacher ? getTeacherStatsById(loggedInTeacher.id) : undefined;
  const activeIndicator = indicatorsWithMeta.find((i) => i.id === indicatorId);
  const activeInitiative = publishedInitiatives.find((i) => i.id === initiativeId);

  const uncoveredIndicators = useMemo(
    () => indicatorsWithMeta.filter((i) => !i.isComplete).slice(0, 4),
    [indicatorsWithMeta]
  );

  const myProposals = useMemo(() => {
    if (!loggedInTeacher) return [];
    return (state.initiativeProposals || []).filter(
      (p) =>
        p.teacherId === loggedInTeacher.id ||
        (p.teacherCivilId && cleanCivilId(p.teacherCivilId) === cleanCivilId(loggedInTeacher.civilId))
    );
  }, [state.initiativeProposals, loggedInTeacher]);

  const handleDomainChange = (nextDomainId: string) => {
    setSelectedDomainId(nextDomainId);
    const firstInDomain = indicatorsWithMeta.find((i) => i.domainId === nextDomainId);
    if (firstInDomain) {
      setIndicatorId(firstInDomain.id);
    }
  };

  const handleSwitchTargetKind = (nextKind: EvidenceTargetKind) => {
    setTargetKind(nextKind);
    setFeedback(null);
    if (nextKind === 'initiative') {
      if (!initiativeId && publishedInitiatives[0]) {
        setInitiativeId(publishedInitiatives[0].id);
      }
      setType('مبادرة نوعية');
    } else if (type === 'مبادرة نوعية') {
      setType('وثيقة رسمية');
    }
  };

  const handleSelectInitiativeForUpload = (id: string) => {
    setTargetKind('initiative');
    setInitiativeId(id);
    setType('مبادرة نوعية');
    setFeedback(null);
    uploadFormSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectIndicatorForUpload = (indId: string, domId: string) => {
    setTargetKind('indicator');
    setSelectedDomainId(domId);
    setIndicatorId(indId);
    setFeedback(null);
    uploadFormSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      const finalFileType: EvidenceItem['fileType'] = selectedFile
        ? detectFileType(selectedFile.name)
        : 'PDF';
      let finalFileSize = selectedFile ? formatFileSize(selectedFile.size) : 'مرفق رقمي';
      let finalExternalUrl = externalUrl.trim() || undefined;
      let driveFileId: string | undefined;

      const useSchoolBridge = Boolean(selectedFile && state.cloudConfig.driveBridgeReady);

      if (useSchoolBridge && selectedFile) {
        const uploaded = await uploadFileViaSchoolBridge({
          schoolId,
          teacherCivilId: loggedInTeacher.civilId,
          file: selectedFile,
        });
        finalFileName = uploaded.name;
        finalFileSize = uploaded.size;
        finalExternalUrl = uploaded.webViewLink;
        driveFileId = uploaded.id;
      } else if (uploadToDrive && selectedFile && googleConnected) {
        const uploaded = await uploadFileToGoogleDrive(
          selectedFile,
          state.cloudConfig.driveFolderId || undefined
        );
        finalFileName = uploaded.name;
        finalFileSize = uploaded.size;
        finalExternalUrl = uploaded.webViewLink;
        driveFileId = uploaded.id;
        if (!state.cloudConfig.driveFolderName) {
          updateCloudConfig({ driveFolderName: `شواهد ${state.profile.schoolName}` });
        }
      }

      const highlights = highlightsRaw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const isInit = targetKind === 'initiative';
      const chosenInit = isInit ? publishedInitiatives.find((i) => i.id === initiativeId) : undefined;

      addEvidence({
        targetKind,
        indicatorId: isInit ? '' : indicatorId,
        initiativeId: isInit ? initiativeId : undefined,
        title: title.trim(),
        summary:
          summary.trim() ||
          (isInit
            ? `شاهد تطبيقي مرفوع من قبل المعلم ${loggedInTeacher.name} لدعم ${chosenInit?.title || 'المبادرة المدرسية'}.`
            : `شاهد توثيقي مرفوع من قبل المعلم ${loggedInTeacher.name} لدعم المؤشر.`),
        type,
        programName: isInit
          ? chosenInit?.title || programName.trim() || 'مبادرة مدرسية نوعية'
          : programName.trim() || 'برنامج التميز المدرسي',
        teacherId: loggedInTeacher.id,
        teacherName: loggedInTeacher.name,
        teacherCivilId: loggedInTeacher.civilId,
        executingEntity: `${loggedInTeacher.specialty} — ${state.profile.schoolName}`,
        executionDate,
        publishStatus: 'منشور',
        reviewStatus: 'قيد المراجعة',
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
          ? isInit
            ? 'تم رفع الملف إلى Google Drive ونشر شاهد المبادرة فوراً في بطاقة المبادرة وصفحة إنجازك (بانتظار اعتماد المدير).'
            : 'تم رفع الملف إلى Google Drive ونشر شاهد المؤشر فوراً في صفحة إنجازك ومصفوفة المؤشر (بانتظار اعتماد المدير).'
          : isInit
            ? 'تم نشر شاهد المبادرة فوراً في بطاقة المبادرة وصفحة إنجازك (بانتظار اعتماد المدير).'
            : 'تم نشر شاهد المؤشر فوراً في صفحة إنجازك ومصفوفة المؤشر (بانتظار اعتماد المدير).',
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
    if (targetKind === 'indicator' && !indicatorId) {
      setFeedback({ kind: 'error', text: 'يرجى اختيار مؤشر الأداء المرتبط بالشاهد.' });
      return;
    }
    if (targetKind === 'initiative' && !initiativeId) {
      setFeedback({ kind: 'error', text: 'يرجى اختيار المبادرة المدرسية المرتبطة بالشاهد.' });
      return;
    }

    if (selectedFile && state.cloudConfig.driveBridgeReady) {
      void commitEvidence(true);
      return;
    }
    if (selectedFile && googleConnected) {
      setConfirmDriveUpload(true);
      return;
    }
    void commitEvidence(false);
  };

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInTeacher || !propTitle.trim() || !propDescription.trim()) return;

    submitInitiativeProposal({
      title: propTitle.trim(),
      subtitle: propSubtitle.trim() || 'مبادرة نوعية مقترحة لتطوير الأداء المدرسي',
      domainId: propDomainId,
      description: propDescription.trim(),
      objectives: ['تطبيق المبادرة ميدانياً مع الطلاب وتوثيق أثرها الملموس بشواهد معتمدة.'],
      measurableImpact: propImpact.trim() || 'رفع مستوى التفاعل وتحسين نواتج التعلم في المدرسة.',
      impactMetricValue: '100%',
      impactMetricLabel: 'نسبة التنفيذ المستهدفة',
      targetAudience: propAudience.trim() || 'طلاب ثانوية الفضيلة الأولى',
      teacherId: loggedInTeacher.id,
      teacherName: loggedInTeacher.name,
      teacherCivilId: loggedInTeacher.civilId,
    });

    setPropTitle('');
    setPropSubtitle('');
    setPropDescription('');
    setPropImpact('');
    setPropFeedback('تم إرسال مقترح المبادرة إلى مدير المدرسة للمراجعة والاعتماد.');
    setTimeout(() => setPropFeedback(''), 4500);
  };

  const handleCopyPortfolioLink = async () => {
    if (!loggedInTeacher) return;
    const url = buildSchoolUrl(schoolId, `#/teacher-portfolio/${loggedInTeacher.id}`);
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
    const preselectedInit = preselectInitiativeId
      ? publishedInitiatives.find((i) => i.id === preselectInitiativeId)
      : undefined;

    return (
      <div className="min-h-[75vh] py-14 md:py-20">
        <div className="max-w-xl mx-auto px-5 sm:px-8">
          <div className="glass-panel rounded-3xl overflow-hidden">
            <div className="px-7 py-7 bg-gradient-to-br from-[#0B5D44] to-[#063426] text-white space-y-2 border-b border-white/15">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#E5C17A] font-semibold">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4" />
                  <span>الدخول الموحد للمعلمين</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/90 font-mono text-[11px]">
                  {schoolId}
                </span>
              </div>
              <h1 className="font-editorial text-3xl font-bold leading-snug">
                بوابة المعلم لرفع الشواهد والمبادرات
              </h1>
              <p className="text-xs text-white/80 leading-relaxed">
                {state.profile.schoolName} · {state.profile.stageLabel} · العام الدراسي{' '}
                {state.profile.academicYear}
              </p>
            </div>

            <div className="p-7 space-y-6">
              {preselectedInit && (
                <div className="p-4 rounded-2xl glass-subtle space-y-1">
                  <p className="text-xs font-bold text-[#B58732] dark:text-[#E5C17A]">
                    رفع شاهد لمبادرة مدرسية
                  </p>
                  <p className="text-xs text-[#101A17] dark:text-[#EDF4F1] leading-relaxed">
                    سجّل دخولك برقم السجل المدني لرفع شاهدك مباشرة على{' '}
                    <strong>{preselectedInit.title}</strong>.
                  </p>
                </div>
              )}

              {state.teachers.length === 0 && cloudDbStatus === 'loading' ? (
                <div className="p-6 rounded-2xl glass-subtle text-center space-y-3">
                  <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#0B5D44]/25 border-t-[#0B5D44] dark:border-[#34D399]/25 dark:border-t-[#34D399] animate-spin" />
                  <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                    جاري تحميل بيانات المدرسة وقائمة المعلمين...
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                    يتم الاتصال بقاعدة البيانات السحابية للمدرسة ({schoolId})
                  </p>
                </div>
              ) : state.teachers.length === 0 ? (
                <div className="p-5 rounded-2xl glass-subtle space-y-3">
                  <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                    لم يتم إضافة قائمة المعلمين بعد
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                    لتمكين المعلمين من الدخول بالسجل المدني ورفع شواهدهم للمؤشرات والمبادرات، يرجى
                    الدخول إلى صفحة مدير المدرسة وإضافة أسماء المعلمين يدوياً أو عبر ملف إكسل أو
                    Google Sheets، ثم مشاركة الرابط المخصص للمدرسة.
                  </p>
                  {cloudDbError && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-xl">
                      {cloudDbError}
                    </p>
                  )}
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
  const filteredMyEvidences = myEvidences.filter((ev) => {
    if (historyFilter === 'indicator') return !isInitiativeEvidence(ev);
    if (historyFilter === 'initiative') return isInitiativeEvidence(ev);
    return true;
  });

  const renderReviewBadge = (ev: EvidenceItem) => {
    const status = getEvidenceReviewStatus(ev);
    if (status === 'معتمد') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B5D44] dark:text-[#34D399]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          معتمد من المدير
        </span>
      );
    }
    if (status === 'يحتاج تحسين') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
          <AlertCircle className="w-3.5 h-3.5" />
          ملاحظة تحسين
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4B5D57] dark:text-[#9CB0A9]">
        <Clock className="w-3.5 h-3.5" />
        قيد المراجعة
      </span>
    );
  };

  return (
    <div className="pb-20 space-y-10">
      {/* Header Banner */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
        <div className="glass-panel rounded-3xl p-7 md:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                <span className="font-bold text-[#0B5D44] dark:text-[#34D399]">بوابة المعلم</span>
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
                التخصص: {loggedInTeacher.specialty} · وسام التميز:{' '}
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
                className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Award className="w-4 h-4" />
                صفحة إنجازي
              </button>
              <button
                type="button"
                onClick={() => setShowCertificate(true)}
                className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#B58732] dark:text-[#E5C17A] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Award className="w-4 h-4" />
                شهادة الشكر (PDF)
              </button>
              <button
                type="button"
                onClick={handleCopyPortfolioLink}
                className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0B5D44] dark:text-[#34D399]" />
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
                onClick={logoutTeacher}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#4B5D57] dark:text-[#9CB0A9] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                خروج
              </button>
            </div>
          </div>

          {/* 5-Column Independent Teacher KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-t border-black/8 dark:border-white/10 pt-6 gap-6">
            <div>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">إجمالي الشواهد</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#101A17] dark:text-[#EDF4F1] mt-1">
                {teacherStats?.evidencesCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">شواهد المؤشرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0B5D44] dark:text-[#34D399] mt-1">
                {teacherStats?.indicatorEvidencesCount ?? 0}
                <span className="text-xs font-normal text-[#4B5D57] dark:text-[#9CB0A9] mr-1">
                  ({teacherStats?.coveredIndicatorsCount ?? 0} مؤشر)
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">شواهد المبادرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#B58732] dark:text-[#E5C17A] mt-1">
                {teacherStats?.initiativeEvidencesCount ?? 0}
                <span className="text-xs font-normal text-[#4B5D57] dark:text-[#9CB0A9] mr-1">
                  ({teacherStats?.coveredInitiativesCount ?? 0} مبادرة)
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المعتمدة من المدير</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0B5D44] dark:text-[#34D399] mt-1">
                {teacherStats?.approvedEvidencesCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">آخر تاريخ توثيق</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#101A17] dark:text-[#EDF4F1] mt-2">
                {teacherStats?.lastUploadDate || '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Open School Initiatives Showcase for Teacher Participation */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
              مسار مستقل عن المؤشرات · المشاركة الميدانية
            </p>
            <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
              المبادرات المدرسية المتاحة لرفع الشواهد
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowProposalForm((prev) => !prev)}
            className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] rounded-xl cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            <Lightbulb className="w-4 h-4" />
            {showProposalForm ? 'إغلاق نموذج الاقتراح' : 'اقترح مبادرة مدرسية جديدة'}
          </button>
        </div>

        {/* Inline Teacher Initiative Proposal Form */}
        {showProposalForm && (
          <form
            onSubmit={handleSubmitProposal}
            className="glass-panel rounded-3xl p-6 md:p-7 space-y-5"
          >
            <div className="space-y-1">
              <h3 className="font-editorial text-xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                تقديم مقترح مبادرة نوعية لمدير المدرسة
              </h3>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                يُرفع المقترح باسمك إلى لوحة تحكم المدير، وبمجرد اعتماده ينشر رسمياً ضمن مبادرات
                المدرسة ويتاح لرفع الشواهد.
              </p>
            </div>

            {propFeedback && (
              <div className="p-3.5 rounded-xl bg-[#0B5D44]/10 dark:bg-[#34D399]/10 border border-[#0B5D44]/25 text-xs text-[#0B5D44] dark:text-[#34D399] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{propFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  عنوان المبادرة المقترحة *
                </label>
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="مثال: مبادرة المختبر الذكي للابتكار الطلابي"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  المجال المرتبط
                </label>
                <select
                  value={propDomainId}
                  onChange={(e) => setPropDomainId(e.target.value)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                >
                  {state.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code}. {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  وصف مختصر للمبادرة
                </label>
                <input
                  type="text"
                  value={propSubtitle}
                  onChange={(e) => setPropSubtitle(e.target.value)}
                  placeholder="فكرة موجزة في سطر واحد"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  الفئة المستهدفة
                </label>
                <input
                  type="text"
                  value={propAudience}
                  onChange={(e) => setPropAudience(e.target.value)}
                  placeholder="مثال: طلاب الصف الثاني والثالث الثانوي"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  تفاصيل وآلية التنفيذ *
                </label>
                <textarea
                  rows={2}
                  required
                  value={propDescription}
                  onChange={(e) => setPropDescription(e.target.value)}
                  placeholder="اشرح فكرة المبادرة وكيفية تنفيذها داخل المدرسة..."
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  الأثر المتوقع على الطلاب والمدرسة
                </label>
                <textarea
                  rows={2}
                  value={propImpact}
                  onChange={(e) => setPropImpact(e.target.value)}
                  placeholder="مثال: رفع نواتج التعلم وتنمية مهارات البحث العلمي لدى 120 طالباً"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                إرسال المقترح لاعتماد المدير
              </button>
            </div>
          </form>
        )}

        {/* Teacher's Submitted Proposals Tracker */}
        {myProposals.length > 0 && (
          <div className="glass-subtle rounded-2xl p-5 space-y-3">
            <p className="text-xs font-bold text-[#101A17] dark:text-[#EDF4F1]">
              مقترحات المبادرات المرسلة منك ({myProposals.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myProposals.map((prop) => (
                <div
                  key={prop.id}
                  className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-black/6 dark:border-white/8 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#101A17] dark:text-[#EDF4F1] truncate">
                      {prop.title}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        prop.status === 'معتمد'
                          ? 'text-[#0B5D44] dark:text-[#34D399]'
                          : prop.status === 'مرفوض'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#B58732] dark:text-[#E5C17A]'
                      }`}
                    >
                      {prop.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9] line-clamp-2">
                    {prop.principalNote || prop.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Initiatives Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {publishedInitiatives.map((init) => {
            const isSelected = targetKind === 'initiative' && initiativeId === init.id;
            return (
              <article
                key={init.id}
                className={`glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  isSelected ? 'ring-2 ring-[#0B5D44] dark:ring-[#34D399]' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                    <span className="truncate">{init.domainName}</span>
                    <span
                      className={`font-semibold shrink-0 ${
                        init.publishedEvidencesCount === 0
                          ? 'text-[#B58732] dark:text-[#E5C17A]'
                          : 'text-[#0B5D44] dark:text-[#34D399]'
                      }`}
                    >
                      {init.publishedEvidencesCount === 0
                        ? 'تحتاج توثيقاً'
                        : `${init.publishedEvidencesCount} شواهد`}
                    </span>
                  </div>

                  <h3 className="font-editorial text-lg font-bold text-[#101A17] dark:text-[#EDF4F1] leading-snug">
                    {init.title}
                  </h3>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] line-clamp-2 leading-relaxed">
                    {init.subtitle || init.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-3">
                  <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
                    المشاركون: {init.participatingTeachersCount} · الأثر: {init.impactMetricValue}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectInitiativeForUpload(init.id)}
                      className="btn-glass-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      ارفع شاهداً
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'initiatives', initiativeId: init.id })}
                      className="px-2.5 py-2 text-xs font-medium text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#0B5D44] dark:hover:text-[#34D399] cursor-pointer whitespace-nowrap"
                    >
                      التفاصيل
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Main Split: Upload Form (7 cols) + My Evidences (5 cols) */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column (7 cols): Dual-Mode Upload Form */}
        <section
          ref={uploadFormSectionRef}
          id="teacher-upload-form"
          className="lg:col-span-7 glass-panel rounded-3xl overflow-hidden scroll-mt-24"
        >
          <div className="px-6 py-5 border-b border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                {targetKind === 'initiative'
                  ? 'رفع شاهد لمبادرة مدرسية'
                  : 'رفع شاهد لمؤشر تقويم مدرسي'}
              </h2>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                يُنشر الشاهد فوراً في المسار المختار وملف إنجازك، مع إتاحة الاعتماد والملاحظات لمدير
                المدرسة.
              </p>
            </div>

            {/* Interactive Segmented Control: Indicator vs Initiative */}
            <div className="flex items-center gap-1 p-1 glass-subtle rounded-xl shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => handleSwitchTargetKind('indicator')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  targetKind === 'indicator'
                    ? 'bg-[#0B5D44] text-white shadow-sm'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                }`}
              >
                مؤشر تقويم
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTargetKind('initiative')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  targetKind === 'initiative'
                    ? 'bg-[#B58732] text-white shadow-sm'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                }`}
              >
                مبادرة مدرسية
              </button>
            </div>
          </div>

          {/* Optional Google Drive Connection Bar */}
          <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  googleConnected
                    ? 'text-[#0B5D44] dark:text-[#34D399]'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9]'
                }`}
              />
              {googleConnected ? (
                <span className="text-[#101A17] dark:text-[#EDF4F1]">
                  مرتبط بـ Google Drive ({googleUser?.email || 'متصل'}) — سيتم حفظ المرفقات مباشرة في
                  مجلد المدرسة.
                </span>
              ) : (
                <span className="text-[#4B5D57] dark:text-[#9CB0A9]">
                  يمكنك ربط حساب Google لحفظ ملفات الشواهد مباشرة في Google Drive.
                </span>
              )}
            </div>
            {googleConnected ? (
              <button
                type="button"
                onClick={() => void disconnectGoogleWorkspace()}
                className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] hover:text-red-600 cursor-pointer"
              >
                فصل الحساب
              </button>
            ) : (
              <GoogleSignInButton
                onClick={async () => {
                  const res = await connectGoogleWorkspace();
                  if (!res.ok && res.error) {
                    setFeedback({ kind: 'error', text: res.error });
                  }
                }}
                loading={googleAuthLoading}
                label="ربط Google Drive"
              />
            )}
          </div>

          <form onSubmit={handleSubmitEvidence} className="p-6 space-y-5">
            <FloatingToast
              message={feedback?.text ?? null}
              type={feedback?.kind === 'error' ? 'err' : 'ok'}
              onClose={() => setFeedback(null)}
            />

            {targetKind === 'indicator' ? (
              <>
                {/* Priority Indicators Quick-Pick */}
                {uncoveredIndicators.length > 0 && (
                  <div className="p-3.5 rounded-2xl glass-subtle space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#B58732] dark:text-[#E5C17A]">
                      <Target className="w-3.5 h-3.5" />
                      <span>أولويات التوثيق — مؤشرات لا تزال بلا شواهد:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {uncoveredIndicators.map((ind) => (
                        <button
                          key={ind.id}
                          type="button"
                          onClick={() => handleSelectIndicatorForUpload(ind.id, ind.domainId)}
                          className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-lg bg-white/80 dark:bg-white/[0.06] border border-black/8 dark:border-white/10 text-[#101A17] dark:text-[#EDF4F1] hover:border-[#0B5D44] dark:hover:border-[#34D399] transition-colors cursor-pointer"
                        >
                          {ind.code}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Domain Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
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
                          className={`px-3 py-2.5 text-xs font-medium rounded-xl border text-right transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0B5D44] text-white border-[#0B5D44]'
                              : 'glass-subtle text-[#101A17] dark:text-[#EDF4F1] hover:border-[#0B5D44]/50'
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
                    className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                  >
                    2. اختر مؤشر الأداء المستهدف
                  </label>
                  <select
                    id="teacher-indicator"
                    value={indicatorId}
                    onChange={(e) => setIndicatorId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                  >
                    {domainIndicators.map((ind) => (
                      <option key={ind.id} value={ind.id}>
                        [{ind.code}] {ind.officialText} ({ind.publishedCount} شاهد)
                      </option>
                    ))}
                  </select>
                  {activeIndicator && (
                    <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                      المعيار: {activeIndicator.standardName} · {activeIndicator.criteriaDescription}
                    </p>
                  )}
                </div>
              </>
            ) : (
              /* Initiative Selector (Strictly independent from indicators) */
              <div className="space-y-2.5">
                <label
                  htmlFor="teacher-initiative"
                  className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                >
                  اختر المبادرة المدرسية المستهدفة *
                </label>
                <select
                  id="teacher-initiative"
                  value={initiativeId}
                  onChange={(e) => setInitiativeId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                >
                  {publishedInitiatives.map((init) => (
                    <option key={init.id} value={init.id}>
                      {init.title} ({init.publishedEvidencesCount} شاهد)
                    </option>
                  ))}
                </select>
                {activeInitiative && (
                  <div className="p-4 rounded-2xl glass-subtle space-y-1.5 text-xs">
                    <p className="text-[#4B5D57] dark:text-[#9CB0A9]">
                      <strong className="text-[#B58732] dark:text-[#E5C17A]">
                        {activeInitiative.domainName}
                      </strong>{' '}
                      <span aria-hidden="true">·</span> {activeInitiative.executingEntity}{' '}
                      <span aria-hidden="true">·</span> الأثر المستهدف:{' '}
                      <span className="font-mono tabular-nums font-bold text-[#0B5D44] dark:text-[#34D399]">
                        {activeInitiative.impactMetricValue}
                      </span>
                    </p>
                    <p className="text-[#101A17]/85 dark:text-[#E2ECE8] leading-relaxed">
                      {activeInitiative.description}
                    </p>
                    <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                      ملاحظة: شواهد المبادرات تُوثَّق وتُحتسب بشكل مستقل عن مؤشرات التقويم وتنعكس
                      مباشرة في بطاقة المبادرة وملف إنجازك.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Title & Type */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="ev-title"
                  className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                >
                  عنوان الشاهد *
                </label>
                <input
                  id="ev-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    targetKind === 'initiative'
                      ? 'مثال: توثيق تطبيق حصة تدريبية محاكية للقدرات مع طلاب ثالث ثانوي'
                      : 'مثال: تقرير تطبيق استراتيجيات التعلم النشط لطلاب المسار العام'
                  }
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ev-type"
                  className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                >
                  نوع الشاهد
                </label>
                <select
                  id="ev-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as EvidenceType)}
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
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
              {targetKind === 'indicator' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="ev-program"
                    className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                  >
                    اسم البرنامج أو الفعالية
                  </label>
                  <input
                    id="ev-program"
                    type="text"
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    placeholder="مثال: برنامج رفع نواتج التعلم في القدرات"
                    className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                  />
                </div>
              )}
              <div className={`space-y-1.5 ${targetKind === 'initiative' ? 'sm:col-span-2' : ''}`}>
                <label
                  htmlFor="ev-date"
                  className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                >
                  تاريخ التنفيذ
                </label>
                <input
                  id="ev-date"
                  type="date"
                  value={executionDate}
                  onChange={(e) => setExecutionDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-summary"
                className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
              >
                ملخص الشاهد والأثر التربوي
              </label>
              <textarea
                id="ev-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="اكتب وصفاً موجزاً لإجراءات التنفيذ وأثر الشاهد على الطلاب أو بيئة المدرسة..."
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
              />
            </div>

            {/* Highlights */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-highlights"
                className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
              >
                أبرز المخرجات الموثقة (اختياري — كل نقطة في سطر)
              </label>
              <textarea
                id="ev-highlights"
                rows={2}
                value={highlightsRaw}
                onChange={(e) => setHighlightsRaw(e.target.value)}
                placeholder={`تطبيق 4 دروس نموذجية بحضور مشرف المادة\nتحسن متوسط درجات الطلاب بنسبة 14%`}
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
              />
            </div>

            {/* File Upload + Optional External Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                  إرفاق ملف الشاهد (PDF / Word / صور)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-3 border border-dashed border-[#0B5D44]/40 dark:border-[#34D399]/40 rounded-xl glass-subtle hover:border-[#0B5D44] transition-colors cursor-pointer flex items-center gap-2.5 text-xs"
                >
                  <Upload className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399] shrink-0" />
                  <span className="truncate text-[#101A17] dark:text-[#EDF4F1]">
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
                  className="block text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1]"
                >
                  رابط Google Drive إضافي (اختياري)
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-[#4B5D57] dark:text-[#9CB0A9] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="ev-link"
                    type="url"
                    dir="ltr"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full pr-9 pl-3 py-2.5 text-xs glass-input rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                يُنشر الشاهد فوراً باسمك مع إتاحة الاعتماد الإداري من مدير المدرسة.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {submitting
                  ? 'جاري الرفع والحفظ...'
                  : targetKind === 'initiative'
                    ? 'نشر شاهد المبادرة'
                    : 'نشر شاهد المؤشر'}
              </button>
            </div>
          </form>
        </section>

        {/* Left Column (5 cols): My Submitted Evidences with Track Filter & Principal Review */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
              سجل شواهدي المرفوعة
            </h2>
            <div className="flex items-center gap-1 p-1 glass-subtle rounded-xl">
              {(
                [
                  { id: 'all', label: `الكل (${myEvidences.length})` },
                  {
                    id: 'indicator',
                    label: `المؤشرات (${teacherStats?.indicatorEvidencesCount ?? 0})`,
                  },
                  {
                    id: 'initiative',
                    label: `المبادرات (${teacherStats?.initiativeEvidencesCount ?? 0})`,
                  },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setHistoryFilter(tabItem.id)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    historyFilter === tabItem.id
                      ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                      : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          {filteredMyEvidences.length === 0 ? (
            <div className="p-8 glass-panel rounded-2xl text-center space-y-2">
              <FileText className="w-8 h-8 text-[#4B5D57]/40 dark:text-[#9CB0A9]/40 mx-auto" />
              <p className="text-sm font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                {myEvidences.length === 0
                  ? 'لم ترفع أي شواهد حتى الآن'
                  : 'لا توجد شواهد في هذا التصنيف'}
              </p>
              <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                ابدأ برفع شاهد لمؤشر تقويم أو لإحدى المبادرات المدرسية المتاحة ليبدأ بناء ملف إنجازك
                الرقمي.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMyEvidences.map((ev) => {
                const isInit = isInitiativeEvidence(ev);
                const ind = !isInit
                  ? indicatorsWithMeta.find((i) => i.id === ev.indicatorId)
                  : undefined;
                const init =
                  isInit && ev.initiativeId
                    ? initiativesWithMeta.find((i) => i.id === ev.initiativeId)
                    : undefined;

                return (
                  <article key={ev.id} className="p-5 glass-panel rounded-2xl space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                          {isInit ? (
                            <span className="font-semibold text-[#B58732] dark:text-[#E5C17A]">
                              مبادرة · {init?.title || ev.programName}
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums text-[#0B5D44] dark:text-[#34D399] font-semibold">
                              مؤشر {ind?.code || ev.indicatorId}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ev.executionDate}</span>
                        </div>
                        {renderReviewBadge(ev)}
                      </div>

                      <h3 className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1] leading-snug">
                        {ev.title}
                      </h3>
                    </div>

                    <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] line-clamp-2 leading-relaxed">
                      {ev.summary}
                    </p>

                    {ev.reviewNote && (
                      <div className="p-3 rounded-xl glass-subtle text-xs space-y-0.5">
                        <p className="font-bold text-[#B58732] dark:text-[#E5C17A]">
                          ملاحظة مدير المدرسة {ev.reviewedAt ? `(${ev.reviewedAt})` : ''}:
                        </p>
                        <p className="text-[#101A17] dark:text-[#EDF4F1] leading-relaxed">
                          {ev.reviewNote}
                        </p>
                      </div>
                    )}

                    <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="inline-flex items-center gap-1 text-[#0B5D44] dark:text-[#34D399] font-semibold hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة
                        </button>
                        {ind && (
                          <button
                            type="button"
                            onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                            className="text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white cursor-pointer"
                          >
                            عرض المؤشر
                          </button>
                        )}
                        {init && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ view: 'initiatives', initiativeId: init.id })
                            }
                            className="text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white cursor-pointer"
                          >
                            بطاقة المبادرة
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

      {/* Printable Certificate Modal */}
      <TeacherCertificateModal
        stats={showCertificate && teacherStats ? teacherStats : null}
        onClose={() => setShowCertificate(false)}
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
        description={`هل أنت متأكد من حذف الشاهد "${deleteTarget?.title || ''}" من سجلك؟ لا يمكن التراجع عن هذا الإجراء.`}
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
