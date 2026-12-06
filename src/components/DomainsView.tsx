import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface DomainsViewProps {
  selectedDomainId?: string;
  onNavigate: (route: PortalRoute) => void;
}

export const DomainsView: React.FC<DomainsViewProps> = ({ selectedDomainId, onNavigate }) => {
  const { state, summary, indicatorsWithMeta } = usePortal();
  const [activeDomainId, setActiveDomainId] = useState<string>(selectedDomainId || 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'complete' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  React.useEffect(() => {
    if (selectedDomainId) {
      setActiveDomainId(selectedDomainId);
    }
  }, [selectedDomainId]);

  const activeDomainMetric = useMemo(
    () => summary.domainMetrics.find((dm) => dm.domain.id === activeDomainId),
    [summary.domainMetrics, activeDomainId]
  );

  const visibleStandards = useMemo(() => {
    const q = searchQuery.trim();
    const standards = state.standards.filter(
      (s) => activeDomainId === 'all' || s.domainId === activeDomainId
    );

    return standards
      .map((std) => {
        const domain = state.domains.find((d) => d.id === std.domainId);
        const stdIndicators = indicatorsWithMeta.filter((ind) => {
          if (ind.standardId !== std.id) return false;
          if (statusFilter === 'complete' && !ind.isComplete) return false;
          if (statusFilter === 'pending' && ind.isComplete) return false;
          if (
            q &&
            !ind.officialText.includes(q) &&
            !ind.code.includes(q) &&
            !ind.criteriaDescription.includes(q) &&
            !std.name.includes(q)
          ) {
            return false;
          }
          return true;
        });
        const allStdIndicators = indicatorsWithMeta.filter((i) => i.standardId === std.id);
        const completedCount = allStdIndicators.filter((i) => i.isComplete).length;
        const completionPct =
          allStdIndicators.length > 0
            ? Math.round((completedCount / allStdIndicators.length) * 100)
            : 0;

        return {
          standard: std,
          domain,
          indicators: stdIndicators,
          completionPct,
          totalEvidences: allStdIndicators.reduce((acc, i) => acc + i.publishedCount, 0),
        };
      })
      .filter((group) => group.indicators.length > 0);
  }, [state, activeDomainId, statusFilter, searchQuery, indicatorsWithMeta]);

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-10 pb-20">
      <div className="glass-panel rounded-3xl p-7 md:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
            مصفوفة المعايير والمؤشرات المعتمدة · {state.profile.schoolName}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
            {activeDomainMetric
              ? `${activeDomainMetric.domain.orderLabel}: ${activeDomainMetric.domain.name}`
              : 'مجالات التقويم المدرسي ومؤشرات الأداء'}
          </h1>
          <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
            {activeDomainMetric
              ? activeDomainMetric.domain.description
              : 'اختر أي مؤشر رسمي لفتح ملف إنجازه المستقل، استعراض الشواهد المرفوعة من المعلمين، أو رفع شاهد جديد.'}
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 text-sm">
          <div>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">نسبة الاستيفاء</p>
            <p className="font-mono text-2xl font-bold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
              {activeDomainMetric ? activeDomainMetric.completionRate : summary.completionRate}%
            </p>
          </div>
          <div className="h-10 w-px bg-black/10 dark:bg-white/15" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المؤشرات المكتملة</p>
            <p className="font-mono text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1] tabular-nums">
              {activeDomainMetric
                ? `${activeDomainMetric.completedIndicators}/${activeDomainMetric.indicatorsCount}`
                : `${summary.completedIndicators}/${summary.indicatorsCount}`}
            </p>
          </div>
        </div>
      </div>

      {/* Domain Tabs & Filter Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 glass-subtle rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveDomainId('all')}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeDomainId === 'all'
                ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
            }`}
          >
            جميع المجالات ({summary.indicatorsCount})
          </button>
          {summary.domainMetrics.map((dm) => (
            <button
              key={dm.domain.id}
              type="button"
              onClick={() => setActiveDomainId(dm.domain.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeDomainId === dm.domain.id
                  ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                  : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
              }`}
            >
              {dm.domain.code}. {dm.domain.shortName} ({dm.completedIndicators}/{dm.indicatorsCount})
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#4B5D57] dark:text-[#9CB0A9] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في نص المؤشر أو رمزه أو المعيار..."
              className="glass-input w-full pr-10 pl-4 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
            />
          </div>

          <div
            role="group"
            aria-label="تصفية حسب حالة الإنجاز"
            className="flex items-center gap-1 p-1 glass-subtle rounded-xl self-start"
          >
            {[
              { id: 'all', label: 'كافة الحالات' },
              { id: 'complete', label: `مكتمل (${summary.completedIndicators})` },
              { id: 'pending', label: `يحتاج شواهد (${summary.pendingIndicators})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as 'all' | 'complete' | 'pending')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visibleStandards.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center space-y-3">
          <p className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
            لا توجد مؤشرات مطابقة لمعايير التصفية الحالية
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveDomainId('all');
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="btn-glass-primary px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleStandards.map(({ standard, domain, indicators, completionPct, totalEvidences }) => (
            <section key={standard.id} className="glass-panel rounded-2xl overflow-hidden">
              <div className="px-6 py-5 bg-white/40 dark:bg-white/[0.03] border-b border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                    <span className="font-mono font-semibold text-[#B58732] dark:text-[#E5C17A] tabular-nums">
                      معيار {standard.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{domain?.name}</span>
                  </div>
                  <h2 className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                    {standard.name}
                  </h2>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                    {standard.description}
                  </p>
                </div>
                <div className="text-right sm:text-left shrink-0 space-y-0.5">
                  <p className="font-mono text-xl font-bold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
                    {completionPct}%
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
                    {totalEvidences} شاهد مرفوع
                  </p>
                </div>
              </div>

              <div className="divide-y divide-black/6 dark:divide-white/8">
                {indicators.map((ind) => (
                  <div
                    key={ind.id}
                    onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                    className="px-6 py-5 hover:bg-white/50 dark:hover:bg-white/[0.04] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-mono font-semibold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
                          {ind.code}
                        </span>
                        <span aria-hidden="true" className="text-black/20 dark:text-white/20">
                          /
                        </span>
                        {ind.isComplete ? (
                          <span className="inline-flex items-center gap-1 text-[#0B5D44] dark:text-[#34D399] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            مكتمل التوثيق
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FBBF24] font-semibold">
                            <Clock className="w-3.5 h-3.5" />
                            بانتظار رفع الشواهد
                          </span>
                        )}
                        <span aria-hidden="true" className="text-black/20 dark:text-white/20">
                          ·
                        </span>
                        <span className="text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
                          {ind.lastUpdated}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-bold text-[#101A17] dark:text-[#EDF4F1] group-hover:text-[#0B5D44] dark:group-hover:text-[#34D399] transition-colors leading-snug">
                        {ind.officialText}
                      </h3>
                      <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed line-clamp-2 max-w-3xl">
                        {ind.criteriaDescription}
                      </p>
                    </div>

                    <div className="flex items-center justify-between lg:justify-end gap-6 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-black/8 dark:border-white/10">
                      <div className="text-right lg:text-center">
                        <p className="font-mono text-base font-bold text-[#101A17] dark:text-[#EDF4F1] tabular-nums">
                          {ind.publishedCount}
                        </p>
                        <p className="text-[11px] text-[#4B5D57] dark:text-[#9CB0A9]">شواهد</p>
                      </div>
                      <span className="btn-glass-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl group-hover:bg-[#0B5D44] group-hover:text-white group-hover:border-[#0B5D44] transition-colors whitespace-nowrap">
                        ملف الإنجاز
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
