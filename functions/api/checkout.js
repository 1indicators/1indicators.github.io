// GET /api/checkout?tier=1|2 -> Stripe Checkout (asks for Discord sign-in first)
import { currentUser, findCustomer, customerSubs, stripe, redirect } from '../_lib.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const tier = new URL(request.url).searchParams.get('tier') === '1' ? 1 : 2;
  const user = await currentUser(context);
  if (!user) return redirect('/auth/login?next=' + encodeURIComponent('/api/checkout?tier=' + tier));

  let cust = await findCustomer(env, user.id);
  if (cust && (await customerSubs(env, cust.id)).length) {
    // Already subscribed: send them to manage/upgrade instead of paying twice.
    return redirect('/account/?already=1');
  }
  if (!cust) {
    cust = await stripe(env, 'POST', 'customers', {
      name: user.name,
      metadata: { discord_id: user.id, discord_username: user.username },
    });
  }
  const session = await stripe(env, 'POST', 'checkout/sessions', {
    mode: 'subscription',
    customer: cust.id,
    client_reference_id: user.id,
    line_items: { 0: { price: tier === 2 ? env.STRIPE_PRICE_TIER2 : env.STRIPE_PRICE_TIER1, quantity: 1 } },
    subscription_data: { metadata: { discord_id: user.id, tier: String(tier) } },
    metadata: { discord_id: user.id, tier: String(tier) },
    custom_fields: {
      0: { key: 'tradingview', label: { type: 'custom', custom: 'TradingView username' }, type: 'text', optional: 'false' },
    },
    customer_update: { name: 'auto' },
    allow_promotion_codes: 'true',
    success_url: env.SITE_URL + '/account/?welcome=1',
    cancel_url: env.SITE_URL + '/pricing/',
  });
  return redirect(session.url);
}
