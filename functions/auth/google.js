// GET /auth/google?next=..  -> "Continue with Google"
import { b64url, cookie, redirect, safeNext } from '../_lib.js';

export async function onRequestGet({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) return redirect('/account/?error=nogoogle');
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  const state = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  auth.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, response_type: 'code', redirect_uri: env.SITE_URL + '/auth/google-callback',
    scope: 'openid email profile', state, prompt: 'select_account',
  }).toString();
  const h = new Headers({ Location: auth.toString() });
  h.append('Set-Cookie', cookie('oneind_g', state, 600));
  h.append('Set-Cookie', cookie('oneind_next', next, 600));
  return new Response(null, { status: 302, headers: h });
}
