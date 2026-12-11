import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileCheck2,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { getEvidenceReviewStatus, usePortal } from '../context/PortalContext';
import { EvidenceItem, ImprovementPlanItem, ImprovementPlanStatus } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';

interface ImprovementPlanViewProps {
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
  preselectedIndicatorId?: string;
}

const STATUS_OPTIONS: ImprovementPlanStatus[] = ['لم يبدأ', 'قيد التنفيذ', 'مكتمل'];

export const ImprovementPlanView: React.FC<ImprovementPlanViewProps> = ({
  onNotify,
  preselectedIndicatorId,
}) => {
  const { state, indicatorsWithMeta, updateReadiness, addEvidence } = usePortal();

  const planItems = state.readiness?.improvementPlan || [];
  const selfScores = state.readiness?.selfEvalScores || {};

  // Sort indicators: empty gaps & weak self-eval scores first
  const sortedIndicators = useMemo(() => {
    return [...indicatorsWithMeta]
      .map((ind) => {
        const isGap = ind.evidences.length === 0;
        const score = selfScores[ind.id];
        const isWeak = typeof score === 'number' && score <= 2;
        return { ...ind, isGap, isWeak, selfScore: score };
      })
      .sort((a, b) => {
        const aPri = (a.isGap ? 2 : 0) + (a.isWeak ? 1 : 0);
        const bPri = (b.isGap ? 2 : 0) + (b.isWeak ? 1 : 0);
        return bPri - aPri;
      });
  }, [indicatorsWithMeta, selfScores]);

  const [indicatorId, setIndicatorId] = useState<string>(
    preselectedIndicatorId || sortedIndicators[0]?.id || ''
  );
  const [goal, setGoal] = useState('');
  const [actionStep, setActionStep] = useState('');
  const [responsible, setResponsible] = useState('');
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [pickerMode, setPickerMode] = useState<'new' | string | null>(null);
  const [pickerDraftIds, setPickerDraftIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [status, setStatus] = useState<ImprovementPlanStatus>('قيد التنفيذ');
  const [showPrint, setShowPrint] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);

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

  const openTeacherPickerForNew = () => {
    setPickerMode('new');
    setPickerDraftIds(selectedTeacherIds);
    setPickerSearch('');
  };

  const openTeacherPickerForItem = (item: ImprovementPlanItem) => {
    setPickerMode(item.id);
    setPickerDraftIds((item.responsibleTeacherIds || []).filter((id) => teacherMap.has(id)));
    setPickerSearch('');
  };

  const togglePickerTeacher = (tid: string) => {
    setPickerDraftIds((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]
    );
  };

  const savePickerSelection = () => {
    if (!pickerMode) return;
    const uniqueIds = Array.from(new Set(pickerDraftIds));
    if (pickerMode === 'new') {
      setSelectedTeacherIds(uniqueIds);
    } else {
      const names = uniqueIds
        .map((id) => teacherMap.get(id)?.name)
        .filter(Boolean)
        .join('، ');
      updateReadiness({
        improvementPlan: planItems.map((item) =>
          item.id === pickerMode
            ? {
                ...item,
                responsibleTeacherIds: uniqueIds,
                responsible:
                  names ||
                  item.responsible ||
                  state.profile.excellenceCoordinator ||
                  state.profile.principalName,
              }
            : item
        ),
      });
      onNotify(
        uniqueIds.length > 0
          ? `تم تحديث المعلمين المسؤولين عن التنفيذ (${uniqueIds.length} معلم).`
          : 'تم تحديث المسؤول عن التنفيذ.'
      );
    }
    setPickerMode(null);
  };

  useEffect(() => {
    if (preselectedIndicatorId) {
      setIndicatorId(preselectedIndicatorId);
    }
  }, [preselectedIndicatorId]);

  const indicatorMap = useMemo(
    () => new Map(indicatorsWithMeta.map((i) => [i.id, i])),
    [indicatorsWithMeta]
  );

  const planStats = useMemo(() => {
    const total = planItems.length;
    const done = planItems.filter((i) => i.status === 'مكتمل').length;
    const inProgress = planItems.filter((i) => i.status === 'قيد التنفيذ').length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, inProgress, pct };
  }, [planItems]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!indicatorId || !goal.trim() || !actionStep.trim()) {
      onNotify('يرجى اختيار المؤشر وكتابة الهدف والإجراء التحسيني.', 'err');
      return;
    }
    const ind = indicatorMap.get(indicatorId);
    const chosenNames = selectedTeacherIds
      .map((id) => teacherMap.get(id)?.name)
      .filter(Boolean) as string[];
    const extraNote = responsible.trim();
    const combinedResponsible =
      [...chosenNames, ...(extraNote && !chosenNames.includes(extraNote) ? [extraNote] : [])].join(
        '، '
      ) ||
      state.profile.excellenceCoordinator ||
      state.profile.principalName;

    const newItem: ImprovementPlanItem = {
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      indicatorId,
      domainId: ind?.domainId || state.domains[0]?.id || 'dom-1',
      goal: goal.trim(),
      actionStep: actionStep.trim(),
      responsible: combinedResponsible,
      responsibleTeacherIds: selectedTeacherIds,
      targetDate: targetDate || new Date().toISOString().slice(0, 10),
      status,
      createdAt: new Date().toISOString(),
    };
    updateReadiness({
      improvementPlan: [newItem, ...planItems],
    });
    setGoal('');
    setActionStep('');
    setResponsible('');
    setSelectedTeacherIds([]);
    onNotify(
      selectedTeacherIds.length > 0
        ? `تمت إضافة البند وإسناده إلى ${selectedTeacherIds.length} معلم — سيظهر لهم تنبيه وعدّاد تنازلي في بوابة المعلم.`
        : 'تمت إضافة البند إلى خطة التحسين المدرسية بنجاح.'
    );
  };

  const handleCycleStatus = (itemId: string, nextStatus: ImprovementPlanStatus) => {
    updateReadiness({
      improvementPlan: planItems.map((item) =>
        item.id === itemId ? { ...item, status: nextStatus } : item
      ),
    });
  };

  const handleDeleteItem = (itemId: string) => {
    updateReadiness({
      improvementPlan: planItems.filter((item) => item.id !== itemId),
    });
    onNotify('تم حذف البند من خطة التحسين.');
  };

  const handleSavePlanAsEvidence = () => {
    if (planItems.length === 0) {
      onNotify('أضف بنداً واحداً على الأقل في خطة التحسين قبل حفظها كشاهد.', 'err');
      return;
    }
    // Find Domain 1 (الإدارة المدرسية) planning/improvement indicator
    const domain1Indicators = indicatorsWithMeta.filter(
      (i) => i.domainId === (state.domains[0]?.id || 'dom-1')
    );
    const targetInd =
      domain1Indicators.find(
        (i) => i.officialText.includes('تحسين') || i.officialText.includes('خطة')
      ) ||
      domain1Indicators[0] ||
      indicatorsWithMeta[0];

    if (!targetInd) {
      onNotify('تعذر العثور على مؤشر مناسب في مجال الإدارة المدرسية.', 'err');
      return;
    }

    const highlights = planItems.slice(0, 6).map((item) => {
      const ind = indicatorMap.get(item.indicatorId);
      return `[${ind?.code || 'مؤشر'}] ${item.goal} — الإجراء: ${item.actionStep} (المسؤول: ${item.responsible} · الحالة: ${item.status})`;
    });

    addEvidence({
      targetKind: 'indicator',
      indicatorId: targetInd.id,
      title: `خطة التحسين والتطوير المدرسية (${state.profile.academicYear}) — ${planItems.length} إجراءات`,
      summary: `خطة تحسين مدرسية معتمدة ومرتبطة بمصفوفة الفجوات، تضم ${planItems.length} إجراءً تحسينياً بنسبة إنجاز حالية ${planStats.pct}% (${planStats.done} مكتمل، ${planStats.inProgress} قيد التنفيذ).`,
      type: 'وثيقة رسمية',
      programName: 'خطة التحسين والتطوير المدرسية',
      teacherName: state.profile.principalName,
      executingEntity: `إدارة المدرسة وفريق التميز — ${state.profile.schoolName}`,
      executionDate: new Date().toISOString().slice(0, 10),
      publishStatus: 'منشور',
      reviewStatus: 'معتمد',
      fileName: `خطة-التحسين-المدرسية-${state.profile.academicYear}.pdf`,
      fileType: 'PDF',
      fileSize: 'وثيقة رقمية',
      highlights,
      metricsSnapshot: [
        { label: 'إجمالي الإجراءات', value: String(planStats.total) },
        { label: 'نسبة الإنجاز', value: `${planStats.pct}%` },
        { label: 'المكتمل', value: String(planStats.done) },
      ],
    });
    onNotify(
      `تم حفظ خطة التحسين المدرسية تلقائياً كشاهد معتمد في مجال الإدارة المدرسية (المؤشر ${targetInd.code})!`
    );
  };

  const handlePrintPlan = () => {
    setShowPrint(true);
    document.body.classList.add('printing-improvement-plan');
    const cleanup = () => {
      document.body.classList.remove('printing-improvement-plan');
      setShowPrint(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const todayAr = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/8 dark:border-white/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold">
              <ClipboardList className="w-3.5 h-3.5" />
              مرتبط مباشرة بمصفوفة الفجوات والتقويم الذاتي
            </div>
            <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              مولّد خطة التحسين والتطوير المدرسية (A4)
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              ابنِ خطة تحسين لمعالجة المؤشرات الفارغة أو الضعيفة، واطبعها بالكليشة الرسمية أو احفظها مباشرة كشاهد معتمد في مجال الإدارة المدرسية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSavePlanAsEvidence}
              className="btn-glass-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              حفظ كشاهد في الإدارة المدرسية
            </button>
            <button
              type="button"
              onClick={handlePrintPlan}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة الخطة الرسمية (A4)
            </button>
          </div>
        </div>

        {/* Add New Plan Item Form */}
        <form onSubmit={handleAddItem} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-12 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              المؤشر المستهدف (تظهر الفجوات والمؤشرات الضعيفة أولاً) *
            </label>
            <select
              value={indicatorId}
              onChange={(e) => setIndicatorId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
            >
              {sortedIndicators.map((ind) => {
                const tag = ind.isGap
                  ? '⚠️ [فجوة - بلا شواهد] '
                  : ind.isWeak
                    ? `⚡ [درجة ${ind.selfScore}/4] `
                    : '';
                const approved = ind.evidences.filter(
                  (e) => getEvidenceReviewStatus(e) === 'معتمد'
                ).length;
                return (
                  <option key={ind.id} value={ind.id}>
                    {tag}[{ind.code}] {ind.officialText} ({approved} معتمد)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-6 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              الهدف التحسيني *
            </label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="مثال: رفع نسبة توثيق الخطط العلاجية والإثرائية إلى 100%"
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
              required
            />
          </div>

          <div className="md:col-span-6 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              الإجراء التحسيني المقترح *
            </label>
            <input
              type="text"
              value={actionStep}
              onChange={(e) => setActionStep(e.target.value)}
              placeholder="مثال: عقد ورشة عمل للمعلمين وإسناد المؤشر مع متابعة أسبوعية"
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
              required
            />
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              المسؤولون عن التنفيذ (معلم واحد أو أكثر)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openTeacherPickerForNew}
                className="btn-glass-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {selectedTeacherIds.length === 0
                  ? 'اختيار معلم أو أكثر'
                  : `تم اختيار ${selectedTeacherIds.length} معلم`}
              </button>
              <input
                type="text"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                placeholder="أو اسم جهة إضافية (اختياري)..."
                className="flex-1 min-w-[140px] px-3 py-2 text-xs glass-input rounded-xl"
              />
            </div>
            {selectedTeacherIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedTeacherIds.map((tid) => {
                  const t = teacherMap.get(tid);
                  if (!t) return null;
                  return (
                    <span
                      key={tid}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold"
                    >
                      {t.name}
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTeacherIds((prev) => prev.filter((id) => id !== tid))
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

          <div className="md:col-span-3 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              تاريخ التنفيذ المستهدف
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-mono glass-input rounded-xl"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              حالة الإنجاز
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ImprovementPlanStatus)}
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              className="btn-glass-primary w-full py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة للخطة
            </button>
          </div>
        </form>
      </div>

      {/* Plan Items List */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/10">
          <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            بنود خطة التحسين المدرسية ({planStats.total})
          </h4>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              مكتمل: {planStats.done}
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-bold">
              قيد التنفيذ: {planStats.inProgress}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#38BDF8] font-mono font-bold">
              نسبة الإنجاز: {planStats.pct}%
            </span>
          </div>
        </div>

        {planItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
            لم تُضف أي بنود في خطة التحسين بعد. اختر مؤشراً من الأعلى وأضف الهدف والإجراء التحسيني لبناء خطتك الرسمية.
          </div>
        ) : (
          <div className="space-y-3">
            {planItems.map((item, idx) => {
              const ind = indicatorMap.get(item.indicatorId);
              const linkedEvidences = state.evidences.filter(
                (ev) =>
                  ev.improvementPlanItemId === item.id ||
                  (ev.programName === 'خطة التحسين والتطوير المدرسية' &&
                    ev.indicatorId === item.indicatorId &&
                    ev.teacherId)
              );
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl glass-subtle space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#475569]">
                        #{idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                        {ind?.code || 'مؤشر'}
                      </span>
                      <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        {ind?.domainName || 'الإدارة المدرسية'}
                      </span>
                      {linkedEvidences.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                          <FileCheck2 className="w-3 h-3" />
                          تم رفع {linkedEvidences.length}{' '}
                          {linkedEvidences.length === 1 ? 'شاهد تنفيذ' : 'شواهد تنفيذ'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      الهدف: {item.goal}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                      الإجراء: {item.actionStep}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569] dark:text-[#94A3B8] pt-0.5">
                      <span>
                        المسؤولون:{' '}
                        <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                          {item.responsible}
                        </strong>
                      </span>
                      <span className="font-mono">تاريخ التنفيذ: {item.targetDate}</span>
                      <button
                        type="button"
                        onClick={() => openTeacherPickerForItem(item)}
                        className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#38BDF8] font-semibold hover:underline cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3" />
                        تعديل المعلمين
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-black/8 dark:border-white/10">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleCycleStatus(item.id, opt)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                            item.status === opt
                              ? opt === 'مكتمل'
                                ? 'bg-emerald-600 text-white'
                                : opt === 'قيد التنفيذ'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-slate-600 text-white'
                              : 'text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                      title="حذف البند"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  </div>

                  {/* Linked Teacher Evidences Preview Strip */}
                  {linkedEvidences.length > 0 && (
                    <div className="pt-2.5 border-t border-black/8 dark:border-white/10 space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                        شواهد التنفيذ المرفوعة من المعلمين ({linkedEvidences.length}):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {linkedEvidences.map((ev) => {
                          const rStatus = getEvidenceReviewStatus(ev);
                          return (
                            <div
                              key={ev.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-900/60 border border-black/6 dark:border-white/10"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                                  {ev.title}
                                </p>
                                <p className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                                  {ev.teacherName} · {ev.executionDate} ·{' '}
                                  <span
                                    className={
                                      rStatus === 'معتمد'
                                        ? 'text-emerald-600 font-bold'
                                        : 'text-amber-600 font-bold'
                                    }
                                  >
                                    {rStatus}
                                  </span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPreviewEvidence(ev)}
                                className="btn-glass-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-lg cursor-pointer shrink-0"
                              >
                                <Eye className="w-3 h-3" />
                                معاينة
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-Teacher Picker Modal (rendered in document.body so it stays centered in viewport) */}
      {pickerMode &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPickerMode(null)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 space-y-4 shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/10 shrink-0">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    خطة التحسين والتطوير المدرسية
                  </p>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    اختر المعلمين المسؤولين عن تنفيذ الإجراء (معلم واحد أو أكثر)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerMode(null)}
                  className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8] shrink-0">
                <span>
                  {pickerDraftIds.length === 0
                    ? 'لم يتم تحديد معلمين بعد'
                    : `تم تحديد ${pickerDraftIds.length} معلم`}
                </span>
                {pickerDraftIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerDraftIds([])}
                    className="text-[#1D4ED8] dark:text-[#38BDF8] font-semibold hover:underline cursor-pointer"
                  >
                    مسح التحديد
                  </button>
                )}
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

              {state.teachers.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                  لا يوجد معلمون مسجلون حالياً.
                </div>
              ) : (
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
              )}

              <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPickerMode(null)}
                  className="btn-glass-secondary px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={savePickerSelection}
                  className="btn-glass-primary px-5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  اعتماد الاختيار
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={previewEvidence ? indicatorMap.get(previewEvidence.indicatorId) : undefined}
        onClose={() => setPreviewEvidence(null)}
      />

      {/* Official A4 Print Portal for Improvement Plan */}
      {showPrint &&
        createPortal(
          <div
            dir="rtl"
            className="improvement-plan-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-6 overflow-y-auto"
          >
            <div className="max-w-4xl mx-auto space-y-6">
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
                  <p>التاريخ: {todayAr}</p>
                  <p>العام الدراسي: {state.profile.academicYear}</p>
                </div>
              </div>

              <div className="text-center space-y-1">
                <h1 className="font-editorial text-2xl font-extrabold text-[#0F2A6B]">
                  خطة التحسين والتطوير المدرسية
                </h1>
                <p className="text-xs text-[#475569]">
                  خطة إجرائية لمعالجة فجوات مؤشرات التقويم المدرسي ورفع مستوى الأداء المؤسسي
                </p>
              </div>

              {/* Compact Summary Strip */}
              <div className="grid grid-cols-4 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <p className="text-[10px] font-semibold text-[#475569]">إجمالي الإجراءات</p>
                  <p className="font-mono text-lg font-extrabold">{planStats.total}</p>
                </div>
                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50">
                  <p className="text-[10px] font-semibold text-emerald-700">مكتمل</p>
                  <p className="font-mono text-lg font-extrabold text-emerald-700">{planStats.done}</p>
                </div>
                <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50">
                  <p className="text-[10px] font-semibold text-amber-700">قيد التنفيذ</p>
                  <p className="font-mono text-lg font-extrabold text-amber-700">
                    {planStats.inProgress}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl border border-blue-200 bg-blue-50">
                  <p className="text-[10px] font-semibold text-[#1E40AF]">نسبة الإنجاز</p>
                  <p className="font-mono text-lg font-extrabold text-[#1D4ED8]">{planStats.pct}%</p>
                </div>
              </div>

              {/* Full-Width Official Plan Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-right border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#0F2A6B] text-white">
                      <th className="py-2.5 px-2 text-center w-8 border-l border-white/15">م</th>
                      <th className="py-2.5 px-2 text-center w-16 border-l border-white/15">المؤشر</th>
                      <th className="py-2.5 px-2.5 border-l border-white/15">الهدف التحسيني</th>
                      <th className="py-2.5 px-2.5 border-l border-white/15">الإجراء التحسيني</th>
                      <th className="py-2.5 px-2 w-24 border-l border-white/15">المسؤول</th>
                      <th className="py-2.5 px-2 text-center w-20 border-l border-white/15">التاريخ</th>
                      <th className="py-2.5 px-2 text-center w-20">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {planItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          لا توجد إجراءات مسجلة في خطة التحسين.
                        </td>
                      </tr>
                    ) : (
                      planItems.map((item, idx) => {
                        const ind = indicatorMap.get(item.indicatorId);
                        return (
                          <tr
                            key={item.id}
                            className={`border-b border-slate-200 break-inside-avoid ${
                              idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                            }`}
                          >
                            <td className="py-2 px-2 text-center font-mono border-l border-slate-200">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold text-[#1D4ED8] border-l border-slate-200">
                              {ind?.code || '—'}
                            </td>
                            <td className="py-2 px-2.5 font-semibold border-l border-slate-200">
                              {item.goal}
                            </td>
                            <td className="py-2 px-2.5 text-slate-700 border-l border-slate-200">
                              {item.actionStep}
                            </td>
                            <td className="py-2 px-2 font-medium border-l border-slate-200">
                              {item.responsible}
                            </td>
                            <td className="py-2 px-2 text-center font-mono border-l border-slate-200">
                              {item.targetDate}
                            </td>
                            <td className="py-2 px-2 text-center font-bold">
                              {item.status === 'مكتمل' ? (
                                <span className="text-emerald-700 inline-flex items-center gap-0.5">
                                  <CheckCircle2 className="w-3 h-3" /> مكتمل
                                </span>
                              ) : item.status === 'قيد التنفيذ' ? (
                                <span className="text-amber-700 inline-flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" /> قيد التنفيذ
                                </span>
                              ) : (
                                <span className="text-slate-600">لم يبدأ</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Official Signatures */}
              <div className="pt-8 flex items-start justify-between gap-8 break-inside-avoid">
                <div className="text-center space-y-1.5 text-xs min-w-[180px]">
                  <p className="font-bold text-[#475569]">منسق التميز والجودة</p>
                  <p className="font-bold text-sm">
                    {state.profile.excellenceCoordinator || '........................'}
                  </p>
                </div>
                <div className="text-center space-y-1.5 text-xs min-w-[180px]">
                  <p className="font-bold text-[#475569]">مدير المدرسة</p>
                  <p className="font-bold text-sm">{state.profile.principalName}</p>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
