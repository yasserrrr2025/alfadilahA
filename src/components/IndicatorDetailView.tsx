import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  Lock,
  Printer,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { EvidenceItem, EvidenceType, ImprovementNote, PortalRoute } from '../types/portal';
import { uploadFileToGoogleDrive } from '../services/googleWorkspace';
import { EvidencePreviewModal } from './EvidencePreviewModal';

interface IndicatorDetailViewProps {
  indicatorId: string;
  onNavigate: (route: PortalRoute) => void;
  onRequestAdminLogin: () => void;
}

const EVIDENCE_TYPES: EvidenceType[] = [
  'وثيقة رسمية',
  'تقرير تحليلي',
  'محضر اجتماع',
  'معرض صور',
  'مبادرة نوعية',
  'شهادة اعتماد',
];

export const IndicatorDetailView: React.FC<IndicatorDetailViewProps> = ({
  indicatorId,
  onNavigate,
  onRequestAdminLogin,
}) => {
  const {
    state,
    indicatorsWithMeta,
    isAdmin,
    googleConnected,
    addEvidence,
    deleteEvidence,
    updateImprovementNote,
  } = usePortal();

  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [showAddEvidence, setShowAddEvidence] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  const currentIndex = useMemo(
    () => indicatorsWithMeta.findIndex((i) => i.id === indicatorId),
    [indicatorsWithMeta, indicatorId]
  );

  const indicator = currentIndex >= 0 ? indicatorsWithMeta[currentIndex] : indicatorsWithMeta[0];
  const prevIndicator = currentIndex > 0 ? indicatorsWithMeta[currentIndex - 1] : null;
  const nextIndicator =
    currentIndex >= 0 && currentIndex < indicatorsWithMeta.length - 1
      ? indicatorsWithMeta[currentIndex + 1]
      : null;

  const [evTitle, setEvTitle] = useState('');
  const [evSummary, setEvSummary] = useState('');
  const [evType, setEvType] = useState<EvidenceType>('وثيقة رسمية');
  const [evProgram, setEvProgram] = useState('');
  const [evTeacherId, setEvTeacherId] = useState('');
  const [evTeacherManual, setEvTeacherManual] = useState('');
  const [evEntity, setEvEntity] = useState('');
  const [evDate, setEvDate] = useState(new Date().toLocaleDateString('ar-SA'));
  const [evFileName, setEvFileName] = useState('');
  const [evFileSize, setEvFileSize] = useState('1.8 MB');
  const [evUrl, setEvUrl] = useState('');
  const [evDriveFileId, setEvDriveFileId] = useState('');

  const [noteDraft, setNoteDraft] = useState<ImprovementNote>(
    indicator?.improvementNote ?? {
      gapDescription: '',
      requiredEvidences: '',
      committeeNotes: '',
      improvementPlan: '',
      nextFollowUpDate: '',
      responsibleLead: '',
    }
  );

  React.useEffect(() => {
    if (indicator) {
      setNoteDraft(indicator.improvementNote);
      setEditingNote(false);
      setShowAddEvidence(false);
      setConfirmDeleteId(null);
    }
  }, [indicator?.id]);

  if (!indicator) {
    return (
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-16 text-center space-y-4">
        <p className="font-editorial text-2xl font-bold">تعذر العثور على المؤشر المطلوب</p>
        <button
          type="button"
          onClick={() => onNavigate({ view: 'domains' })}
          className="px-4 py-2 text-sm bg-[#0A4A36] text-white rounded-md cursor-pointer"
        >
          العودة إلى مجالات التقويم
        </button>
      </div>
    );
  }

  const visibleEvidences = isAdmin
    ? indicator.evidences
    : indicator.evidences.filter((e) => e.publishStatus === 'منشور');

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvFileName(file.name);
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setEvFileSize(sizeLabel);

    if (googleConnected) {
      setUploadingDrive(true);
      setUploadMsg('جاري رفع الملف إلى مجلد Google Drive الخاص بالمدرسة...');
      try {
        const uploaded = await uploadFileToGoogleDrive(
          file,
          state.cloudConfig.driveFolderId || undefined
        );
        setEvUrl(uploaded.webViewLink);
        setEvDriveFileId(uploaded.id);
        setUploadMsg('تم رفع الملف وحفظه بنجاح في Google Drive.');
      } catch (err) {
        setUploadMsg(
          err instanceof Error
            ? err.message
            : 'تعذر الرفع إلى Google Drive، تم إرفاق اسم الملف محلياً.'
        );
      } finally {
        setUploadingDrive(false);
      }
    } else {
      setUploadMsg('تم إرفاق الملف. اربط حساب Google من صفحة المدير لرفعه تلقائياً إلى Google Drive.');
    }
  };

  const handleAddEvidenceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const selectedTeacher = state.teachers.find((t) => t.id === evTeacherId);
    addEvidence({
      indicatorId: indicator.id,
      title: evTitle.trim(),
      summary: evSummary.trim() || 'شاهد ميداني موثق ومعتمد ضمن ملف إنجاز المؤشر.',
      type: evType,
      programName: evProgram.trim() || 'برنامج التميز المدرسي',
      teacherId: selectedTeacher?.id,
      teacherName: selectedTeacher?.name || evTeacherManual.trim() || state.profile.principalName,
      teacherCivilId: selectedTeacher?.civilId,
      executingEntity: evEntity.trim() || 'فريق التميز والجودة المدرسية',
      executionDate: evDate.trim() || new Date().toLocaleDateString('ar-SA'),
      publishStatus: 'منشور',
      fileName: evFileName.trim() || `شاهد_${indicator.code}.pdf`,
      fileType: 'PDF',
      fileSize: evFileSize,
      externalUrl: evUrl.trim() || undefined,
      driveFileId: evDriveFileId || undefined,
      highlights: ['شاهد موثق ومعتمد عبر بوابة بصمة إنجاز — ثانوية الفضيلة الأولى'],
    });
    setEvTitle('');
    setEvSummary('');
    setEvProgram('');
    setEvTeacherId('');
    setEvTeacherManual('');
    setEvEntity('');
    setEvFileName('');
    setEvUrl('');
    setEvDriveFileId('');
    setUploadMsg('');
    setShowAddEvidence(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    updateImprovementNote(indicator.id, noteDraft);
    setEditingNote(false);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-10 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-2 text-xs text-[#525856] dark:text-[#9CA8A3]">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="hover:text-[#0A4A36] dark:hover:text-[#34D399] cursor-pointer"
          >
            الرئيسية
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'domains', domainId: indicator.domainId })}
            className="hover:text-[#0A4A36] dark:hover:text-[#34D399] cursor-pointer"
          >
            {indicator.domainName}
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#141716] dark:text-[#F1F5F3] font-mono tabular-nums">
            مؤشر {indicator.code}
          </span>
        </nav>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:bg-[#F0EFEA] dark:hover:bg-[#17211E] transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          طباعة ملف المؤشر
        </button>
      </div>

      {/* Official Indicator Card */}
      <section className="glass-panel rounded-3xl p-6 md:p-9 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#525856] dark:text-[#9CA8A3]">
              <span className="font-mono font-semibold text-[#A67C2E] tabular-nums">
                مؤشر رقم {indicator.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{indicator.domainName}</span>
              <span aria-hidden="true">·</span>
              <span>معيار {indicator.standardName}</span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-bold text-[#141716] dark:text-[#F1F5F3] leading-snug">
              {indicator.officialText}
            </h1>
            <p className="text-sm text-[#525856] dark:text-[#9CA8A3] leading-relaxed">
              {indicator.criteriaDescription}
            </p>
          </div>

          <div className="glass-subtle rounded-2xl p-5 min-w-[220px] space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-[#525856] dark:text-[#9CA8A3]">حالة الاستيفاء</span>
              {indicator.isComplete ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E6B4B] dark:text-[#34D399]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  مكتمل
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  <Clock className="w-3.5 h-3.5" />
                  بانتظار الشواهد
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-[#525856] dark:text-[#9CA8A3]">الشواهد المنشورة</span>
              <span className="font-mono text-lg font-bold text-[#0A4A36] dark:text-[#34D399] tabular-nums">
                {indicator.publishedCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E3E1D8] dark:border-[#1E2B27] text-xs text-[#525856] dark:text-[#9CA8A3]">
              <span>آخر تحديث</span>
              <span className="font-mono tabular-nums">{indicator.lastUpdated}</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
          تُحدّث حالة استيفاء المؤشر تلقائياً بمجرد رفع أول شاهد موثق من قبل المدير أو أحد المعلمين عبر بوابة المعلم.
        </p>
      </section>

      {/* Evidences Section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#A67C2E]">الأدلة والوثائق التوثيقية</p>
            <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              شواهد تحقق المؤشر ({visibleEvidences.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'teacher' })}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] text-[#141716] dark:text-[#F1F5F3] rounded-md hover:border-[#0A4A36] dark:hover:border-[#34D399] transition-colors whitespace-nowrap cursor-pointer"
            >
              رفع كمعلم (بالسجل المدني)
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isAdmin) onRequestAdminLogin();
                else setShowAddEvidence((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              {showAddEvidence ? 'إغلاق نموذج الإضافة' : 'إضافة شاهد (كمدير)'}
            </button>
          </div>
        </div>

        {/* Add Evidence Form (Admin) */}
        {isAdmin && showAddEvidence && (
          <form
            onSubmit={handleAddEvidenceSubmit}
            className="bg-white dark:bg-[#121A18] border border-[#0A4A36]/40 dark:border-[#34D399]/40 rounded-lg p-6 space-y-5 no-print"
          >
            <h3 className="text-base font-semibold text-[#141716] dark:text-[#F1F5F3]">
              توثيق شاهد جديد للمؤشر ({indicator.code})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  عنوان الشاهد *
                </label>
                <input
                  required
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="مثال: تقرير تطبيق استراتيجيات التعلم النشط للفصل الأول"
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  نوع الشاهد
                </label>
                <select
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as EvidenceType)}
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                >
                  {EVIDENCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  المعلم المنفذ
                </label>
                {state.teachers.length > 0 ? (
                  <select
                    value={evTeacherId}
                    onChange={(e) => setEvTeacherId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                  >
                    <option value="">— اختر من قائمة المعلمين —</option>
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
                    className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                  />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  البرنامج / المبادرة
                </label>
                <input
                  type="text"
                  value={evProgram}
                  onChange={(e) => setEvProgram(e.target.value)}
                  placeholder="مثال: مبادرة الفصول الرقمية"
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  الجهة المنفذة
                </label>
                <input
                  type="text"
                  value={evEntity}
                  onChange={(e) => setEvEntity(e.target.value)}
                  placeholder="مثال: لجنة التميز والجودة"
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  تاريخ التنفيذ
                </label>
                <input
                  type="text"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono glass-subtle rounded-2xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  إرفاق ملف (يرفع إلى Google Drive عند الربط)
                </label>
                <label className="flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#F8F8F5] dark:bg-[#0F1614] border border-dashed border-[#0A4A36]/50 dark:border-[#34D399]/50 rounded-md cursor-pointer hover:bg-[#F0EFEA] dark:hover:bg-[#17211E]">
                  <UploadCloud className="w-4 h-4 text-[#0A4A36] dark:text-[#34D399]" />
                  <span>{uploadingDrive ? 'جاري الرفع إلى Drive...' : evFileName || 'اختر ملف الشاهد (PDF / صورة / مستند)'}</span>
                  <input type="file" onChange={handleFileAttach} className="hidden" />
                </label>
              </div>
              {uploadMsg && (
                <p className="md:col-span-2 text-xs text-[#0A4A36] dark:text-[#34D399]">
                  {uploadMsg}
                </p>
              )}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  رابط Google Drive أو رابط معاينة (اختياري)
                </label>
                <input
                  type="url"
                  value={evUrl}
                  onChange={(e) => setEvUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  الوصف التوثيقي للشاهد
                </label>
                <textarea
                  rows={3}
                  value={evSummary}
                  onChange={(e) => setEvSummary(e.target.value)}
                  placeholder="ملخص واضح لمحتوى الشاهد وأثره الميداني..."
                  className="w-full px-3.5 py-2 text-sm glass-subtle rounded-2xl"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={uploadingDrive}
                className="px-5 py-2 text-xs font-medium btn-glass-primary rounded-xl disabled:opacity-60 cursor-pointer"
              >
                حفظ ونشر الشاهد
              </button>
              <button
                type="button"
                onClick={() => setShowAddEvidence(false)}
                className="px-4 py-2 text-xs font-medium text-[#525856] dark:text-[#9CA8A3] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        {/* Evidences List or Clean Empty State */}
        {visibleEvidences.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
            <p className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3]">
              لم تُرفع شواهد لهذا المؤشر بعد
            </p>
            <p className="text-sm text-[#525856] dark:text-[#9CA8A3] max-w-md mx-auto">
              يمكن للمعلمين المسجلين الدخول عبر بوابة المعلم بالسجل المدني لرفع شواهد هذا المؤشر،
              أو رفعها مباشرة من قبل مدير المدرسة.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
              <button
                type="button"
                onClick={() => onNavigate({ view: 'teacher' })}
                className="px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl cursor-pointer"
              >
                دخول المعلم ورفع أول شاهد
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isAdmin) onRequestAdminLogin();
                  else setShowAddEvidence(true);
                }}
                className="px-4 py-2 text-xs font-medium bg-[#F8F8F5] dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md cursor-pointer"
              >
                إضافة عبر حساب المدير
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleEvidences.map((ev) => (
              <article
                key={ev.id}
                className="glass-panel rounded-3xl p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6"
              >
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#525856] dark:text-[#9CA8A3]">
                    <span className="font-semibold text-[#0A4A36] dark:text-[#34D399]">
                      {ev.type}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.programName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{ev.executionDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">
                      {ev.fileType} · {ev.fileSize}
                    </span>
                  </div>
                  <h3 className="font-editorial text-2xl font-bold text-[#141716] dark:text-[#F1F5F3] leading-snug">
                    {ev.title}
                  </h3>
                  <p className="text-sm text-[#525856] dark:text-[#9CA8A3] leading-relaxed max-w-3xl">
                    {ev.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#525856] dark:text-[#9CA8A3] pt-1">
                    <span>
                      المعلم:{' '}
                      {ev.teacherId ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ view: 'teacher-portfolio', teacherId: ev.teacherId! })
                          }
                          className="font-semibold text-[#0A4A36] dark:text-[#34D399] hover:underline cursor-pointer"
                        >
                          {ev.teacherName}
                        </button>
                      ) : (
                        <strong className="font-medium text-[#141716] dark:text-[#F1F5F3]">
                          {ev.teacherName}
                        </strong>
                      )}
                    </span>
                    <span>
                      الجهة المنفذة:{' '}
                      <strong className="font-medium text-[#141716] dark:text-[#F1F5F3]">
                        {ev.executingEntity}
                      </strong>
                    </span>
                    <span className="font-mono">{ev.fileName}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                  <button
                    type="button"
                    onClick={() => setPreviewEvidence(ev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    معاينة الشاهد
                  </button>
                  {isAdmin &&
                    (confirmDeleteId === ev.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deleteEvidence(ev.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3 py-2 text-xs font-medium bg-red-700 text-white rounded-md hover:bg-red-800 cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 text-xs text-[#525856] dark:text-[#9CA8A3] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ev.id)}
                        aria-label="حذف الشاهد"
                        className="p-2 text-[#525856] dark:text-[#9CA8A3] hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Private Principal Improvement Workspace */}
      {isAdmin ? (
        <section className="glass-panel rounded-3xl p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E3E1D8] dark:border-[#1E2B27]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#A67C2E]">
                <Lock className="w-3.5 h-3.5" />
                المساحة الإدارية الخاصة بمدير المدرسة وفريق التميز
              </div>
              <p className="text-xs text-[#525856] dark:text-[#9CA8A3]">
                هذه البيانات داخلية وتظهر فقط بعد تسجيل دخول المدير.
              </p>
            </div>
            {!editingNote && (
              <button
                type="button"
                onClick={() => setEditingNote(true)}
                className="px-3.5 py-1.5 text-xs font-medium bg-white dark:bg-[#17211E] border border-[#E3E1D8] dark:border-[#24332E] text-[#141716] dark:text-[#F1F5F3] rounded-md cursor-pointer no-print"
              >
                تعديل الملاحظات وخطة التحسين
              </button>
            )}
          </div>

          {editingNote ? (
            <form onSubmit={handleSaveNote} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  ما ينقص المؤشر
                </label>
                <textarea
                  rows={2}
                  value={noteDraft.gapDescription}
                  onChange={(e) => setNoteDraft({ ...noteDraft, gapDescription: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  الشواهد المطلوب استكمالها
                </label>
                <textarea
                  rows={2}
                  value={noteDraft.requiredEvidences}
                  onChange={(e) => setNoteDraft({ ...noteDraft, requiredEvidences: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  ملاحظات فريق التميز
                </label>
                <textarea
                  rows={2}
                  value={noteDraft.committeeNotes}
                  onChange={(e) => setNoteDraft({ ...noteDraft, committeeNotes: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  خطة التحسين والتطوير
                </label>
                <textarea
                  rows={2}
                  value={noteDraft.improvementPlan}
                  onChange={(e) => setNoteDraft({ ...noteDraft, improvementPlan: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  المسؤول عن المتابعة
                </label>
                <input
                  type="text"
                  value={noteDraft.responsibleLead}
                  onChange={(e) => setNoteDraft({ ...noteDraft, responsibleLead: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  تاريخ المتابعة القادم
                </label>
                <input
                  type="text"
                  value={noteDraft.nextFollowUpDate}
                  onChange={(e) => setNoteDraft({ ...noteDraft, nextFollowUpDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#121A18] border border-[#E3E1D8] dark:border-[#1E2B27] rounded-md"
                />
              </div>
              <div className="md:col-span-2 flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-glass-primary rounded-xl cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  حفظ التعديلات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteDraft(indicator.improvementNote);
                    setEditingNote(false);
                  }}
                  className="px-4 py-2 text-xs text-[#525856] dark:text-[#9CA8A3] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          ) : (
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <dt className="text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  ما ينقص المؤشر
                </dt>
                <dd className="text-[#141716] dark:text-[#F1F5F3] mt-1 leading-relaxed">
                  {indicator.improvementNote.gapDescription}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  الشواهد المطلوب استكمالها
                </dt>
                <dd className="text-[#141716] dark:text-[#F1F5F3] mt-1 leading-relaxed">
                  {indicator.improvementNote.requiredEvidences}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  ملاحظات فريق التميز
                </dt>
                <dd className="text-[#141716] dark:text-[#F1F5F3] mt-1 leading-relaxed">
                  {indicator.improvementNote.committeeNotes}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#525856] dark:text-[#9CA8A3]">
                  خطة التحسين وموعد المتابعة
                </dt>
                <dd className="text-[#141716] dark:text-[#F1F5F3] mt-1 leading-relaxed">
                  {indicator.improvementNote.improvementPlan}
                  <span className="block text-xs text-[#525856] dark:text-[#9CA8A3] mt-1 tabular-nums">
                    المسؤول: {indicator.improvementNote.responsibleLead} · المتابعة القادمة:{' '}
                    {indicator.improvementNote.nextFollowUpDate}
                  </span>
                </dd>
              </div>
            </dl>
          )}
        </section>
      ) : (
        <div className="border-t border-[#E3E1D8] dark:border-[#1E2B27] pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#525856] dark:text-[#9CA8A3] no-print">
          <span className="inline-flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#A67C2E]" />
            خطط التحسين الداخلية وملاحظات فريق التميز متاحة لمدير المدرسة بعد تسجيل الدخول.
          </span>
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="text-[#0A4A36] dark:text-[#34D399] font-medium hover:underline cursor-pointer"
          >
            دخول المدير لعرض خطة التحسين
          </button>
        </div>
      )}

      {/* Prev / Next Navigation */}
      <nav
        aria-label="التنقل بين المؤشرات"
        className="pt-8 border-t border-[#E3E1D8] dark:border-[#1E2B27] flex items-center justify-between gap-4 no-print"
      >
        {prevIndicator ? (
          <button
            type="button"
            onClick={() => onNavigate({ view: 'indicator', indicatorId: prevIndicator.id })}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#141716] dark:text-[#F1F5F3] hover:text-[#0A4A36] dark:hover:text-[#34D399] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span className="text-right">
              <span className="block text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                المؤشر السابق
              </span>
              <span className="font-mono tabular-nums">{prevIndicator.code}</span>
            </span>
          </button>
        ) : (
          <span />
        )}

        {nextIndicator ? (
          <button
            type="button"
            onClick={() => onNavigate({ view: 'indicator', indicatorId: nextIndicator.id })}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#141716] dark:text-[#F1F5F3] hover:text-[#0A4A36] dark:hover:text-[#34D399] cursor-pointer"
          >
            <span className="text-left">
              <span className="block text-[11px] text-[#525856] dark:text-[#9CA8A3]">
                المؤشر التالي
              </span>
              <span className="font-mono tabular-nums">{nextIndicator.code}</span>
            </span>
            <ArrowLeft className="w-4 h-4 shrink-0" />
          </button>
        ) : (
          <span />
        )}
      </nav>

      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={indicator}
        onClose={() => setPreviewEvidence(null)}
      />
    </div>
  );
};
