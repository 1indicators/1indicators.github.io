// GET /api/whoami -> name for the top menu, and whether they're a paying member (hides Join).
import { currentUser, json } from '../_lib.js';
import { accessFor } from '../_access.js';

export async function onRequestGet(context) {
  const u = await currentUser(context);
  if (!u) return json({ signedIn: false });
  let member = false;
  try { member = (await accessFor(context.env, u)).tier > 0; } catch { /* show Join */ }
  return json({ signedIn: true, firstName: u.first_name || null, member });
}
