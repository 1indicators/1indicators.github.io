// POST /auth/reset  (form: token, password) -> sets the new password and signs in.
import { db, getUser, updateUser, hashPassword, sameOrigin, sha256hex, startSession, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const token = String(f.get('token') || ''), password = String(f.get('password') || '');
  const back = e => redirect('/account/?mode=reset&error=' + e + '&token=' + encodeURIComponent(token));
  if (password.length < 8) return back('weak');
  const d = await db(env), now = Math.floor(Date.now() / 1000);
  const row = token && await d.prepare('SELECT * FROM resets WHERE token_hash = ?').bind(await sha256hex(token)).first();
  const user = row && row.exp >= now && await getUser(env, row.uid);
  if (!user) return redirect('/account/?mode=forgot&error=badtoken');
  const { hash, salt } = await hashPassword(password);
  await updateUser(env, user.id, { pw_hash: hash, pw_salt: salt });
  await d.prepare('DELETE FROM resets WHERE uid = ?').bind(user.id).run();
  return new Response(null, { status: 302, headers: await startSession(env, user.id, '/account/?reset=1') });
}
