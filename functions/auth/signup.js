// POST /auth/signup  (form: email, password, next) -> creates a site account and signs in
import { cleanName, db, getUserByEmail, hashPassword, normEmail, validEmail, safeNext, sameOrigin, startSession, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const email = normEmail(f.get('email'));
  const password = String(f.get('password') || '');
  const next = safeNext(f.get('next'));
  const first = cleanName(f.get('first_name')), last = cleanName(f.get('last_name'));
  const back = err => redirect('/account/?mode=signup&error=' + err + '&next=' + encodeURIComponent(next) + '&email=' + encodeURIComponent(email) + '&first=' + encodeURIComponent(first) + '&last=' + encodeURIComponent(last));
  if (!validEmail(email)) return back('email');
  if (password.length < 8 || password.length > 200) return back('weak');
  if (!first || !last) return back('name');
  if (await getUserByEmail(env, email)) return back('exists');
  const { hash, salt } = await hashPassword(password);
  const id = crypto.randomUUID();
  try {
    await (await db(env)).prepare('INSERT INTO users (id, email, pw_hash, pw_salt, created, first_name, last_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, email, hash, salt, Math.floor(Date.now() / 1000), first, last).run();
  } catch {
    return back('exists');
  }
  return new Response(null, { status: 302, headers: await startSession(env, id, next) });
}
