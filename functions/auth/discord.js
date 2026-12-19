// GET /auth/discord[?next=..]
//   signed in  -> link a Discord account to the site account
//   signed out -> "Continue with Discord": sign in (or make the account) with Discord and link it in one step
import { b64url, cookie, currentUser, safeNext } from '../_lib.js';

export async function onRequestGet(context) {
  const { env, request } = context;
  const user = await currentUser(context);
  const state = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const auth = new URL('https://discord.com/oauth2/authorize');
  auth.search = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: env.SITE_URL + '/auth/callback',
    scope: user ? 'identify guilds.join' : 'identify email guilds.join', // the email is only needed to find or make the account
    state,
    prompt: 'consent',
  }).toString();
  const h = new Headers({ Location: auth.toString() });
  h.append('Set-Cookie', cookie('oneind_oauth', state, 600));
  // signed out: where to go after signing in; signed in: where to go after linking (checkout's Link my Discord step comes back to checkout)
  if (!user || new URL(request.url).searchParams.get('next')) h.append('Set-Cookie', cookie('oneind_next', safeNext(new URL(request.url).searchParams.get('next')), 600));
  return new Response(null, { status: 302, headers: h });
}
