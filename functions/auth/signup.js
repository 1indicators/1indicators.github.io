// POST /auth/signup  (form: email, password, next) -> creates a site account and signs in
import { db, getUserByEmail, hashPassword, normEmail, validEmail, safeNext, sameOrigin, startSession, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const email = normEmail(f.get('email'));
  const password = String(f.get('password') || '');
  const next = safeNext(f.get('next'));
  const back = err => redirect('/account/?mode=signup&error=' + err + '&next=' + encodeURIComponent(next) + '&email=' + encodeURIComponent(email));
  if (!validEmail(email)) return back('email');
  if (password.length < 8 || password.length > 200) return back('weak');
  if (await getUserByEmail(env, email)) return back('exists');
  const { hash, salt } = await hashPassword(password);
  const id = crypto.randomUUID();
  try {
    await (await db(env)).prepare('INSERT INTO users (id, email, pw_hash, pw_salt, created) VALUES (?, ?, ?, ?, ?)')
      .bind(id, email, hash, salt, Math.floor(Date.now() / 1000)).run();
  } catch {
    return back('exists');
  }
  return new Response(null, { status: 302, headers: await startSession(env, id, next) });
}
