import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  FileCheck2,
  Home,
  Layers,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { PortalRoute } from '../types/portal';
import { usePortal } from '../context/PortalContext';

interface NavbarProps {
  route: PortalRoute;
  isAdmin: boolean;
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
  onOpenCommandSearch: () => void;
}

const NAV_ITEMS: { key: PortalRoute['view']; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'home', label: 'الرئيسية', icon: Home },
  { key: 'domains', label: 'المجالات', icon: Layers },
  { key: 'evidence', label: 'الشواهد', icon: FileCheck2 },
  { key: 'teacher', label: 'بوابة المعلم', icon: UserCheck },
  { key: 'reports', label: 'التقارير', icon: BarChart3 },
];

export const Navbar: React.FC<NavbarProps> = ({
  route,
  isAdmin,
  onNavigate,
  onOpenAdmin,
  onOpenCommandSearch,
}) => {
  const {
    state,
    darkMode,
    toggleDarkMode,
    hasActiveSchool,
    loggedInTeacher,
    logoutTeacher,
    exitToPlatformHome,
  } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isReviewerMode = hasActiveSchool && route.view === 'reviewer';
  const isTeacherMode =
    !isAdmin &&
    !isReviewerMode &&
    hasActiveSchool &&
    (route.view === 'teacher' || Boolean(loggedInTeacher));

  const showSchoolTabs =
    hasActiveSchool && route.view !== 'create-school' && !isTeacherMode && !isReviewerMode;

  const handleNavClick = (view: PortalRoute['view']) => {
    setMobileOpen(false);
    if (view === 'home') onNavigate({ view: 'home' });
    else if (view === 'domains') onNavigate({ view: 'domains' });
    else if (view === 'evidence') onNavigate({ view: 'evidence' });
    else if (view === 'teacher') onNavigate({ view: 'teacher' });
    else if (view === 'reports') onNavigate({ view: 'reports' });
  };

  const handleLogoClick = () => {
    setMobileOpen(false);
    if (isTeacherMode) {
      onNavigate({ view: 'teacher' });
      return;
    }
    if (route.view === 'create-school' || !hasActiveSchool) {
      exitToPlatformHome();
      onNavigate({ view: 'home' });
      return;
    }
    onNavigate({ view: 'home' });
  };

  const handleTeacherLogout = () => {
    setMobileOpen(false);
    logoutTeacher();
    onNavigate({ view: 'teacher' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 glass-nav no-print">
        <div className="max-w-[1380px] mx-auto px-4 md:px-10 h-[70px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={handleLogoClick}
            className="flex items-center gap-3 text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl glass-subtle flex items-center justify-center overflow-hidden group-hover:scale-[1.05] group-hover:border-[#1D4ED8]/30 transition-all">
              {hasActiveSchool && route.view !== 'create-school' && state.profile.logoDataUrl ? (
                <img
                  src={state.profile.logoDataUrl}
                  alt={`شعار ${state.profile.schoolName}`}
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 32 32"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M16 4L27 16L16 28L5 16L16 4Z"
                    stroke="currentColor"
                    className="text-[#1D4ED8] dark:text-[#38BDF8]"
                    strokeWidth="2"
                    fill="currentColor"
                    fillOpacity="0.14"
                  />
                  <path
                    d="M16 10L21.5 16L16 22L10.5 16L16 10Z"
                    stroke="#0D9488"
                    strokeWidth="1.6"
                    fill="#0D9488"
                    fillOpacity="0.22"
                  />
                  <circle cx="16" cy="16" r="2.2" fill="#0D9488" />
                </svg>
              )}
            </span>
            <div className="text-right">
              <span className="block font-editorial text-lg md:text-[21px] font-bold tracking-tight leading-tight group-hover:text-[#1D4ED8] dark:group-hover:text-[#38BDF8] transition-colors">
                بصمة إنجاز
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-[#475569] dark:text-[#94A3B8] max-w-[200px] truncate">
                {hasActiveSchool && route.view !== 'create-school'
                  ? state.profile.schoolName
                  : 'منصة بوابات التميز المدرسي'}
              </span>
            </div>
          </button>

          {/* Zone 2: School Nav Tabs (hidden on Landing, Create School, and Teacher Mode) */}
          {showSchoolTabs && (
            <nav
              aria-label="التنقل الرئيسي"
              className="hidden md:flex items-center gap-1 p-1 rounded-2xl glass-subtle"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  route.view === item.key ||
                  (item.key === 'domains' && route.view === 'indicator') ||
                  (item.key === 'teacher' && route.view === 'teacher-portfolio');
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`relative px-4 py-2 text-xs lg:text-[13px] font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-[#172554] text-[#1D4ED8] dark:text-[#38BDF8] shadow-xs'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Context-Aware Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {showSchoolTabs && (
              <button
                type="button"
                onClick={onOpenCommandSearch}
                aria-label="البحث السريع (Ctrl+K)"
                title="البحث السريع (Ctrl+K)"
                className="btn-glass-secondary inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                <span className="hidden lg:inline">بحث سريع...</span>
                <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded-md bg-black/5 dark:bg-white/10 text-[#475569] dark:text-[#94A3B8]">
                  Ctrl K
                </kbd>
              </button>
            )}

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              title={darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="btn-glass-secondary p-2.5 rounded-xl text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#2DD4BF]" />
              ) : (
                <Moon className="w-4 h-4 text-[#1D4ED8]" />
              )}
            </button>

            {isReviewerMode ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-subtle text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                <ShieldCheck className="w-3.5 h-3.5" />
                وضع فريق التقويم (للعرض فقط)
              </span>
            ) : isTeacherMode ? (
              loggedInTeacher ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        view: route.view === 'teacher-portfolio' ? 'teacher' : 'teacher-portfolio',
                        ...(route.view === 'teacher-portfolio'
                          ? {}
                          : { teacherId: loggedInTeacher.id }),
                      } as PortalRoute)
                    }
                    className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {route.view === 'teacher-portfolio' ? 'رفع الشواهد' : 'ملف إنجازي'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTeacherLogout}
                    className="btn-glass-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-400 border-red-200/70 dark:border-red-500/25 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    تسجيل الخروج
                  </button>
                </div>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                  <UserCheck className="w-3.5 h-3.5" />
                  بوابة المعلمين
                </span>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAdmin();
                }}
                className="btn-glass-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs md:text-[13px] font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 hidden sm:inline" />
                {isAdmin ? 'صفحة المدير' : 'دخول المدير'}
              </button>
            )}

            {showSchoolTabs && (
              <button
                type="button"
                aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
                onClick={() => setMobileOpen((prev) => !prev)}
                className="md:hidden p-2.5 text-[#0F172A] dark:text-[#F1F5F9] glass-subtle rounded-xl cursor-pointer"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Glass Drawer */}
        {showSchoolTabs && mobileOpen && (
          <div className="md:hidden border-t border-white/40 dark:border-white/10 bg-white/90 dark:bg-[#0B1224]/95 backdrop-blur-2xl px-5 py-4 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                route.view === item.key ||
                (item.key === 'domains' && route.view === 'indicator') ||
                (item.key === 'teacher' && route.view === 'teacher-portfolio');
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  className={`w-full flex items-center gap-3 text-right px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1D4ED8]/12 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8]'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate({ view: 'initiatives' });
              }}
              className="w-full text-right px-4 py-2.5 text-sm font-semibold rounded-xl text-[#475569] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              المبادرات المدرسية
            </button>
          </div>
        )}
      </header>

      {/* Mobile Floating Bottom Quick-Nav Bar (ONLY inside school portal when NOT in Teacher Mode) */}
      {showSchoolTabs && (
        <nav
          aria-label="شريط التنقل السريع للجوال"
          className="md:hidden fixed bottom-3 inset-x-3 z-40 glass-modal rounded-2xl px-2 py-1.5 flex items-center justify-around no-print"
        >
          {NAV_ITEMS.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive =
              route.view === item.key ||
              (item.key === 'domains' && route.view === 'indicator') ||
              (item.key === 'teacher' && route.view === 'teacher-portfolio');
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#1D4ED8]/12 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
};
