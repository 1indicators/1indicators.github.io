// GET /auth/google-callback  <- Google sends people back here
import { getCookie, cookie, findOrCreateUser, normEmail, firstName, cleanName, safeNext, startSession, redirect, afterLogin } from '../_lib.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const state = getCookie(request, 'oneind_g');
  const fail = () => redirect('/account/?mode=signin&error=google', { 'Set-Cookie': cookie('oneind_g', '', 0) });
  if (!url.searchParams.get('code') || !state || url.searchParams.get('state') !== state) return fail();
  const tokRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.SITE_URL + '/auth/google-callback', grant_type: 'authorization_code',
    }),
  });
  if (!tokRes.ok) return fail();
  const tok = await tokRes.json();
  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tok.access_token } });
  if (!infoRes.ok) return fail();
  const info = await infoRes.json();
  const email = normEmail(info.email);
  if (!email || info.email_verified !== true) return fail();
  const user = await findOrCreateUser(env, email, firstName(info.given_name || info.name), cleanName(info.family_name) || null);
  const next = safeNext(getCookie(request, 'oneind_next'));
  const h = await startSession(env, user.id, afterLogin(user, next));
  h.append('Set-Cookie', cookie('oneind_g', '', 0));
  h.append('Set-Cookie', cookie('oneind_next', '', 0));
  return new Response(null, { status: 302, headers: h });
}
