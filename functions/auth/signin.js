// POST /auth/signin  (form: email, password, next)
import { getUserByEmail, checkPassword, normEmail, safeNext, sameOrigin, startSession, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const email = normEmail(f.get('email'));
  const next = safeNext(f.get('next'));
  const user = await getUserByEmail(env, email);
  if (!user || !(await checkPassword(user, String(f.get('password') || '')))) {
    return redirect('/account/?mode=signin&error=badlogin&next=' + encodeURIComponent(next) + '&email=' + encodeURIComponent(email) + (f.get('remember') === '1' ? '' : '&nr=1'));
  }
  return new Response(null, { status: 302, headers: await startSession(env, user.id, next, f.get('remember') === '1') });
}
