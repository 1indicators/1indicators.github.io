// GET/POST /api/tv -> the signed-in member's TradingView username and indicator access (J 2:55am ET 15 Dec).
// GET {tv, state: 'none' | 'pending' | 'active' | 'removing' | 'removed'}. POST {tv} saves it and puts them on the admin's to-add list.
import { currentUser, json, sameOrigin } from '../_lib.js';
import { accessFor } from '../_access.js';
import { tvMine, tvQueue, cleanTv, tvTable } from '../_tv.js';

const stateOf = m => !m.job ? (m.tv ? 'pending' : 'none') : m.job.kind === 'add' ? (m.job.status === 'done' ? 'active' : 'pending') : (m.job.status === 'done' ? 'removed' : 'removing');

export async function onRequestGet(context) {
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const m = await tvMine(context.env, user.id);
  return json({ tv: m.tv, state: stateOf(m) });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  let b; try { b = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  const tv = cleanTv(b.tv);
  if (!/^[A-Za-z0-9_.-]{2,40}$/.test(tv)) return json({ error: 'That doesn\'t look like a TradingView username.' }, 400);
  const a = await accessFor(env, user);
  if (!a || !a.tier) return json({ error: 'tier' }, 403);
  const before = await tvMine(env, user.id);
  if (before.tv && before.tv.toLowerCase() === tv.toLowerCase() && stateOf(before) !== 'removed') return json({ ok: true, tv, state: stateOf(before) });
  // a waiting add for the old name is dropped; an old name already added comes off
  await (await tvTable(env)).prepare("DELETE FROM tv_access WHERE uid = ? AND kind = 'add' AND status = 'pending'").bind(user.id).run();
, the new one goes on
  if (before.tv && stateOf(before) === 'active') await tvQueue(env, { uid: user.id, email: user.email, name: [user.first_name, user.last_name].filter(Boolean).join(' '), discord: user.discord_username, tv: before.tv, tier: a.tier, kind: 'remove', source: 'name changed' });
  await tvQueue(env, { uid: user.id, email: user.email, name: [user.first_name, user.last_name].filter(Boolean).join(' '), discord: user.discord_username, tv, tier: a.tier, source: a.source === 'stripe' ? 'website' : 'member (' + (a.source || 'other') + ')' });
  return json({ ok: true, tv, state: 'pending' });
}
