import {
  getDatabase,
  onValue,
  ref,
  set,
  Unsubscribe,
} from 'firebase/database';
import { firebaseApp } from './googleWorkspace';
import {
  EvidenceItem,
  Initiative,
  InitiativeProposal,
  SchoolProfile,
  Teacher,
} from '../types/portal';

const DEFAULT_RTDB_URL = 'https://teatcher2-default-rtdb.firebaseio.com';
const env = import.meta.env as Record<string, string | undefined>;
const databaseURL = (env.VITE_FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).trim();
const rtdb = getDatabase(firebaseApp, databaseURL);

export interface RemoteSchoolPayload {
  schoolId: string;
  profile: SchoolProfile;
  teachers: Teacher[];
  evidences: EvidenceItem[];
  initiatives: Initiative[];
  initiativeProposals: InitiativeProposal[];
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
        teachers: normalizeArray<Teacher>(raw.teachers),
        evidences: normalizeArray<EvidenceItem>(raw.evidences),
        initiatives: normalizeArray<Initiative>(raw.initiatives),
        initiativeProposals: normalizeArray<InitiativeProposal>(raw.initiativeProposals),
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
