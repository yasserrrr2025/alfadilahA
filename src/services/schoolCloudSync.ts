import {
  get,
  getDatabase,
  onValue,
  ref,
  set,
  Unsubscribe,
} from 'firebase/database';
import { firebaseApp } from './googleWorkspace';
import {
  Domain,
  EvidenceItem,
  ImprovementPlanItem,
  Indicator,
  Initiative,
  InitiativeProposal,
  MeetingMinuteRecord,
  ReadinessState,
  SchoolProfile,
  Standard,
  Teacher,
} from '../types/portal';

const DEFAULT_RTDB_URL = 'https://teatcher2-default-rtdb.firebaseio.com';
const env = import.meta.env as Record<string, string | undefined>;
const databaseURL = (env.VITE_FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).trim();
const rtdb = getDatabase(firebaseApp, databaseURL);

export interface CloudPublicInfo {
  driveFolderId?: string;
  driveFolderName?: string;
  driveBridgeReady?: boolean;
  driveOwnerEmail?: string;
}

export interface RemoteSchoolPayload {
  schoolId: string;
  profile: SchoolProfile;
  adminPin?: string;
  domains?: Domain[];
  standards?: Standard[];
  indicators?: Indicator[];
  teachers: Teacher[];
  evidences: EvidenceItem[];
  initiatives: Initiative[];
  initiativeProposals: InitiativeProposal[];
  readiness?: ReadinessState;
  cloudPublic?: CloudPublicInfo;
  updatedAt: string;
}

export type CloudDbStatus = 'idle' | 'loading' | 'synced' | 'saving' | 'error';

export function sanitizeSchoolId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  return cleaned || 'alfadilah-1';
}

export function getSchoolIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const fromSearch = searchParams.get('school');
    if (fromSearch && fromSearch.trim()) {
      return sanitizeSchoolId(fromSearch);
    }
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx !== -1) {
      const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
      const fromHash = hashParams.get('school');
      if (fromHash && fromHash.trim()) {
        return sanitizeSchoolId(fromHash);
      }
    }
  } catch {
    // ignore URL parse errors
  }
  return null;
}

export function buildSchoolUrl(schoolId: string, hashPath = '#/teacher'): string {
  if (typeof window === 'undefined') return '';
  const cleanId = sanitizeSchoolId(schoolId);
  const url = new URL(window.location.href);
  url.searchParams.set('school', cleanId);
  url.hash = hashPath.startsWith('#') ? hashPath : `#/${hashPath}`;
  return url.toString();
}

function normalizeArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val.filter(Boolean) as T[];
  if (val && typeof val === 'object') {
    return Object.values(val as Record<string, T>).filter(Boolean);
  }
  return [];
}

export function formatCloudDbError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (msg.toLowerCase().includes('permission_denied') || msg.toLowerCase().includes('permission denied')) {
    return 'صلاحيات Realtime Database تمنع القراءة أو الكتابة — تحقق من تبويب Rules في Firebase Realtime Database.';
  }
  return msg || 'تعذر المزامنة مع قاعدة البيانات السحابية.';
}

export async function checkSchoolExistsInCloud(schoolId: string): Promise<boolean> {
  const cleanId = sanitizeSchoolId(schoolId);
  const snap = await get(ref(rtdb, `schools/${cleanId}/schoolId`));
  return snap.exists();
}

export async function fetchSchoolFromCloud(schoolId: string): Promise<RemoteSchoolPayload | null> {
  const cleanId = sanitizeSchoolId(schoolId);
  const snap = await get(ref(rtdb, `schools/${cleanId}`));
  if (!snap.exists()) return null;
  const raw = snap.val() as Partial<RemoteSchoolPayload>;
  return {
    schoolId: cleanId,
    profile: raw.profile as SchoolProfile,
    adminPin: typeof raw.adminPin === 'string' ? raw.adminPin : undefined,
    domains: raw.domains ? normalizeArray<Domain>(raw.domains) : undefined,
    standards: raw.standards ? normalizeArray<Standard>(raw.standards) : undefined,
    indicators: raw.indicators
      ? normalizeArray<Indicator>(raw.indicators).map((ind) => ({
          ...ind,
          assignedTeacherIds: normalizeArray<string>(ind.assignedTeacherIds),
        }))
      : undefined,
    teachers: normalizeArray<Teacher>(raw.teachers),
    evidences: normalizeArray<EvidenceItem>(raw.evidences).map((ev) => ({
      ...ev,
      highlights: normalizeArray<string>(ev.highlights),
    })),
    initiatives: normalizeArray<Initiative>(raw.initiatives).map((init) => ({
      ...init,
      objectives: normalizeArray<string>(init.objectives),
      assignedTeacherIds: normalizeArray<string>(init.assignedTeacherIds),
    })),
    initiativeProposals: normalizeArray<InitiativeProposal>(raw.initiativeProposals).map((p) => ({
      ...p,
      objectives: normalizeArray<string>(p.objectives),
    })),
    readiness: raw.readiness
      ? {
          ...raw.readiness,
          improvementPlan: normalizeArray<ImprovementPlanItem>(raw.readiness.improvementPlan).map(
            (item) => ({
              ...item,
              responsibleTeacherIds: normalizeArray<string>(item.responsibleTeacherIds),
            })
          ),
          meetingMinutes: normalizeArray<MeetingMinuteRecord>(raw.readiness.meetingMinutes).map(
            (m) => ({
              ...m,
              attendeeTeacherIds: normalizeArray<string>(m.attendeeTeacherIds),
              attendeeNames: normalizeArray<string>(m.attendeeNames),
              agendaItems: normalizeArray<string>(m.agendaItems),
              recommendations: normalizeArray<string>(m.recommendations),
            })
          ),
          classroomObservationAssigneeIds: normalizeArray<string>(
            raw.readiness.classroomObservationAssigneeIds
          ),
          environmentInspectionAssigneeIds: normalizeArray<string>(
            raw.readiness.environmentInspectionAssigneeIds
          ),
        }
      : undefined,
    cloudPublic: raw.cloudPublic,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function subscribeToSchoolCloud(
  schoolId: string,
  onData: (data: RemoteSchoolPayload | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const cleanId = sanitizeSchoolId(schoolId);
  const schoolRef = ref(rtdb, `schools/${cleanId}`);
  return onValue(
    schoolRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const raw = snapshot.val() as Partial<RemoteSchoolPayload>;
      onData({
        schoolId: cleanId,
        profile: raw.profile as SchoolProfile,
        adminPin: typeof raw.adminPin === 'string' ? raw.adminPin : undefined,
        domains: raw.domains ? normalizeArray<Domain>(raw.domains) : undefined,
        standards: raw.standards ? normalizeArray<Standard>(raw.standards) : undefined,
        indicators: raw.indicators
          ? normalizeArray<Indicator>(raw.indicators).map((ind) => ({
              ...ind,
              assignedTeacherIds: normalizeArray<string>(ind.assignedTeacherIds),
            }))
          : undefined,
        teachers: normalizeArray<Teacher>(raw.teachers),
        evidences: normalizeArray<EvidenceItem>(raw.evidences).map((ev) => ({
          ...ev,
          highlights: normalizeArray<string>(ev.highlights),
        })),
        initiatives: normalizeArray<Initiative>(raw.initiatives).map((init) => ({
          ...init,
          objectives: normalizeArray<string>(init.objectives),
          assignedTeacherIds: normalizeArray<string>(init.assignedTeacherIds),
        })),
        initiativeProposals: normalizeArray<InitiativeProposal>(raw.initiativeProposals).map((p) => ({
          ...p,
          objectives: normalizeArray<string>(p.objectives),
        })),
        readiness: raw.readiness
      ? {
          ...raw.readiness,
          improvementPlan: normalizeArray<ImprovementPlanItem>(raw.readiness.improvementPlan).map(
            (item) => ({
              ...item,
              responsibleTeacherIds: normalizeArray<string>(item.responsibleTeacherIds),
            })
          ),
          meetingMinutes: normalizeArray<MeetingMinuteRecord>(raw.readiness.meetingMinutes).map(
            (m) => ({
              ...m,
              attendeeTeacherIds: normalizeArray<string>(m.attendeeTeacherIds),
              attendeeNames: normalizeArray<string>(m.attendeeNames),
              agendaItems: normalizeArray<string>(m.agendaItems),
              recommendations: normalizeArray<string>(m.recommendations),
            })
          ),
          classroomObservationAssigneeIds: normalizeArray<string>(
            raw.readiness.classroomObservationAssigneeIds
          ),
          environmentInspectionAssigneeIds: normalizeArray<string>(
            raw.readiness.environmentInspectionAssigneeIds
          ),
        }
      : undefined,
        cloudPublic: raw.cloudPublic,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      });
    },
    (err) => {
      onError(formatCloudDbError(err));
    }
  );
}

export async function saveSchoolToCloud(
  schoolId: string,
  payload: Omit<RemoteSchoolPayload, 'schoolId' | 'updatedAt'>
): Promise<{ ok: boolean; error?: string; updatedAt?: string }> {
  try {
    const cleanId = sanitizeSchoolId(schoolId);
    const updatedAt = new Date().toISOString();
    const schoolRef = ref(rtdb, `schools/${cleanId}`);
    const cleanPayload = JSON.parse(
      JSON.stringify({
        schoolId: cleanId,
        ...payload,
        updatedAt,
      })
    );
    await set(schoolRef, cleanPayload);
    return { ok: true, updatedAt };
  } catch (err) {
    return { ok: false, error: formatCloudDbError(err) };
  }
}

export function buildDomainSubfolderName(params: {
  domainCode?: string;
  domainName?: string;
  isInitiative?: boolean;
}): string {
  if (params.isInitiative) return '05 المبادرات المدرسية';
  if (params.domainName) {
    const code = (params.domainCode || '').trim();
    return code ? `${code} ${params.domainName.trim()}` : params.domainName.trim();
  }
  return 'شواهد عامة';
}

export async function uploadFileViaSchoolBridge(params: {
  schoolId: string;
  teacherCivilId: string;
  file: File;
  subfolderName?: string;
}): Promise<{ id: string; name: string; webViewLink: string; size: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/octet-stream',
    'x-school-id': sanitizeSchoolId(params.schoolId),
    'x-teacher-civil-id': params.teacherCivilId.trim(),
    'x-file-name': encodeURIComponent(params.file.name),
    'x-mime-type': params.file.type || 'application/octet-stream',
  };
  if (params.subfolderName && params.subfolderName.trim()) {
    headers['x-subfolder-name'] = encodeURIComponent(params.subfolderName.trim());
  }

  const res = await fetch('/api/upload-drive', {
    method: 'POST',
    headers,
    body: params.file,
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    webViewLink?: string;
    size?: string;
    error?: string;
  };

  if (!res.ok || !data.id) {
    throw new Error(data.error || `تعذر رفع الملف إلى مجلد المدرسة (${res.status}).`);
  }

  return {
    id: data.id,
    name: data.name || params.file.name,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
    size: data.size || `${Math.max(1, Math.round(params.file.size / 1024))} KB`,
  };
}
