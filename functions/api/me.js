// GET /api/me -> the signed-in account, its linked Discord and its website plan
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';
import { summary } from '../_referrals.js';
import { accessFor, discordLevel, webLevel, LEVELS } from '../_access.js';
import { currentUser, customerSubs, tierOfPrice, stripe, firstName, updateUser, json, db } from '../_lib.js';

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
    lastName: user.last_name || null,
    username: user.web_name || null,
    admin: isAdmin(context.env, user),
    staff: !isAdmin(context.env, user) && !!(await staffOf(context.env, user)),
    emailOk: user.email_ok !== 0, mailOn: !!context.env.RESEND_API_KEY,
    discord: user.discord_id ? { id: user.discord_id, name: user.discord_name, username: user.discord_username, avatar: user.discord_avatar } : null,
  };
  let plan = null, sub = null;
  try {
    sub = user.stripe_customer && (await customerSubs(context.env, user.stripe_customer))[0];
    if (sub) {
      const item = sub.items.data[0];
      plan = {
        tier: tierOfPrice(context.env, item.price.id),
        status: sub.status,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        renews: item.current_period_end || sub.current_period_end,
      };
      // a plan change waiting for the end of the period (a downgrade): keep the tier they paid for, say when it switches
      if (sub.schedule) try {
        const sc = await stripe(context.env, 'GET', 'subscription_schedules/' + (typeof sub.schedule === 'string' ? sub.schedule : sub.schedule.id));
        const nowS = Date.now() / 1000, nx = (sc.phases || []).find(ph => ph.start_date > nowS);
        const pr = nx && nx.items && nx.items[0] && (typeof nx.items[0].price === 'string' ? nx.items[0].price : nx.items[0].price.id);
        const t = pr && tierOfPrice(context.env, pr);
        if (t && t !== plan.tier) plan.next = { tier: t, at: nx.start_date };
      } catch { /* extra info only */ }
    }
  } catch (e) {
    return json({ signedIn: true, user: pub, plan: null, error: 'billing' });
  }
  // Member code + earnings (only for paying members, or anyone who already has a code)
  const access = await accessFor(context.env, user, { tier: plan ? plan.tier : 0, sub });
  let referral = null;
  try {
    referral = await summary(context.env, user);
    if (!referral.code && !access.tier) referral = null;

  } catch { referral = null; }
  let level = null;
  try { level = user.discord_id ? await discordLevel(context.env, user.discord_id) : await webLevel(await db(context.env), user.id); } catch { level = null; }
  return json({ signedIn: true, user: pub, plan, access, referral, level, levels: LEVELS.map(([l, n, c]) => ({ level: l, name: n, color: c })) });
}
