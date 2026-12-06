import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { INITIAL_PORTAL_STATE } from '../data/seedData';
import {
  CloudSyncConfig,
  Domain,
  EvidenceItem,
  ImprovementNote,
  Indicator,
  Initiative,
  PortalState,
  SchoolProfile,
  Teacher,
} from '../types/portal';
import {
  initGoogleAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from '../services/googleWorkspace';
import { cleanCivilId } from '../services/smartExcel';

const STORAGE_KEY = 'alfadilah_first_high_portal_v3';
const THEME_KEY = 'alfadilah_theme_mode';

export interface IndicatorWithMeta extends Indicator {
  evidences: EvidenceItem[];
  publishedCount: number;
  isComplete: boolean;
  standardName: string;
  standardCode: string;
  domainName: string;
  domainCode: string;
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
  evidencesCount: number;
  coveredIndicatorsCount: number;
  coveredDomainsCount: number;
  domainBreakdown: { domainId: string; domainName: string; count: number }[];
  tierLabel: 'مشارك متميز' | 'نشط' | 'لم يرفع شواهد بعد';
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
  totalEvidencesCount: number;
  initiativesCount: number;
  teachersCount: number;
  activeTeachersCount: number;
  teacherParticipationRate: number;
  domainMetrics: DomainMetrics[];
}

interface PortalContextValue {
  state: PortalState;
  isAdmin: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  googleUser: User | null;
  googleConnected: boolean;
  googleAuthLoading: boolean;
  connectGoogleWorkspace: () => Promise<boolean>;
  disconnectGoogleWorkspace: () => Promise<void>;
  loggedInTeacher: Teacher | null;
  loginTeacherByCivilId: (civilId: string) => { ok: boolean; teacher?: Teacher; error?: string };
  logoutTeacher: () => void;
  summary: StageSummaryMetrics;
  indicatorsWithMeta: IndicatorWithMeta[];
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
  deleteEvidence: (evidenceId: string) => void;
  updateImprovementNote: (indicatorId: string, note: ImprovementNote) => void;
  addInitiative: (initiative: Omit<Initiative, 'id'>) => void;
  updateInitiative: (initiative: Initiative) => void;
  deleteInitiative: (initiativeId: string) => void;
  updateSchoolProfile: (patch: Partial<SchoolProfile>) => void;
  updateCloudConfig: (patch: Partial<CloudSyncConfig>) => void;
  exportJsonBackup: () => void;
  importJsonBackup: (rawJson: string) => { ok: boolean; message: string };
  exportEvidenceCsv: () => void;
  resetToDefaults: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PortalState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PortalState;
        if (parsed && parsed.profile && Array.isArray(parsed.domains) && Array.isArray(parsed.indicators)) {
          return {
            ...INITIAL_PORTAL_STATE,
            ...parsed,
            teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
            evidences: Array.isArray(parsed.evidences) ? parsed.evidences : [],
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
  });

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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleConnected(true);
      },
      () => {
        setGoogleUser(null);
        setGoogleConnected(false);
      }
    );
    return () => unsub();
  }, []);

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  const connectGoogleWorkspace = async (): Promise<boolean> => {
    setGoogleAuthLoading(true);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setGoogleConnected(true);
      return true;
    } catch {
      return false;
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

  const indicatorsWithMeta = useMemo<IndicatorWithMeta[]>(() => {
    const standardMap = new Map(state.standards.map((s) => [s.id, s]));
    const domainMap = new Map(state.domains.map((d) => [d.id, d]));

    return state.indicators.map((ind) => {
      const evidences = state.evidences.filter((e) => e.indicatorId === ind.id);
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

  const teacherStatsList = useMemo<TeacherStats[]>(() => {
    const indicatorDomainMap = new Map(state.indicators.map((i) => [i.id, i.domainId]));

    return state.teachers
      .map((teacher) => {
        const evidences = state.evidences.filter(
          (e) =>
            e.teacherId === teacher.id ||
            (e.teacherCivilId && cleanCivilId(e.teacherCivilId) === cleanCivilId(teacher.civilId))
        );
        const indicatorIds = new Set(evidences.map((e) => e.indicatorId));
        const domainCounts = new Map<string, number>();

        evidences.forEach((ev) => {
          const domId = indicatorDomainMap.get(ev.indicatorId);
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
        const tierLabel: TeacherStats['tierLabel'] =
          evidences.length >= 3
            ? 'مشارك متميز'
            : evidences.length >= 1
              ? 'نشط'
              : 'لم يرفع شواهد بعد';

        return {
          teacher,
          evidences,
          evidencesCount: evidences.length,
          coveredIndicatorsCount: indicatorIds.size,
          coveredDomainsCount,
          domainBreakdown,
          tierLabel,
          lastUploadDate: evidences[0]?.executionDate || '—',
        };
      })
      .sort((a, b) => b.evidencesCount - a.evidencesCount);
  }, [state.teachers, state.evidences, state.indicators, state.domains]);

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
    const publishedEvidencesCount = state.evidences.filter(
      (e) => e.publishStatus === 'منشور'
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
      totalEvidencesCount: state.evidences.length,
      initiativesCount: state.initiatives.filter((i) => i.published).length,
      teachersCount,
      activeTeachersCount,
      teacherParticipationRate,
      domainMetrics,
    };
  }, [state, indicatorsWithMeta, teacherStatsList]);

  const loginAsAdmin = (pin?: string) => {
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
    setState((prev) => ({
      ...prev,
      evidences: [{ ...evidence, id: newId }, ...prev.evidences],
      indicators: prev.indicators.map((ind) =>
        ind.id === evidence.indicatorId
          ? {
              ...ind,
              lastUpdated: evidence.executionDate || new Date().toLocaleDateString('ar-SA'),
              achievedScore: Math.max(ind.achievedScore, 92),
            }
          : ind
      ),
    }));
  };

  const updateEvidence = (evidence: EvidenceItem) => {
    setState((prev) => ({
      ...prev,
      evidences: prev.evidences.map((e) => (e.id === evidence.id ? evidence : e)),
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

  const updateSchoolProfile = (patch: Partial<SchoolProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const updateCloudConfig = (patch: Partial<CloudSyncConfig>) => {
    setState((prev) => ({
      ...prev,
      cloudConfig: { ...prev.cloudConfig, ...patch },
    }));
  };

  const exportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ثانوية-الفضيلة-الأولى-نسخة-احتياطية-1447.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJsonBackup = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson) as PortalState;
      if (!parsed?.profile || !Array.isArray(parsed.indicators)) {
        return { ok: false, message: 'تنسيق ملف النسخة الاحتياطية غير مطابق لبنية البوابة.' };
      }
      setState({
        ...INITIAL_PORTAL_STATE,
        ...parsed,
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
        evidences: Array.isArray(parsed.evidences) ? parsed.evidences : [],
      });
      return { ok: true, message: 'تم استيراد النسخة الاحتياطية وتحديث بيانات البوابة بنجاح.' };
    } catch {
      return { ok: false, message: 'تعذر قراءة الملف؛ يرجى التأكد من أنه ملف JSON صالح.' };
    }
  };

  const exportEvidenceCsv = () => {
    const headers = [
      'رمز المجال',
      'اسم المجال',
      'رمز المعيار',
      'رقم المؤشر',
      'نص المؤشر الرسمي',
      'حالة الإنجاز',
      'عدد الشواهد المنشورة',
      'عناوين الشواهد المرتبطة',
      'تاريخ آخر تحديث',
    ];
    const rows = indicatorsWithMeta.map((ind) => [
      ind.domainCode,
      ind.domainName,
      ind.standardCode,
      ind.code,
      ind.officialText,
      ind.isComplete ? 'مكتمل' : 'بانتظار الشواهد',
      String(ind.publishedCount),
      ind.evidences.map((e) => `${e.title} (${e.teacherName})`).join(' | '),
      ind.lastUpdated,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `مصفوفة-شواهد-ثانوية-الفضيلة-الأولى-1447.csv`;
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
        teacherStatsList,
        getTeacherStatsById,
        loginAsAdmin,
        logoutAdmin,
        addTeacher,
        addTeachersBulk,
        deleteTeacher,
        addEvidence,
        updateEvidence,
        deleteEvidence,
        updateImprovementNote,
        addInitiative,
        updateInitiative,
        deleteInitiative,
        updateSchoolProfile,
        updateCloudConfig,
        exportJsonBackup,
        importJsonBackup,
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
