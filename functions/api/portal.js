// GET /api/portal -> Stripe customer portal (change plan, update card, cancel)
// Downgrades wait for the end of the paid period (J 2:46am ET 15 Dec): Tier 2 -> Tier 1 keeps Tier 2 until then.
// Upgrades happen right away. Our own portal configuration is made once and its id kept in D1 settings.
import { currentUser, stripe, redirect, db } from '../_lib.js';

async function portalConfig(env) {
  if (!env.STRIPE_PRICE_TIER1 || !env.STRIPE_PRICE_TIER2) return null;
  const key = 'portal_cfg_v1:' + env.STRIPE_PRICE_TIER1 + ':' + env.STRIPE_PRICE_TIER2;
  const d = await db(env);
  const hit = (await d.prepare('SELECT v FROM settings WHERE k = ?').bind(key).first())?.v;
  if (hit) return hit;
  const [p1, p2] = await Promise.all([stripe(env, 'GET', 'prices/' + env.STRIPE_PRICE_TIER1), stripe(env, 'GET', 'prices/' + env.STRIPE_PRICE_TIER2)]);
  const prods = {};
  for (const p of [p1, p2]) (prods[p.product] = prods[p.product] || []).push(p.id);
  const cfg = await stripe(env, 'POST', 'billing_portal/configurations', {
    business_profile: { headline: '#1 Indicators membership' },
    features: {
      customer_update: { enabled: true, allowed_updates: ['email', 'name'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: {
        enabled: true, default_allowed_updates: ['price'], proration_behavior: 'create_prorations',
        products: Object.entries(prods).map(([product, prices]) => ({ product, prices })),
        schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }] },
      },
    },
  });
  await d.prepare('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)').bind(key, cfg.id).run();
  return cfg.id;
}

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return redirect('/account/?mode=signin');
  if (!user.stripe_customer) return redirect('/pricing/');
  let configuration = null;
  try { configuration = await portalConfig(context.env); } catch (e) { console.error('portal config', e.message); } // falls back to the dashboard's default portal
  let p;
  try { p = await stripe(context.env, 'POST', 'billing_portal/sessions', { customer: user.stripe_customer, return_url: context.env.SITE_URL + '/members/account/', configuration }); }
  catch (e) { if (/No such customer/i.test(String(e && e.message))) return redirect('/pricing/'); throw e; } // id left over from test mode
  return redirect(p.url);
}
