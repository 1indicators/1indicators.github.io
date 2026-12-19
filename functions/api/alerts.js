// GET /api/alerts -> the latest RADAR alerts (any member).
import { currentUser, json } from '../_lib.js';
import { accessFor } from '../_access.js';
import { alerts } from '../_feeds.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  if (!(await accessFor(context.env, user)).tier) return json({ error: 'members' }, 403);
  try { return json({ alerts: await alerts(context.env) }); }
  catch (e) { return json({ error: 'feed', detail: String(e.message || e) }, 502); }
}
