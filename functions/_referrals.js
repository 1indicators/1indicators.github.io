// Member referral codes.
// A paying member makes a code (like MIKE20). A first-time buyer who uses it gets 20% off the first month.
// The member earns 20% of that first payment, then 10% of every later payment while the buyer stays.
// Earnings are held REF_HOLD_DAYS (default 30) in case of a refund, then added as credit on the member's
// Stripe customer balance, which Stripe takes off their next bill automatically.
import { db, stripe, getUser, customerSubs } from './_lib.js';

const now = () => Math.floor(Date.now() / 1000);
export const rates = env => ({
  first: Number(env.REF_FIRST_PCT || 20),
  later: Number(env.REF_LATER_PCT || 10),
  off: Number(env.REF_DISCOUNT_PCT || 20),
  holdDays: Number(env.REF_HOLD_DAYS ?? 30),
});
export const CODE_RE = /^[A-Z0-9]{3,15}$/;
const RESERVED = ['ADMIN', 'TEST', 'FREE', 'STAFF', 'SUPPORT', 'LAUNCH50', 'INDICATORS', 'ONEINDICATORS'];

async function setting(env, k) {
  return (await (await db(env)).prepare('SELECT v FROM settings WHERE k = ?').bind(k).first())?.v || null;
}
async function setSetting(env, k, v) {
  await (await db(env)).prepare('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)').bind(k, v).run();
}

// The one shared "20% off the first month" coupon every member code points at.
export async function referralCoupon(env) {
  if (env.REFERRAL_COUPON_ID) return env.REFERRAL_COUPON_ID;
  const saved = await setting(env, 'ref_coupon');
  if (saved) return saved;
  const { off } = rates(env);
  const c = await stripe(env, 'POST', 'coupons', {
    percent_off: String(off), duration: 'once', name: `Member code: ${off}% off first month`, metadata: { kind: 'member_referral' },
  }, 'ref-coupon-' + off);
  await setSetting(env, 'ref_coupon', c.id);
  return c.id;
}

export async function codeOf(env, uid) {
  return (await db(env)).prepare('SELECT * FROM ref_codes WHERE uid = ?').bind(uid).first();
}

// Member makes their code. Returns { code } or { error }.
export async function createCode(env, user, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) return { error: 'format' };
  if (RESERVED.includes(code)) return { error: 'taken' };
  if (await codeOf(env, user.id)) return { error: 'have' };
  if (!user.stripe_customer || !(await customerSubs(env, user.stripe_customer)).length) return { error: 'members' };
  const d = await db(env);
  if (await d.prepare('SELECT 1 AS x FROM ref_codes WHERE code = ?').bind(code).first()) return { error: 'taken' };
  // Stripe codes must be unique too (MIKE20 made by hand in Stripe, for example).
  const clash = await stripe(env, 'GET', 'promotion_codes', { code, limit: 1 });
  if ((clash.data || []).length) return { error: 'taken' };
  const coupon = await referralCoupon(env);
  const base = { code, restrictions: { first_time_transaction: 'true' }, metadata: { referrer_uid: user.id, kind: 'member_referral' } };
  let promo;
  try {
    promo = await stripe(env, 'POST', 'promotion_codes', { ...base, promotion: { type: 'coupon', coupon } }, 'ref-promo-' + user.id + '-' + code);
  } catch (e) {
    if (!/promotion|coupon/i.test(String(e.message))) throw e;
    promo = await stripe(env, 'POST', 'promotion_codes', { ...base, coupon }, 'ref-promo-old-' + user.id + '-' + code); // older API versions
  }
  await d.prepare('INSERT INTO ref_codes (code, uid, promo_id, active, created) VALUES (?, ?, ?, 1, ?)').bind(code, user.id, promo.id, now()).run();
  return { code };
}

// Admin: give an existing Stripe promo code (made by hand, like MIKE20) to a member's account.
export async function assignCode(env, user, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) return { error: 'That code has to be 3 to 15 letters or numbers.' };
  const d = await db(env);
  const mine = await codeOf(env, user.id);
  if (mine) return { error: `${user.email} already has the code ${mine.code}.` };
  if (await d.prepare('SELECT 1 AS x FROM ref_codes WHERE code = ?').bind(code).first()) return { error: 'That code already belongs to a member.' };
  const found = ((await stripe(env, 'GET', 'promotion_codes', { code, limit: 1 })).data || [])[0];
  if (!found) return { error: `There is no promo code ${code} in Stripe.` };
  await stripe(env, 'POST', 'promotion_codes/' + found.id, { metadata: { referrer_uid: user.id, kind: 'member_referral' } });
  await d.prepare('INSERT INTO ref_codes (code, uid, promo_id, active, created) VALUES (?, ?, ?, ?, ?)')
    .bind(code, user.id, found.id, found.active ? 1 : 0, now()).run();
  return { code };
}

// Turn a member's code off when they stop paying, back on when they rejoin.
export async function setCodeActive(env, uid, active) {
  const row = await codeOf(env, uid);
  if (!row || !!row.active === !!active) return;
  await stripe(env, 'POST', 'promotion_codes/' + row.promo_id, { active: active ? 'true' : 'false' });
  await (await db(env)).prepare('UPDATE ref_codes SET active = ? WHERE uid = ?').bind(active ? 1 : 0, uid).run();
}

const promoIdsOf = inv => (inv.discounts || []).map(x => {
  if (!x || typeof x !== 'object') return null;
  const p = x.promotion_code;
  return typeof p === 'string' ? p : p?.id;
}).filter(Boolean);

// invoice.paid: record who referred the buyer (first invoice) and what the referrer earns.
export async function onInvoicePaid(env, inv) {
  if (!inv || !(inv.amount_paid > 0) || !inv.customer) return null;
  const d = await db(env);
  const custId = typeof inv.customer === 'string' ? inv.customer : inv.customer.id;
  const buyer = await d.prepare('SELECT * FROM users WHERE stripe_customer = ?').bind(custId).first();
  if (!buyer) return null;
  let ref = await d.prepare('SELECT * FROM referrals WHERE buyer_uid = ?').bind(buyer.id).first();
  if (!ref) {
    let ids = promoIdsOf(inv);
    if (!ids.length && (inv.discounts || []).length) {
      const full = await stripe(env, 'GET', 'invoices/' + inv.id, { expand: ['discounts'] });
      ids = promoIdsOf(full);
    }
    for (const id of ids) {
      const owner = await d.prepare('SELECT * FROM ref_codes WHERE promo_id = ?').bind(id).first();
      if (owner && owner.uid !== buyer.id) {
        await d.prepare('INSERT OR IGNORE INTO referrals (buyer_uid, referrer_uid, code, created) VALUES (?, ?, ?, ?)')
          .bind(buyer.id, owner.uid, owner.code, now()).run();
        ref = await d.prepare('SELECT * FROM referrals WHERE buyer_uid = ?').bind(buyer.id).first();
        break;
      }
    }
  }
  if (!ref) return null;
  const r = rates(env);
  const earlier = await d.prepare('SELECT COUNT(*) AS n FROM commissions WHERE buyer_uid = ?').bind(buyer.id).first();
  const rate = earlier.n === 0 ? r.first : r.later;
  const amount = Math.round(inv.amount_paid * rate / 100);
  const paidAt = inv.status_transitions?.paid_at || now();
  await d.prepare(`INSERT OR IGNORE INTO commissions (invoice_id, referrer_uid, buyer_uid, code, paid_cents, rate, amount_cents, status, available_at, created)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`)
    .bind(inv.id, ref.referrer_uid, buyer.id, ref.code, inv.amount_paid, rate, amount, paidAt + r.holdDays * 86400, now()).run();
  return { referrer: ref.referrer_uid, rate, amount };
}

// A payment was (partly) refunded: the commission shrinks by the same share. Credit already given is taken back.
export async function reverseForInvoice(env, invoiceId, refundedShare) {
  const d = await db(env);
  const c = await d.prepare('SELECT * FROM commissions WHERE invoice_id = ?').bind(invoiceId).first();
  if (!c) return null;
  const share = Math.min(1, Math.max(0, refundedShare));
  const reversed = Math.max(c.reversed_cents, Math.round(c.amount_cents * share));
  const owed = c.amount_cents - reversed;
  let credited = c.credited_cents;
  if (credited > owed) {
    const u = await getUser(env, c.referrer_uid);
    if (u && u.stripe_customer) {
      await stripe(env, 'POST', `customers/${u.stripe_customer}/balance_transactions`, {
        amount: String(credited - owed), currency: 'usd', description: `Referral credit taken back (refund on ${c.code})`, metadata: { invoice: invoiceId },
      }, `ref-back-${invoiceId}-${owed}`);
      credited = owed;
    }
  }
  const status = owed <= 0 ? 'reversed' : c.status;
  await d.prepare('UPDATE commissions SET reversed_cents = ?, credited_cents = ?, status = ? WHERE invoice_id = ?').bind(reversed, credited, status, invoiceId).run();
  return { reversed, credited };
}

// Move earnings that have passed the hold onto the member's Stripe balance (as credit for their next bill).
export async function creditDue(env, uid) {
  const d = await db(env);
  const sql = `SELECT * FROM commissions WHERE status != 'reversed' AND available_at <= ? AND amount_cents - reversed_cents > credited_cents` + (uid ? ' AND referrer_uid = ?' : '') + ' LIMIT 50';
  const rows = (await (uid ? d.prepare(sql).bind(now(), uid) : d.prepare(sql).bind(now())).all()).results || [];
  let total = 0;
  for (const c of rows) {
    const u = await getUser(env, c.referrer_uid);
    if (!u || !u.stripe_customer) continue;
    const owed = c.amount_cents - c.reversed_cents;
    const add = owed - c.credited_cents;
    await stripe(env, 'POST', `customers/${u.stripe_customer}/balance_transactions`, {
      amount: String(-add), currency: 'usd', description: `Referral credit: ${c.rate}% of a ${c.code} payment`, metadata: { invoice: c.invoice_id, code: c.code },
    }, `ref-credit-${c.invoice_id}-${owed}`);
    await d.prepare(`UPDATE commissions SET credited_cents = ?, status = 'credited' WHERE invoice_id = ?`).bind(owed, c.invoice_id).run();
    total += add;
  }
  return total;
}

// What a member sees on their account page.
export async function summary(env, user) {
  const d = await db(env);
  const row = await codeOf(env, user.id);
  const r = rates(env);
  const out = { rates: { first: r.first, later: r.later, off: r.off, holdDays: r.holdDays }, code: null };
  if (!row) return out;
  const s = await d.prepare(`SELECT COUNT(*) AS payments,
      COALESCE(SUM(amount_cents - reversed_cents), 0) AS earned,
      COALESCE(SUM(credited_cents), 0) AS credited,
      COALESCE(SUM(CASE WHEN status != 'reversed' THEN amount_cents - reversed_cents - credited_cents ELSE 0 END), 0) AS held,
      MIN(CASE WHEN status != 'reversed' AND amount_cents - reversed_cents > credited_cents THEN available_at END) AS next_at
    FROM commissions WHERE referrer_uid = ?`).bind(user.id).first();
  const people = await d.prepare('SELECT COUNT(*) AS n FROM referrals WHERE referrer_uid = ?').bind(user.id).first();
  out.code = { code: row.code, active: !!row.active, referred: people.n, payments: s.payments, earned: s.earned, credited: s.credited, held: s.held, nextAt: s.next_at || null };
  return out;
}

// Admin overview: every code with its numbers.
export async function adminList(env) {
  const d = await db(env);
  const rows = (await d.prepare(`SELECT rc.code, rc.active, rc.uid, u.email, u.first_name, u.discord_username,
      (SELECT COUNT(*) FROM referrals r WHERE r.referrer_uid = rc.uid) AS referred,
      (SELECT COALESCE(SUM(amount_cents - reversed_cents), 0) FROM commissions c WHERE c.referrer_uid = rc.uid) AS earned,
      (SELECT COALESCE(SUM(credited_cents), 0) FROM commissions c WHERE c.referrer_uid = rc.uid) AS credited,
      (SELECT COALESCE(SUM(paid_cents), 0) FROM commissions c WHERE c.referrer_uid = rc.uid AND c.status != 'reversed') AS sales
    FROM ref_codes rc LEFT JOIN users u ON u.id = rc.uid ORDER BY earned DESC, rc.created`).bind().all()).results || [];
  return rows.map(x => ({ ...x, active: !!x.active, held: x.earned - x.credited }));
}
