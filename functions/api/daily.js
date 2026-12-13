// GET /api/daily            -> what's new on the dashboard (members; digest, audio and inputs are Tier 2)
// GET /api/daily?file=pdf   -> today's digest PDF (streamed, Tier 2)
// GET /api/daily?file=audio -> today's Market Maker audio (streamed, Tier 2)
import { currentUser, json } from '../_lib.js';
import { accessFor } from '../_access.js';
import { daily } from '../_feeds.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  const { tier } = await accessFor(env, user);
  if (!tier) return json({ error: 'members' }, 403);
  const file = new URL(request.url).searchParams.get('file');
  if (tier < 2) return file ? json({ error: 'tier2' }, 403) : json({ tier, locked: true });
  let d;
  try { d = await daily(env, !file); } catch (e) { return json({ tier, error: 'feed', detail: String(e.message || e) }, 502); }
  if (file === 'pdf' || file === 'audio') {
    const it = file === 'pdf' ? d.digest : d.audio;
    if (!it) return json({ error: 'none' }, 404);
    const up = await fetch(it.url, { headers: request.headers.get('Range') ? { Range: request.headers.get('Range') } : {} });
    const h = new Headers({ 'Content-Type': file === 'pdf' ? 'application/pdf' : 'audio/mpeg', 'Cache-Control': 'private, max-age=300',
      'Content-Disposition': `inline; filename="${it.name.replace(/[^\w.\-#]/g, '')}"` });
    for (const k of ['Content-Length', 'Content-Range', 'Accept-Ranges']) if (up.headers.get(k)) h.set(k, up.headers.get(k));
    return new Response(up.body, { status: up.status, headers: h });
  }
  const strip = x => x && { name: x.name, date: x.date, posted: x.posted };
  return json({ tier, digest: strip(d.digest), audio: strip(d.audio), inputs: d.inputs, web: d.web || null });
}
