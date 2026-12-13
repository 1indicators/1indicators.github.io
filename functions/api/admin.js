// GET /api/admin -> sales, members and sign-up numbers. Only for accounts listed in ADMIN_EMAILS.
import { currentUser, db, stripe, tierOfPrice, json } from '../_lib.js';
import { adminList, rates, withdrawRequests } from '../_referrals.js';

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
  const rows = await d.prepare('SELECT id, email, stripe_customer, discord_id, discord_username, first_name FROM users WHERE stripe_customer IS NOT NULL').bind().all();
  for (const r of rows.results || []) users[r.stripe_customer] = r;

  // Subscriptions (Stripe)
  const subs = (await stripe(env, 'GET', 'subscriptions?status=all&limit=100&expand[]=data.customer')).data || [];
  const custId = c => typeof c === 'string' ? c : c?.id;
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
  const list = subs.filter(s => s.status !== 'incomplete_expired').map(s => {
    const item = s.items.data[0], c = typeof s.customer === 'object' ? s.customer : {}, u = users[custId(s.customer)] || {};
    return { id: s.id, status: s.status, tier: tierOfPrice(env, item.price.id), cancelAtPeriodEnd: !!s.cancel_at_period_end,
      periodEnd: item.current_period_end || s.current_period_end, started: s.start_date, endedAt: s.ended_at || null,
      name: c.name || u.first_name || '', email: c.email || u.email || '', userId: u.id || null,
      discordId: u.discord_id || (c.metadata || {}).discord_id || null, discord: u.discord_username || (c.metadata || {}).discord_username || null };
  });
  const cancelled30 = subs.filter(s => s.status === 'canceled' && (s.ended_at || s.canceled_at || 0) > now - 30 * DAY).length;

  // Paid invoices = money in (Stripe)
  const inv = (await stripe(env, 'GET', 'invoices?status=paid&limit=100&expand[]=data.discounts.promotion_code')).data || [];
  const startOfMonth = Math.floor(new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1).getTime() / 1000);
  const revenue = { last30: 0, thisMonth: 0, allTime: 0, months: [] };
  const monthKey = t => new Date(t * 1000).toISOString().slice(0, 7);
  const byMonth = {};
  const sales = [];
  const piOf = {}, refunded = {};
  try {
    for (const p of (await stripe(env, 'GET', 'invoice_payments?limit=100')).data || []) {
      const pi = p.payment?.payment_intent; if (pi && p.invoice) piOf[typeof p.invoice === 'string' ? p.invoice : p.invoice.id] = typeof pi === 'string' ? pi : pi.id;
    }
    for (const rf of (await stripe(env, 'GET', 'refunds?limit=100')).data || []) {
      if (rf.status !== 'failed' && rf.status !== 'canceled' && rf.payment_intent) refunded[rf.payment_intent] = (refunded[rf.payment_intent] || 0) + rf.amount;
    }
  } catch { /* refund info is extra */ }
  for (const i of inv) {
    const paidAt = i.status_transitions?.paid_at || i.created;
    const pi0 = piOf[i.id] || (typeof i.payment_intent === 'string' ? i.payment_intent : null);
    const net = i.amount_paid - ((pi0 && refunded[pi0]) || 0);
    revenue.allTime += net;
    if (paidAt > now - 30 * DAY) revenue.last30 += net;
    if (paidAt >= startOfMonth) revenue.thisMonth += net;
    byMonth[monthKey(paidAt)] = (byMonth[monthKey(paidAt)] || 0) + net;
    const line = i.lines?.data?.[0];
    const codes = (i.discounts || []).map(x => x && typeof x === 'object' ? (x.promotion_code && (x.promotion_code.code || x.promotion_code)) || x.coupon?.name : null).filter(Boolean);
    const u = users[typeof i.customer === 'string' ? i.customer : i.customer?.id] || {};
    const pi = piOf[i.id] || (typeof i.payment_intent === 'string' ? i.payment_intent : null);
    sales.push({
      id: i.id, refunded: (pi && refunded[pi]) || 0, at: paidAt, name: i.customer_name || u.first_name || '', email: i.customer_email || u.email || '',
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

  const comps = ((await d.prepare('SELECT id, email, first_name, last_name, comp_tier, comp_note, discord_username FROM users WHERE comp_tier > 0 ORDER BY email').bind().all()).results) || [];
  let referrals = [], withdrawals = [];
  try { referrals = await adminList(env); withdrawals = await withdrawRequests(env); } catch { /* shown empty */ }
  const rr = rates(env);
  return json({
    comps, referrals, withdrawals, refRates: { first: rr.first, later: rr.later, off: rr.off, holdDays: rr.holdDays },
    mode: String(env.STRIPE_SECRET_KEY || '').startsWith('sk_live') ? 'live' : 'test',
    accounts, members: { ...members, cancelled30 }, list, revenue, sales: sales.slice(0, 50),
    capped: inv.length === 100,
  });
}
