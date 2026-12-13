// GET /api/portal -> Stripe customer portal (change plan, update card, cancel)
import { currentUser, findCustomer, stripe, redirect } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return redirect('/auth/login?next=/account/');
  const cust = await findCustomer(context.env, user.id);
  if (!cust) return redirect('/pricing/');
  const p = await stripe(context.env, 'POST', 'billing_portal/sessions', { customer: cust.id, return_url: context.env.SITE_URL + '/account/' });
  return redirect(p.url);
}
