import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { getEvidenceReviewStatus, usePortal } from '../context/PortalContext';
import { ImprovementPlanItem, ImprovementPlanStatus } from '../types/portal';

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
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [status, setStatus] = useState<ImprovementPlanStatus>('قيد التنفيذ');
  const [showPrint, setShowPrint] = useState(false);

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
    const newItem: ImprovementPlanItem = {
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      indicatorId,
      domainId: ind?.domainId || state.domains[0]?.id || 'dom-1',
      goal: goal.trim(),
      actionStep: actionStep.trim(),
      responsible: responsible.trim() || state.profile.excellenceCoordinator || state.profile.principalName,
      targetDate: targetDate || new Date().toISOString().slice(0, 10),
      status,
      createdAt: new Date().toISOString(),
    };
    updateReadiness({
      improvementPlan: [newItem, ...planItems],
    });
    setGoal('');
    setActionStep('');
    onNotify('تمت إضافة البند إلى خطة التحسين المدرسية بنجاح.');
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

          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              المسؤول عن التنفيذ
            </label>
            <input
              type="text"
              list="improvement-responsible-list"
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              placeholder="اختر معلماً أو اكتب الاسم..."
              className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl"
            />
            <datalist id="improvement-responsible-list">
              <option value={state.profile.principalName} />
              {state.profile.excellenceCoordinator && (
                <option value={state.profile.excellenceCoordinator} />
              )}
              {state.teachers.map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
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

          <div className="md:col-span-3 space-y-1.5">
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
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl glass-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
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
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      الهدف: {item.goal}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                      الإجراء: {item.actionStep}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569] dark:text-[#94A3B8] pt-0.5">
                      <span>
                        المسؤول: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{item.responsible}</strong>
                      </span>
                      <span className="font-mono">تاريخ التنفيذ: {item.targetDate}</span>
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
              );
            })}
          </div>
        )}
      </div>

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
                  <div className="w-40 h-px bg-slate-400 mx-auto pt-7" />
                </div>
                <div className="text-center space-y-1.5 text-xs min-w-[180px]">
                  <p className="font-bold text-[#475569]">مدير المدرسة</p>
                  <p className="font-bold text-sm">{state.profile.principalName}</p>
                  <div className="w-40 h-px bg-slate-400 mx-auto pt-7" />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
