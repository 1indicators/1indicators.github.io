// POST /api/agree  (form: tier, code, terms, risk, billing) -> records that the buyer ticked every legal box, then on to payment.
// GET  /api/agree -> { signedIn, agreed, version } for the /checkout/ page.
import { isAdmin } from './admin.js';
import { currentUser, sameOrigin, db, redirect, json, hasAgreed, TERMS_VERSION } from '../_lib.js';
import { CODE_RE } from '../_referrals.js';
import { accessFor } from '../_access.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ signedIn: false, version: TERMS_VERSION });
  // Members who already pay elsewhere (Discord / Whop) are told so before they pay twice.
  let access = { tier: 0, source: null };
  try { access = await accessFor(context.env, user); } catch { /* billing or Discord down: the page just shows no notice */ }
  return json({ signedIn: true, email: user.email, firstName: user.first_name || null, agreed: await hasAgreed(context.env, user.id), version: TERMS_VERSION, access, discordLinked: !!user.discord_id, admin: isAdmin(context.env, user) });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const tier = f.get('tier') === '1' ? 1 : 2;
  const code = String(f.get('code') || '').toUpperCase();
  const back = '/checkout/?tier=' + tier + (CODE_RE.test(code) ? '&code=' + code : '');
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signup&tier=' + tier + '&next=' + encodeURIComponent(back));
  // Every box, every time: a missing one sends them back instead of on to payment.
  if (!['terms', 'risk', 'billing'].every(k => f.get(k) === 'yes')) return redirect(back + '&error=boxes');
  await (await db(env)).prepare('INSERT OR REPLACE INTO agreements (uid, version, tier, at, ip, ua) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(user.id, TERMS_VERSION, tier, Math.floor(Date.now() / 1000), request.headers.get('CF-Connecting-IP') || null, (request.headers.get('User-Agent') || '').slice(0, 300) || null).run();
  return redirect('/api/checkout?tier=' + tier + (CODE_RE.test(code) ? '&code=' + code : ''));
}
