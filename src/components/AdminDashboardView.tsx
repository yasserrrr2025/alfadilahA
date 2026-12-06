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
  Award,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FolderPlus,
  Lightbulb,
  Link2,
  LogOut,
  MessageSquare,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  UserPlus,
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
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { TeacherCertificateModal } from './TeacherCertificateModal';

interface AdminDashboardViewProps {
  onNavigate: (route: PortalRoute) => void;
}

type AdminTab =
  | 'teachers'
  | 'teacher-report'
  | 'cloud'
  | 'evidences'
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
    addInitiative,
    deleteInitiative,
    approveInitiativeProposal,
    rejectInitiativeProposal,
    deleteInitiativeProposal,
    updateSchoolProfile,
    updateCloudConfig,
    exportJsonBackup,
    importJsonBackup,
    exportEvidenceCsv,
    resetToDefaults,
  } = usePortal();

  const [tab, setTab] = useState<AdminTab>('teachers');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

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

  const teacherPortalUrl = `${window.location.origin}${window.location.pathname}#/teacher`;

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
      const result = importJsonBackup(String(reader.result || ''));
      showNotice(result.message, result.ok ? 'ok' : 'err');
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
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-8 pb-20">
      {/* Admin Masthead */}
      <div className="pb-6 border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-col lg:flex-row lg:items-end justify-between gap-6 no-print">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#A67C2E]">
            إدارة بوابة التميز المدرسي · {state.profile.schoolName}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#141716] dark:text-[#F1F5F3]">
            صفحة مدير المدرسة ولوحة التحكم
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'teacher' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:border-[#0A4A36] dark:hover:border-[#34D399] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            معاينة بوابة المعلم
          </button>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              onNavigate({ view: 'home' });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            تسجيل الخروج
          </button>
        </div>
      </div>

      {/* Prominent Teacher Portal Direct Link Strip */}
      <section className="glass-panel rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0A4A36] dark:text-[#34D399]">
            <Link2 className="w-4 h-4" />
            رابط دخول المعلمين لرفع الشواهد الخاصة بكل مؤشر
          </div>
          <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
            انسخ هذا الرابط وأرسله لمعلمي ثانوية الفضيلة الأولى للدخول برقم السجل المدني ورفع شواهدهم وتكوين صفحات الإنجاز تلقائياً:
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            readOnly
            value={teacherPortalUrl}
            dir="ltr"
            aria-label="رابط بوابة دخول المعلم"
            className="px-3 py-2 text-xs font-mono glass-input rounded-xl text-[#141716] dark:text-[#F1F5F3] w-full sm:w-72"
          />
          <button
            type="button"
            onClick={handleCopyTeacherLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط المعلم'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'teacher' })}
            className="px-3.5 py-2 text-xs font-medium bg-[#F8F8F5] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md whitespace-nowrap cursor-pointer"
          >
            فتح البوابة
          </button>
        </div>
      </section>

      {feedback && (
        <div
          className={`px-5 py-3.5 text-sm rounded-md flex items-center justify-between gap-4 no-print ${
            feedback.type === 'ok'
              ? 'bg-[#0A4A36] text-white'
              : 'bg-red-700 text-white'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 glass-subtle rounded-2xl w-fit max-w-full no-print">
        {[
          { id: 'teachers', label: `إعداد وإضافة المعلمين (${state.teachers.length})` },
          { id: 'teacher-report', label: 'تقرير المعلمين والإحصائيات' },
          { id: 'cloud', label: 'الربط مع Drive و Google Sheets' },
          {
            id: 'evidences',
            label:
              summary.pendingReviewEvidencesCount > 0
                ? `مراجعة واعتماد الشواهد (${state.evidences.length} · ${summary.pendingReviewEvidencesCount} للمراجعة)`
                : `مراجعة واعتماد الشواهد (${state.evidences.length})`,
          },
          {
            id: 'initiatives',
            label:
              summary.pendingProposalsCount > 0
                ? `المبادرات والمقترحات (${state.initiatives.length} · ${summary.pendingProposalsCount} مقترح)`
                : `المبادرات والمقترحات (${state.initiatives.length})`,
          },
          { id: 'profile', label: 'الإعدادات والنسخ الاحتياطي' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-[#1C2824] text-[#0A4A36] dark:text-[#34D399] shadow-xs'
                : 'text-[#525856] dark:text-[#9CA8A3] hover:text-[#141716] dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TEACHERS SETUP (MANUAL + SMART EXCEL + GOOGLE SHEETS + DELETE) */}
      {tab === 'teachers' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Manual Add Teacher */}
            <form
              onSubmit={handleManualAddTeacher}
              className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
                <UserPlus className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
                <h2 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                  إضافة معلم يدوياً
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
                  <h2 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                    استيراد ذكي عبر ملف Excel أو Google Sheets
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={downloadTeachersTemplateXlsx}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A4A36] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل نموذج Excel جاهز
                </button>
              </div>

              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
                ارفع أي ملف Excel (`.xlsx` / `.xls`) أو CSV يحتوي على أعمدة{' '}
                <strong className="text-[#141716] dark:text-[#F1F5F3]">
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
                  className="flex flex-col items-center justify-center gap-2 p-6 bg-[#F8F8F5] dark:bg-[#0F1614] border border-dashed border-[#0A4A36]/50 dark:border-[#34D399]/50 rounded-lg hover:bg-[#F0EFEA] dark:hover:bg-[#17211E] transition-colors cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-[#0A4A36] dark:text-[#34D399]" />
                  <span className="text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]">
                    {parsingFile ? 'جاري المعالجة الذكية للملف...' : 'رفع ملف Excel أو CSV'}
                  </span>
                  <span className="text-[11px] text-[#525856] dark:text-[#9CA8A3]">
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
                  className="flex flex-col items-center justify-center gap-2 p-6 bg-[#F8F8F5] dark:bg-[#0F1614] border border-dashed border-[#A67C2E]/60 rounded-lg hover:bg-[#F0EFEA] dark:hover:bg-[#17211E] transition-colors cursor-pointer"
                >
                  <Cloud className="w-5 h-5 text-[#A67C2E]" />
                  <span className="text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]">
                    {googleConnected && state.cloudConfig.spreadsheetId
                      ? 'سحب الأسماء من Google Sheets الآن'
                      : 'استيراد ومزامنة من Google Sheets'}
                  </span>
                  <span className="text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                    {googleConnected ? 'حساب Google متصل' : 'اضغط لربط حساب Google Sheets'}
                  </span>
                </button>
              </div>

              {/* Smart Preview Result Panel */}
              {smartPreview && (
                <div className="border border-[#0A4A36]/40 dark:border-[#34D399]/40 rounded-lg overflow-hidden bg-[#F8F8F5] dark:bg-[#0F1614]">
                  <div className="px-4 py-3 border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#141716] dark:text-[#F1F5F3]">
                        نتائج المعالجة الذكية — {smartSourceLabel}
                      </p>
                      <p className="text-[11px] text-[#525856] dark:text-[#9CA8A3] tabular-nums">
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
                        className="px-2.5 py-1.5 text-xs text-[#525856] dark:text-[#9CA8A3] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#E3E1D8] dark:divide-[#1E2B27] text-xs">
                    {smartPreview.rows.map((r, i) => (
                      <div
                        key={i}
                        className="px-4 py-2 flex items-center justify-between gap-3 bg-white dark:bg-[#121A18]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#141716] dark:text-[#F1F5F3] truncate">
                            {r.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                            {r.civilId} · {r.specialty}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            r.status === 'valid'
                              ? 'text-[#0E6B4B] dark:text-[#34D399]'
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
            <div className="px-6 py-4 bg-[#F8F8F5] dark:bg-[#0F1614] border-b border-[#E3E1D8] dark:border-[#1E2B27] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                  قائمة معلمي ثانوية الفضيلة الأولى ({state.teachers.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowFullIds((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs text-[#525856] dark:text-[#9CA8A3] hover:text-[#0A4A36] dark:hover:text-[#34D399] cursor-pointer"
                >
                  {showFullIds ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showFullIds ? 'إخفاء السجل المدني' : 'إظهار السجل المدني'}
                </button>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#525856] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="بحث بالاسم أو السجل المدني..."
                  className="w-full pr-8 pl-3 py-1.5 text-xs bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
            </div>

            {filteredTeachers.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                  {state.teachers.length === 0
                    ? 'لم يتم إضافة أي معلم بعد'
                    : 'لا توجد نتائج مطابقة للبحث'}
                </p>
                <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
                  أضف المعلمين يدوياً من النموذج أعلاه، أو ارفع ملف Excel / اسحب الأسماء من Google Sheets.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[#E3E1D8] dark:border-[#1E2B27] text-xs text-[#525856] dark:text-[#9CA8A3] bg-[#F8F8F5]/60 dark:bg-[#0F1614]/60">
                      <th className="py-3 px-4">اسم المعلم</th>
                      <th className="py-3 px-4">السجل المدني</th>
                      <th className="py-3 px-4">التخصص</th>
                      <th className="py-3 px-4 text-center">الشواهد</th>
                      <th className="py-3 px-4 text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E1D8] dark:divide-[#1E2B27] text-sm">
                    {filteredTeachers.map((ts) => (
                      <tr
                        key={ts.teacher.id}
                        className="hover:bg-[#F8F8F5] dark:hover:bg-[#17211E] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-medium text-[#141716] dark:text-[#F1F5F3]">
                          {ts.teacher.name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#525856] dark:text-[#9CA8A3] tabular-nums">
                          {maskCivilId(ts.teacher.civilId)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#525856] dark:text-[#9CA8A3]">
                          {ts.teacher.specialty}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-[#0A4A36] dark:text-[#34D399] tabular-nums">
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
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#F8F8F5] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded hover:border-[#0A4A36] dark:hover:border-[#34D399] cursor-pointer whitespace-nowrap"
                            >
                              <Award className="w-3.5 h-3.5 text-[#A67C2E]" />
                              صفحة الإنجاز
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteTeacher(ts.teacher)}
                              aria-label={`حذف المعلم ${ts.teacher.name}`}
                              className="p-1.5 text-[#525856] dark:text-[#9CA8A3] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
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
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                تقرير أداء المعلمين والإحصائية الشاملة
              </h2>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] mt-1">
                متابعة فورية لمشاركات جميع معلمي ثانوية الفضيلة الأولى وتصدير تقرير Excel رسمي.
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
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] text-[#141716] dark:text-[#F1F5F3] rounded-md cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                طباعة التقرير
              </button>
            </div>
          </div>

          {/* Comprehensive Teacher KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 glass-panel rounded-2xl divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E3E1D8] dark:divide-[#1E2B27]">
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">إجمالي المعلمين</p>
              <p className="font-mono text-2xl font-bold text-[#141716] dark:text-[#F1F5F3] tabular-nums">
                {summary.teachersCount}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المعلمون المشاركون</p>
              <p className="font-mono text-2xl font-bold text-[#0A4A36] dark:text-[#34D399] tabular-nums">
                {summary.activeTeachersCount}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">نسبة المشاركة العامة</p>
              <p className="font-mono text-2xl font-bold text-[#A67C2E] tabular-nums">
                {summary.teacherParticipationRate}%
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">إجمالي الشواهد</p>
              <p className="font-mono text-2xl font-bold text-[#141716] dark:text-[#F1F5F3] tabular-nums">
                {summary.totalEvidencesCount}
              </p>
            </div>
            <div className="p-5 space-y-1 col-span-2 lg:col-span-1">
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">المتوسط لكل معلم</p>
              <p className="font-mono text-2xl font-bold text-[#141716] dark:text-[#F1F5F3] tabular-nums">
                {avgEvidencesPerTeacher}
              </p>
            </div>
          </div>

          {/* Chart: Top Teachers */}
          {topTeachersChartData.length > 0 && (
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h3 className="font-editorial text-xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                أكثر المعلمين إسهاماً في توثيق الشواهد
              </h3>
              <div className="h-[270px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topTeachersChartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3E1D8" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#717B77', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#717B77', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#121A18',
                        borderColor: '#1E2B27',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#F1F5F3',
                        direction: 'rtl',
                      }}
                    />
                    <Bar dataKey="شواهد المؤشرات" fill="#0B5D44" radius={[4, 4, 0, 0]} maxBarSize={38} />
                    <Bar dataKey="شواهد المبادرات" fill="#B58732" radius={[4, 4, 0, 0]} maxBarSize={38} />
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
                          ? 'bg-white dark:bg-[#1C2824] text-[#0B5D44] dark:text-[#34D399] shadow-xs'
                          : 'text-[#4B5D57] dark:text-[#9CB0A9]'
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
              <div className="p-10 text-center text-sm text-[#4B5D57] dark:text-[#9CB0A9]">
                {state.teachers.length === 0
                  ? 'أضف المعلمين من تبويب «إعداد وإضافة المعلمين» ليظهر تقريرهم التفصيلي هنا.'
                  : 'لا توجد بيانات مطابقة لهذا التصنيف.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-black/8 dark:border-white/10 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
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
                        <td className="py-3 px-4 font-mono text-xs text-[#4B5D57] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                          {ts.teacher.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                          {ts.teacher.specialty}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-[#101A17] dark:text-[#EDF4F1] tabular-nums">
                          {ts.evidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
                          {ts.indicatorEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs font-semibold text-[#B58732] dark:text-[#E5C17A] tabular-nums">
                          {ts.initiativeEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs tabular-nums">
                          {ts.approvedEvidencesCount}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              ts.tierLabel === 'سفير التميز' || ts.tierLabel === 'مشارك متميز'
                                ? 'text-[#0B5D44] dark:text-[#34D399]'
                                : ts.tierLabel === 'نشط'
                                  ? 'text-[#B58732] dark:text-[#E5C17A]'
                                  : 'text-[#4B5D57] dark:text-[#9CB0A9]'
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
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B58732] dark:text-[#E5C17A] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              <Award className="w-3.5 h-3.5" />
                              شهادة شكر
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ view: 'teacher-portfolio', teacherId: ts.teacher.id })
                              }
                              className="text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] hover:underline cursor-pointer whitespace-nowrap"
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
        <div className="space-y-8">
          <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
                الربط السحابي مع Google Drive و Google Sheets
              </h2>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] max-w-2xl leading-relaxed">
                سجّل الدخول بحساب Google المدرسي لحفظ ملفات الشواهد المرفوعة تلقائياً في مجلد خاص على
                Google Drive، واستيراد أو مزامنة جدول أسماء المعلمين والسجل المدني عبر Google Sheets.
              </p>
              {googleConnected && googleUser && (
                <p className="text-xs font-medium text-[#0E6B4B] dark:text-[#34D399] pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 inline ml-1" />
                  متصل بحساب: {googleUser.displayName || googleUser.email} ({googleUser.email})
                </p>
              )}
            </div>

            <div className="shrink-0">
              {googleConnected ? (
                <button
                  type="button"
                  onClick={disconnectGoogleWorkspace}
                  className="px-4 py-2 text-xs font-medium bg-[#F8F8F5] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:border-red-400 cursor-pointer"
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Google Sheets Card */}
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#0A4A36] dark:text-[#34D399]" />
                  <h3 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                    Google Sheets — قاعدة بيانات المعلمين والشواهد
                  </h3>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!googleConnected || cloudBusy}
                  onClick={handleCreateSchoolSheet}
                  className="w-full py-2.5 px-4 text-xs font-medium btn-glass-primary rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  إنشاء جدول Google Sheets رسمي جديد لثانوية الفضيلة الأولى
                </button>

                <div className="space-y-1.5 pt-2">
                  <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                    أو اربط جدول Google Sheets موجود (الصق الرابط أو معرف الجدول)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sheetInput}
                      onChange={(e) => setSheetInput(e.target.value)}
                      dir="ltr"
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 px-3 py-2 text-xs font-mono glass-input rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={!googleConnected || cloudBusy}
                      onClick={handleInspectGoogleSheet}
                      className="px-3.5 py-2 text-xs font-medium bg-[#F0EFEA] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] rounded-md disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      قراءة الأوراق
                    </button>
                  </div>
                </div>

                {availableSheetTabs.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                      اختر ورقة العمل التي تحتوي على أسماء المعلمين
                    </label>
                    <select
                      value={selectedSheetTab}
                      onChange={(e) => setSelectedSheetTab(e.target.value)}
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl"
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
                  <div className="p-3.5 glass-input rounded-xl text-xs space-y-1">
                    <p className="font-semibold text-[#141716] dark:text-[#F1F5F3]">
                      الجدول المرتبط: {state.cloudConfig.spreadsheetTitle || state.cloudConfig.spreadsheetId}
                    </p>
                    {state.cloudConfig.lastSyncedAt && (
                      <p className="text-[#525856] dark:text-[#9CA8A3]">
                        آخر مزامنة: {state.cloudConfig.lastSyncedAt}
                      </p>
                    )}
                    {state.cloudConfig.spreadsheetUrl && (
                      <a
                        href={state.cloudConfig.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0A4A36] dark:text-[#34D399] hover:underline pt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        فتح الجدول في Google Sheets
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={!googleConnected || cloudBusy}
                    onClick={handleImportTeachersFromGoogleSheet}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-[#F8F8F5] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] rounded-md hover:border-[#0A4A36] dark:hover:border-[#34D399] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    سحب أسماء المعلمين
                  </button>
                  <button
                    type="button"
                    disabled={!googleConnected || cloudBusy}
                    onClick={requestSyncToGoogleSheet}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-[#A67C2E] text-white rounded-md hover:bg-[#8E6824] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    حفظ ومزامنة الكل إلى Sheets
                  </button>
                </div>
              </div>
            </div>

            {/* Google Drive Folder Card */}
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
                <FolderPlus className="w-5 h-5 text-[#0A4A36] dark:text-[#34D399]" />
                <h3 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
                  Google Drive — خزنة حفظ ملفات الشواهد
                </h3>
              </div>

              <p className="text-xs text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
                عند تهيئة مجلد المدرسة في Google Drive، يتم حفظ كل ملف شاهد يرفعه المدير أو المعلم
                تلقائياً داخل مجلد «{state.cloudConfig.driveFolderName}» مع ربطه برابط معاينة مباشر.
              </p>

              {state.cloudConfig.driveFolderId && (
                <div className="p-3.5 glass-input rounded-xl text-xs space-y-1">
                  <p className="font-semibold text-[#141716] dark:text-[#F1F5F3]">
                    المجلد النشط: {state.cloudConfig.driveFolderName}
                  </p>
                  <a
                    href={`https://drive.google.com/drive/folders/${state.cloudConfig.driveFolderId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0A4A36] dark:text-[#34D399] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    فتح مجلد الشواهد في Google Drive
                  </a>
                </div>
              )}

              <button
                type="button"
                disabled={!googleConnected || cloudBusy}
                onClick={handleInitDriveFolder}
                className="w-full py-2.5 px-4 text-xs font-medium btn-glass-primary rounded-xl disabled:opacity-50 cursor-pointer"
              >
                {state.cloudConfig.driveFolderId
                  ? 'التحقق من مجلد Google Drive وتحديثه'
                  : 'إنشاء وتهيئة مجلد الشواهد في Google Drive'}
              </button>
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
                <FilePlus2 className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399]" />
                <h2 className="text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
                  إضافة شاهد معتمد جديد
                </h2>
              </div>
              <div className="flex items-center gap-1 p-0.5 glass-subtle rounded-lg">
                <button
                  type="button"
                  onClick={() => setEvTargetKind('indicator')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    evTargetKind === 'indicator'
                      ? 'bg-[#0B5D44] text-white'
                      : 'text-[#4B5D57] dark:text-[#9CB0A9]'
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
                      ? 'bg-[#B58732] text-white'
                      : 'text-[#4B5D57] dark:text-[#9CB0A9]'
                  }`}
                >
                  مبادرة
                </button>
              </div>
            </div>

            {evTargetKind === 'indicator' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
              <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
              <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
              <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
                إرفاق ملف الشاهد
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium glass-subtle border border-dashed border-[#0B5D44]/50 dark:border-[#34D399]/50 rounded-xl cursor-pointer">
                <UploadCloud className="w-4 h-4 text-[#0B5D44] dark:text-[#34D399]" />
                <span>
                  {uploadingDriveFile
                    ? 'جاري الرفع إلى Google Drive...'
                    : evFileName || 'اختيار ملف (PDF / صورة / مستند)'}
                </span>
                <input type="file" onChange={handleAdminEvidenceFileUpload} className="hidden" />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
              <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <h2 className="text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
                  مراجعة واعتماد شواهد المعلمين ({filteredAdminEvidences.length})
                </h2>
                <span className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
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
                          ? 'bg-white dark:bg-[#1C2824] text-[#0B5D44] dark:text-[#34D399]'
                          : 'text-[#4B5D57] dark:text-[#9CB0A9]'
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
                          ? 'bg-white dark:bg-[#1C2824] text-[#0B5D44] dark:text-[#34D399]'
                          : 'text-[#4B5D57] dark:text-[#9CB0A9]'
                      }`}
                    >
                      {status === 'all' ? 'كل الحالات' : status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredAdminEvidences.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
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
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                            {isInit ? (
                              <span className="font-semibold text-[#B58732] dark:text-[#E5C17A]">
                                مبادرة · {init?.title || ev.programName}
                              </span>
                            ) : (
                              <span className="font-mono font-semibold text-[#0B5D44] dark:text-[#34D399]">
                                مؤشر {ind?.code}
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{ev.executionDate}</span>
                            <span aria-hidden="true">·</span>
                            {reviewStatus === 'معتمد' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#0B5D44] dark:text-[#34D399]">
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
                                قيد المراجعة
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                            {ev.title}
                          </p>
                          <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                            المعلم: {ev.teacherName} · {ev.executingEntity}
                          </p>
                          {ev.reviewNote && (
                            <p className="text-xs text-amber-800 dark:text-amber-300 pt-1">
                              ملاحظتك المسجلة: {ev.reviewNote}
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
                          className="p-2 text-[#4B5D57] hover:text-red-600 hover:bg-red-500/10 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Principal Review Actions Row */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewAdminEvidence(ev)}
                          className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-lg cursor-pointer"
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
                              ? 'bg-[#0B5D44] text-white'
                              : 'bg-[#0B5D44]/10 text-[#0B5D44] dark:text-[#34D399] hover:bg-[#0B5D44] hover:text-white'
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
                            className="glass-input w-full px-3 py-2 text-xs rounded-lg text-[#101A17] dark:text-[#EDF4F1]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewNoteTargetId(null)}
                              className="px-3 py-1.5 text-xs text-[#4B5D57] dark:text-[#9CB0A9] cursor-pointer"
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

      {/* TAB 5: INITIATIVES & TEACHER PROPOSALS */}
      {tab === 'initiatives' && (
        <div className="space-y-8">
          {/* Teacher Submitted Initiative Proposals Queue */}
          {(state.initiativeProposals || []).length > 0 && (
            <section className="glass-panel rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-white/40 dark:bg-white/[0.02] border-b border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#B58732] dark:text-[#E5C17A]" />
                  <h2 className="text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
                    مقترحات المبادرات المرسلة من المعلمين ({state.initiativeProposals.length})
                  </h2>
                </div>
                <span className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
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
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                          <span className="font-semibold text-[#0B5D44] dark:text-[#34D399]">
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
                                ? 'text-[#0B5D44] dark:text-[#34D399]'
                                : prop.status === 'مرفوض'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-[#B58732] dark:text-[#E5C17A]'
                            }`}
                          >
                            {prop.status}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1]">
                          {prop.title}
                        </p>
                        <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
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
                          className="p-2 text-[#4B5D57] hover:text-red-600 rounded-lg cursor-pointer"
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
              <h2 className="text-base font-bold text-[#101A17] dark:text-[#EDF4F1] pb-3 border-b border-black/8 dark:border-white/10">
                إضافة مبادرة مدرسية جديدة
              </h2>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                  <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                  <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <label className="block text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9]">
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
                <h2 className="text-base font-bold text-[#101A17] dark:text-[#EDF4F1]">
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
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">
                        <span>{init.domainName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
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
                        className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1] hover:text-[#0B5D44] dark:hover:text-[#34D399] text-right cursor-pointer"
                      >
                        {init.title}
                      </button>
                      <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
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
                      className="p-2 text-[#4B5D57] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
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
            <h2 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3] pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
              تحديث بيانات المدرسة وكلمة المدير
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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
              <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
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

          <div className="lg:col-span-5 glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3] pb-3 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
              النسخ الاحتياطي وتصدير البيانات
            </h2>

            <button
              type="button"
              onClick={exportEvidenceCsv}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium glass-input rounded-xl hover:border-[#0A4A36] cursor-pointer"
            >
              <span>تصدير مصفوفة الشواهد والمؤشرات (CSV)</span>
              <Download className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
            </button>

            <button
              type="button"
              onClick={() => {
                exportJsonBackup();
                showNotice('تم تنزيل ملف النسخة الاحتياطية (JSON) بنجاح.');
              }}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium glass-input rounded-xl hover:border-[#0A4A36] cursor-pointer"
            >
              <span>تنزيل نسخة احتياطية كاملة (JSON)</span>
              <Download className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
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
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium glass-input rounded-xl hover:border-[#0A4A36] cursor-pointer"
            >
              <span>استعادة نسخة احتياطية من ملف JSON</span>
              <Upload className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
            </button>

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
                    showNotice('تمت استعادة الإعدادات الافتراضية لثانوية الفضيلة الأولى.');
                  },
                })
              }
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-medium bg-white dark:bg-[#121A18] border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <span>تصفير واستعادة البيانات الافتراضية</span>
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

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
    </div>
  );
};
