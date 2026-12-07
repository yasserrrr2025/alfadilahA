import {
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { firebaseApp } from './googleWorkspace';
import {
  EvidenceItem,
  Initiative,
  InitiativeProposal,
  SchoolProfile,
  Teacher,
} from '../types/portal';

const db = getFirestore(firebaseApp);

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
    // Also support ?school= inside the hash (e.g. #/teacher?school=xyz)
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

export function formatFirestoreError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : '';

  if (code === 'permission-denied') {
    return 'صلاحيات قاعدة البيانات السحابية (Firestore Rules) تمنع القراءة أو الكتابة — يرجى السماح بالوصول لمجموعة schools في Firebase Console.';
  }
  if (
    code === 'not-found' ||
    code === 'failed-precondition' ||
    msg.includes('Cloud Firestore API') ||
    msg.includes('database (default) does not exist')
  ) {
    return 'قاعدة البيانات السحابية (Cloud Firestore) غير مفعّلة بعد في مشروع Firebase — فعّلها من Firebase Console ← Build ← Firestore Database.';
  }
  if (code === 'unavailable') {
    return 'تعذر الاتصال بقاعدة البيانات السحابية حالياً — سيتم العمل محلياً والمزامنة عند عودة الاتصال.';
  }
  return msg || 'تعذر المزامنة مع قاعدة البيانات السحابية.';
}

export function subscribeToSchoolCloud(
  schoolId: string,
  onData: (data: RemoteSchoolPayload | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const cleanId = sanitizeSchoolId(schoolId);
  const ref = doc(db, 'schools', cleanId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const raw = snap.data() as Partial<RemoteSchoolPayload>;
      onData({
        schoolId: cleanId,
        profile: raw.profile as SchoolProfile,
        teachers: Array.isArray(raw.teachers) ? raw.teachers : [],
        evidences: Array.isArray(raw.evidences) ? raw.evidences : [],
        initiatives: Array.isArray(raw.initiatives) ? raw.initiatives : [],
        initiativeProposals: Array.isArray(raw.initiativeProposals) ? raw.initiativeProposals : [],
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      });
    },
    (err) => {
      onError(formatFirestoreError(err));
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
    const ref = doc(db, 'schools', cleanId);
    // Strip undefined values cleanly for Firestore
    const cleanPayload = JSON.parse(
      JSON.stringify({
        schoolId: cleanId,
        ...payload,
        updatedAt,
      })
    );
    await setDoc(ref, cleanPayload, { merge: true });
    return { ok: true, updatedAt };
  } catch (err) {
    return { ok: false, error: formatFirestoreError(err) };
  }
}
