// GET /api/checkout?tier=1|2 -> Stripe Checkout. Needs a site account first, then the legal boxes ticked on /checkout/.
import { currentUser, customerSubs, stripe, updateUser, redirect, getCookie, db, hasAgreed, TERMS_VERSION } from '../_lib.js';
import { CODE_RE } from '../_referrals.js';
import { wlOn, wlMine, wlTable } from '../_waitlist.js';
import { isAdmin } from './admin.js';

// Any failure shows a plain page (nothing was charged) with the reason in small print, instead of Cloudflare's error screen.
export async function onRequestGet(context) {
  try { return await run(context); }
  catch (e) {
    console.error('checkout', e && e.message);
    const why = String(e && e.message || 'unknown').replace(/[<>&]/g, '').slice(0, 300);
    return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Checkout problem</title><body style="margin:0;background:#050806;color:#e8efe8;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh"><div style="max-width:460px;padding:28px;text-align:center"><h1 style="font-size:24px;margin:0 0 10px">Checkout hit a problem.</h1><p style="color:#a9b4a9;margin:0 0 18px">Nothing was charged and no card was saved. Please try again in a minute.</p><a href="/pricing/" style="display:inline-block;background:#39ff14;color:#041004;font-weight:700;text-decoration:none;padding:11px 22px;border-radius:999px">Back to Pricing</a><p style="color:#566056;font-size:11.5px;margin:22px 0 0">${why}</p></div></body>`, { status: 502, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
}
async function run(context) {
  const { request, env } = context;
  const q = new URL(request.url).searchParams;
  const tier = q.get('tier') === '1' ? 1 : 2;
  // Member code from a share link (/pricing/?code=MIKE20), kept in a cookie by the pricing page.
  const rawCode = String(q.get('code') || getCookie(request, 'oneind_ref') || '').toUpperCase();
  const refCode = CODE_RE.test(rawCode) ? rawCode : null;
  const user = await currentUser(context);
  const review = '/checkout/?tier=' + tier + (refCode ? '&code=' + refCode : '');
  if (!user) return redirect('/account/?mode=signup&tier=' + tier + '&next=' + encodeURIComponent(review));

  let customer = user.stripe_customer;
  if (customer && (await customerSubs(env, customer)).length) {
    // Already subscribed: send them to manage/upgrade instead of paying twice.
    return redirect('/account/?already=1');
  }
  // No payment page until they have ticked the boxes for the current documents.
  if (!(await hasAgreed(env, user.id))) return redirect(review);
  // Left over from test mode (or deleted in Stripe): forget it and make a fresh customer below.
  if (customer) { try { const c = await stripe(env, 'GET', 'customers/' + customer); if (c.deleted) customer = null; } catch (e) { if (/No such customer/i.test(String(e && e.message))) customer = null; else throw e; } }
  if (!customer) {
    const meta = { user_id: user.id };
    if (user.discord_id) Object.assign(meta, { discord_id: user.discord_id, discord_username: user.discord_username });
    customer = (await stripe(env, 'POST', 'customers', { email: user.email, metadata: meta })).id;
    await updateUser(env, user.id, { stripe_customer: customer });
  }
  // WAITLIST (J 8:41-8:42pm ET 15 Dec): until J accepts them, the website saves their card instead of charging it.
  if (await wlOn(env) && !isAdmin(env, user)) {
    const w = await wlMine(env, user.id);
    if (!w || w.status !== 'ok') {
      if (w && w.status === 'wait' && w.pm) return redirect('/waitlist/');
      const d = await wlTable(env), now = Math.floor(Date.now() / 1000);
      if (!w) await d.prepare("INSERT INTO waitlist (uid, created, tier, status, code) VALUES (?, ?, ?, 'card', ?)").bind(user.id, now, tier, refCode).run();
      else await d.prepare('UPDATE waitlist SET tier = ?, code = COALESCE(?, code) WHERE uid = ?').bind(tier, refCode, user.id).run();
      const price = tier === 2 ? '$89.99' : '$49.99';
      const setup = await stripe(env, 'POST', 'checkout/sessions', {
        mode: 'setup', customer, client_reference_id: user.id, currency: 'usd',
        allowed_payment_method_types: { 0: 'card' },
        metadata: { user_id: user.id, tier: String(tier), waitlist: '1', terms_version: TERMS_VERSION },
        setup_intent_data: { metadata: { user_id: user.id, tier: String(tier), waitlist: '1' } },
        custom_text: { submit: { message: `Waitlist: your card is saved now and NOT charged. You're charged ${price}/month only when we accept you, then monthly until you cancel. You agreed to the [Terms](${env.SITE_URL}/terms/), [Refund policy](${env.SITE_URL}/refund-policy/) and [Risk disclosure](${env.SITE_URL}/disclaimer/).` } },
        success_url: env.SITE_URL + '/waitlist/?sid={CHECKOUT_SESSION_ID}',
        cancel_url: env.SITE_URL + '/pricing/',
      });
      return redirect(setup.url);
    }
  }
  const params = {
    mode: 'subscription',
    customer,
    client_reference_id: user.id,
    line_items: { 0: { price: tier === 2 ? env.STRIPE_PRICE_TIER2 : env.STRIPE_PRICE_TIER1, quantity: 1 } },
    subscription_data: { metadata: { user_id: user.id, tier: String(tier), terms_version: TERMS_VERSION } },
    metadata: { user_id: user.id, tier: String(tier), terms_version: TERMS_VERSION },
    custom_fields: {
      0: { key: 'tradingview', label: { type: 'custom', custom: 'TradingView username' }, type: 'text', optional: 'false' },
    },
    custom_text: { submit: { message: `You agreed to the [Terms](${env.SITE_URL}/terms/), [Refund policy](${env.SITE_URL}/refund-policy/) and [Risk disclosure](${env.SITE_URL}/disclaimer/). Renews monthly until you cancel.` } },
    allow_promotion_codes: 'true',
    success_url: env.SITE_URL + '/account/?welcome=1',
    cancel_url: env.SITE_URL + '/pricing/',
  };
  const ref = refCode && await (await db(env)).prepare('SELECT * FROM ref_codes WHERE code = ? AND active = 1').bind(refCode).first();
  let session;
  if (ref && ref.uid !== user.id) {
    // Code already filled in. Stripe refuses it if they've paid before; then they get the normal promo box.
    const { allow_promotion_codes, ...withCode } = params;
    try { session = await stripe(env, 'POST', 'checkout/sessions', { ...withCode, discounts: { 0: { promotion_code: ref.promo_id } } }); } catch { session = null; }
  }
  if (!session) session = await stripe(env, 'POST', 'checkout/sessions', params);
  return redirect(session.url);
}
