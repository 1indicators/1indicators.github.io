// POST /api/redeem {code, tv?} -> the signed-in person uses an access code from the admin (free tier, no card).
import { currentUser, json, sameOrigin } from '../_lib.js';
import { acRedeem } from '../_acodes.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  let b; try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  try {
    const r = await acRedeem(env, user, b.code, b.tv);
    return json(r, r.error ? 400 : 200);
  } catch (e) { console.error('redeem', e && e.message); return json({ error: 'Something went wrong. Try again in a minute.' }, 500); }
}
