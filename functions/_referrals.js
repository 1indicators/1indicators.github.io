// Member referral codes.
// A paying member makes a code (like MIKE20). A first-time buyer who uses it gets 20% off the first month.
// The member earns 20% of that first payment, then 10% of every later payment while the buyer stays.
// Earnings are held REF_HOLD_DAYS (default 30) in case of a refund, then clear into the member's bank,
// where they can use them on their own bill or ask to withdraw them.
import { db, stripe, getUser, customerSubs } from './_lib.js';
import { accessFor } from './_access.js';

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
export async function createCode(env, user, raw, { skipAccess = false } = {}) {
  const code = String(raw || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) return { error: 'format' };
  if (RESERVED.includes(code)) return { error: 'taken' };
  if (await codeOf(env, user.id)) return { error: 'have' };
  if (!skipAccess && !(await accessFor(env, user)).tier) return { error: 'members' };
  const d = await db(env);
  if (await d.prepare('SELECT 1 AS x FROM ref_codes WHERE code = ?').bind(code).first()) return { error: 'taken' };
  // Stripe codes must be unique too (MIKE20 made by hand in Stripe, for example).
  const clash = await stripe(env, 'GET', 'promotion_codes', { code, limit: 1 });
  if ((clash.data || []).some(p => p.active !== false)) return { error: 'taken' };
  const coupon = await referralCoupon(env);
  const base = { code, restrictions: { first_time_transaction: 'true' }, metadata: { referrer_uid: user.id, kind: 'member_referral' } };
  let promo;
  try {
    promo = await stripe(env, 'POST', 'promotion_codes', { ...base, promotion: { type: 'coupon', coupon } }, 'ref-promo-' + user.id + '-' + code + '-' + Date.now());
  } catch (e) {
    if (!/promotion|coupon/i.test(String(e.message))) throw e;
    promo = await stripe(env, 'POST', 'promotion_codes', { ...base, coupon }, 'ref-promo-old-' + user.id + '-' + code + '-' + Date.now()); // older API versions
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

// Delete a member's code: Stripe stops taking it. People who already joined with it keep earning for the member.
export async function deleteCode(env, uid) {
  const row = await codeOf(env, uid);
  if (!row) return { error: 'none' };
  if (!row.promo_id.startsWith('demo_')) {
    try { await stripe(env, 'POST', 'promotion_codes/' + row.promo_id, { active: 'false' }); } catch { /* already gone in Stripe */ }
  }
  await (await db(env)).prepare('DELETE FROM ref_codes WHERE uid = ?').bind(uid).run();
  return { ok: true, code: row.code };
}
// Change a member's code: the old one stops working, the new one starts. Earnings and history stay.
export async function changeCode(env, user, raw, { admin = false } = {}) {
  const code = String(raw || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) return { error: 'format' };
  const old = await codeOf(env, user.id);
  if (old && old.code === code) return { error: 'same' };
  const d = await db(env);
  if (RESERVED.includes(code) || await d.prepare('SELECT 1 AS x FROM ref_codes WHERE code = ?').bind(code).first()) return { error: 'taken' };
  if (((await stripe(env, 'GET', 'promotion_codes', { code, limit: 1 })).data || []).some(p => p.active)) return { error: 'taken' };
  if (old) await deleteCode(env, user.id);
  const r = await createCode(env, user, code, { skipAccess: admin });
  if (r.error && old) { // put the old one back if the new one failed
    if (!old.promo_id.startsWith('demo_')) try { await stripe(env, 'POST', 'promotion_codes/' + old.promo_id, { active: 'true' }); } catch {}
    await d.prepare('INSERT OR IGNORE INTO ref_codes (code, uid, promo_id, active, created) VALUES (?, ?, ?, ?, ?)').bind(old.code, old.uid, old.promo_id, old.active, old.created).run();
  }
  return r.error ? r : { ok: true, code, old: old && old.code };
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

// A payment was (partly) refunded: the earning shrinks by the same share. If it was already spent,
// the member's bank goes below zero and their next earnings fill it back up.
export async function reverseForInvoice(env, invoiceId, refundedShare) {
  const d = await db(env);
  const c = await d.prepare('SELECT * FROM commissions WHERE invoice_id = ?').bind(invoiceId).first();
  if (!c) return null;
  const share = Math.min(1, Math.max(0, refundedShare));
  const reversed = Math.max(c.reversed_cents, Math.round(c.amount_cents * share));
  const status = c.amount_cents - reversed <= 0 ? 'reversed' : c.status;
  await d.prepare('UPDATE commissions SET reversed_cents = ?, status = ? WHERE invoice_id = ?').bind(reversed, status, invoiceId).run();
  return { reversed };
}

// ---- Member bank ----
export const MIN_WITHDRAW = 1000; // $10
export async function bank(env, uid) {
  const d = await db(env), t = now();
  const e = await d.prepare(`SELECT
      COALESCE(SUM(amount_cents - reversed_cents), 0) AS earned,
      COALESCE(SUM(CASE WHEN available_at <= ? THEN amount_cents - reversed_cents ELSE 0 END), 0) AS cleared
    FROM commissions WHERE referrer_uid = ?`).bind(t, uid).first();
  const m = await d.prepare(`SELECT
      COALESCE(SUM(CASE WHEN kind = 'credit' AND status = 'done' THEN amount_cents ELSE 0 END), 0) AS used,
      COALESCE(SUM(CASE WHEN kind = 'withdraw' AND status = 'paid' THEN amount_cents ELSE 0 END), 0) AS withdrawn,
      COALESCE(SUM(CASE WHEN kind = 'withdraw' AND status = 'requested' THEN amount_cents ELSE 0 END), 0) AS requested
    FROM bank_moves WHERE uid = ?`).bind(uid).first();
  const upcoming = ((await d.prepare(`SELECT available_at AS at, amount_cents - reversed_cents AS amount, code, rate FROM commissions
    WHERE referrer_uid = ? AND available_at > ? AND amount_cents > reversed_cents ORDER BY available_at LIMIT 12`).bind(uid, t).all()).results) || [];
  const history = ((await d.prepare(`SELECT * FROM (
      SELECT created AS at, 'earned' AS kind, amount_cents - reversed_cents AS amount, rate, code, CASE WHEN available_at <= ? THEN 'cleared' ELSE 'on hold' END AS status, available_at FROM commissions WHERE referrer_uid = ?
      UNION ALL SELECT created AS at, kind, amount_cents AS amount, NULL, NULL, status, NULL FROM bank_moves WHERE uid = ? AND status != 'rejected')
    ORDER BY at DESC LIMIT 25`).bind(t, uid, uid).all()).results) || [];
  return {
    available: e.cleared - m.used - m.withdrawn - m.requested,
    onHold: e.earned - e.cleared,
    earned: e.earned, usedOnBill: m.used, withdrawn: m.withdrawn, requested: m.requested,
    upcoming, history, minWithdraw: MIN_WITHDRAW,
  };
}
const moveId = () => 'bm_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
// Member uses cleared money on their own membership: Stripe takes it off their next bill.
export async function useOnBill(env, user, cents) {
  const b = await bank(env, user.id);
  cents = Math.floor(Number(cents) || b.available);
  if (!(cents > 0) || cents > b.available) return { error: 'amount' };
  if (!user.stripe_customer) return { error: 'nobill' };
  const id = moveId();
  await (await db(env)).prepare(`INSERT INTO bank_moves (id, uid, kind, amount_cents, status, created, done_at) VALUES (?, ?, 'credit', ?, 'done', ?, ?)`)
    .bind(id, user.id, cents, now(), now()).run();
  try {
    await stripe(env, 'POST', `customers/${user.stripe_customer}/balance_transactions`, {
      amount: String(-cents), currency: 'usd', description: 'Member bank: used on membership', metadata: { bank_move: id },
    }, 'bank-' + id);
  } catch (e) {
    await (await db(env)).prepare('DELETE FROM bank_moves WHERE id = ?').bind(id).run();
    throw e;
  }
  return { ok: true, cents };
}
// Member asks to cash out cleared money. The admin sends it and marks it paid.
export async function requestWithdraw(env, user, cents, method) {
  const b = await bank(env, user.id);
  cents = Math.floor(Number(cents) || b.available);
  if (!(cents > 0) || cents > b.available) return { error: 'amount' };
  if (cents < MIN_WITHDRAW) return { error: 'min' };
  method = String(method || '').trim().slice(0, 120);
  if (method.length < 3) return { error: 'method' };
  await (await db(env)).prepare(`INSERT INTO bank_moves (id, uid, kind, amount_cents, status, method, created) VALUES (?, ?, 'withdraw', ?, 'requested', ?, ?)`)
    .bind(moveId(), user.id, cents, method, now()).run();
  return { ok: true, cents };
}
export async function settleWithdraw(env, id, paid, note) {
  const d = await db(env);
  const m = await d.prepare(`SELECT * FROM bank_moves WHERE id = ? AND kind = 'withdraw' AND status = 'requested'`).bind(id).first();
  if (!m) return { error: 'That request was already handled.' };
  await d.prepare('UPDATE bank_moves SET status = ?, note = ?, done_at = ? WHERE id = ?').bind(paid ? 'paid' : 'rejected', String(note || '').slice(0, 200), now(), id).run();
  return { ok: true, move: m };
}
export async function withdrawRequests(env) {
  return ((await (await db(env)).prepare(`SELECT b.id, b.amount_cents, b.method, b.created, u.email, u.first_name, u.discord_username
    FROM bank_moves b LEFT JOIN users u ON u.id = b.uid WHERE b.kind = 'withdraw' AND b.status = 'requested' ORDER BY b.created`).bind().all()).results) || [];
}

// What a member sees on their account page.
export async function summary(env, user) {
  const d = await db(env);
  const row = await codeOf(env, user.id);
  const r = rates(env);
  const out = { rates: { first: r.first, later: r.later, off: r.off, holdDays: r.holdDays }, code: null };
  if (!row) return out;
  const people = await d.prepare('SELECT COUNT(*) AS n FROM referrals WHERE referrer_uid = ?').bind(user.id).first();
  out.code = { code: row.code, active: !!row.active, demo: row.promo_id.startsWith('demo_'), referred: people.n };
  out.bank = await bank(env, user.id);
  return out;
}

// Test mode only: fill an account with sample codes, buyers and earnings so the member side can be seen.
export async function fillSample(env, user) {
  const d = await db(env), t = now(), day = 86400;
  await clearSample(env, user);
  if (!(await codeOf(env, user.id))) {
    const base = (String(user.first_name || user.email.split('@')[0]).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10) || 'SAMPLE');
    await d.prepare('INSERT INTO ref_codes (code, uid, promo_id, active, created) VALUES (?, ?, ?, 1, ?)').bind(base + '20', user.id, 'demo_' + user.id, t - 70 * day).run();
  }
  const code = (await codeOf(env, user.id)).code;
  // [days ago, paid cents, rate] -> buyers: two from ~2 months ago (renewed), one last month, two this week
  const buyers = [
    [[65, 7199, 20], [35, 8999, 10], [5, 8999, 10]],
    [[60, 3999, 20], [30, 4999, 10]],
    [[40, 7199, 20], [10, 8999, 10]],
    [[6, 7199, 20]],
    [[2, 3999, 20]],
  ];
  let n = 0;
  for (const [i, pays] of buyers.entries()) {
    const buid = `demo-buyer-${user.id}-${i}`;
    await d.prepare('INSERT OR IGNORE INTO referrals (buyer_uid, referrer_uid, code, created) VALUES (?, ?, ?, ?)').bind(buid, user.id, code, t - pays[0][0] * day).run();
    for (const [ago, paid, rate] of pays) {
      await d.prepare(`INSERT INTO commissions (invoice_id, referrer_uid, buyer_uid, code, paid_cents, rate, amount_cents, status, available_at, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`).bind(`demo_${user.id}_${n++}`, user.id, buid, code, paid, rate, Math.round(paid * rate / 100), t - ago * day + r30(env), t - ago * day).run();
    }
  }
  return { code };
}
const r30 = env => rates(env).holdDays * 86400;
export async function clearSample(env, user) {
  const d = await db(env);
  await d.prepare(`DELETE FROM commissions WHERE referrer_uid = ? AND invoice_id LIKE 'demo_%'`).bind(user.id).run();
  await d.prepare(`DELETE FROM referrals WHERE referrer_uid = ? AND buyer_uid LIKE 'demo-buyer-%'`).bind(user.id).run();
  await d.prepare(`DELETE FROM ref_codes WHERE uid = ? AND promo_id LIKE 'demo_%'`).bind(user.id).run();
  await d.prepare(`DELETE FROM bank_moves WHERE uid = ? AND kind = 'withdraw' AND status = 'requested'`).bind(user.id).run();
}

// Admin overview: every code with its numbers.
export async function adminList(env) {
  const d = await db(env);
  const rows = (await d.prepare(`SELECT rc.code, rc.active, rc.uid, u.email, u.first_name, u.discord_username,
      (SELECT COUNT(*) FROM referrals r WHERE r.referrer_uid = rc.uid) AS referred,
      (SELECT COALESCE(SUM(amount_cents - reversed_cents), 0) FROM commissions c WHERE c.referrer_uid = rc.uid) AS earned,
      (SELECT COALESCE(SUM(paid_cents), 0) FROM commissions c WHERE c.referrer_uid = rc.uid AND c.status != 'reversed') AS sales
    FROM ref_codes rc LEFT JOIN users u ON u.id = rc.uid ORDER BY earned DESC, rc.created`).bind().all()).results || [];
  const out = [];
  for (const x of rows) {
    const b = await bank(env, x.uid);
    out.push({ ...x, active: !!x.active, demo: false, available: b.available, held: b.onHold, paidOut: b.usedOnBill + b.withdrawn, requested: b.requested });
  }
  return out;
}
