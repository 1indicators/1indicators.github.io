// GET /api/leaderboard -> top 5 members by Discord level + the signed-in member's own spot. Members only.
import { accessFor, levelBoard } from '../_access.js';
import { currentUser, json } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const access = await accessFor(context.env, user, null);
  if (!access.tier) return json({ error: 'members' }, 403);
  let board = [];
  try { board = await levelBoard(context.env); } catch { return json({ error: 'discord' }, 502); }
  const pub = x => ({ pos: x.pos, level: x.level, rank: x.rank, name: x.name, avatar: x.avatar ? `https://cdn.discordapp.com/avatars/${x.id}/${x.avatar}.png?size=64` : null, me: x.id === user.discord_id });
  const mine = user.discord_id ? board.find(x => x.id === user.discord_id) : null;
  return json({ top: board.slice(0, 5).map(pub), me: mine ? pub(mine) : null, total: board.length });
}
