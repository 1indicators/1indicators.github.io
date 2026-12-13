// GET /auth/discord  -> link a Discord account to the signed-in site account
import { b64url, cookie, redirect, currentUser } from '../_lib.js';

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  const state = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const auth = new URL('https://discord.com/oauth2/authorize');
  auth.search = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: env.SITE_URL + '/auth/callback',
    scope: 'identify guilds.join',
    state,
    prompt: 'consent',
  }).toString();
  return redirect(auth.toString(), { 'Set-Cookie': cookie('oneind_oauth', state, 600) });
}
