// GET /api/whoami -> name for the top menu, and whether they're a paying member (hides Join).
import { currentUser, json, db } from '../_lib.js';
import { accessFor, discordLevel, webLevel } from '../_access.js';

export async function onRequestGet(context) {
  const u = await currentUser(context);
  if (!u) return json({ signedIn: false });
  let member = false, tier = 0;
  try { tier = (await accessFor(context.env, u)).tier || 0; member = tier > 0; } catch { /* show Join */ }
  let level = null;
  try { const l = u.discord_id ? await discordLevel(context.env, u.discord_id) : await webLevel(await db(context.env), u.id); if (l) level = { n: l.exact || l.level, name: l.name, color: l.color, ...(l.site ? { into: l.into, need: l.need } : {}) }; } catch { /* no badge */ }
  return json({ signedIn: true, id: u.id, firstName: u.first_name || null, username: u.web_name || null, discordName: u.discord_id ? (u.discord_name || u.discord_username || null) : null, member, tier, level });
}
