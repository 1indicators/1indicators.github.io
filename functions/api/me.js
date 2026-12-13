// GET /api/me -> the signed-in account, its linked Discord and its website plan
import { currentUser, customerSubs, tierOfPrice, json } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ signedIn: false });
  const pub = {
    email: user.email,
    discord: user.discord_id ? { id: user.discord_id, name: user.discord_name, username: user.discord_username, avatar: user.discord_avatar } : null,
  };
  let plan = null;
  try {
    const sub = user.stripe_customer && (await customerSubs(context.env, user.stripe_customer))[0];
    if (sub) {
      const item = sub.items.data[0];
      plan = {
        tier: tierOfPrice(context.env, item.price.id),
        status: sub.status,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        renews: item.current_period_end || sub.current_period_end,
      };
    }
  } catch (e) {
    return json({ signedIn: true, user: pub, plan: null, error: 'billing' });
  }
  return json({ signedIn: true, user: pub, plan });
}
