import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lightbulb,
  PlusCircle,
  Printer,
  Search,
  Target,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getEvidenceReviewStatus, usePortal } from '../context/PortalContext';
import { ImprovementPlanView } from './ImprovementPlanView';
import { PerformanceSimulatorView } from './PerformanceSimulatorView';

interface GapAssignmentsViewProps {
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

type GapFilter = 'all' | 'empty' | 'pending' | 'approved' | 'assigned';

export const GapAssignmentsView: React.FC<GapAssignmentsViewProps> = ({ onNotify }) => {
  const {
    state,
    indicatorsWithMeta,
    initiativesWithMeta,
    updateIndicatorAssignments,
    updateInitiativeAssignments,
  } = usePortal();

  const [section, setSection] = useState<'indicators' | 'initiatives' | 'plan' | 'simulator'>(
    'indicators'
  );
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [gapFilter, setGapFilter] = useState<GapFilter>('all');
  const [search, setSearch] = useState('');
  const [planPreselectIndicatorId, setPlanPreselectIndicatorId] = useState<string | undefined>(
    undefined
  );
  const [showPrintGapReport, setShowPrintGapReport] = useState(false);

  const handleOpenInPlan = (indicatorId: string) => {
    setPlanPreselectIndicatorId(indicatorId);
    setSection('plan');
  };

  const handlePrintGapReport = () => {
    setShowPrintGapReport(true);
    document.body.classList.add('printing-gap-report');
    const cleanup = () => {
      document.body.classList.remove('printing-gap-report');
      setShowPrintGapReport(false);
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

  // Multi-teacher picker modal state
  const [pickerTarget, setPickerTarget] = useState<
    | { kind: 'indicator'; id: string; title: string; subtitle: string }
    | { kind: 'initiative'; id: string; title: string; subtitle: string }
    | null
  >(null);
  const [pickerSelectedIds, setPickerSelectedIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');

  const teacherMap = useMemo(
    () => new Map(state.teachers.map((t) => [t.id, t])),
    [state.teachers]
  );

  // Enrich each indicator with gap status
  const enrichedIndicators = useMemo(() => {
    return indicatorsWithMeta.map((ind) => {
      const approvedCount = ind.evidences.filter(
        (ev) => getEvidenceReviewStatus(ev) === 'معتمد'
      ).length;
      const totalCount = ind.evidences.length;
      const gapStatus: 'approved' | 'pending' | 'empty' =
        approvedCount > 0 ? 'approved' : totalCount > 0 ? 'pending' : 'empty';
      const assignedIds = (ind.assignedTeacherIds || []).filter((id) => teacherMap.has(id));
      return {
        ...ind,
        approvedCount,
        totalCount,
        gapStatus,
        assignedIds,
      };
    });
  }, [indicatorsWithMeta, teacherMap]);

  const gapStats = useMemo(() => {
    const total = enrichedIndicators.length;
    const approved = enrichedIndicators.filter((i) => i.gapStatus === 'approved').length;
    const pending = enrichedIndicators.filter((i) => i.gapStatus === 'pending').length;
    const empty = enrichedIndicators.filter((i) => i.gapStatus === 'empty').length;
    const assignedCount = enrichedIndicators.filter((i) => i.assignedIds.length > 0).length;
    const readinessPct = total > 0 ? Math.round((approved / total) * 100) : 0;
    return { total, approved, pending, empty, assignedCount, readinessPct };
  }, [enrichedIndicators]);

  const domainGapSummaries = useMemo(() => {
    return state.domains.map((dom) => {
      const list = enrichedIndicators.filter((i) => i.domainId === dom.id);
      const approved = list.filter((i) => i.gapStatus === 'approved').length;
      const empty = list.filter((i) => i.gapStatus === 'empty').length;
      const pct = list.length > 0 ? Math.round((approved / list.length) * 100) : 0;
      return {
        domain: dom,
        total: list.length,
        approved,
        empty,
        pct,
      };
    });
  }, [state.domains, enrichedIndicators]);

  const filteredIndicators = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedIndicators.filter((ind) => {
      if (domainFilter !== 'all' && ind.domainId !== domainFilter) return false;
      if (gapFilter === 'empty' && ind.gapStatus !== 'empty') return false;
      if (gapFilter === 'pending' && ind.gapStatus !== 'pending') return false;
      if (gapFilter === 'approved' && ind.gapStatus !== 'approved') return false;
      if (gapFilter === 'assigned' && ind.assignedIds.length === 0) return false;
      if (!q) return true;
      const teacherNames = ind.assignedIds
        .map((id) => teacherMap.get(id)?.name || '')
        .join(' ')
        .toLowerCase();
      return (
        ind.code.toLowerCase().includes(q) ||
        ind.officialText.toLowerCase().includes(q) ||
        ind.domainName.toLowerCase().includes(q) ||
        teacherNames.includes(q)
      );
    });
  }, [enrichedIndicators, domainFilter, gapFilter, search, teacherMap]);

  const filteredInitiatives = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initiativesWithMeta
      .map((init) => ({
        ...init,
        assignedIds: (init.assignedTeacherIds || []).filter((id) => teacherMap.has(id)),
      }))
      .filter((init) => {
        if (domainFilter !== 'all' && init.domainId !== domainFilter) return false;
        if (!q) return true;
        const teacherNames = init.assignedIds
          .map((id) => teacherMap.get(id)?.name || '')
          .join(' ')
          .toLowerCase();
        return (
          init.title.toLowerCase().includes(q) ||
          init.domainName.toLowerCase().includes(q) ||
          teacherNames.includes(q)
        );
      });
  }, [initiativesWithMeta, domainFilter, search, teacherMap]);

  const openPickerForIndicator = (ind: (typeof enrichedIndicators)[number]) => {
    setPickerTarget({
      kind: 'indicator',
      id: ind.id,
      title: `[${ind.code}] ${ind.officialText}`,
      subtitle: `${ind.domainName} · ${ind.standardName}`,
    });
    setPickerSelectedIds(ind.assignedIds);
    setPickerSearch('');
  };

  const openPickerForInitiative = (init: (typeof filteredInitiatives)[number]) => {
    setPickerTarget({
      kind: 'initiative',
      id: init.id,
      title: init.title,
      subtitle: init.domainName,
    });
    setPickerSelectedIds(init.assignedIds);
    setPickerSearch('');
  };

  const toggleTeacherInPicker = (teacherId: string) => {
    setPickerSelectedIds((prev) =>
      prev.includes(teacherId) ? prev.filter((id) => id !== teacherId) : [...prev, teacherId]
    );
  };

  const handleSaveAssignment = () => {
    if (!pickerTarget) return;
    if (pickerTarget.kind === 'indicator') {
      updateIndicatorAssignments(pickerTarget.id, pickerSelectedIds);
      onNotify(
        pickerSelectedIds.length === 0
          ? 'تم تعيين المؤشر إلى الوضع الافتراضي (الكل — متاح لجميع المعلمين).'
          : `تم إسناد المؤشر إلى ${pickerSelectedIds.length} معلم بنجاح.`
      );
    } else {
      updateInitiativeAssignments(pickerTarget.id, pickerSelectedIds);
      onNotify(
        pickerSelectedIds.length === 0
          ? 'تم تعيين المبادرة إلى الوضع الافتراضي (الكل — متاحة لجميع المعلمين).'
          : `تم إسناد المبادرة إلى ${pickerSelectedIds.length} معلم بنجاح.`
      );
    }
    setPickerTarget(null);
  };

  const filteredPickerTeachers = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return state.teachers;
    return state.teachers.filter(
      (t) => t.name.toLowerCase().includes(q) || t.specialty.toLowerCase().includes(q)
    );
  }, [state.teachers, pickerSearch]);

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold">
              <Target className="w-3.5 h-3.5" />
              توزيع المهام وسد الفجوات
            </div>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              مصفوفة الفجوات وإسناد المؤشرات والمبادرات للمعلمين
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              ارصد المؤشرات الفارغة فوراً وأسند كل مؤشر أو مبادرة لمعلم واحد أو أكثر — والوضع الافتراضي «الكل» متاح لجميع المعلمين.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintGapReport}
              className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة كشف الفجوات والمهام (A4)
            </button>
          </div>
        </div>

        {/* 4 Unified Sub-Module Tabs */}
        <div className="overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl glass-subtle text-xs font-semibold min-w-max">
            <button
              type="button"
              onClick={() => setSection('indicators')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl cursor-pointer transition-all ${
                section === 'indicators'
                  ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              فجوات وإسناد المؤشرات ({gapStats.total})
            </button>
            <button
              type="button"
              onClick={() => setSection('initiatives')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl cursor-pointer transition-all ${
                section === 'initiatives'
                  ? 'bg-white dark:bg-[#172554] text-[#0D9488] dark:text-[#2DD4BF] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              إسناد المبادرات ({initiativesWithMeta.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('plan')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl cursor-pointer transition-all ${
                section === 'plan'
                  ? 'bg-white dark:bg-[#172554] text-[#0D9488] dark:text-[#2DD4BF] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              خطة التحسين المدرسية ({(state.readiness?.improvementPlan || []).length})
            </button>
            <button
              type="button"
              onClick={() => setSection('simulator')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl cursor-pointer transition-all ${
                section === 'simulator'
                  ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              محاكي مستوى الأداء المدرسي
            </button>
          </div>
        </div>

        {/* 4 Gap Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>مؤشرات مكتملة ومعتمدة</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-mono text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {gapStats.approved}{' '}
              <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                ({gapStats.readinessPct}%)
              </span>
            </p>
          </div>

          <div className="p-4 rounded-2xl glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>قيد المراجعة / تحسين</span>
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="font-mono text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
              {gapStats.pending}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] space-y-1">
            <div className="flex items-center justify-between text-xs text-rose-700 dark:text-rose-300 font-semibold">
              <span>فجوات فارغة (بلا شواهد)</span>
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
            <p className="font-mono text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums">
              {gapStats.empty}
            </p>
          </div>

          <div className="p-4 rounded-2xl glass-subtle space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>مؤشرات مسندة لمعلمين</span>
              <UserCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
            </div>
            <p className="font-mono text-2xl font-extrabold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
              {gapStats.assignedCount}
            </p>
          </div>
        </div>

        {/* Per-Domain Gap Progress Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {domainGapSummaries.map(({ domain, total, approved, empty, pct }) => {
            const active = domainFilter === domain.id;
            return (
              <button
                key={domain.id}
                type="button"
                onClick={() => setDomainFilter(active ? 'all' : domain.id)}
                className={`text-right p-4 rounded-2xl transition-all cursor-pointer space-y-2.5 border ${
                  active
                    ? 'bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 border-[#1D4ED8] dark:border-[#38BDF8] shadow-xs'
                    : 'glass-subtle border-transparent hover:border-[#1D4ED8]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {domain.name}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                    {pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#1D4ED8] to-[#0D9488] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  <span>
                    معتمد: <strong className="font-mono">{approved}</strong> / {total}
                  </span>
                  {empty > 0 ? (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      {empty} فجوة
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      مكتمل ✓
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar (for Indicators & Initiatives) */}
      {(section === 'indicators' || section === 'initiatives') && (
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {section === 'indicators' && (
            <div className="flex flex-wrap items-center gap-1 p-1 glass-subtle rounded-xl text-xs font-semibold">
              {(
                [
                  ['all', 'الكل'],
                  ['empty', `فجوات فارغة (${gapStats.empty})`],
                  ['pending', `قيد المراجعة (${gapStats.pending})`],
                  ['approved', `معتمدة (${gapStats.approved})`],
                  ['assigned', `المسندة (${gapStats.assignedCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGapFilter(key)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap ${
                    gapFilter === key
                      ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {domainFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setDomainFilter('all')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#38BDF8] cursor-pointer"
            >
              إلغاء تصفية المجال
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#475569] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برمز المؤشر أو النص أو اسم المعلم..."
            className="w-full pr-9 pl-3 py-2 text-xs glass-input rounded-xl"
          />
        </div>
      </div>
      )}

      {/* SECTION 1: INDICATORS GAP MATRIX & ASSIGNMENTS */}
      {section === 'indicators' && (
        <div className="space-y-3">
          {filteredIndicators.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
              لا توجد مؤشرات مطابقة للتصفية الحالية.
            </div>
          ) : (
            filteredIndicators.map((ind) => (
              <div
                key={ind.id}
                className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono text-xs font-bold">
                      {ind.code}
                    </span>
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                      {ind.domainName} · {ind.standardName}
                    </span>
                    {ind.gapStatus === 'approved' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        معتمد ({ind.approvedCount} شاهد)
                      </span>
                    ) : ind.gapStatus === 'pending' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                        <Clock className="w-3 h-3" />
                        قيد المراجعة ({ind.totalCount} شاهد)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/12 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        فجوة — بلا شواهد
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    {ind.officialText}
                  </p>

                  {/* Assigned Teachers Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                      المسند إليه:
                    </span>
                    {ind.assignedIds.length === 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-[#94A3B8] text-[11px] font-semibold">
                        <Users className="w-3 h-3" />
                        الكل (افتراضي — جميع المعلمين)
                      </span>
                    ) : (
                      ind.assignedIds.map((tid) => {
                        const teacher = teacherMap.get(tid);
                        if (!teacher) return null;
                        return (
                          <span
                            key={tid}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[11px] font-bold"
                          >
                            {teacher.name}
                            <button
                              type="button"
                              onClick={() =>
                                updateIndicatorAssignments(
                                  ind.id,
                                  ind.assignedIds.filter((x) => x !== tid)
                                )
                              }
                              className="hover:text-rose-600 cursor-pointer"
                              title="إزالة الإسناد عن هذا المعلم"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {ind.gapStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleOpenInPlan(ind.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer whitespace-nowrap"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      خطة تحسين
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openPickerForIndicator(ind)}
                    className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {ind.assignedIds.length === 0 ? 'إسناد لمعلمين' : 'تعديل الإسناد'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 2: INITIATIVES ASSIGNMENTS */}
      {section === 'initiatives' && (
        <div className="space-y-3">
          {filteredInitiatives.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
              لا توجد مبادرات مدرسية مطابقة.
            </div>
          ) : (
            filteredInitiatives.map((init) => (
              <div
                key={init.id}
                className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold">
                      {init.domainName}
                    </span>
                    <span className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      الشواهد المرفوعة: {init.evidences.length}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {init.title}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2">
                    {init.subtitle || init.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                      المسند إليه:
                    </span>
                    {init.assignedIds.length === 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-[#94A3B8] text-[11px] font-semibold">
                        <Users className="w-3 h-3" />
                        الكل (افتراضي — جميع المعلمين)
                      </span>
                    ) : (
                      init.assignedIds.map((tid) => {
                        const teacher = teacherMap.get(tid);
                        if (!teacher) return null;
                        return (
                          <span
                            key={tid}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] text-[11px] font-bold"
                          >
                            {teacher.name}
                            <button
                              type="button"
                              onClick={() =>
                                updateInitiativeAssignments(
                                  init.id,
                                  init.assignedIds.filter((x) => x !== tid)
                                )
                              }
                              className="hover:text-rose-600 cursor-pointer"
                              title="إزالة الإسناد عن هذا المعلم"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openPickerForInitiative(init)}
                    className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {init.assignedIds.length === 0 ? 'إسناد لمعلمين' : 'تعديل الإسناد'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 3: IMPROVEMENT PLAN GENERATOR */}
      {section === 'plan' && (
        <ImprovementPlanView
          onNotify={onNotify}
          preselectedIndicatorId={planPreselectIndicatorId}
        />
      )}

      {/* SECTION 4: PERFORMANCE SIMULATOR */}
      {section === 'simulator' && (
        <PerformanceSimulatorView
          onNotify={onNotify}
          onAddIndicatorToPlan={handleOpenInPlan}
        />
      )}

      {/* OFFICIAL A4 PRINT PORTAL: GAP MATRIX & TASK ASSIGNMENTS */}
      {showPrintGapReport &&
        createPortal(
          <div
            dir="rtl"
            className="gap-report-print-portal fixed inset-0 z-50 bg-white text-[#0F172A] p-6 overflow-y-auto"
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
                  كشف مصفوفة الفجوات وتوزيع مهام المؤشرات والمبادرات
                </h1>
                <p className="text-xs text-[#475569]">
                  حالة توثيق مؤشرات التقويم المدرسي وتكليفات منسوبي المدرسة
                </p>
              </div>

              {/* Compact 4-Card Summary */}
              <div className="grid grid-cols-4 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50">
                  <p className="text-[10px] font-semibold text-emerald-700">مؤشرات معتمدة</p>
                  <p className="font-mono text-lg font-extrabold text-emerald-700">
                    {gapStats.approved} ({gapStats.readinessPct}%)
                  </p>
                </div>
                <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50">
                  <p className="text-[10px] font-semibold text-amber-700">قيد المراجعة</p>
                  <p className="font-mono text-lg font-extrabold text-amber-700">
                    {gapStats.pending}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50">
                  <p className="text-[10px] font-semibold text-rose-700">فجوات بلا شواهد</p>
                  <p className="font-mono text-lg font-extrabold text-rose-700">
                    {gapStats.empty}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl border border-blue-200 bg-blue-50">
                  <p className="text-[10px] font-semibold text-[#1E40AF]">مؤشرات مسندة</p>
                  <p className="font-mono text-lg font-extrabold text-[#1D4ED8]">
                    {gapStats.assignedCount} / {gapStats.total}
                  </p>
                </div>
              </div>

              {/* Indicators Gap & Assignments Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-right border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#0F2A6B] text-white">
                      <th className="py-2 px-2 text-center w-16 border-l border-white/15">الرمز</th>
                      <th className="py-2 px-2.5 w-28 border-l border-white/15">المجال</th>
                      <th className="py-2 px-3 border-l border-white/15">نص المؤشر</th>
                      <th className="py-2 px-2 text-center w-24 border-l border-white/15">الحالة</th>
                      <th className="py-2 px-2.5 w-40">المعلمون المسندون</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrichedIndicators.map((ind, idx) => {
                      const assignedNames =
                        ind.assignedIds.length === 0
                          ? 'الكل (افتراضي)'
                          : ind.assignedIds
                              .map((id) => teacherMap.get(id)?.name)
                              .filter(Boolean)
                              .join('، ');
                      return (
                        <tr
                          key={ind.id}
                          className={`border-b border-slate-200 break-inside-avoid ${
                            idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                          }`}
                        >
                          <td className="py-1.5 px-2 text-center font-mono font-bold text-[#1D4ED8] border-l border-slate-200">
                            {ind.code}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-600 border-l border-slate-200">
                            {ind.domainName}
                          </td>
                          <td className="py-1.5 px-3 font-medium border-l border-slate-200">
                            {ind.officialText}
                          </td>
                          <td className="py-1.5 px-2 text-center font-bold border-l border-slate-200">
                            {ind.gapStatus === 'approved' ? (
                              <span className="text-emerald-700">معتمد ({ind.approvedCount})</span>
                            ) : ind.gapStatus === 'pending' ? (
                              <span className="text-amber-700">قيد المراجعة ({ind.totalCount})</span>
                            ) : (
                              <span className="text-rose-700">فجوة</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 font-semibold text-[#0F172A]">
                            {assignedNames}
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

      {/* MULTI-TEACHER ASSIGNMENT PICKER MODAL (rendered in document.body so it stays centered in viewport) */}
      {pickerTarget &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPickerTarget(null)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 space-y-4 shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/10 shrink-0">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                    {pickerTarget.kind === 'indicator' ? 'إسناد مؤشر تقويم' : 'إسناد مبادرة مدرسية'}
                  </p>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                    {pickerTarget.title}
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {pickerTarget.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerTarget(null)}
                  className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Mode: All vs Specific */}
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  {pickerSelectedIds.length === 0
                    ? 'الحالة الحالية: الكل (متاح لجميع المعلمين)'
                    : `تم تحديد ${pickerSelectedIds.length} معلم`}
                </span>
                {pickerSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerSelectedIds([])}
                    className="text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    إعادة للوضع الافتراضي (الكل)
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
                  لا يوجد معلمون مسجلون حالياً. أضف المعلمين أولاً من تبويب «المعلمون».
                </div>
              ) : (
                <div className="flex-1 min-h-0 max-h-72 overflow-y-auto space-y-1.5 pl-1">
                  {filteredPickerTeachers.map((teacher) => {
                    const checked = pickerSelectedIds.includes(teacher.id);
                    return (
                      <button
                        key={teacher.id}
                        type="button"
                        onClick={() => toggleTeacherInPicker(teacher.id)}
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
                  onClick={() => setPickerTarget(null)}
                  className="btn-glass-secondary px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSaveAssignment}
                  className="btn-glass-primary px-5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  حفظ الإسناد
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
