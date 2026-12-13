// GET /auth/callback  <- Discord redirects here after sign-in
import { getCookie, signSession, cookie, redirect, SESSION_COOKIE } from '../_lib.js';
import { safeNext } from './login.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const saved = getCookie(request, 'oneind_oauth') || '';
  const [state, next] = saved.split('|');
  if (!url.searchParams.get('code') || !state || url.searchParams.get('state') !== state) {
    return redirect('/account/?error=login');
  }
  const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code: url.searchParams.get('code'),
      redirect_uri: env.SITE_URL + '/auth/callback',
    }),
  });
  if (!tokenRes.ok) return redirect('/account/?error=login');
  const tok = await tokenRes.json();
  const me = await (await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
  if (!me.id) return redirect('/account/?error=login');

  // Put them in the server if they aren't in it yet (no-op when they already are).
  await fetch(`https://discord.com/api/v10/guilds/${env.GUILD_ID}/members/${me.id}`, {
    method: 'PUT',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_token: tok.access_token }),
  }).catch(() => {});

  const session = await signSession(env.SESSION_SECRET, {
    id: me.id,
    name: me.global_name || me.username,
    username: me.username,
    avatar: me.avatar,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30,
  });
  const h = new Headers({ Location: safeNext(next) });
  h.append('Set-Cookie', cookie(SESSION_COOKIE, session, 60 * 60 * 24 * 30));
  h.append('Set-Cookie', cookie('oneind_oauth', '', 0));
  return new Response(null, { status: 302, headers: h });
}
