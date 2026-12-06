import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Upload,
} from 'lucide-react';
import { getEvidenceReviewStatus, usePortal } from '../context/PortalContext';
import { EvidenceItem, PortalRoute } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';

interface InitiativesViewProps {
  selectedInitiativeId?: string;
  onNavigate: (route: PortalRoute) => void;
}

export const InitiativesView: React.FC<InitiativesViewProps> = ({
  selectedInitiativeId,
  onNavigate,
}) => {
  const { state, initiativesWithMeta } = usePortal();
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);

  const published = initiativesWithMeta.filter((i) => i.published);

  const selected = selectedInitiativeId
    ? published.find((i) => i.id === selectedInitiativeId)
    : null;

  if (selected) {
    const domain = state.domains.find((d) => d.id === selected.domainId);
    const publishedEvidences = selected.evidences.filter((e) => e.publishStatus === 'منشور');

    return (
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-8 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'initiatives' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#0B5D44] dark:hover:text-[#34D399] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى كافة المبادرات
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate({ view: 'teacher', preselectInitiativeId: selected.id })
            }
            className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            ارفع شاهداً لهذه المبادرة (بوابة المعلم)
          </button>
        </div>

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

              <div className="pt-6 border-t border-black/8 dark:border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-6">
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
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">شواهد المعلمين</p>
                  <p className="font-mono text-3xl font-bold text-[#B58732] dark:text-[#E5C17A] tabular-nums mt-1">
                    {selected.publishedEvidencesCount}
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] mt-0.5 tabular-nums">
                    معتمد منها: {selected.approvedEvidencesCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">المعلمون المشاركون</p>
                  <p className="font-mono text-3xl font-bold text-[#101A17] dark:text-[#EDF4F1] tabular-nums mt-1">
                    {selected.participatingTeachersCount}
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] mt-0.5">
                    توثيق ميداني مباشر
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
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-4">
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

              <div className="pt-4 border-t border-black/8 dark:border-white/10">
                <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">أبرز المخرجات والأثر</p>
                <p className="text-sm font-medium text-[#101A17] dark:text-[#EDF4F1] mt-1 leading-relaxed">
                  {selected.measurableImpact}
                </p>
              </div>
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
              {selected.proposedByTeacherName && (
                <div>
                  <dt className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">مقترح المبادرة</dt>
                  <dd className="font-semibold text-[#0B5D44] dark:text-[#34D399] mt-0.5">
                    أ. {selected.proposedByTeacherName}
                  </dd>
                </div>
              )}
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

        {/* Teacher Evidences Uploaded for This Initiative */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#0B5D44] dark:text-[#34D399]">
                التوثيق الميداني للمعلمين · مسار مستقل عن المؤشرات
              </p>
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                شواهد وتطبيقات المعلمين في هذه المبادرة ({publishedEvidences.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate({ view: 'teacher', preselectInitiativeId: selected.id })
              }
              className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B5D44] dark:text-[#34D399] rounded-xl cursor-pointer self-start sm:self-auto whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              إضافة شاهد جديد لهذه المبادرة
            </button>
          </div>

          {publishedEvidences.length === 0 ? (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
              <FileText className="w-9 h-9 text-[#4B5D57]/40 dark:text-[#9CB0A9]/40 mx-auto" />
              <p className="font-editorial text-xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                لم تُرفع شواهد معلمين لهذه المبادرة بعد
              </p>
              <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] max-w-md mx-auto">
                يمكن لمعلمي {state.profile.schoolName} الدخول بالسجل المدني ورفع شواهد تطبيقاتهم
                الميدانية على هذه المبادرة لتظهر هنا مباشرة.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ view: 'teacher', preselectInitiativeId: selected.id })
                  }
                  className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  كن أول من يوثّق شاهداً لهذه المبادرة
                </button>
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
              {publishedEvidences.map((ev) => {
                const reviewStatus = getEvidenceReviewStatus(ev);
                return (
                  <article
                    key={ev.id}
                    className="p-6 hover:bg-white/45 dark:hover:bg-white/[0.03] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                        <span className="font-semibold text-[#B58732] dark:text-[#E5C17A]">
                          {ev.type}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{ev.executionDate}</span>
                        <span aria-hidden="true">·</span>
                        {reviewStatus === 'معتمد' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0B5D44] dark:text-[#34D399]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            معتمد من المدير
                          </span>
                        ) : reviewStatus === 'يحتاج تحسين' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                            <AlertCircle className="w-3.5 h-3.5" />
                            قيد التحسين
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            منشور · قيد المراجعة
                          </span>
                        )}
                      </div>

                      <h3 className="font-editorial text-xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed line-clamp-2">
                        {ev.summary}
                      </p>
                      <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                        المعلم:{' '}
                        {ev.teacherId ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ view: 'teacher-portfolio', teacherId: ev.teacherId! })
                            }
                            className="font-semibold text-[#0B5D44] dark:text-[#34D399] hover:underline cursor-pointer"
                          >
                            {ev.teacherName}
                          </button>
                        ) : (
                          <span className="font-semibold text-[#101A17] dark:text-[#EDF4F1]">
                            {ev.teacherName}
                          </span>
                        )}{' '}
                        <span aria-hidden="true">·</span>{' '}
                        <span className="font-mono text-[11px]">{ev.fileName}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewEvidence(ev)}
                        className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        معاينة الشاهد
                      </button>
                      {ev.teacherId && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ view: 'teacher-portfolio', teacherId: ev.teacherId! })
                          }
                          className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          ملف إنجاز المعلم
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <EvidencePreviewModal
          evidence={previewEvidence}
          initiative={selected}
          onClose={() => setPreviewEvidence(null)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-10 pb-20">
      <div className="glass-panel rounded-3xl p-7 md:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
            البرامج والمشاريع التطويرية · {state.profile.schoolName}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
            المبادرات المدرسية النوعية
          </h1>
          <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
            مبادرات مؤسسية مصممة لطلاب المرحلة الثانوية، ومرتبطة مباشرة ببوابة المعلمين لرفع شواهد
            التطبيق الميداني بشكل مستقل عن مؤشرات التقويم.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate({ view: 'teacher', preselectInitiativeId: published[0]?.id })
          }
          className="btn-glass-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer self-start lg:self-auto whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          رفع شاهد لمبادرة (بوابة المعلم)
        </button>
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
                    {domain?.name} <span aria-hidden="true">·</span> {init.executingEntity}{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-semibold text-[#0B5D44] dark:text-[#34D399] tabular-nums">
                      {init.publishedEvidencesCount} شواهد ({init.participatingTeachersCount} معلم)
                    </span>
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
                  بطاقة المبادرة والشواهد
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
