import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface InitiativesViewProps {
  selectedInitiativeId?: string;
  onNavigate: (route: PortalRoute) => void;
}

export const InitiativesView: React.FC<InitiativesViewProps> = ({
  selectedInitiativeId,
  onNavigate,
}) => {
  const { state } = usePortal();
  const published = state.initiatives.filter((i) => i.published);

  const selected = selectedInitiativeId
    ? published.find((i) => i.id === selectedInitiativeId)
    : null;

  if (selected) {
    const domain = state.domains.find((d) => d.id === selected.domainId);
    return (
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-8 pb-20">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'initiatives' })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#0B5D44] dark:hover:text-[#34D399] cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى كافة المبادرات
        </button>

        <article className="glass-panel rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-7 md:p-10 space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
                  مبادرة مدرسية نوعية · {domain?.name} · {selected.academicYear}
                </p>
                <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1] leading-snug">
                  {selected.title}
                </h1>
                <p className="text-base text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                  {selected.subtitle}
                </p>
                <p className="text-[15px] text-[#101A17]/90 dark:text-[#E2ECE8] leading-relaxed pt-2">
                  {selected.description}
                </p>
              </div>

              <div className="pt-6 border-t border-black/8 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المؤشر الكمي للأثر</p>
                  <p className="font-mono text-3xl font-bold text-[#0B5D44] dark:text-[#34D399] tabular-nums mt-1">
                    {selected.impactMetricValue}
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] mt-0.5">
                    {selected.impactMetricLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">أبرز المخرجات والأثر</p>
                  <p className="text-sm font-medium text-[#101A17] dark:text-[#EDF4F1] mt-1 leading-relaxed">
                    {selected.measurableImpact}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-black/5 dark:bg-white/5 border-t lg:border-t-0 lg:border-r border-black/8 dark:border-white/10 min-h-[280px]">
              {selected.imageUrl ? (
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0B5D44] to-[#063426] p-10 flex flex-col justify-between text-white">
                  <span className="text-xs text-[#E5C98B]">{domain?.name}</span>
                  <div className="space-y-2">
                    <p className="font-mono text-5xl font-bold tabular-nums">
                      {selected.impactMetricValue}
                    </p>
                    <p className="text-sm text-white/85">{selected.impactMetricLabel}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-7 md:p-10 border-t border-black/8 dark:border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white/35 dark:bg-white/[0.02]">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                أهداف المبادرة
              </h2>
              <ul className="space-y-3 text-sm text-[#101A17]/90 dark:text-[#E2ECE8]">
                {selected.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[#B58732] dark:text-[#E5C17A] tabular-nums mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <dl className="lg:col-span-5 space-y-4 text-sm glass-subtle rounded-2xl p-6">
              <h3 className="text-sm font-bold text-[#101A17] dark:text-[#EDF4F1] pb-3 border-b border-black/8 dark:border-white/10">
                بطاقة بيانات المبادرة
              </h3>
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المجال المرتبط</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {domain?.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">الجهة المنفذة</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {selected.executingEntity}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">الفئة المستهدفة</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {selected.targetAudience}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">العام الدراسي</dt>
                <dd className="font-semibold text-[#101A17] dark:text-[#EDF4F1] mt-0.5">
                  {selected.academicYear}
                </dd>
              </div>
              {domain && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'domains', domainId: domain.id })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] hover:underline cursor-pointer"
                  >
                    استعراض مؤشرات {domain.name}
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </dl>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-10 pb-20">
      <div className="glass-panel rounded-3xl p-7 md:p-9 space-y-2">
        <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
          البرامج والمشاريع التطويرية · {state.profile.schoolName}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
          المبادرات المدرسية النوعية
        </h1>
        <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed max-w-2xl">
          مبادرات مؤسسية مصممة لطلاب المرحلة الثانوية لمعالجة أولويات التحسين ورفع نواتج التعلم
          وتعزيز جودة البيئة المدرسية.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {published.map((init, idx) => {
          const domain = state.domains.find((d) => d.id === init.domainId);
          return (
            <article
              key={init.id}
              onClick={() => onNavigate({ view: 'initiatives', initiativeId: init.id })}
              className="group glass-panel glass-panel-hover rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="p-2.5 pb-0">
                  <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#DCE7E2] dark:bg-[#11211C]">
                    {init.imageUrl ? (
                      <img
                        src={init.imageUrl}
                        alt={init.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0B5D44] to-[#063426] p-8 flex flex-col justify-between text-white">
                        <span className="font-mono text-xs text-[#E5C98B]">
                          0{idx + 1} · {domain?.name}
                        </span>
                        <div>
                          <p className="font-mono text-4xl font-bold tabular-nums">
                            {init.impactMetricValue}
                          </p>
                          <p className="text-xs text-white/85 mt-1">{init.impactMetricLabel}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-7 space-y-3">
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                    {domain?.name} · {init.executingEntity}
                  </p>
                  <h2 className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1] group-hover:text-[#0B5D44] dark:group-hover:text-[#34D399] transition-colors">
                    {init.title}
                  </h2>
                  <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
                    {init.description}
                  </p>
                </div>
              </div>

              <div className="px-7 py-5 border-t border-black/8 dark:border-white/10 bg-white/35 dark:bg-white/[0.02] flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">الأثر المستهدف</p>
                  <p className="text-sm font-bold text-[#0B5D44] dark:text-[#34D399]">
                    {init.impactMetricValue} — {init.impactMetricLabel}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] group-hover:text-[#0B5D44] dark:group-hover:text-[#34D399] shrink-0">
                  بطاقة المبادرة
                  <ArrowLeft className="w-4 h-4" />
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
