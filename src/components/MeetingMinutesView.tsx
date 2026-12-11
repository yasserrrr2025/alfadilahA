import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  FileCheck2,
  FileText,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MeetingMinuteRecord } from '../types/portal';

interface MeetingMinutesViewProps {
  onNotice: (msg: string, type?: 'ok' | 'err') => void;
}

const DEFAULT_AGENDA = [
  'استعراض نسبة اكتمال توثيق الشواهد في مجالات التقويم المدرسي الأربعة.',
  'مناقشة مصفوفة الفجوات والمؤشرات غير المكتملة وتوزيع المهام على منسوبي المدرسة.',
  'متابعة تنفيذ خطة التحسين المدرسية والاستعداد لزيارة فريق التقويم الخارجي.',
];

const DEFAULT_RECOMMENDATIONS = [
  'إسناد المؤشرات الفارغة للمعلمين المختصين وتحديد موعد نهائي لرفع الشواهد في بوابة بصمة إنجاز.',
  'متابعة تنفيذ إجراءات خطة التحسين المدرسية بشكل أسبوعي من قبل منسق التميز.',
  'استكمال تهيئة البيئة المدرسية والمرافق والتأكد من جاهزية جميع متطلبات الزيارة الميدانية.',
];

export const MeetingMinutesView: React.FC<MeetingMinutesViewProps> = ({ onNotice }) => {
  const { state, indicatorsWithMeta, updateReadiness, addEvidence } = usePortal();

  const savedMinutes = state.readiness?.meetingMinutes || [];

  const [meetingNumber, setMeetingNumber] = useState(() => String(savedMinutes.length + 1));
  const [title, setTitle] = useState('اجتماع فريق التقويم الذاتي والتميز المدرسي');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeAndPlace, setTimeAndPlace] = useState('الساعة 10:00 صباحاً — غرفة مصادر التعلم');
  const [chairperson, setChairperson] = useState(state.profile.principalName);
  const [secretary, setSecretary] = useState(
    state.profile.excellenceCoordinator || 'منسق التميز والجودة'
  );
  const [attendeeTeacherIds, setAttendeeTeacherIds] = useState<string[]>([]);
  const [extraAttendeeText, setExtraAttendeeText] = useState('');
  const [agendaItems, setAgendaItems] = useState<string[]>(DEFAULT_AGENDA);
  const [recommendations, setRecommendations] = useState<string[]>(DEFAULT_RECOMMENDATIONS);
  const [newAgenda, setNewAgenda] = useState('');
  const [newRecommendation, setNewRecommendation] = useState('');

  // Attendee Picker Modal
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDraftIds, setPickerDraftIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');

  // Print portal state
  const [showPrint, setShowPrint] = useState(false);

  const teacherMap = useMemo(
    () => new Map(state.teachers.map((t) => [t.id, t])),
    [state.teachers]
  );

  const filteredPickerTeachers = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return state.teachers;
    return state.teachers.filter(
      (t) => t.name.toLowerCase().includes(q) || t.specialty.toLowerCase().includes(q)
    );
  }, [state.teachers, pickerSearch]);

  const attendeeList = useMemo(() => {
    const fromTeachers = attendeeTeacherIds
      .map((id) => teacherMap.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .map((t) => ({ name: t.name, role: t.specialty }));
    const extras = extraAttendeeText
      .split(/[،,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name, role: 'عضو الفريق' }));
    return [...fromTeachers, ...extras];
  }, [attendeeTeacherIds, teacherMap, extraAttendeeText]);

  const openAttendeePicker = () => {
    setPickerDraftIds(attendeeTeacherIds);
    setPickerSearch('');
    setPickerOpen(true);
  };

  const togglePickerTeacher = (tid: string) => {
    setPickerDraftIds((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]
    );
  };

  const handleAddAgenda = () => {
    if (!newAgenda.trim()) return;
    setAgendaItems((prev) => [...prev, newAgenda.trim()]);
    setNewAgenda('');
  };

  const handleAddRecommendation = () => {
    if (!newRecommendation.trim()) return;
    setRecommendations((prev) => [...prev, newRecommendation.trim()]);
    setNewRecommendation('');
  };

  const handleSaveToArchive = () => {
    if (!title.trim()) {
      onNotice('يرجى كتابة عنوان الاجتماع.', 'err');
      return;
    }
    const record: MeetingMinuteRecord = {
      id: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      meetingNumber: meetingNumber.trim() || '1',
      title: title.trim(),
      date: date || new Date().toISOString().slice(0, 10),
      timeAndPlace: timeAndPlace.trim(),
      chairperson: chairperson.trim() || state.profile.principalName,
      secretary: secretary.trim() || state.profile.excellenceCoordinator,
      attendeeTeacherIds,
      attendeeNames: attendeeList.map((a) => a.name),
      agendaItems: agendaItems.filter((x) => x.trim()),
      recommendations: recommendations.filter((x) => x.trim()),
      createdAt: new Date().toISOString(),
    };
    updateReadiness({
      meetingMinutes: [record, ...savedMinutes],
    });
    onNotice(`تم حفظ محضر الاجتماع رقم (${record.meetingNumber}) في أرشيف المدرسة بنجاح.`);
  };

  const handleSaveAsEvidence = () => {
    const cleanAgenda = agendaItems.filter((x) => x.trim());
    const cleanRecs = recommendations.filter((x) => x.trim());
    if (cleanAgenda.length === 0 && cleanRecs.length === 0) {
      onNotice('أضف محوراً أو توصية واحدة على الأقل قبل حفظ المحضر كشاهد.', 'err');
      return;
    }

    const domain1Indicators = indicatorsWithMeta.filter(
      (i) => i.domainId === (state.domains[0]?.id || 'dom-1')
    );
    const targetInd =
      domain1Indicators.find(
        (i) =>
          i.officialText.includes('تقويم') ||
          i.officialText.includes('خطة') ||
          i.officialText.includes('مجتمع')
      ) ||
      domain1Indicators[0] ||
      indicatorsWithMeta[0];

    if (!targetInd) {
      onNotice('تعذر العثور على مؤشر مناسب في مجال الإدارة المدرسية.', 'err');
      return;
    }

    addEvidence({
      targetKind: 'indicator',
      indicatorId: targetInd.id,
      title: `محضر ${title.trim()} — اجتماع رقم (${meetingNumber.trim() || '1'})`,
      summary: `محضر اجتماع رسمي لفريق التقويم الذاتي والتميز بتاريخ ${date} بحضور ${attendeeList.length} عضو، برئاسة ${chairperson || state.profile.principalName}. تناول ${cleanAgenda.length} محاور وخرج بـ ${cleanRecs.length} توصيات تنفيذية.`,
      type: 'محضر اجتماع',
      programName: 'اجتماعات فريق التقويم الذاتي والتميز',
      teacherName: chairperson || state.profile.principalName,
      executingEntity: `فريق التقويم الذاتي — ${state.profile.schoolName}`,
      executionDate: date || new Date().toISOString().slice(0, 10),
      publishStatus: 'منشور',
      reviewStatus: 'معتمد',
      fileName: `محضر-اجتماع-${meetingNumber.trim() || '1'}-${date}.pdf`,
      fileType: 'PDF',
      fileSize: 'وثيقة رقمية',
      highlights: [
        ...cleanRecs.slice(0, 4).map((r) => `توصية: ${r}`),
        ...(attendeeList.length > 0
          ? [`الحضور (${attendeeList.length}): ${attendeeList.map((a) => a.name).join('، ')}`]
          : []),
      ],
      metricsSnapshot: [
        { label: 'رقم الاجتماع', value: meetingNumber.trim() || '1' },
        { label: 'عدد الحضور', value: String(attendeeList.length) },
        { label: 'عدد التوصيات', value: String(cleanRecs.length) },
      ],
    });
    onNotice(
      `تم حفظ المحضر تلقائياً كشاهد معتمد في مجال الإدارة المدرسية (المؤشر ${targetInd.code})!`
    );
  };

  const handleLoadArchived = (rec: MeetingMinuteRecord) => {
    setMeetingNumber(rec.meetingNumber);
    setTitle(rec.title);
    setDate(rec.date);
    setTimeAndPlace(rec.timeAndPlace);
    setChairperson(rec.chairperson);
    setSecretary(rec.secretary);
    setAttendeeTeacherIds(rec.attendeeTeacherIds || []);
    const matchedTeacherNames = new Set(
      (rec.attendeeTeacherIds || []).map((id) => teacherMap.get(id)?.name).filter(Boolean)
    );
    const extras = (rec.attendeeNames || []).filter((n) => !matchedTeacherNames.has(n));
    setExtraAttendeeText(extras.join('، '));
    setAgendaItems(rec.agendaItems.length > 0 ? rec.agendaItems : DEFAULT_AGENDA);
    setRecommendations(rec.recommendations.length > 0 ? rec.recommendations : DEFAULT_RECOMMENDATIONS);
    onNotice(`تم تحميل محضر الاجتماع رقم (${rec.meetingNumber}) للمعاينة والطباعة.`);
  };

  const handleDeleteArchived = (recId: string) => {
    updateReadiness({
      meetingMinutes: savedMinutes.filter((m) => m.id !== recId),
    });
    onNotice('تم حذف المحضر من الأرشيف.');
  };

  const handlePrintMinutes = () => {
    setShowPrint(true);
    document.body.classList.add('printing-meeting-minutes');
    const cleanup = () => {
      document.body.classList.remove('printing-meeting-minutes');
      setShowPrint(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const formattedDateAr = useMemo(() => {
    if (!date) return new Date().toLocaleDateString('ar-SA');
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return date;
    return parsed.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, [date]);

  const renderOfficialSheet = () => (
    <div className="space-y-5 text-[#0F172A]">
      {/* Official Letterhead (الكليشة الرسمية) */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-[#1D4ED8]">
        <div className="space-y-0.5 text-xs">
          <p className="font-bold">المملكة العربية السعودية</p>
          <p>وزارة التعليم · {state.profile.educationDepartment}</p>
          <p className="font-bold text-sm text-[#1D4ED8]">{state.profile.schoolName}</p>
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
            className="w-16 h-16 object-contain shrink-0"
          />
        )}
        <div className="text-left text-xs text-[#475569] space-y-0.5">
          <p>التاريخ: {formattedDateAr}</p>
          <p>العام الدراسي: {state.profile.academicYear}</p>
          <p className="font-bold text-[#0F2A6B]">محضر رقم: ({meetingNumber || '1'})</p>
        </div>
      </div>

      {/* Heading */}
      <div className="text-center space-y-1">
        <h2 className="font-editorial text-xl font-extrabold text-[#0F2A6B]">
          محضر {title}
        </h2>
        <p className="text-xs text-[#475569]">{timeAndPlace}</p>
      </div>

      {/* Metadata Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div>
          <span className="text-[#475569] block text-[10px]">رئيس الاجتماع</span>
          <strong className="text-[#0F172A]">{chairperson || state.profile.principalName}</strong>
        </div>
        <div>
          <span className="text-[#475569] block text-[10px]">مقرر الاجتماع</span>
          <strong className="text-[#0F172A]">
            {secretary || state.profile.excellenceCoordinator}
          </strong>
        </div>
        <div>
          <span className="text-[#475569] block text-[10px]">عدد الحضور</span>
          <strong className="font-mono text-[#1D4ED8]">{attendeeList.length} عضو</strong>
        </div>
      </div>

      {/* Intro */}
      <p className="text-xs leading-relaxed text-[#0F172A]">
        الحمد لله رب العالمين، والصلاة والسلام على أشرف الأنبياء والمرسلين، أما بعد: فقد عُقد بحمد
        الله {title} رقم ({meetingNumber || '1'}) في {state.profile.schoolName} بتاريخ{' '}
        {formattedDateAr}، وذلك لمناقشة المحاور التالية:
      </p>

      {/* Agenda */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold text-[#0F2A6B] border-r-4 border-[#1D4ED8] pr-2.5">
          أولاً: جدول الأعمال (المحاور)
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed pr-2">
          {agendaItems.filter((x) => x.trim()).map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ol>
      </div>

      {/* Recommendations */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold text-[#0F2A6B] border-r-4 border-[#0D9488] pr-2.5">
          ثانياً: القرارات والتوصيات
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed pr-2">
          {recommendations.filter((x) => x.trim()).map((rec, idx) => (
            <li key={idx}>{rec}</li>
          ))}
        </ol>
      </div>

      {/* Attendees Signature Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold text-[#0F2A6B] border-r-4 border-[#1D4ED8] pr-2.5">
          ثالثاً: أسماء وتوقيعات الأعضاء الحاضرين
        </h3>
        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <table className="w-full text-right border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#0F2A6B] text-white">
                <th className="py-2 px-2 text-center w-9 border-l border-white/15">م</th>
                <th className="py-2 px-3 border-l border-white/15">اسم العضو</th>
                <th className="py-2 px-2.5 w-32 border-l border-white/15">الصفة / التخصص</th>
                <th className="py-2 px-3 text-center w-36">التوقيع</th>
              </tr>
            </thead>
            <tbody>
              {attendeeList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    اختر الأعضاء الحاضرين من القائمة لظهور جدول التوقيعات هنا.
                  </td>
                </tr>
              ) : (
                attendeeList.map((att, idx) => (
                  <tr
                    key={`${att.name}-${idx}`}
                    className={`border-b border-slate-200 break-inside-avoid ${
                      idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                    }`}
                  >
                    <td className="py-2.5 px-2 text-center font-mono border-l border-slate-200">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-semibold border-l border-slate-200">
                      {att.name}
                    </td>
                    <td className="py-2.5 px-2.5 text-slate-600 border-l border-slate-200">
                      {att.role}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-300" />
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Approval Signatures (NO gray boxes under names) */}
      <div className="pt-8 flex items-start justify-between gap-8 break-inside-avoid">
        <div className="text-center space-y-1.5 text-xs min-w-[180px]">
          <p className="font-bold text-[#475569]">مقرر الاجتماع</p>
          <p className="font-bold text-sm text-[#0F172A]">
            {secretary || state.profile.excellenceCoordinator}
          </p>
        </div>
        <div className="text-center space-y-1.5 text-xs min-w-[180px]">
          <p className="font-bold text-[#475569]">رئيس الاجتماع (مدير المدرسة)</p>
          <p className="font-bold text-sm text-[#0F172A]">
            {chairperson || state.profile.principalName}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Controls */}
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/8 dark:border-white/10">
            <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                مولّد محضر اجتماع فريق التقويم الذاتي
              </h3>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                طباعة رسمية (A4) بالكليشة وحفظ تلقائي كشاهد في الإدارة المدرسية
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                رقم الاجتماع
              </label>
              <input
                type="text"
                value={meetingNumber}
                onChange={(e) => setMeetingNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                تاريخ الاجتماع
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
              عنوان الاجتماع
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs glass-input rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
              الوقت والمكان
            </label>
            <input
              type="text"
              value={timeAndPlace}
              onChange={(e) => setTimeAndPlace(e.target.value)}
              className="w-full px-3 py-2 text-xs glass-input rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                رئيس الاجتماع
              </label>
              <input
                type="text"
                value={chairperson}
                onChange={(e) => setChairperson(e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                مقرر الاجتماع
              </label>
              <input
                type="text"
                value={secretary}
                onChange={(e) => setSecretary(e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl"
              />
            </div>
          </div>

          {/* Attendees Multi-Picker */}
          <div className="space-y-2 p-3.5 rounded-2xl glass-subtle">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                الأعضاء الحاضرون ({attendeeList.length})
              </span>
              <button
                type="button"
                onClick={openAttendeePicker}
                className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                اختيار من المعلمين
              </button>
            </div>
            <input
              type="text"
              value={extraAttendeeText}
              onChange={(e) => setExtraAttendeeText(e.target.value)}
              placeholder="أسماء إضافية (اختياري، افصل بفاصلة)..."
              className="w-full px-3 py-1.5 text-[11px] glass-input rounded-xl"
            />
          </div>

          {/* Agenda Items */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              جدول الأعمال ({agendaItems.length})
            </label>
            <div className="space-y-1.5">
              {agendaItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={item}
                    onChange={(e) =>
                      setAgendaItems((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    className="flex-1 px-3 py-1.5 text-xs glass-input rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setAgendaItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newAgenda}
                  onChange={(e) => setNewAgenda(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddAgenda();
                    }
                  }}
                  placeholder="أضف محوراً جديداً..."
                  className="flex-1 px-3 py-1.5 text-xs glass-input rounded-xl"
                />
                <button
                  type="button"
                  onClick={handleAddAgenda}
                  className="btn-glass-secondary px-2.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              القرارات والتوصيات ({recommendations.length})
            </label>
            <div className="space-y-1.5">
              {recommendations.map((rec, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={rec}
                    onChange={(e) =>
                      setRecommendations((prev) =>
                        prev.map((v, i) => (i === idx ? e.target.value : v))
                      )
                    }
                    className="flex-1 px-3 py-1.5 text-xs glass-input rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setRecommendations((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newRecommendation}
                  onChange={(e) => setNewRecommendation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddRecommendation();
                    }
                  }}
                  placeholder="أضف قراراً أو توصية جديدة..."
                  className="flex-1 px-3 py-1.5 text-xs glass-input rounded-xl"
                />
                <button
                  type="button"
                  onClick={handleAddRecommendation}
                  className="btn-glass-secondary px-2.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handlePrintMinutes}
              className="btn-glass-primary w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              طباعة المحضر الرسمي (A4 بالكليشة)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveAsEvidence}
                className="btn-glass-gold py-2.5 px-3 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                حفظ كشاهد معتمد
              </button>
              <button
                type="button"
                onClick={handleSaveToArchive}
                className="btn-glass-secondary py-2.5 px-3 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                حفظ في الأرشيف
              </button>
            </div>
          </div>
        </div>

        {/* Live A4 Preview */}
        <div className="lg:col-span-7 bg-white text-[#0F172A] rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-9">
          {renderOfficialSheet()}
        </div>
      </div>

      {/* Saved Meetings Archive */}
      {savedMinutes.length > 0 && (
        <div className="glass-panel rounded-3xl p-6 space-y-3">
          <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            أرشيف محاضر اجتماعات الفريق ({savedMinutes.length})
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedMinutes.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-2xl glass-subtle flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    محضر ({rec.meetingNumber}): {rec.title}
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    التاريخ: <span className="font-mono">{rec.date}</span> · الحضور:{' '}
                    <span className="font-mono">{rec.attendeeNames.length}</span> · التوصيات:{' '}
                    <span className="font-mono">{rec.recommendations.length}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLoadArchived(rec)}
                    className="btn-glass-secondary px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer"
                  >
                    عرض وطباعة
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteArchived(rec.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Teacher Attendees Picker Modal (centered in viewport via createPortal) */}
      {pickerOpen &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPickerOpen(false)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 space-y-4 shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/10 shrink-0">
                <div>
                  <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    محضر اجتماع فريق التقويم الذاتي
                  </p>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    اختر الأعضاء الحاضرين من قائمة المعلمين
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-xs shrink-0">
                <span className="text-[#475569] dark:text-[#94A3B8]">
                  المحددون: <strong className="font-mono">{pickerDraftIds.length}</strong>
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPickerDraftIds(state.teachers.map((t) => t.id))}
                    className="text-[#1D4ED8] dark:text-[#38BDF8] font-semibold hover:underline cursor-pointer"
                  >
                    تحديد الكل
                  </button>
                  {pickerDraftIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPickerDraftIds([])}
                      className="text-rose-600 font-semibold hover:underline cursor-pointer"
                    >
                      مسح
                    </button>
                  )}
                </div>
              </div>

              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="ابحث باسم المعلم أو التخصص..."
                  className="w-full pr-9 pl-3 py-2 text-xs glass-input rounded-xl"
                />
              </div>

              <div className="flex-1 min-h-0 max-h-72 overflow-y-auto space-y-1.5 pl-1">
                {filteredPickerTeachers.map((teacher) => {
                  const checked = pickerDraftIds.includes(teacher.id);
                  return (
                    <button
                      key={teacher.id}
                      type="button"
                      onClick={() => togglePickerTeacher(teacher.id)}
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

              <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="btn-glass-secondary px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttendeeTeacherIds(pickerDraftIds);
                    setPickerOpen(false);
                  }}
                  className="btn-glass-primary px-5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  اعتماد الحضور ({pickerDraftIds.length})
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Official A4 Print Portal */}
      {showPrint &&
        createPortal(
          <div
            dir="rtl"
            className="meeting-minutes-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-6 overflow-y-auto"
          >
            <div className="max-w-4xl mx-auto">{renderOfficialSheet()}</div>
          </div>,
          document.body
        )}
    </div>
  );
};
