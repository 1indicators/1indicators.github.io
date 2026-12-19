// GET /api/ratings?iv=1m|5m|15m|1H|1D -> TradingView technical rating for the dashboard Momentum gauges (J 6:03pm ET 14 Dec).
// Read server-side from TradingView's public scanner (unofficial; it may change or stop). The gauge picture is still TradingView's
// embed; we only colour the word under it. Cached 30s at the edge. If the scanner fails, the page keeps TradingView's own word.
import { json } from '../_lib.js';

const SYMS = ['AMEX:SPY', 'NASDAQ:QQQ', 'AMEX:DIA', 'AMEX:GLD', 'AMEX:USO', 'AMEX:UUP'];
const SUF = { '1m': '|1', '5m': '|5', '15m': '|15', '1h': '|60', '1H': '|60', '1D': '' }; // the page sends 1h
export const ratingWord = v => v == null || isNaN(v) ? null : v > 0.5 ? 'Strong buy' : v > 0.1 ? 'Buy' : v >= -0.1 ? 'Neutral' : v >= -0.5 ? 'Sell' : 'Strong sell';

export async function onRequestGet(context) {
  const iv = new URL(context.request.url).searchParams.get('iv');
  const suf = SUF[iv] ?? '';
  const key = new Request('https://cache.local/ratings/' + (iv in SUF ? iv : '1D'));
  const cache = caches.default;
  const hit = await cache.match(key); if (hit) return hit;
  try {
    const r = await fetch('https://scanner.tradingview.com/america/scan', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ symbols: { tickers: SYMS, query: { types: [] } }, columns: ['Recommend.All' + suf, 'close', 'change'] }) });
    if (!r.ok) throw new Error('scanner ' + r.status);
    const d = await r.json(), out = {};
    for (const row of d.data || []) { const v = row.d && row.d[0]; const px = row.d && row.d[1], ch = row.d && row.d[2]; // last price + today's % change, for the line under each gauge (J 11:54am ET 15 Dec)
      out[row.s] = { v: typeof v === 'number' ? Math.round(v * 1000) / 1000 : null, word: ratingWord(v), px: typeof px === 'number' ? Math.round(px * 100) / 100 : null, ch: typeof ch === 'number' ? Math.round(ch * 100) / 100 : null }; }
    const res = json({ iv: iv in SUF ? iv : '1D', ratings: out, at: Date.now() });
    res.headers.set('cache-control', 'public, max-age=' + (suf === '|1' || suf === '|5' ? 8 : suf === '' ? 30 : 15)); // short timeframes stay fresh for the 10s poll
    context.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) { return json({ ratings: {}, error: 'unavailable' }); }
}
