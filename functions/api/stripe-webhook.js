// POST /api/stripe-webhook  <- Stripe events. Gives or removes the Discord tier role.
import { verifyStripeSignature, stripe, setTierRole, tierOfPrice, notifyPurchases, getUser, json, firstName, updateUser } from '../_lib.js';

const KEEP = ['active', 'trialing', 'past_due']; // past_due keeps access while Stripe retries the card

export async function onRequestPost(context) {
  try {
    return await handle(context);
  } catch (e) {
    // Show the reason in Stripe's delivery log; Stripe retries on 500.
    return json({ error: String((e && e.message) || e) }, 500);
  }
}

async function handle({ request, env }) {
  const payload = await request.text();
  const ok = await verifyStripeSignature(env.STRIPE_WEBHOOK_SECRET, payload, request.headers.get('Stripe-Signature'));
  if (!ok) return json({ error: 'bad signature' }, 400);
  const event = JSON.parse(payload);
  const obj = event.data.object;

  if (event.type === 'checkout.session.completed' && obj.mode === 'subscription') {
    const userId = obj.client_reference_id || (obj.metadata || {}).user_id;
    const user = userId ? await getUser(env, userId) : null;
    const discordId = user && user.discord_id;
    const tier = Number((obj.metadata || {}).tier) || 2;
    const tv = ((obj.custom_fields || []).find(f => f.key === 'tradingview') || {}).text;
    const fname = firstName((obj.customer_details || {}).name);
    if (user && fname) await updateUser(env, user.id, { first_name: fname });
    if (discordId) await setTierRole(env, discordId, tier);
    await notifyPurchases(env,
      `🛒 **NEW WEBSITE PURCHASE** · ${tier === 2 ? 'Tier 2 ALL-ACCESS' : 'Tier 1 INDICATORS'}\n` +
      `Name: ${(obj.customer_details || {}).name || '?'}\nDiscord: ${discordId ? `<@${discordId}>` : '(not linked yet)'}\nEmail: ${(user && user.email) || (obj.customer_details || {}).email || '?'}\n` +
      `TradingView: **${(tv && tv.value) || '(not given)'}**\nPaid on 1indicators.com (Stripe)`);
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
      await setTierRole(env, discordId, tier);
    }
  }
  return json({ received: true });
}
