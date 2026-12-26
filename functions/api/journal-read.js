// POST /api/journal-read {pic: dataURL} -> { trades: [...] } read from a screenshot by Claude (J 8:12pm ET 14 Dec).
// The member checks the filled-in form and saves it themselves; nothing is saved here. Needs env ANTHROPIC_API_KEY (Cloudflare secret).
// Raw fetch (the site has no npm dependencies and no build step). Members only, 40 reads per member per day.
import { accessFor } from '../_access.js';
import { isAdmin } from './admin.js';
import { currentUser, json, db, sameOrigin } from '../_lib.js';

const PER_DAY = 40, MAX_PIC = 4000000; // the page sends a sharp copy (up to 2400px) for reading
export const PROMPT = `You read screenshots that futures traders upload to their trade journal: broker fill lists, order history, position or P&L panels, a chart with entry and exit marks, or a chart with a long/short position box drawn on it.
Extract every completed trade you can see. Exact prices matter more than anything else: the trader's P&L is worked out from them.
PRECISION (do this before you answer):
- First find every price that is PRINTED on the picture: fill prices, axis tags (the coloured boxes on the price axis), labels on lines, arrows or boxes, the position box's own text. A printed price always beats a reading off the axis.
- A TradingView position box prints its distances when selected or hovered, for example "Target: 24.00 (0.34%) 96, Amount: 1,200" and "Stop: 17.00 (0.24%) 68". Use them: exit = entry + target distance for a long (entry - distance for a short), stop = entry - stop distance for a long (entry + distance for a short). "Open P&L", "Closed P&L" and "Risk/Reward Ratio" lines are checks: make your numbers agree with them.
- Only when nothing is printed, measure: take the two axis labels nearest the line or edge, measure how far it sits between them in pixels, and interpolate in a straight line (the price axis is linear unless it is marked log). Use the pixel row of the line itself (the boundary between the coloured zones), not the candle bodies around it. Double-check by measuring against a second pair of labels.
- Round every price to the instrument's tick.
- List in est the fields (entry, exit, stop) that you measured off the axis rather than read as printed text, so the trader knows to check them.
Rules:
- sym: the futures root only, upper case, no month code or exchange (ESH7, ES 03-27, MESZ6, CME_MINI:ES1! all become ES or MES).
- side: "L" for a long (bought first), "S" for a short (sold first).
- entry and exit: prices exactly as shown. If the position was closed in pieces at different prices, list each piece in exits (contracts and price) and set exit to null.
- hit: only for a position box (see below); "none" for every other kind of picture.
- qty: total contracts.
- date (YYYY-MM-DD) and time (HH:MM, 24 hour) of the entry as shown on the screenshot; null when not shown.
- stop: the stop price when it is shown (a stop order, or the stop edge of a position box); null otherwise.
- POSITION BOXES (the TradingView "Long Position" / "Short Position" drawing, also called a P&L or risk/reward box): a green zone and a red zone that share one edge. Treat one box as ONE trade, even with no fill list:
  - Long when the green (profit) zone is above the red zone, short when green is below red.
  - entry = the price where the two zones meet. stop = the outer edge of the red zone. exit = the outer edge of the green zone (the target), unless the picture clearly marks a different exit price.
  - Read those three prices off the price axis on the right as closely as you can (estimate between the axis labels; round to the instrument's tick). This estimate is allowed for position boxes.
  - qty: use the number on the box or its label when shown, otherwise null.
  - sym: use the symbol when shown. When it is not shown, give your best guess from the price scale (for example prices near 49,000 suggest YM, near 7,000 ES, near 25,000 NQ) and say in note that the ticker is a guess.
  - WIN OR LOSS (J's rule): look at the candles AFTER the entry, inside the box's time span. If price reached the outer edge of the RED zone (the stop) and never reached the outer edge of the GREEN zone (the target), it is a LOSS: exit = the stop price. If it reached the green edge and never the red edge, it is a WIN: exit = the target price. Set hit to "stop" or "target" to match.
  - If price touched BOTH edges and you cannot tell for sure which came first (same candle, candles too small to see, or the box is cut off), set hit to "unclear" and still put the TARGET price in exit: the trader will be asked which one happened. If price reached neither edge, set hit to "neither", also with the target in exit. Never guess the order.
  - In note, say in one short sentence that the numbers were read off a position box and which edge price hit first (or that it couldn't be told).
- READING A CHART (TradingView, NinjaTrader, Tradovate, Sierra, thinkorswim and similar), when there is no fill list:
  - Price axis: prices are on the right edge. To price a mark, line or box edge, find the two axis labels around it and work out where it sits between them. Use every printed price you can see first: a price label on a line, a tag on the axis, the text beside an arrow, an order or position label. Round to the instrument's tick (ES/MES 0.25, NQ/MNQ 0.25, YM/MYM 1, RTY/M2K 0.1, GC 0.1, MGC 0.1, CL/MCL 0.01).
  - Ticker: read it from the chart header, the tab, the watermark or the order panel (ESH7, MNQ 03-27, CME_MINI:NQ1! and so on); drop the month code. Use the price-scale guess only when nothing names it.
  - Ticker from the price axis: when nothing names the instrument, ALWAYS work it out from the axis and return it in sym (do not leave sym null on a chart). Use the size of the prices and the spacing of the axis labels and of price moves: around 5,000 to 9,000 with 0.25 steps = ES; around 18,000 to 32,000 with 0.25 steps = NQ; around 35,000 to 60,000 in whole points = YM; around 1,800 to 3,500 with 0.1 steps = RTY; around 2,000 to 6,000 with 0.1 steps and gold-like moves = GC; around 30 to 150 with 0.01 steps = CL; around 50,000 to 200,000 in steps of 5 = BTC. The axis cannot tell a mini from its micro (ES/MES, NQ/MNQ, YM/MYM, RTY/M2K, GC/MGC, CL/MCL): when the member's usual ticker (given in the request) is in the same family, return that one, otherwise return the mini. Say in note that the ticker came from the price axis. Whenever the picture does not itself show which contract size it is (no symbol naming the mini or the micro, for example no "MNQ" or "NQ" text), put "sym" in est so the member is asked to choose the size; leave "sym" out of est only when the exact symbol is printed on the picture.
  - Executions drawn on the chart: buy marks (up arrows or triangles, usually green or blue, under the bar, often with "Buy" or +qty) and sell marks (down arrows, usually red or magenta, above the bar, with "Sell" or -qty). The first mark in time is the entry: buy first = long, sell first = short. Later opposite marks are the exits; several exits at different prices go in exits. A line joining two marks is one trade (green or blue line = winner, red = loser on most platforms).
  - Open-position and order lines: a position line with a quantity and running P&L gives side, qty and entry (average price). A line tagged Stop, SL or a red order line on the losing side gives stop. A line tagged Target, TP, Limit or a green order line on the winning side is the target; use it as exit only when the trade is shown as closed there or nothing else marks the exit, and say so in note.
  - Hand-drawn marks: horizontal lines, arrows or text such as "entry", "in", "out", "TP", "SL", "stop" count the same way as the platform's own marks.
  - P&L text: when the picture prints points, ticks or dollars for the trade, check your entry and exit against it (dollars = points x contracts x $ per point: ES 50, MES 5, NQ 20, MNQ 2, YM 5, MYM 0.5, RTY 50, M2K 5, GC 100, MGC 10, CL 1000, MCL 100) and fix the reading if they disagree.
  - Date and time: read them from the time axis under the entry bar or from the label on the mark. Give them only when the day is actually printed; a time with no date gives time only.
  - A chart with only candles and indicator levels, and nothing marking an entry, is not a trade.
- setup: the kind of trade, one of "FBD", "FBO", "Reclaim", "A+", "Long", "Short", or "none".
  - First look for a label printed on the chart (an indicator tag or the trader's own text): "FBD", "FBO", "Reclaim", "A+" or similar. Look everywhere, not only at the entry: the indicator often prints it small in a corner of a shaded zone or box (for example "FBD" at the bottom right of a green zone under price, on the right side of the chart). A printed label wins.
  - No label: judge the candles just before the entry. FBD (failed breakdown, a long): price dropped under a marked level or a prior low, failed to keep going and came back above it, and the long was taken on that recovery. FBO (failed breakout, a short): price pushed over a marked level or a prior high, failed and fell back under it, and the short was taken there. Reclaim (a long): price had been trading under a marked level for a while, then closed back over it and held it, and the long was taken on the hold.
  - "A+" only when the chart labels it A+ (a level or tag marked A+ at the entry); never infer A+ from candles alone.
  - "Long" and "Short" are setups of their own, NOT the trade direction: use them when the chart prints a "Long" or "Short" label at the entry: a blue Long tag, a red Short tag, or a position tag on the price line such as "SHORT 7197" (that also gives side and entry). A FBD, FBO, Reclaim or A+ label wins when both show. Never pick them just because the trade went long or short.
  - When none of those is clear, use "none" so the trader picks it. Also "none" when there is no chart to judge (a plain fill list).
  - Say in note, in a few words, why you picked the setup, and that it is a best read.
- Apart from the chart reading, position boxes and the ticker guess above, never invent a number: use null for anything the picture does not show. When a price was estimated from the axis and not printed, say so in note.
- If the picture shows no trade and no position box, return an empty trades list and say why in note.`;
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['trades', 'note'],
  properties: {
    note: { type: 'string' },
    trades: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sym', 'side', 'setup', 'entry', 'exit', 'stop', 'qty', 'exits', 'date', 'time', 'est', 'hit'],
      properties: {
        sym: { type: ['string', 'null'] }, side: { type: 'string', enum: ['L', 'S', 'unknown'] }, setup: { type: 'string', enum: ['FBD', 'FBO', 'Reclaim', 'A+', 'Long', 'Short', 'none'] }, entry: { type: ['number', 'null'] }, exit: { type: ['number', 'null'] }, stop: { type: ['number', 'null'] }, qty: { type: ['number', 'null'] },
        exits: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['q', 'p'], properties: { q: { type: 'number' }, p: { type: 'number' } } } },
        date: { type: ['string', 'null'] }, time: { type: ['string', 'null'] },
        est: { type: 'array', items: { type: 'string', enum: ['entry', 'exit', 'stop', 'sym'] } },
        hit: { type: 'string', enum: ['target', 'stop', 'unclear', 'neither', 'none'] },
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
  const csv = typeof x.csv === 'string' && x.csv.trim() ? x.csv.slice(0, 150000) : ''; // a pasted or uploaded trade log (Import trades)
  const m = !csv && typeof x.pic === 'string' && x.pic.length <= MAX_PIC && x.pic.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m && !csv) return json({ error: 'pic' }, 400);
  const last = typeof x.last === 'string' && /^[A-Z0-9]{1,6}$/.test(x.last) ? x.last : '';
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
        model: env.JOURNAL_AI_MODEL || 'claude-opus-5-5', max_tokens: csv ? 16000 : 8000, fallbacks: 'default',
        output_config: { effort: csv ? 'medium' : 'high', format: { type: 'json_schema', schema: SCHEMA } },
        system: PROMPT + (env.JOURNAL_AI_NOTES ? '\nThe site owner\'s own setup notes (private, follow them):\n' + String(env.JOURNAL_AI_NOTES).slice(0, 4000) : ''),
        messages: [{ role: 'user', content: csv ? [{ type: 'text', text: 'This is a trade log a member exported from their broker or platform (CSV or text), not a picture. Read every finished trade in it. When it lists single fills (buys and sells), pair them into round trips in time order per symbol. setup is "none" and est is empty for every trade. Give date and time of each entry.' + (last ? ` The member\'s usual ticker is ${last}.` : '') + '\n\n<log>\n' + csv + '\n</log>' }]
          : [{ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }, { type: 'text', text: 'Read the trades on this screenshot.' + (last ? ` The member\'s usual ticker is ${last}.` : '') }] }],
      }),
    });
  } catch { return json({ error: 'ai' }, 502); }
  const out = await r.json().catch(() => null);
  if (!r.ok || !out) { console.log('journal-read', r.status, out && out.error && out.error.type); return json({ error: 'ai', why: `${r.status} ${String((out && out.error && out.error.type) || '').slice(0, 40)} ${String((out && out.error && out.error.message) || '').slice(0, 160)}`.trim() }, 502); }
  if (out.stop_reason === 'refusal') return json({ trades: [], note: 'The picture could not be read.' });
  const txt = (out.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let res; try { res = JSON.parse(txt); } catch { return json({ error: 'ai', why: 'answer cut off (' + String(out.stop_reason || '').slice(0, 30) + ')' }, 502); }
  const n = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const trades = (Array.isArray(res.trades) ? res.trades : []).slice(0, csv ? 400 : 20).map(t => ({
    sym: typeof t.sym === 'string' ? t.sym.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : null, side: t.side === 'S' ? 'S' : t.side === 'L' ? 'L' : null, setup: ['FBD', 'FBO', 'Reclaim', 'A+', 'Long', 'Short'].includes(t.setup) ? t.setup : null,
    entry: n(t.entry), exit: n(t.exit), stop: n(t.stop), qty: n(t.qty), exits: Array.isArray(t.exits) ? t.exits.map(e => ({ q: n(e.q), p: n(e.p) })).filter(e => e.q && e.p != null).slice(0, 20) : [],
    hit: ['target', 'stop', 'unclear', 'neither'].includes(t.hit) ? t.hit : null, // position box: which edge price reached first
    est: Array.isArray(t.est) ? t.est.filter(k => ['entry', 'exit', 'stop', 'sym'].includes(k)) : [],
    date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || '') ? t.date : null, time: /^\d{1,2}:\d{2}$/.test(t.time || '') ? t.time : null,
  }));
  return json({ trades, note: typeof res.note === 'string' ? res.note.slice(0, 500) : '' });
}
