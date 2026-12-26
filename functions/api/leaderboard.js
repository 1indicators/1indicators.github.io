// GET /api/leaderboard -> top 5 members by XP gained this week (since Monday 00:00 New York) + the signed-in member's own spot. Members only.
// XP is counted from the Arcane level-ups posted this week, so chat that hasn't produced a level-up yet doesn't show.
import { accessFor, levelBoard, weekBoard, weekStartNY, webBoard, rankFor } from '../_access.js';
import { currentUser, json, db } from '../_lib.js';

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const access = await accessFor(context.env, user, null);
  if (!access.tier) return json({ error: 'members' }, 403);
  let board = [], week = [];
  try { [board, week] = await Promise.all([levelBoard(context.env), weekBoard(context.env)]); } catch { return json({ error: 'discord' }, 502); }
  // site-only members join both boards (J 1:36pm ET 14 Dec): all time by level, this week by XP they earned since Monday
  let web = []; try { web = await webBoard(await db(context.env), weekStartNY()); } catch { web = []; }
  const rk = n => { const r = rankFor(n); return r ? r.index : -1; }, re = a => a.map((x, i) => ({ ...x, pos: i + 1 }));
  board = re([...board, ...web.filter(x => x.level >= 1).map(x => ({ ...x, rank: rk(x.level) }))].sort((a, b) => b.level - a.level));
  week = re([...week, ...web.filter(x => x.week > 0).map(x => ({ ...x, xp: x.week, rank: rk(x.level) }))].sort((a, b) => b.xp - a.xp || b.level - a.level));
  const pub = x => ({ pos: x.pos, level: x.level, rank: x.rank, xp: x.xp || 0, name: x.name, avatar: x.avatar ? `https://cdn.discordapp.com/avatars/${x.id}/${x.avatar}.png?size=64` : null, me: x.id === user.discord_id || x.id === 'w' + user.id });
  const id = user.discord_id || 'w' + user.id, all = id ? board.find(x => x.id === id) : null, wk = id ? week.find(x => x.id === id) : null;
  // me: this week's spot; a member with no level-up this week gets xp 0 and no position
  const me = wk ? pub(wk) : all ? { ...pub(all), pos: null, xp: 0 } : null;
  return json({ top: week.slice(0, 5).map(pub), me, total: week.length, since: weekStartNY(), server: all ? { pos: all.pos, total: board.length } : null });
}
