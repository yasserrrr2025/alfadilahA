import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  FileCheck2,
  Home,
  Layers,
  Lightbulb,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onNavigate,
  onOpenAdmin,
}) => {
  const { state, indicatorsWithMeta, isAdmin } = usePortal();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const quickActions = useMemo(
    () => [
      {
        id: 'home',
        label: 'الصفحة الرئيسية',
        hint: 'نظرة شاملة على مؤشرات التميز',
        icon: Home,
        action: () => onNavigate({ view: 'home' }),
      },
      {
        id: 'domains',
        label: 'مجالات التقويم المدرسي',
        hint: 'المجالات الأربعة ومعايير الاعتماد',
        icon: Layers,
        action: () => onNavigate({ view: 'domains' }),
      },
      {
        id: 'teacher',
        label: 'بوابة المعلم (السجل المدني)',
        hint: 'رفع الشواهد وبناء صفحة الإنجاز',
        icon: UserCheck,
        action: () => onNavigate({ view: 'teacher' }),
      },
      {
        id: 'evidence',
        label: 'مكتبة الشواهد الموثقة',
        hint: 'استعراض كافة الشواهد المنشورة',
        icon: FileCheck2,
        action: () => onNavigate({ view: 'evidence' }),
      },
      {
        id: 'initiatives',
        label: 'المبادرات المدرسية النوعية',
        hint: 'البرامج والمشاريع ذات الأثر الموثق',
        icon: Lightbulb,
        action: () => onNavigate({ view: 'initiatives' }),
      },
      {
        id: 'reports',
        label: 'التقارير والتحليلات',
        hint: 'إحصائيات الإنجاز ومعدلات الاكتمال',
        icon: BarChart3,
        action: () => onNavigate({ view: 'reports' }),
      },
      {
        id: 'admin',
        label: isAdmin ? 'لوحة تحكم مدير المدرسة' : 'دخول مدير المدرسة',
        hint: 'إدارة المعلمين، الشواهد، والربط السحابي',
        icon: ShieldCheck,
        action: () => onOpenAdmin(),
      },
    ],
    [isAdmin, onNavigate, onOpenAdmin]
  );

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) {
      return { actions: quickActions, indicators: [], teachers: [], evidences: [] };
    }
    const actions = quickActions.filter((a) => a.label.includes(q) || a.hint.includes(q));
    const indicators = indicatorsWithMeta
      .filter(
        (ind) =>
          ind.officialText.includes(q) ||
          ind.code.includes(q) ||
          ind.domainName.includes(q) ||
          ind.standardName.includes(q)
      )
      .slice(0, 5);
    const teachers = state.teachers
      .filter((t) => t.name.includes(q) || t.specialty.includes(q))
      .slice(0, 4);
    const evidences = state.evidences
      .filter(
        (ev) =>
          ev.publishStatus === 'منشور' &&
          (ev.title.includes(q) ||
            ev.programName.includes(q) ||
            ev.teacherName.includes(q) ||
            ev.executingEntity.includes(q))
      )
      .slice(0, 4);
    return { actions, indicators, teachers, evidences };
  }, [query, quickActions, indicatorsWithMeta, state.teachers, state.evidences]);

  if (!open) return null;

  const hasAny =
    results.actions.length > 0 ||
    results.indicators.length > 0 ||
    results.teachers.length > 0 ||
    results.evidences.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-[#071410]/45 dark:bg-black/65 backdrop-blur-md no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="البحث السريع والتنقل"
    >
      <div
        className="w-full max-w-2xl glass-modal rounded-3xl overflow-hidden toast-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-black/8 dark:border-white/10">
          <Search className="w-5 h-5 text-[#1D4ED8] dark:text-[#38BDF8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن مؤشر (مثال: 1-1-1-1)، اسم معلم، شاهد، أو انتقل لقسم..."
            className="flex-1 bg-transparent text-sm md:text-base text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#475569]/65 dark:placeholder:text-[#94A3B8]/55 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-[#475569] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center px-2 py-1 text-[11px] font-mono rounded-lg glass-subtle text-[#475569] dark:text-[#94A3B8] cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results Body */}
        <div className="max-h-[62vh] overflow-y-auto p-3.5 space-y-4">
          {!hasAny ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                لا توجد نتائج مطابقة لـ «{query}»
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                جرّب البحث برقم المؤشر أو اسم المعلم أو اسم القسم.
              </p>
            </div>
          ) : (
            <>
              {results.actions.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 py-1 text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    التنقل السريع
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {results.actions.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            item.action();
                          }}
                          className="group flex items-center gap-3 text-right px-3.5 py-2.5 rounded-2xl hover:bg-[#1D4ED8]/8 dark:hover:bg-[#38BDF8]/10 transition-colors cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-xl glass-subtle flex items-center justify-center text-[#1D4ED8] dark:text-[#38BDF8] shrink-0 group-hover:scale-105 transition-transform">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                              {item.hint}
                            </p>
                          </div>
                          <ArrowLeft className="w-3.5 h-3.5 text-[#475569]/50 group-hover:text-[#1D4ED8] dark:group-hover:text-[#38BDF8] group-hover:-translate-x-0.5 transition-all shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.indicators.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-black/8 dark:border-white/10">
                  <p className="px-3 py-1 text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    المؤشرات الرسمية
                  </p>
                  {results.indicators.map((ind) => (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate({ view: 'indicator', indicatorId: ind.id });
                      }}
                      className="w-full text-right px-3.5 py-2.5 rounded-xl hover:bg-[#1D4ED8]/8 dark:hover:bg-[#38BDF8]/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1">
                        {ind.officialText}
                      </span>
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] shrink-0">
                        {ind.code}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.teachers.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-black/8 dark:border-white/10">
                  <p className="px-3 py-1 text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    صفحات إنجاز المعلمين
                  </p>
                  {results.teachers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate({ view: 'teacher-portfolio', teacherId: t.id });
                      }}
                      className="w-full text-right px-3.5 py-2.5 rounded-xl hover:bg-[#1D4ED8]/8 dark:hover:bg-[#38BDF8]/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {t.name}
                      </span>
                      <span className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                        {t.specialty}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.evidences.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-black/8 dark:border-white/10">
                  <p className="px-3 py-1 text-[11px] font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    الشواهد المرفوعة
                  </p>
                  {results.evidences.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        if (ev.indicatorId) {
                          onNavigate({ view: 'indicator', indicatorId: ev.indicatorId });
                        } else {
                          onNavigate({ view: 'evidence' });
                        }
                      }}
                      className="w-full text-right px-3.5 py-2.5 rounded-xl hover:bg-[#1D4ED8]/8 dark:hover:bg-[#38BDF8]/10 transition-colors flex items-center justify-between gap-3 cursor-pointer"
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

        {/* Footer Hint */}
        <div className="px-5 py-2.5 border-t border-black/6 dark:border-white/8 bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between text-[11px] text-[#475569] dark:text-[#94A3B8]">
          <span>اختصار البحث السريع من أي صفحة</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
