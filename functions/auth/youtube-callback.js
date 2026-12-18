// GET /auth/youtube-callback  <- Google sends the head admin back here after connecting the YouTube channel
import { getCookie, cookie, currentUser, redirect } from '../_lib.js';
import { isAdmin } from '../api/admin.js';
import { ytClient, ytSet } from '../_yt.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url), state = getCookie(request, 'oneind_yt');
  const done = q => redirect('/admin/?tab=live&yt=' + q, { 'Set-Cookie': cookie('oneind_yt', '', 0) });
  if (!isAdmin(env, await currentUser(context))) return done('admin');
  if (!url.searchParams.get('code') || !state || url.searchParams.get('state') !== state) return done('fail');
  const c = ytClient(env);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: c.id, client_secret: c.secret, redirect_uri: env.SITE_URL + '/auth/youtube-callback', grant_type: 'authorization_code' }) });
  if (!r.ok) return done('fail');
  const tok = await r.json();
  if (!tok.refresh_token) return done('norefresh');
  // which channel was connected (shown in Livestream controls)
  let title = '';
  try { const ch = await (await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json(); title = (ch.items && ch.items[0] && ch.items[0].snippet.title) || ''; } catch { /* name is extra */ }
  await ytSet(env, 'yt_refresh', tok.refresh_token); await ytSet(env, 'yt_channel_title', title); await ytSet(env, 'yt_error', '');
  return done('ok');
}
