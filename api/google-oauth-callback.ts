import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_RTDB_URL = 'https://teatcher2-default-rtdb.firebaseio.com';

function getOrigin(req: IncomingMessage): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

async function ensureFolder(accessToken: string, folderName: string): Promise<{ id: string; name: string }> {
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${folderName.replace(/'/g, "\\'")}' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: { id: string; name: string }[] };
    if (found.files && found.files.length > 0) {
      return found.files[0];
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error('Failed to create Google Drive folder');
  }
  return (await createRes.json()) as { id: string; name: string };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const origin = getOrigin(req);
  const url = new URL(req.url || '/', origin);
  const code = url.searchParams.get('code');
  const rawState = url.searchParams.get('state') || '';

  let schoolId = 'alfadilah-1';
  let schoolName = 'المدرسة';
  let returnOrigin = origin;

  try {
    const parsed = JSON.parse(Buffer.from(rawState, 'base64url').toString('utf8')) as {
      schoolId?: string;
      schoolName?: string;
      returnOrigin?: string;
    };
    if (parsed.schoolId) schoolId = parsed.schoolId.replace(/[^a-z0-9-_]/g, '-');
    if (parsed.schoolName) schoolName = parsed.schoolName;
    if (parsed.returnOrigin) returnOrigin = parsed.returnOrigin;
  } catch {
    // ignore malformed state
  }

  if (!code) {
    res.statusCode = 302;
    res.setHeader('Location', `${returnOrigin}/?school=${encodeURIComponent(schoolId)}&driveBridge=cancelled#/admin`);
    res.end();
    return;
  }

  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
  const rtdbBase = (process.env.VITE_FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).replace(/\/$/, '');

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/google-oauth-callback`,
        grant_type: 'authorization_code',
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      error?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token || !tokenJson.refresh_token) {
      throw new Error(tokenJson.error || 'Missing refresh_token from Google OAuth');
    }

    // Fetch owner email
    let ownerEmail = '';
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (userRes.ok) {
      const userJson = (await userRes.json()) as { email?: string };
      ownerEmail = userJson.email || '';
    }

    // Ensure dedicated folder in this school's Google Drive
    const folder = await ensureFolder(tokenJson.access_token, `شواهد ${schoolName}`);

    // Save refresh_token in isolated server-side node
    await fetch(`${rtdbBase}/schoolDriveSecrets/${encodeURIComponent(schoolId)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: tokenJson.refresh_token,
        folderId: folder.id,
        folderName: folder.name,
        ownerEmail,
        updatedAt: new Date().toISOString(),
      }),
    });

    // Update public school cloud status (NO secrets)
    await fetch(`${rtdbBase}/schools/${encodeURIComponent(schoolId)}/cloudPublic.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        driveBridgeReady: true,
        driveFolderId: folder.id,
        driveFolderName: folder.name,
        driveOwnerEmail: ownerEmail,
      }),
    });

    res.statusCode = 302;
    res.setHeader(
      'Location',
      `${returnOrigin}/?school=${encodeURIComponent(schoolId)}&driveBridge=ok#/admin`
    );
    res.end();
  } catch {
    res.statusCode = 302;
    res.setHeader(
      'Location',
      `${returnOrigin}/?school=${encodeURIComponent(schoolId)}&driveBridge=error#/admin`
    );
    res.end();
  }
}
