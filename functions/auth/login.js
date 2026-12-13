// GET /auth/login?next=/pricing/  -> Discord sign-in
import { b64url, cookie, redirect } from '../_lib.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  const state = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const auth = new URL('https://discord.com/oauth2/authorize');
  auth.search = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: env.SITE_URL + '/auth/callback',
    scope: 'identify guilds.join',
    state,
  }).toString();
  return redirect(auth.toString(), { 'Set-Cookie': cookie('oneind_oauth', state + '|' + next, 600) });
}

export function safeNext(n) {
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/account/';
}
