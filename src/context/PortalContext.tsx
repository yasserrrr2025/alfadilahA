import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  INITIAL_PORTAL_STATE,
  OFFICIAL_ETEC_2026_DOMAINS,
  OFFICIAL_ETEC_2026_INDICATORS,
  OFFICIAL_ETEC_2026_STANDARDS,
} from '../data/seedData';
import {
  CloudSyncConfig,
  Domain,
  EvidenceItem,
  ImprovementNote,
  Indicator,
  Initiative,
  InitiativeProposal,
  PortalState,
  ReadinessState,
  ReviewStatus,
  SchoolProfile,
  Standard,
  Teacher,
} from '../types/portal';
import {
  formatGoogleAuthError,
  initGoogleAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from '../services/googleWorkspace';
import { cleanCivilId } from '../services/smartExcel';
import {
  checkSchoolExistsInCloud,
  CloudDbStatus,
  fetchSchoolFromCloud,
  getSchoolIdFromUrl,
  sanitizeSchoolId,
  saveSchoolToCloud,
  subscribeToSchoolCloud,
} from '../services/schoolCloudSync';

const STORAGE_KEY = 'alfadilah_first_high_portal_v3';
const SCHOOL_ID_KEY = 'alfadilah_active_school_id';
const THEME_KEY = 'alfadilah_theme_mode';

function loadLocalStateForSchool(schoolId: string): PortalState {
  try {
    const perSchoolKey = `${STORAGE_KEY}_${schoolId}`;
    const saved =
      localStorage.getItem(perSchoolKey) ||
      (schoolId === 'alfadilah-1' ? localStorage.getItem(STORAGE_KEY) : null);
    if (saved) {
      const parsed = JSON.parse(saved) as PortalState;
      if (parsed && parsed.profile && Array.isArray(parsed.domains) && Array.isArray(parsed.indicators)) {
        return {
          ...INITIAL_PORTAL_STATE,
          ...parsed,
          teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
          evidences: Array.isArray(parsed.evidences) ? parsed.evidences : [],
          initiativeProposals: Array.isArray(parsed.initiativeProposals)
            ? parsed.initiativeProposals
            : [],
          cloudConfig: {
            ...INITIAL_PORTAL_STATE.cloudConfig,
            ...(parsed.cloudConfig || {}),
          },
        };
      }
    }
  } catch {
    // Fallback cleanly to initial state
  }
  return INITIAL_PORTAL_STATE;
}

export function isInitiativeEvidence(ev: EvidenceItem): boolean {
  return ev.targetKind === 'initiative' || (!ev.indicatorId && Boolean(ev.initiativeId));
}

export function getEvidenceReviewStatus(ev: EvidenceItem): ReviewStatus {
  return ev.reviewStatus || 'قيد المراجعة';
}

export interface IndicatorWithMeta extends Indicator {
  evidences: EvidenceItem[];
  publishedCount: number;
  isComplete: boolean;
  standardName: string;
  standardCode: string;
  domainName: string;
  domainCode: string;
}

export interface InitiativeWithMeta extends Initiative {
  evidences: EvidenceItem[];
  publishedEvidencesCount: number;
  approvedEvidencesCount: number;
  participatingTeachersCount: number;
  domainName: string;
}

export interface DomainMetrics {
  domain: Domain;
  standardsCount: number;
  indicatorsCount: number;
  completedIndicators: number;
  pendingIndicators: number;
  completionRate: number;
  evidencesCount: number;
}

export interface TeacherStats {
  teacher: Teacher;
  evidences: EvidenceItem[];
  indicatorEvidences: EvidenceItem[];
  initiativeEvidences: EvidenceItem[];
  evidencesCount: number;
  indicatorEvidencesCount: number;
  initiativeEvidencesCount: number;
  coveredIndicatorsCount: number;
  coveredInitiativesCount: number;
  coveredDomainsCount: number;
  approvedEvidencesCount: number;
  pendingReviewCount: number;
  needsImprovementCount: number;
  domainBreakdown: { domainId: string; domainName: string; count: number }[];
  tierLabel: 'سفير التميز' | 'مشارك متميز' | 'نشط' | 'لم يرفع شواهد بعد';
  lastUploadDate: string;
}

export interface StageSummaryMetrics {
  domainsCount: number;
  standardsCount: number;
  indicatorsCount: number;
  completedIndicators: number;
  pendingIndicators: number;
  completionRate: number;
  publishedEvidencesCount: number;
  indicatorEvidencesCount: number;
  initiativeEvidencesCount: number;
  approvedEvidencesCount: number;
  pendingReviewEvidencesCount: number;
  totalEvidencesCount: number;
  initiativesCount: number;
  pendingProposalsCount: number;
  teachersCount: number;
  activeTeachersCount: number;
  teacherParticipationRate: number;
  domainMetrics: DomainMetrics[];
}

interface PortalContextValue {
  state: PortalState;
  schoolId: string;
  hasActiveSchool: boolean;
  setActiveSchoolId: (nextSchoolId: string) => string;
  exitToPlatformHome: () => void;
  loginAdminWithMinistryCode: (
    ministryCode: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  createNewSchool: (input: {
    schoolName: string;
    ministryCode?: string;
    schoolSlug: string;
    stageLabel: string;
    educationDepartment?: string;
    principalName: string;
    adminPin: string;
  }) => Promise<{ ok: boolean; schoolId?: string; error?: string }>;
  updateAdminPin: (newPin: string) => void;
  cloudDbStatus: CloudDbStatus;
  cloudDbError: string | null;
  syncSchoolNow: () => Promise<{ ok: boolean; error?: string }>;
  isAdmin: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  googleUser: User | null;
  googleConnected: boolean;
  googleAuthLoading: boolean;
  connectGoogleWorkspace: () => Promise<{ ok: boolean; error?: string }>;
  disconnectGoogleWorkspace: () => Promise<void>;
  loggedInTeacher: Teacher | null;
  loginTeacherByCivilId: (civilId: string) => { ok: boolean; teacher?: Teacher; error?: string };
  logoutTeacher: () => void;
  summary: StageSummaryMetrics;
  indicatorsWithMeta: IndicatorWithMeta[];
  initiativesWithMeta: InitiativeWithMeta[];
  teacherStatsList: TeacherStats[];
  getTeacherStatsById: (teacherId: string) => TeacherStats | undefined;
  loginAsAdmin: (pin?: string) => boolean;
  logoutAdmin: () => void;
  addTeacher: (input: { name: string; civilId: string; specialty?: string }) => {
    ok: boolean;
    error?: string;
    teacher?: Teacher;
  };
  addTeachersBulk: (
    list: { name: string; civilId: string; specialty?: string }[]
  ) => { addedCount: number; skippedCount: number };
  deleteTeacher: (teacherId: string) => void;
  addEvidence: (evidence: Omit<EvidenceItem, 'id'>) => void;
  updateEvidence: (evidence: EvidenceItem) => void;
  reviewEvidence: (evidenceId: string, reviewStatus: ReviewStatus, reviewNote?: string) => void;
  deleteEvidence: (evidenceId: string) => void;
  updateImprovementNote: (indicatorId: string, note: ImprovementNote) => void;
  addDomain: (input: {
    name: string;
    code?: string;
    orderLabel?: string;
    description?: string;
  }) => { ok: boolean; error?: string };
  deleteDomain: (domainId: string) => void;
  addIndicator: (input: {
    domainId: string;
    standardId?: string;
    code: string;
    officialText: string;
    criteriaDescription?: string;
  }) => { ok: boolean; error?: string };
  deleteIndicator: (indicatorId: string) => void;
  updateIndicatorAssignments: (indicatorId: string, teacherIds: string[]) => void;
  updateInitiativeAssignments: (initiativeId: string, teacherIds: string[]) => void;
  upgradeToOfficialEtec2026: () => void;
  addInitiative: (initiative: Omit<Initiative, 'id'>) => void;
  updateInitiative: (initiative: Initiative) => void;
  deleteInitiative: (initiativeId: string) => void;
  submitInitiativeProposal: (
    proposal: Omit<InitiativeProposal, 'id' | 'submittedAt' | 'status'>
  ) => void;
  approveInitiativeProposal: (proposalId: string) => void;
  rejectInitiativeProposal: (proposalId: string, principalNote?: string) => void;
  deleteInitiativeProposal: (proposalId: string) => void;
  updateSchoolProfile: (patch: Partial<SchoolProfile>) => void;
  updateReadiness: (patch: Partial<ReadinessState>) => void;
  updateCloudConfig: (patch: Partial<CloudSyncConfig>) => void;
  exportJsonBackup: (customFilePrefix?: string) => void;
  importJsonBackup: (rawJson: string) => { ok: boolean; message: string };
  startNewAcademicYear: (
    newAcademicYear: string,
    options?: { resetAssignments?: boolean; downloadArchiveFirst?: boolean }
  ) => void;
  exportEvidenceCsv: () => void;
  resetToDefaults: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasActiveSchool, setHasActiveSchool] = useState<boolean>(() => Boolean(getSchoolIdFromUrl()));
  const [schoolId, setSchoolIdState] = useState<string>(() => {
    const fromUrl = getSchoolIdFromUrl();
    if (fromUrl) return fromUrl;
    try {
      const saved = localStorage.getItem(SCHOOL_ID_KEY);
      if (saved && saved.trim()) return sanitizeSchoolId(saved);
    } catch {
      // ignore
    }
    return 'alfadilah-1';
  });

  const [state, setState] = useState<PortalState>(() => loadLocalStateForSchool(schoolId));
  const [cloudDbStatus, setCloudDbStatus] = useState<CloudDbStatus>('loading');
  const [cloudDbError, setCloudDbError] = useState<string | null>(null);

  const skipNextCloudSaveRef = useRef(false);
  const hasLoadedRemoteRef = useRef(false);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loggedInTeacherId, setLoggedInTeacherId] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleConnected, setGoogleConnected] = useState<boolean>(false);
  const [googleAuthLoading, setGoogleAuthLoading] = useState<boolean>(false);

  const setActiveSchoolId = (nextSchoolId: string): string => {
    const cleanId = sanitizeSchoolId(nextSchoolId);
    try {
      localStorage.setItem(SCHOOL_ID_KEY, cleanId);
      const url = new URL(window.location.href);
      url.searchParams.set('school', cleanId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    setHasActiveSchool(true);
    if (cleanId !== schoolId) {
      hasLoadedRemoteRef.current = false;
      setLoggedInTeacherId(null);
      setState(loadLocalStateForSchool(cleanId));
      setSchoolIdState(cleanId);
    }
    return cleanId;
  };

  const exitToPlatformHome = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('school');
      url.hash = '#/home';
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    setIsAdmin(false);
    setLoggedInTeacherId(null);
    setHasActiveSchool(false);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_${schoolId}`, JSON.stringify(state));
      localStorage.setItem(SCHOOL_ID_KEY, schoolId);
      if (schoolId === 'alfadilah-1') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // ignore quota error
    }
  }, [state, schoolId]);

  // Real-time Cloud Firestore subscription per schoolId
  useEffect(() => {
    hasLoadedRemoteRef.current = false;
    setCloudDbStatus('loading');
    setCloudDbError(null);

    const unsub = subscribeToSchoolCloud(
      schoolId,
      (remote) => {
        hasLoadedRemoteRef.current = true;
        if (remote) {
          skipNextCloudSaveRef.current = true;
          setState((prev) => ({
            ...prev,
            profile: remote.profile ? { ...prev.profile, ...remote.profile } : prev.profile,
            adminPin: remote.adminPin ?? prev.adminPin,
            domains: remote.domains && remote.domains.length > 0 ? remote.domains : prev.domains,
            standards:
              remote.standards && remote.standards.length > 0 ? remote.standards : prev.standards,
            indicators:
              remote.indicators && remote.indicators.length > 0
                ? remote.indicators
                : prev.indicators,
            teachers: remote.teachers,
            evidences: remote.evidences,
            initiatives:
              remote.initiatives && remote.initiatives.length > 0
                ? remote.initiatives
                : prev.initiatives,
            initiativeProposals: remote.initiativeProposals || [],
            readiness: remote.readiness ?? prev.readiness,
            cloudConfig: remote.cloudPublic
              ? {
                  ...prev.cloudConfig,
                  driveFolderId: remote.cloudPublic.driveFolderId || prev.cloudConfig.driveFolderId,
                  driveFolderName: remote.cloudPublic.driveFolderName || prev.cloudConfig.driveFolderName,
                  driveBridgeReady: Boolean(remote.cloudPublic.driveBridgeReady),
                  driveOwnerEmail: remote.cloudPublic.driveOwnerEmail || prev.cloudConfig.driveOwnerEmail,
                }
              : prev.cloudConfig,
          }));
          setCloudDbStatus('synced');
          setCloudDbError(null);
        } else {
          // No remote doc yet — if local cache already has teachers/evidences, push them automatically
          const cur = latestStateRef.current;
          if (cur.teachers.length > 0 || cur.evidences.length > 0) {
            setCloudDbStatus('saving');
            void saveSchoolToCloud(schoolId, {
              profile: cur.profile,
              adminPin: cur.adminPin,
              teachers: cur.teachers,
              evidences: cur.evidences,
              initiatives: cur.initiatives,
              initiativeProposals: cur.initiativeProposals,
              cloudPublic: {
                driveFolderId: cur.cloudConfig.driveFolderId,
                driveFolderName: cur.cloudConfig.driveFolderName,
                driveBridgeReady: cur.cloudConfig.driveBridgeReady,
                driveOwnerEmail: cur.cloudConfig.driveOwnerEmail,
              },
            }).then((res) => {
              if (res.ok) {
                setCloudDbStatus('synced');
                setCloudDbError(null);
              } else {
                setCloudDbStatus('error');
                setCloudDbError(res.error || null);
              }
            });
          } else {
            setCloudDbStatus('synced');
            setCloudDbError(null);
          }
        }
      },
      (errMessage) => {
        hasLoadedRemoteRef.current = true;
        setCloudDbStatus('error');
        setCloudDbError(errMessage);
      }
    );

    return () => unsub();
  }, [schoolId]);

  // Debounced auto-save to Firestore whenever school data changes locally
  useEffect(() => {
    if (!hasLoadedRemoteRef.current) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      setCloudDbStatus('saving');
      void saveSchoolToCloud(schoolId, {
        profile: state.profile,
        adminPin: state.adminPin,
        domains: state.domains,
        standards: state.standards,
        indicators: state.indicators,
        teachers: state.teachers,
        evidences: state.evidences,
        initiatives: state.initiatives,
        initiativeProposals: state.initiativeProposals,
        readiness: state.readiness,
        cloudPublic: {
          driveFolderId: state.cloudConfig.driveFolderId,
          driveFolderName: state.cloudConfig.driveFolderName,
          driveBridgeReady: state.cloudConfig.driveBridgeReady,
          driveOwnerEmail: state.cloudConfig.driveOwnerEmail,
        },
      }).then((res) => {
        if (res.ok) {
          setCloudDbStatus('synced');
          setCloudDbError(null);
        } else {
          setCloudDbStatus('error');
          setCloudDbError(res.error || null);
        }
      });
    }, 550);

    return () => window.clearTimeout(timer);
  }, [
    schoolId,
    state.profile,
    state.adminPin,
    state.domains,
    state.standards,
    state.indicators,
    state.teachers,
    state.evidences,
    state.initiatives,
    state.initiativeProposals,
    state.readiness,
    state.cloudConfig.driveFolderId,
    state.cloudConfig.driveFolderName,
    state.cloudConfig.driveBridgeReady,
    state.cloudConfig.driveOwnerEmail,
  ]);

  const syncSchoolNow = async (): Promise<{ ok: boolean; error?: string }> => {
    setCloudDbStatus('saving');
    const cur = latestStateRef.current;
    const res = await saveSchoolToCloud(schoolId, {
      profile: cur.profile,
      adminPin: cur.adminPin,
      domains: cur.domains,
      standards: cur.standards,
      indicators: cur.indicators,
      teachers: cur.teachers,
      evidences: cur.evidences,
      initiatives: cur.initiatives,
      initiativeProposals: cur.initiativeProposals,
      cloudPublic: {
        driveFolderId: cur.cloudConfig.driveFolderId,
        driveFolderName: cur.cloudConfig.driveFolderName,
        driveBridgeReady: cur.cloudConfig.driveBridgeReady,
        driveOwnerEmail: cur.cloudConfig.driveOwnerEmail,
      },
    });
    if (res.ok) {
      setCloudDbStatus('synced');
      setCloudDbError(null);
    } else {
      setCloudDbStatus('error');
      setCloudDbError(res.error || null);
    }
    return res;
  };

  const createNewSchool = async (input: {
    schoolName: string;
    ministryCode?: string;
    schoolSlug: string;
    stageLabel: string;
    educationDepartment?: string;
    principalName: string;
    adminPin: string;
  }): Promise<{ ok: boolean; schoolId?: string; error?: string }> => {
    const cleanName = input.schoolName.trim();
    const cleanPin = input.adminPin.trim();
    const cleanSlug = sanitizeSchoolId(input.schoolSlug);

    if (!cleanName) return { ok: false, error: 'يرجى إدخال اسم المدرسة.' };
    if (cleanPin.length < 4) return { ok: false, error: 'يجب أن يكون رمز دخول المدير 4 خانات على الأقل.' };

    try {
      const exists = await checkSchoolExistsInCloud(cleanSlug);
      if (exists) {
        return {
          ok: false,
          error: `معرّف الرابط «${cleanSlug}» مستخدم بالفعل لمدرسة أخرى — اختر معرّفاً مختلفاً.`,
        };
      }
    } catch {
      // Proceed if check fails due to temporary network issue; save will report actual error
    }

    const newProfile: SchoolProfile = {
      ...INITIAL_PORTAL_STATE.profile,
      schoolName: cleanName,
      ministryCode: input.ministryCode?.trim() || undefined,
      stageLabel: input.stageLabel.trim() || INITIAL_PORTAL_STATE.profile.stageLabel,
      educationDepartment:
        input.educationDepartment?.trim() || INITIAL_PORTAL_STATE.profile.educationDepartment,
      principalName: input.principalName.trim() || 'مدير المدرسة',
    };

    const newState: PortalState = {
      ...INITIAL_PORTAL_STATE,
      profile: newProfile,
      adminPin: cleanPin,
      teachers: [],
      evidences: [],
      initiativeProposals: [],
      cloudConfig: {
        ...INITIAL_PORTAL_STATE.cloudConfig,
        driveFolderName: `شواهد ${cleanName}`,
        driveBridgeReady: false,
      },
    };

    const saveRes = await saveSchoolToCloud(cleanSlug, {
      profile: newState.profile,
      adminPin: newState.adminPin,
      teachers: [],
      evidences: [],
      initiatives: newState.initiatives,
      initiativeProposals: [],
      cloudPublic: {
        driveFolderName: `شواهد ${cleanName}`,
        driveBridgeReady: false,
      },
    });

    if (!saveRes.ok) {
      return { ok: false, error: saveRes.error || 'تعذر إنشاء بوابة المدرسة في السحابة.' };
    }

    try {
      localStorage.setItem(`${STORAGE_KEY}_${cleanSlug}`, JSON.stringify(newState));
      localStorage.setItem(SCHOOL_ID_KEY, cleanSlug);
      const url = new URL(window.location.href);
      url.searchParams.set('school', cleanSlug);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }

    skipNextCloudSaveRef.current = true;
    hasLoadedRemoteRef.current = true;
    setLoggedInTeacherId(null);
    setState(newState);
    setSchoolIdState(cleanSlug);
    setHasActiveSchool(true);
    setIsAdmin(true);
    setCloudDbStatus('synced');
    setCloudDbError(null);
    return { ok: true, schoolId: cleanSlug };
  };

  const loginAdminWithMinistryCode = async (
    rawCode: string,
    rawPin: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const digitsOnly = cleanCivilId(rawCode);
    const cleanCode = sanitizeSchoolId(digitsOnly || rawCode);
    const pin = rawPin.trim();

    if (!rawCode.trim()) {
      return { ok: false, error: 'يرجى إدخال الرقم الوزاري للمدرسة.' };
    }
    if (!pin) {
      return { ok: false, error: 'يرجى إدخال الرمز السري لمدير المدرسة.' };
    }

    try {
      const remote = await fetchSchoolFromCloud(cleanCode);
      if (remote) {
        const expectedPin = remote.adminPin?.trim();
        const isMatch = expectedPin
          ? pin === expectedPin
          : pin === '1447' || pin === '2026' || pin === 'admin';
        if (!isMatch) {
          return {
            ok: false,
            error: 'الرمز السري غير صحيح للرقم الوزاري المُدخل.',
          };
        }

        const nextState: PortalState = {
          ...INITIAL_PORTAL_STATE,
          profile: remote.profile
            ? { ...INITIAL_PORTAL_STATE.profile, ...remote.profile }
            : INITIAL_PORTAL_STATE.profile,
          adminPin: remote.adminPin,
          domains:
            remote.domains && remote.domains.length > 0
              ? remote.domains
              : INITIAL_PORTAL_STATE.domains,
          standards:
            remote.standards && remote.standards.length > 0
              ? remote.standards
              : INITIAL_PORTAL_STATE.standards,
          indicators:
            remote.indicators && remote.indicators.length > 0
              ? remote.indicators
              : INITIAL_PORTAL_STATE.indicators,
          teachers: remote.teachers,
          evidences: remote.evidences,
          initiatives:
            remote.initiatives && remote.initiatives.length > 0
              ? remote.initiatives
              : INITIAL_PORTAL_STATE.initiatives,
          initiativeProposals: remote.initiativeProposals || [],
          cloudConfig: remote.cloudPublic
            ? {
                ...INITIAL_PORTAL_STATE.cloudConfig,
                driveFolderId: remote.cloudPublic.driveFolderId || '',
                driveFolderName:
                  remote.cloudPublic.driveFolderName ||
                  `شواهد ${remote.profile?.schoolName || 'المدرسة'}`,
                driveBridgeReady: Boolean(remote.cloudPublic.driveBridgeReady),
                driveOwnerEmail: remote.cloudPublic.driveOwnerEmail,
              }
            : INITIAL_PORTAL_STATE.cloudConfig,
        };

        try {
          localStorage.setItem(`${STORAGE_KEY}_${cleanCode}`, JSON.stringify(nextState));
          localStorage.setItem(SCHOOL_ID_KEY, cleanCode);
          const url = new URL(window.location.href);
          url.searchParams.set('school', cleanCode);
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }

        skipNextCloudSaveRef.current = true;
        hasLoadedRemoteRef.current = true;
        setLoggedInTeacherId(null);
        setState(nextState);
        setSchoolIdState(cleanCode);
        setHasActiveSchool(true);
        setIsAdmin(true);
        setCloudDbStatus('synced');
        setCloudDbError(null);
        return { ok: true };
      }

      // Fallback for default legacy school if not yet synced
      if (cleanCode === 'alfadilah-1' && (pin === '1447' || pin === '2026' || pin === 'admin')) {
        setActiveSchoolId('alfadilah-1');
        setIsAdmin(true);
        return { ok: true };
      }

      return {
        ok: false,
        error: `لا توجد بوابة مدرسة مسجلة بالرقم الوزاري «${rawCode.trim()}» — يمكنك إنشاء بوابة جديدة لمدرستك أولاً.`,
      };
    } catch {
      return {
        ok: false,
        error: 'تعذر التحقق من بيانات المدرسة حالياً — تأكد من الاتصال بالإنترنت وحاول مجدداً.',
      };
    }
  };

  const updateAdminPin = (newPin: string) => {
    const clean = newPin.trim();
    if (clean.length < 4) return;
    setState((prev) => ({ ...prev, adminPin: clean }));
  };

  const activateAccountCloudConfig = (rawEmail?: string | null) => {
    const email = rawEmail?.trim().toLowerCase();
    if (!email) return;
    setState((prev) => {
      const byEmail = prev.cloudConfigsByEmail || {};
      const existingForEmail = byEmail[email];
      if (existingForEmail) {
        return {
          ...prev,
          cloudConfig: { ...INITIAL_PORTAL_STATE.cloudConfig, ...existingForEmail, accountEmail: email },
        };
      }
      const prevEmail = prev.cloudConfig.accountEmail?.trim().toLowerCase();
      // If previous config belonged to a different account, start fresh for the newly signed-in email
      const nextConfig: CloudSyncConfig =
        prevEmail && prevEmail !== email
          ? { ...INITIAL_PORTAL_STATE.cloudConfig, accountEmail: email }
          : { ...INITIAL_PORTAL_STATE.cloudConfig, ...prev.cloudConfig, accountEmail: email };
      return {
        ...prev,
        cloudConfig: nextConfig,
        cloudConfigsByEmail: {
          ...byEmail,
          ...(prevEmail && prevEmail !== email ? { [prevEmail]: prev.cloudConfig } : {}),
          [email]: nextConfig,
        },
      };
    });
  };

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleConnected(true);
        activateAccountCloudConfig(user.email);
      },
      () => {
        setGoogleUser(null);
        setGoogleConnected(false);
      }
    );
    return () => unsub();
  }, []);

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  const connectGoogleWorkspace = async (): Promise<{ ok: boolean; error?: string }> => {
    setGoogleAuthLoading(true);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setGoogleConnected(true);
      activateAccountCloudConfig(res.user.email);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatGoogleAuthError(err) };
    } finally {
      setGoogleAuthLoading(false);
    }
  };

  const disconnectGoogleWorkspace = async (): Promise<void> => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setGoogleConnected(false);
  };

  const loggedInTeacher = useMemo(
    () => state.teachers.find((t) => t.id === loggedInTeacherId) || null,
    [state.teachers, loggedInTeacherId]
  );

  // Strictly count ONLY indicator evidences (initiative evidences are independent)
  const indicatorsWithMeta = useMemo<IndicatorWithMeta[]>(() => {
    const standardMap = new Map(state.standards.map((s) => [s.id, s]));
    const domainMap = new Map(state.domains.map((d) => [d.id, d]));

    return state.indicators.map((ind) => {
      const evidences = state.evidences.filter(
        (e) => !isInitiativeEvidence(e) && e.indicatorId === ind.id
      );
      const publishedCount = evidences.filter((e) => e.publishStatus === 'منشور').length;
      const standard = standardMap.get(ind.standardId);
      const domain = domainMap.get(ind.domainId);
      const computedScore =
        publishedCount === 0
          ? 0
          : Math.min(100, Math.max(ind.achievedScore, publishedCount >= 2 ? 96 : 90));
      return {
        ...ind,
        achievedScore: computedScore,
        evidences,
        publishedCount,
        isComplete: publishedCount > 0,
        standardName: standard?.name ?? '',
        standardCode: standard?.code ?? '',
        domainName: domain?.name ?? '',
        domainCode: domain?.code ?? '',
      };
    });
  }, [state.standards, state.domains, state.indicators, state.evidences]);

  // Independent metadata & teacher evidence counts for every school initiative
  const initiativesWithMeta = useMemo<InitiativeWithMeta[]>(() => {
    const domainMap = new Map(state.domains.map((d) => [d.id, d]));

    return state.initiatives.map((init) => {
      const evidences = state.evidences.filter(
        (e) => isInitiativeEvidence(e) && e.initiativeId === init.id
      );
      const publishedEvidences = evidences.filter((e) => e.publishStatus === 'منشور');
      const approvedEvidencesCount = publishedEvidences.filter(
        (e) => getEvidenceReviewStatus(e) === 'معتمد'
      ).length;
      const teacherKeys = new Set(
        publishedEvidences.map((e) => e.teacherId || e.teacherCivilId || e.teacherName)
      );
      return {
        ...init,
        evidences,
        publishedEvidencesCount: publishedEvidences.length,
        approvedEvidencesCount,
        participatingTeachersCount: teacherKeys.size,
        domainName: domainMap.get(init.domainId)?.name ?? '',
      };
    });
  }, [state.initiatives, state.evidences, state.domains]);

  const teacherStatsList = useMemo<TeacherStats[]>(() => {
    const indicatorDomainMap = new Map(state.indicators.map((i) => [i.id, i.domainId]));
    const initiativeDomainMap = new Map(state.initiatives.map((i) => [i.id, i.domainId]));

    return state.teachers
      .map((teacher) => {
        const evidences = state.evidences.filter(
          (e) =>
            e.teacherId === teacher.id ||
            (e.teacherCivilId && cleanCivilId(e.teacherCivilId) === cleanCivilId(teacher.civilId))
        );
        const indicatorEvidences = evidences.filter((e) => !isInitiativeEvidence(e));
        const initiativeEvidences = evidences.filter((e) => isInitiativeEvidence(e));

        const indicatorIds = new Set(
          indicatorEvidences.map((e) => e.indicatorId).filter(Boolean)
        );
        const initiativeIds = new Set(
          initiativeEvidences.map((e) => e.initiativeId).filter((id): id is string => Boolean(id))
        );

        const domainCounts = new Map<string, number>();
        evidences.forEach((ev) => {
          const domId = isInitiativeEvidence(ev)
            ? ev.initiativeId
              ? initiativeDomainMap.get(ev.initiativeId)
              : undefined
            : indicatorDomainMap.get(ev.indicatorId);
          if (domId) {
            domainCounts.set(domId, (domainCounts.get(domId) || 0) + 1);
          }
        });

        const domainBreakdown = state.domains.map((d) => ({
          domainId: d.id,
          domainName: d.shortName,
          count: domainCounts.get(d.id) || 0,
        }));

        const coveredDomainsCount = domainBreakdown.filter((d) => d.count > 0).length;
        const approvedEvidencesCount = evidences.filter(
          (e) => getEvidenceReviewStatus(e) === 'معتمد'
        ).length;
        const pendingReviewCount = evidences.filter(
          (e) => getEvidenceReviewStatus(e) === 'قيد المراجعة'
        ).length;
        const needsImprovementCount = evidences.filter(
          (e) => getEvidenceReviewStatus(e) === 'يحتاج تحسين'
        ).length;

        const tierLabel: TeacherStats['tierLabel'] =
          evidences.length >= 5 ||
          (approvedEvidencesCount >= 2 && initiativeEvidences.length >= 1)
            ? 'سفير التميز'
            : evidences.length >= 3
              ? 'مشارك متميز'
              : evidences.length >= 1
                ? 'نشط'
                : 'لم يرفع شواهد بعد';

        return {
          teacher,
          evidences,
          indicatorEvidences,
          initiativeEvidences,
          evidencesCount: evidences.length,
          indicatorEvidencesCount: indicatorEvidences.length,
          initiativeEvidencesCount: initiativeEvidences.length,
          coveredIndicatorsCount: indicatorIds.size,
          coveredInitiativesCount: initiativeIds.size,
          coveredDomainsCount,
          approvedEvidencesCount,
          pendingReviewCount,
          needsImprovementCount,
          domainBreakdown,
          tierLabel,
          lastUploadDate: evidences[0]?.executionDate || '—',
        };
      })
      .sort((a, b) => b.evidencesCount - a.evidencesCount);
  }, [state.teachers, state.evidences, state.indicators, state.initiatives, state.domains]);

  const getTeacherStatsById = (teacherId: string) =>
    teacherStatsList.find((ts) => ts.teacher.id === teacherId);

  const summary = useMemo<StageSummaryMetrics>(() => {
    const domainMetrics: DomainMetrics[] = state.domains.map((domain) => {
      const dStandards = state.standards.filter((s) => s.domainId === domain.id);
      const dIndicators = indicatorsWithMeta.filter((i) => i.domainId === domain.id);
      const completed = dIndicators.filter((i) => i.isComplete).length;
      const pending = dIndicators.length - completed;
      const evidencesCount = dIndicators.reduce((acc, i) => acc + i.publishedCount, 0);
      const completionRate =
        dIndicators.length > 0 ? Math.round((completed / dIndicators.length) * 100) : 0;

      return {
        domain,
        standardsCount: dStandards.length,
        indicatorsCount: dIndicators.length,
        completedIndicators: completed,
        pendingIndicators: pending,
        completionRate,
        evidencesCount,
      };
    });

    const indicatorsCount = indicatorsWithMeta.length;
    const completedIndicators = indicatorsWithMeta.filter((i) => i.isComplete).length;
    const pendingIndicators = indicatorsCount - completedIndicators;
    const publishedEvidences = state.evidences.filter((e) => e.publishStatus === 'منشور');
    const publishedEvidencesCount = publishedEvidences.length;
    const indicatorEvidencesCount = publishedEvidences.filter(
      (e) => !isInitiativeEvidence(e)
    ).length;
    const initiativeEvidencesCount = publishedEvidences.filter((e) =>
      isInitiativeEvidence(e)
    ).length;
    const approvedEvidencesCount = state.evidences.filter(
      (e) => getEvidenceReviewStatus(e) === 'معتمد'
    ).length;
    const pendingReviewEvidencesCount = state.evidences.filter(
      (e) => getEvidenceReviewStatus(e) === 'قيد المراجعة'
    ).length;
    const pendingProposalsCount = (state.initiativeProposals || []).filter(
      (p) => p.status === 'قيد المراجعة'
    ).length;

    const teachersCount = state.teachers.length;
    const activeTeachersCount = teacherStatsList.filter((t) => t.evidencesCount > 0).length;
    const teacherParticipationRate =
      teachersCount > 0 ? Math.round((activeTeachersCount / teachersCount) * 100) : 0;

    return {
      domainsCount: state.domains.length,
      standardsCount: state.standards.length,
      indicatorsCount,
      completedIndicators,
      pendingIndicators,
      completionRate:
        indicatorsCount > 0 ? Math.round((completedIndicators / indicatorsCount) * 100) : 0,
      publishedEvidencesCount,
      indicatorEvidencesCount,
      initiativeEvidencesCount,
      approvedEvidencesCount,
      pendingReviewEvidencesCount,
      totalEvidencesCount: state.evidences.length,
      initiativesCount: state.initiatives.filter((i) => i.published).length,
      pendingProposalsCount,
      teachersCount,
      activeTeachersCount,
      teacherParticipationRate,
      domainMetrics,
    };
  }, [state, indicatorsWithMeta, teacherStatsList]);

  const loginAsAdmin = (pin?: string) => {
    const expectedPin = state.adminPin?.trim();
    if (expectedPin) {
      if (pin && pin.trim() === expectedPin) {
        setIsAdmin(true);
        return true;
      }
      return false;
    }
    if (!pin || pin.trim() === '1447' || pin.trim() === '2026' || pin.trim() === 'admin') {
      setIsAdmin(true);
      return true;
    }
    return false;
  };

  const logoutAdmin = () => setIsAdmin(false);

  const loginTeacherByCivilId = (civilIdInput: string) => {
    const cleaned = cleanCivilId(civilIdInput);
    if (cleaned.length !== 10) {
      return { ok: false, error: 'يرجى إدخال رقم السجل المدني المكون من 10 أرقام بشكل صحيح.' };
    }
    const found = state.teachers.find((t) => cleanCivilId(t.civilId) === cleaned);
    if (!found) {
      return {
        ok: false,
        error:
          'رقم السجل المدني غير مسجل في قائمة معلمي ثانوية الفضيلة الأولى. يرجى مراجعة مدير المدرسة لإضافتك.',
      };
    }
    setLoggedInTeacherId(found.id);
    return { ok: true, teacher: found };
  };

  const logoutTeacher = () => setLoggedInTeacherId(null);

  const addTeacher = (input: { name: string; civilId: string; specialty?: string }) => {
    const name = input.name.trim();
    const civilId = cleanCivilId(input.civilId);
    if (name.length < 3) {
      return { ok: false, error: 'يرجى إدخال اسم المعلم الثلاثي أو الكامل.' };
    }
    if (civilId.length !== 10) {
      return { ok: false, error: 'رقم السجل المدني يجب أن يتكون من 10 أرقام.' };
    }
    if (state.teachers.some((t) => cleanCivilId(t.civilId) === civilId)) {
      return { ok: false, error: 'هذا السجل المدني مسجل مسبقاً في قائمة المعلمين.' };
    }
    const newTeacher: Teacher = {
      id: `tch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      civilId,
      specialty: input.specialty?.trim() || 'تعليم عام',
      createdAt: new Date().toLocaleDateString('ar-SA'),
    };
    setState((prev) => ({
      ...prev,
      teachers: [newTeacher, ...prev.teachers],
    }));
    return { ok: true, teacher: newTeacher };
  };

  const addTeachersBulk = (list: { name: string; civilId: string; specialty?: string }[]) => {
    const existing = new Set(state.teachers.map((t) => cleanCivilId(t.civilId)));
    const createdAt = new Date().toLocaleDateString('ar-SA');
    const toAdd: Teacher[] = [];
    let skippedCount = 0;

    list.forEach((item, idx) => {
      const civilId = cleanCivilId(item.civilId);
      const name = item.name.trim();
      if (!name || civilId.length !== 10 || existing.has(civilId)) {
        skippedCount += 1;
        return;
      }
      existing.add(civilId);
      toAdd.push({
        id: `tch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        civilId,
        specialty: item.specialty?.trim() || 'تعليم عام',
        createdAt,
      });
    });

    if (toAdd.length > 0) {
      setState((prev) => ({
        ...prev,
        teachers: [...toAdd, ...prev.teachers],
      }));
    }
    return { addedCount: toAdd.length, skippedCount };
  };

  const deleteTeacher = (teacherId: string) => {
    if (loggedInTeacherId === teacherId) {
      setLoggedInTeacherId(null);
    }
    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.filter((t) => t.id !== teacherId),
    }));
  };

  const addEvidence = (evidence: Omit<EvidenceItem, 'id'>) => {
    const newId = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const resolvedKind =
      evidence.targetKind ||
      (evidence.initiativeId && !evidence.indicatorId ? 'initiative' : 'indicator');

    const normalizedEvidence: EvidenceItem = {
      ...evidence,
      id: newId,
      targetKind: resolvedKind,
      indicatorId: resolvedKind === 'initiative' ? '' : evidence.indicatorId,
      reviewStatus: evidence.reviewStatus || 'قيد المراجعة',
    };

    setState((prev) => ({
      ...prev,
      evidences: [normalizedEvidence, ...prev.evidences],
      indicators:
        resolvedKind === 'indicator' && normalizedEvidence.indicatorId
          ? prev.indicators.map((ind) =>
              ind.id === normalizedEvidence.indicatorId
                ? {
                    ...ind,
                    lastUpdated:
                      normalizedEvidence.executionDate || new Date().toLocaleDateString('ar-SA'),
                    achievedScore: Math.max(ind.achievedScore, 92),
                  }
                : ind
            )
          : prev.indicators,
    }));
  };

  const updateEvidence = (evidence: EvidenceItem) => {
    setState((prev) => ({
      ...prev,
      evidences: prev.evidences.map((e) => (e.id === evidence.id ? evidence : e)),
    }));
  };

  const reviewEvidence = (
    evidenceId: string,
    reviewStatus: ReviewStatus,
    reviewNote?: string
  ) => {
    const reviewedAt = new Date().toLocaleDateString('ar-SA');
    setState((prev) => ({
      ...prev,
      evidences: prev.evidences.map((e) =>
        e.id === evidenceId
          ? {
              ...e,
              reviewStatus,
              reviewNote: reviewNote?.trim() || '',
              reviewedAt,
            }
          : e
      ),
    }));
  };

  const deleteEvidence = (evidenceId: string) => {
    setState((prev) => ({
      ...prev,
      evidences: prev.evidences.filter((e) => e.id !== evidenceId),
    }));
  };

  const updateImprovementNote = (indicatorId: string, note: ImprovementNote) => {
    setState((prev) => ({
      ...prev,
      indicators: prev.indicators.map((ind) =>
        ind.id === indicatorId ? { ...ind, improvementNote: note } : ind
      ),
    }));
  };

  const addDomain = (input: {
    name: string;
    code?: string;
    orderLabel?: string;
    description?: string;
  }): { ok: boolean; error?: string } => {
    const cleanName = input.name.trim();
    if (!cleanName) return { ok: false, error: 'يرجى إدخال اسم المجال.' };

    const nextNum = state.domains.length + 1;
    const cleanCode = input.code?.trim() || String(nextNum).padStart(2, '0');
    const domainId = `dom-${Date.now()}`;
    const defaultStdId = `std-${Date.now()}`;

    const newDomain: Domain = {
      id: domainId,
      code: cleanCode,
      orderLabel: input.orderLabel?.trim() || `المجال ${nextNum}`,
      name: cleanName,
      shortName: cleanName,
      description: input.description?.trim() || `مجال تقويم مدرسي: ${cleanName}.`,
      externalScore: 0,
      tier: 'التهيئة',
    };

    const defaultStandard: Standard = {
      id: defaultStdId,
      code: `${cleanCode.replace(/^0+/, '') || nextNum}-1`,
      domainId,
      name: `معيار ${cleanName}`,
      description: `المعيار الأساسي لمجال ${cleanName}.`,
    };

    setState((prev) => ({
      ...prev,
      domains: [...prev.domains, newDomain],
      standards: [...prev.standards, defaultStandard],
    }));
    return { ok: true };
  };

  const deleteDomain = (domainId: string) => {
    setState((prev) => ({
      ...prev,
      domains: prev.domains.filter((d) => d.id !== domainId),
      standards: prev.standards.filter((s) => s.domainId !== domainId),
      indicators: prev.indicators.filter((ind) => ind.domainId !== domainId),
    }));
  };

  const addIndicator = (input: {
    domainId: string;
    standardId?: string;
    code: string;
    officialText: string;
    criteriaDescription?: string;
  }): { ok: boolean; error?: string } => {
    const cleanCode = input.code.trim();
    const cleanText = input.officialText.trim();
    if (!input.domainId) return { ok: false, error: 'يرجى اختيار المجال.' };
    if (!cleanCode) return { ok: false, error: 'يرجى إدخال رمز المؤشر (مثال: 1-6-1-1).' };
    if (!cleanText) return { ok: false, error: 'يرجى إدخال نص المؤشر الرسمي.' };

    const duplicate = state.indicators.some(
      (i) => i.code.trim().toLowerCase() === cleanCode.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `يوجد مؤشر آخر مسجّل بنفس الرمز (${cleanCode}).` };
    }

    let resolvedStandardId = input.standardId?.trim() || '';
    let extraStandard: Standard | null = null;
    if (!resolvedStandardId || !state.standards.some((s) => s.id === resolvedStandardId)) {
      const existingDomStd = state.standards.find((s) => s.domainId === input.domainId);
      if (existingDomStd) {
        resolvedStandardId = existingDomStd.id;
      } else {
        const dom = state.domains.find((d) => d.id === input.domainId);
        resolvedStandardId = `std-${Date.now()}`;
        extraStandard = {
          id: resolvedStandardId,
          code: cleanCode.split('-').slice(0, 2).join('-') || '1-1',
          domainId: input.domainId,
          name: dom ? `معيار ${dom.name}` : 'معيار عام',
          description: 'معيار مضاف من إدارة المدرسة.',
        };
      }
    }

    const newIndicator: Indicator = {
      id: `ind-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: cleanCode,
      standardId: resolvedStandardId,
      domainId: input.domainId,
      officialText: cleanText,
      criteriaDescription: input.criteriaDescription?.trim() || cleanText,
      targetScore: 100,
      achievedScore: 0,
      lastUpdated: 'بانتظار التوثيق',
      improvementNote: {
        gapDescription: `يرجى رفع الشواهد الداعمة لتحقق المؤشر (${cleanCode}).`,
        requiredEvidences: 'وثائق وتقارير موثقة تدعم تحقق المؤشر.',
        committeeNotes: 'مؤشر مضاف من قِبل مدير المدرسة.',
        improvementPlan: 'توثيق شواهد المؤشر ومتابعة اعتماده.',
        nextFollowUpDate: '1448/02/15',
        responsibleLead: 'لجنة التميز والجودة المدرسية',
      },
    };

    setState((prev) => ({
      ...prev,
      standards: extraStandard ? [...prev.standards, extraStandard] : prev.standards,
      indicators: [...prev.indicators, newIndicator],
    }));
    return { ok: true };
  };

  const deleteIndicator = (indicatorId: string) => {
    setState((prev) => ({
      ...prev,
      indicators: prev.indicators.filter((ind) => ind.id !== indicatorId),
    }));
  };

  const updateIndicatorAssignments = (indicatorId: string, teacherIds: string[]) => {
    const uniqueIds = Array.from(new Set(teacherIds.filter(Boolean)));
    setState((prev) => ({
      ...prev,
      indicators: prev.indicators.map((ind) =>
        ind.id === indicatorId ? { ...ind, assignedTeacherIds: uniqueIds } : ind
      ),
    }));
  };

  const updateInitiativeAssignments = (initiativeId: string, teacherIds: string[]) => {
    const uniqueIds = Array.from(new Set(teacherIds.filter(Boolean)));
    setState((prev) => ({
      ...prev,
      initiatives: prev.initiatives.map((init) =>
        init.id === initiativeId ? { ...init, assignedTeacherIds: uniqueIds } : init
      ),
    }));
  };

  const upgradeToOfficialEtec2026 = () => {
    setState((prev) => ({
      ...prev,
      domains: OFFICIAL_ETEC_2026_DOMAINS,
      standards: OFFICIAL_ETEC_2026_STANDARDS,
      indicators: OFFICIAL_ETEC_2026_INDICATORS,
    }));
  };

  const addInitiative = (initiative: Omit<Initiative, 'id'>) => {
    const newId = `init-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      initiatives: [{ ...initiative, id: newId }, ...prev.initiatives],
    }));
  };

  const updateInitiative = (initiative: Initiative) => {
    setState((prev) => ({
      ...prev,
      initiatives: prev.initiatives.map((i) => (i.id === initiative.id ? initiative : i)),
    }));
  };

  const deleteInitiative = (initiativeId: string) => {
    setState((prev) => ({
      ...prev,
      initiatives: prev.initiatives.filter((i) => i.id !== initiativeId),
    }));
  };

  const submitInitiativeProposal = (
    proposal: Omit<InitiativeProposal, 'id' | 'submittedAt' | 'status'>
  ) => {
    const newProposal: InitiativeProposal = {
      ...proposal,
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      submittedAt: new Date().toISOString().slice(0, 10),
      status: 'قيد المراجعة',
    };
    setState((prev) => ({
      ...prev,
      initiativeProposals: [newProposal, ...(prev.initiativeProposals || [])],
    }));
  };

  const approveInitiativeProposal = (proposalId: string) => {
    setState((prev) => {
      const target = (prev.initiativeProposals || []).find((p) => p.id === proposalId);
      if (!target || target.status === 'معتمد') return prev;

      const createdInitiative: Initiative = {
        id: `init-${Date.now()}`,
        title: target.title,
        subtitle: target.subtitle || 'مبادرة نوعية مقترحة ومعتمدة في ثانوية الفضيلة الأولى',
        domainId: target.domainId,
        description: target.description,
        objectives:
          target.objectives.length > 0
            ? target.objectives
            : ['تفعيل المبادرة ميدانياً وتوثيق أثرها التعليمي والتربوي لدى الطلاب.'],
        measurableImpact:
          target.measurableImpact || 'تحقيق أثر إيجابي موثق على نواتج التعلم والبيئة المدرسية.',
        impactMetricValue: target.impactMetricValue || '100%',
        impactMetricLabel: target.impactMetricLabel || 'نسبة التنفيذ المستهدفة',
        targetAudience: target.targetAudience || 'طلاب ثانوية الفضيلة الأولى',
        executingEntity: `مبادرة المعلم ${target.teacherName}`,
        academicYear: prev.profile.academicYear.split(' ')[0] || '1447هـ',
        published: true,
        proposedByTeacherName: target.teacherName,
      };

      return {
        ...prev,
        initiatives: [createdInitiative, ...prev.initiatives],
        initiativeProposals: (prev.initiativeProposals || []).map((p) =>
          p.id === proposalId
            ? { ...p, status: 'معتمد', principalNote: 'تم اعتماد المقترح ونشره ضمن مبادرات المدرسة.' }
            : p
        ),
      };
    });
  };

  const rejectInitiativeProposal = (proposalId: string, principalNote?: string) => {
    setState((prev) => ({
      ...prev,
      initiativeProposals: (prev.initiativeProposals || []).map((p) =>
        p.id === proposalId
          ? {
              ...p,
              status: 'مرفوض',
              principalNote: principalNote?.trim() || 'لم يُعتمد المقترح في الدورة الحالية.',
            }
          : p
      ),
    }));
  };

  const deleteInitiativeProposal = (proposalId: string) => {
    setState((prev) => ({
      ...prev,
      initiativeProposals: (prev.initiativeProposals || []).filter((p) => p.id !== proposalId),
    }));
  };

  const updateSchoolProfile = (patch: Partial<SchoolProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const updateReadiness = (patch: Partial<ReadinessState>) => {
    setState((prev) => ({
      ...prev,
      readiness: { ...(prev.readiness || {}), ...patch },
    }));
  };

  const updateCloudConfig = (patch: Partial<CloudSyncConfig>) => {
    setState((prev) => {
      const activeEmail =
        googleUser?.email?.trim().toLowerCase() ||
        patch.accountEmail?.trim().toLowerCase() ||
        prev.cloudConfig.accountEmail?.trim().toLowerCase();
      const updated: CloudSyncConfig = {
        ...prev.cloudConfig,
        ...patch,
        ...(activeEmail ? { accountEmail: activeEmail } : {}),
      };
      return {
        ...prev,
        cloudConfig: updated,
        cloudConfigsByEmail: activeEmail
          ? { ...(prev.cloudConfigsByEmail || {}), [activeEmail]: updated }
          : prev.cloudConfigsByEmail,
      };
    });
  };

  const exportJsonBackup = (customFilePrefix?: string) => {
    const payload = {
      backupVersion: 2,
      exportedAt: new Date().toISOString(),
      schoolId,
      ...state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSchool = (state.profile.schoolName || schoolId || 'school')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-');
    const safeYear = (state.profile.academicYear || '1447')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = customFilePrefix
      ? `${customFilePrefix}-${safeSchool}-${safeYear}-${dateStamp}.json`
      : `نسخة-احتياطية-${safeSchool}-${safeYear}-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJsonBackup = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<PortalState>;
      if (!parsed?.profile || !Array.isArray(parsed.indicators)) {
        return { ok: false, message: 'تنسيق ملف النسخة الاحتياطية غير مطابق لبنية البوابة.' };
      }
      setState({
        ...INITIAL_PORTAL_STATE,
        ...parsed,
        profile: { ...INITIAL_PORTAL_STATE.profile, ...parsed.profile },
        domains: Array.isArray(parsed.domains) && parsed.domains.length > 0 ? parsed.domains : INITIAL_PORTAL_STATE.domains,
        standards: Array.isArray(parsed.standards) && parsed.standards.length > 0 ? parsed.standards : INITIAL_PORTAL_STATE.standards,
        indicators: parsed.indicators.map((ind) => ({
          ...ind,
          assignedTeacherIds: Array.isArray(ind.assignedTeacherIds) ? ind.assignedTeacherIds : [],
        })),
        initiatives: Array.isArray(parsed.initiatives)
          ? parsed.initiatives.map((init) => ({
              ...init,
              objectives: Array.isArray(init.objectives) ? init.objectives : [],
              assignedTeacherIds: Array.isArray(init.assignedTeacherIds) ? init.assignedTeacherIds : [],
            }))
          : INITIAL_PORTAL_STATE.initiatives,
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
        evidences: Array.isArray(parsed.evidences)
          ? parsed.evidences.map((ev) => ({
              ...ev,
              highlights: Array.isArray(ev.highlights) ? ev.highlights : [],
            }))
          : [],
        initiativeProposals: Array.isArray(parsed.initiativeProposals)
          ? parsed.initiativeProposals
          : [],
      });
      return { ok: true, message: 'تمت استعادة النسخة الاحتياطية وتحديث بيانات المدرسة بنجاح.' };
    } catch {
      return { ok: false, message: 'تعذر قراءة الملف؛ يرجى التأكد من أنه ملف JSON صالح.' };
    }
  };

  const startNewAcademicYear = (
    newAcademicYear: string,
    options?: { resetAssignments?: boolean; downloadArchiveFirst?: boolean }
  ) => {
    const cleanYear = newAcademicYear.trim();
    if (!cleanYear) return;
    if (options?.downloadArchiveFirst !== false) {
      exportJsonBackup('أرشيف-العام-الدراسي');
    }
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        academicYear: cleanYear,
      },
      evidences: [],
      initiativeProposals: [],
      readiness: {
        ...(prev.readiness || {}),
        visitDate: '',
        checkedItems: {},
      },
      indicators: options?.resetAssignments
        ? prev.indicators.map((ind) => ({ ...ind, assignedTeacherIds: [] }))
        : prev.indicators,
      initiatives: options?.resetAssignments
        ? prev.initiatives.map((init) => ({
            ...init,
            academicYear: cleanYear,
            assignedTeacherIds: [],
          }))
        : prev.initiatives.map((init) => ({
            ...init,
            academicYear: cleanYear,
          })),
    }));
  };

  const exportEvidenceCsv = () => {
    const indicatorMap = new Map(indicatorsWithMeta.map((i) => [i.id, i]));
    const initiativeMap = new Map(initiativesWithMeta.map((i) => [i.id, i]));

    const headers = [
      'مسار الشاهد',
      'المؤشر / المبادرة',
      'المجال',
      'عنوان الشاهد',
      'نوع الشاهد',
      'اسم المعلم',
      'حالة الاعتماد',
      'ملاحظة المدير',
      'تاريخ التنفيذ',
      'الملف / الرابط',
    ];

    const rows = state.evidences.map((ev) => {
      const isInit = isInitiativeEvidence(ev);
      const ind = !isInit ? indicatorMap.get(ev.indicatorId) : undefined;
      const init = isInit && ev.initiativeId ? initiativeMap.get(ev.initiativeId) : undefined;
      return [
        isInit ? 'مبادرة مدرسية' : 'مؤشر تقويم',
        isInit ? init?.title || ev.programName : ind ? `[${ind.code}] ${ind.officialText}` : ev.indicatorId,
        isInit ? init?.domainName || '—' : ind?.domainName || '—',
        ev.title,
        ev.type,
        ev.teacherName,
        getEvidenceReviewStatus(ev),
        ev.reviewNote || '—',
        ev.executionDate,
        ev.externalUrl || ev.fileName,
      ];
    });

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `سجل-شواهد-ثانوية-الفضيلة-الأولى-1447.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetToDefaults = () => {
    setState(INITIAL_PORTAL_STATE);
    setLoggedInTeacherId(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <PortalContext.Provider
      value={{
        state,
        schoolId,
        hasActiveSchool,
        setActiveSchoolId,
        exitToPlatformHome,
        loginAdminWithMinistryCode,
        createNewSchool,
        updateAdminPin,
        cloudDbStatus,
        cloudDbError,
        syncSchoolNow,
        isAdmin,
        darkMode,
        toggleDarkMode,
        googleUser,
        googleConnected,
        googleAuthLoading,
        connectGoogleWorkspace,
        disconnectGoogleWorkspace,
        loggedInTeacher,
        loginTeacherByCivilId,
        logoutTeacher,
        summary,
        indicatorsWithMeta,
        initiativesWithMeta,
        teacherStatsList,
        getTeacherStatsById,
        loginAsAdmin,
        logoutAdmin,
        addTeacher,
        addTeachersBulk,
        deleteTeacher,
        addEvidence,
        updateEvidence,
        reviewEvidence,
        deleteEvidence,
        updateImprovementNote,
        addDomain,
        deleteDomain,
        addIndicator,
        deleteIndicator,
        updateIndicatorAssignments,
        updateInitiativeAssignments,
        upgradeToOfficialEtec2026,
        addInitiative,
        updateInitiative,
        deleteInitiative,
        submitInitiativeProposal,
        approveInitiativeProposal,
        rejectInitiativeProposal,
        deleteInitiativeProposal,
        updateSchoolProfile,
        updateReadiness,
        updateCloudConfig,
        exportJsonBackup,
        importJsonBackup,
        startNewAcademicYear,
        exportEvidenceCsv,
        resetToDefaults,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used within PortalProvider');
  }
  return ctx;
}
