import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  FileCheck2,
  Lightbulb,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { PORTAL_IMAGES } from '../data/seedData';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface HomeViewProps {
  onNavigate: (route: PortalRoute) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate }) => {
  const { state, summary, indicatorsWithMeta, teacherStatsList } = usePortal();
  const [query, setQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const honorRollTeachers = useMemo(
    () =>
      teacherStatsList
        .filter((ts) => ts.evidencesCount > 0)
        .sort((a, b) => b.evidencesCount - a.evidencesCount)
        .slice(0, 6),
    [teacherStatsList]
  );

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.min(100, Math.max(0, summary.completionRate)) / 100) * ringCircumference;

  const searchResults = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return { indicators: [], evidences: [], teachers: [] };
    const matchedIndicators = indicatorsWithMeta
      .filter(
        (ind) =>
          ind.officialText.includes(q) ||
          ind.code.includes(q) ||
          ind.domainName.includes(q) ||
          ind.standardName.includes(q)
      )
      .slice(0, 4);
    const matchedEvidences = state.evidences
      .filter(
        (ev) =>
          ev.publishStatus === 'منشور' &&
          (ev.title.includes(q) ||
            ev.programName.includes(q) ||
            ev.teacherName.includes(q) ||
            ev.executingEntity.includes(q))
      )
      .slice(0, 4);
    const matchedTeachers = state.teachers
      .filter((t) => t.name.includes(q) || t.specialty.includes(q))
      .slice(0, 3);
    return { indicators: matchedIndicators, evidences: matchedEvidences, teachers: matchedTeachers };
  }, [query, indicatorsWithMeta, state.evidences, state.teachers]);

  const publishedInitiatives = state.initiatives.filter((i) => i.published);

  return (
    <div className="space-y-20 pb-20">
      {/* Frosted Operational Utility Ribbon */}
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 pt-5">
        <div className="glass-subtle rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] dark:text-[#94A3B8]">
            <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {state.profile.schoolName}
            </span>
            {state.profile.ministryCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                  الرقم الوزاري: {state.profile.ministryCode}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{state.profile.stageLabel}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">{state.profile.academicYear}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[11px] font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
              <Sparkles className="w-3 h-3" />
              اكتمال التوثيق {summary.completionRate}%
            </span>
            <span aria-hidden="true" className="hidden sm:inline h-3.5 w-px bg-black/10 dark:bg-white/15" />
            <button
              type="button"
              onClick={() => onNavigate({ view: 'teacher' })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline whitespace-nowrap cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              دخول المعلم
            </button>
            <span aria-hidden="true" className="h-3.5 w-px bg-black/10 dark:bg-white/15" />
            <button
              type="button"
              onClick={() => onNavigate({ view: 'create-school' })}
              className="btn-glass-secondary px-3 py-1.5 text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] rounded-xl whitespace-nowrap cursor-pointer"
            >
              + إنشاء بوابة مدرسة
            </button>
          </div>
        </div>
      </div>

      {/* Hero Section: Architectural Glass Split */}
      <section className="max-w-[1380px] mx-auto px-5 md:px-10 -mt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                {state.profile.evaluationCycle} · {state.profile.sector}
              </p>
              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.3rem] font-extrabold text-[#0F172A] dark:text-[#F1F5F9] leading-[1.2]">
                <span className="text-gradient-emerald">{state.profile.schoolName}</span>
                <span className="block mt-1">بوابة التميز وتوثيق الإنجاز</span>
              </h1>
              <p className="text-[15px] md:text-base text-[#475569] dark:text-[#94A3B8] leading-[1.8] max-w-xl">
                منظومة رقمية حديثة لعرض مجالات التقويم المدرسي الأربعة، وتمكين المعلمين من الدخول
                بالسجل المدني لرفع شواهد الأداء وبناء صفحات إنجاز موثقة ومتزامنة مباشرة مع Google
                Drive و Google Sheets.
              </p>
            </div>

            {/* Instant Frosted Global Search */}
            <div className="relative max-w-xl">
              <label htmlFor="portal-quick-search" className="sr-only">
                البحث الفوري في المؤشرات والمعلمين والشواهد
              </label>
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] absolute right-4 pointer-events-none" />
                <input
                  id="portal-quick-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث برقم المؤشر، اسم المعلم، أو عنوان الشاهد (مثال: 1-1-1-1، القدرات)..."
                  className="glass-input w-full pr-11 pl-4 py-3.5 text-sm rounded-2xl text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#475569]/70 dark:placeholder:text-[#94A3B8]/60"
                />
              </div>

              {query.trim().length >= 2 && (
                <div className="absolute inset-x-0 top-full mt-2 glass-modal rounded-2xl z-30 p-3.5 space-y-3">
                  {searchResults.indicators.length === 0 &&
                  searchResults.evidences.length === 0 &&
                  searchResults.teachers.length === 0 ? (
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] py-2 px-2">
                      لا توجد نتائج مطابقة لعبارة «{query}».
                    </p>
                  ) : (
                    <>
                      {searchResults.indicators.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF] px-2.5">
                            المؤشرات الرسمية
                          </p>
                          {searchResults.indicators.map((ind) => (
                            <button
                              key={ind.id}
                              type="button"
                              onClick={() => {
                                setQuery('');
                                onNavigate({ view: 'indicator', indicatorId: ind.id });
                              }}
                              className="w-full text-right px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                            >
                              <span className="text-xs text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1">
                                {ind.officialText}
                              </span>
                              <span className="font-mono text-[11px] text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums shrink-0">
                                {ind.code}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.teachers.length > 0 && (
                        <div className="space-y-1 pt-2 border-t border-black/8 dark:border-white/10">
                          <p className="text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF] px-2.5">
                            صفحات إنجاز المعلمين
                          </p>
                          {searchResults.teachers.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setQuery('');
                                onNavigate({ view: 'teacher-portfolio', teacherId: t.id });
                              }}
                              className="w-full text-right px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                            >
                              <span className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                {t.name}
                              </span>
                              <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                {t.specialty}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.evidences.length > 0 && (
                        <div className="space-y-1 pt-2 border-t border-black/8 dark:border-white/10">
                          <p className="text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF] px-2.5">
                            الشواهد المرفوعة
                          </p>
                          {searchResults.evidences.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => {
                                setQuery('');
                                onNavigate({ view: 'indicator', indicatorId: ev.indicatorId });
                              }}
                              className="w-full text-right px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                            >
                              <span className="text-xs text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1">
                                {ev.title}
                              </span>
                              <span className="text-[11px] text-[#475569] dark:text-[#94A3B8] shrink-0">
                                {ev.teacherName}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Primary & Secondary Glass Actions */}
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate({ view: 'domains' })}
                className="btn-glass-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl whitespace-nowrap cursor-pointer"
              >
                استعراض مجالات التقويم
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ view: 'teacher' })}
                className="btn-glass-secondary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] rounded-xl whitespace-nowrap cursor-pointer"
              >
                بوابة المعلم ورفع الشواهد
              </button>
            </div>
          </div>

          {/* Dominant Visual Anchor: Frosted Glass Bezel Architectural Frame */}
          <div className="lg:col-span-6 glass-panel rounded-3xl p-2.5 flex flex-col">
            <div className="relative flex-1 rounded-2xl overflow-hidden min-h-[330px] lg:min-h-[440px] bg-[#0B1736]">
              {!heroImgError ? (
                <img
                  src={PORTAL_IMAGES.heroCampus}
                  alt={`المبنى التعليمي في ${state.profile.schoolName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#1D4ED8] to-[#0F2A6B] text-white">
                  <p className="font-editorial text-3xl font-bold">{state.profile.schoolName}</p>
                  <p className="text-sm text-white/80 mt-2">{state.profile.stageLabel}</p>
                </div>
              )}

              {/* Frosted Glass Scrim Overlay */}
              <div className="absolute inset-x-3 bottom-3 rounded-xl glass-hero-scrim p-5 md:p-6 text-white">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#5EEAD4]">
                      {state.profile.schoolName} · {state.profile.stageLabel}
                    </p>
                    <p className="font-editorial text-xl md:text-2xl font-bold">
                      مسار {state.profile.overallTier} المدرسي
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="font-mono text-3xl md:text-4xl font-semibold tabular-nums">
                      {summary.completionRate}%
                    </p>
                    <p className="text-xs text-white/80">اكتمال توثيق الشواهد</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Frosted Glass Executive KPI Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 flex items-center justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                اكتمال توثيق المؤشرات
              </p>
              <p className="font-mono text-3xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                {summary.completionRate}%
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                {summary.completedIndicators} مؤشر مكتمل من أصل {summary.indicatorsCount}
              </p>
            </div>
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <defs>
                  <linearGradient id="homeRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1D4ED8" />
                    <stop offset="100%" stopColor="#0D9488" />
                  </linearGradient>
                </defs>
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  className="text-black/8 dark:text-white/10"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#homeRingGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <Award className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8] absolute" />
            </div>
          </div>
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                الشواهد المرفوعة والموثقة
              </p>
              <span className="w-8 h-8 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
                <FileCheck2 className="w-4 h-4" />
              </span>
            </div>
            <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              {summary.publishedEvidencesCount}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {summary.publishedEvidencesCount === 0
                ? 'جاهز لاستقبال شواهد المعلمين'
                : 'وثيقة وشاهد ميداني منشور'}
            </p>
          </div>
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                المعلمون المسجلون بالمنصة
              </p>
              <span className="w-8 h-8 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              {summary.teachersCount}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
              نسبة المشاركة {summary.teacherParticipationRate}% ({summary.activeTeachersCount}{' '}
              مشارك)
            </p>
          </div>
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                المبادرات المدرسية النوعية
              </p>
              <span className="w-8 h-8 rounded-xl bg-[#0D9488]/12 dark:bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center">
                <Lightbulb className="w-4 h-4" />
              </span>
            </div>
            <p className="font-mono text-3xl font-bold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
              {summary.initiativesCount}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              مبادرات موجهة لطلاب المرحلة الثانوية
            </p>
          </div>
        </div>
      </section>

      {/* Section 01: Four Official ETEC Domains */}
      <section className="max-w-[1380px] mx-auto px-5 md:px-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-black/8 dark:border-white/10">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
              01. مجالات التقويم والاعتماد
            </p>
            <h2 className="font-editorial text-3xl md:text-4xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              المجالات الأربعة للتميز المدرسي
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'domains' })}
            className="text-sm font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            استعراض جميع المؤشرات ({summary.indicatorsCount})
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {summary.domainMetrics.map((dm) => (
            <button
              key={dm.domain.id}
              type="button"
              onClick={() => onNavigate({ view: 'domains', domainId: dm.domain.id })}
              className="group text-right glass-panel glass-panel-hover rounded-2xl p-7 flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono font-semibold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
                      {dm.domain.code} · {dm.domain.orderLabel}
                    </p>
                    <h3 className="font-editorial text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#38BDF8] transition-colors">
                      {dm.domain.name}
                    </h3>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="font-mono text-2xl font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                      {dm.completionRate}%
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">نسبة التوثيق</p>
                  </div>
                </div>

                <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {dm.domain.description}
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-black/8 dark:border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569] dark:text-[#94A3B8]">المؤشرات المستوفاة</span>
                  <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                    {dm.completedIndicators} / {dm.indicatorsCount}
                  </span>
                </div>
                <div className="w-full h-2 bg-black/6 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-[#1D4ED8] to-[#06B6D4] dark:from-[#38BDF8] dark:to-[#0EA5E9] rounded-full transition-all duration-300"
                    style={{ width: `${dm.completionRate}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8] pt-1">
                  <span className="tabular-nums">
                    {dm.standardsCount} معايير · {dm.evidencesCount} شاهد مرفوع
                  </span>
                  <span className="text-[#1D4ED8] dark:text-[#38BDF8] font-semibold inline-flex items-center gap-1 group-hover:-translate-x-1 transition-transform">
                    فتح المجال
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Excellence Honor Roll (لوحة شرف التميز) */}
      {honorRollTeachers.length > 0 && (
        <section className="max-w-[1380px] mx-auto px-5 md:px-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-black/8 dark:border-white/10">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                تكريم وتقدير منسوبي المدرسة
              </p>
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                لوحة شرف التميز المدرسي
              </h2>
            </div>
            <span className="text-xs text-[#475569] dark:text-[#94A3B8]">
              أبرز المعلمين إسهاماً في توثيق شواهد التقويم والمبادرات
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {honorRollTeachers.map((ts, idx) => {
              const rankColors =
                idx === 0
                  ? 'from-amber-400 to-amber-600 text-white'
                  : idx === 1
                    ? 'from-slate-300 to-slate-500 text-white'
                    : idx === 2
                      ? 'from-orange-400 to-orange-600 text-white'
                      : 'from-[#1D4ED8] to-[#0D9488] text-white';
              return (
                <button
                  key={ts.teacher.id}
                  type="button"
                  onClick={() =>
                    onNavigate({ view: 'teacher-portfolio', teacherId: ts.teacher.id })
                  }
                  className="text-right glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${rankColors} flex items-center justify-center font-mono text-sm font-extrabold shrink-0 shadow-sm`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                        {ts.teacher.name}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                        {ts.teacher.specialty} ·{' '}
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                          {ts.tierLabel}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="font-mono text-lg font-extrabold text-[#0D9488] dark:text-[#2DD4BF] tabular-nums">
                      {ts.evidencesCount}
                    </p>
                    <p className="text-[10px] text-[#475569] dark:text-[#94A3B8]">شاهد</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 02: Signature Initiatives */}
      <section className="max-w-[1380px] mx-auto px-5 md:px-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-black/8 dark:border-white/10">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
              02. البرامج والمشاريع النوعية
            </p>
            <h2 className="font-editorial text-3xl md:text-4xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              مبادرات {state.profile.schoolName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'initiatives' })}
            className="text-sm font-semibold text-[#1D4ED8] dark:text-[#38BDF8] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            استعراض جميع المبادرات
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {publishedInitiatives.slice(0, 4).map((init, idx) => {
            const domain = state.domains.find((d) => d.id === init.domainId);
            return (
              <article
                key={init.id}
                onClick={() => onNavigate({ view: 'initiatives', initiativeId: init.id })}
                className="group glass-panel glass-panel-hover rounded-2xl overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="p-2 pb-0">
                    <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#DCE7E2] dark:bg-[#11211C]">
                      {init.imageUrl ? (
                        <img
                          src={init.imageUrl}
                          alt={init.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#1D4ED8] to-[#0F2A6B] p-5 flex flex-col justify-between text-white relative overflow-hidden">
                          <svg
                            viewBox="0 0 200 150"
                            className="absolute inset-0 w-full h-full opacity-15"
                            aria-hidden="true"
                          >
                            <path
                              d="M0 75 L100 0 L200 75 L100 150 Z M40 75 L100 30 L160 75 L100 120 Z"
                              stroke="#5EEAD4"
                              strokeWidth="1.5"
                              fill="none"
                            />
                          </svg>
                          <span className="font-mono text-xs text-[#5EEAD4] relative">
                            0{idx + 1} · {domain?.shortName}
                          </span>
                          <div className="relative space-y-1">
                            <p className="font-mono text-4xl font-bold tabular-nums">
                              {init.impactMetricValue}
                            </p>
                            <p className="text-xs text-white/85">{init.impactMetricLabel}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                      {domain?.shortName} · {init.academicYear}
                    </p>
                    <h3 className="font-editorial text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#38BDF8] transition-colors leading-snug">
                      {init.title}
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed line-clamp-3">
                      {init.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-base font-bold text-[#1D4ED8] dark:text-[#38BDF8] tabular-nums">
                      {init.impactMetricValue}
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      {init.impactMetricLabel}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#38BDF8] inline-flex items-center gap-1">
                    التفاصيل
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 03: Principal Foreword & School Profile */}
      <section className="max-w-[1380px] mx-auto px-5 md:px-10">
        <div className="glass-panel rounded-3xl p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-6">
            <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
              03. كلمة مدير المدرسة
            </p>
            <blockquote className="font-editorial text-xl md:text-2xl leading-[1.85] text-[#0F172A] dark:text-[#F1F5F9] max-w-3xl">
              «{state.profile.principalMessage}»
            </blockquote>
            <div className="pt-2 space-y-0.5">
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {state.profile.principalName}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                مدير {state.profile.schoolName} · {state.profile.sector}
              </p>
            </div>
          </div>

          <div className="lg:col-span-4 glass-subtle rounded-2xl p-6 space-y-5">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] pb-3 border-b border-black/8 dark:border-white/10">
              بيانات المدرسة
            </h3>
            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs text-[#475569] dark:text-[#94A3B8]">المرحلة التعليمية</dt>
                <dd className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  الثانوية — بنين
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs text-[#475569] dark:text-[#94A3B8]">عدد الطلاب</dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {state.profile.studentsCount} طالب
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs text-[#475569] dark:text-[#94A3B8]">المعلمون المسجلون</dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {summary.teachersCount} معلم
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs text-[#475569] dark:text-[#94A3B8]">الفصول الدراسية</dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {state.profile.classroomsCount} فصلاً
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
};
