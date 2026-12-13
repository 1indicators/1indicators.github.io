// POST /api/referral  (form: code) -> a paying member makes their own discount code.
import { currentUser, sameOrigin, redirect } from '../_lib.js';
import { createCode } from '../_referrals.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  const form = await request.formData();
  let r;
  try { r = await createCode(env, user, form.get('code')); } catch { r = { error: 'fail' }; }
  return redirect(r.error ? '/account/?referror=' + r.error + '#earn' : '/account/?refmade=1#earn');
}
