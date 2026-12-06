import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';
import { EvidenceItem, EvidenceType, PortalRoute } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';

interface EvidenceLibraryViewProps {
  onNavigate: (route: PortalRoute) => void;
}

const EVIDENCE_TYPES: ('الكل' | EvidenceType)[] = [
  'الكل',
  'وثيقة رسمية',
  'تقرير تحليلي',
  'محضر اجتماع',
  'معرض صور',
  'مبادرة نوعية',
  'شهادة اعتماد',
];

export const EvidenceLibraryView: React.FC<EvidenceLibraryViewProps> = ({ onNavigate }) => {
  const { state, indicatorsWithMeta, initiativesWithMeta, exportEvidenceCsv } = usePortal();
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | 'indicator' | 'initiative'>('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'الكل' | EvidenceType>('الكل');
  const [previewItem, setPreviewItem] = useState<EvidenceItem | null>(null);

  const indicatorMap = useMemo(
    () => new Map(indicatorsWithMeta.map((i) => [i.id, i])),
    [indicatorsWithMeta]
  );

  const initiativeMap = useMemo(
    () => new Map(initiativesWithMeta.map((i) => [i.id, i])),
    [initiativesWithMeta]
  );

  const filteredEvidences = useMemo(() => {
    const q = searchQuery.trim();
    return state.evidences.filter((ev) => {
      if (ev.publishStatus !== 'منشور') return false;
      const isInit = isInitiativeEvidence(ev);
      if (trackFilter === 'indicator' && isInit) return false;
      if (trackFilter === 'initiative' && !isInit) return false;

      const ind = !isInit ? indicatorMap.get(ev.indicatorId) : undefined;
      const init = isInit && ev.initiativeId ? initiativeMap.get(ev.initiativeId) : undefined;
      const itemDomainId = isInit ? init?.domainId : ind?.domainId;

      if (domainFilter !== 'all' && itemDomainId !== domainFilter) return false;
      if (typeFilter !== 'الكل' && ev.type !== typeFilter) return false;
      if (
        q &&
        !ev.title.includes(q) &&
        !ev.summary.includes(q) &&
        !ev.teacherName.includes(q) &&
        !ev.programName.includes(q) &&
        !ev.executingEntity.includes(q) &&
        !(ind?.code.includes(q) ?? false) &&
        !(init?.title.includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [
    state.evidences,
    indicatorMap,
    initiativeMap,
    trackFilter,
    domainFilter,
    typeFilter,
    searchQuery,
  ]);

  return (
    <div className="max-w-[1380px] mx-auto px-5 md:px-10 py-10 space-y-10 pb-20">
      <div className="glass-panel rounded-3xl p-7 md:p-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#B58732] dark:text-[#E5C17A]">
            الأرشيف التوثيقي المعتمد · {state.profile.schoolName}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
            مكتبة الشواهد والوثائق المدرسية
          </h1>
          <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed">
            فهرس موحّد وقابل للبحث لجميع شواهد مؤشرات التقويم وشواهد المبادرات المدرسية المرفوعة من
            معلمي المدرسة وإدارتها للعام الدراسي {state.profile.academicYear}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => onNavigate({ view: 'teacher' })}
            className="btn-glass-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5" />
            دخول المعلم ورفع شاهد
          </button>
          <button
            type="button"
            onClick={exportEvidenceCsv}
            className="btn-glass-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير السجل (CSV)
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Track Switch: All / Indicators / Initiatives */}
          <div className="flex items-center gap-1 p-1 glass-subtle rounded-xl shrink-0 self-start">
            {(
              [
                { id: 'all', label: 'جميع الشواهد' },
                { id: 'indicator', label: 'شواهد المؤشرات' },
                { id: 'initiative', label: 'شواهد المبادرات' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTrackFilter(item.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  trackFilter === item.id
                    ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-[#4B5D57] dark:text-[#9CB0A9] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بعنوان الشاهد، اسم المعلم، المبادرة، أو رقم المؤشر..."
              className="glass-input w-full pr-10 pl-4 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
            />
          </div>

          <select
            aria-label="تصفية حسب المجال"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="glass-input px-4 py-2.5 text-sm rounded-xl text-[#101A17] dark:text-[#EDF4F1]"
          >
            <option value="all">جميع مجالات التقويم</option>
            {state.domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code}. {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 glass-subtle rounded-2xl w-fit max-w-full">
          {EVIDENCE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                typeFilter === t
                  ? 'bg-white dark:bg-[#173028] text-[#0B5D44] dark:text-[#34D399] shadow-sm'
                  : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9] tabular-nums">
        إجمالي الشواهد المعروضة: {filteredEvidences.length}
      </p>

      {filteredEvidences.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center space-y-4">
          <p className="font-editorial text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1]">
            {state.evidences.length === 0
              ? 'مكتبة الشواهد جاهزة لاستقبال أول شاهد'
              : 'لا توجد شواهد مطابقة لخيارات البحث الحالية'}
          </p>
          <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] max-w-md mx-auto">
            {state.evidences.length === 0
              ? 'يمكن للمعلمين الدخول بالسجل المدني ورفع شواهدهم للمؤشرات أو للمبادرات المدرسية لتظهر هنا تلقائياً.'
              : 'جرّب تعديل كلمة البحث أو اختيار جميع المسارات والمجالات.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'teacher' })}
              className="btn-glass-primary px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              الدخول كبوابة معلم لرفع شاهد
            </button>
            {state.evidences.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTrackFilter('all');
                  setDomainFilter('all');
                  setTypeFilter('الكل');
                }}
                className="btn-glass-secondary px-5 py-2.5 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl cursor-pointer"
              >
                إظهار كافة الشواهد
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
          {filteredEvidences.map((ev) => {
            const isInit = isInitiativeEvidence(ev);
            const ind = !isInit ? indicatorMap.get(ev.indicatorId) : undefined;
            const init = isInit && ev.initiativeId ? initiativeMap.get(ev.initiativeId) : undefined;
            const reviewStatus = getEvidenceReviewStatus(ev);

            return (
              <article
                key={ev.id}
                className="p-6 hover:bg-white/50 dark:hover:bg-white/[0.04] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
                    <span className="font-semibold text-[#0B5D44] dark:text-[#34D399]">
                      {ev.type}
                    </span>
                    <span aria-hidden="true">·</span>
                    {isInit ? (
                      <>
                        <span className="font-semibold text-[#B58732] dark:text-[#E5C17A]">
                          مبادرة مدرسية · {init?.title || ev.programName}
                        </span>
                        {init?.domainName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{init.domainName}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                      </>
                    ) : (
                      ind && (
                        <>
                          <span className="font-mono text-[#B58732] dark:text-[#E5C17A] tabular-nums">
                            مؤشر {ind.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ind.domainName}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )
                    )}
                    <span className="tabular-nums">{ev.executionDate}</span>
                    <span aria-hidden="true">·</span>
                    {reviewStatus === 'معتمد' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B5D44] dark:text-[#34D399]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        معتمد من المدير
                      </span>
                    ) : reviewStatus === 'يحتاج تحسين' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                        <AlertCircle className="w-3.5 h-3.5" />
                        ملاحظة تحسين
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        قيد المراجعة
                      </span>
                    )}
                  </div>
                  <h2 className="font-editorial text-xl md:text-2xl font-bold text-[#101A17] dark:text-[#EDF4F1] leading-snug">
                    {ev.title}
                  </h2>
                  <p className="text-sm text-[#4B5D57] dark:text-[#9CB0A9] leading-relaxed max-w-3xl line-clamp-2">
                    {ev.summary}
                  </p>
                  <p className="text-xs text-[#4B5D57] dark:text-[#9CB0A9]">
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
                      <span>{ev.teacherName}</span>
                    )}{' '}
                    <span aria-hidden="true">·</span> {ev.executingEntity}{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono text-[11px]">{ev.fileName}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(ev)}
                    className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    معاينة
                  </button>
                  {ind && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'indicator', indicatorId: ind.id })}
                      className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl whitespace-nowrap cursor-pointer"
                    >
                      ملف المؤشر
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {init && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'initiatives', initiativeId: init.id })}
                      className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#101A17] dark:text-[#EDF4F1] rounded-xl whitespace-nowrap cursor-pointer"
                    >
                      بطاقة المبادرة
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EvidencePreviewModal
        evidence={previewItem}
        indicator={
          previewItem && !isInitiativeEvidence(previewItem)
            ? indicatorMap.get(previewItem.indicatorId)
            : undefined
        }
        initiative={
          previewItem && isInitiativeEvidence(previewItem) && previewItem.initiativeId
            ? initiativeMap.get(previewItem.initiativeId)
            : undefined
        }
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
};
