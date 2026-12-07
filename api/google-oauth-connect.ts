import type { IncomingMessage, ServerResponse } from 'node:http';

function getOrigin(req: IncomingMessage): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const origin = getOrigin(req);
  const url = new URL(req.url || '/', origin);
  const schoolId = (url.searchParams.get('schoolId') || 'alfadilah-1')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
  const schoolName = (url.searchParams.get('schoolName') || 'المدرسة').trim().slice(0, 120);

  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();

  if (!clientId || !clientSecret) {
    const fallback = `${origin}/?school=${encodeURIComponent(schoolId)}&driveBridge=missing_env#/admin`;
    res.statusCode = 302;
    res.setHeader('Location', fallback);
    res.end();
    return;
  }

  const redirectUri = `${origin}/api/google-oauth-callback`;
  const statePayload = Buffer.from(
    JSON.stringify({ schoolId, schoolName, returnOrigin: origin }),
    'utf8'
  ).toString('base64url');

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email'
  );
  authUrl.searchParams.set('state', statePayload);

  res.statusCode = 302;
  res.setHeader('Location', authUrl.toString());
  res.end();
}
