// GET /api/me -> the signed-in account, its linked Discord and its website plan
import { isAdmin } from './admin.js';
import { summary, creditDue } from '../_referrals.js';
import { currentUser, customerSubs, tierOfPrice, stripe, firstName, updateUser, json } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ signedIn: false, google: !!context.env.GOOGLE_CLIENT_ID });
  // First name comes from checkout (the name they paid with). Older buyers: fetch it once.
  if (!user.first_name && user.stripe_customer) {
    try {
      const list = await stripe(context.env, 'GET', 'checkout/sessions?limit=1&customer=' + user.stripe_customer);
      const fn = firstName(((list.data || [])[0] || {}).customer_details?.name);
      if (fn) { user.first_name = fn; await updateUser(context.env, user.id, { first_name: fn }); }
    } catch { /* not important */ }
  }
  const pub = {
    email: user.email,
    firstName: user.first_name || null,
    admin: isAdmin(context.env, user),
    discord: user.discord_id ? { id: user.discord_id, name: user.discord_name, username: user.discord_username, avatar: user.discord_avatar } : null,
  };
  let plan = null;
  try {
    const sub = user.stripe_customer && (await customerSubs(context.env, user.stripe_customer))[0];
    if (sub) {
      const item = sub.items.data[0];
      plan = {
        tier: tierOfPrice(context.env, item.price.id),
        status: sub.status,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        renews: item.current_period_end || sub.current_period_end,
      };
    }
  } catch (e) {
    return json({ signedIn: true, user: pub, plan: null, error: 'billing' });
  }
  // Member code + earnings (only for paying members, or anyone who already has a code)
  let referral = null;
  try {
    try { await creditDue(context.env, user.id); } catch { /* next visit */ }
    referral = await summary(context.env, user);
    if (!referral.code && !(plan && plan.tier)) referral = null;
    else if (user.stripe_customer) {
      const c = await stripe(context.env, 'GET', 'customers/' + user.stripe_customer);
      referral.balance = c.balance < 0 ? -c.balance : 0; // credit waiting for their next bill
    }
  } catch { referral = null; }
  return json({ signedIn: true, user: pub, plan, referral });
}
