// GET /api/whoami -> quick check for the top menu (no Stripe or Discord calls).
import { currentUser, json } from '../_lib.js';

export async function onRequestGet(context) {
  const u = await currentUser(context);
  if (!u) return json({ signedIn: false });
  return json({ signedIn: true, firstName: u.first_name || null, member: !!(u.stripe_customer || u.comp_tier || u.discord_id) });
}
