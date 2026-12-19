import {postOnce} from '../_purchaseAlerts.js';
// GET/POST /api/waitlist -> the website waitlist (J 8:41pm ET 15 Dec).
// GET  : { on, signedIn, status: null | 'card' | 'wait' | 'ok' | 'no', tier, tv }. No place in line (J 8:48pm: don't tell them their number). ?sid= = back from Stripe.
// POST : { tv, heard } saves their answers while waiting. Joining itself goes through /api/checkout (card saved, not charged).
// Accept / Decline / on-off live in /api/admin-action (wl_accept, wl_decline, wl_reset, wl_onoff).
import { currentUser, json, sameOrigin, stripe } from '../_lib.js';
import { wlTable, wlOn, wlMine, cleanTv } from '../_waitlist.js';
import { accessFor } from '../_access.js';
import { mailWaitlist } from '../_mail.js';

const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);

export async function onRequestGet(context) {
  const on = await wlOn(context.env), user = await currentUser(context);
  if (!user) return json({ on, signedIn: false, status: null });
  let m = await wlMine(context.env, user.id);
  // back from Stripe: read the saved card off the setup session (no webhook needed)
  const sid = new URL(context.request.url).searchParams.get('sid');
  if (m && m.status === 'card' && sid && /^cs_\w+$/.test(sid)) {
    try {
      const cs = await stripe(context.env, 'GET', 'checkout/sessions/' + sid + '?expand[]=setup_intent');
      const si = cs.setup_intent, pm = si && (typeof si.payment_method === 'string' ? si.payment_method : si.payment_method?.id);
      if (cs.client_reference_id === user.id && cs.status === 'complete' && pm) {
        await (await wlTable(context.env)).prepare("UPDATE waitlist SET pm = ?, status = 'wait', created = ? WHERE uid = ?").bind(pm, Math.floor(Date.now() / 1000), user.id).run();
        m = await wlMine(context.env, user.id);
        if(cs.livemode===true && m?.status==='wait') context.waitUntil(postOnce(context.env,'wait:'+sid,'👤 **NEW WAITLIST SIGNUP** · Tier '+m.tier+' · Card saved, no charge',m.created));
        await mailWaitlist(context.env, user, m && m.tier);
      }
    } catch { /* they can try again */ }
  }
  // Already a member (Discord / Whop role, website plan or admin): no waitlist, nothing to pay (J 3:40pm ET 17 Dec).
  let member = null;
  if (!m || m.status !== 'ok') { try { const ac = await accessFor(context.env, user); if (ac.tier) member = { tier: ac.tier, source: ac.source, manage: ac.manage || null }; } catch { /* Discord/Stripe down: treat as not a member */ } }
  return json({ on, signedIn: true, member, discordLinked: !!user.discord_id, status: m ? m.status : null, tier: m ? m.tier : null, tv: m ? m.tv : '', heard: m ? m.heard : '' });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  let b; try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  const tv = cleanTv(b.tv), heard = str(b.heard, 120);
  if (tv && !/^[A-Za-z0-9_.-]{2,40}$/.test(tv)) return json({ error: 'That doesn\'t look like a TradingView username.' }, 400);
  const d = await wlTable(env), m = await wlMine(env, user.id);
  if (!m) return json({ error: 'card' }, 400); // they join through checkout (card first)
  if (m.status === 'ok' || m.status === 'no') return json({ ok: true, status: m.status });
  await d.prepare('UPDATE waitlist SET tv = ?, heard = ? WHERE uid = ?').bind(tv, heard, user.id).run();
  return json({ ok: true, status: m.status });
}
