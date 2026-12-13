// POST /api/profile  (form: first_name, last_name) -> sets the account's name.
import { currentUser, sameOrigin, updateUser, cleanName, redirect } from '../_lib.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  const f = await request.formData();
  const first = cleanName(f.get('first_name')), last = cleanName(f.get('last_name'));
  if (!first || !last) return redirect('/account/?error=name');
  await updateUser(env, user.id, { first_name: first, last_name: last });
  return redirect('/account/?named=1');
}
