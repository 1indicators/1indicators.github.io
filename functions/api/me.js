// GET /api/me -> who is signed in and their website plan
import { currentUser, findCustomer, customerSubs, tierOfPrice, json } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ signedIn: false });
  let plan = null;
  try {
    const cust = await findCustomer(context.env, user.id);
    const sub = cust && (await customerSubs(context.env, cust.id))[0];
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
    return json({ signedIn: true, user: pub(user), plan: null, error: 'billing' });
  }
  return json({ signedIn: true, user: pub(user), plan });
}
const pub = u => ({ id: u.id, name: u.name, username: u.username, avatar: u.avatar });
