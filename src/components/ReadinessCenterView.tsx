import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Calculator,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileSignature,
  FileText,
  HelpCircle,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { uploadFileToGoogleDrive } from '../services/googleWorkspace';
import { MeetingMinutesView } from './MeetingMinutesView';

interface ReadinessCenterViewProps {
  onNotice: (text: string, type?: 'ok' | 'err') => void;
}

type SubModule = 'prep' | 'field' | 'letters' | 'meetings' | 'interviews';
type SchoolStatus = 'مستقلة' | 'مشترك أساس' | 'ملحقة 1' | 'ملحقة 2';
type LetterTemplate = 'self-eval-team' | 'domain-assignment' | 'welcome-team';
type InterviewRole = 'principal' | 'teachers' | 'counselor' | 'students';

const READINESS_CHECKLIST = [
  { id: 'c1', label: 'تحديث نموذج الجاهزية والبيانات الأساسية على منصة تميز الرقمية' },
  { id: 'c2', label: 'إرسال الاستبانات الإلكترونية (المعلم – المتعلم – الأسرة) قبل الزيارة بأسبوع على الأقل' },
  { id: 'c3', label: 'تجهيز مقر خاص لفريق التقويم الخارجي لتنفيذ المقابلات الفردية والجماعية' },
  { id: 'c4', label: 'مراجعة اكتمال الشواهد المعتمدة للمجالات الأربعة (49 مؤشراً حكومياً)' },
  { id: 'c5', label: 'إعداد العرض التعريفي الموجز لمدير المدرسة لأبرز منجزات ومبادرات المدرسة' },
  { id: 'c6', label: 'تفقد وسائل الأمن والسلامة ومخارج الطوارئ وتحديث تقرير فرضية الإخلاء' },
  { id: 'c7', label: 'فحص جاهزية الفصول والمعامل والمقصف ودورات المياه وتجهيزات ذوي الإعاقة' },
  { id: 'c8', label: 'تهيئة المعلمين والموجه الطلابي ومجموعات الطلاب للمقابلات التجريبية' },
];

export const CLASSROOM_ITEMS = [
  'توفير فرص تعلم متكافئة للمتعلمين بمختلف فئاتهم (ذوو صعوبات التعلم، ذوو الإعاقة، الموهوبون)',
  'الجو النفسي العام ودافعية المتعلمين واندماجهم وحماسهم للمشاركة في الأنشطة',
  'الأنشطة التي تنمي المهارات القرائية والعددية والتفكير والاستقصاء والمهارات الرقمية',
  'الدمج بين التعلم الصفي والتعلم الإلكتروني وفقاً للموقف التعليمي',
  'أساليب التحفيز والتعزيز التي يقدمها المعلم للمتعلمين وتفاعلهم معها',
  'تنوع إستراتيجيات التعليم والتعلم التي يستخدمها المعلم',
  'تنوع أنواع التقويم وأساليبه التي يستخدمها المعلم',
  'تحليل نتائج التقويم والاستفادة منها في تحسين الأداء',
  'جودة التغذية الراجعة المقدمة للمتعلمين',
];

export const ENV_ITEMS = [
  'توافر وسائل الأمن والسلامة والصيانة الدورية',
  'تنظيم الفصول وتوافر مصادر التعلم والتقنية الرقمية',
  'ساحات المدرسة والتجهيزات الرياضية',
  'المعامل والمختبرات والتجهيزات التي تحتويها',
  'توافر التجهيزات الخاصة بذوي الإعاقة (الوصول الشامل)',
  'المقصف المدرسي وصالات الطعام وأماكن الجلوس',
  'العلاقات والسلوكيات الإيجابية داخل المدرسة',
  'المرافق والخدمات مثل دورات المياه ومستلزماتها ونظافتها',
  'تنظيم دخول وخروج المتعلمين من المدرسة وإليها',
];

const OBSERVATION_TABLE: Record<
  SchoolStatus,
  { math: number; science: number; arabic: number; islamic: number; social: number; english: number; total: number }
> = {
  مستقلة: { math: 3, science: 3, arabic: 3, islamic: 3, social: 3, english: 2, total: 17 },
  'مشترك أساس': { math: 3, science: 3, arabic: 3, islamic: 3, social: 3, english: 2, total: 17 },
  'ملحقة 1': { math: 3, science: 2, arabic: 3, islamic: 2, social: 2, english: 2, total: 14 },
  'ملحقة 2': { math: 3, science: 2, arabic: 3, islamic: 2, social: 2, english: 2, total: 14 },
};

const INTERVIEW_BANK: Record<InterviewRole, { title: string; items: { q: string; tip: string }[] }> = {
  principal: {
    title: 'مقابلة مدير المدرسة',
    items: [
      {
        q: 'كيف تم بناء الخطة التشغيلية للمدرسة، وما علاقتها بنتائج التقويم الذاتي ونتائج نافس؟',
        tip: 'اعرض خطوات تحليل الواقع، إشراك اللجان، وربط الأهداف بمؤشرات قياس زمنية وتقارير متابعة فصلية.',
      },
      {
        q: 'ما أبرز إجراءاتكم لدعم التطوير المهني للمعلمين والرخصة المهنية؟',
        tip: 'اذكر مجتمعات التعلم المهنية، تحليل الاحتياجات التدريبية، ومتابعة أثر التدريب داخل الصفوف.',
      },
      {
        q: 'كيف تتابعون خطة التحسين المدرسية وتقيسون أثرها على نواتج التعلم؟',
        tip: 'قدّم أمثلة رقمية على الفجوات المرصودة، الإجراءات العلاجية، ونسب التحسن القبلي والبعدي.',
      },
      {
        q: 'ما أبرز الشراكات المجتمعية وآليات إشراك الأسرة في تعلم أبنائهم؟',
        tip: 'استشهد بمحاضر مجالس أولياء الأمور، برنامج ارتقاء، واتفاقيات الشراكة الموثقة وأثرها.',
      },
    ],
  },
  teachers: {
    title: 'مقابلة المعلمين (مجموعات التركيز)',
    items: [
      {
        q: 'كيف تراعون الفروق الفردية بين المتعلمين (الموهوبين وذوي الإعاقة والفاقد التعليمي)؟',
        tip: 'اشرح أدوات التشخيص القبلي، الأنشطة المتمايزة، والخطط الفردية الإثرائية والعلاجية.',
      },
      {
        q: 'ما أبرز إستراتيجيات التدريس النشط والتقنية الرقمية التي توظفونها في الحصص؟',
        tip: 'أعطِ أمثلة عملية لتطبيقات تفاعلية، مشاريع مرتبطة بحياة الطالب، وتفعيل منصة مدرستي.',
      },
      {
        q: 'كيف تحللون نتائج التقويم وتقدمون التغذية الراجعة للطلاب وأولياء أمورهم؟',
        tip: 'وضّح تنوع أدوات التقويم (سلالم تقدير، ملفات إنجاز، اختبارات تشخيصية) وتواصل متابعة التقدم.',
      },
    ],
  },
  counselor: {
    title: 'مقابلة الموجه الطلابي',
    items: [
      {
        q: 'ما برامجكم لتعزيز السلوك الإيجابي والانضباط المدرسي وحماية حقوق المتعلمين؟',
        tip: 'استعرض خطة تعزيز السلوك الإيجابي، برامج الحد من التنمر، وآليات الحماية والرعاية النفسية.',
      },
      {
        q: 'كيف تتابعون الحالات الفردية للطلاب الموهوبين وذوي الإعاقة والمتعثرين دراسياً؟',
        tip: 'اذكر سجلات الرعاية الفردية، التنسيق مع المعلمين والأسرة، وقياس التحسن السلوكي والدراسي.',
      },
      {
        q: 'كيف تهيئون الطلاب للمستقبل وتنمون مهاراتهم الحياتية والعمل التطوعي؟',
        tip: 'استشهد ببرامج التوجيه المهني والجامعي وتوثيق الساعات التطوعية والمبادرات المجتمعية.',
      },
    ],
  },
  students: {
    title: 'مقابلة المتعلمين (الطلاب)',
    items: [
      {
        q: 'ما الأنشطة والمشاريع التي تستمتعون بها في المدرسة وتربط التعلم بحياتكم اليومية؟',
        tip: 'يُفضّل تهيئة الطلاب للتحدث بثقة عن التجارب المعملية، المسابقات، والمبادرات التي شاركوا فيها.',
      },
      {
        q: 'كيف يشجعكم المعلمون عند الإجابة أو عند مواجهة صعوبة في مادة معينة؟',
        tip: 'يعكس وجود التغذية الراجعة البناءة والجو النفسي الآمن والتحفيز الصفي الإيجابي.',
      },
      {
        q: 'هل تشعرون بالأمان والاحترام داخل المدرسة، وما الأنشطة التطوعية التي شاركتم بها؟',
        tip: 'يرتبط مباشرة بمعيار حقوق المتعلم وحمايته ومؤشر الأعمال التطوعية والانتماء الوطني.',
      },
    ],
  },
};

export const ReadinessCenterView: React.FC<ReadinessCenterViewProps> = ({ onNotice }) => {
  const {
    state,
    updateReadiness,
    addEvidence,
    indicatorsWithMeta,
    googleConnected,
  } = usePortal();

  const [sub, setSub] = useState<SubModule>('prep');

  // Prep & Calculator
  const visitDate = state.readiness?.visitDate || '';
  const schoolStatus: SchoolStatus = state.readiness?.schoolStatus || 'مستقلة';
  const checkedItems = state.readiness?.checkedItems || {};
  const [calcStudents, setCalcStudents] = useState(String(state.profile.studentsCount || 320));
  const [calcTeachers, setCalcTeachers] = useState(String(Math.max(state.teachers.length, 28)));

  // Classroom Observation Form
  const [obsTeacherId, setObsTeacherId] = useState(state.teachers[0]?.id || '');
  const [obsTeacherManual, setObsTeacherManual] = useState('');
  const [obsSubject, setObsSubject] = useState('');
  const [obsRatings, setObsRatings] = useState<Record<number, number>>(() =>
    Object.fromEntries(CLASSROOM_ITEMS.map((_, idx) => [idx, 4]))
  );
  const [obsNotes, setObsNotes] = useState('');

  useEffect(() => {
    if (!obsTeacherId && state.teachers.length > 0) {
      setObsTeacherId(state.teachers[0].id);
    }
  }, [state.teachers, obsTeacherId]);

  // Environment Inspection Form
  const [envChecks, setEnvChecks] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(ENV_ITEMS.map((_, idx) => [idx, true]))
  );
  const [envNotes, setEnvNotes] = useState('');
  const [envPhoto, setEnvPhoto] = useState<File | null>(null);
  const [savingEnv, setSavingEnv] = useState(false);
  const envFileRef = useRef<HTMLInputElement | null>(null);

  // Official Letters Generator
  const [letterType, setLetterType] = useState<LetterTemplate>('self-eval-team');
  const [letterTargetName, setLetterTargetName] = useState('أ. منسق التميز والجودة');
  const [letterDomainName, setLetterDomainName] = useState(state.domains[0]?.name || 'الإدارة المدرسية');
  const [letterMembers, setLetterMembers] = useState(
    'وكيل الشؤون التعليمية – وكيل شؤون الطلاب – الموجه الطلابي – منسق التميز والجودة'
  );
  const [showPrintLetter, setShowPrintLetter] = useState(false);

  // Field tools multi-teacher assignment picker state
  const [fieldAssignTarget, setFieldAssignTarget] = useState<'classroom' | 'environment' | null>(
    null
  );
  const [fieldAssignDraftIds, setFieldAssignDraftIds] = useState<string[]>([]);
  const [fieldAssignSearch, setFieldAssignSearch] = useState('');

  const teacherMap = useMemo(
    () => new Map(state.teachers.map((t) => [t.id, t])),
    [state.teachers]
  );

  const classroomAssignees = useMemo(
    () =>
      (state.readiness?.classroomObservationAssigneeIds || []).filter((id) => teacherMap.has(id)),
    [state.readiness?.classroomObservationAssigneeIds, teacherMap]
  );

  const environmentAssignees = useMemo(
    () =>
      (state.readiness?.environmentInspectionAssigneeIds || []).filter((id) => teacherMap.has(id)),
    [state.readiness?.environmentInspectionAssigneeIds, teacherMap]
  );

  const filteredFieldAssignTeachers = useMemo(() => {
    const q = fieldAssignSearch.trim().toLowerCase();
    if (!q) return state.teachers;
    return state.teachers.filter(
      (t) => t.name.toLowerCase().includes(q) || t.specialty.toLowerCase().includes(q)
    );
  }, [state.teachers, fieldAssignSearch]);

  const openFieldAssignPicker = (kind: 'classroom' | 'environment') => {
    setFieldAssignTarget(kind);
    setFieldAssignDraftIds(kind === 'classroom' ? classroomAssignees : environmentAssignees);
    setFieldAssignSearch('');
  };

  const toggleFieldAssignTeacher = (tid: string) => {
    setFieldAssignDraftIds((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]
    );
  };

  const saveFieldAssignSelection = () => {
    if (!fieldAssignTarget) return;
    const uniqueIds = Array.from(new Set(fieldAssignDraftIds));
    if (fieldAssignTarget === 'classroom') {
      updateReadiness({ classroomObservationAssigneeIds: uniqueIds });
      onNotice(
        uniqueIds.length > 0
          ? `تم إسناد «بطاقة الملاحظة الصفية» إلى ${uniqueIds.length} معلم — ستظهر الآن في شاشتهم الخاصة لرفع الشواهد.`
          : 'تم إلغاء إسناد «بطاقة الملاحظة الصفية» عن المعلمين.'
      );
    } else {
      updateReadiness({ environmentInspectionAssigneeIds: uniqueIds });
      onNotice(
        uniqueIds.length > 0
          ? `تم إسناد «فحص البيئة المدرسية» إلى ${uniqueIds.length} معلم — سيظهر الآن في شاشتهم الخاصة لرفع الشواهد.`
          : 'تم إلغاء إسناد «فحص البيئة المدرسية» عن المعلمين.'
      );
    }
    setFieldAssignTarget(null);
  };

  // Interview Bank
  const [interviewRole, setInterviewRole] = useState<InterviewRole>('principal');

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('printing-letter');
      setShowPrintLetter(false);
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const daysUntilVisit = useMemo(() => {
    if (!visitDate) return null;
    const target = new Date(`${visitDate}T00:00:00`);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }, [visitDate]);

  const checklistCompleted = READINESS_CHECKLIST.filter((c) => checkedItems[c.id]).length;
  const checklistPct = Math.round((checklistCompleted / READINESS_CHECKLIST.length) * 100);

  // ETEC Table 1 Calculator
  const studentNum = Math.max(1, Number(calcStudents) || 0);
  const teacherNum = Math.max(1, Number(calcTeachers) || 0);
  const studentPct = studentNum < 100 ? 50 : studentNum <= 300 ? 40 : 30;
  const teacherPct = teacherNum < 100 ? 70 : teacherNum <= 300 ? 60 : 50;
  const parentPct = studentNum < 100 ? 25 : studentNum <= 300 ? 15 : 10;

  const obsCounts = OBSERVATION_TABLE[schoolStatus];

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

    const selectedTeacher = state.teachers.find((t) => t.id === obsTeacherId);
    const resolvedTeacherName =
      selectedTeacher?.name || obsTeacherManual.trim() || state.profile.principalName;

    addEvidence({
      targetKind: 'indicator',
      indicatorId: ind.id,
      title: `بطاقة ملاحظة صفية رقمية — مادة ${obsSubject} (${resolvedTeacherName})`,
      summary:
        obsNotes.trim() ||
        `توثيق ملاحظة صفية وفق البنود الـ 9 المعتمدة في الدليل الإجرائي للتقويم الخارجي 2026 بمتوسط تقدير (${avg} من 4).`,
      type: 'تقرير تحليلي',
      programName: 'الملاحظة الصفية الميدانية',
      teacherId: selectedTeacher?.id,
      teacherName: resolvedTeacherName,
      teacherCivilId: selectedTeacher?.civilId,
      executingEntity: `إدارة ${state.profile.schoolName}`,
      executionDate: new Date().toISOString().slice(0, 10),
      publishStatus: 'منشور',
      reviewStatus: 'معتمد',
      fileName: `ملاحظة-صفية-${obsSubject}.pdf`,
      fileType: 'PDF',
      fileSize: 'بطاقة رقمية',
      highlights,
    });
    setObsNotes('');
    onNotice(`تم حفظ بطاقة الملاحظة الصفية كشاهد معتمد تلقائياً تحت المؤشر (${ind.code})!`);
  };

  const handleSaveEnvironmentCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const ind =
      indicatorsWithMeta.find((i) => i.code === '4-2-1-1') ||
      indicatorsWithMeta.find((i) => i.domainId === 'dom-4') ||
      indicatorsWithMeta[0];
    if (!ind) return;

    setSavingEnv(true);
    try {
      let externalUrl = '';
      let driveFileId = '';
      let fileName = `فحص-البيئة-المدرسية-${new Date().toISOString().slice(0, 10)}.pdf`;
      let fileType: 'PDF' | 'IMG' = 'PDF';
      let fileSize = 'تقرير ميداني';

      if (envPhoto && googleConnected) {
        const uploaded = await uploadFileToGoogleDrive(
          envPhoto,
          state.cloudConfig.driveFolderId || undefined,
          '04 البيئة المدرسية'
        );
        externalUrl = uploaded.webViewLink;
        driveFileId = uploaded.id;
        fileName = uploaded.name;
        fileType = 'IMG';
        fileSize = uploaded.size;
      } else if (envPhoto) {
        fileName = envPhoto.name;
        fileType = 'IMG';
        fileSize = `${Math.max(1, Math.round(envPhoto.size / 1024))} KB`;
      }

      const passedCount = ENV_ITEMS.filter((_, idx) => envChecks[idx]).length;
      const highlights = ENV_ITEMS.map(
        (label, idx) => `${label}: ${envChecks[idx] ? 'مستوفٍ ✓' : 'يحتاج متابعة وصيانة'}`
      );

      addEvidence({
        targetKind: 'indicator',
        indicatorId: ind.id,
        title: `تقرير جولة فحص البيئة المدرسية والأمن والسلامة (${passedCount}/${ENV_ITEMS.length})`,
        summary:
          envNotes.trim() ||
          `جولة فحص ميداني لعناصر البيئة التعليمية الـ 9 المعتمدة في الدليل الإجرائي 2026 — نسبة الاستيفاء ${Math.round(
            (passedCount / ENV_ITEMS.length) * 100
          )}%.`,
        type: 'تقرير تحليلي',
        programName: 'ملاحظة البيئة التعليمية والأمن والسلامة',
        teacherName: state.profile.principalName,
        executingEntity: `لجنة الأمن والسلامة والبيئة — ${state.profile.schoolName}`,
        executionDate: new Date().toISOString().slice(0, 10),
        publishStatus: 'منشور',
        reviewStatus: 'معتمد',
        fileName,
        fileType,
        fileSize,
        externalUrl: externalUrl || undefined,
        driveFileId: driveFileId || undefined,
        highlights,
      });

      setEnvNotes('');
      setEnvPhoto(null);
      if (envFileRef.current) envFileRef.current.value = '';
      onNotice(
        `تم توثيق جولة البيئة المدرسية كشاهد معتمد تحت المؤشر (${ind.code})${
          driveFileId ? ' وحفظ الصورة في مجلد «04 البيئة المدرسية» على Drive' : ''
        }!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'تعذر حفظ تقرير البيئة المدرسية.', 'err');
    } finally {
      setSavingEnv(false);
    }
  };

  const handlePrintLetter = () => {
    setShowPrintLetter(true);
    document.body.classList.add('printing-letter');
    setTimeout(() => window.print(), 80);
  };

  const todayAr = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const letterContent = useMemo(() => {
    if (letterType === 'self-eval-team') {
      return {
        heading: 'قرار إداري — تشكيل فريق التقويم الذاتي والتميز المدرسي',
        body: [
          `بناءً على الصلاحيات الممنوحة لمدير المدرسة، واستناداً إلى الدليل الإجرائي للتقويم المدرسي الصادر من هيئة تقويم التعليم والتدريب (الإصدار الثالث 1448هـ – 2026م)، وحرصاً على ضمان جودة الأداء المدرسي واستدامة التميز في ${state.profile.schoolName}، تقرّر ما يلي:`,
          `أولاً: تشكيل فريق التقويم الذاتي والتميز المدرسي للعام الدراسي ${state.profile.academicYear} برئاسة مدير المدرسة وعضوية كل من: (${letterMembers}).`,
          `ثانياً: يتولى الفريق جمع وتحليل الأدلة والشواهد للمجالات الأربعة (الإدارة المدرسية، التعليم والتعلم، نواتج التعلم، البيئة المدرسية)، وإعداد خطة التحسين ومتابعة تنفيذها.`,
          `ثالثاً: يُعمل بهذا القرار من تاريخ صدوره ويُبلّغ لمن يلزم لاعتماده وتنفيذه.`,
        ],
      };
    }
    if (letterType === 'domain-assignment') {
      return {
        heading: `خطاب تكليف — الإشراف على توثيق مجال (${letterDomainName})`,
        body: [
          `سعادة الأستاذ / ${letterTargetName} .. وفقه الله،`,
          `السلام عليكم ورحمة الله وبركاته،`,
          `نظراً لما لمسناه فيكم من كفاءة مهنية وحرص على الارتقاء بجودة العمل التعليمي في ${state.profile.schoolName}، يُسعدنا تكليفكم بالإشراف على متابعة وتوثيق شواهد ومؤشرات مجال «${letterDomainName}» وفق الدليل الإجرائي للتقويم المدرسي 2026، والتنسيق مع الزملاء المعلمين لاستكمال الشواهد عبر بوابة «بصمة إنجاز».`,
          `شاكرين ومقدرين جهودكم المتميزة، وسائلين الله لكم دوام التوفيق والسداد.`,
        ],
      };
    }
    return {
      heading: 'خطاب ترحيب وتهيئة — زيارة فريق التقويم المدرسي الخارجي',
      body: [
        `سعادة رئيس وأعضاء فريق التقويم المدرسي الخارجي الموقرين،`,
        `السلام عليكم ورحمة الله وبركاته،`,
        `يطيب لأسرة ${state.profile.schoolName} (${state.profile.stageLabel}) أن ترحب بكم أجمل ترحيب في زيارتكم الميدانية${
          visitDate ? ` المقررة بتاريخ ${visitDate}` : ''
        }، مؤكدين استعدادنا التام لتقديم كافة التسهيلات والوثائق والشواهد المعتمدة عبر بوابة المدرسة الرقمية «بصمة إنجاز».`,
        `نسأل الله أن تكلل هذه الزيارة بالتوفيق وأن تسهم توصياتكم الكريمة في تعزيز مسيرة التطوير والتحسين المستمر في مدرستنا.`,
      ],
    };
  }, [letterType, state.profile, letterMembers, letterDomainName, letterTargetName, visitDate]);

  return (
    <div className="space-y-6">
      {/* Clean Sub-Navigation Pills */}
      <div className="overflow-x-auto no-scrollbar">
        <div className="inline-flex items-center gap-1.5 p-1.5 glass-subtle rounded-2xl min-w-max">
          {[
            { id: 'prep', label: 'التهيئة والعد التنازلي + العينات', icon: Calculator },
            { id: 'field', label: 'الملاحظة الصفية والبيئة المدرسية', icon: ClipboardCheck },
            { id: 'letters', label: 'مولّد القرارات والخطابات (A4)', icon: FileSignature },
            { id: 'meetings', label: 'محضر اجتماع الفريق (A4)', icon: FileText },
            { id: 'interviews', label: 'بنك أسئلة المقابلات التجريبية', icon: HelpCircle },
          ].map((item) => {
            const Icon = item.icon;
            const active = sub === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSub(item.id as SubModule)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* MODULE 1: COUNTDOWN + READINESS CHECKLIST + ETEC 2026 SAMPLE CALCULATOR */}
      {sub === 'prep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Countdown & Checklist */}
          <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    العد التنازلي وقائمة الجاهزية الميدانية
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    متابعة التهيئة قبل زيارة فريق التقويم الخارجي
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                {checklistPct}% جاهز
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-l from-[#1D4ED8] to-[#0F2A6B] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] text-[#5EEAD4] font-semibold">موعد زيارة التقويم الخارجي</p>
                {daysUntilVisit === null ? (
                  <p className="text-sm font-bold">حدد تاريخ الزيارة لتفعيل العداد</p>
                ) : daysUntilVisit > 0 ? (
                  <p className="font-editorial text-2xl font-extrabold tabular-nums">
                    متبقي {daysUntilVisit} يوم
                  </p>
                ) : daysUntilVisit === 0 ? (
                  <p className="font-editorial text-xl font-extrabold">اليوم موعد الزيارة الميدانية!</p>
                ) : (
                  <p className="text-sm font-bold">مضى على الموعد {Math.abs(daysUntilVisit)} يوم</p>
                )}
              </div>
              <input
                type="date"
                value={visitDate}
                onChange={(e) => updateReadiness({ visitDate: e.target.value })}
                className="px-3 py-2 text-xs font-mono rounded-xl bg-white/15 border border-white/25 text-white focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              {READINESS_CHECKLIST.map((item) => {
                const checked = Boolean(checkedItems[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      updateReadiness({
                        checkedItems: { ...checkedItems, [item.id]: !checked },
                      })
                    }
                    className={`w-full text-right p-3 rounded-xl flex items-start gap-2.5 text-xs transition-colors cursor-pointer ${
                      checked
                        ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                        : 'glass-subtle text-[#0F172A] dark:text-[#F1F5F9] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[#475569] shrink-0 mt-0.5" />
                    )}
                    <span className={checked ? 'line-through opacity-80' : ''}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Official ETEC 2026 Sample Calculator */}
          <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-black/8 dark:border-white/10">
              <span className="w-9 h-9 rounded-xl bg-[#0D9488]/12 dark:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center">
                <Calculator className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  حاسبة عينات الاستبانات والملاحظة الصفية (دليل 2026)
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  حساب تلقائي دقيق وفق الجدول (1) والجدول (2) في الدليل الإجرائي
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                  عدد الطلاب
                </label>
                <input
                  type="number"
                  min={1}
                  value={calcStudents}
                  onChange={(e) => setCalcStudents(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                  عدد المعلمين
                </label>
                <input
                  type="number"
                  min={1}
                  value={calcTeachers}
                  onChange={(e) => setCalcTeachers(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono glass-input rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                  حالة المدرسة
                </label>
                <select
                  value={schoolStatus}
                  onChange={(e) => updateReadiness({ schoolStatus: e.target.value as SchoolStatus })}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                >
                  <option value="مستقلة">مستقلة</option>
                  <option value="مشترك أساس">مشترك أساس</option>
                  <option value="ملحقة 1">ملحقة 1</option>
                  <option value="ملحقة 2">ملحقة 2</option>
                </select>
              </div>
            </div>

            {/* Table 1 Output: Survey Minimums */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                أولاً: الحد الأدنى المطلوب للاستبانات (جدول رقم 1)
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl glass-subtle text-center space-y-1">
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">استبانة المتعلم</p>
                  <p className="font-mono text-xl font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    {Math.ceil((studentNum * studentPct) / 100)}
                  </p>
                  <p className="text-[10px] font-mono text-[#0D9488] dark:text-[#2DD4BF]">
                    الحد الأدنى {studentPct}%
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl glass-subtle text-center space-y-1">
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">استبانة المعلم</p>
                  <p className="font-mono text-xl font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    {Math.ceil((teacherNum * teacherPct) / 100)}
                  </p>
                  <p className="text-[10px] font-mono text-[#0D9488] dark:text-[#2DD4BF]">
                    الحد الأدنى {teacherPct}%
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl glass-subtle text-center space-y-1">
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">استبانة الأسرة</p>
                  <p className="font-mono text-xl font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    {Math.ceil((studentNum * parentPct) / 100)}
                  </p>
                  <p className="text-[10px] font-mono text-[#0D9488] dark:text-[#2DD4BF]">
                    الحد الأدنى {parentPct}%
                  </p>
                </div>
              </div>
            </div>

            {/* Table 2 Output: Classroom Observations */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                ثانياً: عينات الملاحظة الصفية لحالة «{schoolStatus}» (جدول رقم 2 — الإجمالي:{' '}
                {obsCounts.total} حصة)
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-[11px]">
                {[
                  ['الرياضيات', obsCounts.math],
                  ['العلوم', obsCounts.science],
                  ['العربية', obsCounts.arabic],
                  ['الإسلامية', obsCounts.islamic],
                  ['الاجتماعية', obsCounts.social],
                  ['إنجليزية', obsCounts.english],
                ].map(([label, val]) => (
                  <div key={String(label)} className="p-2.5 rounded-xl glass-subtle space-y-0.5">
                    <p className="text-[#475569] dark:text-[#94A3B8] truncate">{label}</p>
                    <p className="font-mono text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: CLASSROOM OBSERVATION + SCHOOL ENVIRONMENT INSPECTION */}
      {sub === 'field' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Digital Classroom Observation Card (9 official items) */}
          <form
            onSubmit={handleSaveClassroomObservation}
            className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4"
          >
            <div className="space-y-2.5 pb-3 border-b border-black/8 dark:border-white/10">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      بطاقة الملاحظة الصفية الرقمية (البنود الـ 9 الرسمية)
                    </h3>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      تُحفظ تلقائياً كشاهد معتمد في مجال التعليم والتعلم
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openFieldAssignPicker('classroom')}
                  className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {classroomAssignees.length > 0
                    ? `مسندة (${classroomAssignees.length})`
                    : 'إسناد لمعلمين'}
                </button>
              </div>
              {classroomAssignees.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                    تظهر في شاشة:
                  </span>
                  {classroomAssignees.map((tid) => {
                    const t = teacherMap.get(tid);
                    if (!t) return null;
                    return (
                      <span
                        key={tid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[10px] font-bold"
                      >
                        {t.name}
                        <button
                          type="button"
                          onClick={() =>
                            updateReadiness({
                              classroomObservationAssigneeIds: classroomAssignees.filter(
                                (x) => x !== tid
                              ),
                            })
                          }
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.teachers.length > 0 ? (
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
              ) : (
                <input
                  type="text"
                  value={obsTeacherManual}
                  onChange={(e) => setObsTeacherManual(e.target.value)}
                  placeholder="اسم المعلم المُزار"
                  className="px-3.5 py-2 text-xs glass-input rounded-xl"
                />
              )}
              <input
                required
                type="text"
                value={obsSubject}
                onChange={(e) => setObsSubject(e.target.value)}
                placeholder="اكتب اسم المادة الدراسية..."
                className="px-3.5 py-2 text-xs glass-input rounded-xl"
              />
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pl-1">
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
              حفظ كشاهد معتمد في مجال التعليم والتعلم
            </button>
          </form>

          {/* School Environment Quick Inspection (9 official items + photo) */}
          <form
            onSubmit={handleSaveEnvironmentCheck}
            className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4"
          >
            <div className="space-y-2.5 pb-3 border-b border-black/8 dark:border-white/10">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[#0D9488]/12 dark:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      فحص البيئة المدرسية السريع (العناصر الـ 9 الرسمية)
                    </h3>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      جولة ميدانية بالجوال تُحفظ كشاهد معتمد في مجال البيئة المدرسية
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openFieldAssignPicker('environment')}
                  className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#0D9488] dark:text-[#2DD4BF] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {environmentAssignees.length > 0
                    ? `مسند (${environmentAssignees.length})`
                    : 'إسناد لمعلمين'}
                </button>
              </div>
              {environmentAssignees.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                    يظهر في شاشة:
                  </span>
                  {environmentAssignees.map((tid) => {
                    const t = teacherMap.get(tid);
                    if (!t) return null;
                    return (
                      <span
                        key={tid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[10px] font-bold"
                      >
                        {t.name}
                        <button
                          type="button"
                          onClick={() =>
                            updateReadiness({
                              environmentInspectionAssigneeIds: environmentAssignees.filter(
                                (x) => x !== tid
                              ),
                            })
                          }
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pl-1">
              {ENV_ITEMS.map((item, idx) => {
                const ok = Boolean(envChecks[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setEnvChecks((prev) => ({ ...prev, [idx]: !ok }))}
                    className={`w-full text-right p-3 rounded-xl flex items-center justify-between gap-3 text-[11px] transition-colors cursor-pointer ${
                      ok
                        ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-500/10 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <span>
                      {idx + 1}. {item}
                    </span>
                    <span className="font-bold shrink-0">{ok ? 'مستوفٍ ✓' : 'يحتاج صيانة'}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={envFileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => setEnvPhoto(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => envFileRef.current?.click()}
                className="btn-glass-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#0D9488]" />
                {envPhoto ? `تم إرفاق: ${envPhoto.name}` : 'التقاط / إرفاق صورة من الميدان'}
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
              disabled={savingEnv}
              className="btn-glass-gold w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {savingEnv ? 'جاري التوثيق والرفع...' : 'حفظ كشاهد معتمد في مجال البيئة المدرسية'}
            </button>
          </form>
        </div>
      )}

      {/* MODULE 3: OFFICIAL A4 LETTERS & DECISIONS GENERATOR */}
      {sub === 'letters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              اختر نموذج القرار أو الخطاب الرسمي
            </h3>
            <div className="space-y-2">
              {[
                { id: 'self-eval-team', label: 'قرار تشكيل فريق التقويم الذاتي والتميز' },
                { id: 'domain-assignment', label: 'خطاب تكليف رئيس / عضو لجنة مجال' },
                { id: 'welcome-team', label: 'خطاب ترحيب وتهيئة لفريق التقويم الخارجي' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLetterType(t.id as LetterTemplate)}
                  className={`w-full text-right px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    letterType === t.id
                      ? 'btn-glass-primary'
                      : 'glass-subtle text-[#0F172A] dark:text-[#F1F5F9]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {letterType === 'self-eval-team' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  أعضاء فريق التقويم الذاتي
                </label>
                <textarea
                  rows={3}
                  value={letterMembers}
                  onChange={(e) => setLetterMembers(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
                />
              </div>
            )}

            {letterType === 'domain-assignment' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    اسم المكلّف
                  </label>
                  <input
                    type="text"
                    value={letterTargetName}
                    onChange={(e) => setLetterTargetName(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs glass-input rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    المجال المكلّف به
                  </label>
                  <select
                    value={letterDomainName}
                    onChange={(e) => setLetterDomainName(e.target.value)}
                    className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                  >
                    {state.domains.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handlePrintLetter}
              className="btn-glass-primary w-full py-3 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              طباعة الخطاب / القرار الرسمي (A4)
            </button>
          </div>

          {/* Live A4 Preview */}
          <div className="lg:col-span-7 bg-white text-[#0F172A] rounded-3xl border border-slate-200 shadow-lg p-7 sm:p-10 space-y-6">
            <div className="flex items-center justify-between gap-4 pb-5 border-b-2 border-[#1D4ED8]">
              <div className="space-y-0.5 text-xs">
                <p className="font-bold">المملكة العربية السعودية</p>
                <p>وزارة التعليم · {state.profile.educationDepartment}</p>
                <p className="font-bold text-[#1D4ED8]">{state.profile.schoolName}</p>
                {state.profile.ministryCode && (
                  <p className="font-mono text-[11px] text-[#475569]">
                    الرقم الوزاري: {state.profile.ministryCode}
                  </p>
                )}
              </div>
              {state.profile.logoDataUrl && (
                <img
                  src={state.profile.logoDataUrl}
                  alt="شعار المدرسة"
                  className="w-16 h-16 object-contain"
                />
              )}
              <div className="text-left text-xs text-[#475569] space-y-0.5">
                <p>التاريخ: {todayAr}</p>
                <p>العام الدراسي: {state.profile.academicYear}</p>
              </div>
            </div>

            <h2 className="font-editorial text-xl font-extrabold text-center text-[#0F2A6B] py-2">
              {letterContent.heading}
            </h2>

            <div className="space-y-4 text-sm leading-[2] text-[#0F172A]">
              {letterContent.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="pt-8 flex justify-end">
              <div className="text-center space-y-2 text-xs">
                <p className="font-bold text-[#475569]">مدير المدرسة</p>
                <p className="font-bold text-sm text-[#0F172A]">{state.profile.principalName}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 3.5: SELF-EVALUATION TEAM MEETING MINUTES */}
      {sub === 'meetings' && <MeetingMinutesView onNotice={onNotice} />}

      {/* MODULE 4: MOCK INTERVIEW QUESTION BANK */}
      {sub === 'interviews' && (
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  بنك أسئلة المقابلات التجريبية للتهيئة قبل الزيارة
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  أسئلة استرشادية وإرشادات الإجابة الاحترافية حسب الفئة المستهدفة
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-subtle text-xs font-semibold">
              {(
                [
                  ['principal', 'مدير المدرسة'],
                  ['teachers', 'المعلمون'],
                  ['counselor', 'الموجه الطلابي'],
                  ['students', 'المتعلمون'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInterviewRole(key)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    interviewRole === key
                      ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {INTERVIEW_BANK[interviewRole].items.map((item, idx) => (
              <div key={idx} className="p-5 rounded-2xl glass-subtle space-y-2.5">
                <div className="flex items-start gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-[11px] font-bold shrink-0">
                    س{idx + 1}
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    {item.q}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#0D9488]/8 dark:bg-[#2DD4BF]/10 text-xs text-[#0F172A]/90 dark:text-[#E2E8F0] flex items-start gap-2 leading-relaxed">
                  <Sparkles className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
                  <span>{item.tip}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Teacher Assignment Picker for Field Tools (centered via createPortal) */}
      {fieldAssignTarget &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setFieldAssignTarget(null)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 space-y-4 shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/10 shrink-0">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    إسناد أداة ميدانية لشاشة المعلم
                  </p>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {fieldAssignTarget === 'classroom'
                      ? 'بطاقة الملاحظة الصفية الرقمية (البنود الـ 9 الرسمية)'
                      : 'فحص البيئة المدرسية السريع (العناصر الـ 9 الرسمية)'}
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    سيظهر النموذج في بوابة كل معلم محدد ليتمكن من تعبئته ورفع الشواهد مباشرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFieldAssignTarget(null)}
                  className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-xs shrink-0">
                <span className="text-[#475569] dark:text-[#94A3B8]">
                  المحددون: <strong className="font-mono">{fieldAssignDraftIds.length}</strong>
                </span>
                {fieldAssignDraftIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFieldAssignDraftIds([])}
                    className="text-rose-600 font-semibold hover:underline cursor-pointer"
                  >
                    مسح التحديد
                  </button>
                )}
              </div>

              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={fieldAssignSearch}
                  onChange={(e) => setFieldAssignSearch(e.target.value)}
                  placeholder="ابحث باسم المعلم أو التخصص..."
                  className="w-full pr-9 pl-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>

              {state.teachers.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                  لا يوجد معلمون مسجلون حالياً.
                </div>
              ) : (
                <div className="flex-1 min-h-0 max-h-72 overflow-y-auto space-y-1.5 pl-1">
                  {filteredFieldAssignTeachers.map((teacher) => {
                    const checked = fieldAssignDraftIds.includes(teacher.id);
                    return (
                      <button
                        key={teacher.id}
                        type="button"
                        onClick={() => toggleFieldAssignTeacher(teacher.id)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-right transition-all cursor-pointer border ${
                          checked
                            ? 'bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 border-[#1D4ED8]/40 dark:border-[#38BDF8]/40'
                            : 'glass-subtle border-transparent hover:border-black/10 dark:hover:border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            {teacher.name}
                          </p>
                          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {teacher.specialty}
                          </p>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                            checked
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setFieldAssignTarget(null)}
                  className="btn-glass-secondary px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={saveFieldAssignSelection}
                  className="btn-glass-primary px-5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  حفظ الإسناد
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Clean A4 Portal for Printing Official Letter */}
      {showPrintLetter &&
        createPortal(
          <div className="letter-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-8">
            <div className="max-w-3xl mx-auto space-y-8">
              <div className="flex items-center justify-between gap-4 pb-5 border-b-2 border-[#1D4ED8]">
                <div className="space-y-1 text-xs">
                  <p className="font-bold">المملكة العربية السعودية</p>
                  <p>وزارة التعليم · {state.profile.educationDepartment}</p>
                  <p className="font-bold text-sm text-[#1D4ED8]">{state.profile.schoolName}</p>
                  {state.profile.ministryCode && (
                    <p className="font-mono text-[11px]">الرقم الوزاري: {state.profile.ministryCode}</p>
                  )}
                </div>
                {state.profile.logoDataUrl && (
                  <img
                    src={state.profile.logoDataUrl}
                    alt="شعار المدرسة"
                    className="w-16 h-16 object-contain"
                  />
                )}
                <div className="text-left text-xs space-y-1">
                  <p>التاريخ: {todayAr}</p>
                  <p>العام الدراسي: {state.profile.academicYear}</p>
                </div>
              </div>

              <h1 className="font-editorial text-2xl font-extrabold text-center text-[#0F2A6B] py-2">
                {letterContent.heading}
              </h1>

              <div className="space-y-5 text-base leading-[2.1]">
                {letterContent.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="pt-12 flex justify-end">
                <div className="text-center space-y-2 text-sm">
                  <p className="font-bold text-[#475569]">مدير المدرسة</p>
                  <p className="font-bold text-base">{state.profile.principalName}</p>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
