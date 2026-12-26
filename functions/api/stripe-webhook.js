import {billingAlert, postOnce, money} from '../_purchaseAlerts.js';
// POST /api/stripe-webhook  <- Stripe events. Gives or removes the Discord tier role.
import { verifyStripeSignature, stripe, setTierRole, tierOfPrice, getUser, json, firstName, updateUser, db, customerSubs } from '../_lib.js';
import { tvQueue } from '../_tv.js';
import { mailPurchase } from '../_mail.js';
import { onInvoicePaid, reverseForInvoice, setCodeActive } from '../_referrals.js';

const KEEP = ['active', 'trialing', 'past_due']; // past_due keeps access while Stripe retries the card

export async function onRequestPost(context) {
  try {
    return await handle(context);
  } catch (e) {
    // Show the reason in Stripe's delivery log; Stripe retries on 500.
    return json({ error: String((e && e.message) || e) }, 500);
  }
}

async function handle(context) {
  const {request,env}=context;
  const payload = await request.text();
  const ok = await verifyStripeSignature(env.STRIPE_WEBHOOK_SECRET, payload, request.headers.get('Stripe-Signature'));
  if (!ok) return json({ error: 'bad signature' }, 400);
  const event = JSON.parse(payload);
  context.waitUntil(billingAlert(env,event).catch(()=>console.error("Billing alert unavailable")));
  const obj = event.data.object;

  if (event.type === 'checkout.session.completed' && obj.mode === 'subscription') {
    const userId = obj.client_reference_id || (obj.metadata || {}).user_id;
    const user = userId ? await getUser(env, userId) : null;
    const discordId = user && user.discord_id;
    const tier = Number((obj.metadata || {}).tier) || 2;
    const tv = ((obj.custom_fields || []).find(f => f.key === 'tradingview') || {}).text;
    const fname = firstName((obj.customer_details || {}).name);
    if (user && fname && !user.first_name) await updateUser(env, user.id, { first_name: fname }); // the name they typed at sign-up wins
    if (discordId) await setTierRole(env, discordId, tier);
    if (user) await setCodeActive(env, user.id, true); // a returning member's code works again
    // TradingView username -> the admin's access queue (J 2:55am ET 15 Dec)
    try { await tvQueue(env, { uid: user && user.id, email: (user && user.email) || (obj.customer_details || {}).email, name: (obj.customer_details || {}).name || (user && user.first_name), discord: user && user.discord_username, tv: tv && tv.value, tier, source: 'website' }); } catch (e) { console.error('tv queue', e.message); }
    const promo = ((obj.discounts || [])[0] || {}).promotion_code;
    const promoCode = promo && (await (await db(env)).prepare('SELECT code FROM ref_codes WHERE promo_id = ?').bind(typeof promo === 'string' ? promo : promo.id).first());
    context.waitUntil(postOnce(env,'checkout:'+obj.id,
      `🛒 **${obj.payment_status==='paid'?'NEW WEBSITE PURCHASE':'WEBSITE CHECKOUT'}** · ${tier === 2 ? 'Tier 2 ALL-ACCESS' : 'Tier 1 INDICATORS'}\n` +
      `Name: ${(obj.customer_details || {}).name || '?'}\nDiscord: ${discordId ? `<@${discordId}>` : '(not linked yet)'}\nEmail: ${(user && user.email) || (obj.customer_details || {}).email || '?'}\n` +
      `TradingView: **${(tv && tv.value) || '(not given)'}**\n` +
      (promoCode ? `Member code: **${promoCode.code}**\n` : '') + (obj.payment_status==='paid'?'Paid '+money(obj.amount_total,obj.currency):'Checkout status: '+obj.payment_status),event.created));
    await mailPurchase(env, user, (obj.customer_details || {}).email, tier); // welcome email (does nothing until email is set up)
  }

  if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'].includes(event.type)) {
    // Discord id lives on the Stripe customer once they link it; fall back to the account.
    const cust = await stripe(env, 'GET', 'customers/' + obj.customer);
    let discordId = (cust.metadata || {}).discord_id;
    if (!discordId && (obj.metadata || {}).user_id) {
      const user = await getUser(env, obj.metadata.user_id);
      discordId = user && user.discord_id;
    }
    if (discordId) {
      const tier = KEEP.includes(obj.status) && event.type !== 'customer.subscription.deleted'
        ? tierOfPrice(env, obj.items.data[0].price.id) : 0;
      // A tier the admin set by hand wins over the plan, up or down.
      const owner = await (await db(env)).prepare('SELECT comp_tier FROM users WHERE discord_id = ?').bind(discordId).first();
      await setTierRole(env, discordId, Number(owner && owner.comp_tier) || tier);
    }
    // A member who stops paying can't hand out their code; it turns back on when they rejoin.
    if (event.type === 'customer.subscription.deleted') {
      const owner = await (await db(env)).prepare('SELECT * FROM users WHERE stripe_customer = ?').bind(obj.customer).first();
      if (owner && !(await customerSubs(env, obj.customer)).length) {
        await setCodeActive(env, owner.id, false);
        // plan over and no hand-set tier: take them off the TradingView scripts (J ticks it off on /admin/)
        if (!Number(owner.comp_tier) && owner.tv_name) try { await tvQueue(env, { uid: owner.id, email: owner.email, name: [owner.first_name, owner.last_name].filter(Boolean).join(' '), discord: owner.discord_username, tv: owner.tv_name, kind: 'remove', source: 'plan ended' }); } catch (e) { console.error('tv remove', e.message); }
      }
    }
  }

  // Member referral codes: earnings on each payment, taken back on refunds.
  if (event.type === 'invoice.paid') await onInvoicePaid(env, obj);
  if (event.type === 'charge.refunded' && obj.amount > 0) {
    const pi = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;
    let invoiceId = typeof obj.invoice === 'string' ? obj.invoice : obj.invoice?.id;
    if (!invoiceId && pi) {
      const p = ((await stripe(env, 'GET', 'invoice_payments', { payment: { type: 'payment_intent', payment_intent: pi }, limit: 1 })).data || [])[0];
      invoiceId = p && (typeof p.invoice === 'string' ? p.invoice : p.invoice?.id);
    }
    if (invoiceId) await reverseForInvoice(env, invoiceId, obj.amount_refunded / obj.amount);
    // J 5:20pm ET 17 Dec (refunded test account still had access): a FULL refund ends that membership right away.
    // Cancelling the subscription fires customer.subscription.deleted, which takes the tier, the Discord role and TradingView access away as usual.
    if (invoiceId && obj.amount_refunded >= obj.amount) try {
      const inv = await stripe(env, 'GET', 'invoices/' + invoiceId);
      const sub = typeof inv.subscription === 'string' ? inv.subscription : inv.subscription?.id || inv.parent?.subscription_details?.subscription;
      if (sub) { const s = await stripe(env, 'GET', 'subscriptions/' + sub); if (['active', 'trialing', 'past_due', 'unpaid'].includes(s.status)) await stripe(env, 'DELETE', 'subscriptions/' + sub); }
    } catch (e) { console.error('refund cancel', e.message); }
  }

  return json({ received: true });
}
