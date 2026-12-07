import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  Layers,
  Lightbulb,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  getEvidenceReviewStatus,
  isInitiativeEvidence,
  usePortal,
} from '../context/PortalContext';
import { EvidenceItem } from '../types/portal';
import { EvidencePreviewModal } from './EvidencePreviewModal';
import { SchoolAccreditationDossierModal } from './SchoolAccreditationDossierModal';

export const ReviewerPortalView: React.FC = () => {
  const { state, indicatorsWithMeta, initiativesWithMeta } = usePortal();
  const [selectedDomainId, setSelectedDomainId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceItem | null>(null);
  const [dossierOpen, setDossierOpen] = useState(false);

  // Strictly approved & published evidences ONLY (zero drafts, zero internal notes, zero civil IDs)
  const approvedEvidences = useMemo(
    () =>
      state.evidences
        .filter((ev) => ev.publishStatus === 'منشور' && getEvidenceReviewStatus(ev) === 'معتمد')
        .map((ev) => ({
          ...ev,
          reviewNote: undefined,
          teacherRevisionNote: undefined,
          teacherCivilId: undefined,
        })),
    [state.evidences]
  );

  const indicatorById = useMemo(
    () => new Map(indicatorsWithMeta.map((i) => [i.id, i])),
    [indicatorsWithMeta]
  );

  const initiativeById = useMemo(
    () => new Map(initiativesWithMeta.map((i) => [i.id, i])),
    [initiativesWithMeta]
  );

  const domainStats = useMemo(() => {
    return state.domains.map((dom) => {
      const domIndicators = indicatorsWithMeta.filter((i) => i.domainId === dom.id);
      const domApproved = approvedEvidences.filter((ev) => {
        if (isInitiativeEvidence(ev)) {
          const init = ev.initiativeId ? initiativeById.get(ev.initiativeId) : undefined;
          return init?.domainId === dom.id;
        }
        const ind = indicatorById.get(ev.indicatorId);
        return ind?.domainId === dom.id;
      });
      const coveredIndIds = new Set(
        domApproved.filter((ev) => !isInitiativeEvidence(ev)).map((ev) => ev.indicatorId)
      );
      const rate =
        domIndicators.length > 0
          ? Math.round((coveredIndIds.size / domIndicators.length) * 100)
          : 0;
      return {
        domain: dom,
        indicatorsCount: domIndicators.length,
        coveredCount: coveredIndIds.size,
        approvedCount: domApproved.length,
        rate,
      };
    });
  }, [state.domains, indicatorsWithMeta, approvedEvidences, indicatorById, initiativeById]);

  const totalCoveredIndicators = useMemo(() => {
    return new Set(
      approvedEvidences.filter((ev) => !isInitiativeEvidence(ev)).map((ev) => ev.indicatorId)
    ).size;
  }, [approvedEvidences]);

  const approvedCompletionRate =
    indicatorsWithMeta.length > 0
      ? Math.round((totalCoveredIndicators / indicatorsWithMeta.length) * 100)
      : 0;

  const filteredEvidences = useMemo(() => {
    const q = searchQuery.trim();
    return approvedEvidences.filter((ev) => {
      const ind = ev.indicatorId ? indicatorById.get(ev.indicatorId) : undefined;
      const init = ev.initiativeId ? initiativeById.get(ev.initiativeId) : undefined;
      const domId = isInitiativeEvidence(ev) ? init?.domainId : ind?.domainId;
      if (selectedDomainId !== 'all' && domId !== selectedDomainId) return false;
      if (q) {
        const hay = `${ev.title} ${ev.summary} ${ev.teacherName} ${ev.programName} ${ind?.code || ''} ${ind?.officialText || ''} ${init?.title || ''}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [approvedEvidences, selectedDomainId, searchQuery, indicatorById, initiativeById]);

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-10 py-8 md:py-10 space-y-8 pb-20">
      {/* Official External Reviewer Header Banner */}
      <section className="rounded-3xl bg-gradient-to-l from-[#1D4ED8] via-[#1E40AF] to-[#0F2A6B] text-white p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
        <div className="flex items-start gap-4">
          {state.profile.logoDataUrl && (
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src={state.profile.logoDataUrl}
                alt={`شعار ${state.profile.schoolName}`}
                className="w-full h-full object-contain"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold text-[#5EEAD4]">
              <ShieldCheck className="w-3.5 h-3.5" />
              بوابة فريق التقويم الخارجي والمشرف الزائر — للعرض فقط
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-extrabold">
              {state.profile.schoolName}
            </h1>
            <p className="text-xs text-white/85">
              {state.profile.educationDepartment}
              {state.profile.ministryCode ? ` · الرقم الوزاري: ${state.profile.ministryCode}` : ''}
              {' · '}
              {state.profile.stageLabel} · العام الدراسي {state.profile.academicYear}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDossierOpen(true)}
          className="px-5 py-3 text-xs font-bold bg-white text-[#1D4ED8] hover:bg-white/95 rounded-xl inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-sm"
        >
          <Printer className="w-4 h-4" />
          طباعة ملف الاعتماد الشامل (A4)
        </button>
      </section>

      {/* Executive Summary Cards (Approved Only) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              المؤشرات المعتمدة
            </span>
            <Award className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8]" />
          </div>
          <p className="font-mono text-3xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
            {approvedCompletionRate}%
          </p>
          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] tabular-nums">
            {totalCoveredIndicators} من أصل {indicatorsWithMeta.length} مؤشر
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              الشواهد المعتمدة
            </span>
            <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {approvedEvidences.length}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
            معتمدة رسمياً من مدير المدرسة
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              مجالات التقويم
            </span>
            <Layers className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
          </div>
          <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {state.domains.length}
          </p>
          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
            وفق إطار هيئة تقويم التعليم
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              المبادرات المنشورة
            </span>
            <Lightbulb className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]" />
          </div>
          <p className="font-mono text-3xl font-bold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
            {state.initiatives.filter((i) => i.published).length}
          </p>
          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
            برامج ومبادرات نوعية
          </p>
        </div>
      </section>

      {/* Four Official Domains Overview */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {domainStats.map((ds) => {
          const active = selectedDomainId === ds.domain.id;
          return (
            <button
              key={ds.domain.id}
              type="button"
              onClick={() => setSelectedDomainId(active ? 'all' : ds.domain.id)}
              className={`text-right glass-panel glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer ${
                active ? 'ring-2 ring-[#1D4ED8] dark:ring-[#38BDF8]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                  {ds.domain.code}
                </span>
                <span className="font-mono text-lg font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                  {ds.rate}%
                </span>
              </div>
              <h2 className="font-editorial text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {ds.domain.name}
              </h2>
              <div className="w-full h-1.5 bg-black/6 dark:bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#1D4ED8] to-[#06B6D4] rounded-full"
                  style={{ width: `${ds.rate}%` }}
                />
              </div>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] tabular-nums">
                {ds.coveredCount} / {ds.indicatorsCount} مؤشر · {ds.approvedCount} شاهد معتمد
              </p>
            </button>
          );
        })}
      </section>

      {/* Approved Evidences Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-editorial text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              الشواهد المعتمدة ({filteredEvidences.length})
            </h2>
            {selectedDomainId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedDomainId('all')}
                className="text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline cursor-pointer"
              >
                عرض جميع المجالات
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#475569] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الشواهد المعتمدة أو رقم المؤشر..."
              className="glass-input w-full pr-10 pl-4 py-2.5 text-xs rounded-xl"
            />
          </div>
        </div>

        {filteredEvidences.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-2">
            <FileCheck2 className="w-8 h-8 mx-auto text-[#475569]/40" />
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              لا توجد شواهد معتمدة في هذا التصنيف حتى الآن
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              تظهر هنا الشواهد التي تم اعتمادها رسمياً من مدير المدرسة فقط.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEvidences.map((ev) => {
              const ind = ev.indicatorId ? indicatorById.get(ev.indicatorId) : undefined;
              const init = ev.initiativeId ? initiativeById.get(ev.initiativeId) : undefined;
              const isInit = isInitiativeEvidence(ev);
              return (
                <article
                  key={ev.id}
                  className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] font-mono font-bold">
                        {isInit ? 'مبادرة نوعية' : `مؤشر ${ind?.code || '—'}`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        معتمد
                      </span>
                    </div>

                    <h3 className="font-editorial text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                      {ev.title}
                    </h3>

                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {ev.summary}
                    </p>

                    <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] space-y-0.5">
                      <p>المنفّذ: {ev.teacherName}</p>
                      <p className="font-mono">
                        {ev.executionDate} · {ev.fileType} ({ev.fileSize})
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewEvidence(ev)}
                    className="btn-glass-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    معاينة الشاهد والملف والباركود
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <EvidencePreviewModal
        evidence={previewEvidence}
        indicator={
          previewEvidence && !isInitiativeEvidence(previewEvidence)
            ? indicatorById.get(previewEvidence.indicatorId)
            : undefined
        }
        initiative={
          previewEvidence && isInitiativeEvidence(previewEvidence) && previewEvidence.initiativeId
            ? initiativeById.get(previewEvidence.initiativeId)
            : undefined
        }
        onClose={() => setPreviewEvidence(null)}
      />

      <SchoolAccreditationDossierModal open={dossierOpen} onClose={() => setDossierOpen(false)} />
    </div>
  );
};
