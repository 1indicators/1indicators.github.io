// IMPORT TRADES from a broker trade log (J 1:52am ET 15 Dec: "import a trading log and then add the trades, you'd just go back and edit the setup").
// Known exports are read right here in the browser: Tradovate (Performance), NinjaTrader (Trades grid), TopstepX / ProjectX (Trades).
// Any other CSV or text log goes to the AI reader (/api/journal-read with csv) which pairs fills into trades.
// Nothing is saved until the member ticks the trades and presses Import. Trades already in the journal are spotted and left unticked.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROOTS = ['MES', 'MNQ', 'MYM', 'M2K', 'MGC', 'MCL', 'MBT', 'MET', 'ES', 'NQ', 'YM', 'RTY', 'GC', 'CL', 'SI', 'ZB', 'ZN', 'BTC', 'NG', 'HG', '6E'];

export function csvRows(txt) {
  const out = []; let row = [], cur = '', q = false;
  const s = String(txt).replace(/^﻿/, '');
  const d = (s.split('\n')[0].match(/;/g) || []).length > (s.split('\n')[0].match(/,/g) || []).length ? ';' : s.split('\n')[0].includes('\t') ? '\t' : ',';
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true; else if (c === d) { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim() !== '')) out.push(row); row = []; } else cur += c; }
  row.push(cur); if (row.some(x => x.trim() !== '')) out.push(row);
  return out;
}
// "MESH6", "MES 03-26", "/MESZ26", "CME_MINI:ES1!", "ESZ6.CME" -> MES / ES
export function root(sym) {
  const s = String(sym || '').toUpperCase().replace(/^.*:/, '').replace(/^\//, '').trim();
  for (const r of ROOTS) if (s.startsWith(r) && (s.length === r.length || /^([FGHJKMNQUVXZ]\d{1,2}|\s|1!|\.|-)/.test(s.slice(r.length)))) return r;
  const m = s.match(/^([A-Z0-9]{1,4}?)[FGHJKMNQUVXZ]\d{1,2}\b/); return m ? m[1] : s.replace(/[^A-Z0-9]/g, '').slice(0, 6);
}
const money = v => { const s = String(v == null ? '' : v).trim(); if (!s) return null; const neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/[$\s]/g, '')); const n = parseFloat(s.replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? (neg ? -n : n) : null; };
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const when = v => { const s = String(v || '').trim(); if (!s) return null; let t = Date.parse(s); if (!Number.isFinite(t)) t = Date.parse(s.replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/, '$3-$1-$2').replace(' ', 'T')); return Number.isFinite(t) ? t : null; };
const H = h => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');

// rows -> trades for the known formats; null when the layout isn't known
export function parse(txt) {
  const rows = csvRows(txt); if (rows.length < 2) return null;
  let hi = rows.findIndex(r => r.filter(x => x.trim()).length >= 4); if (hi < 0) return null;
  const hd = rows[hi].map(H), col = (...names) => { for (const n of names) { const i = hd.indexOf(n); if (i >= 0) return i; } return -1; };
  const body = rows.slice(hi + 1), g = (r, i) => (i >= 0 ? r[i] : '');
  const T = [];
  if (col('buyprice') >= 0 && col('sellprice') >= 0 && col('boughttimestamp') >= 0) { // Tradovate Performance
    const c = { sym: col('symbol', 'contract'), q: col('qty', 'quantity'), bp: col('buyprice'), sp: col('sellprice'), bt: col('boughttimestamp'), st: col('soldtimestamp'), pnl: col('pnl', 'p&l') };
    body.forEach(r => { const bt = when(g(r, c.bt)), st = when(g(r, c.st)), long = bt != null && st != null ? bt <= st : true;
      T.push({ sym: root(g(r, c.sym)), side: long ? 'L' : 'S', entry: num(g(r, long ? c.bp : c.sp)), exit: num(g(r, long ? c.sp : c.bp)), qty: num(g(r, c.q)), at: long ? bt : st, out: long ? st : bt, filePnl: money(g(r, c.pnl)), fees: 0 }); });
    return { fmt: 'Tradovate', trades: T };
  }
  if (col('marketpos') >= 0 && col('entryprice') >= 0 && col('exitprice') >= 0) { // NinjaTrader Trades grid
    const c = { sym: col('instrument'), pos: col('marketpos'), q: col('qty', 'quantity'), en: col('entryprice'), ex: col('exitprice'), et: col('entrytime'), xt: col('exittime'), pr: col('profit'), cm: col('commission') };
    body.forEach(r => T.push({ sym: root(g(r, c.sym)), side: /short/i.test(g(r, c.pos)) ? 'S' : 'L', entry: num(g(r, c.en)), exit: num(g(r, c.ex)), qty: num(g(r, c.q)), at: when(g(r, c.et)), out: when(g(r, c.xt)), filePnl: money(g(r, c.pr)), fees: Math.abs(money(g(r, c.cm)) || 0) }));
    return { fmt: 'NinjaTrader', trades: T };
  }
  if (col('enteredat') >= 0 && col('entryprice') >= 0 && col('exitprice') >= 0) { // TopstepX / ProjectX
    const c = { sym: col('contractname', 'symbol', 'contract'), ty: col('type', 'side'), q: col('size', 'qty', 'quantity'), en: col('entryprice'), ex: col('exitprice'), et: col('enteredat'), xt: col('exitedat'), pr: col('pnl'), fe: col('fees'), cm: col('commissions') };
    body.forEach(r => T.push({ sym: root(g(r, c.sym)), side: /short|sell/i.test(g(r, c.ty)) ? 'S' : 'L', entry: num(g(r, c.en)), exit: num(g(r, c.ex)), qty: num(g(r, c.q)), at: when(g(r, c.et)), out: when(g(r, c.xt)), filePnl: money(g(r, c.pr)), fees: Math.abs(money(g(r, c.fe)) || 0) + Math.abs(money(g(r, c.cm)) || 0) }));
    return { fmt: 'TopstepX', trades: T };
  }
  // any other round-trip table: symbol + side + entry + exit (+ qty, times)
  const c = { sym: col('symbol', 'instrument', 'contract', 'ticker', 'contractname', 'market'), sd: col('side', 'direction', 'type', 'position', 'longshort', 'marketpos'), en: col('entryprice', 'entry', 'avgentryprice', 'openprice', 'priceopen'), ex: col('exitprice', 'exit', 'avgexitprice', 'closeprice', 'priceclose'), q: col('qty', 'quantity', 'size', 'contracts', 'volume'), et: col('entrytime', 'opentime', 'entrydate', 'opened', 'date', 'time', 'datetime'), xt: col('exittime', 'closetime', 'closed'), pr: col('pnl', 'profit', 'netpnl', 'realizedpnl', 'pl'), fe: col('fees', 'commission', 'commissions') };
  if (c.sym >= 0 && c.sd >= 0 && c.en >= 0 && c.ex >= 0) {
    body.forEach(r => T.push({ sym: root(g(r, c.sym)), side: /short|sell|^s$/i.test(g(r, c.sd).trim()) ? 'S' : 'L', entry: num(g(r, c.en)), exit: num(g(r, c.ex)), qty: num(g(r, c.q)) || 1, at: when(g(r, c.et)), out: when(g(r, c.xt)), filePnl: money(g(r, c.pr)), fees: Math.abs(money(g(r, c.fe)) || 0) }));
    return { fmt: 'trade table', trades: T };
  }
  return null;
}
export const clean = ts => ts.filter(t => t && t.sym && t.entry != null && t.exit != null && t.qty > 0 && t.at);
