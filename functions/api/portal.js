// GET /api/portal -> Stripe customer portal (change plan, update card, cancel)
import { currentUser, stripe, redirect } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  if (!user.stripe_customer) return redirect('/pricing/');
  const p = await stripe(context.env, 'POST', 'billing_portal/sessions', { customer: user.stripe_customer, return_url: context.env.SITE_URL + '/members/account/' });
  return redirect(p.url);
}
