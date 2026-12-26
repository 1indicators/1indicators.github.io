// POST /api/profile  (form: first_name, last_name, username) -> sets the account's name and username.
import { currentUser, sameOrigin, updateUser, cleanName, cleanUsername, usernameTaken, RESERVED_USERNAME, redirect, safeNext } from '../_lib.js';
import { isAdmin } from './admin.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  const f = await request.formData();
  const first = cleanName(f.get('first_name')), last = cleanName(f.get('last_name'));
  const next = f.get('next') ? safeNext(f.get('next')) : '';
  const fin = next ? '&finish=1&next=' + encodeURIComponent(next) : '';
  if (!first || !last) return redirect('/account/?error=name' + fin);
  const fields = { first_name: first, last_name: last };
  if (f.has('username') || !user.web_name) {
    const un = cleanUsername(f.get('username'));
    if (!un) return redirect('/account/?error=username' + fin);
    if (un.toLowerCase() !== String(user.web_name || '').toLowerCase()) {
      if ((RESERVED_USERNAME.test(un) && !isAdmin(env, user)) /* the head admin may take a reserved name like jpeezy (J 3:01pm ET 20 Dec) */ || await usernameTaken(env, un, user.id)) return redirect('/account/?error=usertaken' + fin);
    }
    fields.web_name = un;
  }
  await updateUser(env, user.id, fields);
  return redirect(next || '/account/?named=1');
}
