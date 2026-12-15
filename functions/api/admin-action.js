// POST /api/admin-action  JSON {action, ...} -> changes a membership. Admin accounts only.
import { currentUser, stripe, setTierRole, getUser, updateUser, tierOfPrice, sameOrigin, json } from '../_lib.js';
import { isAdmin } from './admin.js';
import { assignCode, setCodeActive, settleWithdraw, fillSample, clearSample, changeCode, deleteCode } from '../_referrals.js';
import { tvQueue, tvTable, cleanTv } from '../_tv.js';
import { getUserByEmail, normEmail, db } from '../_lib.js';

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
  if (!isAdmin(env, user)) return json({ error: 'forbidden' }, 403);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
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
        if (String(env.STRIPE_SECRET_KEY || '').startsWith('sk_live')) return json({ error: 'Sample data is only for test mode.' }, 400);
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
