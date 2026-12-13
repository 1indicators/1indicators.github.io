// GET /api/admin -> sales, members and sign-up numbers. Only for accounts listed in ADMIN_EMAILS.
import { currentUser, db, stripe, tierOfPrice, json } from '../_lib.js';

export const isAdmin = (env, user) => !!user && String(env.ADMIN_EMAILS || '').toLowerCase()
  .split(/[,\s]+/).filter(Boolean).includes(user.email);

const priceOf = line => line?.pricing?.price_details?.price || line?.price?.id || line?.price;
const DAY = 86400;

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  if (!isAdmin(env, user)) return json({ error: 'forbidden' }, 403);
  const now = Math.floor(Date.now() / 1000);

  // Site accounts (D1)
  const d = await db(env);
  const n = async (sql, ...a) => (await d.prepare(sql).bind(...a).first()).n;
  const accounts = {
    total: await n('SELECT COUNT(*) AS n FROM users'),
    last7: await n('SELECT COUNT(*) AS n FROM users WHERE created > ?', now - 7 * DAY),
    paid: await n('SELECT COUNT(*) AS n FROM users WHERE stripe_customer IS NOT NULL'),
    discordLinked: await n('SELECT COUNT(*) AS n FROM users WHERE discord_id IS NOT NULL'),
  };
  const users = {};
  const rows = await d.prepare('SELECT email, stripe_customer, discord_id, discord_username, first_name FROM users WHERE stripe_customer IS NOT NULL').bind().all();
  for (const r of rows.results || []) users[r.stripe_customer] = r;

  // Subscriptions (Stripe)
  const subs = (await stripe(env, 'GET', 'subscriptions?status=all&limit=100')).data || [];
  const members = { tier1: 0, tier2: 0, pastDue: 0, cancelling: 0, mrr: 0 };
  for (const s of subs) {
    if (!['active', 'trialing', 'past_due'].includes(s.status)) continue;
    const item = s.items.data[0];
    const tier = tierOfPrice(env, item.price.id);
    if (tier === 1) members.tier1++; else if (tier === 2) members.tier2++;
    if (s.status === 'past_due') members.pastDue++;
    if (s.cancel_at_period_end) members.cancelling++;
    else members.mrr += (item.price.unit_amount || 0) * (item.quantity || 1);
  }
  const cancelled30 = subs.filter(s => s.status === 'canceled' && (s.ended_at || s.canceled_at || 0) > now - 30 * DAY).length;

  // Paid invoices = money in (Stripe)
  const inv = (await stripe(env, 'GET', 'invoices?status=paid&limit=100&expand[]=data.discounts')).data || [];
  const startOfMonth = Math.floor(new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1).getTime() / 1000);
  const revenue = { last30: 0, thisMonth: 0, allTime: 0, months: [] };
  const monthKey = t => new Date(t * 1000).toISOString().slice(0, 7);
  const byMonth = {};
  const sales = [];
  for (const i of inv) {
    const paidAt = i.status_transitions?.paid_at || i.created;
    revenue.allTime += i.amount_paid;
    if (paidAt > now - 30 * DAY) revenue.last30 += i.amount_paid;
    if (paidAt >= startOfMonth) revenue.thisMonth += i.amount_paid;
    byMonth[monthKey(paidAt)] = (byMonth[monthKey(paidAt)] || 0) + i.amount_paid;
    const line = i.lines?.data?.[0];
    const codes = (i.discounts || []).map(x => x && typeof x === 'object' ? (x.promotion_code && (x.promotion_code.code || x.promotion_code)) || x.coupon?.name : null).filter(Boolean);
    const u = users[typeof i.customer === 'string' ? i.customer : i.customer?.id] || {};
    sales.push({
      at: paidAt, name: i.customer_name || u.first_name || '', email: i.customer_email || u.email || '',
      tier: tierOfPrice(env, priceOf(line)), amount: i.amount_paid, currency: i.currency,
      kind: i.billing_reason === 'subscription_create' ? 'new' : i.billing_reason === 'subscription_cycle' ? 'renewal' : i.billing_reason === 'subscription_update' ? 'change' : 'other',
      promo: codes.join(', '), discord: u.discord_username || null,
    });
  }
  for (let k = 5; k >= 0; k--) {
    const dt = new Date(); dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() - k);
    const key = dt.toISOString().slice(0, 7);
    revenue.months.push({ month: key, amount: byMonth[key] || 0 });
  }

  return json({
    mode: String(env.STRIPE_SECRET_KEY || '').startsWith('sk_live') ? 'live' : 'test',
    accounts, members: { ...members, cancelled30 }, revenue, sales: sales.slice(0, 50),
    capped: inv.length === 100,
  });
}
