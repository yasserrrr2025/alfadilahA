import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Archive,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FolderPlus,
  ImagePlus,
  Layers,
  Lightbulb,
  Link2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Upload,
  UploadCloud,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  TeacherStats,
  usePortal,
} from '../context/PortalContext';
import {
  EvidenceItem,
  EvidenceTargetKind,
  EvidenceType,
  PortalRoute,
  ReviewStatus,
  Teacher,
} from '../types/portal';
import {
  cleanCivilId,
  downloadTeachersTemplateXlsx,
  exportTeachersReportXlsx,
  parseTeacherUploadFile,
  smartParseTeacherMatrix,
  SmartParseResult,
} from '../services/smartExcel';
import {
  createSchoolGoogleSheet,
  ensureSchoolDriveFolder,
  getSpreadsheetMetadata,
  readSheetRows,
  syncPortalDataToGoogleSheet,
  uploadFileToGoogleDrive,
} from '../services/googleWorkspace';
import { buildSchoolUrl } from '../services/schoolCloudSync';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { TeacherCertificateModal } from './TeacherCertificateModal';
import { FloatingToast } from './FloatingToast';
import { SchoolQrShareModal } from './SchoolQrShareModal';
import { SchoolAccreditationDossierModal } from './SchoolAccreditationDossierModal';
import { ReadinessCenterView } from './ReadinessCenterView';
import { TeacherReportPrintPortal } from './TeacherReportPrintPortal';
import { GapAssignmentsView } from './GapAssignmentsView';

interface AdminDashboardViewProps {
  onNavigate: (route: PortalRoute) => void;
}

type AdminTab =
  | 'teachers'
  | 'teacher-report'
  | 'cloud'
  | 'evidences'
  | 'gaps'
  | 'framework'
  | 'readiness'
  | 'initiatives'
  | 'profile';

const EVIDENCE_TYPES: EvidenceType[] = [
  'وثيقة رسمية',
  'تقرير تحليلي',
  'محضر اجتماع',
  'معرض صور',
  'مبادرة نوعية',
  'شهادة اعتماد',
];

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ onNavigate }) => {
  const {
    state,
    schoolId,
    setActiveSchoolId,
    exitToPlatformHome,
    cloudDbStatus,
    cloudDbError,
    syncSchoolNow,
    summary,
    indicatorsWithMeta,
    initiativesWithMeta,
    teacherStatsList,
    googleUser,
    googleConnected,
    googleAuthLoading,
    connectGoogleWorkspace,
    disconnectGoogleWorkspace,
    logoutAdmin,
    addTeacher,
    addTeachersBulk,
    deleteTeacher,
    addEvidence,
    reviewEvidence,
    deleteEvidence,
    addDomain,
    deleteDomain,
    addIndicator,
    deleteIndicator,
    upgradeToOfficialEtec2026,
    addInitiative,
    deleteInitiative,
    approveInitiativeProposal,
    rejectInitiativeProposal,
    deleteInitiativeProposal,
    updateSchoolProfile,
    updateCloudConfig,
    exportJsonBackup,
    importJsonBackup,
    startNewAcademicYear,
    exportEvidenceCsv,
    resetToDefaults,
  } = usePortal();

  const [tab, setTab] = useState<AdminTab>('teachers');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedReviewerLink, setCopiedReviewerLink] = useState(false);
  const [schoolSlugDraft, setSchoolSlugDraft] = useState(schoolId);
  const [editingSchoolSlug, setEditingSchoolSlug] = useState(false);
  const [qrShareOpen, setQrShareOpen] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Domains & Indicators Manager state
  const [newDomName, setNewDomName] = useState('');
  const [newDomCode, setNewDomCode] = useState('');
  const [newDomDesc, setNewDomDesc] = useState('');
  const [newIndDomainId, setNewIndDomainId] = useState(state.domains[0]?.id || '');
  const [newIndStandardId, setNewIndStandardId] = useState('');
  const [newIndCode, setNewIndCode] = useState('');
  const [newIndText, setNewIndText] = useState('');
  const [newIndDesc, setNewIndDesc] = useState('');
  const [frameworkDomainFilter, setFrameworkDomainFilter] = useState<string>('all');
  const [frameworkSearch, setFrameworkSearch] = useState('');
  const [showPrintTeacherReport, setShowPrintTeacherReport] = useState(false);
  const [newAcademicYearDraft, setNewAcademicYearDraft] = useState('1448هـ - 2027م');
  const [archiveDownloadFirst, setArchiveDownloadFirst] = useState(true);
  const [archiveResetAssignments, setArchiveResetAssignments] = useState(false);
  const [linksPanelOpen, setLinksPanelOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const emptyIndicatorsGapCount = useMemo(
    () => indicatorsWithMeta.filter((ind) => ind.evidences.length === 0).length,
    [indicatorsWithMeta]
  );

  const handlePrintTeacherReport = () => {
    setShowPrintTeacherReport(true);
    document.body.classList.add('printing-teacher-report');
    const cleanup = () => {
      document.body.classList.remove('printing-teacher-report');
      setShowPrintTeacherReport(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleUploadSchoolLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotice('يرجى اختيار ملف صورة صالح (PNG / JPG / WebP).', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        updateSchoolProfile({ logoDataUrl: dataUrl });
        showNotice('تم تحديث شعار المدرسة بنجاح! سيظهر الآن في رأس البوابة والتقارير والشهادات.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    setSchoolSlugDraft(schoolId);
  }, [schoolId]);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const bridge = url.searchParams.get('driveBridge');
      if (!bridge) return;
      url.searchParams.delete('driveBridge');
      window.history.replaceState({}, '', url.toString());
      setTab('cloud');
      if (bridge === 'ok') {
        showNotice(
          'تم تفعيل الرفع التلقائي بنجاح! أي شاهد يرفعه معلمو مدرستك الآن سيُحفظ مباشرة في مجلد Google Drive الخاص بإيميل المدرسة دون حاجة لتسجيل دخول المعلم.'
        );
      } else if (bridge === 'missing_env') {
        showNotice(
          'لتفعيل الرفع التلقائي للمعلمين، أضف متغيري GOOGLE_OAUTH_CLIENT_ID و GOOGLE_OAUTH_CLIENT_SECRET في إعدادات Vercel ثم أعد النشر.',
          'err'
        );
      } else if (bridge === 'cancelled') {
        showNotice('تم إلغاء ربط الرفع التلقائي لحساب Google Drive.', 'err');
      } else {
        showNotice('تعذر إكمال تفعيل الرفع التلقائي — تأكد من إضافة رابط Callback في Google Cloud.', 'err');
      }
    } catch {
      // ignore
    }
  }, []);

  // Teacher manual form
  const [teacherName, setTeacherName] = useState('');
  const [teacherCivilId, setTeacherCivilId] = useState('');
  const [teacherSpecialty, setTeacherSpecialty] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [showFullIds, setShowFullIds] = useState(false);

  // Smart Excel / Sheets parser preview
  const [smartPreview, setSmartPreview] = useState<SmartParseResult | null>(null);
  const [smartSourceLabel, setSmartSourceLabel] = useState('');
  const [parsingFile, setParsingFile] = useState(false);

  // Teacher Report filter
  const [reportTierFilter, setReportTierFilter] = useState<
    'all' | 'سفير التميز' | 'مشارك متميز' | 'نشط' | 'لم يرفع شواهد بعد'
  >('all');
  const [reportSearch, setReportSearch] = useState('');
  const [certificateTeacherStats, setCertificateTeacherStats] = useState<TeacherStats | null>(null);

  // Cloud Sync controls
  const [sheetInput, setSheetInput] = useState(state.cloudConfig.spreadsheetId || '');
  const [availableSheetTabs, setAvailableSheetTabs] = useState<string[]>([]);
  const [selectedSheetTab, setSelectedSheetTab] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => {
    setSheetInput(state.cloudConfig.spreadsheetId || '');
    setAvailableSheetTabs([]);
    setSelectedSheetTab('');
  }, [state.cloudConfig.accountEmail, state.cloudConfig.spreadsheetId]);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => Promise<void> | void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'تأكيد',
    action: () => {},
  });

  // Add evidence state (dual mode: indicator or initiative)
  const [evTargetKind, setEvTargetKind] = useState<EvidenceTargetKind>('indicator');
  const [evIndicatorId, setEvIndicatorId] = useState(indicatorsWithMeta[0]?.id || '');
  const [evInitiativeId, setEvInitiativeId] = useState(state.initiatives[0]?.id || '');
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<EvidenceType>('وثيقة رسمية');
  const [evTeacherId, setEvTeacherId] = useState('');
  const [evTeacherManual, setEvTeacherManual] = useState('');
  const [evProgram, setEvProgram] = useState('');
  const [evEntity, setEvEntity] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evFileName, setEvFileName] = useState('');
  const [evFileSize, setEvFileSize] = useState('1.8 MB');
  const [evUrl, setEvUrl] = useState('');
  const [evDriveId, setEvDriveId] = useState('');
  const [evSummary, setEvSummary] = useState('');
  const [uploadingDriveFile, setUploadingDriveFile] = useState(false);

  // Evidence review & filters
  const [evTrackFilter, setEvTrackFilter] = useState<'all' | 'indicator' | 'initiative'>('all');
  const [evReviewFilter, setEvReviewFilter] = useState<'all' | ReviewStatus>('all');
  const [reviewNoteTargetId, setReviewNoteTargetId] = useState<string | null>(null);
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');
  const [previewAdminEvidence, setPreviewAdminEvidence] = useState<EvidenceItem | null>(null);

  // Add initiative state
  const [initTitle, setInitTitle] = useState('');
  const [initSubtitle, setInitSubtitle] = useState('');
  const [initDomainId, setInitDomainId] = useState(state.domains[0]?.id || '');
  const [initDesc, setInitDesc] = useState('');
  const [initImpactValue, setInitImpactValue] = useState('+15%');
  const [initImpactLabel, setInitImpactLabel] = useState('الأثر الموثق');
  const [initImpactDesc, setInitImpactDesc] = useState('');
  const [initAudience, setInitAudience] = useState('طلاب المرحلة الثانوية');
  const [initEntity, setInitEntity] = useState('لجنة التميز والجودة');

  // School Profile state (NO Ministry Code)
  const [schoolName, setSchoolName] = useState(state.profile.schoolName);
  const [principalName, setPrincipalName] = useState(state.profile.principalName);
  const [principalMessage, setPrincipalMessage] = useState(state.profile.principalMessage);
  const [studentsCount, setStudentsCount] = useState(String(state.profile.studentsCount));
  const [classroomsCount, setClassroomsCount] = useState(String(state.profile.classroomsCount));

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const teacherPortalUrl = buildSchoolUrl(schoolId, '#/teacher');

  const showNotice = (text: string, type: 'ok' | 'err' = 'ok') => {
    setFeedback({ type, text });
  };

  const handleCopyTeacherLink = async () => {
    try {
      await navigator.clipboard.writeText(teacherPortalUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showNotice('يمكنك نسخ الرابط يدوياً من الحقل المخصص.', 'err');
    }
  };

  const existingCivilIdSet = useMemo(
    () => new Set(state.teachers.map((t) => cleanCivilId(t.civilId))),
    [state.teachers]
  );

  const handleManualAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addTeacher({
      name: teacherName,
      civilId: teacherCivilId,
      specialty: teacherSpecialty,
    });
    if (!res.ok) {
      showNotice(res.error || 'تعذر إضافة المعلم.', 'err');
      return;
    }
    setTeacherName('');
    setTeacherCivilId('');
    setTeacherSpecialty('');
    showNotice(`تمت إضافة المعلم «${res.teacher?.name}» بنجاح، ويمكنه الآن الدخول بالسجل المدني.`);
  };

  const handleSmartExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingFile(true);
    try {
      const parsed = await parseTeacherUploadFile(file, existingCivilIdSet);
      setSmartPreview(parsed);
      setSmartSourceLabel(`ملف: ${file.name}`);
      if (parsed.rows.length === 0) {
        showNotice('لم يتم العثور على صفوف بيانات قابلة للقراءة داخل الملف.', 'err');
      } else {
        showNotice(
          `تمت المعالجة الذكية للملف: ${parsed.validCount} جاهز للاستيراد، ${parsed.duplicateCount} مكرر، ${parsed.invalidCount} غير مكتمل.`
        );
      }
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'تعذر قراءة ملف Excel. تأكد من سلامة تنسيق الملف.',
        'err'
      );
    } finally {
      setParsingFile(false);
      e.target.value = '';
    }
  };

  const handleConfirmSmartImport = () => {
    if (!smartPreview) return;
    const validRows = smartPreview.rows
      .filter((r) => r.status === 'valid')
      .map((r) => ({ name: r.name, civilId: r.civilId, specialty: r.specialty }));
    if (validRows.length === 0) {
      showNotice('لا توجد صفوف صالحة للاستيراد.', 'err');
      return;
    }
    const result = addTeachersBulk(validRows);
    setSmartPreview(null);
    setSmartSourceLabel('');
    showNotice(`تم استيراد ${result.addedCount} معلماً بنجاح وحفظهم في قاعدة بيانات البوابة.`);
  };

  const requestDeleteTeacher = (teacher: Teacher) => {
    setConfirmState({
      open: true,
      title: `حذف المعلم «${teacher.name}»؟`,
      description: `سيتم إزالة المعلم (${teacher.civilId}) من قائمة المعلمين المصرح لهم بالدخول بالسجل المدني. الشواهد التي رفعها سابقاً ستبقى محفوظة في أرشيف المدرسة.`,
      confirmLabel: 'تأكيد حذف المعلم',
      destructive: true,
      action: () => {
        deleteTeacher(teacher.id);
        setConfirmState((prev) => ({ ...prev, open: false }));
        showNotice(`تم حذف المعلم «${teacher.name}» من قائمة الموظفين.`);
      },
    });
  };

  // Google Sheets & Drive actions
  const handleCreateSchoolSheet = async () => {
    setCloudBusy(true);
    try {
      const created = await createSchoolGoogleSheet(
        state.profile.schoolName,
        state.profile.academicYear
      );
      updateCloudConfig({
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
        spreadsheetTitle: created.title,
      });
      setSheetInput(created.spreadsheetId);
      setAvailableSheetTabs(['المعلمون', 'الشواهد', 'المبادرات']);
      setSelectedSheetTab('المعلمون');
      showNotice(`تم إنشاء جدول Google Sheets بنجاح: «${created.title}».`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'تعذر إنشاء جدول Google Sheets.', 'err');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleInspectGoogleSheet = async () => {
    if (!sheetInput.trim()) {
      showNotice('يرجى لصق رابط أو معرف جدول Google Sheets أولاً.', 'err');
      return;
    }
    setCloudBusy(true);
    try {
      const meta = await getSpreadsheetMetadata(sheetInput);
      updateCloudConfig({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
        spreadsheetTitle: meta.title,
      });
      setAvailableSheetTabs(meta.sheets);
      const preferred =
        meta.sheets.find((s) => s.includes('معلم') || s.includes('موظف')) || meta.sheets[0] || '';
      setSelectedSheetTab(preferred);
      showNotice(`تم الاتصال بجدول «${meta.title}» واكتشاف ${meta.sheets.length} أوراق عمل.`);
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'تعذر قراءة جدول Google Sheets؛ تحقق من الرابط والصلاحيات.',
        'err'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleImportTeachersFromGoogleSheet = async () => {
    const targetId = sheetInput.trim() || state.cloudConfig.spreadsheetId;
    if (!targetId) {
      showNotice('يرجى ربط جدول Google Sheets أو لصق رابطه أولاً.', 'err');
      return;
    }
    setCloudBusy(true);
    try {
      const result = await readSheetRows(targetId, selectedSheetTab || undefined);
      const parsed = smartParseTeacherMatrix(result.rows, existingCivilIdSet);
      setSmartPreview(parsed);
      setSmartSourceLabel(`Google Sheets: ${result.title} (${result.sheetTitle})`);
      setTab('teachers');
      showNotice(
        `تم سحب بيانات «${result.sheetTitle}» من Google Sheets: ${parsed.validCount} معلم جديد جاهز للاعتماد.`
      );
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'تعذر استيراد الأسماء من Google Sheets.',
        'err'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const requestSyncToGoogleSheet = () => {
    const targetId = sheetInput.trim() || state.cloudConfig.spreadsheetId;
    if (!targetId) {
      showNotice('يرجى إنشاء أو ربط جدول Google Sheets أولاً قبل المزامنة.', 'err');
      return;
    }
    setConfirmState({
      open: true,
      title: 'تأكيد تحديث ومزامنة Google Sheets',
      description: `سيتم تحديث بيانات جدول «${state.cloudConfig.spreadsheetTitle || targetId}» في Google Sheets بـ ${state.teachers.length} معلم و ${state.evidences.length} شاهد و ${state.initiatives.length} مبادرة. هل ترغب في المتابعة؟`,
      confirmLabel: 'تأكيد المزامنة الآن',
      destructive: false,
      action: async () => {
        setCloudBusy(true);
        try {
          const indMap = new Map(state.indicators.map((i) => [i.id, i.code]));
          const domMap = new Map(state.domains.map((d) => [d.id, d.name]));
          const res = await syncPortalDataToGoogleSheet(
            targetId,
            state.teachers,
            state.evidences,
            state.initiatives,
            indMap,
            domMap
          );
          updateCloudConfig({ lastSyncedAt: res.updatedAt });
          showNotice(
            `تمت مزامنة ${res.teachersSynced} معلم و ${res.evidencesSynced} شاهد مع Google Sheets بنجاح.`
          );
        } catch (err) {
          showNotice(
            err instanceof Error ? err.message : 'تعذر إتمام المزامنة مع Google Sheets.',
            'err'
          );
        } finally {
          setCloudBusy(false);
          setConfirmState((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  const handleInitDriveFolder = async () => {
    setCloudBusy(true);
    try {
      const folder = await ensureSchoolDriveFolder(`شواهد ${state.profile.schoolName}`);
      updateCloudConfig({ driveFolderId: folder.id, driveFolderName: folder.name });
      showNotice(`تم ربط وتهيئة مجلد Google Drive بنجاح: «${folder.name}».`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'تعذر تهيئة مجلد Google Drive.', 'err');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleAdminEvidenceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvFileName(file.name);
    const sz =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setEvFileSize(sz);
    if (googleConnected) {
      setUploadingDriveFile(true);
      try {
        const up = await uploadFileToGoogleDrive(file, state.cloudConfig.driveFolderId || undefined);
        setEvUrl(up.webViewLink);
        setEvDriveId(up.id);
        showNotice(`تم رفع الملف «${up.name}» وحفظه مباشرة في Google Drive.`);
      } catch (err) {
        showNotice(
          err instanceof Error ? err.message : 'تعذر الرفع إلى Drive؛ تم حفظ اسم الملف محلياً.',
          'err'
        );
      } finally {
        setUploadingDriveFile(false);
      }
    }
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    if (evTargetKind === 'indicator' && !evIndicatorId) return;
    if (evTargetKind === 'initiative' && !evInitiativeId) return;

    const selectedTeacher = state.teachers.find((t) => t.id === evTeacherId);
    const chosenInit =
      evTargetKind === 'initiative'
        ? state.initiatives.find((i) => i.id === evInitiativeId)
        : undefined;

    addEvidence({
      targetKind: evTargetKind,
      indicatorId: evTargetKind === 'initiative' ? '' : evIndicatorId,
      initiativeId: evTargetKind === 'initiative' ? evInitiativeId : undefined,
      title: evTitle.trim(),
      summary: evSummary.trim() || 'شاهد ميداني موثق ومعتمد ضمن ملف إنجاز ثانوية الفضيلة الأولى.',
      type: evType,
      programName:
        evTargetKind === 'initiative'
          ? chosenInit?.title || evProgram.trim() || 'مبادرة مدرسية نوعية'
          : evProgram.trim() || 'برنامج التميز المؤسسي',
      teacherId: selectedTeacher?.id,
      teacherName: selectedTeacher?.name || evTeacherManual.trim() || state.profile.principalName,
      teacherCivilId: selectedTeacher?.civilId,
      executingEntity: evEntity.trim() || 'لجنة التميز والجودة',
      executionDate: evDate.trim() || new Date().toISOString().slice(0, 10),
      publishStatus: 'منشور',
      reviewStatus: 'معتمد',
      reviewedAt: new Date().toLocaleDateString('ar-SA'),
      fileName: evFileName.trim() || 'شاهد_معتمد_1447.pdf',
      fileType: 'PDF',
      fileSize: evFileSize,
      externalUrl: evUrl.trim() || undefined,
      driveFileId: evDriveId || undefined,
      highlights: ['شاهد موثق ومعتمد عبر صفحة مدير المدرسة — ثانوية الفضيلة الأولى'],
    });
    setEvTitle('');
    setEvProgram('');
    setEvEntity('');
    setEvFileName('');
    setEvUrl('');
    setEvDriveId('');
    setEvSummary('');
    showNotice('تم حفظ الشاهد واعتماده ونشره وتحديث تقارير الإنجاز تلقائياً.');
  };

  const handleAddInitiative = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initTitle.trim()) return;
    addInitiative({
      title: initTitle.trim(),
      subtitle: initSubtitle.trim() || 'مبادرة نوعية موثقة الأثر',
      domainId: initDomainId || state.domains[0].id,
      description: initDesc.trim() || 'مبادرة مدرسية تطويرية لتحسين الأداء ونواتج التعلم للطلاب.',
      objectives: [
        'تحقيق مستهدفات التقويم المدرسي وفق معايير هيئة تقويم التعليم والتدريب.',
        'قياس الأثر الميداني وتوثيق المخرجات ببيانات قابلة للتحقق.',
      ],
      measurableImpact: initImpactDesc.trim() || 'تحقيق أثر إيجابي ملموس وموثق لطلاب المدرسة.',
      impactMetricValue: initImpactValue.trim() || '95%',
      impactMetricLabel: initImpactLabel.trim() || 'نسبة الإنجاز',
      targetAudience: initAudience.trim() || 'طلاب المرحلة الثانوية',
      executingEntity: initEntity.trim() || 'لجنة التميز',
      academicYear: '1447هـ',
      published: true,
    });
    setInitTitle('');
    setInitSubtitle('');
    setInitDesc('');
    setInitImpactDesc('');
    showNotice('تمت إضافة المبادرة المدرسية ونشرها في البوابة.');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolProfile({
      schoolName: schoolName.trim() || state.profile.schoolName,
      principalName: principalName.trim() || state.profile.principalName,
      principalMessage: principalMessage.trim() || state.profile.principalMessage,
      studentsCount: Number(studentsCount) || state.profile.studentsCount,
      classroomsCount: Number(classroomsCount) || state.profile.classroomsCount,
    });
    showNotice('تم تحديث بيانات المدرسة وكلمة المدير بنجاح.');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = String(reader.result || '');
      try {
        const parsed = JSON.parse(rawText) as {
          profile?: { schoolName?: string; academicYear?: string };
          teachers?: unknown[];
          evidences?: unknown[];
          indicators?: unknown[];
        };
        if (!parsed?.profile || !Array.isArray(parsed.indicators)) {
          showNotice('تنسيق ملف النسخة الاحتياطية غير مطابق لبنية البوابة.', 'err');
          return;
        }
        const bSchool = parsed.profile.schoolName || 'مدرسة غير محددة';
        const bYear = parsed.profile.academicYear || '—';
        const bTeachers = Array.isArray(parsed.teachers) ? parsed.teachers.length : 0;
        const bEvidences = Array.isArray(parsed.evidences) ? parsed.evidences.length : 0;
        setConfirmState({
          open: true,
          title: 'تأكيد استعادة النسخة الاحتياطية؟',
          description: `سيتم استبدال بيانات المدرسة الحالية ببيانات النسخة: «${bSchool}» (${bYear}) — تحتوي على ${bTeachers} معلم، ${bEvidences} شاهد، و ${parsed.indicators.length} مؤشر.`,
          confirmLabel: 'تأكيد الاستعادة الآن',
          destructive: true,
          action: () => {
            const result = importJsonBackup(rawText);
            setConfirmState((prev) => ({ ...prev, open: false }));
            showNotice(result.message, result.ok ? 'ok' : 'err');
          },
        });
      } catch {
        showNotice('تعذر قراءة الملف؛ يرجى التأكد من أنه ملف JSON صالح.', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim();
    return teacherStatsList.filter(
      (ts) =>
        !q ||
        ts.teacher.name.includes(q) ||
        ts.teacher.civilId.includes(q) ||
        ts.teacher.specialty.includes(q)
    );
  }, [teacherStatsList, teacherSearch]);

  const filteredReportList = useMemo(() => {
    const q = reportSearch.trim();
    return teacherStatsList.filter((ts) => {
      if (reportTierFilter !== 'all' && ts.tierLabel !== reportTierFilter) return false;
      if (q && !ts.teacher.name.includes(q) && !ts.teacher.specialty.includes(q)) return false;
      return true;
    });
  }, [teacherStatsList, reportTierFilter, reportSearch]);

  const topTeachersChartData = useMemo(
    () =>
      teacherStatsList.slice(0, 8).map((ts) => ({
        name: ts.teacher.name.split(' ').slice(0, 2).join(' '),
        'شواهد المؤشرات': ts.indicatorEvidencesCount,
        'شواهد المبادرات': ts.initiativeEvidencesCount,
      })),
    [teacherStatsList]
  );

  const filteredAdminEvidences = useMemo(() => {
    return state.evidences.filter((ev) => {
      const isInit = isInitiativeEvidence(ev);
      if (evTrackFilter === 'indicator' && isInit) return false;
      if (evTrackFilter === 'initiative' && !isInit) return false;
      if (evReviewFilter !== 'all' && getEvidenceReviewStatus(ev) !== evReviewFilter) {
        return false;
      }
      return true;
    });
  }, [state.evidences, evTrackFilter, evReviewFilter]);

  const avgEvidencesPerTeacher =
    summary.teachersCount > 0
      ? (summary.totalEvidencesCount / summary.teachersCount).toFixed(1)
      : '0.0';

  const maskCivilId = (id: string) =>
    showFullIds ? id : `${id.slice(0, 3)}••••${id.slice(-3)}`;

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-10 py-8 md:py-10 space-y-7 pb-20">
      {/* Calm Executive Masthead */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5 min-w-0">
          {state.profile.logoDataUrl ? (
            <img
              src={state.profile.logoDataUrl}
              alt={`شعار ${state.profile.schoolName}`}
              className="w-12 h-12 rounded-2xl object-contain bg-white dark:bg-[#0F172A] p-1 border border-black/8 dark:border-white/15 shrink-0"
            />
          ) : (
            <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white flex items-center justify-center shrink-0 shadow-md">
              <Sparkles className="w-6 h-6" />
            </span>
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-editorial text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {state.profile.schoolName}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  cloudDbStatus === 'synced'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : cloudDbStatus === 'saving' || cloudDbStatus === 'loading'
                      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    cloudDbStatus === 'synced'
                      ? 'bg-emerald-500 live-dot'
                      : cloudDbStatus === 'saving' || cloudDbStatus === 'loading'
                        ? 'bg-sky-500 animate-pulse'
                        : 'bg-amber-500'
                  }`}
                />
                {cloudDbStatus === 'synced'
                  ? 'متزامن سحابياً'
                  : cloudDbStatus === 'saving'
                    ? 'جاري الحفظ...'
                    : cloudDbStatus === 'loading'
                      ? 'جاري التحميل...'
                      : 'غير متزامن'}
              </span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              لوحة مدير المدرسة · {state.profile.academicYear}
              {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDossierOpen(true)}
            className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            ملف الاعتماد الشامل (A4)
          </button>
          <button
            type="button"
            onClick={() => setLinksPanelOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-all ${
              linksPanelOpen
                ? 'bg-[#1D4ED8]/12 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] border border-[#1D4ED8]/30'
                : 'btn-glass-secondary text-[#0F172A] dark:text-[#F1F5F9]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" />
            روابط المدرسة والمشاركة
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${linksPanelOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={async () => {
              const reviewerUrl = buildSchoolUrl(schoolId, '#/reviewer');
              try {
                await navigator.clipboard.writeText(reviewerUrl);
                setCopiedReviewerLink(true);
                window.setTimeout(() => setCopiedReviewerLink(false), 3000);
                showNotice(
                  'تم نسخ رابط فريق التقويم الخارجي (للعرض فقط — يعرض الشواهد المعتمدة فقط دون السجلات المدنية أو المسودات).'
                );
              } catch {
                showNotice(`رابط فريق التقويم الخارجي: ${reviewerUrl}`);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-all duration-200 ${
              copiedReviewerLink
                ? 'bg-emerald-600 text-white border border-emerald-500 shadow-md'
                : 'btn-glass-secondary text-[#0D9488] dark:text-[#2DD4BF]'
            }`}
          >
            {copiedReviewerLink ? (
              <>
                <Check className="w-3.5 h-3.5" />
                تم النسخ
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                رابط التقويم الخارجي
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'teacher' })}
            className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
            بوابة المعلم
          </button>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              exitToPlatformHome();
              onNavigate({ view: 'home' });
            }}
            className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl hover:bg-red-50/90 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-400 hover:border-red-300/60 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </div>

      {/* Executive Live KPI Overview Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <button
          type="button"
          onClick={() => setTab('teachers')}
          className="text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              المعلمون المسجلون
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              {summary.teachersCount}
            </p>
            <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
              مشاركة {summary.teacherParticipationRate}%
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('evidences')}
          className="text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              الشواهد والاعتماد
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#0D9488]/12 dark:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              {summary.totalEvidencesCount}
            </p>
            {summary.pendingReviewEvidencesCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums">
                {summary.pendingReviewEvidencesCount} بانتظار الاعتماد
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
                محدّث بالكامل
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('teacher-report')}
          className="text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              اكتمال مؤشرات التقويم
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-3xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                {summary.completionRate}%
              </p>
              <span className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] tabular-nums">
                {summary.completedIndicators}/{summary.indicatorsCount}
              </span>
            </div>
            <div className="w-full h-1.5 bg-black/6 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-[#1D4ED8] to-[#06B6D4] dark:from-[#38BDF8] dark:to-[#0EA5E9] rounded-full transition-all duration-500"
                style={{ width: `${summary.completionRate}%` }}
              />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('cloud')}
          className="text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              الربط السحابي (Google)
            </span>
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                googleConnected || state.cloudConfig.driveBridgeReady
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Cloud className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  googleConnected || state.cloudConfig.driveBridgeReady
                    ? 'bg-emerald-500 live-dot'
                    : 'bg-amber-500'
                }`}
              />
              <span className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {googleConnected || state.cloudConfig.driveBridgeReady
                  ? 'متصل ونشط'
                  : 'بانتظار الربط'}
              </span>
            </div>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
              {state.cloudConfig.driveBridgeReady
                ? `الرفع التلقائي مفعّل (${state.cloudConfig.driveOwnerEmail || 'Drive المدرسة'})`
                : googleConnected
                  ? state.cloudConfig.driveFolderId
                    ? `Drive مفعّل · ${state.cloudConfig.spreadsheetId ? 'Sheets مرتبط' : 'جاهز لـ Sheets'}`
                    : googleUser?.email || 'حساب Google متصل'
                  : 'اضغط لربط Google Drive و Sheets'}
            </p>
          </div>
        </button>
      </section>

      {/* Collapsible Dedicated School Teacher Portal Link Strip */}
      {(linksPanelOpen || Boolean(cloudDbError)) && (
      <section className="glass-panel rounded-2xl p-5 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </span>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  الرابط المخصص لدخول معلمي «{state.profile.schoolName}»
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    cloudDbStatus === 'synced'
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : cloudDbStatus === 'saving' || cloudDbStatus === 'loading'
                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      cloudDbStatus === 'synced'
                        ? 'bg-emerald-500 live-dot'
                        : cloudDbStatus === 'saving' || cloudDbStatus === 'loading'
                          ? 'bg-sky-500 animate-pulse'
                          : 'bg-amber-500'
                    }`}
                  />
                  {cloudDbStatus === 'synced'
                    ? 'متزامن سحابياً — يعمل من أي جهاز'
                    : cloudDbStatus === 'saving'
                      ? 'جاري الحفظ السحابي...'
                      : cloudDbStatus === 'loading'
                        ? 'جاري تحميل بيانات المدرسة...'
                        : 'تعذر الاتصال السحابي'}
                </span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                هذا الرابط مخصص لمدرستك فقط (معرّف المدرسة:{' '}
                <span className="font-mono font-bold text-[#1D4ED8] dark:text-[#38BDF8]">{schoolId}</span>
                ). عند إرساله للمعلمين يدخلون مباشرة بقائمة معلمي مدرستك من أي جوال أو جهاز.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="text"
              readOnly
              value={teacherPortalUrl}
              dir="ltr"
              aria-label="الرابط المخصص لبوابة دخول معلمي المدرسة"
              className="px-3.5 py-2.5 text-xs font-mono glass-input rounded-xl text-[#0F172A] dark:text-[#F1F5F9] w-full sm:w-72"
            />
            <button
              type="button"
              onClick={handleCopyTeacherLink}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold btn-glass-primary rounded-xl whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط المدرسة'}
            </button>
            <button
              type="button"
              onClick={() => setQrShareOpen(true)}
              className="btn-glass-gold inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              بطاقة QR وواتساب
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await syncSchoolNow();
                if (res.ok) {
                  showNotice(
                    `تمت مزامنة قائمة المعلمين (${state.teachers.length}) وبيانات المدرسة سحابياً بنجاح. يمكن للمعلمين الدخول الآن عبر الرابط المخصص.`
                  );
                } else {
                  showNotice(res.error || 'تعذر المزامنة السحابية.', 'err');
                }
              }}
              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8] ${
                  cloudDbStatus === 'saving' ? 'animate-spin' : ''
                }`}
              />
              مزامنة الآن
            </button>
            <button
              type="button"
              onClick={() => setEditingSchoolSlug((prev) => !prev)}
              className="btn-glass-secondary px-3.5 py-2.5 text-xs font-semibold text-[#475569] dark:text-[#94A3B8] rounded-xl whitespace-nowrap cursor-pointer"
            >
              تخصيص المعرّف
            </button>
          </div>
        </div>

        {editingSchoolSlug && (
          <div className="pt-3 border-t border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] shrink-0">
              معرّف المدرسة في الرابط (أحرف إنجليزية وأرقام فقط):
            </label>
            <input
              type="text"
              dir="ltr"
              value={schoolSlugDraft}
              onChange={(e) => setSchoolSlugDraft(e.target.value)}
              placeholder="مثال: alfadilah-1 أو school-2026"
              className="px-3.5 py-2 text-xs font-mono glass-input rounded-xl flex-1 sm:max-w-xs"
            />
            <button
              type="button"
              onClick={() => {
                const applied = setActiveSchoolId(schoolSlugDraft);
                setEditingSchoolSlug(false);
                showNotice(`تم تعيين معرّف الرابط المخصص للمدرسة إلى: ${applied}`);
              }}
              className="btn-glass-primary px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
            >
              حفظ المعرّف
            </button>
          </div>
        )}

        {cloudDbError && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cloudDbError}</span>
          </div>
        )}
      </section>
      )}

      <FloatingToast
        message={feedback?.text ?? null}
        type={feedback?.type}
        onClose={() => setFeedback(null)}
      />

      {/* Modern Grouped Sidebar + Workspace Layout */}
      <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
        {/* Mobile Section Switcher */}
        <div className="lg:hidden mb-4 no-print">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((prev) => !prev)}
            className="w-full glass-panel rounded-2xl px-4 py-3 flex items-center justify-between text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Menu className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
              الأقسام والتنقل السريع
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${mobileSidebarOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Grouped RTL Sidebar */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block mb-5' : 'hidden'
          } lg:block lg:sticky lg:top-24 glass-panel rounded-3xl p-4 space-y-5 no-print`}
        >
          {(
            [
              {
                groupTitle: 'الإدارة اليومية',
                items: [
                  {
                    id: 'teachers' as AdminTab,
                    label: 'المعلمون',
                    badge: String(state.teachers.length),
                    icon: Users,
                  },
                  {
                    id: 'evidences' as AdminTab,
                    label: 'مراجعة الشواهد',
                    badge:
                      summary.pendingReviewEvidencesCount > 0
                        ? `${summary.pendingReviewEvidencesCount} جديد`
                        : String(state.evidences.length),
                    badgeAlert: summary.pendingReviewEvidencesCount > 0,
                    icon: FileCheck2,
                  },
                  {
                    id: 'initiatives' as AdminTab,
                    label: 'المبادرات والمقترحات',
                    badge:
                      summary.pendingProposalsCount > 0
                        ? `${summary.pendingProposalsCount} مقترح`
                        : String(state.initiatives.length),
                    badgeAlert: summary.pendingProposalsCount > 0,
                    icon: Lightbulb,
                  },
                ],
              },
              {
                groupTitle: 'التقويم والاعتماد',
                items: [
                  {
                    id: 'gaps' as AdminTab,
                    label: 'الفجوات والتقويم الذاتي',
                    badge:
                      emptyIndicatorsGapCount > 0 ? `${emptyIndicatorsGapCount} فجوة` : 'مكتمل',
                    badgeAlert: emptyIndicatorsGapCount > 0,
                    icon: Target,
                  },
                  {
                    id: 'framework' as AdminTab,
                    label: 'المجالات والمؤشرات',
                    badge: String(state.indicators.length),
                    icon: Layers,
                  },
                  {
                    id: 'readiness' as AdminTab,
                    label: 'مركز الجاهزية للتقويم',
                    icon: Sparkles,
                  },
                ],
              },
              {
                groupTitle: 'التقارير والنظام',
                items: [
                  {
                    id: 'teacher-report' as AdminTab,
                    label: 'التقارير والإحصائيات',
                    icon: BarChart3,
                  },
                  {
                    id: 'cloud' as AdminTab,
                    label: 'الربط مع Drive و Sheets',
                    dot: googleConnected || Boolean(state.cloudConfig.driveBridgeReady),
                    icon: Cloud,
                  },
                  {
                    id: 'profile' as AdminTab,
                    label: 'الإعدادات والنسخ الاحتياطي',
                    icon: Settings,
                  },
                ],
              },
            ] as {
              groupTitle: string;
              items: {
                id: AdminTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                badge?: string;
                badgeAlert?: boolean;
                dot?: boolean;
              }[];
            }[]
          ).map((group) => (
            <div key={group.groupTitle} className="space-y-1.5">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                {group.groupTitle}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-2xl transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-l from-[#1D4ED8] to-[#1E40AF] text-white shadow-md shadow-[#1D4ED8]/20'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-white/60 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-white' : 'text-[#1D4ED8] dark:text-[#38BDF8]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {item.dot && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive ? 'bg-emerald-300' : 'bg-emerald-500'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        {item.badge && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold tabular-nums ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : item.badgeAlert
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-black/6 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Main Active Tab Content Area */}
        <div className="min-w-0 space-y-6">

      {/* TAB 1: TEACHERS SETUP (MANUAL + SMART EXCEL + GOOGLE SHEETS + DELETE) */}
      {tab === 'teachers' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Manual Add Teacher */}
            <form
              onSubmit={handleManualAddTeacher}
              className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-[#DCE6F4] dark:border-[#1E293B]">
                <UserPlus className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  إضافة معلم يدوياً
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  اسم المعلم *
                </label>
                <input
                  required
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="مثال: أحمد بن محمد الغامدي"
                  className="w-full px-3.5 py-2 text-sm glass-input rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  رقم السجل المدني (10 أرقام) *
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  value={teacherCivilId}
                  onChange={(e) => setTeacherCivilId(e.target.value)}
                  placeholder="10XXXXXXXX"
                  className="w-full px-3.5 py-2 text-sm font-mono glass-input rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  التخصص / القسم (اختياري)
                </label>
                <input
                  type="text"
                  value={teacherSpecialty}
                  onChange={(e) => setTeacherSpecialty(e.target.value)}
                  placeholder="مثال: الرياضيات، الفيزياء، اللغة العربية، الحاسب"
                  className="w-full px-3.5 py-2 text-sm glass-input rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-medium btn-glass-primary rounded-xl transition-colors cursor-pointer"
              >
                إضافة المعلم للقائمة
              </button>
            </form>

            {/* Smart Excel / CSV & Google Sheets Importer */}
            <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DCE6F4] dark:border-[#1E293B]">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    استيراد ذكي عبر ملف Excel أو Google Sheets
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={downloadTeachersTemplateXlsx}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#38BDF8] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل نموذج Excel جاهز
                </button>
              </div>

              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                ارفع أي ملف Excel (`.xlsx` / `.xls`) أو CSV يحتوي على أعمدة{' '}
                <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                  اسم المعلم | السجل المدني
                </strong>
                . يقوم المحرك الذكي تلقائياً بالتعرف على الأعمدة حتى مع اختلاف ترتيبها، وتحويل
                الأرقام العربية الهندية، واكتشاف التكرارات والأخطاء قبل الاعتماد.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  onChange={handleSmartExcelFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={parsingFile}
                  onClick={() => excelInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 p-6 bg-[#F8FAFC] dark:bg-[#0F172A] border border-dashed border-[#1D4ED8]/50 dark:border-[#38BDF8]/50 rounded-lg hover:bg-[#EFF4FB] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {parsingFile ? 'جاري المعالجة الذكية للملف...' : 'رفع ملف Excel أو CSV'}
                  </span>
                  <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    اسم المعلم | السجل المدني
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (googleConnected && state.cloudConfig.spreadsheetId) {
                      handleImportTeachersFromGoogleSheet();
                    } else {
                      setTab('cloud');
                    }
                  }}
                  className="flex flex-col items-center justify-center gap-2 p-6 bg-[#F8FAFC] dark:bg-[#0F172A] border border-dashed border-[#0D9488]/60 rounded-lg hover:bg-[#EFF4FB] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  <Cloud className="w-5 h-5 text-[#0D9488]" />
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {googleConnected && state.cloudConfig.spreadsheetId
                      ? 'سحب الأسماء من Google Sheets الآن'
                      : 'استيراد ومزامنة من Google Sheets'}
                  </span>
                  <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {googleConnected ? 'حساب Google متصل' : 'اضغط لربط حساب Google Sheets'}
                  </span>
                </button>
              </div>

              {/* Smart Preview Result Panel */}
              {smartPreview && (
                <div className="border border-[#1D4ED8]/40 dark:border-[#38BDF8]/40 rounded-lg overflow-hidden bg-[#F8FAFC] dark:bg-[#0F172A]">
                  <div className="px-4 py-3 border-b border-[#DCE6F4] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        نتائج المعالجة الذكية — {smartSourceLabel}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] tabular-nums">
                        صالح: {smartPreview.validCount} · مكرر: {smartPreview.duplicateCount} · غير
                        صالح: {smartPreview.invalidCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={smartPreview.validCount === 0}
                        onClick={handleConfirmSmartImport}
                        className="px-3.5 py-1.5 text-xs font-medium btn-glass-primary rounded-xl disabled:opacity-50 cursor-pointer"
                      >
                        اعتماد استيراد ({smartPreview.validCount}) معلم
                      </button>
                      <button
                        type="button"
                        onClick={() => setSmartPreview(null)}
                        className="px-2.5 py-1.5 text-xs text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#DCE6F4] dark:divide-[#1E293B] text-xs">
                    {smartPreview.rows.map((r, i) => (
                      <div
                        key={i}
                        className="px-4 py-2 flex items-center justify-between gap-3 bg-white dark:bg-[#0F172A]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            {r.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {r.civilId} · {r.specialty}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            r.status === 'valid'
                              ? 'text-[#1D4ED8] dark:text-[#38BDF8]'
                              : r.status === 'duplicate'
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {r.status === 'valid' ? 'جاهز للاستيراد' : r.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Registered Teachers Table */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[#DCE6F4] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  قائمة معلمي ثانوية الفضيلة الأولى ({state.teachers.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowFullIds((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  {showFullIds ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showFullIds ? 'إخفاء السجل المدني' : 'إظهار السجل المدني'}
                </button>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="بحث بالاسم أو السجل المدني..."
                  className="w-full pr-8 pl-3 py-1.5 text-xs bg-white dark:bg-[#0F172A] border border-[#DCE6F4] dark:border-[#1E293B] rounded-md"
                />
              </div>
            </div>

            {filteredTeachers.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {state.teachers.length === 0
                    ? 'لم يتم إضافة أي معلم بعد'
                    : 'لا توجد نتائج مطابقة للبحث'}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  أضف المعلمين يدوياً من النموذج أعلاه، أو ارفع ملف Excel / اسحب الأسماء من Google Sheets.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE6F4] dark:border-[#1E293B] text-xs text-[#475569] dark:text-[#94A3B8] bg-[#F8FAFC]/60 dark:bg-[#0F172A]/60">
                      <th className="py-3 px-4">اسم المعلم</th>
                      <th className="py-3 px-4">السجل المدني</th>
                      <th className="py-3 px-4">التخصص</th>
                      <th className="py-3 px-4 text-center">الشواهد</th>
                      <th className="py-3 px-4 text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE6F4] dark:divide-[#1E293B] text-sm">
                    {filteredTeachers.map((ts) => (
                      <tr
                        key={ts.teacher.id}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          {ts.teacher.name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                          {maskCivilId(ts.teacher.civilId)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#475569] dark:text-[#94A3B8]">
                          {ts.teacher.specialty}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                          {ts.evidencesCount}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({
                                  view: 'teacher-portfolio',
                                  teacherId: ts.teacher.id,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#DCE6F4] dark:border-[#334155] text-[#0F172A] dark:text-[#F1F5F9] rounded hover:border-[#1D4ED8] dark:hover:border-[#38BDF8] cursor-pointer whitespace-nowrap"
                            >
                              <Award className="w-3.5 h-3.5 text-[#0D9488]" />
                              صفحة الإنجاز
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteTeacher(ts.teacher)}
                              aria-label={`حذف المعلم ${ts.teacher.name}`}
                              className="p-1.5 text-[#475569] dark:text-[#94A3B8] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPREHENSIVE TEACHERS REPORT & STATS */}
      {tab === 'teacher-report' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 no-print">
            <div>
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                تقرير أداء المعلمين والإحصائية الشاملة
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                متابعة فورية لمشاركات جميع معلمي {state.profile.schoolName} وتصدير أو طباعة تقرير رسمي بالكليشة المعتمدة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  exportTeachersReportXlsx(
                    state.teachers,
                    state.evidences,
                    new Map(state.indicators.map((i) => [i.id, i.code])),
                    new Map(state.initiatives.map((i) => [i.id, i.title]))
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                تصدير تقرير المعلمين (Excel)
              </button>
              <button
                type="button"
                onClick={handlePrintTeacherReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white dark:bg-[#0F172A] border border-[#DCE6F4] dark:border-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] rounded-xl cursor-pointer hover:border-[#1D4ED8]/40 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                طباعة التقرير الرسمي (A4)
              </button>
            </div>
          </div>

          {/* Comprehensive Teacher KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 glass-panel rounded-2xl divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#DCE6F4] dark:divide-[#1E293B]">
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي المعلمين</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {summary.teachersCount}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">المعلمون المشاركون</p>
              <p className="font-mono text-2xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                {summary.activeTeachersCount}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">نسبة المشاركة العامة</p>
              <p className="font-mono text-2xl font-bold text-[#0D9488] tabular-nums">
                {summary.teacherParticipationRate}%
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">إجمالي الشواهد</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {summary.totalEvidencesCount}
              </p>
            </div>
            <div className="p-5 space-y-1 col-span-2 lg:col-span-1">
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">المتوسط لكل معلم</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {avgEvidencesPerTeacher}
              </p>
            </div>
          </div>

          {/* Chart: Top Teachers */}
          {topTeachersChartData.length > 0 && (
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                أكثر المعلمين إسهاماً في توثيق الشواهد
              </h3>
              <div className="h-[270px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topTeachersChartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE6F4" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#717B77', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#717B77', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#1E293B',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#F1F5F9',
                        direction: 'rtl',
                      }}
                    />
                    <Bar dataKey="شواهد المؤشرات" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={38} />
                    <Bar dataKey="شواهد المبادرات" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Filter & Full Teachers Report Table */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="p-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-1 p-1 glass-subtle rounded-xl">
                {(['all', 'سفير التميز', 'مشارك متميز', 'نشط', 'لم يرفع شواهد بعد'] as const).map(
                  (tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setReportTierFilter(tier)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                        reportTierFilter === tier
                          ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {tier === 'all' ? 'الجميع' : tier}
                    </button>
                  )
                )}
              </div>
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="تصفية باسم المعلم أو التخصص..."
                className="px-3.5 py-2 text-xs glass-input rounded-xl w-full sm:w-56"
              />
            </div>

            {filteredReportList.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
                {state.teachers.length === 0
                  ? 'أضف المعلمين من تبويب «إعداد وإضافة المعلمين» ليظهر تقريرهم التفصيلي هنا.'
                  : 'لا توجد بيانات مطابقة لهذا التصنيف.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-black/8 dark:border-white/10 text-xs text-[#475569] dark:text-[#94A3B8]">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">اسم المعلم</th>
                      <th className="py-3 px-4">التخصص</th>
                      <th className="py-3 px-4 text-center">إجمالي الشواهد</th>
                      <th className="py-3 px-4 text-center">المؤشرات</th>
                      <th className="py-3 px-4 text-center">المبادرات</th>
                      <th className="py-3 px-4 text-center">المعتمدة</th>
                      <th className="py-3 px-4">التصنيف</th>
                      <th className="py-3 px-4 text-left no-print">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/6 dark:divide-white/8 text-sm">
                    {filteredReportList.map((ts, idx) => (
                      <tr
                        key={ts.teacher.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.03]"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-[#475569] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {ts.teacher.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#475569] dark:text-[#94A3B8]">
                          {ts.teacher.specialty}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                          {ts.evidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                          {ts.indicatorEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
                          {ts.initiativeEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs tabular-nums">
                          {ts.approvedEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              ts.tierLabel === 'سفير التميز' || ts.tierLabel === 'مشارك متميز'
                                ? 'text-[#1D4ED8] dark:text-[#38BDF8]'
                                : ts.tierLabel === 'نشط'
                                  ? 'text-[#0D9488] dark:text-[#2DD4BF]'
                                  : 'text-[#475569] dark:text-[#94A3B8]'
                            }
                          >
                            {ts.tierLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-left no-print">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={() => setCertificateTeacherStats(ts)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              <Award className="w-3.5 h-3.5" />
                              شهادة شكر
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ view: 'teacher-portfolio', teacherId: ts.teacher.id })
                              }
                              className="text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              ملف الإنجاز
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE DRIVE & GOOGLE SHEETS CLOUD INTEGRATION */}
      {tab === 'cloud' && (
        <div className="space-y-6">
          {/* Cloud Connection Status Hero Card */}
          <div className="glass-panel rounded-3xl p-6 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  googleConnected || state.cloudConfig.driveBridgeReady
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8]'
                }`}
              >
                <Cloud className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-editorial text-xl md:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    الربط السحابي مع Google Drive و Google Sheets
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      googleConnected || state.cloudConfig.driveBridgeReady
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        googleConnected || state.cloudConfig.driveBridgeReady
                          ? 'bg-emerald-500 live-dot'
                          : 'bg-amber-500'
                      }`}
                    />
                    {state.cloudConfig.driveBridgeReady
                      ? 'متصل — الرفع التلقائي مفعّل'
                      : googleConnected
                        ? 'متصل'
                        : 'غير متصل'}
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] max-w-2xl leading-relaxed">
                  {state.cloudConfig.driveBridgeReady && !googleConnected
                    ? `الرفع التلقائي لمجلد Google Drive يعمل بشكل دائم عبر (${state.cloudConfig.driveOwnerEmail || 'إيميل المدرسة'}) حتى بعد تسجيل الخروج. سجّل الدخول بـ Google هنا فقط عند الرغبة في إنشاء أو مزامنة جدول Google Sheets.`
                    : 'سجّل الدخول بحساب Google المدرسي لحفظ ملفات الشواهد المرفوعة تلقائياً في مجلد خاص على Google Drive، واستيراد أو مزامنة جدول أسماء المعلمين والسجل المدني عبر Google Sheets.'}
                </p>
                {googleConnected && googleUser && (
                  <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {googleUser.displayName || googleUser.email}{' '}
                      <span className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        ({googleUser.email})
                      </span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0">
              {googleConnected ? (
                <button
                  type="button"
                  onClick={disconnectGoogleWorkspace}
                  className="btn-glass-secondary px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl hover:border-red-400/70 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  قطع الاتصال بحساب Google
                </button>
              ) : (
                <GoogleSignInButton
                  onClick={async () => {
                    const res = await connectGoogleWorkspace();
                    if (res.ok) {
                      try {
                        const folder = await ensureSchoolDriveFolder(`شواهد ${state.profile.schoolName}`);
                        updateCloudConfig({
                          driveFolderId: folder.id,
                          driveFolderName: folder.name,
                        });
                        showNotice(
                          `تم ربط حساب Google وتهيئة مجلد Drive الخاص به تلقائياً («${folder.name}»).`
                        );
                      } catch {
                        showNotice('تم ربط حساب Google Drive و Google Sheets بنجاح.');
                      }
                    } else {
                      showNotice(
                        res.error || 'تم إلغاء تسجيل الدخول أو تعذر الاتصال بحساب Google.',
                        'err'
                      );
                    }
                  }}
                  loading={googleAuthLoading}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Google Sheets Card */}
            <div className="glass-panel rounded-3xl p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Google Sheets — قاعدة البيانات
                      </h3>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        مزامنة المعلمين والشواهد والإحصائيات
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      state.cloudConfig.spreadsheetId
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-black/5 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {state.cloudConfig.spreadsheetId ? 'مرتبط' : 'غير مرتبط'}
                  </span>
                </div>

                <div className="space-y-3.5">
                  <button
                    type="button"
                    disabled={!googleConnected || cloudBusy}
                    onClick={handleCreateSchoolSheet}
                    className="w-full py-3 px-4 text-xs font-semibold btn-glass-primary rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    {cloudBusy
                      ? 'جاري التنفيذ...'
                      : `إنشاء جدول Google Sheets رسمي جديد لـ ${state.profile.schoolName}`}
                  </button>

                  <div className="space-y-1.5 pt-1">
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                      أو اربط جدول Google Sheets موجود (الصق الرابط أو معرف الجدول)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={sheetInput}
                        onChange={(e) => setSheetInput(e.target.value)}
                        dir="ltr"
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="flex-1 px-3.5 py-2.5 text-xs font-mono glass-input rounded-xl"
                      />
                      <button
                        type="button"
                        disabled={!googleConnected || cloudBusy}
                        onClick={handleInspectGoogleSheet}
                        className="btn-glass-secondary px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        قراءة الأوراق
                      </button>
                    </div>
                  </div>

                  {availableSheetTabs.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                        اختر ورقة العمل التي تحتوي على أسماء المعلمين
                      </label>
                      <select
                        value={selectedSheetTab}
                        onChange={(e) => setSelectedSheetTab(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
                      >
                        {availableSheetTabs.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {state.cloudConfig.spreadsheetId && (
                    <div className="p-4 glass-subtle rounded-2xl text-xs space-y-1.5">
                      <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        الجدول المرتبط: {state.cloudConfig.spreadsheetTitle || state.cloudConfig.spreadsheetId}
                      </p>
                      {state.cloudConfig.lastSyncedAt && (
                        <p className="text-[#475569] dark:text-[#94A3B8]">
                          آخر مزامنة: {state.cloudConfig.lastSyncedAt}
                        </p>
                      )}
                      {state.cloudConfig.spreadsheetUrl && (
                        <a
                          href={state.cloudConfig.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline pt-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          فتح الجدول في Google Sheets
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={!googleConnected || cloudBusy}
                  onClick={handleImportTeachersFromGoogleSheet}
                  className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  سحب أسماء المعلمين
                </button>
                <button
                  type="button"
                  disabled={!googleConnected || cloudBusy}
                  onClick={requestSyncToGoogleSheet}
                  className="btn-glass-gold inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                  حفظ ومزامنة الكل إلى Sheets
                </button>
              </div>
            </div>

            {/* Google Drive Folder Card */}
            <div className="glass-panel rounded-3xl p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                      <FolderPlus className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Google Drive — خزنة الشواهد
                      </h3>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        أرشفة وحفظ الملفات تلقائياً برابط معاينة مباشر
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      state.cloudConfig.driveFolderId
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-black/5 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {state.cloudConfig.driveFolderId ? 'مجلد نشط' : 'بانتظار التهيئة'}
                  </span>
                </div>

                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  عند تهيئة مجلد المدرسة في Google Drive، يتم حفظ كل ملف شاهد يرفعه المدير أو المعلم
                  تلقائياً داخل مجلد «{state.cloudConfig.driveFolderName}» وتنظيمه آلياً داخل 4
                  مجلدات فرعية حسب المجال (`01 الإدارة المدرسية` .. `04 البيئة المدرسية`).
                </p>

                {state.cloudConfig.driveFolderId && (
                  <div className="p-4 glass-subtle rounded-2xl text-xs space-y-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        المجلد النشط: {state.cloudConfig.driveFolderName}
                      </p>
                    </div>
                    <a
                      href={`https://drive.google.com/drive/folders/${state.cloudConfig.driveFolderId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      فتح مجلد الشواهد في Google Drive
                    </a>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={!googleConnected || cloudBusy}
                  onClick={handleInitDriveFolder}
                  className="w-full py-3 px-4 text-xs font-semibold btn-glass-primary rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                  {state.cloudConfig.driveFolderId
                    ? 'التحقق من مجلد Google Drive وتحديثه'
                    : 'إنشاء وتهيئة مجلد الشواهد في Google Drive'}
                </button>

                <div className="p-4 rounded-2xl glass-subtle space-y-2.5 border border-[#0D9488]/25">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      الرفع المباشر للمعلمين بدون تسجيل دخول Google
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        state.cloudConfig.driveBridgeReady
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {state.cloudConfig.driveBridgeReady ? 'مفعّل للمعلمين' : 'غير مفعّل'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    عند التفعيل بإيميل المدرسة، يرفع المعلم الملف مباشرة من جواله ويُحفظ تلقائياً داخل
                    مجلد «{state.cloudConfig.driveFolderName}» المربوط بإيميل مدرستك
                    {state.cloudConfig.driveOwnerEmail
                      ? ` (${state.cloudConfig.driveOwnerEmail})`
                      : ''}
                    .
                  </p>
                  <a
                    href={`/api/google-oauth-connect?schoolId=${encodeURIComponent(schoolId)}&schoolName=${encodeURIComponent(state.profile.schoolName)}`}
                    className="btn-glass-gold w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2"
                  >
                    <UploadCloud className="w-4 h-4" />
                    {state.cloudConfig.driveBridgeReady
                      ? 'تجديد ربط الرفع التلقائي بإيميل المدرسة'
                      : 'تفعيل الرفع التلقائي للمعلمين بإيميل المدرسة'}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EVIDENCES MANAGEMENT & PRINCIPAL REVIEW */}
      {tab === 'evidences' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddEvidence}
            className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/10">
              <div className="flex items-center gap-2">
                <FilePlus2 className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  إضافة شاهد معتمد جديد
                </h2>
              </div>
              <div className="flex items-center gap-1 p-0.5 glass-subtle rounded-lg">
                <button
                  type="button"
                  onClick={() => setEvTargetKind('indicator')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    evTargetKind === 'indicator'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  مؤشر
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEvTargetKind('initiative');
                    setEvType('مبادرة نوعية');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    evTargetKind === 'initiative'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  مبادرة
                </button>
              </div>
            </div>

            {evTargetKind === 'indicator' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  المؤشر الرسمي المرتبط *
                </label>
                <select
                  value={evIndicatorId}
                  onChange={(e) => setEvIndicatorId(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  {indicatorsWithMeta.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      [{ind.code}] {ind.isComplete ? '✓' : '○'} {ind.officialText.slice(0, 56)}...
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  المبادرة المدرسية المرتبطة *
                </label>
                <select
                  value={evInitiativeId}
                  onChange={(e) => setEvInitiativeId(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  {state.initiatives.map((init) => (
                    <option key={init.id} value={init.id}>
                      {init.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                عنوان الشاهد *
              </label>
              <input
                required
                type="text"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="مثال: تقرير تنفيذ برنامج التهيئة للقدرات"
                className="w-full px-3 py-2 text-sm glass-input rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  نوع الشاهد
                </label>
                <select
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as EvidenceType)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  {EVIDENCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  تاريخ التنفيذ
                </label>
                <input
                  type="date"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                المعلم المنفذ
              </label>
              {state.teachers.length > 0 ? (
                <select
                  value={evTeacherId}
                  onChange={(e) => setEvTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  <option value="">— اختر من المعلمين المسجلين —</option>
                  {state.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.specialty})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={evTeacherManual}
                  onChange={(e) => setEvTeacherManual(e.target.value)}
                  placeholder="أ. اسم المعلم"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  البرنامج / الفعالية
                </label>
                <input
                  type="text"
                  value={evProgram}
                  onChange={(e) => setEvProgram(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  الجهة المنفذة
                </label>
                <input
                  type="text"
                  value={evEntity}
                  onChange={(e) => setEvEntity(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                إرفاق ملف الشاهد
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium glass-subtle border border-dashed border-[#1D4ED8]/50 dark:border-[#38BDF8]/50 rounded-xl cursor-pointer">
                <UploadCloud className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                <span>
                  {uploadingDriveFile
                    ? 'جاري الرفع إلى Google Drive...'
                    : evFileName || 'اختيار ملف (PDF / صورة / مستند)'}
                </span>
                <input type="file" onChange={handleAdminEvidenceFileUpload} className="hidden" />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                رابط Google Drive (اختياري)
              </label>
              <input
                type="url"
                value={evUrl}
                onChange={(e) => setEvUrl(e.target.value)}
                dir="ltr"
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                ملخص الشاهد
              </label>
              <textarea
                rows={3}
                value={evSummary}
                onChange={(e) => setEvSummary(e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl"
              />
            </div>

            <button
              type="submit"
              disabled={uploadingDriveFile}
              className="w-full py-2.5 px-4 text-xs font-semibold btn-glass-primary rounded-xl cursor-pointer"
            >
              حفظ واعتماد ونشر الشاهد
            </button>
          </form>

          {/* Principal Review & Approval Queue */}
          <div className="lg:col-span-7 glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  مراجعة واعتماد شواهد المعلمين ({filteredAdminEvidences.length})
                </h2>
                <span className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                  معتمد: {summary.approvedEvidencesCount} · قيد المراجعة:{' '}
                  {summary.pendingReviewEvidencesCount}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 glass-subtle rounded-xl">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'indicator', label: 'المؤشرات' },
                      { id: 'initiative', label: 'المبادرات' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEvTrackFilter(item.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer ${
                        evTrackFilter === item.id
                          ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#38BDF8]'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 glass-subtle rounded-xl">
                  {(['all', 'قيد المراجعة', 'معتمد', 'يحتاج تحسين'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEvReviewFilter(status)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                        evReviewFilter === status
                          ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#38BDF8]'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {status === 'all' ? 'كل الحالات' : status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredAdminEvidences.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                {state.evidences.length === 0
                  ? 'لا توجد شواهد مرفوعة حالياً. أضف أول شاهد من النموذج أو عبر بوابة المعلم.'
                  : 'لا توجد شواهد مطابقة لعوامل التصفية الحالية.'}
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8 max-h-[680px] overflow-y-auto">
                {filteredAdminEvidences.map((ev) => {
                  const isInit = isInitiativeEvidence(ev);
                  const ind = !isInit
                    ? indicatorsWithMeta.find((i) => i.id === ev.indicatorId)
                    : undefined;
                  const init =
                    isInit && ev.initiativeId
                      ? initiativesWithMeta.find((i) => i.id === ev.initiativeId)
                      : undefined;
                  const reviewStatus = getEvidenceReviewStatus(ev);
                  const isEditingNote = reviewNoteTargetId === ev.id;

                  return (
                    <div
                      key={ev.id}
                      className="p-5 space-y-3 hover:bg-white/40 dark:hover:bg-white/[0.02]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {isInit ? (
                              <span className="font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                                مبادرة · {init?.title || ev.programName}
                              </span>
                            ) : (
                              <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                                مؤشر {ind?.code}
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{ev.executionDate}</span>
                            <span aria-hidden="true">·</span>
                            {reviewStatus === 'معتمد' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                معتمد
                              </span>
                            ) : reviewStatus === 'يحتاج تحسين' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                                <AlertCircle className="w-3.5 h-3.5" />
                                ملاحظة تحسين
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {ev.revisionCount && ev.revisionCount > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#1D4ED8]/12 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-bold">
                                    تم التعديل (#{ev.revisionCount}) — بانتظار المراجعة
                                  </span>
                                ) : (
                                  'قيد المراجعة'
                                )}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {ev.title}
                          </p>
                          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                            المعلم: {ev.teacherName} · {ev.executingEntity}
                          </p>
                          {ev.reviewNote && (
                            <p className="text-xs text-amber-800 dark:text-amber-300 pt-1">
                              ملاحظتك المسجلة: {ev.reviewNote}
                            </p>
                          )}
                          {ev.teacherRevisionNote && (
                            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] pt-1">
                              رد المعلم بعد التعديل ({ev.revisedAt || 'حديثاً'}): {ev.teacherRevisionNote}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            deleteEvidence(ev.id);
                            showNotice('تم حذف الشاهد وتحديث الإحصائيات.');
                          }}
                          aria-label={`حذف الشاهد ${ev.title}`}
                          className="p-2 text-[#475569] hover:text-red-600 hover:bg-red-500/10 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Principal Review Actions Row */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewAdminEvidence(ev)}
                          className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-lg cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          معاينة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            reviewEvidence(ev.id, 'معتمد', '');
                            setReviewNoteTargetId(null);
                            showNotice(`تم اعتماد الشاهد «${ev.title}» رسمياً.`);
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
                            reviewStatus === 'معتمد'
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#38BDF8] hover:bg-[#1D4ED8] hover:text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          اعتماد الشاهد
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingNote) {
                              setReviewNoteTargetId(null);
                            } else {
                              setReviewNoteTargetId(ev.id);
                              setReviewNoteDraft(ev.reviewNote || '');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          إرسال ملاحظة تحسين
                        </button>
                      </div>

                      {isEditingNote && (
                        <div className="p-3.5 rounded-xl glass-subtle space-y-2.5">
                          <textarea
                            rows={2}
                            value={reviewNoteDraft}
                            onChange={(e) => setReviewNoteDraft(e.target.value)}
                            placeholder="اكتب ملاحظة التحسين للمعلم (ستظهر له فوراً داخل بوابة المعلم)..."
                            className="glass-input w-full px-3 py-2 text-xs rounded-lg text-[#0F172A] dark:text-[#F1F5F9]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewNoteTargetId(null)}
                              className="px-3 py-1.5 text-xs text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                            >
                              إلغاء
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                reviewEvidence(
                                  ev.id,
                                  'يحتاج تحسين',
                                  reviewNoteDraft || 'يرجى استكمال تفاصيل التوثيق أو إرفاق الملف الداعم.'
                                );
                                setReviewNoteTargetId(null);
                                setReviewNoteDraft('');
                                showNotice('تم إرسال ملاحظة التحسين وحفظها في سجل المعلم.');
                              }}
                              className="btn-glass-primary px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              حفظ وإرسال الملاحظة
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4.5: DOMAINS & INDICATORS MANAGER (ADD / DELETE / UPGRADE TO ETEC 2026) */}
      {tab === 'framework' && (
        <div className="space-y-7">
          {/* Official ETEC 2026 Upgrade Strip */}
          <div className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-editorial text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                إدارة مجالات ومؤشرات التقويم المدرسي ({state.domains.length} مجالات ·{' '}
                {state.indicators.length} مؤشراً)
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                يمكنك إضافة مجال أو مؤشر جديد برمزه الرسمي عند أي تحديث مستقبلي، أو حذف أي مجال أو
                مؤشر، أو تحميل القائمة الرسمية الكاملة لدليل التقويم 1448هـ – 2026م (49 مؤشراً
                للمدارس الحكومية).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfirmState({
                  open: true,
                  title: 'تحديث المجالات والمؤشرات للدليل الرسمي 2026؟',
                  description:
                    'سيتم تحميل المجالات الـ 4 والمعايير الـ 11 وجميع المؤشرات الرسمية الـ 49 للمدارس الحكومية (باستثناء مؤشرات الأهلية والعالمية) مع الحفاظ الكامل على قائمة المعلمين والشواهد المرفوعة.',
                  confirmLabel: 'تحديث الآن (49 مؤشر)',
                  action: () => {
                    upgradeToOfficialEtec2026();
                    setConfirmState((prev) => ({ ...prev, open: false }));
                    showNotice(
                      'تم تحديث المجالات والمعايير والمؤشرات بالكامل وفق الدليل الإجرائي 1448هـ – 2026م (49 مؤشراً حكومياً).'
                    );
                  },
                })
              }
              className="btn-glass-gold inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              تحديث لدليل 2026 الرسمي (49 مؤشر)
            </button>
          </div>

          {/* Add Domain + Add Indicator Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Add New Domain */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = addDomain({
                  name: newDomName,
                  code: newDomCode,
                  description: newDomDesc,
                });
                if (!res.ok) {
                  showNotice(res.error || 'تعذر إضافة المجال.', 'err');
                  return;
                }
                setNewDomName('');
                setNewDomCode('');
                setNewDomDesc('');
                showNotice('تمت إضافة المجال الجديد بنجاح ومزامنته سحابياً.');
              }}
              className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-black/8 dark:border-white/10">
                <Plus className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  إضافة مجال تقويم جديد
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    اسم المجال *
                  </label>
                  <input
                    required
                    type="text"
                    value={newDomName}
                    onChange={(e) => setNewDomName(e.target.value)}
                    placeholder="مثال: الابتكار والتحول الرقمي"
                    className="w-full px-3.5 py-2 text-sm glass-input rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    الرمز
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newDomCode}
                    onChange={(e) => setNewDomCode(e.target.value)}
                    placeholder="05"
                    className="w-full px-3 py-2 text-sm font-mono glass-input rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  وصف المجال (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={newDomDesc}
                  onChange={(e) => setNewDomDesc(e.target.value)}
                  placeholder="وصف مختصر لأهداف هذا المجال..."
                  className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="btn-glass-primary w-full py-2.5 px-4 text-xs font-semibold rounded-xl cursor-pointer"
              >
                إضافة المجال
              </button>
            </form>

            {/* Add New Indicator */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = addIndicator({
                  domainId: newIndDomainId || state.domains[0]?.id || '',
                  standardId: newIndStandardId || undefined,
                  code: newIndCode,
                  officialText: newIndText,
                  criteriaDescription: newIndDesc,
                });
                if (!res.ok) {
                  showNotice(res.error || 'تعذر إضافة المؤشر.', 'err');
                  return;
                }
                setNewIndCode('');
                setNewIndText('');
                setNewIndDesc('');
                showNotice('تمت إضافة المؤشر الجديد بنجاح ومزامنته سحابياً لجميع المعلمين.');
              }}
              className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-black/8 dark:border-white/10">
                <Plus className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  إضافة مؤشر جديد ورمزه الرسمي
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    المجال *
                  </label>
                  <select
                    value={newIndDomainId || state.domains[0]?.id || ''}
                    onChange={(e) => {
                      setNewIndDomainId(e.target.value);
                      setNewIndStandardId('');
                    }}
                    className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                  >
                    {state.domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    المعيار
                  </label>
                  <select
                    value={newIndStandardId}
                    onChange={(e) => setNewIndStandardId(e.target.value)}
                    className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                  >
                    <option value="">تلقائي (أول معيار في المجال)</option>
                    {state.standards
                      .filter((s) => s.domainId === (newIndDomainId || state.domains[0]?.id))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    رمز المؤشر *
                  </label>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={newIndCode}
                    onChange={(e) => setNewIndCode(e.target.value)}
                    placeholder="مثال: 1-6-1-1"
                    className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  نص المؤشر الرسمي *
                </label>
                <input
                  required
                  type="text"
                  value={newIndText}
                  onChange={(e) => setNewIndText(e.target.value)}
                  placeholder="اكتب نص المؤشر كما ورد في الدليل..."
                  className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  وصف توضيحي أو الشواهد المقترحة (اختياري)
                </label>
                <input
                  type="text"
                  value={newIndDesc}
                  onChange={(e) => setNewIndDesc(e.target.value)}
                  placeholder="توضيح مختصر للمعلمين حول المطلوب في هذا المؤشر..."
                  className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="btn-glass-primary w-full py-2.5 px-4 text-xs font-semibold rounded-xl cursor-pointer"
              >
                إضافة المؤشر للقائمة
              </button>
            </form>
          </div>

          {/* Existing Domains List with Delete */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              المجالات الحالية ({state.domains.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {state.domains.map((dom) => {
                const count = state.indicators.filter((i) => i.domainId === dom.id).length;
                return (
                  <div
                    key={dom.id}
                    className="p-4 rounded-2xl glass-subtle flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                          {dom.code}
                        </span>
                        <span className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                          {count} مؤشر
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {dom.name}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                      <button
                        type="button"
                        onClick={() => setFrameworkDomainFilter(dom.id)}
                        className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        عرض مؤشراته
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: `حذف مجال «${dom.name}»؟`,
                            description: `سيتم حذف المجال وجميع مؤشراته المرتبطة (${count} مؤشر). هل ترغب بالمتابعة؟`,
                            confirmLabel: 'تأكيد حذف المجال',
                            destructive: true,
                            action: () => {
                              deleteDomain(dom.id);
                              if (frameworkDomainFilter === dom.id) setFrameworkDomainFilter('all');
                              setConfirmState((prev) => ({ ...prev, open: false }));
                              showNotice(`تم حذف المجال «${dom.name}» بنجاح.`);
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Existing Indicators List with Search, Domain Filter & Delete */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  المؤشرات المسجّلة ({indicatorsWithMeta.length})
                </h3>
                <select
                  value={frameworkDomainFilter}
                  onChange={(e) => setFrameworkDomainFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs glass-input rounded-xl"
                >
                  <option value="all">جميع المجالات</option>
                  {state.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={frameworkSearch}
                  onChange={(e) => setFrameworkSearch(e.target.value)}
                  placeholder="بحث برمز أو نص المؤشر..."
                  className="w-full pr-8 pl-3 py-1.5 text-xs glass-input rounded-xl"
                />
              </div>
            </div>

            <div className="divide-y divide-black/6 dark:divide-white/8 max-h-[540px] overflow-y-auto">
              {indicatorsWithMeta
                .filter((ind) => {
                  if (frameworkDomainFilter !== 'all' && ind.domainId !== frameworkDomainFilter) {
                    return false;
                  }
                  const q = frameworkSearch.trim();
                  if (q && !ind.code.includes(q) && !ind.officialText.includes(q) && !ind.standardName.includes(q)) {
                    return false;
                  }
                  return true;
                })
                .map((ind) => (
                  <div
                    key={ind.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono font-bold">
                          {ind.code}
                        </span>
                        <span className="font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                          {ind.domainName}
                        </span>
                        <span className="text-[#475569] dark:text-[#94A3B8]">
                          · {ind.standardName}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                        {ind.officialText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `حذف المؤشر (${ind.code})؟`,
                          description: `هل أنت متأكد من حذف المؤشر: «${ind.officialText}»؟`,
                          confirmLabel: 'حذف المؤشر',
                          destructive: true,
                          action: () => {
                            deleteIndicator(ind.id);
                            setConfirmState((prev) => ({ ...prev, open: false }));
                            showNotice(`تم حذف المؤشر (${ind.code}) بنجاح.`);
                          },
                        })
                      }
                      aria-label={`حذف المؤشر ${ind.code}`}
                      className="p-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-xl cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4.8: EXTERNAL EVALUATION READINESS CENTER (4 ORGANIZED MODULES) */}
      {tab === 'gaps' && <GapAssignmentsView onNotify={showNotice} />}

      {tab === 'readiness' && <ReadinessCenterView onNotice={showNotice} />}

      {/* TAB 5: INITIATIVES & TEACHER PROPOSALS */}
      {tab === 'initiatives' && (
        <div className="space-y-8">
          {/* Teacher Submitted Initiative Proposals Queue */}
          {(state.initiativeProposals || []).length > 0 && (
            <section className="glass-panel rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
                  <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    مقترحات المبادرات المرسلة من المعلمين ({state.initiativeProposals.length})
                  </h2>
                </div>
                <span className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                  بانتظار الاعتماد: {summary.pendingProposalsCount}
                </span>
              </div>

              <div className="divide-y divide-black/6 dark:divide-white/8">
                {state.initiativeProposals.map((prop) => {
                  const dom = state.domains.find((d) => d.id === prop.domainId);
                  return (
                    <div
                      key={prop.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                          <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                            مقترح من أ. {prop.teacherName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{dom?.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{prop.submittedAt}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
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
                        <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {prop.title}
                        </p>
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                          {prop.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {prop.status === 'قيد المراجعة' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                approveInitiativeProposal(prop.id);
                                showNotice(
                                  `تم اعتماد المبادرة «${prop.title}» ونشرها رسمياً للمعلمين.`
                                );
                              }}
                              className="btn-glass-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              اعتماد ونشر المبادرة
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                rejectInitiativeProposal(prop.id);
                                showNotice('تم رفض المقترح وإشعار المعلم في بوابته.');
                              }}
                              className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 rounded-xl cursor-pointer whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              رفض
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteInitiativeProposal(prop.id)}
                          aria-label={`حذف مقترح ${prop.title}`}
                          className="p-2 text-[#475569] hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleAddInitiative}
              className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] pb-3 border-b border-black/8 dark:border-white/10">
                إضافة مبادرة مدرسية جديدة
              </h2>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  اسم المبادرة *
                </label>
                <input
                  required
                  type="text"
                  value={initTitle}
                  onChange={(e) => setInitTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  العنوان الفرعي
                </label>
                <input
                  type="text"
                  value={initSubtitle}
                  onChange={(e) => setInitSubtitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  المجال المرتبط
                </label>
                <select
                  value={initDomainId}
                  onChange={(e) => setInitDomainId(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  {state.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code}. {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    رقم الأثر
                  </label>
                  <input
                    type="text"
                    value={initImpactValue}
                    onChange={(e) => setInitImpactValue(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    وصف المؤشر
                  </label>
                  <input
                    type="text"
                    value={initImpactLabel}
                    onChange={(e) => setInitImpactLabel(e.target.value)}
                    className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  وصف المبادرة
                </label>
                <textarea
                  rows={3}
                  value={initDesc}
                  onChange={(e) => setInitDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold btn-glass-primary rounded-xl cursor-pointer"
              >
                نشر المبادرة للمعلمين والزوار
              </button>
            </form>

            <div className="lg:col-span-7 glass-panel rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10">
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  المبادرات الحالية وتفاعل المعلمين ({initiativesWithMeta.length})
                </h2>
              </div>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {initiativesWithMeta.map((init) => (
                  <div
                    key={init.id}
                    className="p-5 flex items-start justify-between gap-4 hover:bg-white/40 dark:hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        <span>{init.domainName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                          {init.publishedEvidencesCount} شواهد معلمين
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {init.participatingTeachersCount} معلم مشارك
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate({ view: 'initiatives', initiativeId: init.id })}
                        className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#1D4ED8] dark:hover:text-[#38BDF8] text-right cursor-pointer"
                      >
                        {init.title}
                      </button>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        {init.measurableImpact}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deleteInitiative(init.id);
                        showNotice('تم حذف المبادرة.');
                      }}
                      aria-label={`حذف ${init.title}`}
                      className="p-2 text-[#475569] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: PROFILE & BACKUP */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-5"
          >
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9] pb-3 border-b border-[#DCE6F4] dark:border-[#1E293B]">
              تحديث بيانات المدرسة والشعار وكلمة المدير
            </h2>

            {/* Custom School Logo Upload */}
            <div className="p-4 rounded-2xl glass-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#0F172A] border border-black/10 dark:border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                  {state.profile.logoDataUrl ? (
                    <img
                      src={state.profile.logoDataUrl}
                      alt={`شعار ${state.profile.schoolName}`}
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-[#475569]/60" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    شعار المدرسة الرسمي (هوية المدرسة)
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    يظهر تلقائياً في رأس البوابة، وتقارير الشواهد المطبوعة، وملف الاعتماد، وشهادات الشكر.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadSchoolLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="btn-glass-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {state.profile.logoDataUrl ? 'تغيير الشعار' : 'رفع شعار المدرسة'}
                </button>
                {state.profile.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSchoolProfile({ logoDataUrl: '' });
                      showNotice('تمت إزالة شعار المدرسة المخصص.');
                    }}
                    className="btn-glass-secondary px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 rounded-xl cursor-pointer"
                  >
                    إزالة
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  اسم المدرسة
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full px-3 py-2 text-sm glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  اسم مدير المدرسة
                </label>
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full px-3 py-2 text-sm glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  عدد الطلاب
                </label>
                <input
                  type="number"
                  value={studentsCount}
                  onChange={(e) => setStudentsCount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  عدد الفصول
                </label>
                <input
                  type="number"
                  value={classroomsCount}
                  onChange={(e) => setClassroomsCount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono glass-input rounded-xl"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                كلمة مدير المدرسة
              </label>
              <textarea
                rows={4}
                value={principalMessage}
                onChange={(e) => setPrincipalMessage(e.target.value)}
                className="w-full px-3 py-2 text-sm glass-input rounded-xl leading-relaxed"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium btn-glass-primary rounded-xl cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              حفظ البيانات
            </button>
          </form>

          <div className="lg:col-span-5 space-y-5">
            {/* Backup & Restore Card */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="pb-3 border-b border-[#DCE6F4] dark:border-[#1E293B]">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  النسخ الاحتياطي الفوري والاستعادة
                </h2>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1">
                  احفظ نسخة كاملة لبيانات المدرسة ({state.teachers.length} معلم · {state.evidences.length} شاهد · {state.indicators.length} مؤشر) في ملف واحد واستعدها في أي وقت.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  exportJsonBackup();
                  showNotice('تم تنزيل النسخة الاحتياطية الكاملة للمدرسة (JSON) بنجاح.');
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold btn-glass-primary rounded-xl cursor-pointer"
              >
                <span>تنزيل نسخة احتياطية كاملة (JSON)</span>
                <Download className="w-4 h-4" />
              </button>

              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium glass-input rounded-xl hover:border-[#1D4ED8] cursor-pointer"
              >
                <span>استعادة نسخة احتياطية من ملف JSON</span>
                <Upload className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
              </button>

              <button
                type="button"
                onClick={exportEvidenceCsv}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium glass-input rounded-xl hover:border-[#1D4ED8] cursor-pointer"
              >
                <span>تصدير مصفوفة الشواهد والمؤشرات (CSV)</span>
                <Download className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
              </button>
            </div>

            {/* Archive & Start New Academic Year Card */}
            <div className="glass-panel rounded-2xl p-6 space-y-4 border border-[#0D9488]/25">
              <div className="flex items-start gap-3 pb-3 border-b border-[#DCE6F4] dark:border-[#1E293B]">
                <span className="w-9 h-9 rounded-xl bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                  <Archive className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    أرشفة العام الدراسي وبدء عام جديد
                  </h2>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                    العام الحالي: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{state.profile.academicYear}</strong>. يحفظ المعلمين والمؤشرات والمبادرات والإعدادات كما هي ويصفّر شواهد العام السابق فقط.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  مسمى العام الدراسي الجديد
                </label>
                <input
                  type="text"
                  value={newAcademicYearDraft}
                  onChange={(e) => setNewAcademicYearDraft(e.target.value)}
                  placeholder="مثال: 1448هـ - 2027م"
                  className="w-full px-3.5 py-2 text-xs font-semibold glass-input rounded-xl"
                />
              </div>

              <div className="space-y-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={archiveDownloadFirst}
                    onChange={(e) => setArchiveDownloadFirst(e.target.checked)}
                    className="rounded border-slate-300 text-[#1D4ED8]"
                  />
                  <span>تنزيل نسخة أرشيف (JSON) للعام الحالي تلقائياً قبل التصفير</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={archiveResetAssignments}
                    onChange={(e) => setArchiveResetAssignments(e.target.checked)}
                    className="rounded border-slate-300 text-[#1D4ED8]"
                  />
                  <span>إعادة تعيين إسناد المؤشرات والمبادرات إلى «الكل»</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!newAcademicYearDraft.trim()) {
                    showNotice('يرجى كتابة مسمى العام الدراسي الجديد أولاً.', 'err');
                    return;
                  }
                  setConfirmState({
                    open: true,
                    title: `بدء العام الدراسي الجديد (${newAcademicYearDraft.trim()})؟`,
                    description: `سيتم الاحتفاظ بكافة المعلمين (${state.teachers.length})، المؤشرات (${state.indicators.length})، المبادرات (${state.initiatives.length})، وإعدادات المدرسة وشعارها، مع تصفير شواهد العام السابق (${state.evidences.length} شاهد) فقط${archiveDownloadFirst ? ' — وسيتم تنزيل ملف أرشيف JSON للعام الحالي تلقائياً قبل البدء.' : '.'}`,
                    confirmLabel: 'تأكيد الأرشفة وبدء العام الجديد',
                    destructive: true,
                    action: () => {
                      startNewAcademicYear(newAcademicYearDraft.trim(), {
                        downloadArchiveFirst: archiveDownloadFirst,
                        resetAssignments: archiveResetAssignments,
                      });
                      setConfirmState((prev) => ({ ...prev, open: false }));
                      showNotice(
                        `تم بدء العام الدراسي الجديد (${newAcademicYearDraft.trim()}) بنجاح مع الاحتفاظ بالمعلمين والمؤشرات والإعدادات.`
                      );
                    },
                  });
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-glass-gold rounded-xl cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                أرشفة العام الحالي وبدء العام الجديد
              </button>
            </div>

            {/* Danger Zone: Reset to Defaults */}
            <div className="glass-panel rounded-2xl p-5">
              <button
                type="button"
                onClick={() =>
                  setConfirmState({
                    open: true,
                    title: 'تصفير واستعادة البيانات الافتراضية؟',
                    description:
                      'سيؤدي هذا الإجراء إلى مسح كافة المعلمين والشواهد المضافة محلياً والعودة للحالة النظيفة الابتدائية.',
                    confirmLabel: 'تأكيد الاستعادة',
                    destructive: true,
                    action: () => {
                      resetToDefaults();
                      setConfirmState((prev) => ({ ...prev, open: false }));
                      showNotice('تمت استعادة الإعدادات الافتراضية للمنصة.');
                    },
                  })
                }
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium bg-white dark:bg-[#0F172A] border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <span>تصفير واستعادة البيانات الافتراضية</span>
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>

      <ConfirmActionModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        loading={cloudBusy}
        onConfirm={() => confirmState.action()}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />

      <EvidencePreviewModal
        evidence={previewAdminEvidence}
        indicator={
          previewAdminEvidence && !isInitiativeEvidence(previewAdminEvidence)
            ? indicatorsWithMeta.find((i) => i.id === previewAdminEvidence.indicatorId)
            : undefined
        }
        initiative={
          previewAdminEvidence &&
          isInitiativeEvidence(previewAdminEvidence) &&
          previewAdminEvidence.initiativeId
            ? initiativesWithMeta.find((i) => i.id === previewAdminEvidence.initiativeId)
            : undefined
        }
        onClose={() => setPreviewAdminEvidence(null)}
      />

      <TeacherCertificateModal
        stats={certificateTeacherStats}
        onClose={() => setCertificateTeacherStats(null)}
      />

      <SchoolQrShareModal open={qrShareOpen} onClose={() => setQrShareOpen(false)} />

      <SchoolAccreditationDossierModal
        open={dossierOpen}
        onClose={() => setDossierOpen(false)}
      />

      {showPrintTeacherReport && (
        <TeacherReportPrintPortal
          profile={state.profile}
          teachers={filteredReportList}
          summary={summary}
          avgEvidencesPerTeacher={avgEvidencesPerTeacher}
          filterLabel={reportTierFilter === 'all' ? 'الجميع' : reportTierFilter}
        />
      )}
    </div>
  );
};
