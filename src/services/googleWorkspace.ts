import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import { EvidenceItem, Initiative, Teacher } from '../types/portal';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
];

const env = import.meta.env as Record<string, string | undefined>;
const trimEnv = (val?: string) => (val || '').trim();
const hasCustomFirebaseEnv = Boolean(
  trimEnv(env.VITE_FIREBASE_API_KEY) &&
    trimEnv(env.VITE_FIREBASE_AUTH_DOMAIN) &&
    trimEnv(env.VITE_FIREBASE_PROJECT_ID)
);

const firebaseConfig = hasCustomFirebaseEnv
  ? {
      apiKey: trimEnv(env.VITE_FIREBASE_API_KEY),
      authDomain: trimEnv(env.VITE_FIREBASE_AUTH_DOMAIN),
      projectId: trimEnv(env.VITE_FIREBASE_PROJECT_ID),
      storageBucket: trimEnv(env.VITE_FIREBASE_STORAGE_BUCKET),
      messagingSenderId: trimEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
      appId: trimEnv(env.VITE_FIREBASE_APP_ID),
    }
  : defaultFirebaseConfig;

export function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `النطاق (${host}) غير مضاف ضمن Authorized domains في Firebase لمشروع (${firebaseConfig.projectId}). أضف «${host}» في Firebase → Authentication → Settings → Authorized domains ثم أعد المحاولة.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'منع المتصفح فتح نافذة تسجيل الدخول المنبثقة — يرجى السماح بالنوافذ المنبثقة (Pop-ups) لهذا الموقع ثم إعادة المحاولة.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.';
  }
  if (code === 'auth/operation-not-allowed') {
    return `تسجيل الدخول بحساب Google غير مفعّل في Firebase لمشروع (${firebaseConfig.projectId}) — فعّله من Authentication → Sign-in method → Google.`;
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/api-key-not-valid.-please-pass-a-valid-api-key.') {
    return 'قيمة VITE_FIREBASE_API_KEY غير صالحة — تحقق من نسخها بدقة بدون مسافات ثم أعد النشر.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بخوادم Google — تحقق من اتصال الإنترنت وأعد المحاولة.';
  }
  return code
    ? `تعذر الاتصال بحساب Google (${code} — مشروع: ${firebaseConfig.projectId}).`
    : msg || 'تعذر الاتصال بحساب Google.';
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseApp = app;
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory token cache (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('تعذر الحصول على رمز الوصول لخدمات Google Drive و Google Sheets.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleWorkspace = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

async function googleFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('يرجى تسجيل الدخول بحساب Google أولاً لتفعيل الربط السحابي.');
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`فشل الاتصال بخدمة Google (${res.status}): ${errText.slice(0, 180)}`);
  }
  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

/**
 * Ensures or creates the dedicated Drive folder inside the signed-in user's Google Drive
 */
export async function ensureSchoolDriveFolder(
  folderName = 'شواهد ثانوية الفضيلة الأولى'
): Promise<{ id: string; name: string }> {
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${folderName.replace(/'/g, "\\'")}' and trashed=false`
  );
  const existing = await googleFetch<{ files?: { id: string; name: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`
  );
  if (existing.files && existing.files.length > 0) {
    return existing.files[0];
  }

  return googleFetch<{ id: string; name: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
}

/**
 * Ensures or creates a subfolder inside a parent Google Drive folder
 */
export async function ensureDriveSubfolder(
  parentFolderId: string,
  subfolderName: string
): Promise<string> {
  const safeName = subfolderName.trim().slice(0, 80);
  if (!safeName) return parentFolderId;
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and '${parentFolderId}' in parents and name='${safeName.replace(/'/g, "\\'")}' and trashed=false`
  );
  const existing = await googleFetch<{ files?: { id: string; name: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`
  );
  if (existing.files && existing.files.length > 0) {
    return existing.files[0].id;
  }
  const created = await googleFetch<{ id: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: safeName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId],
      }),
    }
  );
  return created.id || parentFolderId;
}

/**
 * Uploads an evidence file to Google Drive inside the signed-in user's school folder (or domain subfolder)
 */
export async function uploadFileToGoogleDrive(
  file: File,
  folderId?: string,
  subfolderName?: string
): Promise<{ id: string; name: string; webViewLink: string; size: string }> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('يرجى تسجيل الدخول بحساب Google أولاً لرفع الملفات إلى Drive.');
  }

  const performUpload = async (targetFolderId: string) => {
    const metadata = {
      name: file.name,
      parents: [targetFolderId],
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', file);

    return fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,size',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      }
    );
  };

  let rootFolderId = folderId || (await ensureSchoolDriveFolder()).id;
  let targetFolderId = subfolderName
    ? await ensureDriveSubfolder(rootFolderId, subfolderName).catch(() => rootFolderId)
    : rootFolderId;
  let res = await performUpload(targetFolderId);

  // If cached folderId belonged to another account or was removed, recreate folder on active account
  if ((res.status === 403 || res.status === 404) && folderId) {
    rootFolderId = (await ensureSchoolDriveFolder()).id;
    targetFolderId = subfolderName
      ? await ensureDriveSubfolder(rootFolderId, subfolderName).catch(() => rootFolderId)
      : rootFolderId;
    res = await performUpload(targetFolderId);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`فشل رفع الملف إلى Google Drive (${res.status}): ${errText.slice(0, 140)}`);
  }

  const uploaded = (await res.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
    size?: string;
  };

  const sizeBytes = Number(uploaded.size || file.size || 0);
  const formattedSize =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

  return {
    id: uploaded.id,
    name: uploaded.name,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    size: formattedSize,
  };
}

/**
 * Creates a structured Google Spreadsheet for Al-Fadilah First High School
 */
export async function createSchoolGoogleSheet(
  schoolName = 'ثانوية الفضيلة الأولى',
  academicYear = '1447هـ'
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}> {
  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
  }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: {
        title: `بوابة ${schoolName} — المعلمون والشواهد ${academicYear}`,
      },
      sheets: [
        { properties: { title: 'المعلمون', rightToLeft: true } },
        { properties: { title: 'الشواهد', rightToLeft: true } },
        { properties: { title: 'المبادرات', rightToLeft: true } },
      ],
    }),
  });

  // Initialize headers
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `'المعلمون'!A1:D1`,
            values: [['اسم المعلم', 'السجل المدني', 'التخصص', 'تاريخ الإضافة']],
          },
          {
            range: `'الشواهد'!A1:J1`,
            values: [
              [
                'رقم المؤشر',
                'عنوان الشاهد',
                'نوع الشاهد',
                'اسم المعلم',
                'السجل المدني',
                'البرنامج / المبادرة',
                'تاريخ التنفيذ',
                'اسم الملف',
                'رابط Google Drive',
                'الملخص',
              ],
            ],
          },
          {
            range: `'المبادرات'!A1:E1`,
            values: [['اسم المبادرة', 'المجال', 'المؤشر الكمي', 'الأثر المحقق', 'العام الدراسي']],
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    title: created.properties.title,
  };
}

/**
 * Fetches spreadsheet metadata (title and actual sheet tab names)
 */
export async function getSpreadsheetMetadata(spreadsheetIdInput: string): Promise<{
  spreadsheetId: string;
  title: string;
  sheets: string[];
}> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdInput);
  const meta = await googleFetch<{
    properties: { title: string };
    sheets: { properties: { title: string } }[];
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties.title`
  );

  return {
    spreadsheetId,
    title: meta.properties?.title || 'جدول Google Sheets',
    sheets: (meta.sheets || []).map((s) => s.properties.title),
  };
}

/**
 * Reads raw rows from a discovered sheet tab in Google Sheets
 */
export async function readSheetRows(
  spreadsheetIdInput: string,
  sheetTitle?: string
): Promise<{ spreadsheetId: string; title: string; sheetTitle: string; rows: string[][] }> {
  const meta = await getSpreadsheetMetadata(spreadsheetIdInput);
  const chosenTab =
    sheetTitle && meta.sheets.includes(sheetTitle)
      ? sheetTitle
      : meta.sheets.find((s) => s.includes('معلم') || s.includes('موظف')) || meta.sheets[0];

  if (!chosenTab) {
    throw new Error('لم يتم العثور على أي ورقة عمل داخل ملف Google Sheets.');
  }

  const encodedRange = encodeURIComponent(`'${chosenTab}'!A1:Z500`);
  const data = await googleFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${meta.spreadsheetId}/values/${encodedRange}`
  );

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.title,
    sheetTitle: chosenTab,
    rows: data.values || [],
  };
}

/**
 * Syncs Teachers, Evidences, and Initiatives to the connected Google Spreadsheet.
 * Callers MUST present a confirmation modal before executing this mutating call.
 */
export async function syncPortalDataToGoogleSheet(
  spreadsheetIdInput: string,
  teachers: Teacher[],
  evidences: EvidenceItem[],
  initiatives: Initiative[],
  indicatorCodeMap: Map<string, string>,
  domainNameMap: Map<string, string>
): Promise<{ updatedAt: string; teachersSynced: number; evidencesSynced: number }> {
  const meta = await getSpreadsheetMetadata(spreadsheetIdInput);
  const spreadsheetId = meta.spreadsheetId;

  const teacherTab =
    meta.sheets.find((s) => s.includes('معلم') || s.includes('موظف')) || meta.sheets[0];
  const evidenceTab = meta.sheets.find((s) => s.includes('شواهد') || s.includes('شاهد'));
  const initiativeTab = meta.sheets.find((s) => s.includes('مبادرات'));

  const clearRanges: string[] = [];
  const dataUpdates: { range: string; values: string[][] }[] = [];

  if (teacherTab) {
    clearRanges.push(`'${teacherTab}'!A1:D1000`);
    dataUpdates.push({
      range: `'${teacherTab}'!A1`,
      values: [
        ['اسم المعلم', 'السجل المدني', 'التخصص', 'تاريخ الإضافة'],
        ...teachers.map((t) => [t.name, t.civilId, t.specialty || 'تعليم عام', t.createdAt]),
      ],
    });
  }

  if (evidenceTab) {
    const initTitleMap = new Map(initiatives.map((i) => [i.id, i.title]));
    clearRanges.push(`'${evidenceTab}'!A1:L1000`);
    dataUpdates.push({
      range: `'${evidenceTab}'!A1`,
      values: [
        [
          'مسار الشاهد',
          'المؤشر / المبادرة',
          'عنوان الشاهد',
          'نوع الشاهد',
          'اسم المعلم',
          'السجل المدني',
          'البرنامج / المبادرة',
          'حالة الاعتماد',
          'تاريخ التنفيذ',
          'اسم الملف',
          'رابط Google Drive',
          'الملخص',
        ],
        ...evidences.map((e) => {
          const isInit = e.targetKind === 'initiative' || (!e.indicatorId && Boolean(e.initiativeId));
          const targetCol = isInit
            ? (e.initiativeId && initTitleMap.get(e.initiativeId)) || e.programName || 'مبادرة'
            : indicatorCodeMap.get(e.indicatorId) || e.indicatorId;
          return [
            isInit ? 'مبادرة مدرسية' : 'مؤشر تقويم',
            targetCol,
            e.title,
            e.type,
            e.teacherName,
            e.teacherCivilId || '',
            e.programName,
            e.reviewStatus || 'قيد المراجعة',
            e.executionDate,
            e.fileName,
            e.externalUrl || '',
            e.summary,
          ];
        }),
      ],
    });
  }

  if (initiativeTab) {
    clearRanges.push(`'${initiativeTab}'!A1:F500`);
    dataUpdates.push({
      range: `'${initiativeTab}'!A1`,
      values: [
        ['اسم المبادرة', 'المجال', 'عدد شواهد المعلمين', 'المؤشر الكمي', 'الأثر المحقق', 'العام الدراسي'],
        ...initiatives.map((i) => {
          const count = evidences.filter(
            (e) =>
              (e.targetKind === 'initiative' || (!e.indicatorId && Boolean(e.initiativeId))) &&
              e.initiativeId === i.id
          ).length;
          return [
            i.title,
            domainNameMap.get(i.domainId) || '',
            String(count),
            i.impactMetricValue,
            i.measurableImpact,
            i.academicYear,
          ];
        }),
      ],
    });
  }

  if (clearRanges.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ranges: clearRanges }),
      }
    );
  }

  if (dataUpdates.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: dataUpdates,
        }),
      }
    );
  }

  return {
    updatedAt: new Date().toLocaleString('ar-SA'),
    teachersSynced: teachers.length,
    evidencesSynced: evidences.length,
  };
}
