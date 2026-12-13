// POST /api/referral  (form: code, action = create | change | delete) -> a member manages their own discount code.
import { currentUser, sameOrigin, redirect } from '../_lib.js';
import { createCode, changeCode, deleteCode } from '../_referrals.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (env.BANK_OPEN !== '1') return redirect('/members/bank/');
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  const form = await request.formData();
  const action = String(form.get('action') || 'create');
  let r;
  try {
    r = action === 'delete' ? await deleteCode(env, user.id)
      : action === 'change' ? await changeCode(env, user, form.get('code'))
      : await createCode(env, user, form.get('code'));
  } catch { r = { error: 'fail' }; }
  if (r.error) return redirect('/members/bank/?referror=' + r.error);
  return redirect('/members/bank/?' + (action === 'delete' ? 'refdeleted=1' : action === 'change' ? 'refchanged=1' : 'refmade=1'));
}
