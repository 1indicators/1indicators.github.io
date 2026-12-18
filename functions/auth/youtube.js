// GET /auth/youtube  -> head admin connects the #1 Indicators YouTube channel (read-only) so live streams are found on their own.
import { b64url, cookie, currentUser, redirect } from '../_lib.js';
import { isAdmin } from '../api/admin.js';
import { ytClient, YT_SCOPE } from '../_yt.js';

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!isAdmin(env, user)) return redirect('/admin/?tab=live&yt=admin');
  const c = ytClient(env); if (!c.id) return redirect('/admin/?tab=live&yt=noclient');
  const state = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  auth.search = new URLSearchParams({ client_id: c.id, response_type: 'code', redirect_uri: env.SITE_URL + '/auth/youtube-callback',
    scope: YT_SCOPE, state, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'false' }).toString();
  const h = new Headers({ Location: auth.toString() });
  h.append('Set-Cookie', cookie('oneind_yt', state, 600));
  return new Response(null, { status: 302, headers: h });
}
