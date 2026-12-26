// Server-only staff check. A subscription or a Discord member role never
// grants chart access. Read the user's current record on every request.
import { currentUser, getCookie, SESSION_COOKIE, b64urlDecode, validEmail } from './_lib.js';
import { isAdmin } from './api/admin.js';
import { staffOf } from './_staff.js';

const locked = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vary': 'Cookie',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"
};

const pagePolicy = locked['Content-Security-Policy'] +
  "; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'";

// Only verified staff can see a support code. Never include provider text,
// exception messages, private content or account information in the response.
const chartCodes = new Map([
  ['setup', 'CHART-SETUP'], ['source', 'CHART-SOURCE'], ['redirect', 'CHART-REDIRECT'],
  ['response', 'CHART-RESPONSE'], ['connection', 'CHART-CONNECTION']
]);

async function verifiedSession(context) {
  const { request, env } = context;
  if (typeof env.SESSION_SECRET !== 'string' || !env.SESSION_SECRET.trim()) return null;
  let token;
  try { token = getCookie(request, SESSION_COOKIE); } catch { return null; }
  // Reject ambiguous cookies and additional segments before using currentUser.
  const cookies = (request.headers.get('Cookie') || '').split(';');
  if (cookies.filter(c => c.trim().startsWith(SESSION_COOKIE + '=')).length !== 1 ||
      !token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
  const user = await currentUser(context);
  if (!user) return null;
  // currentUser verified the signature and resolved the live database row.
  // Only accept the uid/expiration shape produced by startSession.
  const session = JSON.parse(new TextDecoder().decode(b64urlDecode(token.split('.')[0])));
  if (typeof session.uid !== 'string' || !session.uid.trim() || session.uid !== user.id ||
      !Number.isFinite(session.exp) || session.exp <= Date.now() / 1000) return null;
  return user;
}

export async function privateChart(context, load, html = false) {
  const reject = (status, error, code) => {
    const headers = {...locked};
    if (status === 405) headers.Allow = 'GET';
    if (!html) return Response.json({error}, {status, headers});
    const text = status === 401 ? 'Sign in to continue.' : status === 403 ? 'Access denied.' :
      status === 405 ? 'Method not allowed.' : code ?
        'Chart unavailable. Please retry. If it persists, report code ' + code + '.' : 'Chart unavailable.';
    return new Response(text, {status, headers: {...headers, 'Content-Type': 'text/plain; charset=utf-8'}});
  };
  if (context.request.method !== 'GET') return reject(405, 'method');
  try {
    const user = await verifiedSession(context);
    if (!user) return reject(401, 'signin');
    if (user.email_ok !== 1 || typeof user.email !== 'string' || !validEmail(user.email) ||
        !(isAdmin(context.env, user) || await staffOf(context.env, user))) {
      return reject(403, 'forbidden');
    }
    const data = await load(context.env);
    if (!html) return Response.json(data, {headers: locked});
    if (typeof data !== 'string' || !/^<!doctype html>/i.test(data)) {
      return reject(503, 'unavailable', chartCodes.get(data?.failure) || 'CHART-DOCUMENT');
    }
    return new Response(data, {headers: {...locked,
      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': pagePolicy}});
  } catch {
    return reject(503, 'unavailable');
  }
}
