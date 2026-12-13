// POST /auth/magic-verify  (form: token) -> signs in (making the account if it's new).
// The email link opens a page that posts here, so email scanners that open links can't use it up.
import { db, findOrCreateUser, safeNext, sameOrigin, sha256hex, startSession, redirect, afterLogin } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const token = String((await request.formData()).get('token') || '');
  const d = await db(env), now = Math.floor(Date.now() / 1000);
  const row = token && await d.prepare('SELECT * FROM logins WHERE token_hash = ?').bind(await sha256hex(token)).first();
  if (!row || row.exp < now) return redirect('/account/?mode=link&error=badlink');
  await d.prepare('DELETE FROM logins WHERE token_hash = ?').bind(row.token_hash).run();
  const user = await findOrCreateUser(env, row.email);
  return new Response(null, { status: 302, headers: await startSession(env, user.id, afterLogin(user, safeNext(row.next))) });
}
