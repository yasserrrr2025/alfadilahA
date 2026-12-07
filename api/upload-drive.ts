import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_RTDB_URL = 'https://teatcher2-default-rtdb.firebaseio.com';

export const config = {
  api: {
    bodyParser: false,
  },
};

function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

async function readRawBody(req: IncomingMessage, maxBytes = 4.4 * 1024 * 1024): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('حجم الملف يتجاوز الحد المسموح للرفع المباشر (4 MB).');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function cleanDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

async function ensureSubfolder(
  accessToken: string,
  parentFolderId: string,
  subfolderName: string
): Promise<string> {
  const safeName = subfolderName.trim().slice(0, 80);
  if (!safeName) return parentFolderId;
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and '${parentFolderId}' in parents and name='${safeName.replace(/'/g, "\\'")}' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: { id: string }[] };
    if (found.files && found.files.length > 0) {
      return found.files[0].id;
    }
  }
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: safeName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentFolderId],
    }),
  });
  if (createRes.ok) {
    const created = (await createRes.json()) as { id?: string };
    if (created.id) return created.id;
  }
  return parentFolderId;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return sendJson(res, 503, {
      error: 'لم يتم إعداد متغيرات GOOGLE_OAUTH_CLIENT_ID و GOOGLE_OAUTH_CLIENT_SECRET في Vercel بعد.',
    });
  }

  const schoolId = String(req.headers['x-school-id'] || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
  const teacherCivilId = cleanDigits(String(req.headers['x-teacher-civil-id'] || ''));
  const fileName = decodeURIComponent(String(req.headers['x-file-name'] || 'evidence.pdf'));
  const mimeType = String(req.headers['x-mime-type'] || 'application/octet-stream');
  const subfolderName = req.headers['x-subfolder-name']
    ? decodeURIComponent(String(req.headers['x-subfolder-name']))
    : '';

  if (!schoolId || !teacherCivilId) {
    return sendJson(res, 400, { error: 'بيانات المدرسة أو السجل المدني للمعلم غير مكتملة.' });
  }

  const rtdbBase = (process.env.VITE_FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).replace(/\/$/, '');

  try {
    // 1. Verify teacher belongs to this school
    const teachersRes = await fetch(`${rtdbBase}/schools/${encodeURIComponent(schoolId)}/teachers.json`);
    const teachersRaw = teachersRes.ok ? await teachersRes.json() : null;
    const teachersList: { civilId?: string }[] = Array.isArray(teachersRaw)
      ? teachersRaw
      : teachersRaw && typeof teachersRaw === 'object'
        ? Object.values(teachersRaw)
        : [];

    const isRegistered = teachersList.some(
      (t) => t && t.civilId && cleanDigits(String(t.civilId)) === teacherCivilId
    );
    if (!isRegistered) {
      return sendJson(res, 403, { error: 'السجل المدني غير مسجل ضمن معلمي هذه المدرسة.' });
    }

    // 2. Load this school's Drive refresh token & folderId
    const secretRes = await fetch(
      `${rtdbBase}/schoolDriveSecrets/${encodeURIComponent(schoolId)}.json`
    );
    const secret = secretRes.ok
      ? ((await secretRes.json()) as {
          refreshToken?: string;
          folderId?: string;
        } | null)
      : null;

    if (!secret?.refreshToken || !secret?.folderId) {
      return sendJson(res, 400, {
        error: 'لم يقم مدير المدرسة بتفعيل الرفع التلقائي إلى Google Drive لهذه المدرسة بعد.',
      });
    }

    // 3. Read file bytes
    const fileBuffer = await readRawBody(req);
    if (fileBuffer.length === 0) {
      return sendJson(res, 400, { error: 'الملف المرفوع فارغ.' });
    }

    // 4. Refresh Google access token for this school's Gmail
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: secret.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return sendJson(res, 502, {
        error: 'انتهت صلاحية ربط Google Drive للمدرسة — يرجى إعادة التفعيل من لوحة مدير المدرسة.',
      });
    }

    // 5. Resolve domain subfolder inside school Drive folder, then upload via multipart/related
    const targetFolderId = subfolderName
      ? await ensureSubfolder(tokenJson.access_token, secret.folderId, subfolderName)
      : secret.folderId;

    const boundary = `basmat_injaz_${Date.now()}`;
    const metadataPart = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({
        name: fileName,
        parents: [targetFolderId],
      })}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      'utf8'
    );
    const closingPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    const multipartBody = Buffer.concat([metadataPart, fileBuffer, closingPart]);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,size',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      return sendJson(res, 502, {
        error: `فشل رفع الملف إلى Google Drive الخاص بالمدرسة (${uploadRes.status}): ${errText.slice(0, 140)}`,
      });
    }

    const uploaded = (await uploadRes.json()) as {
      id: string;
      name: string;
      webViewLink?: string;
      size?: string;
    };

    // 6. Make file viewable via link so school principal & reviewers can preview it directly
    await fetch(`https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    }).catch(() => {});

    const sizeBytes = Number(uploaded.size || fileBuffer.length);
    const formattedSize =
      sizeBytes >= 1024 * 1024
        ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

    return sendJson(res, 200, {
      id: uploaded.id,
      name: uploaded.name || fileName,
      webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
      size: formattedSize,
    });
  } catch (err) {
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء الرفع السحابي.',
    });
  }
}
