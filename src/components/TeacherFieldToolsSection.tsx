import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { CLASSROOM_ITEMS, ENV_ITEMS } from './ReadinessCenterView';
import { buildDomainSubfolderName, uploadFileViaSchoolBridge } from '../services/schoolCloudSync';

interface TeacherFieldToolsSectionProps {
  onNotice: (text: string, type?: 'ok' | 'err') => void;
}

export const TeacherFieldToolsSection: React.FC<TeacherFieldToolsSectionProps> = ({
  onNotice,
}) => {
  const { state, schoolId, loggedInTeacher, indicatorsWithMeta, addEvidence } = usePortal();

  const canDoClassroom = Boolean(
    loggedInTeacher &&
      (state.readiness?.classroomObservationAssigneeIds || []).includes(loggedInTeacher.id)
  );
  const canDoEnvironment = Boolean(
    loggedInTeacher &&
      (state.readiness?.environmentInspectionAssigneeIds || []).includes(loggedInTeacher.id)
  );

  // Classroom Observation State
  const [obsTeacherId, setObsTeacherId] = useState(state.teachers[0]?.id || '');
  const [obsSubject, setObsSubject] = useState('');
  const [obsRatings, setObsRatings] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    CLASSROOM_ITEMS.forEach((_, i) => {
      init[i] = 4;
    });
    return init;
  });
  const [obsNotes, setObsNotes] = useState('');

  // Environment Inspection State
  const [envChecks, setEnvChecks] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    ENV_ITEMS.forEach((_, i) => {
      init[i] = true;
    });
    return init;
  });
  const [envNotes, setEnvNotes] = useState('');
  const [envPhotoFile, setEnvPhotoFile] = useState<File | null>(null);
  const [envSaving, setEnvSaving] = useState(false);
  const envPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (state.teachers.length > 0 && !state.teachers.some((t) => t.id === obsTeacherId)) {
      setObsTeacherId(state.teachers[0].id);
    }
  }, [state.teachers, obsTeacherId]);

  if (!loggedInTeacher || (!canDoClassroom && !canDoEnvironment)) {
    return null;
  }

  const handleSaveClassroomObservation = (e: React.FormEvent) => {
    e.preventDefault();
    const ind =
      indicatorsWithMeta.find((i) => i.code === '2-1-1-3') ||
      indicatorsWithMeta.find((i) => i.domainId === 'dom-2') ||
      indicatorsWithMeta[0];
    if (!ind) return;

    const avg = (
      Object.values(obsRatings).reduce((sum, v) => sum + v, 0) / CLASSROOM_ITEMS.length
    ).toFixed(1);
    const highlights = CLASSROOM_ITEMS.map((label, idx) => {
      const score = obsRatings[idx] || 4;
      const lvl = score === 4 ? 'متميز' : score === 3 ? 'متقدم' : score === 2 ? 'منطلق' : 'متهيئ';
      return `${label} — التقدير: ${lvl} (${score}/4)`;
    });

    const visitedTeacher = state.teachers.find((t) => t.id === obsTeacherId);
    const visitedName = visitedTeacher?.name || loggedInTeacher.name;

    addEvidence({
      targetKind: 'indicator',
      indicatorId: ind.id,
      title: `بطاقة ملاحظة صفية رقمية — مادة ${obsSubject.trim() || 'عامة'} (المعلم المُزار: ${visitedName})`,
      summary:
        obsNotes.trim() ||
        `توثيق ملاحظة صفية ميدانية نفذها أ. ${loggedInTeacher.name} وفق البنود الـ 9 المعتمدة بمتوسط تقدير (${avg} من 4).`,
      type: 'تقرير تحليلي',
      programName: 'الملاحظة الصفية الميدانية',
      teacherId: loggedInTeacher.id,
      teacherName: loggedInTeacher.name,
      teacherCivilId: loggedInTeacher.civilId,
      executingEntity: `${loggedInTeacher.specialty} — ${state.profile.schoolName}`,
      executionDate: new Date().toISOString().slice(0, 10),
      publishStatus: 'منشور',
      reviewStatus: 'قيد المراجعة',
      fileName: `بطاقة-ملاحظة-صفية-${obsSubject.trim() || 'حصة'}.pdf`,
      fileType: 'PDF',
      fileSize: 'تقرير رقمي',
      highlights,
      metricsSnapshot: [
        { label: 'متوسط التقدير', value: `${avg} / 4` },
        { label: 'البنود المقيّمة', value: '9 بنود' },
        { label: 'المعلم المُزار', value: visitedName },
      ],
    });

    setObsNotes('');
    setObsSubject('');
    onNotice(
      `تم رفع بطاقة الملاحظة الصفية لـ «${visitedName}» كشاهد في مجال التعليم والتعلم وإرسالها للمدير للاعتماد!`
    );
  };

  const handleSaveEnvironmentCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const ind =
      indicatorsWithMeta.find((i) => i.code === '4-1-1-1') ||
      indicatorsWithMeta.find((i) => i.domainId === 'dom-4') ||
      indicatorsWithMeta[0];
    if (!ind) return;

    setEnvSaving(true);
    let externalUrl: string | undefined;
    let driveFileId: string | undefined;
    let fileName = `فحص-البيئة-المدرسية-${new Date().toISOString().slice(0, 10)}.pdf`;
    let fileType: 'PDF' | 'IMG' = 'PDF';
    let fileSize = 'تقرير ميداني';

    try {
      if (envPhotoFile) {
        fileName = envPhotoFile.name;
        fileType = 'IMG';
        fileSize = `${Math.max(1, Math.round(envPhotoFile.size / 1024))} KB`;

        if (state.cloudConfig.driveBridgeReady) {
          const subfolderName = buildDomainSubfolderName({
            domainCode: '04',
            domainName: 'البيئة المدرسية',
          });
          const uploaded = await uploadFileViaSchoolBridge({
            schoolId,
            teacherCivilId: loggedInTeacher.civilId,
            file: envPhotoFile,
            subfolderName,
          });
          externalUrl = uploaded.webViewLink;
          driveFileId = uploaded.id;
          fileSize = uploaded.size;
        }
      }

      const passedCount = Object.values(envChecks).filter(Boolean).length;
      const pct = Math.round((passedCount / ENV_ITEMS.length) * 100);
      const highlights = ENV_ITEMS.map(
        (label, idx) => `${label}: ${envChecks[idx] ? 'مستوفي ✓' : 'يحتاج معالجة ⚠️'}`
      );

      addEvidence({
        targetKind: 'indicator',
        indicatorId: ind.id,
        title: `جولة فحص البيئة المدرسية والسلامة (${pct}% جاهزية)`,
        summary:
          envNotes.trim() ||
          `تقرير فحص ميداني سريع لعناصر البيئة المدرسية نفذه أ. ${loggedInTeacher.name} (مستوفى ${passedCount} من ${ENV_ITEMS.length}).`,
        type: envPhotoFile ? 'معرض صور' : 'تقرير تحليلي',
        programName: 'جولات البيئة المدرسية والأمن والسلامة',
        teacherId: loggedInTeacher.id,
        teacherName: loggedInTeacher.name,
        teacherCivilId: loggedInTeacher.civilId,
        executingEntity: `${loggedInTeacher.specialty} — ${state.profile.schoolName}`,
        executionDate: new Date().toISOString().slice(0, 10),
        publishStatus: 'منشور',
        reviewStatus: 'قيد المراجعة',
        fileName,
        fileType,
        fileSize,
        externalUrl,
        driveFileId,
        highlights,
        metricsSnapshot: [
          { label: 'جاهزية البيئة', value: `${pct}%` },
          { label: 'العناصر المستوفاة', value: `${passedCount} / ${ENV_ITEMS.length}` },
        ],
      });

      setEnvNotes('');
      setEnvPhotoFile(null);
      if (envPhotoInputRef.current) envPhotoInputRef.current.value = '';
      onNotice(
        `تم رفع تقرير فحص البيئة المدرسية (${pct}%) كشاهد وإرساله للمدير للاعتماد بنجاح!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'تعذر حفظ تقرير البيئة المدرسية.', 'err');
    } finally {
      setEnvSaving(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 space-y-4">
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold">
          <ClipboardCheck className="w-3.5 h-3.5" />
          مهام ميدانية مسندة إليك من إدارة المدرسة
        </span>
        <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          أدوات الملاحظة الصفية وفحص البيئة المدرسية
        </h2>
      </div>

      <div
        className={`grid grid-cols-1 ${
          canDoClassroom && canDoEnvironment ? 'lg:grid-cols-12' : ''
        } gap-6 items-start`}
      >
        {canDoClassroom && (
          <form
            onSubmit={handleSaveClassroomObservation}
            className={`${
              canDoClassroom && canDoEnvironment ? 'lg:col-span-6' : ''
            } glass-panel rounded-3xl p-6 space-y-4`}
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-black/8 dark:border-white/10">
              <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  بطاقة الملاحظة الصفية الرقمية (البنود الـ 9 الرسمية)
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  تُرفع مباشرة كشاهد في مجال التعليم والتعلم وتُرسل للمدير للاعتماد
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={obsTeacherId}
                onChange={(e) => setObsTeacherId(e.target.value)}
                aria-label="اختيار المعلم المُزار"
                className="px-3.5 py-2 text-xs glass-input rounded-xl"
              >
                {state.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.specialty ? `(${t.specialty})` : ''}
                  </option>
                ))}
              </select>
              <input
                required
                type="text"
                value={obsSubject}
                onChange={(e) => setObsSubject(e.target.value)}
                placeholder="اكتب اسم المادة الدراسية..."
                className="px-3.5 py-2 text-xs glass-input rounded-xl"
              />
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto pl-1">
              {CLASSROOM_ITEMS.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl glass-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <p className="text-[11px] font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    {idx + 1}. {item}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setObsRatings((prev) => ({ ...prev, [idx]: score }))}
                        className={`w-7 h-7 rounded-lg text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                          obsRatings[idx] === score
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-black/5 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <textarea
              rows={2}
              value={obsNotes}
              onChange={(e) => setObsNotes(e.target.value)}
              placeholder="ملاحظات وتوصيات الزيارة الصفية (اختياري)..."
              className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
            />

            <button
              type="submit"
              className="btn-glass-primary w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              رفع بطاقة الملاحظة كشاهد في مجال التعليم والتعلم
            </button>
          </form>
        )}

        {canDoEnvironment && (
          <form
            onSubmit={handleSaveEnvironmentCheck}
            className={`${
              canDoClassroom && canDoEnvironment ? 'lg:col-span-6' : ''
            } glass-panel rounded-3xl p-6 space-y-4`}
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-black/8 dark:border-white/10">
              <span className="w-9 h-9 rounded-xl bg-[#0D9488]/12 dark:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  فحص البيئة المدرسية السريع (العناصر الـ 9 الرسمية)
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  جولة ميدانية بالجوال تُرفع كشاهد في مجال البيئة المدرسية وتُرسل للمدير للاعتماد
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto pl-1">
              {ENV_ITEMS.map((item, idx) => {
                const ok = Boolean(envChecks[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setEnvChecks((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl text-right transition-colors cursor-pointer ${
                      ok
                        ? 'bg-[#0D9488]/10 text-[#0F172A] dark:text-[#F1F5F9]'
                        : 'bg-amber-500/10 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <span className="text-[11px] font-medium">
                      {idx + 1}. {item}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        ok ? 'bg-[#0D9488]/20 text-[#0D9488] dark:text-[#2DD4BF]' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ok ? 'مستوفي ✓' : 'يحتاج معالجة'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={envPhotoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => setEnvPhotoFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => envPhotoInputRef.current?.click()}
                className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#0D9488]" />
                {envPhotoFile ? `تم اختيار: ${envPhotoFile.name}` : 'التقاط / إرفاق صورة من الميدان'}
              </button>
            </div>

            <textarea
              rows={2}
              value={envNotes}
              onChange={(e) => setEnvNotes(e.target.value)}
              placeholder="ملاحظات الجولة الميدانية أو أعمال الصيانة المطلوبة..."
              className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
            />

            <button
              type="submit"
              disabled={envSaving}
              className="btn-glass-gold w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              {envSaving ? 'جاري رفع التقرير...' : 'رفع تقرير البيئة المدرسية كشاهد'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
