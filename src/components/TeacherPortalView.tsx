import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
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
import {
  buildDomainSubfolderName,
  buildSchoolUrl,
  uploadFileViaSchoolBridge,
} from '../services/schoolCloudSync';
import { GoogleSignInButton } from './GoogleSignInButton';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { ConfirmActionModal } from './ConfirmActionModal';
import { TeacherCertificateModal } from './TeacherCertificateModal';
import { FloatingToast } from './FloatingToast';
import { EvidenceRevisionModal } from './EvidenceRevisionModal';
import { TeacherFieldToolsSection } from './TeacherFieldToolsSection';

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

  const publishedInitiatives = useMemo(() => {
    const pub = initiativesWithMeta.filter((i) => i.published);
    if (!loggedInTeacher) return pub;
    return pub.filter(
      (i) =>
        !i.assignedTeacherIds ||
        i.assignedTeacherIds.length === 0 ||
        i.assignedTeacherIds.includes(loggedInTeacher.id)
    );
  }, [initiativesWithMeta, loggedInTeacher]);

  const availableIndicators = useMemo(() => {
    if (!loggedInTeacher) return indicatorsWithMeta;
    return indicatorsWithMeta.filter(
      (i) =>
        !i.assignedTeacherIds ||
        i.assignedTeacherIds.length === 0 ||
        i.assignedTeacherIds.includes(loggedInTeacher.id)
    );
  }, [indicatorsWithMeta, loggedInTeacher]);

  const assignedIndicators = useMemo(() => {
    if (!loggedInTeacher) return [];
    return indicatorsWithMeta.filter(
      (i) => Array.isArray(i.assignedTeacherIds) && i.assignedTeacherIds.includes(loggedInTeacher.id)
    );
  }, [indicatorsWithMeta, loggedInTeacher]);

  const assignedInitiatives = useMemo(() => {
    if (!loggedInTeacher) return [];
    return initiativesWithMeta.filter(
      (i) =>
        i.published &&
        Array.isArray(i.assignedTeacherIds) &&
        i.assignedTeacherIds.includes(loggedInTeacher.id)
    );
  }, [initiativesWithMeta, loggedInTeacher]);

  const improvementTasksSectionRef = useRef<HTMLElement | null>(null);
  const historySectionRef = useRef<HTMLElement | null>(null);

  const myImprovementTasks = useMemo(() => {
    if (!loggedInTeacher) return [];
    const items = state.readiness?.improvementPlan || [];
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return items
      .filter((item) => {
        const byId =
          Array.isArray(item.responsibleTeacherIds) &&
          item.responsibleTeacherIds.includes(loggedInTeacher.id);
        const byName =
          item.responsible &&
          loggedInTeacher.name &&
          item.responsible.includes(loggedInTeacher.name);
        return byId || byName;
      })
      .map((item) => {
        let daysLeft: number | null = null;
        if (item.targetDate) {
          const target = new Date(`${item.targetDate}T00:00:00`);
          if (!Number.isNaN(target.getTime())) {
            daysLeft = Math.round((target.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
          }
        }
        const indicator = indicatorsWithMeta.find((ind) => ind.id === item.indicatorId);
        return { ...item, daysLeft, indicator };
      })
      .sort((a, b) => {
        if (a.status === 'مكتمل' && b.status !== 'مكتمل') return 1;
        if (a.status !== 'مكتمل' && b.status === 'مكتمل') return -1;
        return (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999);
      });
  }, [state.readiness?.improvementPlan, loggedInTeacher, indicatorsWithMeta]);

  const activeImprovementTasks = useMemo(
    () => myImprovementTasks.filter((t) => t.status !== 'مكتمل'),
    [myImprovementTasks]
  );

  const nearestImprovementTask = activeImprovementTasks[0];

  // Login form state
  const [civilIdInput, setCivilIdInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Upload form target mode (Indicator vs Initiative — strictly independent)
  const [targetKind, setTargetKind] = useState<EvidenceTargetKind>(
    preselectInitiativeId ? 'initiative' : 'indicator'
  );
  const [selectedDomainId, setSelectedDomainId] = useState<string>(state.domains[0]?.id || 'dom-1');
  const domainIndicators = useMemo(
    () => availableIndicators.filter((i) => i.domainId === selectedDomainId),
    [availableIndicators, selectedDomainId]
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
  const [linkedImprovementPlanId, setLinkedImprovementPlanId] = useState<string | null>(null);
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
  const [revisionEvidence, setRevisionEvidence] = useState<EvidenceItem | null>(null);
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
    () => availableIndicators.filter((i) => !i.isComplete).slice(0, 4),
    [availableIndicators]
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
    const firstInDomain = availableIndicators.find((i) => i.domainId === nextDomainId);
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

  const handleSelectImprovementTaskForUpload = (
    planItemId: string,
    indId: string,
    domId: string,
    goalTitle: string
  ) => {
    setTargetKind('indicator');
    setSelectedDomainId(domId);
    setIndicatorId(indId);
    setLinkedImprovementPlanId(planItemId);
    setTitle(`تنفيذ هدف تحسيني: ${goalTitle}`);
    setProgramName('خطة التحسين والتطوير المدرسية');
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
      const targetIndMeta = targetKind === 'indicator' ? indicatorsWithMeta.find((i) => i.id === indicatorId) : undefined;
      const domainSubfolder = buildDomainSubfolderName({
        domainCode: targetIndMeta?.domainCode,
        domainName: targetIndMeta?.domainName,
        isInitiative: targetKind === 'initiative',
      });

      if (useSchoolBridge && selectedFile) {
        const uploaded = await uploadFileViaSchoolBridge({
          schoolId,
          teacherCivilId: loggedInTeacher.civilId,
          file: selectedFile,
          subfolderName: domainSubfolder,
        });
        finalFileName = uploaded.name;
        finalFileSize = uploaded.size;
        finalExternalUrl = uploaded.webViewLink;
        driveFileId = uploaded.id;
      } else if (uploadToDrive && selectedFile && googleConnected) {
        const uploaded = await uploadFileToGoogleDrive(
          selectedFile,
          state.cloudConfig.driveFolderId || undefined,
          domainSubfolder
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
        improvementPlanItemId: !isInit && linkedImprovementPlanId ? linkedImprovementPlanId : undefined,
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
      setLinkedImprovementPlanId(null);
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
            <div className="px-7 py-7 bg-gradient-to-br from-[#1D4ED8] to-[#0F2A6B] text-white space-y-2 border-b border-white/15">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#2DD4BF] font-semibold">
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
                  <p className="text-xs font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    رفع شاهد لمبادرة مدرسية
                  </p>
                  <p className="text-xs text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    سجّل دخولك برقم السجل المدني لرفع شاهدك مباشرة على{' '}
                    <strong>{preselectedInit.title}</strong>.
                  </p>
                </div>
              )}

              {state.teachers.length === 0 && cloudDbStatus === 'loading' ? (
                <div className="p-6 rounded-2xl glass-subtle text-center space-y-3">
                  <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#1D4ED8]/25 border-t-[#1D4ED8] dark:border-[#38BDF8]/25 dark:border-t-[#38BDF8] animate-spin" />
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    جاري تحميل بيانات المدرسة وقائمة المعلمين...
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    يتم الاتصال بقاعدة البيانات السحابية للمدرسة ({schoolId})
                  </p>
                </div>
              ) : state.teachers.length === 0 ? (
                <div className="p-5 rounded-2xl glass-subtle space-y-3">
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    لم يتم إضافة قائمة المعلمين بعد
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    يرجى التواصل مع مدير المدرسة لإضافة أسماء المعلمين وأرقام السجل المدني في لوحة
                    التحكم الخاصة بالمدرسة، ثم إعادة المحاولة.
                  </p>
                  {cloudDbError && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-xl">
                      {cloudDbError}
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleTeacherLogin} className="space-y-5">
                  <div className="space-y-2">
                    <label
                      htmlFor="teacher-civil-id"
                      className="block text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]"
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
                      className="glass-input w-full px-4 py-3.5 text-base font-mono tabular-nums tracking-wider rounded-2xl text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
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

              <div className="pt-5 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] dark:text-[#94A3B8]">
                <span>
                  إجمالي المعلمين المسجلين:{' '}
                  <strong className="font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                    {state.teachers.length}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  دخول خاص ومؤمّن لكل معلم
                </span>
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
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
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
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
        <Clock className="w-3.5 h-3.5" />
        قيد المراجعة
      </span>
    );
  };

  return (
    <div className="pb-28 md:pb-20 space-y-10">
      {/* Top Urgent Alert Banner for Assigned Improvement Plan Goals */}
      {activeImprovementTasks.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 -mt-4">
          <div
            className={`rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border shadow-md ${
              (nearestImprovementTask?.daysLeft ?? 99) <= 3
                ? 'bg-gradient-to-l from-rose-600 via-rose-700 to-amber-700 text-white border-rose-400/30'
                : 'bg-gradient-to-l from-[#0F2A6B] via-[#1D4ED8] to-[#0D9488] text-white border-white/20'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-amber-200" />
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                    تنبيه خطة التحسين المدرسية
                  </span>
                  {nearestImprovementTask?.daysLeft !== null &&
                    nearestImprovementTask?.daysLeft !== undefined && (
                      <span className="px-2.5 py-0.5 rounded-full bg-black/25 font-mono text-[11px] font-bold">
                        {nearestImprovementTask.daysLeft < 0
                          ? `متأخر بـ ${Math.abs(nearestImprovementTask.daysLeft)} يوم`
                          : nearestImprovementTask.daysLeft === 0
                            ? 'أقرب موعد تنفيذ: اليوم!'
                            : `أقرب موعد تنفيذ بعد ${nearestImprovementTask.daysLeft} يوم`}
                      </span>
                    )}
                </div>
                <p className="text-sm sm:text-base font-bold">
                  لديك {activeImprovementTasks.length}{' '}
                  {activeImprovementTasks.length === 1
                    ? 'هدف تحسيني مسند إليك'
                    : 'أهداف تحسينية مسندة إليك'}{' '}
                  يتطلب التنفيذ وتوثيق الشاهد
                </p>
                {nearestImprovementTask && (
                  <p className="text-xs text-white/90">
                    الأقرب تنفيذاً: <strong>{nearestImprovementTask.goal}</strong> (الموعد:{' '}
                    <span className="font-mono">{nearestImprovementTask.targetDate}</span>)
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                improvementTasksSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
              className="px-4 py-2.5 rounded-xl bg-white text-[#0F2A6B] font-bold text-xs shadow-sm hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              عرض الأهداف والعدّ التنازلي
            </button>
          </div>
        </section>
      )}

      {/* Auto-Unlocked Appreciation Certificate Celebration Banner */}
      {(teacherStats?.approvedEvidencesCount || 0) >= 1 && (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 -mt-4">
          <div className="rounded-2xl bg-gradient-to-l from-[#1D4ED8] via-[#1E40AF] to-[#0D9488] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6 text-[#5EEAD4]" />
              </span>
              <div className="space-y-1">
                <p className="font-editorial text-base sm:text-lg font-bold">
                  تهانينا أ. {loggedInTeacher.name}! شهادة الشكر والتقدير جاهزة الآن
                </p>
                <p className="text-xs text-white/85 leading-relaxed">
                  تم اعتماد ({teacherStats?.approvedEvidencesCount}) شاهد لك من قِبل مدير{' '}
                  {state.profile.schoolName}. يمكنك استعراض وطباعة شهادة الشكر الرسمية المزوّدة
                  بباركود التحقق الرقمي.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCertificate(true)}
              className="px-5 py-2.5 text-xs font-bold bg-white text-[#1D4ED8] hover:bg-white/95 rounded-xl inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-sm"
            >
              <Award className="w-4 h-4" />
              عرض وطباعة الشهادة الآن
            </button>
          </div>
        </section>
      )}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
        <div className="glass-panel rounded-3xl p-7 md:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <span className="font-bold text-[#1D4ED8] dark:text-[#38BDF8]">بوابة المعلم</span>
                <span aria-hidden="true">·</span>
                <span>{state.profile.schoolName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  السجل المدني: {cleanCivilId(loggedInTeacher.civilId)}
                </span>
              </div>
              <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                أهلاً بك، أ. {loggedInTeacher.name}
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                التخصص: {loggedInTeacher.specialty} · وسام التميز:{' '}
                <strong className="text-[#1D4ED8] dark:text-[#38BDF8]">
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
              {(teacherStats?.approvedEvidencesCount || 0) >= 1 ? (
                <button
                  type="button"
                  onClick={() => setShowCertificate(true)}
                  className="btn-glass-gold inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-4 h-4" />
                  شهادة الشكر المعتمدة (PDF)
                </button>
              ) : (
                <span
                  title="تُفتح شهادة الشكر تلقائياً فور اعتماد أول شاهد لك من مدير المدرسة"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[11px] font-medium rounded-xl glass-subtle text-[#475569] dark:text-[#94A3B8] whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5 opacity-60" />
                  الشهادة تُفتح بعد اعتماد أول شاهد
                </span>
              )}
              <button
                type="button"
                onClick={handleCopyPortfolioLink}
                className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? (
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
                onClick={logoutTeacher}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                خروج
              </button>
            </div>
          </div>

          {/* 5-Column Independent Teacher KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-t border-black/8 dark:border-white/10 pt-6 gap-6">
            <div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي الشواهد</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                {teacherStats?.evidencesCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">شواهد المؤشرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#38BDF8] mt-1">
                {teacherStats?.indicatorEvidencesCount ?? 0}
                <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] mr-1">
                  ({teacherStats?.coveredIndicatorsCount ?? 0} مؤشر)
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">شواهد المبادرات</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#2DD4BF] mt-1">
                {teacherStats?.initiativeEvidencesCount ?? 0}
                <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] mr-1">
                  ({teacherStats?.coveredInitiativesCount ?? 0} مبادرة)
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">المعتمدة من المدير</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#38BDF8] mt-1">
                {teacherStats?.approvedEvidencesCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">آخر تاريخ توثيق</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] mt-2">
                {teacherStats?.lastUploadDate || '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Assigned Improvement Plan Tasks with Live Countdown per Goal */}
      {myImprovementTasks.length > 0 && (
        <section ref={improvementTasksSectionRef} className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="glass-panel rounded-3xl p-6 space-y-4 border border-[#0D9488]/25">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold">
                  <ClipboardList className="w-3.5 h-3.5" />
                  خطة التحسين والتطوير المدرسية
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  الأهداف التحسينية المسندة إليك ({myImprovementTasks.length})
                </h2>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                يعرض العدّ التنازلي الأيام المتبقية لموعد تنفيذ كل هدف تحسيني.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {myImprovementTasks.map((task) => {
                const isDone = task.status === 'مكتمل';
                const d = task.daysLeft;
                let countdownLabel = 'موعد غير محدد';
                let countdownClass =
                  'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-[#94A3B8]';

                if (isDone) {
                  countdownLabel = 'تم الإنجاز ✓';
                  countdownClass =
                    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
                } else if (d !== null) {
                  if (d < 0) {
                    countdownLabel = `متأخر بـ ${Math.abs(d)} يوم`;
                    countdownClass =
                      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30';
                  } else if (d === 0) {
                    countdownLabel = 'موعد التنفيذ اليوم!';
                    countdownClass =
                      'bg-rose-600 text-white border border-rose-600';
                  } else if (d <= 3) {
                    countdownLabel = `متبقي ${d} ${d === 1 ? 'يوم' : 'أيام'} — عاجل`;
                    countdownClass =
                      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35';
                  } else {
                    countdownLabel = `متبقي ${d} يوم للتنفيذ`;
                    countdownClass =
                      'bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] border border-[#1D4ED8]/25';
                  }
                }

                return (
                  <div
                    key={task.id}
                    className="p-4 rounded-2xl glass-subtle flex flex-col justify-between gap-3.5 border border-black/6 dark:border-white/10"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                          مؤشر {task.indicator?.code || '—'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${countdownClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {countdownLabel}
                        </span>
                      </div>

                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                        الهدف: {task.goal}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                        الإجراء المطلوب: {task.actionStep}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569] dark:text-[#94A3B8] pt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Calendar className="w-3 h-3" />
                          الموعد: {task.targetDate}
                        </span>
                        <span>الحالة: {task.status}</span>
                        {task.responsible && (
                          <span>فريق التنفيذ: {task.responsible}</span>
                        )}
                      </div>
                    </div>

                    {!isDone && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectImprovementTaskForUpload(
                            task.id,
                            task.indicatorId,
                            task.domainId,
                            task.goal
                          )
                        }
                        className="btn-glass-primary w-full py-2 px-3 text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        رفع شاهد تنفيذ الإجراء الآن
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Assigned Field Inspection & Classroom Observation Tools */}
      <TeacherFieldToolsSection
        onNotice={(text, type) =>
          setFeedback({ kind: type === 'err' ? 'error' : 'success', text })
        }
      />

      {/* Assigned Indicators & Initiatives Section */}
      {(assignedIndicators.length > 0 || assignedInitiatives.length > 0) && (
        <section className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="glass-panel rounded-3xl p-6 space-y-4 border border-[#1D4ED8]/20 dark:border-[#38BDF8]/25">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold">
                  <Target className="w-3.5 h-3.5" />
                  تكليف مباشر من إدارة المدرسة
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  المؤشرات والمبادرات المسندة إليك ({assignedIndicators.length + assignedInitiatives.length})
                </h2>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                اضغط «رفع شاهد الآن» للانتقال مباشرة إلى نموذج التوثيق مع تحديد المؤشر أو المبادرة تلقائياً.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {assignedIndicators.map((ind) => {
                const myIndEvs = ind.evidences.filter(
                  (ev) =>
                    ev.teacherId === loggedInTeacher.id ||
                    (ev.teacherCivilId &&
                      cleanCivilId(ev.teacherCivilId) === cleanCivilId(loggedInTeacher.civilId))
                );
                const hasApproved = myIndEvs.some((ev) => getEvidenceReviewStatus(ev) === 'معتمد');
                return (
                  <div
                    key={ind.id}
                    className="p-4 rounded-2xl glass-subtle flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                          مؤشر {ind.code}
                        </span>
                        {hasApproved ? (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            معتمد ({myIndEvs.length} شاهد) ✓
                          </span>
                        ) : myIndEvs.length > 0 ? (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            قيد المراجعة ({myIndEvs.length})
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            مطلوب رفع شاهد
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                        {ind.officialText}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        {ind.domainName} · {ind.standardName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectIndicatorForUpload(ind.id, ind.domainId)}
                      className="btn-glass-primary w-full py-2 px-3 text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      رفع شاهد لهذا المؤشر
                    </button>
                  </div>
                );
              })}

              {assignedInitiatives.map((init) => {
                const myInitEvs = init.evidences.filter(
                  (ev) =>
                    ev.teacherId === loggedInTeacher.id ||
                    (ev.teacherCivilId &&
                      cleanCivilId(ev.teacherCivilId) === cleanCivilId(loggedInTeacher.civilId))
                );
                const hasApproved = myInitEvs.some((ev) => getEvidenceReviewStatus(ev) === 'معتمد');
                return (
                  <div
                    key={init.id}
                    className="p-4 rounded-2xl glass-subtle flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold">
                          مبادرة مسندة إليك
                        </span>
                        {hasApproved ? (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            معتمد ({myInitEvs.length} شاهد) ✓
                          </span>
                        ) : myInitEvs.length > 0 ? (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            قيد المراجعة ({myInitEvs.length})
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            مطلوب رفع شاهد
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {init.title}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        {init.domainName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectInitiativeForUpload(init.id)}
                      className="btn-glass-gold w-full py-2 px-3 text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      رفع شاهد لهذه المبادرة
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Open School Initiatives Showcase for Teacher Participation */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
              مسار مستقل عن المؤشرات · المشاركة الميدانية
            </p>
            <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              المبادرات المدرسية المتاحة لرفع الشواهد
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowProposalForm((prev) => !prev)}
            className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer self-start sm:self-auto whitespace-nowrap"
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
              <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                تقديم مقترح مبادرة نوعية لمدير المدرسة
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                يُرفع المقترح باسمك إلى لوحة تحكم المدير، وبمجرد اعتماده ينشر رسمياً ضمن مبادرات
                المدرسة ويتاح لرفع الشواهد.
              </p>
            </div>

            {propFeedback && (
              <div className="p-3.5 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/10 border border-[#1D4ED8]/25 text-xs text-[#1D4ED8] dark:text-[#38BDF8] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{propFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  عنوان المبادرة المقترحة *
                </label>
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="مثال: مبادرة المختبر الذكي للابتكار الطلابي"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  المجال المرتبط
                </label>
                <select
                  value={propDomainId}
                  onChange={(e) => setPropDomainId(e.target.value)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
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
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  وصف مختصر للمبادرة
                </label>
                <input
                  type="text"
                  value={propSubtitle}
                  onChange={(e) => setPropSubtitle(e.target.value)}
                  placeholder="فكرة موجزة في سطر واحد"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  الفئة المستهدفة
                </label>
                <input
                  type="text"
                  value={propAudience}
                  onChange={(e) => setPropAudience(e.target.value)}
                  placeholder="مثال: طلاب الصف الثاني والثالث الثانوي"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  تفاصيل وآلية التنفيذ *
                </label>
                <textarea
                  rows={2}
                  required
                  value={propDescription}
                  onChange={(e) => setPropDescription(e.target.value)}
                  placeholder="اشرح فكرة المبادرة وكيفية تنفيذها داخل المدرسة..."
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  الأثر المتوقع على الطلاب والمدرسة
                </label>
                <textarea
                  rows={2}
                  value={propImpact}
                  onChange={(e) => setPropImpact(e.target.value)}
                  placeholder="مثال: رفع نواتج التعلم وتنمية مهارات البحث العلمي لدى 120 طالباً"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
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
            <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              مقترحات المبادرات المرسلة منك ({myProposals.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myProposals.map((prop) => (
                <div
                  key={prop.id}
                  className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-black/6 dark:border-white/8 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      {prop.title}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        prop.status === 'معتمد'
                          ? 'text-[#1D4ED8] dark:text-[#38BDF8]'
                          : prop.status === 'مرفوض'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0D9488] dark:text-[#2DD4BF]'
                      }`}
                    >
                      {prop.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] line-clamp-2">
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
                  isSelected ? 'ring-2 ring-[#1D4ED8] dark:ring-[#38BDF8]' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    <span className="truncate">{init.domainName}</span>
                    <span
                      className={`font-semibold shrink-0 ${
                        init.publishedEvidencesCount === 0
                          ? 'text-[#0D9488] dark:text-[#2DD4BF]'
                          : 'text-[#1D4ED8] dark:text-[#38BDF8]'
                      }`}
                    >
                      {init.publishedEvidencesCount === 0
                        ? 'تحتاج توثيقاً'
                        : `${init.publishedEvidencesCount} شواهد`}
                    </span>
                  </div>

                  <h3 className="font-editorial text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                    {init.title}
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                    {init.subtitle || init.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-3">
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] tabular-nums">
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
                      className="px-2.5 py-2 text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] cursor-pointer whitespace-nowrap"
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
              <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {targetKind === 'initiative'
                  ? 'رفع شاهد لمبادرة مدرسية'
                  : 'رفع شاهد لمؤشر تقويم مدرسي'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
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
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                مؤشر تقويم
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTargetKind('initiative')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  targetKind === 'initiative'
                    ? 'bg-[#0D9488] text-white shadow-sm'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                مبادرة مدرسية
              </button>
            </div>
          </div>

          {/* School Drive Bridge Status / Optional Google Drive Connection Bar */}
          {state.cloudConfig.driveBridgeReady ? (
            <div className="px-6 py-3.5 bg-emerald-500/[0.08] border-b border-emerald-500/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  الرفع التلقائي لمجلد المدرسة مفعّل — أي ملف ترفعه يُحفظ مباشرة في Google Drive الخاص بـ «{state.profile.schoolName}» دون حاجة لتسجيل دخولك في Google.
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                جاهز للرفع المباشر ✓
              </span>
            </div>
          ) : (
            <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <Cloud
                  className={`w-4 h-4 shrink-0 ${
                    googleConnected
                      ? 'text-[#1D4ED8] dark:text-[#38BDF8]'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                />
                {googleConnected ? (
                  <span className="text-[#0F172A] dark:text-[#F1F5F9]">
                    مرتبط بـ Google Drive ({googleUser?.email || 'متصل'}) — سيتم حفظ المرفقات مباشرة في
                    مجلد المدرسة.
                  </span>
                ) : (
                  <span className="text-[#475569] dark:text-[#94A3B8]">
                    يمكنك ربط حساب Google لحفظ ملفات الشواهد مباشرة في Google Drive.
                  </span>
                )}
              </div>
              {googleConnected ? (
                <button
                  type="button"
                  onClick={() => void disconnectGoogleWorkspace()}
                  className="text-xs text-[#475569] dark:text-[#94A3B8] hover:text-red-600 cursor-pointer"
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
          )}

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
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                      <Target className="w-3.5 h-3.5" />
                      <span>أولويات التوثيق — مؤشرات لا تزال بلا شواهد:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {uncoveredIndicators.map((ind) => (
                        <button
                          key={ind.id}
                          type="button"
                          onClick={() => handleSelectIndicatorForUpload(ind.id, ind.domainId)}
                          className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-lg bg-white/80 dark:bg-white/[0.06] border border-black/8 dark:border-white/10 text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] dark:hover:border-[#38BDF8] transition-colors cursor-pointer"
                        >
                          {ind.code}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Domain Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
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
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'glass-subtle text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8]/50'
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
                    className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    2. اختر مؤشر الأداء المستهدف
                  </label>
                  <select
                    id="teacher-indicator"
                    value={indicatorId}
                    onChange={(e) => setIndicatorId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    {domainIndicators.map((ind) => {
                      const isAssignedToMe =
                        loggedInTeacher &&
                        Array.isArray(ind.assignedTeacherIds) &&
                        ind.assignedTeacherIds.includes(loggedInTeacher.id);
                      return (
                        <option key={ind.id} value={ind.id}>
                          {isAssignedToMe ? '★ [مسند إليك] ' : ''}[{ind.code}] {ind.officialText} (
                          {ind.publishedCount} شاهد)
                        </option>
                      );
                    })}
                  </select>
                  {activeIndicator && (
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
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
                  className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  اختر المبادرة المدرسية المستهدفة *
                </label>
                <select
                  id="teacher-initiative"
                  value={initiativeId}
                  onChange={(e) => setInitiativeId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  {publishedInitiatives.map((init) => {
                    const isAssignedToMe =
                      loggedInTeacher &&
                      Array.isArray(init.assignedTeacherIds) &&
                      init.assignedTeacherIds.includes(loggedInTeacher.id);
                    return (
                      <option key={init.id} value={init.id}>
                        {isAssignedToMe ? '★ [مسندة إليك] ' : ''}
                        {init.title} ({init.publishedEvidencesCount} شاهد)
                      </option>
                    );
                  })}
                </select>
                {activeInitiative && (
                  <div className="p-4 rounded-2xl glass-subtle space-y-1.5 text-xs">
                    <p className="text-[#475569] dark:text-[#94A3B8]">
                      <strong className="text-[#0D9488] dark:text-[#2DD4BF]">
                        {activeInitiative.domainName}
                      </strong>{' '}
                      <span aria-hidden="true">·</span> {activeInitiative.executingEntity}{' '}
                      <span aria-hidden="true">·</span> الأثر المستهدف:{' '}
                      <span className="font-mono tabular-nums font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                        {activeInitiative.impactMetricValue}
                      </span>
                    </p>
                    <p className="text-[#0F172A]/85 dark:text-[#E2E8F0] leading-relaxed">
                      {activeInitiative.description}
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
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
                  className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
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
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ev-type"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  نوع الشاهد
                </label>
                <select
                  id="ev-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as EvidenceType)}
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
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
                    className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    اسم البرنامج أو الفعالية
                  </label>
                  <input
                    id="ev-program"
                    type="text"
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    placeholder="مثال: برنامج رفع نواتج التعلم في القدرات"
                    className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
              )}
              <div className={`space-y-1.5 ${targetKind === 'initiative' ? 'sm:col-span-2' : ''}`}>
                <label
                  htmlFor="ev-date"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  تاريخ التنفيذ
                </label>
                <input
                  id="ev-date"
                  type="date"
                  value={executionDate}
                  onChange={(e) => setExecutionDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-summary"
                className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
              >
                ملخص الشاهد والأثر التربوي
              </label>
              <textarea
                id="ev-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="اكتب وصفاً موجزاً لإجراءات التنفيذ وأثر الشاهد على الطلاب أو بيئة المدرسة..."
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            {/* Highlights */}
            <div className="space-y-1.5">
              <label
                htmlFor="ev-highlights"
                className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
              >
                أبرز المخرجات الموثقة (اختياري — كل نقطة في سطر)
              </label>
              <textarea
                id="ev-highlights"
                rows={2}
                value={highlightsRaw}
                onChange={(e) => setHighlightsRaw(e.target.value)}
                placeholder={`تطبيق 4 دروس نموذجية بحضور مشرف المادة\nتحسن متوسط درجات الطلاب بنسبة 14%`}
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            {/* File Upload + Optional External Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  إرفاق ملف الشاهد (PDF / Word / صور)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-3 border border-dashed border-[#1D4ED8]/40 dark:border-[#38BDF8]/40 rounded-xl glass-subtle hover:border-[#1D4ED8] transition-colors cursor-pointer flex items-center gap-2.5 text-xs"
                >
                  <Upload className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8] shrink-0" />
                  <span className="truncate text-[#0F172A] dark:text-[#F1F5F9]">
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
                  className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  رابط Google Drive إضافي (اختياري)
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="ev-link"
                    type="url"
                    dir="ltr"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full pr-9 pl-3 py-2.5 text-xs glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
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
        <section ref={historySectionRef} className="lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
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
                      ? 'bg-white dark:bg-[#173028] text-[#1D4ED8] dark:text-[#38BDF8] shadow-sm'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          {filteredMyEvidences.length === 0 ? (
            <div className="p-8 glass-panel rounded-2xl text-center space-y-2">
              <FileText className="w-8 h-8 text-[#475569]/40 dark:text-[#94A3B8]/40 mx-auto" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {myEvidences.length === 0
                  ? 'لم ترفع أي شواهد حتى الآن'
                  : 'لا توجد شواهد في هذا التصنيف'}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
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
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                          {isInit ? (
                            <span className="font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                              مبادرة · {init?.title || ev.programName}
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums text-[#1D4ED8] dark:text-[#38BDF8] font-semibold">
                              مؤشر {ind?.code || ev.indicatorId}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ev.executionDate}</span>
                        </div>
                        {renderReviewBadge(ev)}
                      </div>

                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                        {ev.title}
                      </h3>
                    </div>

                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {ev.summary}
                    </p>

                    {ev.reviewNote && (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs space-y-2">
                        <div className="space-y-0.5">
                          <p className="font-bold text-amber-800 dark:text-amber-300">
                            ملاحظة مدير المدرسة {ev.reviewedAt ? `(${ev.reviewedAt})` : ''}:
                          </p>
                          <p className="text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                            {ev.reviewNote}
                          </p>
                        </div>
                        {getEvidenceReviewStatus(ev) === 'يحتاج تحسين' && (
                          <button
                            type="button"
                            onClick={() => setRevisionEvidence(ev)}
                            className="btn-glass-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold rounded-xl cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            تعديل الشاهد وإعادة إرساله للاعتماد
                          </button>
                        )}
                      </div>
                    )}

                    <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewEvidence(ev)}
                          className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#38BDF8] font-semibold hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة
                        </button>
                        {ind && (
                          <button
                            type="button"
                            onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                            className="text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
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
                            className="text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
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

      <EvidenceRevisionModal
        evidence={revisionEvidence}
        onClose={() => setRevisionEvidence(null)}
        onSuccess={(msg) => setFeedback({ kind: 'success', text: msg })}
      />

      {/* Mobile-First Sticky Bottom Quick Action Bar */}
      <nav
        aria-label="التنقل السريع للمعلم"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 glass-modal rounded-2xl p-1.5 grid grid-cols-4 gap-1 shadow-2xl border border-white/25 no-print"
      >
        <button
          type="button"
          onClick={() => {
            if (improvementTasksSectionRef.current) {
              improvementTasksSectionRef.current.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[10px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#1D4ED8]/10 transition-colors cursor-pointer relative"
        >
          <Target className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
          <span>المهام</span>
          {activeImprovementTasks.length > 0 && (
            <span className="absolute top-1 left-3 w-2 h-2 rounded-full bg-rose-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            uploadFormSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[10px] font-bold bg-gradient-to-l from-[#1D4ED8] to-[#0D9488] text-white shadow-sm cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span>رفع شاهد</span>
        </button>

        <button
          type="button"
          onClick={() =>
            historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[10px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#1D4ED8]/10 transition-colors cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
          <span>شواهدي ({myEvidences.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if ((teacherStats?.approvedEvidencesCount || 0) >= 1) {
              setShowCertificate(true);
            } else {
              setFeedback({
                kind: 'error',
                text: 'تُفتح شهادة الشكر تلقائياً فور اعتماد أول شاهد لك من مدير المدرسة.',
              });
            }
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[10px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#1D4ED8]/10 transition-colors cursor-pointer"
        >
          <Award className="w-4 h-4 text-amber-500" />
          <span>شهادتي</span>
        </button>
      </nav>
    </div>
  );
};
