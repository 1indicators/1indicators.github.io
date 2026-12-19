// GET /api/admin -> sales, members and sign-up numbers. Only for accounts listed in ADMIN_EMAILS.
import { currentUser, db, stripe, tierOfPrice, json } from '../_lib.js';
import { tvList } from '../_tv.js';
import { wlTable, wlOn } from '../_waitlist.js';
import { adminList, rates, withdrawRequests } from '../_referrals.js';
import { staffOf, staffList, SECTIONS } from '../_staff.js';
import { acList } from '../_acodes.js';
import { discordAccess } from '../_access.js';
import { extLoad } from '../_extsales.js';

export const isAdmin = (env, user) => !!user && String(env.ADMIN_EMAILS || '').toLowerCase()
  .split(/[,\s]+/).filter(Boolean).includes(user.email);

const priceOf = line => line?.pricing?.price_details?.price || line?.price?.id || line?.price;
const DAY = 86400;
// Stripe lists come 100 at a time: follow starting_after up to `pages` pages (1,000 rows by default).
async function every(env, path, pages = 10) {
  const out = []; let after = null;
  for (let i = 0; i < pages; i++) {
    const r = await stripe(env, 'GET', path + (after ? '&starting_after=' + after : ''));
    out.push(...(r.data || [])); if (!r.has_more || !r.data || !r.data.length) return { data: out, capped: false };
    after = r.data[r.data.length - 1].id;
  }
  return { data: out, capped: true };
}

export async function onRequestGet(context) {
  const { env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  // head admin sees everything; an employee only the sections switched on for them (checked here, not just hidden on the page)
  const owner = isAdmin(env, user), st = owner ? null : await staffOf(env, user);
  if (!owner && !st) return json({ error: 'forbidden' }, 403);
  const can = k => owner || !!st.perms[k];
  const needStripe = can('sales') || can('payments') || can('members');
  const NONE = { data: [], capped: false };
  const now = Math.floor(Date.now() / 1000);

  // J 1:27pm ET 18 Dec "the admin portal runs very slow": every slow outside call (4 Stripe lists, a Discord role check per
  // Discord member) used to run one after another. Start them all now, together, and wait for each one where it is used.
  const pSubs = needStripe ? every(env, 'subscriptions?status=all&limit=100&expand[]=data.customer') : Promise.resolve(NONE);
  const pInv = needStripe ? every(env, 'invoices?status=paid&limit=100&expand[]=data.discounts.promotion_code') : Promise.resolve(NONE);
  const pPay = needStripe ? every(env, 'invoice_payments?limit=100').catch(() => NONE) : Promise.resolve(NONE);
  const pOut = needStripe ? extLoad(env).catch(e => (console.error('outside sales', e.message), { members: [], pays: [] })) : Promise.resolve({ members: [], pays: [] });
  const pRef = needStripe ? every(env, 'refunds?limit=100').catch(() => NONE) : Promise.resolve(NONE);
  pSubs.catch(() => {}); pInv.catch(() => {});
  // Site accounts (D1)
  const d = await db(env);
  const pExt = d.prepare('SELECT id, email, first_name, last_name, discord_id, discord_username, comp_tier, comp_note, created FROM users WHERE discord_id IS NOT NULL OR comp_tier > 0').bind().all()
    .then(r => r.results || []);
  const roleOf = {}; // discord id -> promise of discordAccess, 12 at a time
  const pRoles = pExt.then(async ext => {
    const ids = ext.filter(u => !Number(u.comp_tier) && u.discord_id).map(u => u.discord_id); let k = 0;
    const one = id => (roleOf[id] = discordAccess(env, id).catch(() => ({ tier: 0 })));
    await Promise.all(Array.from({ length: 12 }, async () => { while (k < ids.length) await one(ids[k++]); }));
  }).catch(() => {});
  const n = async (sql, ...a) => (await d.prepare(sql).bind(...a).first()).n;
  const accounts = {
    total: await n('SELECT COUNT(*) AS n FROM users'),
    last7: await n('SELECT COUNT(*) AS n FROM users WHERE created > ?', now - 7 * DAY),
    paid: await n('SELECT COUNT(*) AS n FROM users WHERE stripe_customer IS NOT NULL'),
    discordLinked: await n('SELECT COUNT(*) AS n FROM users WHERE discord_id IS NOT NULL'),
  };
  const users = {};
  const rows = await d.prepare('SELECT id, email, stripe_customer, discord_id, discord_username, first_name, created FROM users WHERE stripe_customer IS NOT NULL').bind().all();
  for (const r of rows.results || []) users[r.stripe_customer] = r;

  // Subscriptions (Stripe)
  const SUBS = await pSubs;
  const custId = c => typeof c === 'string' ? c : c?.id;
  // J 5:14pm ET 17 Dec "dont add that refund in the stats": a Stripe customer with metadata hide_stats = 1 (test buys) is left out of every number
  const HIDE = new Set(SUBS.data.filter(s => s.customer && typeof s.customer === 'object' && (s.customer.metadata || {}).hide_stats === '1').map(s => custId(s.customer)));
  const subs = SUBS.data.filter(s => !HIDE.has(custId(s.customer)));
  for (const r of rows.results || []) if (HIDE.has(r.stripe_customer)) { accounts.paid--; delete users[r.stripe_customer]; }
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
      amount: (item.price.unit_amount || 0) * (item.quantity || 1), canceledAt: s.canceled_at || null, created: s.created,
      reason: (s.cancellation_details && s.cancellation_details.feedback) || null,
      periodEnd: item.current_period_end || s.current_period_end, started: s.start_date, endedAt: s.ended_at || null,
      name: c.name || u.first_name || '', email: c.email || u.email || '', userId: u.id || null,
      discordId: u.discord_id || (c.metadata || {}).discord_id || null, discord: u.discord_username || (c.metadata || {}).discord_username || null };
  });
  // J 5:53pm ET 17 Dec: people who signed in with Discord show in Memberships too, with where they pay: Discord Server Shop,
  // Whop, or Free access (moderators, access the admin gave, access codes, or no paid role we can trace).
  const others = []; // not Stripe: kept out of the sales numbers (d.list feeds them)
  try {
    const onStripe = new Set(list.filter(x => ['active', 'trialing', 'past_due'].includes(x.status) && x.userId).map(x => x.userId));
    const ext = (await pExt).filter(u => !onStripe.has(u.id));
    await pRoles;
    await Promise.all(ext.map(async u => {
      let tier = Number(u.comp_tier) || 0, billing = tier ? 'free' : null, note = tier ? (u.comp_note || 'Given by admin') : '';
      if (!tier && u.discord_id) {
        const a = await (roleOf[u.discord_id] || discordAccess(env, u.discord_id).catch(() => ({ tier: 0 })));
        if (a.tier) { tier = a.tier; billing = a.via === 'discord' ? 'discord' : a.via === 'whop' && a.traced ? 'whop' : 'free'; note = a.via === 'staff' ? 'Moderator' : ''; }
      }
      if (!tier) return;
      others.push({ id: 'u:' + u.id, status: 'active', tier, billing, note, external: true, cancelAtPeriodEnd: false, amount: 0, created: u.created,
        name: [u.first_name, u.last_name].filter(Boolean).join(' '), email: u.email || '', userId: u.id, discordId: u.discord_id || null, discord: u.discord_username || null });
    }));
  } catch (e) { console.error('discord members', e.message); }
  // Outside sales (J 12:17pm ET 19 Dec): Discord Server Shop and Whop members typed into the admin, counted like Stripe ones
  const OUT = await pOut;
  for (const m of OUT.members) {
    const on = m.status === 'active';
    if (on) { if (m.tier === 1) members.tier1++; else members.tier2++; if (m.every === 'month') members.mrr += m.amount || 0; }
    list.push({ id: 'x:' + m.id, xid: m.id, src: m.src, external: true, billing: m.src, outside: true, status: on ? 'active' : 'canceled', tier: m.tier,
      cancelAtPeriodEnd: false, amount: m.amount || 0, every: m.every, canceledAt: m.ended || null, created: m.started, started: m.started,
      periodEnd: m.renews || null, endedAt: m.ended || null, reason: null, product: m.product, note: m.note,
      name: m.name || '', email: m.email || '', userId: null, discordId: null, discord: m.discord || null });
  }
  { // a site account already shown from the outside list doesn't show twice
    const seen = new Set(OUT.members.flatMap(m => [m.email && m.email.toLowerCase(), m.discord && m.discord.toLowerCase()]).filter(Boolean));
    for (let i = others.length - 1; i >= 0; i--) { const o = others[i]; if ((o.email && seen.has(o.email.toLowerCase())) || (o.discord && seen.has(o.discord.toLowerCase()))) others.splice(i, 1); }
  }
  const cancelled30 = subs.filter(s => s.status === 'canceled' && (s.ended_at || s.canceled_at || 0) > now - 30 * DAY).length;

  // Paid invoices = money in (Stripe)
  const INV = await pInv, inv = INV.data.filter(i => !HIDE.has(custId(i.customer)));
  const startOfMonth = Math.floor(new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1).getTime() / 1000);
  const revenue = { last30: 0, thisMonth: 0, allTime: 0, months: [] };
  const monthKey = t => new Date(t * 1000).toISOString().slice(0, 7);
  const byMonth = {};
  const sales = [];
  const piOf = {}, refunded = {};
  if (needStripe) try {
    for (const p of (await pPay).data) {
      const pi = p.payment?.payment_intent; if (pi && p.invoice) piOf[typeof p.invoice === 'string' ? p.invoice : p.invoice.id] = typeof pi === 'string' ? pi : pi.id;
    }
    for (const rf of (await pRef).data) {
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
      tier: tierOfPrice(env, priceOf(line)), amount: i.amount_paid, currency: i.currency, sub: typeof i.subscription === 'string' ? i.subscription : (i.parent?.subscription_details?.subscription || null),
      cust: typeof i.customer === 'string' ? i.customer : i.customer?.id || null,
      kind: i.billing_reason === 'subscription_create' ? 'new' : i.billing_reason === 'subscription_cycle' ? 'renewal' : i.billing_reason === 'subscription_update' ? 'change' : 'other',
      promo: codes.join(', '), discord: u.discord_username || null,
    });
  }
  const memOf = {}; for (const m of OUT.members) memOf[m.id] = m;
  for (const p of OUT.pays) {
    const m = memOf[p.mid] || {};
    revenue.allTime += p.amount;
    if (p.at > now - 30 * DAY) revenue.last30 += p.amount;
    if (p.at >= startOfMonth) revenue.thisMonth += p.amount;
    byMonth[monthKey(p.at)] = (byMonth[monthKey(p.at)] || 0) + p.amount;
    sales.push({ id: 'xp:' + p.id, src: p.src, refunded: 0, at: p.at, name: m.name || '', email: m.email || '', tier: m.tier || null, amount: p.amount, currency: 'usd',
      sub: m.id ? 'x:' + m.id : null, cust: m.id ? 'x:' + m.id : null, kind: p.kind === 'once' ? 'new' : p.kind || 'renewal', promo: '', discord: m.discord || null });
  }
  for (let k = 11; k >= 0; k--) {
    const dt = new Date(); dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() - k);
    const key = dt.toISOString().slice(0, 7);
    revenue.months.push({ month: key, amount: byMonth[key] || 0 });
  }

  // every sign-up (for the sign-ups chart and the funnel): when, bought, Discord linked
  const signups = ((await d.prepare('SELECT created, stripe_customer, stripe_customer IS NOT NULL AS paid, discord_id IS NOT NULL AS disc FROM users ORDER BY created').bind().all()).results || []).filter(x => !HIDE.has(x.stripe_customer)).map(x => [x.created, x.paid ? 1 : 0, x.disc ? 1 : 0]);
  const comps = ((await d.prepare('SELECT id, email, first_name, last_name, comp_tier, comp_note, discord_username FROM users WHERE comp_tier > 0 ORDER BY email').bind().all()).results) || [];
  let referrals = [], withdrawals = [];
  try { referrals = await adminList(env); withdrawals = await withdrawRequests(env); } catch { /* shown empty */ }
  let tv = []; try { tv = await tvList(env); } catch (e) { console.error('tv list', e.message); }
  let waitlist = [], wlon = true;
  try {
    wlon = await wlOn(env);
    waitlist = ((await (await wlTable(env)).prepare(`SELECT w.uid, w.created, w.tier, w.tv, w.heard, w.status, w.decided_at, w.decided_by, w.mailed, w.pm IS NOT NULL AS card, w.code,
      u.email, u.first_name, u.last_name, u.discord_username, u.discord_id FROM waitlist w LEFT JOIN users u ON u.id = w.uid ORDER BY w.created LIMIT 2000`).bind().all()).results) || [];
  } catch (e) { console.error('waitlist', e.message); }
  let expenses = [];
  try { expenses = ((await d.prepare('SELECT id, at, what, cat, amount, rep, ended, by, why FROM expenses ORDER BY at DESC LIMIT 5000').bind().all()).results) || []; }
  catch { try { expenses = ((await d.prepare('SELECT id, at, what, cat, amount, rep, ended, by FROM expenses ORDER BY at DESC LIMIT 5000').bind().all()).results) || []; } catch { /* no expenses logged yet */ } }
  const joined = {}; for (const k in users) joined[k] = users[k].created; // account made (for sign-up to purchase time)
  const rr = rates(env);
  const perms = {}; for (const k of SECTIONS) perms[k] = can(k);
  const base = { mode: /^(sk|rk)_live/.test(String(env.STRIPE_SECRET_KEY || '')) ? 'live' : 'test', now, prices: { 1: 4999, 2: 8999 },
    refRates: { first: rr.first, later: rr.later, off: rr.off, holdDays: rr.holdDays }, role: owner ? 'owner' : 'staff', perms, me: user.email };
  if (owner) {
    let staff = []; try { staff = await staffList(env); } catch (e) { console.error('staff', e.message); }
    let acodes = []; try { acodes = await acList(env); } catch (e) { console.error('acodes', e.message); }
    return json({ ...base, comps, referrals, withdrawals, accounts, members: { ...members, cancelled30 }, list, others, revenue, sales, signups,
      capped: INV.capped || SUBS.capped, tv, joined, waitlist, wlon, expenses, staff, acodes });
  }
  // employee: leave out every section that is switched off, and names/emails unless Payments or Memberships is on
  const anonS = s => ({ ...s, name: '', email: '', discord: null }), anonL = x => ({ ...x, name: '', email: '', discord: null, discordId: null, userId: null });
  const money = can('sales') || can('payments');
  return json({ ...base,
    comps: can('queue') ? comps : [], tv: can('queue') ? tv : [], waitlist: can('queue') ? waitlist : [], wlon,
    referrals: can('codes') ? referrals : [], withdrawals: can('codes') ? withdrawals : [],
    accounts: can('sales') ? accounts : { total: 0, last7: 0, paid: 0, discordLinked: 0 },
    members: can('sales') ? { ...members, cancelled30 } : { tier1: 0, tier2: 0, pastDue: 0, cancelling: 0, mrr: 0, cancelled30: 0 },
    revenue: money ? revenue : { last30: 0, thisMonth: 0, allTime: 0, months: [] },
    sales: !money ? [] : can('payments') ? sales : sales.map(anonS),
    list: can('members') || can('payments') ? list : can('sales') ? list.map(anonL) : [],
    others: can('members') ? others : [],
    signups: can('sales') ? signups : [], joined: can('sales') ? joined : {},
    capped: INV.capped || SUBS.capped, expenses: can('expenses') ? expenses : [],
  });
}
