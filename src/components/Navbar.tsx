import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { PortalRoute } from '../types/portal';

interface NavbarProps {
  route: PortalRoute;
  isAdmin: boolean;
  onNavigate: (route: PortalRoute) => void;
  onOpenAdmin: () => void;
}

const NAV_ITEMS: { key: PortalRoute['view']; label: string }[] = [
  { key: 'home', label: 'الرئيسية' },
  { key: 'domains', label: 'المجالات' },
  { key: 'evidence', label: 'الشواهد' },
  { key: 'teacher', label: 'بوابة المعلم' },
  { key: 'reports', label: 'التقارير' },
];

export const Navbar: React.FC<NavbarProps> = ({ route, isAdmin, onNavigate, onOpenAdmin }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (view: PortalRoute['view']) => {
    setMobileOpen(false);
    if (view === 'home') onNavigate({ view: 'home' });
    else if (view === 'domains') onNavigate({ view: 'domains' });
    else if (view === 'evidence') onNavigate({ view: 'evidence' });
    else if (view === 'teacher') onNavigate({ view: 'teacher' });
    else if (view === 'reports') onNavigate({ view: 'reports' });
  };

  return (
    <header className="sticky top-0 z-40 glass-nav no-print">
      <div className="max-w-[1380px] mx-auto px-5 md:px-10 h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-3 text-[#101A17] dark:text-[#EDF4F1] whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-xl glass-subtle flex items-center justify-center group-hover:scale-[1.04] transition-transform">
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
                className="text-[#0B5D44] dark:text-[#34D399]"
                strokeWidth="2"
                fill="currentColor"
                fillOpacity="0.14"
              />
              <path
                d="M16 10L21.5 16L16 22L10.5 16L16 10Z"
                stroke="#B58732"
                strokeWidth="1.6"
                fill="#B58732"
                fillOpacity="0.22"
              />
              <circle cx="16" cy="16" r="2.2" fill="#B58732" />
            </svg>
          </span>
          <span className="font-editorial text-xl md:text-[22px] font-bold tracking-tight group-hover:text-[#0B5D44] dark:group-hover:text-[#34D399] transition-colors">
            بصمة إنجاز
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-7">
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
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0B5D44] dark:text-[#34D399]'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:text-[#101A17] dark:hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[14px] h-[2.5px] rounded-full bg-gradient-to-l from-[#0B5D44] to-[#B58732] dark:from-[#34D399] dark:to-[#E5C17A] transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAdmin();
            }}
            className="btn-glass-primary px-5 py-2.5 text-xs md:text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAdmin ? 'صفحة المدير' : 'دخول المدير'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2.5 text-[#101A17] dark:text-[#EDF4F1] glass-subtle rounded-xl cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Glass Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/40 dark:border-white/10 bg-white/85 dark:bg-[#0B1714]/92 backdrop-blur-2xl px-5 py-4 space-y-1.5">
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
                className={`w-full text-right px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0B5D44]/12 dark:bg-[#34D399]/15 text-[#0B5D44] dark:text-[#34D399]'
                    : 'text-[#4B5D57] dark:text-[#9CB0A9] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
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
            className="w-full text-right px-4 py-2.5 text-sm font-semibold rounded-xl text-[#4B5D57] dark:text-[#9CB0A9] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            المبادرات المدرسية
          </button>
        </div>
      )}
    </header>
  );
};
