import React, { useEffect, useState } from 'react';
import { PortalProvider, usePortal } from './context/PortalContext';
import { PortalRoute } from './types/portal';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { DomainsView } from './components/DomainsView';
import { IndicatorDetailView } from './components/IndicatorDetailView';
import { EvidenceLibraryView } from './components/EvidenceLibraryView';
import { InitiativesView } from './components/InitiativesView';
import { ReportsView } from './components/ReportsView';
import { TeacherPortalView } from './components/TeacherPortalView';
import { TeacherPortfolioView } from './components/TeacherPortfolioView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { CreateSchoolView } from './components/CreateSchoolView';
import { PlatformLandingView } from './components/PlatformLandingView';
import { ReviewerPortalView } from './components/ReviewerPortalView';

function parseHashRoute(hash: string): PortalRoute {
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean || clean === 'home') return { view: 'home' };
  const parts = clean.split('/');
  if (parts[0] === 'domains') return { view: 'domains', domainId: parts[1] };
  if (parts[0] === 'indicator' && parts[1]) return { view: 'indicator', indicatorId: parts[1] };
  if (parts[0] === 'evidence') return { view: 'evidence' };
  if (parts[0] === 'initiatives') return { view: 'initiatives', initiativeId: parts[1] };
  if (parts[0] === 'reports') return { view: 'reports' };
  if (parts[0] === 'teacher') {
    if (parts[1] === 'initiative' && parts[2]) {
      return { view: 'teacher', preselectInitiativeId: decodeURIComponent(parts[2]) };
    }
    return { view: 'teacher' };
  }
  if (parts[0] === 'teacher-portfolio' && parts[1]) {
    return { view: 'teacher-portfolio', teacherId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'create-school') return { view: 'create-school' };
  if (parts[0] === 'reviewer') return { view: 'reviewer' };
  if (parts[0] === 'admin') return { view: 'admin' };
  return { view: 'home' };
}

function serializeHashRoute(route: PortalRoute): string {
  switch (route.view) {
    case 'home':
      return '#/home';
    case 'domains':
      return route.domainId ? `#/domains/${route.domainId}` : '#/domains';
    case 'indicator':
      return `#/indicator/${route.indicatorId}`;
    case 'evidence':
      return '#/evidence';
    case 'initiatives':
      return route.initiativeId ? `#/initiatives/${route.initiativeId}` : '#/initiatives';
    case 'reports':
      return '#/reports';
    case 'teacher':
      return route.preselectInitiativeId
        ? `#/teacher/initiative/${encodeURIComponent(route.preselectInitiativeId)}`
        : '#/teacher';
    case 'teacher-portfolio':
      return `#/teacher-portfolio/${encodeURIComponent(route.teacherId)}`;
    case 'create-school':
      return '#/create-school';
    case 'reviewer':
      return '#/reviewer';
    case 'admin':
      return '#/admin';
  }
}

const AmbientGlassBackdrop: React.FC = () => (
  <div
    aria-hidden="true"
    className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none no-print"
  >
    {/* Base cool porcelain / midnight sapphire gradient */}
    <div className="absolute inset-0 bg-gradient-to-br from-[#F7FAFF] via-[#F2F6FC] to-[#E9F0FA] dark:from-[#050914] dark:via-[#070E1E] dark:to-[#040812]" />

    {/* Soft Royal Sapphire wash (top right) */}
    <div
      className="absolute -top-40 -right-28 w-[660px] h-[660px] rounded-full blur-[120px] opacity-75 dark:opacity-55"
      style={{
        background:
          'radial-gradient(circle, rgba(29, 78, 216, 0.18) 0%, rgba(29, 78, 216, 0.04) 55%, transparent 75%)',
      }}
    />

    {/* Electric Teal sunlight wash (top left) */}
    <div
      className="absolute top-24 -left-36 w-[560px] h-[560px] rounded-full blur-[125px] opacity-70 dark:opacity-45"
      style={{
        background:
          'radial-gradient(circle, rgba(13, 148, 136, 0.17) 0%, rgba(14, 165, 233, 0.04) 55%, transparent 75%)',
      }}
    />

    {/* Deep Indigo horizon wash (bottom center) */}
    <div
      className="absolute -bottom-48 left-1/3 w-[680px] h-[520px] rounded-full blur-[130px] opacity-60 dark:opacity-50"
      style={{
        background:
          'radial-gradient(circle, rgba(79, 70, 229, 0.14) 0%, rgba(2, 132, 199, 0.04) 55%, transparent 75%)',
      }}
    />

    {/* Subtle architectural dot lattice */}
    <div className="absolute inset-0 ambient-grid-pattern opacity-45 dark:opacity-35" />
  </div>
);

const PortalShell: React.FC = () => {
  const { isAdmin, hasActiveSchool, loggedInTeacher, state } = usePortal();
  const [route, setRoute] = useState<PortalRoute>(() => parseHashRoute(window.location.hash));
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingAdminNav, setPendingAdminNav] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const isTeacherMode =
    !isAdmin && hasActiveSchool && (route.view === 'teacher' || Boolean(loggedInTeacher));

  useEffect(() => {
    document.title =
      hasActiveSchool && route.view !== 'create-school'
        ? `بصمة إنجاز | ${state.profile.schoolName}`
        : 'بصمة إنجاز | منصة بوابات التميز المدرسي';
  }, [hasActiveSchool, route.view, state.profile.schoolName]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (
          !hasActiveSchool ||
          isTeacherMode ||
          route.view === 'create-school' ||
          route.view === 'reviewer'
        ) {
          return;
        }
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [hasActiveSchool, isTeacherMode, route.view]);

  const navigate = (next: PortalRoute) => {
    // Hard privacy guard: logged-in teacher can ONLY access their own portal & own portfolio
    if (loggedInTeacher && !isAdmin) {
      const allowedOwnPortfolio =
        next.view === 'teacher-portfolio' && next.teacherId === loggedInTeacher.id;
      if (next.view !== 'teacher' && !allowedOwnPortfolio) {
        const safeRoute: PortalRoute = { view: 'teacher' };
        setRoute(safeRoute);
        window.location.hash = '#/teacher';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }
    if (next.view === 'admin' && !isAdmin) {
      setPendingAdminNav(true);
      setLoginModalOpen(true);
      return;
    }
    setRoute(next);
    const nextHash = serializeHashRoute(next);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = () => {
    if (isAdmin) {
      navigate({ view: 'admin' });
    } else {
      setPendingAdminNav(true);
      setLoginModalOpen(true);
    }
  };

  const routeKey = serializeHashRoute(route);

  return (
    <div className="relative min-h-screen flex flex-col text-[#0F172A] dark:text-[#F1F5F9] transition-colors duration-200">
      <AmbientGlassBackdrop />

      <Navbar
        route={route}
        isAdmin={isAdmin}
        onNavigate={navigate}
        onOpenAdmin={handleOpenAdmin}
        onOpenCommandSearch={() => setCommandOpen(true)}
      />

      <main key={routeKey} className="flex-1 route-enter pb-16 md:pb-0">
        {route.view === 'create-school' ? (
          <CreateSchoolView onNavigate={navigate} />
        ) : !hasActiveSchool ? (
          <PlatformLandingView onNavigate={navigate} onOpenAdmin={handleOpenAdmin} />
        ) : loggedInTeacher &&
          !isAdmin &&
          route.view !== 'teacher' &&
          !(route.view === 'teacher-portfolio' && route.teacherId === loggedInTeacher.id) ? (
          <TeacherPortalView
            onNavigate={navigate}
            onOpenAdmin={handleOpenAdmin}
          />
        ) : (
          <>
            {route.view === 'home' && <HomeView onNavigate={navigate} />}
            {route.view === 'domains' && (
              <DomainsView selectedDomainId={route.domainId} onNavigate={navigate} />
            )}
            {route.view === 'indicator' && (
              <IndicatorDetailView
                indicatorId={route.indicatorId}
                onNavigate={navigate}
                onRequestAdminLogin={() => {
                  setPendingAdminNav(false);
                  setLoginModalOpen(true);
                }}
              />
            )}
            {route.view === 'evidence' && <EvidenceLibraryView onNavigate={navigate} />}
            {route.view === 'initiatives' && (
              <InitiativesView selectedInitiativeId={route.initiativeId} onNavigate={navigate} />
            )}
            {route.view === 'reports' && <ReportsView onNavigate={navigate} />}
            {route.view === 'teacher' && (
              <TeacherPortalView
                preselectInitiativeId={route.preselectInitiativeId}
                onNavigate={navigate}
                onOpenAdmin={handleOpenAdmin}
              />
            )}
            {route.view === 'teacher-portfolio' && (
              <TeacherPortfolioView teacherId={route.teacherId} onNavigate={navigate} />
            )}
            {route.view === 'reviewer' && <ReviewerPortalView />}
            {route.view === 'admin' &&
              (isAdmin ? (
                <AdminDashboardView onNavigate={navigate} />
              ) : (
                <HomeView onNavigate={navigate} />
              ))}
          </>
        )}
      </main>

      <Footer routeView={route.view} onNavigate={navigate} onOpenAdmin={handleOpenAdmin} />

      <AdminLoginModal
        open={loginModalOpen}
        onClose={() => {
          setLoginModalOpen(false);
          setPendingAdminNav(false);
        }}
        onSuccess={() => {
          setLoginModalOpen(false);
          if (pendingAdminNav) {
            setPendingAdminNav(false);
            setRoute({ view: 'admin' });
            window.location.hash = '#/admin';
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigate}
        onOpenAdmin={handleOpenAdmin}
      />
    </div>
  );
};

export default function App() {
  return (
    <PortalProvider>
      <PortalShell />
    </PortalProvider>
  );
}
