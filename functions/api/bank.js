// POST /api/bank  JSON {action: 'credit'|'withdraw', cents?, method?} -> member moves cleared earnings.
import { currentUser, sameOrigin, json } from '../_lib.js';
import { useOnBill, requestWithdraw } from '../_referrals.js';

const ERR = {
  amount: 'That is more than you have ready.',
  min: 'The smallest withdrawal is $10.',
  method: 'Tell us where to send it (for example PayPal: you@email.com).',
  nobill: 'You need a website membership to use it on your bill.',
};
export async function onRequestPost(context) {
  const { request, env } = context;
  if (env.BANK_OPEN !== '1') return json({ error: 'The member bank is coming soon.' }, 403);
  if (!sameOrigin(request, env) || !request.headers.get('Origin')) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'Please log in again.' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  try {
    const r = b.action === 'credit' ? await useOnBill(env, user, b.cents)
      : b.action === 'withdraw' ? await requestWithdraw(env, user, b.cents, b.method) : { error: 'unknown' };
    if (r.error) return json({ error: ERR[r.error] || 'Something went wrong.' }, 400);
    const $ = '$' + (r.cents / 100).toFixed(2);
    return json({ ok: true, message: b.action === 'credit' ? `${$} will come off your next bill.` : `Withdrawal of ${$} requested. You'll get it within a few business days.` });
  } catch (e) {
    return json({ error: 'Something went wrong. Try again in a minute.' }, 500);
  }
}
