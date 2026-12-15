// POST /api/journal-read {pic: dataURL} -> { trades: [...] } read from a screenshot by Claude (J 8:12pm ET 14 Dec).
// The member checks the filled-in form and saves it themselves; nothing is saved here. Needs env ANTHROPIC_API_KEY (Cloudflare secret).
// Raw fetch (the site has no npm dependencies and no build step). Members only, 40 reads per member per day.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const PER_DAY = 40, MAX_PIC = 400000;
const PROMPT = `You read screenshots that futures traders upload to their trade journal: broker fill lists, order history, position or P&L panels, or a chart with entry and exit marks.
Extract every completed trade you can see. Rules:
- sym: the futures root only, upper case, no month code or exchange (ESH7, ES 03-27, MESZ6, CME_MINI:ES1! all become ES or MES).
- side: "L" for a long (bought first), "S" for a short (sold first).
- entry and exit: prices exactly as shown. If the position was closed in pieces at different prices, list each piece in exits (contracts and price) and set exit to null.
- qty: total contracts.
- date (YYYY-MM-DD) and time (HH:MM, 24 hour) of the entry as shown on the screenshot; null when not shown.
- Never guess a number that is not on the screenshot: use null instead.
- If the picture shows no trade, return an empty trades list and say why in note.`;
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['trades', 'note'],
  properties: {
    note: { type: 'string' },
    trades: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sym', 'side', 'entry', 'exit', 'qty', 'exits', 'date', 'time'],
      properties: {
        sym: { type: ['string', 'null'] }, side: { type: 'string', enum: ['L', 'S', 'unknown'] }, entry: { type: ['number', 'null'] }, exit: { type: ['number', 'null'] }, qty: { type: ['number', 'null'] },
        exits: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['q', 'p'], properties: { q: { type: 'number' }, p: { type: 'number' } } } },
        date: { type: ['string', 'null'] }, time: { type: ['string', 'null'] },
      } } },
  },
};

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const u = await currentUser(context); if (!u) return json({ error: 'signin' }, 401);
  const a = await accessFor(env, u, null); if (!a.tier && !isAdmin(env, u)) return json({ error: 'members' }, 403);
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'off' }, 503);
  let x; try { x = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const m = typeof x.pic === 'string' && x.pic.length <= MAX_PIC && x.pic.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return json({ error: 'pic' }, 400);
  // daily limit per member
  const d = await db(env);
  await d.prepare('CREATE TABLE IF NOT EXISTS ai_reads (uid TEXT NOT NULL, at INTEGER NOT NULL)').run();
  const since = Math.floor(Date.now() / 1000) - 86400;
  const c = await d.prepare('SELECT COUNT(*) AS n FROM ai_reads WHERE uid = ? AND at > ?').bind(u.id, since).first();
  if (c && c.n >= PER_DAY) return json({ error: 'limit' }, 429);
  await d.prepare('INSERT INTO ai_reads (uid, at) VALUES (?, ?)').bind(u.id, Math.floor(Date.now() / 1000)).run();

  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
      body: JSON.stringify({
        model: env.JOURNAL_AI_MODEL || 'claude-opus-5-5', max_tokens: 4000, fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: PROMPT,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }, { type: 'text', text: 'Read the trades on this screenshot.' }] }],
      }),
    });
  } catch { return json({ error: 'ai' }, 502); }
  const out = await r.json().catch(() => null);
  if (!r.ok || !out) { console.log('journal-read', r.status, out && out.error && out.error.type); return json({ error: 'ai' }, 502); }
  if (out.stop_reason === 'refusal') return json({ trades: [], note: 'The picture could not be read.' });
  const txt = (out.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let res; try { res = JSON.parse(txt); } catch { return json({ error: 'ai' }, 502); }
  const n = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const trades = (Array.isArray(res.trades) ? res.trades : []).slice(0, 20).map(t => ({
    sym: typeof t.sym === 'string' ? t.sym.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : null, side: t.side === 'S' ? 'S' : t.side === 'L' ? 'L' : null,
    entry: n(t.entry), exit: n(t.exit), qty: n(t.qty), exits: Array.isArray(t.exits) ? t.exits.map(e => ({ q: n(e.q), p: n(e.p) })).filter(e => e.q && e.p != null).slice(0, 20) : [],
    date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || '') ? t.date : null, time: /^\d{1,2}:\d{2}$/.test(t.time || '') ? t.time : null,
  }));
  return json({ trades, note: typeof res.note === 'string' ? res.note.slice(0, 300) : '' });
}
