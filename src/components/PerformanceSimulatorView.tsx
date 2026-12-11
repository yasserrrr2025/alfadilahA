import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  Award,
  PlusCircle,
  Printer,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { getEvidenceReviewStatus, usePortal } from '../context/PortalContext';
import { EvaluationTier } from '../types/portal';

interface PerformanceSimulatorViewProps {
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
  onAddIndicatorToPlan?: (indicatorId: string) => void;
}

const SCORE_LEVELS: { value: 1 | 2 | 3 | 4; label: EvaluationTier; color: string }[] = [
  { value: 1, label: 'التهيئة', color: 'bg-rose-600 text-white border-rose-600' },
  { value: 2, label: 'الانطلاق', color: 'bg-amber-500 text-white border-amber-500' },
  { value: 3, label: 'التقدم', color: 'bg-[#0D9488] text-white border-[#0D9488]' },
  { value: 4, label: 'التميز', color: 'bg-[#1D4ED8] text-white border-[#1D4ED8]' },
];

export function getTierFromPercentage(pct: number): {
  tier: EvaluationTier;
  badgeClass: string;
  hex: string;
} {
  if (pct >= 90) {
    return {
      tier: 'التميز',
      badgeClass: 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#38BDF8] border-[#1D4ED8]/30',
      hex: '#1D4ED8',
    };
  }
  if (pct >= 75) {
    return {
      tier: 'التقدم',
      badgeClass: 'bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488]/30',
      hex: '#0D9488',
    };
  }
  if (pct >= 50) {
    return {
      tier: 'الانطلاق',
      badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
      hex: '#D97706',
    };
  }
  return {
    tier: 'التهيئة',
    badgeClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
    hex: '#E11D48',
  };
}

export const PerformanceSimulatorView: React.FC<PerformanceSimulatorViewProps> = ({
  onNotify,
  onAddIndicatorToPlan,
}) => {
  const { state, indicatorsWithMeta, updateReadiness } = usePortal();
  const [activeDomainId, setActiveDomainId] = useState<string>(state.domains[0]?.id || 'all');
  const [showPrint, setShowPrint] = useState(false);

  const scores = state.readiness?.selfEvalScores || {};

  const setIndicatorScore = (indicatorId: string, val: 1 | 2 | 3 | 4) => {
    updateReadiness({
      selfEvalScores: {
        ...scores,
        [indicatorId]: val,
      },
    });
  };

  const handleAutoEstimateFromEvidences = () => {
    const next: Record<string, 1 | 2 | 3 | 4> = {};
    indicatorsWithMeta.forEach((ind) => {
      const approved = ind.evidences.filter((e) => getEvidenceReviewStatus(e) === 'معتمد').length;
      const total = ind.evidences.length;
      if (approved >= 2) next[ind.id] = 4;
      else if (approved === 1) next[ind.id] = 3;
      else if (total >= 1) next[ind.id] = 2;
      else next[ind.id] = 1;
    });
    updateReadiness({ selfEvalScores: next });
    onNotify('تم تقدير درجات جميع المؤشرات تلقائياً بناءً على الشواهد المعتمدة الحالية — يمكنك تعديل أي مؤشر يدوياً.');
  };

  const handleResetScores = () => {
    updateReadiness({ selfEvalScores: {} });
    onNotify('تم تصفير درجات محاكي التقويم الذاتي.');
  };

  const domainResults = useMemo(() => {
    return state.domains.map((dom) => {
      const inds = indicatorsWithMeta.filter((i) => i.domainId === dom.id);
      const scoredInds = inds.filter((i) => scores[i.id] !== undefined);
      const sum = scoredInds.reduce((acc, i) => acc + (scores[i.id] || 0), 0);
      const pct =
        scoredInds.length > 0 ? Math.round((sum / (scoredInds.length * 4)) * 100) : 0;
      return {
        domain: dom,
        totalIndicators: inds.length,
        scoredCount: scoredInds.length,
        pct,
        tierInfo: getTierFromPercentage(pct),
      };
    });
  }, [state.domains, indicatorsWithMeta, scores]);

  const overallResult = useMemo(() => {
    const scoredAll = indicatorsWithMeta.filter((i) => scores[i.id] !== undefined);
    const sum = scoredAll.reduce((acc, i) => acc + (scores[i.id] || 0), 0);
    const pct =
      scoredAll.length > 0 ? Math.round((sum / (scoredAll.length * 4)) * 100) : 0;
    const weakCount = scoredAll.filter((i) => (scores[i.id] || 0) <= 2).length;
    return {
      total: indicatorsWithMeta.length,
      scoredCount: scoredAll.length,
      pct,
      weakCount,
      tierInfo: getTierFromPercentage(pct),
    };
  }, [indicatorsWithMeta, scores]);

  const radarData = useMemo(
    () =>
      domainResults.map((d) => ({
        subject: d.domain.shortName || d.domain.name,
        score: d.pct,
        fullMark: 100,
      })),
    [domainResults]
  );

  const visibleIndicators = useMemo(() => {
    if (activeDomainId === 'all') return indicatorsWithMeta;
    return indicatorsWithMeta.filter((i) => i.domainId === activeDomainId);
  }, [indicatorsWithMeta, activeDomainId]);

  const handlePrintReport = () => {
    setShowPrint(true);
    document.body.classList.add('printing-simulator-report');
    const cleanup = () => {
      document.body.classList.remove('printing-simulator-report');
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
      {/* Top Action & Overview Card */}
      <div className="glass-panel rounded-3xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/8 dark:border-white/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              سلم هيئة تقويم التعليم والتدريب (1 – 4)
            </div>
            <h3 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              محاكي مستوى الأداء المدرسي والتقويم الذاتي
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              قيّم كل مؤشر من 1 إلى 4 لحساب النسبة المتوقعة لكل مجال والمستوى العام للمدرسة مع مخطط راداري قابل للطباعة الرسمية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoEstimateFromEvidences}
              className="btn-glass-gold inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              تقدير تلقائي حسب الشواهد
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة التقرير الرسمي (A4)
            </button>
            {overallResult.scoredCount > 0 && (
              <button
                type="button"
                onClick={handleResetScores}
                className="btn-glass-secondary inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 rounded-xl cursor-pointer"
                title="تصفير الدرجات"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                تصفير
              </button>
            )}
          </div>
        </div>

        {/* Overall Tier + Radar Chart Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Overall Score & Domain Breakdown */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-gradient-to-l from-[#1D4ED8] to-[#0F2A6B] text-white flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#5EEAD4] font-semibold">
                  مستوى الأداء المدرسي المتوقع
                </p>
                <div className="flex items-baseline gap-3">
                  <span className="font-editorial text-3xl sm:text-4xl font-extrabold">
                    {overallResult.scoredCount > 0 ? overallResult.tierInfo.tier : 'بانتظار التقييم'}
                  </span>
                  <span className="font-mono text-2xl font-bold text-[#93C5FD] tabular-nums">
                    {overallResult.pct}%
                  </span>
                </div>
                <p className="text-[11px] text-white/80">
                  تم تقييم {overallResult.scoredCount} من أصل {overallResult.total} مؤشر ·{' '}
                  {overallResult.weakCount > 0
                    ? `${overallResult.weakCount} مؤشر يحتاج خطة تحسين (درجة 1 أو 2)`
                    : 'لا توجد مؤشرات ضعيفة مرصودة'}
                </p>
              </div>
              <TrendingUp className="w-10 h-10 text-white/30 shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {domainResults.map(({ domain, totalIndicators, scoredCount, pct, tierInfo }) => (
                <div key={domain.id} className="p-4 rounded-2xl glass-subtle space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      {domain.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierInfo.badgeClass}`}
                    >
                      {scoredCount > 0 ? tierInfo.tier : '—'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: tierInfo.hex }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    <span>
                      تم تقييم {scoredCount} / {totalIndicators}
                    </span>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                      {pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Radar Chart */}
          <div className="lg:col-span-5 p-4 rounded-2xl glass-subtle space-y-2">
            <p className="text-xs font-bold text-center text-[#0F172A] dark:text-[#F1F5F9]">
              المخطط الراداري لتوازن مجالات التقويم
            </p>
            <div className="h-[260px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                  <PolarGrid stroke="#94A3B8" strokeOpacity={0.3} />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: '#94A3B8', fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [`${val}%`, 'النسبة المتوقعة']}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F1F5F9',
                      direction: 'rtl',
                    }}
                  />
                  <Radar
                    name="أداء المدرسة"
                    dataKey="score"
                    stroke="#1D4ED8"
                    strokeWidth={2.5}
                    fill="#1D4ED8"
                    fillOpacity={0.28}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Rubric Scoring List */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 glass-subtle rounded-xl text-xs font-semibold">
            {state.domains.map((dom) => (
              <button
                key={dom.id}
                type="button"
                onClick={() => setActiveDomainId(dom.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap ${
                  activeDomainId === dom.id
                    ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {dom.shortName || dom.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveDomainId('all')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap ${
                activeDomainId === 'all'
                  ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              جميع المجالات ({indicatorsWithMeta.length})
            </button>
          </div>
          <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
            1 = التهيئة · 2 = الانطلاق · 3 = التقدم · 4 = التميز
          </div>
        </div>

        <div className="space-y-2.5">
          {visibleIndicators.map((ind) => {
            const current = scores[ind.id];
            return (
              <div
                key={ind.id}
                className="p-4 rounded-2xl glass-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                      {ind.code}
                    </span>
                    <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      {ind.standardName} · الشواهد المعتمدة:{' '}
                      <strong className="font-mono">
                        {ind.evidences.filter((e) => getEvidenceReviewStatus(e) === 'معتمد').length}
                      </strong>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    {ind.officialText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1">
                    {SCORE_LEVELS.map((lvl) => {
                      const active = current === lvl.value;
                      return (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() => setIndicatorScore(ind.id, lvl.value)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                            active
                              ? lvl.color
                              : 'bg-white/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-[#475569] dark:text-[#94A3B8] hover:border-[#1D4ED8]/40'
                          }`}
                        >
                          {lvl.value} · {lvl.label}
                        </button>
                      );
                    })}
                  </div>

                  {onAddIndicatorToPlan && current && current <= 2 && (
                    <button
                      type="button"
                      onClick={() => onAddIndicatorToPlan(ind.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-rose-500/12 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      title="إدراج هذا المؤشر في خطة التحسين المدرسية"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      خطة تحسين
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Official A4 Print Portal */}
      {showPrint &&
        createPortal(
          <div
            dir="rtl"
            className="simulator-report-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-6 overflow-y-auto"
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
                  تقرير محاكاة مستوى الأداء المدرسي والتقويم الذاتي
                </h1>
                <p className="text-xs text-[#475569]">
                  وفق معايير ومؤشرات هيئة تقويم التعليم والتدريب (التميز · التقدم · الانطلاق · التهيئة)
                </p>
              </div>

              {/* Overall Result Banner */}
              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl border-2 border-[#1D4ED8] bg-blue-50/70">
                  <p className="text-[10px] font-semibold text-[#1E40AF]">المستوى العام المتوقع</p>
                  <p className="text-lg font-extrabold text-[#1D4ED8] mt-0.5">
                    {overallResult.scoredCount > 0 ? overallResult.tierInfo.tier : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <p className="text-[10px] font-semibold text-[#475569]">النسبة العامة</p>
                  <p className="font-mono text-lg font-extrabold text-[#0F172A] mt-0.5">
                    {overallResult.pct}%
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <p className="text-[10px] font-semibold text-[#475569]">المؤشرات المقيّمة</p>
                  <p className="font-mono text-lg font-extrabold text-[#0F172A] mt-0.5">
                    {overallResult.scoredCount} / {overallResult.total}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/70">
                  <p className="text-[10px] font-semibold text-rose-700">مؤشرات تحتاج تحسين</p>
                  <p className="font-mono text-lg font-extrabold text-rose-700 mt-0.5">
                    {overallResult.weakCount}
                  </p>
                </div>
              </div>

              {/* Domain Results Summary Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0F2A6B] text-white">
                      <th className="py-2 px-3 font-bold border-l border-white/15">مجال التقويم</th>
                      <th className="py-2 px-2.5 font-bold text-center w-24 border-l border-white/15">
                        المقيّم / الكلي
                      </th>
                      <th className="py-2 px-3 font-bold w-48 border-l border-white/15">
                        مؤشر التوازن
                      </th>
                      <th className="py-2 px-2.5 font-bold text-center w-20 border-l border-white/15">
                        النسبة
                      </th>
                      <th className="py-2 px-2.5 font-bold text-center w-24">المستوى</th>
                    </tr>
                  </thead>
                  <tbody>
                    {domainResults.map(({ domain, totalIndicators, scoredCount, pct, tierInfo }, i) => (
                      <tr
                        key={domain.id}
                        className={`border-b border-slate-200 ${i % 2 === 1 ? 'bg-slate-50' : 'bg-white'}`}
                      >
                        <td className="py-2 px-3 font-bold border-l border-slate-200">{domain.name}</td>
                        <td className="py-2 px-2.5 text-center font-mono border-l border-slate-200">
                          {scoredCount} / {totalIndicators}
                        </td>
                        <td className="py-2 px-3 border-l border-slate-200">
                          <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: tierInfo.hex }}
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold border-l border-slate-200">
                          {pct}%
                        </td>
                        <td
                          className="py-2 px-2.5 text-center font-bold"
                          style={{ color: tierInfo.hex }}
                        >
                          {scoredCount > 0 ? tierInfo.tier : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Detailed Indicators Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-right border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="py-2 px-2 text-center w-16 border-l border-white/15">الرمز</th>
                      <th className="py-2 px-2.5 border-l border-white/15">المجال</th>
                      <th className="py-2 px-3 border-l border-white/15">نص المؤشر</th>
                      <th className="py-2 px-2 text-center w-16 border-l border-white/15">الدرجة</th>
                      <th className="py-2 px-2 text-center w-20">المستوى</th>
                    </tr>
                  </thead>
                  <tbody>
                    {indicatorsWithMeta.map((ind, idx) => {
                      const val = scores[ind.id];
                      const lvl = SCORE_LEVELS.find((l) => l.value === val);
                      return (
                        <tr
                          key={ind.id}
                          className={`border-b border-slate-200 break-inside-avoid ${
                            idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                          }`}
                        >
                          <td className="py-1.5 px-2 text-center font-mono font-bold border-l border-slate-200">
                            {ind.code}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-600 border-l border-slate-200">
                            {ind.domainName}
                          </td>
                          <td className="py-1.5 px-3 font-medium border-l border-slate-200">
                            {ind.officialText}
                          </td>
                          <td className="py-1.5 px-2 text-center font-mono font-bold border-l border-slate-200">
                            {val ? `${val} / 4` : '—'}
                          </td>
                          <td className="py-1.5 px-2 text-center font-bold">
                            {lvl ? lvl.label : 'غير مقيّم'}
                          </td>
                        </tr>
                      );
                    })}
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
