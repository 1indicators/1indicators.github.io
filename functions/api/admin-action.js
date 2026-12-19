// POST /api/admin-action  JSON {action, ...} -> changes a membership. Admin accounts only.
import { currentUser, stripe, setTierRole, getUser, updateUser, tierOfPrice, sameOrigin, json } from '../_lib.js';
import { isAdmin } from './admin.js';
import { assignCode, setCodeActive, settleWithdraw, fillSample, clearSample, changeCode, deleteCode } from '../_referrals.js';
import { tvQueue, tvTable, cleanTv } from '../_tv.js';
import { mailAccepted } from '../_mail.js';
import { getUserByEmail, normEmail, db, notifyPurchases, sendEmail, TERMS_VERSION } from '../_lib.js';
import { wlTable, discordDM } from '../_waitlist.js';
import { staffOf, staffTable, SECTIONS } from '../_staff.js';
import { acAdd, acDel } from '../_acodes.js';
import { extTable, extAddOne } from '../_extsales.js';

async function paymentIntentOf(env, invoiceId) {
  try {
    const p = (await stripe(env, 'GET', 'invoice_payments?invoice=' + encodeURIComponent(invoiceId))).data || [];
    const pi = p.find(x => x.payment?.payment_intent)?.payment.payment_intent;
    if (pi) return typeof pi === 'string' ? pi : pi.id;
  } catch { /* older API shape below */ }
  const inv = await stripe(env, 'GET', 'invoices/' + encodeURIComponent(invoiceId));
  return typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env) || !request.headers.get('Origin')) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'forbidden' }, 403);
  const owner = isAdmin(env, user), st = owner ? null : await staffOf(env, user);
  if (!owner && !st) return json({ error: 'forbidden' }, 403);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  // employees only look. The one thing they can do is log expenses (and take back their own), when Expenses is on for them.
  if (!owner && !(['exp_add', 'exp_del', 'exp_stop'].includes(b.action) && st.perms.expenses)) return json({ error: 'Only the head admin can do that.' }, 403);
  const sub = b.sub && /^sub_\w+$/.test(b.sub) ? b.sub : null;
  try {
    switch (b.action) {
      // TradingView access list (J 2:55am ET 15 Dec): tick off, undo, add by hand, note, delete
      case 'tv_done':
      case 'tv_undo': {
        const d = await tvTable(env), id = String(b.id || '');
        const done = b.action === 'tv_done';
        await d.prepare('UPDATE tv_access SET status = ?, done_at = ?, done_by = ? WHERE id = ?').bind(done ? 'done' : 'pending', done ? Math.floor(Date.now() / 1000) : null, done ? user.email : null, id).run();
        return json({ ok: true, message: done ? 'Ticked off.' : 'Back on the to-do list.' });
      }
      case 'tv_note': {
        const d = await tvTable(env);
        await d.prepare('UPDATE tv_access SET note = ? WHERE id = ?').bind(String(b.note || '').slice(0, 300) || null, String(b.id || '')).run();
        return json({ ok: true, message: 'Note saved.' });
      }
      case 'tv_delete': {
        const d = await tvTable(env);
        await d.prepare('DELETE FROM tv_access WHERE id = ?').bind(String(b.id || '')).run();
        return json({ ok: true, message: 'Removed from the list.' });
      }
      case 'tv_add': {
        const tv = cleanTv(b.tv); if (!tv) return json({ error: 'Type their TradingView username.' }, 400);
        const em = normEmail(b.email || ''); const u = em ? await getUserByEmail(env, em) : null;
        const kind = b.kind === 'remove' ? 'remove' : 'add';
        const id = await tvQueue(env, { uid: u && u.id, email: em || null, name: String(b.name || '').slice(0, 80) || (u && [u.first_name, u.last_name].filter(Boolean).join(' ')) || null, discord: String(b.discord || '').slice(0, 60) || (u && u.discord_username) || null, tv, tier: Number(b.tier) || null, kind, source: String(b.source || 'by hand').slice(0, 30), note: String(b.note || '').slice(0, 300) || null });
        if (id && b.done) { const d = await tvTable(env); await d.prepare("UPDATE tv_access SET status = 'done', done_at = ?, done_by = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), user.email, id).run(); }
        return json({ ok: true, id, message: id ? 'Added to the list.' : 'Already on the list.' });
      }
      // WEBSITE WAITLIST (J 8:41-8:42pm ET 15 Dec): Accept charges the card they saved and starts the plan; Decline lets them go.
      case 'wl_onoff': {
        const d = await db(env);
        await d.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)').run();
        await d.prepare("INSERT INTO settings (k, v) VALUES ('waitlist_on', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(b.on ? '"1"' : '"0"').run();
        return json({ ok: true, message: b.on ? 'Waitlist on: new buyers save a card and wait for you.' : 'Waitlist off: the website takes payment right away again.' });
      }
      case 'wl_accept': {
        const d = await wlTable(env), uid = String(b.uid || '');
        const w = await d.prepare('SELECT * FROM waitlist WHERE uid = ?').bind(uid).first();
        if (!w) return json({ error: 'Not on the waitlist.' }, 400);
        if (w.status === 'ok') return json({ error: 'Already accepted.' }, 400);
        if (!w.pm) return json({ error: 'They have not saved a card yet.' }, 400);
        const u = await getUser(env, uid);
        if (!u || !u.stripe_customer) return json({ error: 'No Stripe customer on their account.' }, 400);
        const tier = Number(b.tier) === 1 ? 1 : Number(b.tier) === 2 ? 2 : (Number(w.tier) === 1 ? 1 : 2);
        const params = {
          customer: u.stripe_customer, items: { 0: { price: tier === 2 ? env.STRIPE_PRICE_TIER2 : env.STRIPE_PRICE_TIER1 } },
          default_payment_method: w.pm, payment_behavior: 'error_if_incomplete',
          metadata: { user_id: uid, tier: String(tier), terms_version: TERMS_VERSION, waitlist: '1' },
        };
        const ref = w.code && await (await db(env)).prepare('SELECT * FROM ref_codes WHERE code = ? AND active = 1').bind(w.code).first();
        let s;
        try {
          if (ref && ref.uid !== uid && ref.promo_id) { try { s = await stripe(env, 'POST', 'subscriptions', { ...params, discounts: { 0: { promotion_code: ref.promo_id } } }, 'wl-' + uid + '-' + w.pm); } catch { s = null; } }
          if (!s) s = await stripe(env, 'POST', 'subscriptions', params, 'wl-' + uid + '-' + w.pm + '-n');
        } catch (e) { return json({ error: 'Card not charged: ' + String(e.message || e).slice(0, 200) + '. They stay on the waitlist.' }, 400); }
        if (!s || !['active', 'trialing'].includes(s.status)) return json({ error: 'Card not charged (' + (s && s.status) + '). They stay on the waitlist.' }, 400);
        const now = Math.floor(Date.now() / 1000);
        await d.prepare("UPDATE waitlist SET status = 'ok', decided_at = ?, decided_by = ?, sub = ?, tier = ? WHERE uid = ?").bind(now, user.email, s.id, tier, uid).run();
        // the Discord role comes from the customer.subscription.created webhook, like any other purchase
        await setCodeActive(env, uid, true);
        try { await tvQueue(env, { uid, email: u.email, name: [u.first_name, u.last_name].filter(Boolean).join(' '), discord: u.discord_username, tv: w.tv, tier, source: 'waitlist' }); } catch (e) { console.error('tv queue', e.message); }
        const plan = tier === 2 ? 'Tier 2 ALL-ACCESS' : 'Tier 1 INDICATORS';
        try { await notifyPurchases(env, `🛒 **WEBSITE WAITLIST ACCEPTED** · ${plan}\nName: ${u.first_name || '?'}\nDiscord: ${u.discord_id ? `<@${u.discord_id}>` : '(not linked yet)'}\nEmail: ${u.email}\nTradingView: **${w.tv || '(not given)'}**\n` + (ref ? `Member code: **${ref.code}**\n` : '') + 'Card charged on acceptance (Stripe)'); } catch { /* the post is extra */ }
        const msg = `🎉 You're in! Your spot on the #1INDICATORS waitlist was accepted and your ${plan} membership has started. Log in at ${env.SITE_URL}/members/ to get going.`;
        const dm = await discordDM(env, u.discord_id, msg);
        let mailed = false;
        mailed = await mailAccepted(env, u, tier); // branded email (false until email is set up)
        if (dm || mailed) await d.prepare('UPDATE waitlist SET mailed = ? WHERE uid = ?').bind(now, uid).run();
        return json({ ok: true, message: `Accepted. ${u.first_name || u.email} was charged and is now ${plan}.` + (dm ? ' Discord DM sent.' : u.discord_id ? ' Discord DM did not go through (their DMs may be closed).' : ' No Discord linked, so no DM.') + (mailed ? ' Email sent.' : '') });
      }
      case 'wl_decline':
      case 'wl_reset': {
        const d = await wlTable(env), uid = String(b.uid || '');
        const w = await d.prepare('SELECT * FROM waitlist WHERE uid = ?').bind(uid).first();
        if (!w) return json({ error: 'Not on the waitlist.' }, 400);
        if (w.status === 'ok') return json({ error: 'Already accepted. Cancel their membership in Memberships instead.' }, 400);
        const no = b.action === 'wl_decline';
        await d.prepare('UPDATE waitlist SET status = ?, decided_at = ?, decided_by = ? WHERE uid = ?').bind(no ? 'no' : (w.pm ? 'wait' : 'card'), no ? Math.floor(Date.now() / 1000) : null, no ? user.email : null, uid).run();
        // a declined person's saved card comes off their Stripe customer
        if (no && w.pm) try { await stripe(env, 'POST', 'payment_methods/' + w.pm + '/detach', {}); await d.prepare('UPDATE waitlist SET pm = NULL WHERE uid = ?').bind(uid).run(); } catch { /* already gone */ }
        return json({ ok: true, message: no ? 'Declined. Their saved card was removed and they were not charged.' : 'Back on the waitlist.' });
      }
      // business expenses log for the sales dashboard (J 1:45am ET 16 Dec): one-off or monthly, in cents
      case 'exp_add': case 'exp_del': case 'exp_stop': {
        const d = await db(env);
        await d.prepare('CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, what TEXT NOT NULL, cat TEXT, amount INTEGER NOT NULL, rep TEXT, ended INTEGER, by TEXT, created INTEGER)').run();
        try { await d.prepare('ALTER TABLE expenses ADD COLUMN why TEXT').run(); } catch { /* already there */ }
        const nowS = Math.floor(Date.now() / 1000);
        if (b.action === 'exp_add') {
          const why = String(b.why || '').trim().slice(0, 200);
          if (!why) return json({ error: 'Add the reason for this expense.' }, 400);
          const what = String(b.what || '').trim().slice(0, 120), cat = String(b.cat || 'Other').trim().slice(0, 40) || 'Other';
          const amount = Math.round(Number(b.amount) * 100), at = Math.floor(Date.parse(String(b.date || '') + 'T12:00:00Z') / 1000);
          if (!what) return json({ error: 'Say what the expense was.' }, 400);
          if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return json({ error: 'Type an amount above 0.' }, 400);
          if (!Number.isFinite(at)) return json({ error: 'Pick a date.' }, 400);
          const rep = ['weekly', 'biweekly', 'triweekly', 'monthly', 'yearly'].includes(b.rep) ? b.rep : '';
          const r = await d.prepare('INSERT INTO expenses (at, what, cat, amount, rep, ended, by, created, why) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)').bind(at, what, cat, amount, rep, user.email, nowS, why).run();
          return json({ ok: true, expense: { id: r.meta && r.meta.last_row_id, at, what, cat, amount, rep, ended: null, by: user.email, why }, message: 'Expense saved.' });
        }
        const id = Number(b.id); if (!Number.isInteger(id)) return json({ error: 'Missing expense.' }, 400);
        if (!owner) { const own = await d.prepare('SELECT by FROM expenses WHERE id = ?').bind(id).first(); if (!own || own.by !== user.email) return json({ error: 'You can only change expenses you logged.' }, 403); }
        if (b.action === 'exp_stop') { await d.prepare("UPDATE expenses SET ended = ? WHERE id = ? AND rep IS NOT NULL AND rep != ''").bind(nowS, id).run(); return json({ ok: true, ended: nowS, message: 'Stopped. Past payments stay counted.' }); }
        await d.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();
        return json({ ok: true, message: 'Expense removed.' });
      }
      // outside sales (Discord Server Shop + Whop), head admin only: add one, add many (import), remove, mark cancelled, log a payment
      case 'ext_add': case 'ext_import': {
        const d = await extTable(env), list = b.action === 'ext_import' ? (Array.isArray(b.members) ? b.members.slice(0, 200) : []) : [b];
        if (!list.length) return json({ error: 'Nothing to add.' }, 400);
        const ids = [];
        try { for (const m of list) ids.push(await extAddOne(d, m, user.email)); } catch (e) { return json({ error: e.message, added: ids.length }, 400); }
        return json({ ok: true, ids, message: ids.length === 1 ? 'Added.' : ids.length + ' added.' });
      }
      case 'ext_del': {
        const d = await extTable(env), id = Number(b.id); if (!Number.isInteger(id)) return json({ error: 'Missing member.' }, 400);
        await d.prepare('DELETE FROM ext_pay WHERE mid = ?').bind(id).run();
        await d.prepare('DELETE FROM ext_members WHERE id = ?').bind(id).run();
        return json({ ok: true, message: 'Removed, with their payments.' });
      }
      case 'ext_end': {
        const d = await extTable(env), id = Number(b.id); if (!Number.isInteger(id)) return json({ error: 'Missing member.' }, 400);
        await d.prepare("UPDATE ext_members SET status = 'cancelled', ended = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), id).run();
        return json({ ok: true, message: 'Marked as cancelled. Their past payments stay counted.' });
      }
      case 'ext_pay': {
        const d = await extTable(env), id = Number(b.id); if (!Number.isInteger(id)) return json({ error: 'Missing member.' }, 400);
        const m = await d.prepare('SELECT * FROM ext_members WHERE id = ?').bind(id).first(); if (!m) return json({ error: 'Missing member.' }, 400);
        const at = Math.floor(Date.parse(String(b.date || '') + 'T17:00:00Z') / 1000), amount = Math.round(Number(b.amount ?? m.amount / 100) * 100);
        if (!Number.isFinite(at)) return json({ error: 'Pick a date.' }, 400);
        if (!(amount > 0)) return json({ error: 'Type an amount above 0.' }, 400);
        await d.prepare('INSERT INTO ext_pay (mid, src, at, amount, kind, product, by, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, m.src, at, amount, 'renewal', m.product, user.email, Math.floor(Date.now() / 1000)).run();
        return json({ ok: true, message: 'Payment added.' });
      }
      // employee admins: head admin only (checked above). Switch sections on and off, pause or remove an employee.
      case 'staff_save': {
        const email = normEmail(b.email);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return json({ error: 'Type their email.' }, 400);
        if (isAdmin(env, { email })) return json({ error: 'That is a head admin already.' }, 400);
        const perms = {}; for (const k of SECTIONS) if (b.perms && b.perms[k]) perms[k] = 1;
        const d = await staffTable(env), nowS = Math.floor(Date.now() / 1000);
        await d.prepare('INSERT INTO staff (email, name, perms, active, created, by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET name = excluded.name, perms = excluded.perms, active = excluded.active')
          .bind(email, String(b.name || '').trim().slice(0, 60), JSON.stringify(perms), b.active === false ? 0 : 1, nowS, user.email).run();
        return json({ ok: true, staff: { email, name: String(b.name || '').trim().slice(0, 60), perms, active: b.active !== false, created: nowS }, message: 'Saved.' });
      }
      case 'staff_del': {
        await (await staffTable(env)).prepare('DELETE FROM staff WHERE email = ?').bind(normEmail(b.email)).run();
        return json({ ok: true, message: 'Removed. They can no longer open the admin page.' });
      }
      // members chat bot strategy notes (private, kept out of the public repo)
      case 'bot_kb': {
        const d = await db(env);
        await d.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)').run();
        if (b.get) { const r = await d.prepare("SELECT v FROM settings WHERE k = 'bot_kb'").first(); return json({ ok: true, kb: (r && r.v) || '' }); }
        const kb = String(b.kb || '').slice(0, 40000);
        await d.prepare("INSERT INTO settings (k, v) VALUES ('bot_kb', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(kb).run();
        return json({ ok: true, message: `Saved. The members coach now knows ${kb.length.toLocaleString()} characters of strategy notes.` });
      }
      case 'digest_web': {
        // Load a digest's web data (export_web.py output) for its date, for when it isn't attached in Discord
        const w = b.web;
        // Keyed by the PDF's date (the plan day in the file name), sent as b.date
        const day = b.date || w?.date;
        if (!w || w.v !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return json({ error: 'not digest web data' }, 400);
        let full = w;
        if (b.patch) { // merge new keys into the stored data for that day
          const cur = (await (await db(env)).prepare('SELECT v FROM settings WHERE k = ?').bind('digest_web:' + day).first())?.v;
          if (!cur) return json({ error: 'nothing stored for ' + day }, 400);
          full = { ...JSON.parse(cur), ...w, v: 1 };
        }
        const txt = JSON.stringify(full);
        if (txt.length > 300000) return json({ error: 'too big' }, 400);
        const d = await db(env);
        await d.prepare('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)').bind('digest_web:' + day, txt).run();
        return json({ ok: true, message: 'Digest data saved for ' + day });
      }
      case 'refund': {
        if (!/^in_\w+$/.test(b.invoice || '')) return json({ error: 'missing invoice' }, 400);
        const pi = await paymentIntentOf(env, b.invoice);
        if (!pi) return json({ error: 'no payment found for that invoice' }, 400);
        const params = { payment_intent: pi, metadata: { by: 'admin page' } };
        if (b.amount) params.amount = String(Math.round(Number(b.amount)));
        const rf = await stripe(env, 'POST', 'refunds', params);
        return json({ ok: true, message: `Refunded $${(rf.amount / 100).toFixed(2)}.` });
      }
      case 'cancel_now':
        if (!sub) break;
        await stripe(env, 'DELETE', 'subscriptions/' + sub);
        return json({ ok: true, message: 'Cancelled now. Their Discord role is being removed.' });
      case 'cancel_end':
        if (!sub) break;
        await stripe(env, 'POST', 'subscriptions/' + sub, { cancel_at_period_end: 'true' });
        return json({ ok: true, message: 'Set to cancel at the end of the paid period.' });
      case 'resume':
        if (!sub) break;
        await stripe(env, 'POST', 'subscriptions/' + sub, { cancel_at_period_end: 'false' });
        return json({ ok: true, message: 'Cancellation undone. They keep renewing.' });
      case 'switch': {
        if (!sub || ![1, 2].includes(Number(b.tier))) break;
        const s = await stripe(env, 'GET', 'subscriptions/' + sub);
        const price = Number(b.tier) === 1 ? env.STRIPE_PRICE_TIER1 : env.STRIPE_PRICE_TIER2;
        await stripe(env, 'POST', 'subscriptions/' + sub, {
          items: [{ id: s.items.data[0].id, price }], proration_behavior: b.prorate === false ? 'none' : 'create_prorations',
        });
        return json({ ok: true, message: `Switched to Tier ${b.tier}.` });
      }
      case 'sync_role': {
        if (!/^\d{5,25}$/.test(b.discordId || '')) return json({ error: 'missing Discord id' }, 400);
        let tier = 0;
        if (sub) {
          const s = await stripe(env, 'GET', 'subscriptions/' + sub);
          if (['active', 'trialing', 'past_due'].includes(s.status)) tier = tierOfPrice(env, s.items.data[0].price.id);
        }
        await setTierRole(env, b.discordId, tier);
        return json({ ok: true, message: tier ? `Discord role set to Tier ${tier}.` : 'Discord tier roles removed.' });
      }
      case 'remove_role':
        if (!/^\d{5,25}$/.test(b.discordId || '')) return json({ error: 'missing Discord id' }, 400);
        await setTierRole(env, b.discordId, 0);
        return json({ ok: true, message: 'Discord tier roles removed.' });
      case 'unlink': {
        const u = b.userId && await getUser(env, b.userId);
        if (!u) return json({ error: 'account not found' }, 400);
        if (u.discord_id && !b.keepRoles) await setTierRole(env, u.discord_id, 0); // keepRoles: only free the Discord link, leave their roles alone
        await updateUser(env, u.id, { discord_id: null, discord_name: null, discord_username: null, discord_avatar: null });
        if (u.stripe_customer) await stripe(env, 'POST', 'customers/' + u.stripe_customer, { metadata: { discord_id: '', discord_username: '' } });
        return json({ ok: true, message: 'Discord unlinked and roles removed. They can link again from their account page.' });
      }
      case 'assign_code': {
        const u = await getUserByEmail(env, normEmail(b.email));
        if (!u) return json({ error: 'No site account with that email. They need to make one first.' }, 400);
        const r = await assignCode(env, u, b.code);
        if (r.error) return json({ error: r.error }, 400);
        return json({ ok: true, message: `${r.code} now belongs to ${u.email}. They earn on it from the next payment that uses it.` });
      }
      case 'withdraw_paid':
      case 'withdraw_reject': {
        const r = await settleWithdraw(env, String(b.id || ''), b.action === 'withdraw_paid', b.note);
        if (r.error) return json({ error: r.error }, 400);
        return json({ ok: true, message: b.action === 'withdraw_paid' ? 'Marked as paid. It shows as withdrawn in their bank.' : 'Request turned down. The money is back in their bank.' });
      }
      case 'sample_fill':
      case 'sample_clear': {
        if (/^(sk|rk)_live/.test(String(env.STRIPE_SECRET_KEY || ''))) return json({ error: 'Sample data is only for test mode.' }, 400);
        const u = await getUserByEmail(env, normEmail(b.email));
        if (!u) return json({ error: 'No site account with that email. Make the account first.' }, 400);
        if (b.action === 'sample_clear') { await clearSample(env, u); return json({ ok: true, message: `Sample data removed from ${u.email}.` }); }
        const r = await fillSample(env, u);
        return json({ ok: true, message: `${u.email} now has sample code ${r.code}, 5 sample buyers and earnings. Log in as them to see their bank.` });
      }
      case 'chat_mute':
      case 'chat_unmute': { // website chat: stop / allow posting from the site (Discord bans don't reach website-only members)
        const u = await getUserByEmail(env, normEmail(b.email));
        if (!u) return json({ error: 'No site account with that email.' }, 400);
        await updateUser(env, u.id, { chat_muted: b.action === 'chat_mute' ? 1 : 0 });
        const who = u.web_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email;
        return json({ ok: true, message: b.action === 'chat_mute' ? `${who} can no longer post from the website.` : `${who} can post from the website again.` });
      }
      // Access codes (J 4:55am ET 16 Dec): head admin only (employees are stopped above)
      case 'acode_add': {
        const r = await acAdd(env, { code: b.code, tier: b.tier, max: b.max, note: b.note });
        if (r.error) return json({ error: r.error }, 400);
        return json({ ok: true, message: `Code ${r.code} made: Tier ${r.tier}, ${r.max} use${r.max === 1 ? '' : 's'}.` });
      }
      case 'acode_del': {
        await acDel(env, b.code);
        return json({ ok: true, message: 'Code deleted. People who already used it keep their access until you remove it under Give access.' });
      }
      case 'grant': {
        const u = await getUserByEmail(env, normEmail(b.email));
        if (!u) return json({ error: 'No site account with that email. They need to make one first (it takes a minute).' }, 400);
        const tier = Number(b.tier);
        if (![0, 1, 2].includes(tier)) return json({ error: 'Pick Tier 1, Tier 2 or Remove.' }, 400);
        await updateUser(env, u.id, { comp_tier: tier, comp_note: tier ? String(b.note || '').slice(0, 120) || 'given by admin' : null });
        // Discord role follows the admin's pick exactly; after Remove it goes back to their paid plan (or none).
        let paid = 0;
        if (u.stripe_customer) {
          const s = (await stripe(env, 'GET', 'subscriptions', { customer: u.stripe_customer, status: 'all', limit: 10 })).data
            .find(x => ['active', 'trialing', 'past_due'].includes(x.status));
          if (s) paid = tierOfPrice(env, s.items.data[0].price.id);
        }
        if (u.discord_id) await setTierRole(env, u.discord_id, tier || paid);
        const who = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email;
        return json({ ok: true, message: tier
          ? `${who} now has Tier ${tier}${u.discord_id ? ' and their Discord role is set' : '. Their Discord role arrives when they link Discord on their account page'}.`
          : `Given access removed from ${who}.${paid ? ` They keep Tier ${paid} from their paid plan.` : ''}` });
      }
      case 'code_change': {
        const u = b.userId && await getUser(env, b.userId);
        if (!u) return json({ error: 'account not found' }, 400);
        const r = await changeCode(env, u, b.code, { admin: true });
        const why = { format: 'Codes are 3 to 15 letters or numbers.', taken: 'That code is taken.', same: 'That is already their code.' };
        if (r.error) return json({ error: why[r.error] || 'Could not change it: ' + r.error }, 400);
        return json({ ok: true, message: `Code changed${r.old ? ` from ${r.old}` : ''} to ${r.code}. The old code no longer works.` });
      }
      case 'code_delete': {
        const u = b.userId && await getUser(env, b.userId);
        if (!u) return json({ error: 'account not found' }, 400);
        const r = await deleteCode(env, u.id);
        if (r.error) return json({ error: 'They have no code.' }, 400);
        return json({ ok: true, message: `${r.code} deleted. Buyers can't use it anymore; people who already joined with it still earn for the member.` });
      }
      case 'code_on':
      case 'code_off': {
        const u = b.userId && await getUser(env, b.userId);
        if (!u) return json({ error: 'account not found' }, 400);
        await setCodeActive(env, u.id, b.action === 'code_on');
        return json({ ok: true, message: b.action === 'code_on' ? 'Code switched on.' : 'Code switched off. Buyers can no longer use it.' });
      }
    }
    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}
