// Prop accounts, shared by the prop tracker and the trade journal (J 9:57pm ET 14 Dec):
// a "New account" carries its size, eval or straight to funded, profit target, drawdown (static / EOD / intraday) and payout target.
// Journal trades tagged with an account move its progress bar.

const key = (f, n) => String(f).toLowerCase() + '|' + String(n || '').toLowerCase().trim();
const isIn = e => e.kind === 'payout';
const ST = ['pass', 'golive', 'blown', 'adj'];

// Accounts from the entries: each "Account purchase" is one account (its id = that entry's id). Other entries attach by
// firm + account name, or (no name) to that firm's newest account open on that date.
export function accounts(all) {
  const L = [];
  const mk = (e, ghost) => { const n = (e.acct || '').trim() || e.firm + ' #' + (L.filter(a => a.firm === e.firm).length + 1);
    const a = { id: ghost ? null : e.id, firm: e.firm, name: n, key: key(e.firm, n), start: e.at, pass: null, live: null, end: null, pays: [], resets: [], adjs: [], cost: 0, paid: 0, ghost,
      size: +e.size || 0, direct: e.start === 'funded', target: +e.target || 0, dd: +e.dd || 0, ddt: e.ddt || 'static', ptgt: +e.ptgt || 0, dll: +e.dll || 0, buy: ghost ? null : e, spnl: e.spnl, sfp: e.sfp, ents: [] };
    if (a.direct) a.pass = e.at;
    L.push(a); return a; };
  all.slice().sort((a, b) => a.at - b.at || (a.kind === 'buy' ? -1 : 1)).forEach(e => {
    let a;
    if (e.kind === 'buy') { a = mk(e); a.cost += e.amt; a.ents.push(e); return; }
    if (e.acct) a = L.slice().reverse().find(x => x.key === key(e.firm, e.acct)) || mk(e, true);
    else a = L.slice().reverse().find(x => x.firm === e.firm && x.start <= e.at && (!x.end || x.end >= e.at));
    if (!a) return;
    a.ents.push(e);
    if (isIn(e)) { a.pays.push(e); a.paid += e.amt; if (!a.pass) a.pass = e.at; }
    else if (e.kind === 'pass' || e.kind === 'activation') { if (!a.pass) a.pass = e.at; if (e.kind === 'pass' && +e.ptgt) a.ptgt = +e.ptgt; if (e.kind === 'activation') a.cost += e.amt; }
    else if (e.kind === 'golive') { a.live = a.live || e.at; if (!a.pass) a.pass = e.at; }
    else if (e.kind === 'blown') a.end = e.at;
    else if (e.kind === 'adj') a.adjs.push(e);
    else if (!ST.includes(e.kind)) { a.cost += e.amt; if (e.kind === 'reset') a.resets.push(e); }
  });
  L.forEach(a => { a.st = a.end ? 'blown' : a.pass ? 'live' : 'eval'; a.stage = a.end ? 'blown' : a.live ? 'live' : a.pass ? 'funded' : 'eval'; });
  return L;
}

// Progress of one account from the journal trades tagged with it (pnl = the journal's P&L of one trade).
// Eval: profit since it was bought (or last reset) toward the profit target.
// Funded: profit since funded (or the last payout) toward the payout target.
// Drawdown: balance walks through the trades (and payouts) of this phase. Static floor = size − drawdown.
// EOD trails the best end-of-day balance, intraday the best balance after any trade; both stop trailing at the starting size.
export function progress(a, trades, pnl0) {
  if (a.spnl != null) { // sample accounts carry made-up numbers
    const p = a.stage === 'eval' ? a.spnl : a.sfp || 0, t = a.stage === 'eval' ? a.target : a.ptgt;
    return { n: 3, pnl: p, goal: t, pct: t ? Math.max(0, Math.min(1, p / t)) : 0, ready: !!t && p >= t, ddLeft: a.dd ? a.dd + p * .5 : null, ddHit: false, bal: a.size + p, lim: a.size - a.dd + p * .5 };
  }
  const id = a.id == null ? null : String(a.id);
  const pnl = t => pnl0(t) * ((t.pm && +t.pm[id]) || 1); // ×N: this account ran N times the trade's contracts
  const T = id == null ? [] : trades.filter(t => Array.isArray(t.pa) && t.pa.some(x => String(x) === id)).sort((x, y) => x.at - y.at);
  const funded = a.stage !== 'eval' && a.stage !== 'blown' ? true : a.stage === 'blown' ? !!a.pass : false;
  const lastReset = a.resets.length ? a.resets[a.resets.length - 1].at : 0;
  const p0 = funded ? Math.max(a.pass, lastReset) : Math.max(a.start, lastReset), lastPay = a.pays.length ? a.pays[a.pays.length - 1].at : 0;
  const end = a.end || Infinity, P = T.filter(t => t.at >= p0 && t.at <= end);
  // profit adjustments ("Adjust profit" on the card) count like a trade of that size on that day
  const AJ = (a.adjs || []).filter(x => x.at >= p0 && x.at <= end).map(x => ({ at: x.at, v: +x.pl || 0 }));
  const since = funded ? Math.max(p0, lastPay) : p0;
  const prof = P.filter(t => t.at >= since).reduce((s, t) => s + pnl(t), 0) + AJ.filter(x => x.at >= since).reduce((s, x) => s + x.v, 0), goal = funded ? a.ptgt : a.target;
  // drawdown walk
  let ddLeft = null, ddHit = false, bal = a.size, lim = null;
  if (a.dd > 0) {
    const ev = P.map(t => ({ at: t.at, v: pnl(t) })).concat(AJ).concat(funded ? a.pays.filter(x => x.at >= p0).map(x => ({ at: x.at, v: -x.amt, pay: true })) : []).sort((x, y) => x.at - y.at);
    let peak = a.size, day = '', dayBal = a.size, floor = a.size - a.dd;
    const dk = ms => new Date(ms).toDateString();
    const trail = () => { if (a.ddt !== 'static') floor = Math.max(floor, Math.min(peak - a.dd, a.size)); };
    ev.forEach(x => {
      if (a.ddt === 'eod' && day && dk(x.at) !== day) { peak = Math.max(peak, dayBal); trail(); }
      day = dk(x.at); bal += x.v; dayBal = bal;
      if (bal <= floor) ddHit = true;
      if (a.ddt === 'intraday' && !x.pay) { peak = Math.max(peak, bal); trail(); }
    });
    if (a.ddt === 'eod' && day && day !== dk(Date.now())) { peak = Math.max(peak, dayBal); trail(); }
    ddLeft = bal - floor; lim = floor;
  } else bal = a.size + P.reduce((s, t) => s + pnl(t), 0) + AJ.reduce((s, x) => s + x.v, 0) - (funded ? a.paid : 0);
  return { n: P.length, pnl: prof, goal, pct: goal ? Math.max(0, Math.min(1, prof / goal)) : 0, ready: !!goal && prof >= goal, ddLeft, ddHit, bal, lim };
}
