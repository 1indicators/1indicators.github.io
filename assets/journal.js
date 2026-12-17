// Trade Journal tab (J 7:54pm ET 14 Dec: "lets also make a trade journal section", then "lets do a sample journal").
// Each member's trades live on their account (/api/journal). With no trades yet the page shows SAMPLE trades so it never looks empty;
// the first real trade replaces them.
import * as IMP from '/assets/jimport.js?v=1';
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// dollars per 1.00 point, per contract
const PV = { ES: 50, MES: 5, NQ: 20, MNQ: 2, YM: 5, MYM: 0.5, RTY: 50, M2K: 5, GC: 100, MGC: 10, CL: 1000, MCL: 100, SI: 5000, ZB: 1000, BTC: 5, MBT: 0.1 };
const TICKS = ['ES', 'MES', 'NQ', 'MNQ', 'YM', 'MYM', 'GC', 'MGC', 'CL', 'MCL', 'RTY', 'M2K'];
// J's setups and colours (8:07pm ET 14 Dec)
const SETUPS = ['FBD', 'FBO', 'Reclaim', 'A+', 'Short', 'Long', 'Tilted 😈', 'Guessed 🤔', 'FOMO 🙃'];
const SCOL = { FBD: '#39ff14', FBO: '#ff4d5e', Reclaim: '#b36bff', 'A+': '#00e5ff', Short: '#c0262f', Long: '#3d8bff', 'Tilted 😈': '#8a948a', 'Guessed 🤔': '#8a948a', 'FOMO 🙃': '#8a948a' };
const scol = x => SCOL[x] || '#93a093', stag = x => `<span class="jr-tag" style="--sc:${scol(x)}">${esc(x)}</span>`;
const BAD = ['Tilted 😈', 'Guessed 🤔', 'FOMO 🙃'], RASH = ['Tilted 😈', 'FOMO 🙃'], MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const VIEWS = [['journal', 'Journal'], ['term', 'Trade history'], ['rpt', 'Run report']]; // Report card + Game HUD boxes live on the Journal page (J 1:00-1:01am ET 15 Dec)
const MOODS = ['😤', '😬', '😐', '🙂', '😎'], MOODN = ['Tilted', 'Nervous', 'Neutral', 'Good', 'Locked in'];
import * as AP from '/assets/acct-prefs.js?v=2';
import * as TR from '/assets/trash.js?v=2';
import * as LAY from '/assets/lay.js?v=11';
import * as MF from '/assets/mfold.js?v=2';
import { accounts as propAccts } from '/assets/propcore.js?v=4';
// settings follow the member's account (acct-prefs.js), not just this browser
const LS = (k, v) => (v === undefined ? AP.get(k) : AP.set(k, v));

const pvOf = t => t.pv || PV[t.sym] || 1;
export const pts = t => (t.exit - t.entry) * (t.side === 'S' ? -1 : 1);
// pl = the P&L the trader typed in by hand (J 1:46am ET 15 Dec); otherwise worked out from the prices
export const pnl = t => (t.pl != null && isFinite(t.pl) ? +t.pl : pts(t) * pvOf(t) * t.qty - (t.fees || 0));
const rOf = t => (t.stop != null && t.stop !== t.entry ? pts(t) / Math.abs(t.entry - t.stop) : null);
const money = (v, sign = true) => (v < 0 ? '−' : sign && v > 0 ? '+' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) < 100 && v % 1 ? 2 : 0 });
const px = v => (v == null ? '' : (+v).toLocaleString('en-US', { maximumFractionDigits: 4 }));
const ymd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const tday = ms => { const d = new Date(ms), w = d.getDay(); if (w === 0) d.setDate(d.getDate() + 1); if (w === 6) d.setDate(d.getDate() - 1); return ymd(d); }; // weekend trades go to the nearest weekday
const fdt = ms => new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// sample trades: the last ~3 weeks of weekdays, made-up but plausible
function sample() {
  const P = { ES: 6985, NQ: 25480, GC: 4210, YM: 48900, CL: 58.4 };
  const rows = [['ES', 'L', 13, 2, 'A+', 1, 4, 'Waited for the 3 closes back above the level before going in.'], ['NQ', 'S', 5.75, 1, 'FBO', 1, 3, ''], ['ES', 'L', 10.5, 2, 'Reclaim', 1, 4, 'Clean reclaim, held the runner to the first target.'],
    ['GC', 'S', -0.9, 1, 'Short', 0, 2, 'Faded too early, no acceptance yet.'], ['YM', 'L', 29, 1, 'Reclaim', 1, 3, ''], ['ES', 'L', 6.5, 2, 'FBD', 1, 5, 'Flush and recover, textbook.'], ['CL', 'L', -0.26, 1, 'Tilted 😈', 0, 1, 'Chased the move after the news. Broke my rule.'],
    ['ES', 'S', -4.5, 2, 'FBO', 1, 3, 'Got squeezed, stop did its job.'], ['NQ', 'L', 18.25, 1, 'Long', 1, 4, ''], ['ES', 'L', 4.25, 2, 'Reclaim', 1, 3, ''], ['ES', 'L', -3.75, 2, 'Guessed 🤔', 1, 2, 'Breakout failed at the next level.'],
    ['GC', 'L', 2.4, 1, 'Reclaim', 1, 4, ''], ['ES', 'L', 12.25, 2, 'A+', 1, 5, 'Best trade of the week. Sized right and let it work.'], ['NQ', 'S', -9.5, 1, 'Tilted 😈', 0, 1, 'Revenge trade after the loss.'], ['ES', 'S', 7.75, 2, 'FBO', 1, 4, ''],
    ['YM', 'S', 18, 1, 'Short', 1, 3, ''], ['ES', 'L', 3, 2, 'FBD', 1, 3, ''], ['ES', 'L', 8.5, 2, 'A+', 0, 4, 'Moved my stop early, still worked.'], ['ES', 'L', -2.75, 2, 'Reclaim', 1, 2, ''],
    ['ES', 'L', 9.5, 2, 'A+', 1, 4, ''], ['NQ', 'S', 12.5, 1, 'FBO', 1, 4, 'Rejected the level twice, took the short.'], ['ES', 'S', -3.25, 2, 'Short', 1, 2, ''], ['GC', 'L', 3.1, 1, 'Reclaim', 1, 3, ''], ['ES', 'L', 5.75, 3, 'FBD', 1, 4, ''],
    ['YM', 'L', -22, 1, 'Guessed 🤔', 0, 2, 'No setup, just a feeling.'], ['ES', 'L', 11, 2, 'Reclaim', 1, 5, ''], ['CL', 'S', 0.42, 1, 'Short', 1, 3, ''], ['ES', 'S', 6.25, 2, 'FBO', 1, 4, ''], ['NQ', 'L', -7.25, 1, 'FOMO 🙃', 0, 1, 'Chased the green candle.'],
    ['ES', 'L', 14.5, 3, 'A+', 1, 5, 'Patience paid. Took the A+ only.'], ['ES', 'L', 2.25, 2, 'Reclaim', 1, 3, ''], ['GC', 'S', 1.8, 1, 'FBO', 1, 4, ''], ['ES', 'S', -5, 2, 'Short', 1, 2, 'Early. Price was still holding.'], ['YM', 'L', 35, 1, 'FBD', 1, 4, ''],
    ['ES', 'L', 4, 2, 'Long', 1, 3, ''], ['NQ', 'S', 9.75, 1, 'FBO', 1, 4, ''], ['ES', 'L', -3, 2, 'Reclaim', 1, 2, ''], ['ES', 'L', 7.25, 2, 'FBD', 1, 4, ''], ['ES', 'S', 3.5, 1, 'FBO', 1, 3, '']];
  const out = [], d = new Date(); d.setHours(0, 0, 0, 0); let k = 0;
  for (let back = 0; out.length < rows.length && back < 90; back++) {
    const day = new Date(d); day.setDate(d.getDate() - back); const w = day.getDay(); if (!w || w === 6) continue;
    const per = back < 16 || back % 3 === 0 ? 2 : 1; /* two a day lately, so the Trades box fills its 20 rows this month */
    for (let j = 0; j < per && k < rows.length; j++, k++) {
      const [sym, side, p, qty, setup, plan, mood, notes] = rows[k], base = P[sym] + ((k * 37) % 23) * (sym === 'CL' ? 0.05 : sym === 'GC' ? 1.3 : 3.25);
      const entry = Math.round(base * 4) / 4, exit = Math.round((entry + p * (side === 'S' ? -1 : 1)) * 100) / 100, risk = { ES: 6, NQ: 22, GC: 4, YM: 40, CL: 0.3 }[sym];
      const exits = qty === 2 && k % 4 === 0 ? [{ q: 1, p: Math.round((entry + (exit - entry) * .6) * 4) / 4 }, { q: 1, p: Math.round((entry + (exit - entry) * 1.4) * 4) / 4 }] : undefined;
      out.push({ id: 's' + k, sample: true, sym, side, entry, exit: exits ? (exits[0].p + exits[1].p) / 2 : exit, exits, qty, stop: entry - risk * (side === 'S' ? -1 : 1), fees: qty * 4.5, setup, plan: !!plan, mood, notes, lesson: plan ? '' : 'Stick to the plan.', pan: [['Apex 50K #1', 'Apex 50K #2'], ['Topstep 150K #1'], ['Apex 50K #1', 'Apex 50K #2', 'Topstep 150K #1'], []][k % 4],
        at: day.getTime() + (9 * 60 + 36 + j * 95 + (k % 5) * 11) * 6e4 });
    }
  }
  return out;
}

export function mount(el) {
  const S = { view: (v => VIEWS.some(x => x[0] === v) ? v : 'journal')(LS('oneind_jr_view')), wk: null, eqp: (v => ['all', 'm', 'w', 'd'].includes(v) ? v : 'm')(LS('oneind_jr_eqp2')), q: '', sort: { k: 'at', d: -1 }, trades: [], sample: false, y: new Date().getFullYear(), m: new Date().getMonth(), hide: (() => { try { const h = JSON.parse(LS('oneind_jr_hide') || '{}'); return { tick: h.tick || [], setup: h.setup || [], side: h.side || [], plan: h.plan || [] }; } catch { return { tick: [], setup: [], side: [], plan: [] }; } })(), day: '', sel: null, edit: null, err: '', pop: '' };
  el.innerHTML = '<div class="jr jx"><p class="note">Loading your journal…</p></div>';
  const root = el.firstChild;
  if (window.__jrLogged) removeEventListener('jr-logged', window.__jrLogged);
  window.__jrLogged = e => { if (!root.isConnected) return; const d = new Date((e.detail && e.detail.at) || Date.now()); S.y = d.getFullYear(); S.m = d.getMonth(); S.day = ''; S.sel = null; S.edit = null; S.pop = ''; load(); }; // a trade Robo Bull just logged shows up straight away
  addEventListener('jr-logged', window.__jrLogged);
  const load = async () => {
    let r; try { r = await (await fetch('/api/journal', { credentials: 'same-origin' })).json(); } catch { r = null; }
    if (!r || r.error) { root.innerHTML = `<p class="note">${r && r.error === 'signin' ? 'Sign in to use your journal.' : 'Your journal didn\'t load. Refresh to try again.'}</p>`; return; }
    S.trades = r.trades || []; S.sample = !S.trades.length; if (S.sample) S.trades = sample(); else if (window.__tourDemo) { S._real = S.trades; S.sample = 'tour'; S.trades = sample(); }
    // prop accounts from the prop tracker, so a trade can be tagged with the accounts that took it (J 9:57pm ET 14 Dec)
    let p; try { p = await (await fetch('/api/props', { credentials: 'same-origin' })).json(); } catch { p = null; }
    S.pa = p && p.entries ? propAccts(p.entries).filter(a => a.id != null) : [];
    S.noprops = !!(p && p.error === 'tier'); // Tier 1: no prop tracker, so no prop account tags
    draw();
  };
  const setups = () => { let x = []; try { x = JSON.parse(LS('oneind_jr_setups') || '[]'); } catch { x = []; } return [...new Set([...SETUPS, ...x, ...S.trades.map(t => t.setup).filter(Boolean)])]; };
  const inMonth = t => { const d = new Date(t.at); return d.getFullYear() === S.y && d.getMonth() === S.m; };
  // tick-box filters (J 8:11pm ET 14 Dec): what's unticked is left out of the list, stats, calendar and equity curve. Saved per browser.
  const planKey = t => (t.plan == null ? 'Not marked' : t.plan ? 'Followed' : 'Broke it'), sideKey = t => (t.side === 'S' ? 'Short' : 'Long'), setKey = t => t.setup || 'No setup';
  const fLoad = k => { try { const o = JSON.parse(LS(k) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
  const fInit = () => { S.gf = Object.assign(RF0(), fLoad('oneind_jr_gf')); S.bf = fLoad('oneind_jr_bf'); Object.keys(S.bf).forEach(k => { S.bf[k] = Object.assign(RF0(), S.bf[k]); }); };
  const bp = k => t => !S.bf[k] || rpPass(t, S.bf[k]);
  const FON = f => ['sym', 'side', 'setup', 'res', 'plan', 'mood', 'dow', 'pa'].filter(k => f[k].length).length + ['tf', 'tt', 'qmin', 'qmax', 'pmin', 'pmax', 'rmin', 'rmax', 'stop', 'pic', 'note', 'kw'].filter(k => String(f[k]).trim()).length + (f.per !== 'all' ? 1 : 0);
  const fbtn = (k, lb = 'Filter') => { const f = k === 'gf' ? S.gf : S.bf[k], n = f ? FON(f) : 0; return `<button type="button" class="jr-fb${n ? ' on' : ''}${S.fp === k ? ' open' : ''}" data-fp="${k}" aria-expanded="${S.fp === k}">⚲ ${lb}${n ? ` <b>${n}</b>` : ''}</button>`; };
  // 👁 per trade: a hidden trade stays in the Trades list (dimmed) but counts in no total (J 7:14pm ET 16 Dec). Saved on the account: oneind_jr_off = [ids]
  const OFF = new Set((() => { try { return JSON.parse(LS('oneind_jr_off') || '[]').map(String); } catch { return []; } })());
  const on = t => !OFF.has(String(t.id));
  const pass = t => rpPass(t, S.gf) && on(t); // the old tick-box Filter is replaced by the shared filter panel (J 2:07pm ET 16 Dec)
  const nHidden = () => Object.values(S.hide).reduce((a, v) => a + v.length, 0);
  const shown = () => S.trades.filter(t => inMonth(t) && pass(t)).sort((a, b) => b.at - a.at);
  const EYE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYEX = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  const shownAll = () => S.trades.filter(t => inMonth(t) && rpPass(t, S.gf)).sort((a, b) => b.at - a.at); /* the Trades list keeps hidden trades so you can show them again */

  function stats(ts0) {
    const ts = listRows(ts0).filter(bp('stats')), lb = S.day ? new Date(S.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : rng.k === 'all' ? 'this month' : rng.k === 'custom' ? 'custom dates' : RNG.find(x => x[0] === rng.k)[1].toLowerCase(); // stats follow the Trades filter (J 2:05pm ET 16 Dec)
    const w = ts.filter(t => pnl(t) > 0), l = ts.filter(t => pnl(t) < 0), gw = w.reduce((s, t) => s + pnl(t), 0), gl = -l.reduce((s, t) => s + pnl(t), 0);
    const by = {}; ts.forEach(t => { const k = t.setup || 'No setup'; (by[k] = by[k] || { n: 0, w: 0, p: 0 }); by[k].n++; by[k].p += pnl(t); if (pnl(t) > 0) by[k].w++; });
    const best = Object.entries(by).filter(([, v]) => v.n >= 2 && v.p > 0).sort((a, b) => b[1].p - a[1].p)[0];
    const pl = ts.filter(t => t.plan != null), rs = ts.map(rOf).filter(v => v != null);
    const net = ts.reduce((s, t) => s + pnl(t), 0);
    // REVAMP (J 1:50am ET 15 Dec): icon, tone glow and a small meter on each tile
    const tile = (l, v, s, c = '', ic = '', mt = null, tone = '') => `<div class="jr-st${tone ? ' t-' + tone : ''}"><small>${ic ? `<em>${ic}</em>` : ''}${l}</small><b class="${c}">${v}</b><span>${s}</span>${mt != null ? `<u class="jr-mt"><i style="width:${Math.max(0, Math.min(100, mt))}%"></i></u>` : ['🎯', '⚖️', '📏', '🧠'].includes(ic) ? '<u class="jr-mt"><i style="width:0"></i></u>' : ''}</div>`; /* empty meter keeps the tile height when a filter has no trades */
    const wr = ts.length ? w.length / ts.length * 100 : null, pf = gl ? gw / gl : null, kept = pl.length ? pl.filter(t => t.plan).length / pl.length * 100 : null;
    return `<div class="jr-card jr-stw"><h3>Stats ${fbtn('stats')} <b class="${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}">${ts.length ? money(net) : '$0'}</b> <small>${esc(lb)}</small></h3><div class="jr-stats">
      ${tile('Net P&amp;L', ts.length ? money(net) : '$0', `${esc(lb)} · after fees`, net > 0 ? 'pos' : net < 0 ? 'neg' : '', '💰', null, net > 0 ? 'g' : net < 0 ? 'r' : '')}
      ${tile('Win rate', wr != null ? Math.round(wr) + '%' : '–', `${w.length} W · ${l.length} L`, '', '🎯', wr, wr == null ? '' : wr >= 50 ? 'g' : 'r')}
      ${tile('Profit factor', gl ? (gw / gl).toFixed(2) : gw ? '∞' : '–', 'won ÷ lost', '', '⚖️', pf != null ? pf / 3 * 100 : gw ? 100 : null, pf == null ? (gw ? 'g' : '') : pf >= 1 ? 'g' : 'r')}
      ${tile('Avg win / loss', `<span class="pos">${w.length ? money(gw / w.length, false) : '–'}</span><i>/</i><span class="neg">${l.length ? money(gl / l.length, false) : '–'}</span>`, rs.length ? (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(1) + ' R average' : 'add a stop to see R', '', '📏', w.length && l.length ? gw / w.length / (gw / w.length + gl / l.length) * 100 : null)}
      ${tile('Best setup', best ? `<span style="color:${scol(best[0])}!important">${esc(best[0])}</span>` : '–', best ? `${best[1].w} of ${best[1].n} won · ${money(best[1].p)}` : 'needs 2+ trades', 'cy', '🏆', null, best ? 'c' : '')}
      ${tile('Rules kept', kept != null ? Math.round(kept) + '%' : '–', 'followed the plan', '', '🧠', kept, kept == null ? '' : kept >= 70 ? 'g' : 'r')}</div></div>`;
  }
  function cal() {
    const days = {}, wl = {}; S.trades.filter(t => inMonth(t) && pass(t) && bp('cal')(t)).forEach(t => { const k = tday(t.at), v = pnl(t); days[k] = (days[k] || 0) + v; const o = wl[k] || (wl[k] = [0, 0]); if (v > 0) o[0]++; else if (v < 0) o[1]++; });
    // extra lines in the boxes (J 1:26pm ET 16 Dec): win rate and W/L count, switched on from the Show ▾ button
    const X = (() => { try { return JSON.parse(LS('oneind_jr_calx2') || '{"wr":true,"wl":true}') || {}; } catch { return {}; } })(), xl = o => { if (!o || !(X.wr || X.wl)) return ''; const n = o[0] + o[1]; return `<em class="jr-cx">${X.wl ? `${o[0]}W ${o[1]}L` : ''}${X.wl && X.wr && n ? ' · ' : ''}${X.wr && n ? Math.round(o[0] / n * 100) + '%' : ''}</em>`; };
    let wkwl = [0, 0];
    const mx = Math.max(1, ...Object.values(days).map(Math.abs)), wks = []; let wkv = null;
    // numbers always fit the day box (J 1:55am ET 15 Dec): 10,000 and up shown short (+$150K, −$12.3K), full value on hover
    const cm = v => { const a = Math.abs(v), sg = v > 0 ? '+' : v < 0 ? '−' : ''; return a >= 1e6 ? `${sg}$${+(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e4 ? `${sg}$${+(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K` : money(Math.round(v)); };
    const first = new Date(S.y, S.m, 1), last = new Date(S.y, S.m + 1, 0).getDate(), today = ymd(Date.now()), cells = [];
    let lead = first.getDay() - 1; if (lead < 0 || lead > 4) lead = 0;
    for (let i = 0; i < lead; i++) cells.push('<i></i>');
    const wkCell = () => { cells.push(`<span class="jr-wkt ${wkv > 0 ? 'w' : wkv < 0 ? 'lo' : ''}"${wkv == null ? '' : ` title="Week ${money(Math.round(wkv))}"`}><b data-fit>${wkv == null ? '' : money(Math.round(wkv))}</b>${wkv == null ? '' : xl(wkwl)}</span>`); wkv = null; wkwl = [0, 0]; };
    for (let d = 1; d <= last; d++) { const dt = new Date(S.y, S.m, d), w = dt.getDay(); if (!w || w === 6) continue; const k = ymd(dt), v = days[k];
      if (v != null) { wkv = (wkv || 0) + v; wkwl[0] += wl[k][0]; wkwl[1] += wl[k][1]; }
      cells.push(`<button type="button" data-day="${k}" class="${v > 0 ? 'w' : v < 0 ? 'lo' : ''}${k === today ? ' td' : ''}${S.day === k ? ' on' : ''}"${v != null ? ` style="--a:${(.25 + .75 * Math.abs(v) / mx).toFixed(2)}"` : ''}>${d}${v != null ? `<b data-fit title="${money(Math.round(v))}">${money(Math.round(v))}</b>${xl(wl[k])}` : ''}</button>`);
      if (w === 5) wkCell(); }
    if ((cells.length) % 6) { while (cells.length % 6 !== 5) cells.push('<i></i>'); wkCell(); }
    const wk = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'WEEK'].map(x => `<small>${x}</small>`).join('');
    return `<div class="jr-card"><h3>Daily P&amp;L ${fbtn('cal')}${S.day ? `<button type="button" class="jr-x jr-dayx" data-clearday title="Back to every day">${new Date(S.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ✕ Show all</button>` : ''}<details class="jr-cxd"><summary>Show ▾</summary><div><label><input type="checkbox" data-calx="wr"${X.wr ? ' checked' : ''}> Win rate</label><label><input type="checkbox" data-calx="wl"${X.wl ? ' checked' : ''}> Wins / losses</label></div></details></h3><div class="jr-cal${X.wr || X.wl ? ' xt' : ''}">${wk}${cells.join('')}</div></div>`;
  }
  // period switch on the equity curve (J 2:08am ET 15 Dec "pick all, monthly weekly daily"): All = every trade, Month = the month on screen,
  // Week = the week of the picked day (else the newest week with trades this month), Day = the picked day (else the newest trading day). Saved oneind_jr_eqp.
  const EQP = [['all', 'All'], ['m', 'Monthly'], ['w', 'Weekly'], ['d', 'Daily']];
  function eqRange(ts) {
    const p = S.eqp || 'm';
    if (p === 'all') return { a: all(), lb: 'all time' };
    if (p === 'm') return { a: ts, lb: new Date(S.y, S.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }; /* same month as the Daily P&L calendar (J 7:44pm ET 16 Dec) */
    const ref = S.day || (ts[0] ? tday(ts[0].at) : '');
    if (!ref) return { a: [], lb: p === 'w' ? 'this week' : 'this day' };
    if (p === 'd') return { a: ts.filter(t => tday(t.at) === ref), lb: new Date(ref + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) };
    const w0 = wkStart(new Date(ref + 'T12:00').getTime());
    return { a: all().filter(t => { const k = new Date(tday(t.at) + 'T12:00').getTime(); return k >= w0 && k < w0 + 7 * DAY; }), lb: 'week of ' + new Date(w0).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
  }
  function curve(ts0) {
    const R = eqRange(ts0), ts = R.a.filter(bp('curve')), sw = `<span class="jr-eqp">${EQP.map(([k, l]) => `<button type="button" data-eqp="${k}" class="${(S.eqp || 'm') === k ? 'on' : ''}">${l}</button>`).join('')}</span>`;
    const a = ts.slice().sort((x, y) => x.at - y.at); let c = 0; const ys = [0, ...a.map(t => (c += pnl(t)))];
    if (a.length < 1) return `<div class="jr-card"><h3>Equity curve ${fbtn('curve')} ${sw}</h3><p class="note">No trades for ${R.lb}.</p></div>`;
    const W = 300, H = 140, lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), sy = v => H - 8 - (v - lo) / ((hi - lo) || 1) * (H - 16), sx = i => i / (ys.length - 1) * W;
    const d = ys.map((v, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(v).toFixed(1)).join(' '), up = c >= 0, col = up ? '#39ff14' : '#ff4d5e';
    const pk = i => ys[i] > ys[i - 1] && (i === ys.length - 1 || ys[i] >= ys[i + 1]), pdot = (i, v) => { const x = sx(i).toFixed(1), y = sy(v).toFixed(1), l = (w, c) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; const tc = pnl(a[i - 1]) >= 0 ? '#39ff14' : '#ff4d5e', big = a.length <= 60; return `<g class="pk${S.sel === String(a[i - 1].id) ? ' on' : ''}">${l(big ? 10 : 7, '#041004')}${l(big ? 6 : 4, tc)}</g>`; }; // dots on the peaks (J 1:52pm ET 16 Dec): tap one and the trade opens in Trades
    const dots = ys.map((v, i) => i ? pdot(i, v) : '').join('') /* a dot on EVERY trade, green win / red loss (J 7:38pm ET 16 Dec) */ + ys.map((v, i) => i ? `<circle cx="${sx(i).toFixed(1)}" cy="${sy(v).toFixed(1)}" r="7" class="hit" data-eqt="${a[i - 1].id}"><title>${esc(fdt(a[i - 1].at))} · ${a[i - 1].sym} ${money(pnl(a[i - 1]))} → ${money(v)}</title></circle>` : '').join('');
    return `<div class="jr-card"><h3>Equity curve <span class="${up ? 'pos' : 'neg'}">${money(c)}</span> <small class="jr-eql">${esc(R.lb)}</small> ${fbtn('curve')} ${sw}</h3><svg viewBox="0 0 ${W} ${H}" class="jr-eq" preserveAspectRatio="none"><defs><linearGradient id="jrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".32"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${sy(0)}" y2="${sy(0)}" stroke="#2a382b" stroke-dasharray="3 4"/><path d="${d} L${W} ${H} L0 ${H}Z" fill="url(#jrg)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="6" stroke-opacity=".18" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/>${dots}</svg>${eqStats(a)}</div>`;
  }
  // under the curve: the numbers behind it, so a tall box fills with something useful (J 1:19am ET 15 Dec "put something there, don't just make the thing bigger")
  function eqStats(a) {
    let c = 0, pk = 0, dd = 0; a.forEach(t => { c += pnl(t); pk = Math.max(pk, c); dd = Math.min(dd, c - pk); });
    const days = {}; a.forEach(t => { const k = tday(t.at); days[k] = (days[k] || 0) + pnl(t); }); const dv = Object.values(days), gd = dv.filter(v => v > 0).length;
    const w = a.filter(t => pnl(t) > 0), l = a.filter(t => pnl(t) < 0); let sw = 0, sl = 0, cw = 0, cl = 0; a.forEach(t => { if (pnl(t) > 0) { cw++; cl = 0; } else if (pnl(t) < 0) { cl++; cw = 0; } sw = Math.max(sw, cw); sl = Math.max(sl, cl); });
    const it = (lb, v, cl2 = '') => `<div><small>${lb}</small><b class="${cl2}">${v}</b></div>`, m = v => money(Math.round(v));
    return `<div class="jr-eqs">${it('Peak', m(pk), pk > 0 ? 'pos' : '')}${it('Max drawdown', dd ? m(dd) : '$0', dd < 0 ? 'neg' : '')}${it('Best day', dv.length ? m(Math.max(...dv)) : '–', 'pos')}${it('Worst day', dv.length ? m(Math.min(...dv)) : '–', Math.min(...dv) < 0 ? 'neg' : '')}
      ${it('Green days', `${gd} of ${dv.length}`)}${it('Avg per trade', a.length ? m(sum(a) / a.length) : '–', sum(a) >= 0 ? 'pos' : 'neg')}${it('Biggest win', w.length ? m(Math.max(...w.map(pnl))) : '–', 'pos')}${it('Biggest loss', l.length ? m(Math.min(...l.map(pnl))) : '–', l.length ? 'neg' : '')}
      ${it('Streak W/L', `<span class="pos">${sw}</span> / <span class="${sl ? 'neg' : ''}">${sl}</span>`)}</div>`; /* one box, longest win / loss streak (J 3:17pm ET 16 Dec) */
  }
  // TIME FILTER on the trades box (J 1:22pm ET 16 Dec): today, this week, this month, this year, all, or your own dates
  const RNG = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time'], ['custom', 'Custom dates']];
  const rng = (() => { try { const o = JSON.parse(LS('oneind_jr_rng') || 'null'); if (o && RNG.some(x => x[0] === o.k)) return o; } catch { /* none */ } return { k: 'all', from: '', to: '' }; })();
  const inRng = t => { if (rng.k === 'all') return true; const d = new Date(t.at), now = new Date(), day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (rng.k === 'today') return d >= day0;
    if (rng.k === 'week') { const m = new Date(day0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return d >= m; }
    if (rng.k === 'month') return d >= new Date(now.getFullYear(), now.getMonth(), 1);
    if (rng.k === 'year') return d >= new Date(now.getFullYear(), 0, 1);
    const k = ymd(d); return (!rng.from || k >= rng.from) && (!rng.to || k <= rng.to); };
  const rngBar = n => `<span class="jr-rng"><select data-rng aria-label="Show trades from">${RNG.map(([k, l]) => `<option value="${k}"${rng.k === k ? ' selected' : ''}>${l}</option>`).join('')}</select>${rng.k === 'custom' ? `<input type="date" data-rfrom value="${esc(rng.from)}" aria-label="From"><span>to</span><input type="date" data-rto value="${esc(rng.to)}" aria-label="To">` : ''}${n != null ? `<small>${n} trade${n === 1 ? '' : 's'}</small>` : ''}</span>`;
  const listRows = ts => (S.day ? ts.filter(t => tday(t.at) === S.day) : ts.filter(inRng));
  function list(ts) {
    const rowsAll = listRows(ts).filter(bp('list')), rows = rowsAll; // the box is 20 rows tall and scrolls past 20 (J 2:29pm ET 16 Dec)
    const AUn = Object.keys(autoPa()).filter(id => (S.pa || []).some(a => String(a.id) === id && a.stage !== 'blown')).length, LC = false, lcb = `${S.sample ? '' : `<button type="button" class="jr-x jr-autob${AUn ? ' on' : ''}" data-autopa title="Prop accounts added to every new trade you log">👥 Auto${AUn ? ' ' + AUn : ' off'}</button>`}<button type="button" class="jr-x jr-tplb" data-tplm title="Prop templates: named sets of accounts you pick when logging a trade">👥 Templates</button><button type="button" class="jr-x jr-lkall${S.ula ? ' on' : ''}" data-lkall title="${S.ula ? 'Lock the trades again' : 'Unlock, then hover the part of a trade you want to change and tap it'}">${S.ula ? '🔓' : '🔒'}</button>`; /* lock in the Trades box's top right (J 2:29 / 2:34pm ET 16 Dec) */ /* no Hide button on Trades (J 2:31pm ET 16 Dec) */
    if (!rows.length) return `<div class="jr-card jr-list${LC ? ' lcol' : ''}"><h3>Trades${S.day ? '' : rngBar(0)}${fbtn('list')}${lcb}</h3><p class="note">${S.trades.length && !S.sample ? 'No trades for this pick.' : 'No trades yet.'} <button type="button" class="jr-x tr-btn" data-trash>Recently deleted</button></p><div class="tr-box" hidden></div></div>`;
    return `<div class="jr-card jr-list${LC ? ' lcol' : ''}"><h3>Trades${S.day ? ` · ${new Date(S.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} <button type="button" class="jr-x" data-clearday>Show all ✕</button>` : rngBar(rows.length)}${fbtn('list')}${lcb}</h3>${S.ula ? `<p class="note jr-dhint">${S.sample ? 'Unlocked. These are sample trades, so changes are not saved: log your own trade to change it for real.' : 'Unlocked: hover the part of a trade you want to change and tap it.'}</p>` : ''}
      <div class="jr-tw"><table><thead><tr><th>Date</th><th>Ticker</th><th>Side</th><th>Entry → Exit</th><th>Qty</th><th>Setup</th><th class="r">P&amp;L</th><th></th></tr></thead><tbody>
      ${rows.map(t => { const v = pnl(t); return `<tr data-id="${t.id}" class="${v > 0 ? 'rw ' : v < 0 ? 'rl ' : ''}${S.sel === String(t.id) ? 'on' : ''}${UNL.has(String(t.id)) ? ' unl' : ''}${on(t) ? '' : ' off'}"><td${qa(t, 'at')}>${fdt(t.at)}</td><td class="tk"${qa(t, 'sym')}><span class="jr-tkc">${esc(t.sym)}</span></td><td class="${t.side === 'S' ? 'S' : 'L'}"${qa(t, 'side')}><span class="jr-sdp">${t.side === 'S' ? '▼ SHORT' : '▲ LONG'}</span></td><td><span class="jr-qc"${qa(t, 'entry')}>${px(t.entry)}</span> → <span class="jr-qc"${qa(t, 'exit')}>${px(t.exit)}</span>${t.exits && t.exits.length > 1 ? ` <small class="jr-np">${t.exits.length} exits</small>` : ''}</td><td${qa(t, 'qty')}>${t.qty}</td><td${qa(t, 'setup')}>${t.setup ? stag(t.setup) : t.sample ? '' : '<span class="jr-qadd">+ setup</span>'}${t.pic ? ' <span class="jr-pic" title="Has a chart picture">▣</span>' : ''}</td><td class="r ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}"${qa(t, 'pl')}><span class="jr-plp">${money(Math.round(v * 100) / 100)}</span>${t.pl != null ? '<small class="jr-plm" title="Typed in by hand"> ✎</small>' : ''}</td><td class="jr-ra">${paOf(t).length ? `<button type="button" class="jr-pab" data-pab title="Prop accounts you took this trade on. Tap to change.">👥 ${paOf(t).length}</button>` : t.sample ? '' : `<button type="button" class="jr-pab jr-pa0" data-pab title="Add the prop accounts you took this trade on">👥 +</button>`}${t.sample ? '' : `<button type="button" data-redit title="Edit this trade">Edit</button><button type="button" data-rdel title="Delete this trade">Delete</button><button type="button" class="jr-lk" data-lock title="${UNL.has(String(t.id)) ? 'Unlocked: tap a value to change it. Tap to lock.' : 'Locked. Tap to unlock and change values right here.'}">${UNL.has(String(t.id)) ? '🔓' : '🔒'}</button>`}<button type="button" class="jr-eye${on(t) ? '' : ' off'}" data-eye title="${on(t) ? 'Counted in your totals. Tap to hide this trade from every total.' : 'Hidden: not counted in any total. Tap to count it again.'}" aria-pressed="${!on(t)}">${on(t) ? EYE : EYEX}</button></td></tr>${S.sel === String(t.id) && S.edit !== t ? `<tr class="jr-dtr"${innerWidth > 1100 ? ' style="display:none"' : ''}><td colspan="8">${detail(t)}</td></tr>` : ''}`; }).join('')}
      </tbody></table></div><p class="note">Tap a trade to see its notes and picture. Tap 🔒 at the top right to unlock and change any value right there. <button type="button" class="jr-x tr-btn" data-trash>Recently deleted</button></p><div class="tr-box" hidden></div></div>`;
  }
  // CALENDAR NUMBERS ALWAYS FIT (J 1:26pm ET 16 Dec "autofit the numbers in the box"): full dollar amount, font shrinks until it fits; short form ($12.3K) only if 8px still won't fit
  function fitNums() { const go = () => root.querySelectorAll('.jr-cal [data-fit], .jr-cal .jr-cx').forEach(b => { if (!b.textContent) return;
      const em = b.matches('em'); if (b.dataset.full) b.textContent = b.dataset.full; else b.dataset.full = b.textContent;
      const box = b.parentElement, cs = getComputedStyle(box), room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2; if (room <= 4) return;
      const set = f => b.style.setProperty('font-size', f + 'px', 'important'); // beats every stylesheet rule
      b.style.setProperty('display', 'inline-block', 'important'); b.style.setProperty('max-width', 'none', 'important'); b.style.setProperty('width', 'max-content', 'important'); b.style.setProperty('align-self', 'flex-start', 'important'); b.style.setProperty('overflow', 'visible', 'important');
      let fs = em ? 9.5 : 14; set(fs); while (b.scrollWidth > room && fs > (em ? 6.5 : 8)) { fs -= .5; set(fs); }
      if (!em && b.scrollWidth > room) { const a = Math.abs(Number(b.dataset.full.replace(/[^0-9.]/g, ''))); if (a >= 1000) { b.textContent = b.dataset.full.replace(/\$[0-9,.]+/, '$' + +(a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K'); fs = 14; set(fs); while (b.scrollWidth > room && fs > 8) { fs -= .5; set(fs); } } } });
    requestAnimationFrame(go); const c = root.querySelector('.jr-cal');
    if (c && typeof ResizeObserver === 'function') { if (fitNums.ro) fitNums.ro.disconnect(); let t = 0; fitNums.ro = new ResizeObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(go); }); fitNums.ro.observe(c); } }
  // TRADES BOX (J 1:17pm ET 16 Dec): grows with the trades up to 20, then stays that tall and scrolls inside
  function capList() { requestAnimationFrame(() => { const tw = root.querySelector('.jr-list .jr-tw'); if (!tw) return; tw.style.maxHeight = ''; tw.style.minHeight = ''; tw.classList.remove('cap');
    const card = tw.closest('.jr-list'), dtr = tw.querySelector('.jr-dtr'), big = innerWidth > 1100;
    // a trade's details float over the list, so the Trades box never changes size (J 2:23pm ET 16 Dec)
    if (dtr && big) { const row = dtr.previousElementSibling, pop = document.createElement('div'); pop.className = 'jr-dpop'; pop.append(...dtr.firstElementChild.childNodes); dtr.remove(); card.append(pop);
      const cr = card.getBoundingClientRect(), rr = row.getBoundingClientRect(), h = pop.offsetHeight; let top = rr.bottom - cr.top + 4; if (top + h > card.clientHeight - 8) top = Math.max(44, rr.top - cr.top - h - 4); pop.style.top = top + 'px';
      pop.addEventListener('click', e => { if (!e.target.closest('[data-close],[data-edit],[data-del]')) e.stopPropagation(); }); }
    const trs = [...tw.querySelectorAll('tr[data-id]')], rh = trs[0] ? trs[0].getBoundingClientRect().height : 30, th = tw.querySelector('thead')?.getBoundingClientRect().height || 26;
    if (big && card && !card.classList.contains('lcol') && trs.length <= 20) { const step = trs.length > 1 ? trs[1].getBoundingClientRect().top - trs[0].getBoundingClientRect().top : rh + 4; tw.style.minHeight = Math.round(tw.getBoundingClientRect().height + (20 - Math.min(20, trs.length)) * step) + 'px'; } /* always 20 rows tall on desktop, with the "last 20" line's space kept too */
    if (trs.length > 20) { const st = trs[1].getBoundingClientRect().top - trs[0].getBoundingClientRect().top, h = tw.getBoundingClientRect().height - (trs.length - 20) * st; if (h > 60) { tw.style.maxHeight = Math.round(h) + 'px'; tw.classList.add('cap'); } }
    const fitEq = () => { const eq = root.querySelector('.jr-eq'), lc = root.querySelector('.jr-list'); if (!eq || !lc || !big || S.lay) { if (eq) eq.style.height = ''; return; } const ec = eq.closest('.pt-blk') || eq.closest('.jr-card'), lb = (lc.closest('.pt-blk') || lc).getBoundingClientRect(), eb = ec.getBoundingClientRect();
      if (eb.bottom <= lb.top + 4) { const cb = root.querySelector('.pt-blk[data-k=cal]')?.getBoundingClientRect(); if (!cb || Math.abs(cb.top - eb.top) > 6 || Math.abs(cb.left - eb.left) < 20) { eq.style.height = ''; return; } const d = cb.bottom - eb.bottom; if (Math.abs(d) > 2) eq.style.height = Math.max(110, eq.getBoundingClientRect().height + d) + 'px'; return; } /* Equity curve beside Daily P&L = same height (J 3:10pm ET 16 Dec) */
      if (Math.abs(eb.left - lb.left) < 20 || eb.top > lb.bottom) { eq.style.height = ''; return; } const d = lb.bottom - eb.bottom; if (Math.abs(d) > 2) { const want = eq.getBoundingClientRect().height + d; eq.style.height = Math.max(110, want) + 'px'; if (want < 110) tw.style.minHeight = Math.round(tw.getBoundingClientRect().height + 110 - want) + 'px'; } }; /* if the chart would get too small, the Trades box grows the last few px instead */ // Daily P&L + Equity curve end level with the Trades box (J 2:23pm ET 16 Dec)
    const fitRc = () => { const rb = root.querySelector('.pt-blk[data-k=rc]'), lbk = tw.closest('.pt-blk'); if (rb) rb.classList.toggle('rc-n', rb.getBoundingClientRect().width < 760); if (!big || S.lay || !rb || !lbk) return; const r = rb.getBoundingClientRect(), l = lbk.getBoundingClientRect(); if (Math.abs(r.top - l.top) > 6 || r.height < 120) return; const d = r.bottom - l.bottom; if (d > 2) { tw.style.minHeight = Math.round(tw.getBoundingClientRect().height + d) + 'px'; return; } const inn = rb.querySelector('.jr-sec[open] .jr-rcp'), g = inn && inn.querySelector(':scope>.jr-sg3'); if (!g) return; const gap = l.bottom - r.bottom; if (gap > 4) g.style.minHeight = Math.round(g.getBoundingClientRect().height + gap) + 'px'; }; /* Report card shorter than Trades: its grade row grows, no dead space (J 3:15pm ET 16 Dec) */ /* Trades box ends level with the Report card beside it (J 3:10pm ET 16 Dec) */
    setTimeout(fitEq, 60); setTimeout(fitEq, 320); setTimeout(fitEq, 700); fitBig(); fitRc(); setTimeout(fitOv, 400); setTimeout(fitOv, 800); setTimeout(fitRc, 360); setTimeout(fitRc, 760); }); }
  // QUICK EDIT (J 1:42am ET 15 Dec): tap a value on a trade (setup, side, prices, plan, mood...) and change it right there in a small pop-over
  // rows start LOCKED; the 🔒 at the end of a row unlocks quick edit for that trade (J 1:47am ET 15 Dec)
  const UNL = new Set();
  const paOf = t => t.sample ? (t.pan || []).map(n => ({ n, m: 1 })) : (t.pa || []).map(id => { const a = (S.pa || []).find(x => String(x.id) === String(id)); return a ? { n: a.firm + ' ' + a.name, m: +(t.pm || {})[id] || 1, b: a.stage === 'blown' } : null; }).filter(Boolean); // which prop accounts took the trade (J 2:30pm ET 16 Dec)
  const qa = (t, f) => ((t.sample && !UNL.has(String(t.id))) || (!t.sample && !UNL.has(String(t.id)) && !(f === 'setup' && !t.setup)) ? '' : ` data-qe="${f}" title="Tap to change"`); // a trade with no setup (e.g. imported) can always get one
  const QN = { pl: 'P&L ($, after fees)', entry: 'Entry', exit: 'Exit', stop: 'Stop', qty: 'Contracts', fees: 'Fees ($ total)', at: 'Date & time', sym: 'Ticker', side: 'Side', setup: 'Setup', plan: 'Followed my plan?', mood: 'How I felt' };
  function qeOpen(a, t, f) {
    qeClose(); const r = a.getBoundingClientRect(), box = document.createElement('div'); box.className = 'jr-qe'; box._a = a;
    const part = t.exits && t.exits.length > 1, opt = (v, l, on, c) => `<button type="button" data-qv="${esc(String(v))}" class="${on ? 'on' : ''}"${c ? ` style="--sc:${c}"` : ''}>${l}</button>`;
    let body;
    if (f === 'setup') body = `<div class="jr-qo jr-qs">${setups().map(x => opt(x, esc(x), t.setup === x, scol(x))).join('')}${opt('', 'None', !t.setup)}</div>`;
    else if (f === 'side') body = `<div class="jr-qo">${opt('L', 'Long', t.side !== 'S')}${opt('S', 'Short', t.side === 'S')}</div>`;
    else if (f === 'plan') body = `<div class="jr-qo">${opt('1', 'Yes', t.plan === true)}${opt('0', 'No', t.plan === false)}${opt('', 'Not set', t.plan == null)}</div>`;
    else if (f === 'mood') body = `<div class="jr-qo">${MOODS.map((m, i) => opt(i + 1, m + ' ' + MOODN[i], t.mood === i + 1)).join('')}${opt('', 'Not set', !t.mood)}</div>`;
    else if (f === 'sym') body = `<div class="jr-qo">${[...new Set([...TICKS, t.sym])].map(x => opt(x, esc(x), t.sym === x)).join('')}</div>`;
    else if (f === 'pl') body = `<form class="jr-qf"><input name="v" type="number" step="any" value="${Math.round(pnl(t) * 100) / 100}"><button type="submit" class="btn sm">Save</button></form>${t.pl != null ? `<div class="jr-qo" style="margin-top:8px">${opt('_calc', 'Work it out from the prices again', false)}</div>` : '<p class="note" style="margin:6px 0 0;font-size:11.5px">Type what you really made or lost. It replaces the worked-out number.</p>'}`;
    else if ((f === 'exit' || f === 'qty') && part) body = `<p class="note">This trade has partial exits. Use Edit to change them.</p>`;
    else { const dt = new Date(t.at), v = f === 'at' ? new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : (t[f] ?? '');
      body = `<form class="jr-qf"><input name="v" ${f === 'at' ? 'type="datetime-local"' : 'type="number" step="any"' + (f === 'entry' || f === 'exit' ? '' : ' min="0"')} value="${esc(String(v))}"><button type="submit" class="btn sm">Save</button></form>`; }
    box.innerHTML = `<div class="jr-qh"><b>${QN[f]}</b><button type="button" data-qx aria-label="Close">✕</button></div>${body}<p class="jr-qerr" hidden></p>`;
    document.body.appendChild(box);
    const w = Math.min(320, innerWidth - 16); box.style.width = w + 'px';
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + scrollX + 'px'; box.style.top = r.bottom + scrollY + 6 + 'px';
    a.classList.add('qe-on');
    const save = async v => { const n = { ...t }; delete n.id; delete n.pic; delete n.sample;
      if (f === 'pl') { if (v === '_calc' || v === '') delete n.pl; else { const x = +v; if (!isFinite(x)) return err('Type a number.'); n.pl = x; } }
      else if (f === 'setup') n.setup = v || ''; else if (f === 'side') n.side = v; else if (f === 'plan') n.plan = v === '' ? null : v === '1'; else if (f === 'mood') n.mood = v ? +v : null; else if (f === 'sym') n.sym = v;
      else if (f === 'at') { const d = new Date(v).getTime(); if (!d) return err('Pick a date and time.'); n.at = d; }
      else { const x = v === '' ? null : +v; if (f !== 'stop' && f !== 'fees' && (x == null || !isFinite(x))) return err('Type a number.'); if (f === 'qty' && !(x > 0)) return err('Contracts must be more than 0.'); n[f] = f === 'fees' ? x || 0 : x; }
      if (['entry', 'exit', 'qty', 'fees', 'side', 'sym'].includes(f)) delete n.pl;
      box.querySelectorAll('button,input').forEach(x => x.disabled = true);
      const res = await post({ action: 'update', id: t.id, trade: n });
      if (!res || !res.ok) { box.querySelectorAll('button,input').forEach(x => x.disabled = false); return err('That didn\'t save. Try again.'); }
      if (!('pl' in n)) delete t.pl; Object.assign(t, n); if (f === 'at') { const d = new Date(n.at); S.y = d.getFullYear(); S.m = d.getMonth(); } qeClose(); draw(); };
    const err = m => { const e = box.querySelector('.jr-qerr'); e.textContent = m; e.hidden = false; };
    box.querySelector('[data-qx]').onclick = qeClose;
    box.querySelectorAll('[data-qv]').forEach(b => b.onclick = () => save(b.dataset.qv));
    const qf = box.querySelector('.jr-qf'); if (qf) { qf.onsubmit = e => { e.preventDefault(); save(qf.elements.v.value.trim()); }; const i = qf.elements.v; i.focus(); i.select?.(); }
    box.addEventListener('click', e => e.stopPropagation());
  }
  // IMPORT TRADES pop-over (J 1:52am ET 15 Dec)
  function impOpen(a) {
    qeClose(); const r = a.getBoundingClientRect(), box = document.createElement('div'); box.className = 'jr-qe jr-imp'; box._a = a;
    const w = Math.min(560, innerWidth - 16); box.style.width = w + 'px'; box.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + scrollX + 'px'; box.style.top = r.bottom + scrollY + 6 + 'px';
    box.innerHTML = `<div class="jr-qh"><b>Import trades</b><button type="button" data-qx aria-label="Close">✕</button></div>
      <label class="jr-impd"><input type="file" accept=".csv,.txt,text/csv,text/plain" hidden><span>📄 <b>Drop your trade log here</b> or tap to pick it</span><small>CSV from Tradovate (Performance), NinjaTrader (Trades), TopstepX, or any other broker. Other layouts are read by the AI.</small></label>
      <details class="jr-impp"><summary>or paste it</summary><textarea rows="5" placeholder="Paste the rows of your trade log here"></textarea><button type="button" class="btn sm" data-ipaste>Read it</button></details>
      <div class="jr-impo"></div>`;
    document.body.appendChild(box); a.classList.add('qe-on');
    box.addEventListener('click', e => e.stopPropagation()); box.querySelector('[data-qx]').onclick = qeClose;
    const o = box.querySelector('.jr-impo'), fin = box.querySelector('input[type=file]'), dz = box.querySelector('.jr-impd');
    const real = S.sample ? [] : S.trades, dup = t => real.some(x => x.sym === t.sym && x.side === t.side && Math.abs(x.at - t.at) < 90e3 && Math.abs(x.entry - t.entry) < 1e-6);
    const show = (ts, fmt) => {
      ts = IMP.clean(ts).sort((x, y) => y.at - x.at); if (!ts.length) { o.innerHTML = '<p class="jr-qerr">No finished trades found in that log.</p>'; return; }
      ts.forEach(t => { if (!PV[t.sym] && t.filePnl != null) t.pl = Math.round((t.filePnl - (t.fees || 0)) * 100) / 100; t.dup = dup(t); });
      const nd = ts.filter(t => !t.dup).length;
      o.innerHTML = `<p class="note">Found <b>${ts.length}</b> trade${ts.length === 1 ? '' : 's'}${fmt ? ' in your ' + esc(fmt) + (fmt.includes('log') ? '' : ' log') : ''}.${ts.length - nd ? ` ${ts.length - nd} already in your journal (left unticked).` : ''}</p>
        <div class="jr-impl">${ts.map((t, i) => { const v = pnl(t); return `<label class="${t.dup ? 'dup' : ''}"><input type="checkbox" data-ii="${i}"${t.dup ? '' : ' checked'}><span>${esc(fdt(t.at))}</span><b>${esc(t.sym)}</b><em class="${t.side === 'S' ? 'neg' : 'pos'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</em><span>${px(t.entry)} → ${px(t.exit)} · ${t.qty}</span><b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b>${t.dup ? '<small>already in</small>' : ''}</label>`; }).join('')}</div>
        <div class="jr-impb"><button type="button" class="jr-x" data-iall>All</button><button type="button" class="jr-x" data-inone>None</button><span></span><button type="button" class="btn sm" data-igo>Import</button></div><p class="note" style="font-size:11.5px;margin:6px 0 0">They come in with no setup. Tap <b>+ setup</b> on each one in Trades to add it.</p>`;
      const cnt = () => { const n = o.querySelectorAll('[data-ii]:checked').length, b = o.querySelector('[data-igo]'); b.textContent = `Import ${n} trade${n === 1 ? '' : 's'}`; b.disabled = !n; }; cnt();
      o.querySelectorAll('[data-ii]').forEach(x => x.onchange = cnt);
      o.querySelector('[data-iall]').onclick = () => { o.querySelectorAll('[data-ii]').forEach(x => x.checked = true); cnt(); };
      o.querySelector('[data-inone]').onclick = () => { o.querySelectorAll('[data-ii]').forEach(x => x.checked = false); cnt(); };
      o.querySelector('[data-igo]').onclick = async () => { const b = o.querySelector('[data-igo]'), pick = [...o.querySelectorAll('[data-ii]:checked')].map(x => ts[+x.dataset.ii]);
        b.disabled = true; b.textContent = 'Importing…';
        const res = await post({ action: 'addmany', trades: pick.map(t => ({ sym: t.sym, side: t.side, entry: t.entry, exit: t.exit, qty: t.qty, at: t.at, fees: t.fees || 0, pl: t.pl, stop: t.stop, exits: t.exits, ai: 'Imported from ' + (fmt || 'a trade log') })) });
        if (!res || !res.ok) { b.disabled = false; cnt(); o.insertAdjacentHTML('beforeend', `<p class="jr-qerr">${res && res.error === 'full' ? 'That would go past 3,000 trades.' : 'That didn\'t import. Try again.'}</p>`); return; }
        const d = new Date(Math.max(...pick.map(t => t.at))); S.y = d.getFullYear(); S.m = d.getMonth(); S.day = ''; qeClose(); await load(); };
    };
    const viaAI = async txt => { o.innerHTML = '<p class="note">That layout is new to me, so the AI is reading it… (up to a minute)</p>';
      let r; try { r = await (await fetch('/api/journal-read', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv: txt.slice(0, 150000), last: LS('oneind_jr_sym') || '' }) })).json(); } catch { r = { error: 'ai' }; }
      if (r.error) { o.innerHTML = `<p class="jr-qerr">${{ off: 'AI reading isn\'t switched on yet.', limit: 'You\'ve used today\'s AI reads. Try again tomorrow.' }[r.error] || 'The AI couldn\'t read that log.'}</p>`; return; }
      show((r.trades || []).map(t => { const at = t.date ? new Date(t.date + 'T' + (t.time ? t.time.padStart(5, '0') : '09:30')).getTime() : null;
        const ex = t.exits && t.exits.length > 1 ? t.exits : null, q = ex ? ex.reduce((s2, e) => s2 + e.q, 0) : t.qty || 1;
        return { sym: t.sym, side: t.side === 'S' ? 'S' : 'L', entry: t.entry, exit: ex ? Math.round(ex.reduce((s2, e) => s2 + e.q * e.p, 0) / q * 1e4) / 1e4 : t.exit ?? (t.exits && t.exits[0] && t.exits[0].p), exits: ex || undefined, qty: q, stop: t.stop, at, fees: 0 }; }), 'trade log, read by the AI'); };
    const go = txt => { if (!txt || !txt.trim()) return; let p0 = null; try { p0 = IMP.parse(txt); } catch { p0 = null; } if (p0 && IMP.clean(p0.trades).length) show(p0.trades, p0.fmt); else viaAI(txt); };
    const file = f => { if (!f) return; if (f.size > 3e6) { o.innerHTML = '<p class="jr-qerr">That file is too big. Export a shorter date range.</p>'; return; } f.text().then(go); };
    fin.onchange = () => file(fin.files[0]);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over'); dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); file(e.dataTransfer.files[0]); };
    box.querySelector('[data-ipaste]').onclick = () => go(box.querySelector('.jr-impp textarea').value);
  }
  function qeClose() { document.querySelectorAll('.jr-qe').forEach(b => { b._a?.classList.remove('qe-on'); b.remove(); }); }
  if (!window.__jrQe) { window.__jrQe = true; document.addEventListener('click', e => { if (!e.target.closest('.jr-qe,[data-qe]')) qeClose(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') qeClose(); }); }
  function detail(t) {
    // REDONE (J 1:34am ET 15 Dec "smoother, right third for the pic of the trade"): details left two thirds, chart picture right third
    const v = pnl(t), r = rOf(t), tile = (l, x, f) => `<div${f ? qa(t, f) : ''}><small>${l}</small><b>${x}</b></div>`;
    const ex = t.exits && t.exits.length > 1 ? t.exits.map(e => e.q + ' @ ' + px(e.p)).join('<br>') + `<i>avg ${px(t.exit)}</i>` : px(t.exit);
    const pa = t.pa && t.pa.length ? t.pa.map(id => { const a = (S.pa || []).find(x => String(x.id) === String(id)); return a ? esc(a.firm + ' ' + a.name) : ''; }).filter(Boolean).join('<br>') : '';
    return `<div class="jr-card jr-det jr-det2"><div class="jr-dmain">
      <div class="jr-dtop"><div class="jr-dname"><b${qa(t, 'sym')}>${esc(t.sym)}</b><span class="${t.side === 'S' ? 'S' : 'L'}"${qa(t, 'side')}>${t.side === 'S' ? 'SHORT' : 'LONG'}</span><span${qa(t, 'setup')}>${t.setup ? stag(t.setup) : t.sample ? '' : '<span class="jr-qadd">+ setup</span>'}</span><small${qa(t, 'at')}>${fdt(t.at)}</small></div><span class="jr-dact">${`<button type="button" class="jr-x jr-dlk${UNL.has(String(t.id)) ? ' on' : ''}" data-dlock title="${UNL.has(String(t.id)) ? 'Lock this trade again' : 'Unlock, then tap any box to change it'}">${UNL.has(String(t.id)) ? '🔓' : '🔒'}</button>`}<button type="button" class="jr-x" data-close>✕ Close</button></span></div>${UNL.has(String(t.id)) ? `<p class="note jr-dhint">${t.sample ? 'Unlocked. This is a sample trade, so changes are not saved: log your own trade to change it for real.' : 'Unlocked: hover the part you want to change and tap it.'}</p>` : ''}
      <div class="jr-dpl"><b${qa(t, 'pl')} class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b><span>${(pts(t) > 0 ? '+' : '') + px(Math.round(pts(t) * 100) / 100)} pts${r != null ? ' · ' + r.toFixed(1) + ' R' : ''}</span></div>
      <div class="jr-dg">${tile('Entry', px(t.entry), 'entry')}${tile(t.exits && t.exits.length > 1 ? 'Exits' : 'Exit', ex, 'exit')}${tile('Stop', t.stop != null ? px(t.stop) : '–', 'stop')}${tile('Contracts', t.qty, 'qty')}
        ${tile('Fees', money(t.fees || 0, false), 'fees')}${tile('Plan', t.plan == null ? '–' : t.plan ? '<span class="pos">Yes</span>' : '<span class="neg">No</span>', 'plan')}${tile('Felt', t.mood ? MOODS[t.mood - 1] + ' ' + MOODN[t.mood - 1] : '–', 'mood')}${pa || !t.sample ? `<div class="jr-dpa"><small>Prop accounts</small><b>${pa || '<span class="note">None yet</span>'}</b>${t.sample ? '' : `<button type="button" class="jr-pab${pa ? '' : ' jr-pa0'}" data-pab="${t.id}">${pa ? '👥 Change' : '👥 + Add prop accounts'}</button>`}</div>` : ''}</div>
      ${t.ai ? `<div class="jr-dtx jr-clamp" title="Tap to show all"><small>✨ AI read</small><p>${esc(t.ai)}</p></div>` : ''}${t.notes ? `<div class="jr-dtx"><small>Notes</small><p>${esc(t.notes)}</p></div>` : ''}${t.lesson ? `<div class="jr-dtx"><small>What I'd do differently</small><p>${esc(t.lesson)}</p></div>` : ''}
      ${t.sample ? '<p class="note">This is a sample trade.</p>' : `<div class="jr-btns"><button type="button" class="btn ghost" data-edit>Edit</button><button type="button" class="btn ghost jr-del" data-del>Delete</button></div>`}</div>
      <div class="jr-dpic">${t.pic ? '<div class="jr-img" data-pic><p class="note">Loading picture…</p></div>' : `<div class="jr-nopic"><span>📷</span><p class="note">No chart picture.${t.sample ? '' : ' Press Edit to add one.'}</p></div>`}</div></div>`;
  }
  const prow = e => `<div class="jr-prow"><input type="number" step="any" min="0" data-pq placeholder="Contracts" value="${e.q ?? ''}"><span>@</span><input type="number" step="any" data-pp placeholder="Exit price" value="${e.p ?? ''}"><button type="button" data-delp aria-label="Remove">✕</button></div>`;
  // which prop accounts took the trade: open accounts (+ any already on this trade). New trades start with your last pick.
  const STC = { eval: '#eef2ee', funded: '#ffc21a', live: '#39ff14', blown: '#ff4d5e' };
  // J 10:03pm ET 14 Dec: save GROUPS of accounts that take the same trades, and a MULTIPLIER per account
  // (e.g. ×2 = that account ran twice the contracts, so it gets twice this trade's P&L). Saved on the trade as pa (ids) + pm {id: ×}.
  /* AUTO PROPS (J 6:47pm ET 16 Dec): the accounts picked here go on every NEW trade (logged by hand or with Robo Bull). Saved on the account as oneind_jr_autopa {id: ×}. */
  const autoPa = () => { try { const v = JSON.parse(LS('oneind_jr_autopa') || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  const paLast = () => { const au = autoPa(); if (Object.keys(au).length) return au; let v; try { v = JSON.parse(LS('oneind_jr_pa') || '{}'); } catch { v = {}; } return Array.isArray(v) ? Object.fromEntries(v.map(id => [id, 1])) : v || {}; };
  // prop templates (made in the Prop tracker, J 2:07pm ET 16 Dec). Auto ones hold every live account that matches the firm / size / stage.
  const gIds = g => g.rule ? Object.fromEntries((S.pa || []).filter(a => a.stage !== 'blown' && (!g.rule.firm || a.firm === g.rule.firm) && (!+g.rule.size || +a.size === +g.rule.size) && (!g.rule.stage || a.stage === g.rule.stage)).map(a => [String(a.id), 1])) : g.a || {};
  const paGroups = () => { try { const g = JSON.parse(LS('oneind_jr_groups') || '[]'); return Array.isArray(g) ? g : []; } catch { return []; } };
  const pmx = v => (v === 1 ? '' : String(v));
  const grpHtml = () => paGroups().map((g, i) => `<span class="jr-gc"><button type="button" data-grp="${i}">👥 ${esc(g.n)} <small>${Object.keys(gIds(g)).length}</small></button><button type="button" data-grpx="${i}" title="Delete group">✕</button></span>`).join('') + '<button type="button" class="jr-gsave" data-gsave>+ Save as a prop template</button>';
  // J 10:10pm ET 14 Dec: a dropdown CHECKLIST of accounts that aren't blown; ticks stay from trade to trade until you untick them
  function paChips(t) {
    const A = (S.pa || []), cur = t.id ? Object.fromEntries((t.pa || []).map(id => [id, (t.pm && +t.pm[id]) || 1])) : paLast();
    const L = A.filter(a => a.stage !== 'blown');
    if (S.noprops) return '';
    if (!L.length) return '<label>Prop accounts</label><p class="note jr-pa-none">Add your accounts in the <a href="/members/props/">Prop tracker</a> and you can tag which ones took each trade. Their progress bars fill from it.</p>';
    const keep = Object.keys(cur).filter(id => !L.some(a => String(a.id) === id)); // blown accounts already on this trade stay on it, unseen
    return `<label>Prop accounts <small class="note">which accounts took this trade · ×N if an account ran N times the contracts</small></label>
      <details class="jr-pad" data-keep="${t.id ? keep.join(',') : ''}"><summary><span class="jr-pas"></span><b>▾</b></summary><div class="jr-padm">
      <div class="jr-grp">${grpHtml()}</div>
      <div class="jr-pab"><button type="button" data-paall="1">All</button><button type="button" data-paall="0">None</button></div>
      <div class="jr-pa">${L.map(a => { const o = cur[a.id] != null; return `<label class="jr-par${o ? ' on' : ''}" style="--sc:${STC[a.stage]}"><input type="checkbox" data-pa="${a.id}"${o ? ' checked' : ''}><span><b>${esc(a.firm)} ${esc(a.name)}</b><small>${a.stage}</small></span><span class="jr-pm" title="Multiplier">×<input data-pm="${a.id}" type="number" min="0.1" max="50" step="any" value="${o ? cur[a.id] || 1 : 1}"></span></label>`; }).join('')}</div></div></details>`;
  }
  function form(t) {
    t = t || {}; const fee = LS('oneind_jr_fee') || '', sym = t.sym || LS('oneind_jr_sym') || 'ES', other = !TICKS.includes(sym);
    const dt = new Date(t.at || Date.now()), loc = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    return `<form class="jr-card jr-form jr-lf${t.id ? '' : ' jr-rb'}" autocomplete="off" novalidate><h3>${t.id ? 'Edit trade' : 'Log a trade<button type="button" class="jr-rbq" aria-expanded="false" title="What Robo Bull needs in your picture">?</button>'}</h3>${t.id ? '' : `<div class="jr-rbtips" hidden><b>What Robo Bull needs in your picture</b><ol>
        <li><b>The green and red P&amp;L box.</b> Draw TradingView's Long or Short Position box from your entry to your stop and target. That's what he reads.</li>
        <li><b>Execution labels on.</b> The buy and sell marks with their prices make it faster and exact.</li>
        <li><b>The price axis showing</b> on the right, so he can read your entry, stop and target.</li>
        <li><b>The symbol in the top left</b>, like MES or ES. If it isn't there he'll ask if it was the mini or the micro.</li>
        <li><b>The candles after your entry</b>, so he can see if price hit your stop or your target first. If he can't tell, he'll ask.</li>
        <li><b>Your contracts</b> on the box or in the labels. If not, he'll ask.</li></ol>
        <p>A chart with only a P&amp;L box on it works too. He'll just ask you for the rest.</p></div>`}
      ${t.id ? '' : '<button type="button" class="jr-rbgo">🤖 Log a trade with Robo Bull <small>drop a screenshot here, paste one (Ctrl+V), or tap and tell it the trade</small></button><p class="jr-rbnote">Robo Bull reads the trade, asks for anything missing and logs it for you.</p><button type="button" class="jr-x jr-mango">✋ No picture? Add a trade by hand</button>'}
      <button type="button" class="jr-aitop" data-aitop>✨ Fill in with AI <small>drop a screenshot here, paste one (Ctrl+V), or click to pick</small></button>
      <div class="jr-ai"><div class="jr-pv"><span class="jr-pvt"><img alt="Your screenshot"></span><input class="jr-pin" placeholder="📋 Paste a screenshot here (Ctrl+V)" aria-label="Paste a screenshot here" autocomplete="off"><button type="button" data-pvx title="Remove this picture" aria-label="Remove this picture">✕</button></div><button type="button" class="btn ghost sm" data-ai hidden>✨ Read the picture again</button><div class="jr-aiout"></div><p class="jr-aitip">Tip: draw a <b>Long / Short position box</b> (the <span class="pos">green</span> and <span class="neg">red</span> P&amp;L box) on your trade before the screenshot. The AI reads your entry, stop and target from it, and from the candles whether the stop or the target got hit.</p></div>
      <details class="jr-man"${t.id || LS('oneind_jr_man') === '1' ? ' open' : ''}><summary><i>▾</i><b>${t.id ? 'Trade details' : 'Fill in or fix by hand'}</b><span></span></summary><div class="jr-manin"><div class="jr-mg">
      <div class="jr-r2"><label>Ticker<select name="sym">${TICKS.map(x => `<option${x === sym ? ' selected' : ''}>${x}</option>`).join('')}<option value="_"${other ? ' selected' : ''}>Other…</option></select></label>
        <label>Side<span class="jr-seg" data-seg="side"><button type="button" data-v="L" class="${t.side !== 'S' ? 'on' : ''}">Long</button><button type="button" data-v="S" class="${t.side === 'S' ? 'on r' : ''}">Short</button></span></label></div>
      <div class="jr-r2 jr-oth"${other ? '' : ' hidden'}><label>Symbol<input name="osym" maxlength="6" value="${other ? esc(sym) : ''}" placeholder="e.g. ZN"></label><label>$ per point<input name="pv" type="number" step="any" min="0" value="${t.pv || ''}"></label></div>
      <div class="jr-r3"><label>Entry<input name="entry" type="number" step="any" required value="${t.entry ?? ''}"></label><label>Exit<input name="exit" type="number" step="any" required value="${t.exit ?? ''}"></label><label>Contracts<input name="qty" type="number" step="any" min="0" required value="${t.qty ?? 1}"></label></div>
      <label class="jr-pt"><input type="checkbox" name="partials"${t.exits && t.exits.length > 1 ? ' checked' : ''}> Took partials <small>(scaled out at different prices)</small></label>
      <div class="jr-parts"${t.exits && t.exits.length > 1 ? '' : ' hidden'}>${(t.exits && t.exits.length > 1 ? t.exits : [{ q: '', p: '' }, { q: '', p: '' }]).map(prow).join('')}<button type="button" class="jr-addp">+ add exit</button></div>
      </div><div class="jr-mg"><div class="jr-r2"><label>Stop<input name="stop" type="number" step="any" value="${t.stop ?? ''}"></label><label>Fees / contract<input name="fee" type="number" step="any" min="0" value="${t.id ? (t.fees && t.qty ? Math.round(t.fees / t.qty * 100) / 100 : '') : fee}" placeholder="0"></label></div><label class="jr-when">Date &amp; time<input name="at" type="datetime-local" required value="${loc}"></label>
      <label data-f="setup">Setup</label><div class="jr-chips" data-f="setup">${setups().map(x => `<button type="button" data-setup="${esc(x)}" style="--sc:${scol(x)}" class="${t.setup === x ? 'on' : ''}">${esc(x)}</button>`).join('')}<button type="button" data-addsetup>+ add</button></div>
      ${paChips(t)}
      </div><div class="jr-mg"><div class="jr-r2"><label>Followed my plan?<span class="jr-seg" data-seg="plan"><button type="button" data-v="1" class="${t.plan === true ? 'on' : ''}">Yes</button><button type="button" data-v="0" class="${t.plan === false ? 'on r' : ''}">No</button></span></label>
        <label>How I felt<span class="jr-mood">${MOODS.map((m, i) => `<button type="button" data-mood="${i + 1}" title="${MOODN[i]}" class="${t.mood === i + 1 ? 'on' : ''}">${m}</button>`).join('')}</span></label></div>
      <label>Notes<textarea name="notes" rows="2" maxlength="2000" placeholder="Why I took it, how I managed it">${esc(t.notes || '')}</textarea></label>
      <label>What I'd do differently<input name="lesson" maxlength="500" value="${esc(t.lesson || '')}" placeholder="optional"></label>
      <label class="jr-dropl">Chart picture</label><label class="jr-drop"><input type="file" accept="image/*" hidden><span>${t.pic ? 'Picture saved · drop a new one to replace' : 'Drop, paste or tap to add a screenshot'}</span></label>
      </div><button type="button" class="jr-x jr-more" data-more>Edit more ▾ <small>show every box</small></button></div></details>
      <div class="jr-res" aria-live="polite"></div><p class="jr-err" hidden></p>
      <div class="jr-btns"><button class="btn" type="submit">${t.id ? 'Save changes' : 'Save trade'}</button>${t.id ? '<button type="button" class="btn ghost" data-cancel>Cancel</button>' : ''}</div></form>`;
  }

  // ===== extra views (J 8:24pm ET 14 Dec: looks G report card, H game HUD, I terminal) =====
  const setView = v => { S.view = v; LS('oneind_jr_view', v); draw(); };
  const all = () => S.trades.filter(pass);
  const DAY = 864e5, wkStart = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  const pct = (a, f) => a.length ? Math.round(a.filter(f).length / a.length * 100) : null;
  function grades(ts) {
    const losers = ts.filter(t => pnl(t) < 0), lr = losers.map(rOf).filter(v => v != null), med = {};
    [...new Set(ts.map(t => t.sym))].forEach(k => { const q = ts.filter(t => t.sym === k).map(t => t.qty).sort((a, b) => a - b); med[k] = q[Math.floor(q.length / 2)]; });
    const W = ts.filter(t => pnl(t) > 0), aw = W.length ? W.reduce((a, t) => a + pnl(t), 0) / W.length : 0, al = losers.length ? -losers.reduce((a, t) => a + pnl(t), 0) / losers.length : 0;
    const subs = [['plan', 'Followed the plan', pct(ts.filter(t => t.plan != null), t => t.plan)], ['wait', 'Waited for setups', pct(ts, t => t.setup && !BAD.includes(t.setup))],
      ['cut', 'Cut losers fast', !ts.length ? null : !losers.length ? 100 : lr.length ? pct(lr, r => r >= -1.15) : al ? Math.min(100, Math.round(aw / al * 60)) : 100],
      ['rash', 'No FOMO / tilt', pct(ts, t => !RASH.includes(t.setup))], ['size', 'Sizing', pct(ts, t => t.qty <= med[t.sym] * 1.5)]];
    const v = subs.filter(x => x[2] != null); return { subs, score: v.length ? Math.round(v.reduce((a, x) => a + x[2], 0) / v.length) : null };
  }
  const letter = s => s == null ? '–' : ([[97, 'A+'], [93, 'A'], [90, 'A−'], [87, 'B+'], [83, 'B'], [80, 'B−'], [77, 'C+'], [73, 'C'], [70, 'C−'], [60, 'D']].find(x => s >= x[0]) || [0, 'F'])[1];
  const gcol = s => s == null ? '#93a093' : s >= 80 ? '#39ff14' : s >= 70 ? '#ffd60a' : '#ff4d5e';
  const sum = ts => ts.reduce((a, t) => a + pnl(t), 0);
  function report() {
    const A = all(); if (S.wk == null) { const now = wkStart(Date.now()); S.wk = A.some(t => t.at >= now) || !A.length ? now : wkStart(Math.max(...A.map(t => t.at))); }
    const ts = A.filter(t => t.at >= S.wk && t.at < S.wk + 7 * DAY), g = grades(ts), net = sum(ts), w = ts.filter(t => pnl(t) > 0), gw = sum(w), gl = -sum(ts.filter(t => pnl(t) < 0));
    const weeks = [...new Set(A.map(t => wkStart(t.at)))].sort((a, b) => b - a).slice(0, 8).reverse();
    const by = {}; ts.forEach(t => { const k = t.setup || 'No setup'; const b = by[k] = by[k] || { n: 0, w: 0, p: 0 }; b.n++; b.p += pnl(t); if (pnl(t) > 0) b.w++; });
    const bys = Object.entries(by).sort((a, b) => b[1].p - a[1].p), best = bys.find(x => x[1].p > 0 && !BAD.includes(x[0]));
    const worst = g.subs.filter(x => x[2] != null && x[2] < 90).sort((a, b) => a[2] - b[2])[0], bad = ts.filter(t => BAD.includes(t.setup));
    const TIP = { plan: n => `Only ${ts.filter(t => t.plan).length} of ${ts.filter(t => t.plan != null).length} trades followed your plan. Write the plan before the open and trade only that.`,
      wait: () => `${bad.length} trade${bad.length === 1 ? '' : 's'} had no real setup (guessed, FOMO or tilt) and made ${money(Math.round(sum(bad)))}. Wait for your setups.`,
      cut: () => 'Some losers ran past the stop you set. Take the stop when it hits.', rash: () => `Tilt and FOMO trades cost you ${money(Math.round(sum(ts.filter(t => RASH.includes(t.setup)))))}. Try a 15 minute break after any red trade.`,
      size: () => 'Your size jumped on some trades. Keep the same size until the week is green.' };
    const gk = 'oneind_jr_goal_' + ymd(S.wk), wl = new Date(S.wk).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { top: `<div class="jg-weeks"><button type="button" class="jr-x" data-wk="-1">‹</button>${weeks.map(k => { const s = grades(A.filter(t => t.at >= k && t.at < k + 7 * DAY)).score; return `<button type="button" data-wkat="${k}" class="${k === S.wk ? 'on' : ''}" style="--gc:${gcol(s)}"><b>${letter(s)}</b><small>${new Date(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small></button>`; }).join('')}<button type="button" class="jr-x" data-wk="1">›</button></div>`, B: {
      grade: `<div class="jr-card jg-grade" style="--gc:${gcol(g.score)}"><small>WEEK OF ${wl.toUpperCase()}</small><b class="jg-l">${letter(g.score)}</b><div class="jg-net ${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}">${money(Math.round(net))}</div><p class="note">${ts.length} trade${ts.length === 1 ? '' : 's'} · ${ts.length ? Math.round(w.length / ts.length * 100) : 0}% wins · PF ${gl ? (gw / gl).toFixed(1) : gw ? '∞' : '–'}</p></div>`,
      subs: `<div class="jr-card jg-subs"><h3>Subjects</h3>${g.subs.map(([, l, v]) => `<div class="jg-s"><span>${l}</span><i><em style="width:${v ?? 0}%;background:${gcol(v)}"></em></i><b style="color:${gcol(v)}">${letter(v)}</b></div>`).join('')}</div>`,
      set: `<div class="jr-card jg-set"><h3>By setup</h3>${bys.length ? bys.map(([k, b]) => `<div class="jg-r">${k === 'No setup' ? '<span class="note">No setup</span>' : stag(k)}<span>${b.w}/${b.n}</span><b class="${b.p > 0 ? 'pos' : b.p < 0 ? 'neg' : ''}">${money(Math.round(b.p))}</b></div>`).join('') : '<p class="note">No trades this week.</p>'}</div>`,
      keep: `<div class="jr-card jg-keep"><h3>✓ Keep doing</h3><p>${best ? `${esc(best[0])}: ${best[1].w} for ${best[1].n}, ${money(Math.round(best[1].p))}. Your best money this week.` : ts.length ? 'Find one thing that worked and do more of it.' : 'No trades logged this week.'}</p></div>`,
      fix: `<div class="jr-card jg-fix"><h3>✗ Fix this</h3><p>${worst ? TIP[worst[0]]() : ts.length ? 'Nothing big. Keep doing what you\'re doing.' : '–'}</p></div>`,
      goal: `<div class="jr-card jg-goal"><h3>Goal for next week</h3><textarea rows="2" maxlength="200" data-goal="${gk}" placeholder="e.g. Zero FOMO trades. Max 3 trades a day.">${esc(LS(gk) || '')}</textarea></div>` } };
  }
  // small boxes that fill the journal page (J 12:58am ET 15 Dec "fill the empty space, you can add things from other tabs")
  function weekBox() {
    const A = all().sort((a, b) => b.at - a.at), w0 = wkStart(Date.now()), ts = A.filter(t => t.at >= w0), g = grades(ts), net = sum(ts), days = {};
    A.forEach(t => { const k = tday(t.at); days[k] = (days[k] || 0) + pnl(t); }); const dk = Object.keys(days).sort().reverse();
    let gs = 0; for (const k of dk) { if (days[k] > 0) gs++; else break; } let ps = 0; for (const t of A) { if (t.plan === true) ps++; else break; }
    const d20 = grades(A.slice(0, 20)).score, it = (l, v, c = '') => `<div><small>${l}</small><b class="${c}">${v}</b></div>`;
    return `<div class="jr-card jr-wk"><h3>This week <button type="button" class="jr-x" data-goview="journal">Report card ›</button></h3>
      <div class="jr-wkg"><b class="jr-wkl" style="--gc:${gcol(g.score)}">${letter(g.score)}</b><div class="jr-wkn"><span class="${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}">${money(Math.round(net))}</span><small>${ts.length} trade${ts.length === 1 ? '' : 's'} · ${ts.length ? pct(ts, t => pnl(t) > 0) + '% wins' : 'no trades yet'}</small></div></div>
      <div class="jr-wks">${it('🔥 Green days', gs, gs ? 'pos' : '')}${it('📋 Plan streak', ps)}${it('🎯 Discipline', d20 == null ? '–' : d20 + '%', '')}</div></div>`;
  }
  function goalBox() {
    const k = 'oneind_jr_goal_' + ymd(wkStart(Date.now()));
    return `<div class="jr-card jr-gl"><h3>Goal for this week</h3><textarea rows="3" maxlength="200" data-goal="${k}" placeholder="e.g. Zero FOMO trades. Max 3 trades a day. Only A+ and FBD.">${esc(LS(k) || '')}</textarea><p class="note">Saved on your account. It shows on your Report card too.</p></div>`;
  }
  function setupBox(ts) {
    const by = {}; ts.forEach(t => { const k = t.setup || 'No setup'; const b = by[k] = by[k] || { n: 0, w: 0, p: 0 }; b.n++; b.p += pnl(t); if (pnl(t) > 0) b.w++; });
    const bys = Object.entries(by).sort((a, b) => b[1].p - a[1].p), mx = Math.max(1, ...bys.map(x => Math.abs(x[1].p)));
    return `<div class="jr-card jr-sbx"><h3>By setup <small>${MONS[S.m]} ${S.y}</small></h3>${bys.length ? bys.map(([k, b]) => `<div class="jr-sr">${k === 'No setup' ? '<span class="note">No setup</span>' : stag(k)}<i><em class="${b.p >= 0 ? 'p' : 'n'}" style="width:${Math.round(Math.abs(b.p) / mx * 100)}%"></em></i><span>${b.w}/${b.n}</span><b class="${b.p > 0 ? 'pos' : b.p < 0 ? 'neg' : ''}">${money(Math.round(b.p))}</b></div>`).join('') : '<p class="note">No trades this month yet.</p>'}
      <p class="note">Wins / trades and net for each setup. <button type="button" class="jr-x" data-goview="hud">Game HUD ›</button></p></div>`;
  }
  // Overall never scrolls (J 8:42pm ET 16 Dec "no scroll bar for anything but the trades box"): if it is taller than the Report card box it zooms down to fit
  function fitOv() { (root || document).querySelectorAll('.jr-rcw[data-v=ov]>.jr-ovp').forEach(o => { const i = o.firstElementChild; if (!i) return; i.style.zoom = ''; i.style.minHeight = ''; i.classList.remove('zm'); const h = o.clientHeight; if (h < 50 || i.scrollHeight <= h + 1) return;
    i.classList.add('zm'); let z = h / i.scrollHeight; for (let k = 0; k < 6; k++) { i.style.zoom = z.toFixed(4); const ah = i.getBoundingClientRect().height; if (Math.abs(ah - h) < 2) break; z = Math.max(.5, Math.min(1, z * h / ah)); }
    if (i.getBoundingClientRect().height > h + 1) z *= .98; i.style.zoom = z.toFixed(4); i.style.minHeight = Math.floor(h / z) + 'px'; }); }
  // Equity stats: every number must fit its tile, never cut off with "…" (J 9:29pm ET 16 Dec "the numbers HAVE to fit in the box")
  // too long at 12px → short money like +$12.8K (J 9:30pm ET 16 Dec "you can use like 12.8k"); full value in the tooltip
  const kShort = t => t.replace(/([+\u2212-]?)\$([\d,]+(?:\.\d+)?)/g, (m, sg, n) => { const v = +n.replace(/,/g, ''); if (v < 1000) return m; const s2 = v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M' : (v / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K'; return sg + '$' + s2; });
  function fitEqs() { (root || document).querySelectorAll('.jr-eqs b').forEach(b => { if (b.dataset.full != null) b.innerHTML = b.dataset.full; b.style.removeProperty('font-size'); b.style.whiteSpace = 'nowrap'; b.style.textOverflow = 'clip'; const f0 = parseFloat(getComputedStyle(b).fontSize), w = b.clientWidth; if (!w) return;
    const shrink = min => { let f = f0; b.style.removeProperty('font-size'); while (b.scrollWidth > w + 0.5 && f > min) { f -= .5; b.style.setProperty('font-size', f + 'px', 'important'); } return b.scrollWidth <= w + 0.5; };
    if (shrink(12)) return; const full = b.innerHTML; b.dataset.full = full; b.title = b.textContent; b.innerHTML = kShort(full); if (!shrink(12)) shrink(8); }); }
  function fitBig() { fitEqs(); (root || document).querySelectorAll('.jh-st b, .jh-ys b').forEach(b => { b.style.fontSize = ''; const max = parseFloat(getComputedStyle(b).fontSize); let f = max; const w = b.parentNode.clientWidth; if (!w) return; b.style.whiteSpace = 'nowrap'; while (b.scrollWidth > w && f > 11) { f -= 1; b.style.setProperty('font-size', f + 'px', 'important'); } }); }
  function hud() {
    const A = all().sort((a, b) => b.at - a.at), g = grades(A.slice(0, 20)), days = {}; A.forEach(t => { const k = tday(t.at); days[k] = (days[k] || 0) + pnl(t); });
    const dk = Object.keys(days).sort().reverse(); let gs = 0; for (const k of dk) { if (days[k] > 0) gs++; else break; }
    let ps = 0; for (const t of A) { if (t.plan === true) ps++; else break; }
    let nt = 0; for (const k of dk) { if (A.some(t => tday(t.at) === k && RASH.includes(t.setup))) break; nt++; }
    let mx = 0, run = 0; dk.slice().reverse().forEach(k => { run = days[k] > 0 ? run + 1 : 0; mx = Math.max(mx, run); });
    const now = new Date(), mo = A.filter(t => { const d = new Date(t.at); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }), yt = A.filter(t => new Date(t.at).getFullYear() === S.y);
    const yd = dk.filter(k => +k.slice(0, 4) === S.y).map(k => days[k]), bestD = yd.length ? Math.max(...yd) : null;
    const months = {}; A.forEach(t => { const k = ymd(t.at).slice(0, 7); months[k] = (months[k] || 0) + pnl(t); });
    const wks = {}; A.forEach(t => { const k = wkStart(t.at); (wks[k] = wks[k] || []).push(t); });
    const ap = A.filter(t => t.setup === 'A+').length, gd = Object.values(days).filter(v => v > 0).length;
    const B = [['🎯', '10 A+ trades', ap >= 10, `${ap}/10`], ['🧊', 'No-tilt week', Object.values(wks).some(w => w.length >= 3 && !w.some(t => RASH.includes(t.setup))), '3+ trades, no tilt or FOMO'], ['📈', '$10k month', Object.values(months).some(v => v >= 10000), 'best ' + money(Math.round(Math.max(0, ...Object.values(months))))],
      ['🔥', '5 green days in a row', mx >= 5, `best ${mx}`], ['🏆', '20 green days', gd >= 20, `${gd}/20`], ['👑', '100 trades logged', A.length >= 100, `${A.length}/100`]];
    const sc = g.score ?? 0, C = 2 * Math.PI * 72, st = (l, v, c = '') => `<div><small>${l}</small><b class="${c}">${v}</b></div>`;
    // YEAR = 12 small month calendars (Mon-Fri), each with its month P&L; fits any box width, no sideways scroll (J 8:38pm ET 16 Dec "needs a revamp")
    const mxa = Math.max(1, ...yd.map(Math.abs)), tone = v => { const a = Math.abs(v) / mxa; return v > 0 ? (a > .5 ? 'hp3' : a > .2 ? 'hp2' : 'hp1') : v < 0 ? (a > .5 ? 'hn3' : a > .2 ? 'hn2' : 'hn1') : 'hz'; };
    const yNet = yd.reduce((a, b) => a + b, 0), yDays = yd.length, yGreen = yd.filter(v => v > 0).length;
    const mcal = mi => { const f = new Date(S.y, mi, 1), lead = (f.getDay() + 6) % 7, n = new Date(S.y, mi + 1, 0).getDate(), out = []; let mt = 0, md = 0;
      for (let k = 0; k < (lead > 4 ? 0 : lead); k++) out.push('<i class="e"></i>');
      for (let dd = 1; dd <= n; dd++) { const dt = new Date(S.y, mi, dd), wd = dt.getDay(); if (wd === 0 || wd === 6) continue; const key = ymd(dt), v = days[key];
        if (v != null) { mt += v; md++; } out.push(v == null ? `<i title="${dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · no trades"></i>` : `<i class="hd ${tone(v)}" data-hday="${key}" title="${dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${money(Math.round(v))}"></i>`); }
      return `<div class="jh-mo${md ? ' on' : ''}"><div class="jh-mh"><b>${MONS[mi]}</b><span class="${mt > 0 ? 'pos' : mt < 0 ? 'neg' : ''}">${md ? money(Math.round(mt)) : ''}</span></div><div class="jh-md">${out.join('')}</div></div>`; };
    return { B: {
      main: `<div class="jr-card jh-main"><svg viewBox="0 0 170 170" class="jh-ring"><circle cx="85" cy="85" r="72" fill="none" stroke="#18221a" stroke-width="14"/><circle cx="85" cy="85" r="72" fill="none" stroke="${gcol(g.score)}" stroke-width="14" stroke-dasharray="${(sc / 100 * C).toFixed(1)} ${C.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 85 85)"/><text x="85" y="92" text-anchor="middle" fill="#eef3ee" font-size="44" font-weight="800">${g.score ?? '–'}</text><text x="85" y="114" text-anchor="middle" fill="#93a093" font-size="10" letter-spacing="2">DISCIPLINE</text></svg>
      <div class="jh-st">${st('🔥 Green-day streak', gs, gs ? 'pos' : '')}${st('📋 Plan streak', ps)}${st('🧊 Days without tilt', nt)}${st('Net this month', money(Math.round(sum(mo))), sum(mo) > 0 ? 'pos' : sum(mo) < 0 ? 'neg' : '')}${st('Best day ' + S.y, bestD != null ? money(Math.round(bestD)) : '–')}${st('Win rate ' + S.y, yt.length ? pct(yt, t => pnl(t) > 0) + '%' : '–')}</div>
      <p class="note jh-n">Discipline = your last 20 trades graded on plan, setups, stops, tilt/FOMO and sizing.</p></div>`,
      badges: `<div class="jr-card jh-b"><h3>Badges</h3><div class="jh-bg">${B.map(([i, l, ok, p]) => `<div class="${ok ? 'on' : ''}" title="${esc(p)}"><span>${i}</span><b>${l}</b><small>${ok ? 'Unlocked' : esc(p)}</small></div>`).join('')}</div></div>`,
      heat: `<div class="jr-card jh-heat"><h3>${S.y} trading year <span class="jh-yn"><button type="button" class="jr-x" data-hy="-1">‹</button><button type="button" class="jr-x" data-hy="1">›</button></span></h3><div class="jh-ys"><span><b class="${yNet > 0 ? 'pos' : yNet < 0 ? 'neg' : ''}">${yDays ? money(Math.round(yNet)) : '–'}</b> net</span><span><b>${yDays}</b> days traded</span><span><b class="pos">${yGreen}</b> green</span><span><b class="neg">${yDays - yGreen}</b> red</span><span class="jh-lg"><i class="hn3"></i><i class="hn1"></i><i></i><i class="hp1"></i><i class="hp3"></i></span></div><div class="jh-yr">${MONS.map((_, mi) => mcal(mi)).join('')}</div></div>` } };
  }
  const PICS = new Map(); // chart pictures already fetched for Trade history (J 1:06am ET 15 Dec)
  const COLS = [['pic', 'Chart'], ['at', 'Date'], ['sym', 'Sym'], ['side', 'Side'], ['setup', 'Setup'], ['qty', 'Qty'], ['entry', 'Entry'], ['exit', 'Exit'], ['stop', 'Stop'], ['pts', 'Pts'], ['r', 'R'], ['plan', 'Plan'], ['fees', 'Fees'], ['pa', 'Props'], ['pnl', 'P&L']];
  const cval = (t, k) => k === 'pic' ? +!!t.pic : k === 'pts' ? pts(t) : k === 'r' ? rOf(t) : k === 'pnl' ? pnl(t) : k === 'plan' ? (t.plan == null ? -1 : +t.plan) : k === 'pa' ? (t.pa || []).length : t[k];
  function tq(ts) {
    const toks = S.q.toLowerCase().trim().split(/\s+/).filter(Boolean); if (!toks.length) return ts;
    return ts.filter(t => toks.every(tok => { const m = tok.match(/^(\w+)[=:](.*)$/); if (!m) return [t.sym, t.setup, t.notes, t.lesson].join(' ').toLowerCase().includes(tok);
      const vs = m[2].split(',').filter(Boolean), k = m[1]; if (!vs.length) return true;
      if (k === 'sym' || k === 'ticker') return vs.includes(String(t.sym).toLowerCase());
      if (k === 'setup') return vs.some(v => String(t.setup || '').toLowerCase().startsWith(v));
      if (k === 'side') return vs.some(v => (t.side === 'S' ? 'short' : 'long').startsWith(v));
      if (k === 'plan') return vs.some(v => ['yes', 'y', '1', 'true'].includes(v) ? t.plan === true : ['no', 'n', '0', 'false'].includes(v) ? t.plan === false : false);
      if (k === 'win') return vs.some(v => ['yes', 'y', '1'].includes(v) ? pnl(t) > 0 : pnl(t) <= 0);
      return true; }));
  }
  function termBody() {
    const ts = tq(all()).sort((a, b) => { const x = cval(a, S.sort.k), y = cval(b, S.sort.k); return (x == null) - (y == null) || (x < y ? -1 : x > y ? 1 : 0) * S.sort.d; });
    const w = ts.filter(t => pnl(t) > 0), gw = sum(w), gl = -sum(ts.filter(t => pnl(t) < 0)), rs = ts.map(rOf).filter(v => v != null); let c = 0, pk = 0, dd = 0;
    ts.slice().sort((a, b) => a.at - b.at).forEach(t => { c += pnl(t); pk = Math.max(pk, c); dd = Math.min(dd, c - pk); });
    const cell = (t, k) => { const v = cval(t, k); if (k === 'pic') return t.pic ? `<button type="button" class="jt-th" data-tpic="${t.id}" title="Show the chart"><span>📷</span></button>` : t.ai ? '<span class="note">✨</span>' : '<span class="note">–</span>'; if (k === 'at') return fdt(t.at); if (k === 'side') return `<span class="${t.side === 'S' ? 'S' : 'L'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</span>`; if (k === 'setup') return t.setup ? `<span style="color:${scol(t.setup)}">${esc(t.setup)}</span>` : '';
      if (k === 'plan') return t.plan == null ? '–' : t.plan ? '<span class="pos">✓</span>' : '<span class="neg">✗</span>'; if (k === 'pnl') return `<b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b>`;
      if (k === 'pts' || k === 'r') return v == null ? '–' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${(v > 0 ? '+' : '') + (k === 'r' ? v.toFixed(1) : px(Math.round(v * 100) / 100))}</span>`; if (k === 'fees') return v ? money(v, false) : '–'; if (k === 'pa') { const n = paOf(t).length; return t.sample ? (n ? '👥 ' + n : '–') : `<button type="button" class="jr-pab${n ? '' : ' jr-pa0'}" data-pab="${t.id}">👥 ${n || '+'}</button>`; } return k === 'sym' ? esc(v) : px(v); };
    return `<div class="jr-tw"><table class="jt"><thead><tr>${COLS.map(([k, l]) => `<th data-sort="${k}" class="${S.sort.k === k ? 'on' : ''}${k === 'pnl' ? ' r' : ''}">${l}${S.sort.k === k ? (S.sort.d > 0 ? ' ▴' : ' ▾') : ''}</th>`).join('')}</tr></thead>
      <tbody>${ts.slice(0, 500).map(t => `<tr data-tid="${t.id}">${COLS.map(([k]) => `<td${k === 'pnl' ? ' class="r"' : ''}>${cell(t, k)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${COLS.length}" class="note">No trades match.</td></tr>`}</tbody></table></div>
      <div class="jt-sum"><span>ROWS ${ts.length}</span><span>NET <b class="${c > 0 ? 'pos' : c < 0 ? 'neg' : ''}">${money(Math.round(sum(ts)))}</b></span><span>WIN ${ts.length ? Math.round(w.length / ts.length * 100) : 0}%</span><span>PF ${gl ? (gw / gl).toFixed(2) : gw ? '∞' : '–'}</span><span>AVG R ${rs.length ? (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) : '–'}</span><span>MAX DD <b class="neg">${money(Math.round(dd))}</b></span></div>`;
  }
  function term() {
    return `<div class="jr-card jt-wrap"><div class="jt-q"><span>&gt;</span><input data-q value="${esc(S.q)}" placeholder="filter: setup=A+,FBD side=long plan=yes sym=ES win=no  (or any word from your notes)" spellcheck="false" autocomplete="off"></div><div class="jt-body">${termBody()}</div></div>`;
  }
  // RUN REPORT tab (J 1:41pm ET 16 Dec): every filter we could think of, then one button builds a report off the trades inside them. Filters are saved on the account.
  const RF0 = () => ({ per: 'all', from: '', to: '', sym: [], side: [], setup: [], res: [], plan: [], mood: [], dow: [], pa: [], tf: '', tt: '', qmin: '', qmax: '', pmin: '', pmax: '', rmin: '', rmax: '', stop: '', pic: '', note: '', kw: '' });
  const rfGet = () => { try { return Object.assign(RF0(), JSON.parse(LS('oneind_jr_rptf') || '{}')); } catch { return RF0(); } };
  const RPER = [['all', 'All time'], ['today', 'Today'], ['yest', 'Yesterday'], ['wk', 'This week'], ['lwk', 'Last week'], ['mo', 'This month'], ['lmo', 'Last month'], ['q', 'This quarter'], ['ytd', 'This year'], ['ly', 'Last year'], ['d7', 'Last 7 days'], ['d30', 'Last 30 days'], ['d90', 'Last 90 days'], ['cus', 'Custom dates']];
  const DOWS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const rpSpan = f => { const n = new Date(), d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), y = n.getFullYear(), m = n.getMonth(), wk = wkStart(Date.now());
    switch (f.per) { case 'today': return [d0, d0 + DAY]; case 'yest': return [d0 - DAY, d0]; case 'wk': return [wk, wk + 7 * DAY]; case 'lwk': return [wk - 7 * DAY, wk];
      case 'mo': return [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime()]; case 'lmo': return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()];
      case 'q': { const q = m - m % 3; return [new Date(y, q, 1).getTime(), new Date(y, q + 3, 1).getTime()]; } case 'ytd': return [new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime()]; case 'ly': return [new Date(y - 1, 0, 1).getTime(), new Date(y, 0, 1).getTime()];
      case 'd7': return [d0 - 6 * DAY, d0 + DAY]; case 'd30': return [d0 - 29 * DAY, d0 + DAY]; case 'd90': return [d0 - 89 * DAY, d0 + DAY];
      case 'cus': return [f.from ? new Date(f.from + 'T00:00').getTime() : -Infinity, f.to ? new Date(f.to + 'T00:00').getTime() + DAY : Infinity]; default: return [-Infinity, Infinity]; } };
  const resKey = t => { const v = pnl(t); return v > 0 ? 'Win' : v < 0 ? 'Loss' : 'Breakeven'; };
  const moodKey = t => (t.mood ? MOODN[t.mood - 1] : 'Not marked');
  const tmin = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const numOk = (v, lo, hi) => (lo === '' || (v != null && v >= +lo)) && (hi === '' || (v != null && v <= +hi));
  const rpPass = (t, f) => { const [a, b] = rpSpan(f), d = new Date(t.at), mi = d.getHours() * 60 + d.getMinutes(), tf = tmin(f.tf), tt = tmin(f.tt), has = (k, v) => !f[k].length || f[k].includes(v);
    return t.at >= a && t.at < b && has('sym', t.sym) && has('side', sideKey(t)) && has('setup', setKey(t)) && has('res', resKey(t)) && has('plan', planKey(t)) && has('mood', moodKey(t)) && has('dow', DOWS[(d.getDay() + 6) % 7])
      && (!f.pa.length || (t.pa || []).some(id => f.pa.includes(String(id))) || (f.pa.includes('none') && !(t.pa || []).length))
      && (tf == null || mi >= tf) && (tt == null || mi <= tt) && numOk(t.qty, f.qmin, f.qmax) && numOk(pnl(t), f.pmin, f.pmax) && numOk(rOf(t), f.rmin, f.rmax)
      && (!f.stop || (f.stop === 'y') === (t.stop != null)) && (!f.pic || (f.pic === 'y') === !!t.pic) && (!f.note || (f.note === 'y') === !!((t.notes || '') + (t.lesson || '')).trim())
      && (!f.kw.trim() || f.kw.toLowerCase().split(/\s+/).filter(Boolean).every(w => [t.sym, t.setup, t.notes, t.lesson, t.ai].join(' ').toLowerCase().includes(w))); };
  // ONE filter panel for Run report, the top Filter and every box (J 2:07pm ET 16 Dec)
  function fGrid(f) {
    const ticks = [...new Set(S.trades.map(t => t.sym))].sort(), sets = setups().concat(S.trades.some(t => !t.setup) ? ['No setup'] : []);
    const chips = (k, h, vals, lab = esc) => vals.length ? `<fieldset class="rp-fs"><legend>${h}</legend><div class="rp-ch">${vals.map(v => { const [val, l] = Array.isArray(v) ? v : [v, v]; return `<button type="button" data-rfk="${k}" data-v="${esc(val)}" class="${f[k].includes(String(val)) ? 'on' : ''}">${lab(l)}</button>`; }).join('')}</div></fieldset>` : '';
    const num = (k1, k2, h, ph) => `<fieldset class="rp-fs"><legend>${h}</legend><div class="rp-rg"><input type="number" step="any" data-rfn="${k1}" value="${esc(f[k1])}" placeholder="min${ph ? ' ' + ph : ''}"><span>to</span><input type="number" step="any" data-rfn="${k2}" value="${esc(f[k2])}" placeholder="max${ph ? ' ' + ph : ''}"></div></fieldset>`;
    const yn = (k, h, y, n) => `<fieldset class="rp-fs"><legend>${h}</legend><div class="rp-ch rp-one">${[['', 'Any'], ['y', y], ['n', n]].map(([v, l]) => `<button type="button" data-rf1="${k}" data-v="${v}" class="${f[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div></fieldset>`;
    const pa = (S.pa || []).map(a => [String(a.id), (a.firm ? a.firm + ' ' : '') + (a.name || '')]), gs = paGroups(), gOn = g => { const ids = Object.keys(gIds(g)); return ids.length && ids.every(id => f.pa.includes(id)); };
    const tpl = gs.length ? `<div class="rp-ch rp-tpl"><span class="note">Prop templates:</span>${gs.map((g, i) => `<button type="button" data-rfg="${i}" class="${gOn(g) ? 'on' : ''}">👥 ${esc(g.n)}</button>`).join('')}</div>` : '';
    return `<div class="rp-grid">
        <fieldset class="rp-fs rp-wide"><legend>Time period</legend><div class="rp-rg"><select data-rfs="per">${RPER.map(([k, l]) => `<option value="${k}"${f.per === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <span class="rp-cus"${f.per === 'cus' ? '' : ' hidden'}><input type="date" data-rfn="from" value="${esc(f.from)}"><span>to</span><input type="date" data-rfn="to" value="${esc(f.to)}"></span></div></fieldset>
        ${chips('sym', 'Tickers', ticks)}${chips('side', 'Side', ['Long', 'Short'])}${chips('res', 'Result', ['Win', 'Loss', 'Breakeven'])}
        ${chips('setup', 'Setups', sets, x => x === 'No setup' ? x : stag(x))}${chips('plan', 'Followed plan', ['Followed', 'Broke it', 'Not marked'])}
        ${chips('mood', 'How I felt', MOODN.map((n, i) => [n, MOODS[i] + ' ' + n]).concat([['Not marked', 'Not marked']]))}${chips('dow', 'Day of the week', DOWS)}
        <fieldset class="rp-fs"><legend>Time of day (entry)</legend><div class="rp-rg"><input type="time" data-rfn="tf" value="${esc(f.tf)}"><span>to</span><input type="time" data-rfn="tt" value="${esc(f.tt)}"></div></fieldset>
        ${num('qmin', 'qmax', 'Contracts')}${num('pmin', 'pmax', 'P&L per trade ($)')}${num('rmin', 'rmax', 'R multiple')}
        ${S.noprops ? '' : (pa.length ? chips('pa', 'Prop accounts', pa.concat([['none', 'No account tagged']])).replace('<div class="rp-ch">', tpl + '<div class="rp-ch">') : '')}
        ${yn('stop', 'Stop logged', 'Has a stop', 'No stop')}${yn('pic', 'Chart picture', 'Has a picture', 'No picture')}${yn('note', 'Notes or lesson', 'Has notes', 'No notes')}
        <fieldset class="rp-fs rp-wide"><legend>Words in notes, lesson or setup</legend><input data-rfn="kw" value="${esc(f.kw)}" placeholder="e.g. chased, news, revenge"></fieldset>
      </div>`;
  }
  function wireGrid(box, f, ch) {
    const paSync = () => { box.querySelectorAll('[data-rfk=pa]').forEach(b => b.classList.toggle('on', f.pa.includes(b.dataset.v))); const gs = paGroups(); box.querySelectorAll('[data-rfg]').forEach(b => { const ids = Object.keys(gIds(gs[+b.dataset.rfg] || {})); b.classList.toggle('on', !!ids.length && ids.every(id => f.pa.includes(id))); }); };
    box.querySelectorAll('[data-rfk]').forEach(b => b.onclick = () => { const k = b.dataset.rfk, v = b.dataset.v, a = f[k], i = a.indexOf(v); if (i < 0) a.push(v); else a.splice(i, 1); b.classList.toggle('on', i < 0); if (k === 'pa') paSync(); ch(); });
    box.querySelectorAll('[data-rfg]').forEach(b => b.onclick = () => { const ids = Object.keys(gIds(paGroups()[+b.dataset.rfg] || {})); const on = ids.every(id => f.pa.includes(id)); f.pa = on ? f.pa.filter(id => !ids.includes(id)) : [...new Set([...f.pa, ...ids])]; paSync(); ch(); });
    box.querySelectorAll('[data-rf1]').forEach(b => b.onclick = () => { f[b.dataset.rf1] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); ch(); });
    box.querySelectorAll('[data-rfn]').forEach(i => i.oninput = () => { f[i.dataset.rfn] = i.value; ch(); });
    const per = box.querySelector('[data-rfs=per]'); if (per) per.onchange = e => { f.per = e.target.value; box.querySelector('.rp-cus').hidden = f.per !== 'cus'; ch(); };
  }
  function rptForm() {
    const f = S.rf = S.rf || rfGet();
    return `<div class="jr-card rp-f"><div class="rp-top"><h3>Run report</h3><p class="note">Pick any filters, then hit Run report. Nothing ticked in a group means all of it.</p></div>
      ${fGrid(f)}<div class="rp-act"><button type="button" class="btn sm" data-rprun>▶ Run report</button><button type="button" class="btn ghost sm" data-rpreset>Reset filters</button><span class="rp-n note"></span></div></div>
      <div class="rp-out">${S.rpOn ? rptOut() : ''}</div>`;
  }
  function rpGroup(ts, key, order) { const m = new Map(); ts.forEach(t => { const k = key(t); const g = m.get(k) || m.set(k, []).get(k); g.push(t); });
    const rows = [...m.entries()].map(([k, a]) => { const w = a.filter(t => pnl(t) > 0), gw = sum(w), gl = -sum(a.filter(t => pnl(t) < 0)); return { k, n: a.length, wr: Math.round(w.length / a.length * 100), net: sum(a), avg: sum(a) / a.length, pf: gl ? gw / gl : gw ? Infinity : null }; });
    return order ? rows.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)) : rows.sort((a, b) => b.net - a.net); }
  const rpCls = v => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
  const rpM = v => `<b class="${rpCls(v)}">${money(Math.round(v * 100) / 100)}</b>`;
  function rpTable(h, rows, lab = esc) { return rows.length ? `<div class="rp-bk"><h4>${h}</h4><table class="rp-t"><thead><tr><th></th><th>Trades</th><th>Win %</th><th>Net</th><th>Avg</th><th>PF</th></tr></thead><tbody>${rows.map(r => `<tr><td>${lab(r.k)}</td><td>${r.n}</td><td>${r.wr}%</td><td>${rpM(r.net)}</td><td>${rpM(r.avg)}</td><td>${r.pf == null ? '–' : r.pf === Infinity ? '∞' : r.pf.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>` : ''; }
  function rptOut() {
    const f = S.rf, ts = S.trades.filter(t => rpPass(t, f) && on(t)).sort((a, b) => a.at - b.at);
    const per = (RPER.find(x => x[0] === f.per) || RPER[0])[1], nf = ['sym', 'side', 'setup', 'res', 'plan', 'mood', 'dow', 'pa'].filter(k => f[k].length).length + ['tf', 'tt', 'qmin', 'qmax', 'pmin', 'pmax', 'rmin', 'rmax', 'stop', 'pic', 'note', 'kw'].filter(k => String(f[k]).trim()).length;
    const head = `<div class="rp-hd"><h3>Report · ${esc(per)}${f.per === 'cus' && (f.from || f.to) ? ` <small>${esc(f.from || '…')} to ${esc(f.to || '…')}</small>` : ''}</h3><span class="note">${ts.length} trade${ts.length === 1 ? '' : 's'}${nf ? ` · ${nf} filter${nf === 1 ? '' : 's'} on` : ' · no other filters'}${S.sample ? ' · Sample data' : ''}</span><span class="sp"></span>${ts.length ? '<button type="button" class="btn ghost sm" data-rpcsv>Export CSV</button><button type="button" class="btn ghost sm" data-rpprint>Print</button>' : ''}</div>`;
    if (!ts.length) return `<div class="jr-card rp-res">${head}<p class="note">No trades match these filters.</p></div>`;
    const W = ts.filter(t => pnl(t) > 0), Lo = ts.filter(t => pnl(t) < 0), gw = sum(W), gl = -sum(Lo), net = sum(ts), rs = ts.map(rOf).filter(v => v != null);
    let c = 0, pk = 0, dd = 0, sw = 0, sl = 0, bw = 0, bl = 0; const curve = [0];
    ts.forEach(t => { const v = pnl(t); c += v; curve.push(c); pk = Math.max(pk, c); dd = Math.min(dd, c - pk); if (v > 0) { sw++; sl = 0; } else if (v < 0) { sl++; sw = 0; } else { sw = 0; sl = 0; } bw = Math.max(bw, sw); bl = Math.max(bl, sl); });
    const days = {}; ts.forEach(t => { const k = tday(t.at); days[k] = (days[k] || 0) + pnl(t); }); const dv = Object.entries(days).sort((a, b) => a[1] - b[1]);
    const fees = ts.reduce((a, t) => a + (t.fees || 0), 0), ptsSum = ts.reduce((a, t) => a + pts(t) * t.qty, 0);
    const tile = (l, v, s = '') => `<div class="rp-k"><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
    const tiles = [tile('Net P&L', rpM(net)), tile('Trades', ts.length, `${W.length}W · ${Lo.length}L · ${ts.length - W.length - Lo.length}BE`), tile('Win rate', Math.round(W.length / ts.length * 100) + '%'), tile('Profit factor', gl ? (gw / gl).toFixed(2) : gw ? '∞' : '–'),
      tile('Avg win', W.length ? rpM(gw / W.length) : '–'), tile('Avg loss', Lo.length ? rpM(-gl / Lo.length) : '–'), tile('Expectancy', rpM(net / ts.length), 'per trade'), tile('Avg R', rs.length ? (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) : '–', rs.length < ts.length ? `${rs.length} with a stop` : ''),
      tile('Largest win', W.length ? rpM(Math.max(...W.map(pnl))) : '–'), tile('Largest loss', Lo.length ? rpM(Math.min(...Lo.map(pnl))) : '–'), tile('Max drawdown', `<b class="neg">${money(Math.round(dd))}</b>`), tile('Streaks', `${bw}W / ${bl}L`, 'longest in a row'),
      tile('Best day', rpM(dv[dv.length - 1][1]), dv[dv.length - 1][0]), tile('Worst day', rpM(dv[0][1]), dv[0][0]), tile('Green days', Math.round(dv.filter(x => x[1] > 0).length / dv.length * 100) + '%', `${dv.length} trading days`), tile('Fees', money(fees, false)),
      tile('Avg contracts', (ts.reduce((a, t) => a + (+t.qty || 0), 0) / ts.length).toFixed(1)), tile('Points × contracts', `<b class="${rpCls(ptsSum)}">${(ptsSum > 0 ? '+' : '') + px(Math.round(ptsSum * 100) / 100)}</b>`)].join('');
    const mn = Math.min(...curve), mx = Math.max(...curve), sp = mx - mn || 1, X = i => (i / (curve.length - 1)) * 1000, Y = v => 8 + (1 - (v - mn) / sp) * 164, z = Y(0);
    const svg = `<svg class="rp-eq" viewBox="0 0 1000 180" preserveAspectRatio="none" role="img" aria-label="Equity curve"><line x1="0" x2="1000" y1="${z}" y2="${z}" stroke="#ffffff22" stroke-dasharray="4 4"/><polyline fill="none" stroke="${net >= 0 ? '#39ff14' : '#ff4d5e'}" stroke-width="2" vector-effect="non-scaling-stroke" points="${curve.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/></svg>`;
    const hr = t => { const h = new Date(t.at).getHours(); return (h % 12 || 12) + (h < 12 ? 'am' : 'pm'); }, hrs = [...Array(24)].map((_, h) => (h % 12 || 12) + (h < 12 ? 'am' : 'pm'));
    const mo = t => { const d = new Date(t.at); return MONS[d.getMonth()] + ' ' + d.getFullYear(); }, mos = [...new Set(ts.map(mo))];
    const pan = new Map((S.pa || []).map(a => [String(a.id), (a.firm ? a.firm + ' ' : '') + (a.name || '')])), paRows = []; if (pan.size) { const m = new Map(); ts.forEach(t => (t.pa || []).forEach(id => { const k = pan.get(String(id)); if (k) (m.get(k) || m.set(k, []).get(k)).push(t); })); m.forEach((a, k) => paRows.push(...rpGroup(a, () => k))); }
    const bks = rpTable('By setup', rpGroup(ts, setKey), x => x === 'No setup' ? x : stag(x)) + rpTable('By ticker', rpGroup(ts, t => t.sym)) + rpTable('By side', rpGroup(ts, sideKey, ['Long', 'Short'])) + rpTable('By day of the week', rpGroup(ts, t => DOWS[(new Date(t.at).getDay() + 6) % 7], DOWS))
      + rpTable('By hour of entry', rpGroup(ts, hr, hrs)) + rpTable('By month', rpGroup(ts, mo, mos)) + rpTable('By plan', rpGroup(ts, planKey, ['Followed', 'Broke it', 'Not marked'])) + rpTable('By how I felt', rpGroup(ts, moodKey, MOODN.concat('Not marked')))
      + rpTable('By contracts', rpGroup(ts, t => t.qty + ' ct', [...new Set(ts.map(t => +t.qty))].sort((a, b) => a - b).map(q => q + ' ct'))) + (paRows.length ? rpTable('By prop account', paRows.sort((a, b) => b.net - a.net)) : '');
    const list = `<div class="rp-bk rp-list"><h4>Trades (${ts.length})</h4><div class="rp-tw"><table class="rp-t"><thead><tr><th>Date</th><th>Ticker</th><th>Side</th><th>Setup</th><th>Qty</th><th>Entry → Exit</th><th>R</th><th>P&L</th></tr></thead><tbody>${ts.slice().reverse().slice(0, 500).map(t => { const r = rOf(t); return `<tr data-rptid="${t.id}"><td>${fdt(t.at)}</td><td>${esc(t.sym)}</td><td class="${t.side === 'S' ? 'S' : 'L'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</td><td>${t.setup ? stag(t.setup) : ''}</td><td>${t.qty}</td><td>${px(t.entry)} → ${px(t.exit)}</td><td>${r == null ? '–' : `<span class="${rpCls(r)}">${(r > 0 ? '+' : '') + r.toFixed(1)}</span>`}</td><td>${rpM(pnl(t))}</td></tr>`; }).join('')}</tbody></table></div></div>`;
    return `<div class="jr-card rp-res">${head}<div class="rp-ks">${tiles}</div><div class="rp-bk"><h4>Equity curve</h4>${svg}</div><div class="rp-bks">${bks}</div>${list}</div>`;
  }
  function wireRpt() {
    const box = root.querySelector('.rp-f'); if (!box) return; const f = S.rf, out = root.querySelector('.rp-out'), n = box.querySelector('.rp-n');
    const save = () => { LS('oneind_jr_rptf', JSON.stringify(f)); n.textContent = S.trades.filter(t => rpPass(t, f)).length + ' trades match'; };
    const run = () => { S.rpOn = true; out.innerHTML = rptOut(); wireOut(); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const wireOut = () => { out.querySelector('[data-rpprint]')?.addEventListener('click', () => { document.documentElement.classList.add('rp-printing'); addEventListener('afterprint', () => document.documentElement.classList.remove('rp-printing'), { once: true }); print(); });
      out.querySelector('[data-rpcsv]')?.addEventListener('click', () => { const ts = S.trades.filter(t => rpPass(t, f) && on(t)).sort((a, b) => a.at - b.at), q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
        const rows = [['Date', 'Ticker', 'Side', 'Setup', 'Contracts', 'Entry', 'Exit', 'Stop', 'R', 'Fees', 'P&L', 'Followed plan', 'Notes']].concat(ts.map(t => [new Date(t.at).toISOString(), t.sym, sideKey(t), t.setup || '', t.qty, t.entry, t.exit, t.stop ?? '', rOf(t) == null ? '' : rOf(t).toFixed(2), t.fees || 0, Math.round(pnl(t) * 100) / 100, planKey(t), t.notes || '']));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'trade-report.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
      out.querySelectorAll('tr[data-rptid]').forEach(r => r.onclick = () => { const t = S.trades.find(x => String(x.id) === r.dataset.rptid); if (!t) return; const d = new Date(t.at); S.y = d.getFullYear(); S.m = d.getMonth(); S.day = ''; S.sel = String(t.id); S.edit = null; setView('journal'); }); };
    wireGrid(box, f, save);
    box.querySelector('[data-rprun]').onclick = run;
    box.querySelector('[data-rpreset]').onclick = () => { S.rf = RF0(); LS('oneind_jr_rptf', JSON.stringify(S.rf)); S.rpOn = false; draw(); };
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); run(); } });
    save(); wireOut();
  }
  const FNAME = { gf: 'every box', stats: 'Stats', list: 'Trades', cal: 'Daily P&L', curve: 'Equity curve' };
  const fSets = () => { try { const a = JSON.parse(LS('oneind_jr_fsets') || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  function fPanel() {
    const k = S.fp, f = S.fw, sv = fSets();
    return `<div class="jr-fp" role="dialog" aria-label="Filter ${esc(FNAME[k])}"><div class="jr-fph"><b>Filter ${esc(FNAME[k])}</b><span class="note">${k === 'gf' ? 'Applies to every box. Each box can add its own on top.' : 'Only this box. The top filter still applies.'}</span><button type="button" class="jr-ddx" data-fpx aria-label="Close">✕</button></div>
      ${sv.length ? `<div class="rp-ch jr-fsv"><span class="note">Saved filters:</span>${sv.map((x, i) => `<span class="jr-gc"><button type="button" data-fsv="${i}">★ ${esc(x.n)}</button><button type="button" data-fsvx="${i}" title="Delete">✕</button></span>`).join('')}</div>` : ''}
      ${fGrid(f)}<div class="rp-act"><button type="button" class="btn sm" data-fpok>Apply</button><button type="button" class="btn ghost sm" data-fpreset>Clear</button><span class="jr-fsn"><input data-fsname placeholder="Name these filters" maxlength="40"><button type="button" class="btn ghost sm" data-fsave>★ Save</button></span><span class="rp-n note"></span></div></div>`;
  }
  function wireFp() {
    root.querySelectorAll('[data-fp]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.fp; if (S.fp === k) { S.fp = ''; draw(); return; } S.fp = k; S.pop = ''; S.edit = null; S.fw = Object.assign(RF0(), JSON.parse(JSON.stringify((k === 'gf' ? S.gf : S.bf[k]) || RF0()))); draw(); });
    const box = root.querySelector('.jr-fp'); if (!box) return; const k = S.fp, f = S.fw, n = box.querySelector('.rp-n');
    const cnt = () => { n.textContent = S.trades.filter(t => rpPass(t, f) && (k === 'gf' || rpPass(t, S.gf))).length + ' trades match'; };
    const shut = () => { S.fp = ''; draw(); };
    const apply = () => { if (k === 'gf') { S.gf = f; LS('oneind_jr_gf', JSON.stringify(f)); } else { if (FON(f)) S.bf[k] = f; else delete S.bf[k]; LS('oneind_jr_bf', JSON.stringify(S.bf)); } shut(); };
    wireGrid(box, f, cnt); cnt();
    box.querySelector('[data-fpx]').onclick = shut; box.querySelector('[data-fpok]').onclick = apply;
    box.querySelector('[data-fpreset]').onclick = () => { S.fw = RF0(); draw(); };
    box.querySelector('[data-fsave]').onclick = () => { const nm = box.querySelector('[data-fsname]').value.trim() || 'My filters'; const a = fSets().filter(x => x.n !== nm); a.push({ n: nm, f }); LS('oneind_jr_fsets', JSON.stringify(a.slice(-20))); draw(); };
    box.querySelectorAll('[data-fsv]').forEach(b => b.onclick = () => { const x = fSets()[+b.dataset.fsv]; if (x) { S.fw = Object.assign(RF0(), JSON.parse(JSON.stringify(x.f))); draw(); } });
    box.querySelectorAll('[data-fsvx]').forEach(b => b.onclick = () => { const a = fSets(); a.splice(+b.dataset.fsvx, 1); LS('oneind_jr_fsets', JSON.stringify(a)); draw(); });
    box.addEventListener('click', e => e.stopPropagation()); box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([data-fsname])')) { e.preventDefault(); apply(); } });
    const btn = root.querySelector(`[data-fp="${k}"]`); if (btn && innerWidth > 700) { const R = root.getBoundingClientRect(), r = btn.getBoundingClientRect(), w = box.offsetWidth; box.style.left = Math.max(0, Math.min(r.left - R.left, root.clientWidth - w)) + 'px'; box.style.top = (r.bottom - R.top + 6) + 'px'; }
    else if (btn) box.style.top = (btn.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 6) + 'px';
    if (!root._fpOut) { root._fpOut = 1; document.addEventListener('click', e => { if (!root.isConnected || !S.fp || e.target.closest('.jr-fp,[data-fp]') || !e.target.isConnected) return; S.fp = ''; draw(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.isConnected && S.fp) { S.fp = ''; draw(); } }); }
  }
  function eqTip(c, t) {
    root.querySelectorAll('.jr-eqtip').forEach(x => x.remove()); const card = c.closest('.jr-card'), v = pnl(t), r = rOf(t), sv = c.ownerSVGElement;
    const tip = document.createElement('div'); tip.className = 'jr-eqtip';
    tip.innerHTML = `<button type="button" class="jr-ddx" aria-label="Close">✕</button><div class="jr-eth"><b>${esc(t.sym)}</b><span class="${t.side === 'S' ? 'S' : 'L'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</span>${t.setup ? stag(t.setup) : ''}</div><small>${fdt(t.at)}</small>
      <div class="jr-etg"><span>P&amp;L<b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b></span><span>Entry → exit<b>${px(t.entry)} → ${px(t.exit)}</b></span><span>Contracts<b>${t.qty}</b></span><span>Points<b>${px(Math.round(pts(t) * 100) / 100)}</b></span>${r != null ? `<span>R<b>${(r > 0 ? '+' : '') + r.toFixed(1)}</b></span>` : ''}${t.plan != null ? `<span>Plan<b>${t.plan ? '✓ kept' : '✗ broke'}</b></span>` : ''}</div>
      ${t.notes ? `<p class="jr-etn">${esc(t.notes).slice(0, 160)}</p>` : ''}<div class="jr-etp">${t.pic && !t.sample ? '<p class="note">Loading picture…</p>' : '<p class="note">No picture on this trade.</p>'}</div>`;
    card.style.position = 'relative'; card.append(tip);
    const cr = card.getBoundingClientRect(), dr = c.getBoundingClientRect(), w = tip.offsetWidth, x = dr.left + dr.width / 2 - cr.left, y = dr.top + dr.height / 2 - cr.top;
    tip.style.left = Math.max(6, Math.min(x - w / 2, card.clientWidth - w - 6)) + 'px'; tip.style.top = (y > card.clientHeight / 2 ? Math.max(6, y - tip.offsetHeight - 12) : y + 14) + 'px';
    tip.querySelector('.jr-ddx').onclick = () => tip.remove(); tip.onclick = e => e.stopPropagation();
    if (t.pic && !t.sample) { const id = String(t.id); (PICS.get(id) || PICS.set(id, fetch('/api/journal?pic=' + encodeURIComponent(id), { credentials: 'same-origin' }).then(r2 => r2.json()).then(r2 => r2.pic).catch(() => null)).get(id)).then(u => { const pe = tip.querySelector('.jr-etp'); if (pe) pe.innerHTML = u ? `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Chart of this trade"></a>` : '<p class="note">The picture didn\'t load.</p>'; }); }
    if (!root._etOut) { root._etOut = 1; document.addEventListener('click', e => { if (!e.target.closest('.jr-eqtip')) root.querySelectorAll('.jr-eqtip').forEach(x => x.remove()); }); addEventListener('keydown', e => { if (e.key === 'Escape') root.querySelectorAll('.jr-eqtip').forEach(x => x.remove()); }); }
  }
  function wireViews() {
    root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { const tg = b.closest('.jr-tg'), i = VIEWS.findIndex(v => v[0] === b.dataset.view); if (tg && !b.classList.contains('on') && !matchMedia('(prefers-reduced-motion: reduce)').matches) { tg.style.setProperty('--i', i); tg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setTimeout(() => setView(b.dataset.view), 230); } else setView(b.dataset.view); }); // toggle slides first (J 1:24pm ET 16 Dec)
    root.querySelectorAll('[data-jsec=report]>summary').forEach(sm => sm.onclick = e => { e.preventDefault(); });
    root.querySelectorAll('[data-jsec]').forEach(d => d.ontoggle = () => LS('oneind_jr_secs2', [...root.querySelectorAll('[data-jsec][open]')].map(x => x.dataset.jsec).join(',')));
    root.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { S.wk += +b.dataset.wk * 7 * DAY; S.wk = wkStart(S.wk + DAY / 2); draw(); });
    root.querySelectorAll('[data-wkat]').forEach(b => b.onclick = () => { S.wk = +b.dataset.wkat; draw(); });
    root.querySelectorAll('[data-goal]').forEach(g => g.addEventListener('input', e => LS(e.target.dataset.goal, e.target.value)));
    root.querySelectorAll('[data-hy]').forEach(b => b.onclick = () => { S.y += +b.dataset.hy; draw(); });
    root.querySelectorAll('[data-hday]').forEach(r => r.onclick = () => { const k = r.dataset.hday; S.y = +k.slice(0, 4); S.m = +k.slice(5, 7) - 1; S.day = k; S.sel = null; setView('journal'); });
    const q = root.querySelector('[data-q]'), tb = root.querySelector('.jt-body');
    if (q) { const wt = () => { const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const b = e.target, id = b.dataset.tpic; (PICS.get(id) || PICS.set(id, fetch('/api/journal?pic=' + encodeURIComponent(id), { credentials: 'same-origin' }).then(r => r.json()).then(r => r.pic).catch(() => null)).get(id)).then(u => { if (u) b.innerHTML = `<img src="${u}" alt="">`; }); }), { rootMargin: '300px' });
        tb.querySelectorAll('[data-tpic]').forEach(b => { io.observe(b); b.onclick = e => { e.stopPropagation(); const tr = b.closest('tr'), nx = tr.nextElementSibling; if (nx && nx.classList.contains('jt-x')) { nx.remove(); return; } const t = S.trades.find(x => String(x.id) === b.dataset.tpic); const x = document.createElement('tr'); x.className = 'jt-x'; x.innerHTML = `<td colspan="${COLS.length}"><div class="jt-xi"><div class="jt-xp"><p class="note">Loading picture…</p></div>${t && t.ai ? `<p class="jt-xa"><b>✨ AI read</b> ${esc(t.ai)}</p>` : ''}</div></td>`; tr.after(x); PICS.get(b.dataset.tpic).then(u => { x.querySelector('.jt-xp').innerHTML = u ? `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Chart picture"></a>` : '<p class="note">No picture.</p>'; }); }; });
        tb.querySelectorAll('[data-sort]').forEach(h => h.onclick = () => { const k = h.dataset.sort; S.sort = S.sort.k === k ? { k, d: -S.sort.d } : { k, d: k === 'at' || k === 'pnl' ? -1 : 1 }; tb.innerHTML = termBody(); wt(); });
        tb.querySelectorAll('tr[data-tid]').forEach(r => r.onclick = () => { const t = S.trades.find(x => String(x.id) === r.dataset.tid); if (!t) return; const d = new Date(t.at); S.y = d.getFullYear(); S.m = d.getMonth(); S.day = ''; S.sel = String(t.id); S.edit = null; setView('journal'); }); };
      q.oninput = () => { S.q = q.value; tb.innerHTML = termBody(); wt(); }; wt(); }
  }

  // Report card + Game HUD as two collapsible sections under the journal (J 1:02am ET 15 Dec "make it two collapsable sections but fit everything into the section")
  function moreSecs() {
    const OP = (LS('oneind_jr_secs2') ?? (innerWidth >= 900 ? 'report' : '')).split(','), R = report(), H = hud();
    const sec = (k, n, sm, body) => `<details class="pt-more2 jr-sec" data-jsec="${k}"${OP.includes(k) || k === 'report' ? ' open' : ''}><summary><i>▾</i><b>${n}</b><small>${sm}</small><span></span></summary><div class="pt-more2in">${body}</div></details>`;
    // Report card + Overall share ONE box with a toggle; the box keeps the Report card's size and Overall scrolls inside it (J 8:33pm ET 16 Dec)
    const v = LS('oneind_jr_rcv') === 'ov' ? 'ov' : 'rc', tg = `<div class="hmseg sm jr-rcv">${[['rc', 'Report card'], ['ov', 'Overall']].map(([k, n]) => `<button type="button" data-rcv="${k}"${k === v ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`;
    // Report card never folds (J 9:17pm ET 16 Dec "take away the collapsible for report card")
    return { rc: sec('report', tg, '', `<div class="jr-rcw" data-v="${v}"><div class="jr-rcp"><div class="jr-card jr-rw">${R.top}</div><div class="jr-sg3">${R.B.grade}${R.B.subs}${R.B.set}</div><div class="jr-sg3">${R.B.keep}${R.B.fix}${R.B.goal}</div></div><div class="jr-ovp"><div class="jr-ovi"><div class="jr-sg2">${H.B.main}${H.B.badges}</div>${H.B.heat}</div></div></div>`) };
  }

  // EDIT LAYOUT (J 8:55pm ET 14 Dec "i also need a card fo the journal"): same move + resize as the prop tracker, one layout per view,
  // saved on the account (oneind_jr_lay_<view>). The terminal is one big table, so it has no layout.
  const LAYS = {
    journal: LAY.make({ key: 'oneind_jr_lay_journal12', LS, fit: ['list', 'curve', 'rc', 'cal'], def: [['stats', 12, 0, 0], ['cal', 5, 0, 1], ['curve', 7, 5, 1], ['list', 7, 5, 2], ['rc', 5, 0, 2]],
      defP: [['stats', 12, 0, 0], ['cal', 5, 0, 1], ['curve', 7, 5, 1], ['list', 7, 5, 2], ['rc', 5, 0, 2]], // J 3:10pm ET 16 Dec default: stats; Daily P&L | Equity curve; Report card (open) | Trades; Overall (folded)
      names: { rc: 'Report card / Overall', stats: 'Stats', cal: 'Calendar', curve: 'Equity curve', list: 'Trades', side: 'Log a trade / trade detail', rweeks: 'Week picker', rgrade: 'Week grade', rsubs: 'Subjects', rset: 'By setup (week)', rkeep: 'Keep doing', rfix: 'Fix this', rgoal: 'Goal for next week', hmain: 'Discipline + streaks', hbadges: 'Badges', hheat: 'Year heat map' } }), // J 1:00am ET 15 Dec: Report card moved onto the Journal page, J arranges it
    report: LAY.make({ key: 'oneind_jr_lay_report', LS, def: [['grade', 4], ['subs', 5], ['set', 3], ['keep', 4], ['fix', 4], ['goal', 4]], names: { grade: 'Week grade', subs: 'Subjects', set: 'By setup', keep: 'Keep doing', fix: 'Fix this', goal: 'Goal for next week' } }),
    hud: LAY.make({ key: 'oneind_jr_lay_hud', LS, def: [['main', 8], ['badges', 4], ['heat', 12]], names: { main: 'Discipline + streaks', badges: 'Badges', heat: 'Year heat map' } }),
  };
  // keep the page where it was on every redraw (J 11:00pm ET 14 Dec: nothing should jolt you back to the top)
  // phone: these cards fold from their header (Log a trade opens from + Log trade)
  // J 3:31am ET 16 Dec: on phones everything starts folded, the stat tiles too
  const JMF = [['jr-stats2', '.pt-blk[data-k=stats] .jr-stw', true], ['jr-log', '.pt-blk[data-k=side] .jr-form', true], ['jr-cal2', '.pt-blk[data-k=cal] .jr-card', true], ['jr-curve', '.pt-blk[data-k=curve] .jr-card', true], ['jr-list3', '.pt-blk[data-k=list] .jr-card', false]] /* trades open by default (J 1:27pm ET 16 Dec) */;
  let KEEP = null;
  function keepSizes() { const K = KEEP; KEEP = null; if (!K) return; const q = k => root.querySelector(k);
    { const ly = q('.pt-lay'); if (ly && K.lay && !ly.getAttribute('style')) ly.setAttribute('style', K.lay); root.querySelectorAll('.pt-blk[data-k]').forEach(b => { const v = K.blk[b.dataset.k]; if (v && !b.getAttribute('style')) b.setAttribute('style', v); }); }
    { const eq = q('.jr-eq'), tw = q('.jr-list .jr-tw'), rc = q('.pt-blk[data-k=rc]'); if (eq && K.eq) eq.style.height = K.eq; if (tw) { if (K.twMin) tw.style.minHeight = K.twMin; if (K.twMax) tw.style.maxHeight = K.twMax; if (K.cap) tw.classList.add('cap'); tw.scrollTop = K.st; requestAnimationFrame(() => { requestAnimationFrame(() => { const t2 = q('.jr-list .jr-tw'); if (t2 && K.st && !t2.scrollTop) t2.scrollTop = K.st; }); }); }
      if (rc) { if (K.rcn) rc.classList.add('rc-n'); const g = rc.querySelector('.jr-sg3'); if (g && K.sg) g.style.minHeight = K.sg; } }
  }
  function draw() {
    const sy = window.scrollY, h0 = root.offsetHeight; if (h0) root.style.minHeight = h0 + 'px';
    // keep the sizes the fit helpers worked out last time, so a redraw (tapping a trade) never jumps the page up and down (J 7:40pm ET 16 Dec)
    const q = k => root.querySelector(k), tw0 = q('.jr-list .jr-tw'), rc0 = q('.pt-blk[data-k=rc]'), K = KEEP = { eq: q('.jr-eq')?.style.height || '', twMin: tw0?.style.minHeight || '', twMax: tw0?.style.maxHeight || '', cap: !!tw0?.classList.contains('cap'), st: tw0 ? tw0.scrollTop : 0, sg: rc0?.querySelector('.jr-sg3')?.style.minHeight || '', rcn: !!rc0?.classList.contains('rc-n'), lay: q('.pt-lay')?.getAttribute('style') || '', blk: Object.fromEntries([...root.querySelectorAll('.pt-blk[data-k]')].map(b => [b.dataset.k, b.getAttribute('style') || ''])) };
    const __im = new Map(); root.querySelectorAll('img[src]').forEach(i => { if (i.complete && i.naturalWidth) { const a = __im.get(i.src) || []; a.push(i); __im.set(i.src, a); } }); /* keep already-loaded pictures across a redraw so they never blink (J 11:58pm ET 16 Dec "flickering") */
    draw0();
    root.querySelectorAll('img[src]').forEach(n => { const a = __im.get(n.src), o = a && a.shift(); if (!o) return; [...o.attributes].forEach(x => o.removeAttribute(x.name)); [...n.attributes].forEach(x => o.setAttribute(x.name, x.value)); n.replaceWith(o); }); MF.apply(root, JMF); if (S.jump) { S.jump = false; root.style.minHeight = ''; return; }
    const back = () => { if (Math.abs(window.scrollY - sy) > 1) window.scrollTo({ top: sy, behavior: 'instant' }); }; /* instant: the page's smooth scrolling made it slide back */
    back(); requestAnimationFrame(() => { back(); requestAnimationFrame(() => { back(); setTimeout(() => { back(); root.style.minHeight = ''; }, 120); }); });
  }
  function draw0() {
    qeClose();
    const ts = shown(), sel = S.sel && S.trades.find(t => String(t.id) === S.sel), LY = LAYS[S.view];
    const mname = new Date(S.y, S.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), ticks = [...new Set(S.trades.map(t => t.sym))].sort(), sets = setups();
    root.innerHTML = `<div class="jr-hd"><div class="jr-hr jr-hr1"><h2>Trade Journal</h2><span class="sp"></span></div><div class="jr-hr jr-hr2"><span class="jr-views jr-tg" role="tablist" style="--i:${Math.max(0, VIEWS.findIndex(v => v[0] === S.view))}">${VIEWS.map(([k, l]) => `<button type="button" data-view="${k}" class="${S.view === k ? 'on' : ''}">${l}</button>`).join('')}</span>${S.view === 'journal' ? `<span class="jr-mon"><button type="button" data-mo="-1" aria-label="Previous month">‹</button><b>${mname}</b><button type="button" data-mo="1" aria-label="Next month">›</button></span>` : ''}
      ${fbtn('gf', 'Filter every box')}<span class="sp"></span><div class="jr-logrow"><span class="jr-logb"><button type="button" class="btn sm${S.pop === 'rb' && !S.edit ? ' on' : ''}" data-lnew="rb" aria-expanded="${S.pop === 'rb' && !S.edit}" title="Robo Bull reads your screenshot or the trade you type, asks what is missing and logs it">🤖 Log with Robo Bull</button><button type="button" class="btn ghost sm${S.pop === 'hand' || S.edit ? ' on' : ''}" data-lnew="hand" aria-expanded="${S.pop === 'hand' || !!S.edit}">✋ Log by hand</button></span>${S.pop || S.edit ? `<div class="jr-dd${S.edit ? ' ed' : ''}" role="dialog"><button type="button" class="jr-ddx" data-ddx aria-label="Close">✕</button><div class="jr-right">${form(S.edit)}</div></div>` : ''}</div></div></div>${LY ? LY.help(S.lay) : ''}
      ${S.sample ? '<div class="jr-sample"><b>SAMPLE JOURNAL</b><span>' + (S.sample === 'tour' ? 'Made-up trades for the tutorial. Your own trades come back as soon as the tour ends.' : 'These are made-up trades so you can see how it works. Log your first trade and they disappear. Only you can see your journal.') + '</span></div><div class="tr-box" hidden></div>' : ''}
      ${S.view === 'term' ? term() : S.view === 'rpt' ? rptForm() : (v => (v.top || '') + LY.html(v.B, S.lay) + (v.more || ''))(S.view === 'report' ? report() : S.view === 'hud' ? hud() : { B: { stats: stats(ts), cal: cal(), curve: curve(ts), list: list(shownAll()), ...moreSecs() } })}<div class="jr-foot">${LY ? LY.bar(S.lay) : ''}${S.sample ? '' : '<button type="button" class="btn ghost sm" data-csv>Export CSV</button>'}<button type="button" class="btn ghost sm" data-imp title="Bring in trades from your broker's trade log (CSV)">⇪ Import trades</button></div>`; // Log a trade is no longer a box on the page: it drops down from the two buttons in the corner (J 1:37pm ET 16 Dec)
    keepSizes();
    if (S.fp) root.insertAdjacentHTML('beforeend', fPanel());
    wire(sel); wireViews(); wireRpt(); wireFp(); if (LY) LY.wire(root, S.lay, () => { S.lay = !S.lay; draw(); }, draw); capList();
  }

  function wire(sel) {
    root.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { S.m += +b.dataset.mo; if (S.m < 0) { S.m = 11; S.y--; } if (S.m > 11) { S.m = 0; S.y++; } S.day = ''; draw(); });
    const saveHide = () => { LS('oneind_jr_hide', JSON.stringify(S.hide)); S.fOpen = true; draw(); };
    // Equity curve period: swap ONLY the curve card in place, same height, so Report card / Trades never re-fit or change shape (J 9:21pm ET 16 Dec)
    const eqSwap = k => { S.eqp = k; LS('oneind_jr_eqp2', k); const blk = root.querySelector('.pt-blk[data-k=curve]'), old = blk && blk.querySelector(':scope>.jr-card'); if (!old || S.lay) return draw();
      const h = root.querySelector('.jr-eq')?.style.height || '', bh = blk.style.height, t = document.createElement('div'); t.innerHTML = curve(shown()); const nw = t.firstElementChild; if (!nw) return draw();
      const fo = old.querySelector('[data-fp]'), fn = nw.querySelector('[data-fp]'); if (fo && fn) fn.replaceWith(fo); /* keep the wired Filter button */
      blk.style.minHeight = blk.offsetHeight + 'px'; old.replaceWith(nw); const eq = nw.querySelector('.jr-eq'); if (eq && h) eq.style.height = h; blk.style.height = bh;
      nw.querySelectorAll('[data-eqp]').forEach(b => b.onclick = () => eqSwap(b.dataset.eqp));
      nw.querySelectorAll('.jr-eq [data-eqt]').forEach(c => c.onclick = e => { e.stopPropagation(); const t2 = S.trades.find(x => String(x.id) === c.dataset.eqt); if (t2) eqTip(c, t2); });
      fitEqs(); requestAnimationFrame(() => { blk.style.minHeight = ''; fitEqs(); }); };
    root.querySelectorAll('[data-eqp]').forEach(b => b.onclick = () => eqSwap(b.dataset.eqp));
    root.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { S.day = S.day === b.dataset.day ? '' : b.dataset.day; draw(); });
    root.querySelectorAll('[data-clearday]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); S.day = ''; draw(); }));
    root.querySelectorAll('[data-calx]').forEach(c => c.onchange = () => { let o = {}; try { o = JSON.parse(LS('oneind_jr_calx2') || '{"wr":true,"wl":true}') || {}; } catch { o = {}; } o[c.dataset.calx] = c.checked; LS('oneind_jr_calx2', JSON.stringify(o)); draw(); setTimeout(() => { const d = root.querySelector('.jr-cxd'); if (d) d.open = true; }, 0); });
    fitNums();
    root.querySelector('[data-lcol]')?.addEventListener('click', () => { LS('oneind_jr_listcol', LS('oneind_jr_listcol') === '1' ? '0' : '1'); draw(); }); // collapse the trades box (J 1:27pm ET 16 Dec), open by default
    const svR = () => { LS('oneind_jr_rng', JSON.stringify(rng)); draw(); };
    root.querySelector('[data-rng]')?.addEventListener('change', e => { rng.k = e.target.value; if (rng.k === 'custom' && !rng.from) { const d = new Date(); d.setDate(1); rng.from = ymd(d); rng.to = ymd(new Date()); } svR(); });
    root.querySelector('[data-rfrom]')?.addEventListener('change', e => { rng.from = e.target.value; svR(); });
    root.querySelector('[data-rto]')?.addEventListener('change', e => { rng.to = e.target.value; svR(); });
    root.querySelectorAll('tr[data-id] [data-eye]').forEach(b => b.onclick = e => { e.stopPropagation(); const id = String(b.closest('tr').dataset.id); OFF.has(id) ? OFF.delete(id) : OFF.add(id); LS('oneind_jr_off', JSON.stringify([...OFF])); draw(); });
    root.querySelectorAll('tr[data-id] [data-redit]').forEach(b => b.onclick = e => { e.stopPropagation(); const t = S.trades.find(x => String(x.id) === b.closest('tr').dataset.id); if (!t) return; S.sel = String(t.id); S.edit = t; S.pop = 'hand'; draw(); });
    root.querySelectorAll('tr[data-id] [data-rdel]').forEach(b => b.onclick = async e => { e.stopPropagation(); if (!b.classList.contains('sure')) { root.querySelectorAll('[data-rdel].sure').forEach(x => { x.classList.remove('sure'); x.textContent = 'Delete'; }); b.classList.add('sure'); b.textContent = 'Sure?'; return; } b.disabled = true; const id = b.closest('tr').dataset.id, t = S.trades.find(x => String(x.id) === id); if (!t) return; await post({ action: 'delete', id: t.id }); if (S.sel === id) { S.sel = null; S.edit = null; } load(); });
    if (!root.__apc) { root.__apc = 1; root.addEventListener('click', e => { const b = e.target.closest('[data-autopa]'); if (!b || !root.contains(b)) return; e.stopPropagation(); e.preventDefault();
      const was = b.classList.contains('open'); root.querySelectorAll('.jr-ppop').forEach(x => x.remove()); root.querySelectorAll('[data-autopa]').forEach(x => x.classList.remove('open')); if (was) return;
      const card = b.closest('.jr-card'); if (!card) return; const cur = autoPa(), A = (S.pa || []).filter(a => a.stage !== 'blown' && a.id != null), pop = document.createElement('div'); pop.className = 'jr-ppop jr-ppe';
      pop.innerHTML = A.length ? `<b>Add to every new trade</b><p class="jr-ppn">Every trade you log from now on gets these prop accounts. You can still change each trade with its 👥 button.</p><div class="jr-ppa"><button type="button" data-ppall="1">All</button><button type="button" data-ppall="0">None</button></div>${A.map(a => { const id = String(a.id); return `<label><input type="checkbox" data-ppid="${id}"${cur[id] ? ' checked' : ''}><span>${esc((a.firm ? a.firm + ' ' : '') + (a.name || ''))}</span><i>×<input data-ppm="${id}" inputmode="decimal" value="${cur[id] || 1}" title="This account runs this many times the contracts"></i></label>`; }).join('')}<div class="jr-ppf"><button type="button" class="btn sm" data-ppsave>Save</button></div>`
        : `<b>No prop accounts yet</b><p class="jr-ppn">Add your accounts in the <a href="/members/props/">Prop tracker</a> first.</p>`;
      pop.querySelectorAll('[data-ppall]').forEach(x => x.onclick = () => pop.querySelectorAll('[data-ppid]').forEach(c => { c.checked = x.dataset.ppall === '1'; }));
      const sv = pop.querySelector('[data-ppsave]'); if (sv) sv.onclick = () => { const o = {}; pop.querySelectorAll('[data-ppid]').forEach(c => { if (!c.checked) return; const id = c.dataset.ppid, m = +pop.querySelector(`[data-ppm="${id}"]`).value; o[id] = isFinite(m) && m > 0 ? Math.min(50, Math.max(.1, m)) : 1; }); LS('oneind_jr_autopa', JSON.stringify(o)); pop.remove(); draw(); };
      card.append(pop); b.classList.add('open'); const cr = card.getBoundingClientRect(), br = b.getBoundingClientRect(); pop.style.top = (br.bottom - cr.top + 4) + 'px'; pop.style.right = Math.max(8, cr.right - br.right) + 'px'; pop.onclick = e2 => e2.stopPropagation(); }, true); }
    /* PROP TEMPLATES live in the Trade Journal (J 11:20pm ET 16 Dec "they should be in trade journal"; moved from the Prop tracker). Same list: oneind_jr_groups */
    if (!root.__tplc) { root.__tplc = 1; root.addEventListener('click', e => { const b = e.target.closest('[data-tplm]'); if (!b || !root.contains(b)) return; e.stopPropagation(); e.preventDefault();
      const was = b.classList.contains('open'); root.querySelectorAll('.jr-ppop').forEach(x => x.remove()); root.querySelectorAll('[data-tplm],[data-autopa]').forEach(x => x.classList.remove('open')); if (was) return;
      const card = b.closest('.jr-card'); if (!card) return; const pop = document.createElement('div'); pop.className = 'jr-ppop jr-ppe jr-tplp'; let E = null;
      const TPL = () => { try { const g = JSON.parse(LS('oneind_jr_groups') || '[]'); return Array.isArray(g) ? g : []; } catch { return []; } };
      const tplSet = g => LS('oneind_jr_groups', JSON.stringify(g.slice(0, 30)));
      const ksz = v => (+v >= 1000 ? Math.round(+v / 1000) + 'K' : String(v));
      const accs = S.pa || [], tplAccs = g => g.rule ? accs.filter(a => a.stage !== 'blown' && (!g.rule.firm || a.firm === g.rule.firm) && (!+g.rule.size || +a.size === +g.rule.size) && (!g.rule.stage || a.stage === g.rule.stage)) : accs.filter(a => (g.a || {})[String(a.id)] != null);
      const paint = () => { const G = TPL(), live = accs.filter(a => a.stage !== 'blown');
        const row = (g, i) => { const A = tplAccs(g), on = A.filter(a => a.stage !== 'blown').length; return `<div class="jr-tr"><b>👥 ${esc(g.n)}</b><small>${g.rule ? `Auto · every live ${esc([g.rule.firm || 'any firm', +g.rule.size ? ksz(g.rule.size) : '', g.rule.stage || ''].filter(Boolean).join(' '))} account` : `${on} live account${on === 1 ? '' : 's'}`}</small><span><button type="button" class="jr-x" data-tpe="${i}">Edit</button><button type="button" class="jr-x" data-tpx="${i}">Delete</button></span></div>`; };
        let ed = '';
        if (E) { const firms = [...new Set(live.map(a => a.firm))].sort(), sizes = [...new Set(live.filter(a => !E.firm || a.firm === E.firm).map(a => +a.size).filter(Boolean))].sort((x, y) => x - y);
          ed = `<div class="jr-te"><label>Name<input data-tn maxlength="40" value="${esc(E.n)}" placeholder="e.g. Apex evals"></label><div class="jr-tm"><button type="button" data-tmode="pick" class="${E.mode === 'pick' ? 'on' : ''}">Pick accounts</button><button type="button" data-tmode="auto" class="${E.mode === 'auto' ? 'on' : ''}">Auto</button></div>
          ${E.mode === 'pick' ? (live.length ? live.map(a => `<label><input type="checkbox" data-tpa="${a.id}"${E.ids.includes(String(a.id)) ? ' checked' : ''}><span>${esc(a.firm)} · ${esc(a.name)} <small>${esc(a.stage)}</small></span></label>`).join('') : '<p class="jr-ppn">Add an account in the Prop tracker first.</p>')
            : `<div class="jr-ta"><label>Firm<select data-tf><option value="">Any firm</option>${firms.map(f => `<option${f === E.firm ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></label><label>Size<select data-tz><option value="">Any size</option>${sizes.map(z => `<option value="${z}"${+E.size === z ? ' selected' : ''}>${ksz(z)}</option>`).join('')}</select></label><label>Stage<select data-ts>${[['', 'Any'], ['eval', 'Eval'], ['funded', 'Funded'], ['live', 'Live']].map(([v, l]) => `<option value="${v}"${E.stage === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><p class="jr-ppn">Holds ${tplAccs({ rule: { firm: E.firm, size: E.size, stage: E.stage } }).length} live account(s) now. New ones join on their own, blown ones drop out.</p>`}
          <p class="jr-err" hidden></p><div class="jr-ppf"><button type="button" class="btn sm" data-tsave>Save template</button><button type="button" class="btn ghost sm" data-tcancel>Cancel</button></div></div>`; }
        pop.innerHTML = `<b>👥 Prop templates</b><p class="jr-ppn">Named sets of prop accounts. Pick one when you log a trade and it tags those accounts. They work in the filters too.</p>${G.map(row).join('') || (E ? '' : '<p class="jr-ppn">No templates yet.</p>')}${E ? ed : (accs.length ? '<div class="jr-ppf"><button type="button" class="btn sm" data-tnew>+ New template</button></div>' : '<p class="jr-ppn">Add your accounts in the <a href="/members/props/">Prop tracker</a> first.</p>')}`;
        const q = x => pop.querySelector(x), qa = x => pop.querySelectorAll(x);
        q('[data-tnew]')?.addEventListener('click', () => { E = { i: -1, n: '', mode: 'pick', ids: [], firm: '', size: '', stage: '' }; paint(); });
        qa('[data-tpe]').forEach(x => x.onclick = () => { const g = G[+x.dataset.tpe]; E = { i: +x.dataset.tpe, n: g.n, mode: g.rule ? 'auto' : 'pick', ids: Object.keys(g.a || {}), firm: (g.rule || {}).firm || '', size: (g.rule || {}).size || '', stage: (g.rule || {}).stage || '' }; paint(); });
        qa('[data-tpx]').forEach(x => x.onclick = () => { if (!x.classList.contains('sure')) { x.classList.add('sure'); x.textContent = 'Tap again'; return; } G.splice(+x.dataset.tpx, 1); tplSet(G); paint(); });
        if (!E) return; q('[data-tn]').oninput = ev => { E.n = ev.target.value; };
        qa('[data-tmode]').forEach(x => x.onclick = () => { E.mode = x.dataset.tmode; paint(); });
        qa('[data-tpa]').forEach(c => c.onchange = () => { const id = c.dataset.tpa; E.ids = c.checked ? [...new Set([...E.ids, id])] : E.ids.filter(x => x !== id); });
        const tf = q('[data-tf]'), tz = q('[data-tz]'), ts = q('[data-ts]'); if (tf) tf.onchange = () => { E.firm = tf.value; E.size = ''; paint(); }; if (tz) tz.onchange = () => { E.size = tz.value; paint(); }; if (ts) ts.onchange = () => { E.stage = ts.value; paint(); };
        q('[data-tcancel]').onclick = () => { E = null; paint(); };
        q('[data-tsave]').onclick = () => { const er = q('.jr-err'), n = (E.n || '').trim(); const bad = m => { er.textContent = m; er.hidden = false; };
          if (!n) return bad('Give it a name.'); if (E.mode === 'pick' && !E.ids.length) return bad('Tick at least one account.');
          const g = E.mode === 'auto' ? { n, rule: { firm: E.firm, size: +E.size || 0, stage: E.stage } } : { n, a: Object.fromEntries(E.ids.map(id => [id, 1])) };
          const L2 = TPL(); if (E.i >= 0) L2[E.i] = g; else L2.push(g); tplSet(L2); E = null; paint(); };
      };
      paint(); card.append(pop); b.classList.add('open'); const cr = card.getBoundingClientRect(), br = b.getBoundingClientRect(); pop.style.top = (br.bottom - cr.top + 4) + 'px'; pop.style.right = Math.max(8, cr.right - br.right) + 'px'; pop.onclick = e2 => e2.stopPropagation(); }, true); }
    // numbers that don't fit their box shrink until they do (J 8:38pm ET 16 Dec "if stuff doesn't fit ... it should autofit")
    window.__jrFitBig = fitBig;
    if (!root.__ovr) { root.__ovr = 1; let tm = 0; addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(() => { fitBig(); fitOv(); }, 200); }); }
    if (!root.__rcv) { root.__rcv = 1; root.addEventListener('click', e => { const b = e.target.closest('[data-rcv]'); if (!b || !root.contains(b)) return; e.preventDefault(); e.stopPropagation(); /* Report card | Overall toggle: swaps in place, box keeps its size (J 8:33pm ET 16 Dec) */
      LS('oneind_jr_rcv', b.dataset.rcv); const d = b.closest('details'); if (d) { d.open = true; const w = d.querySelector('.jr-rcw'); if (w) w.dataset.v = b.dataset.rcv; } b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); requestAnimationFrame(() => { fitBig(); fitOv(); }); }, true); }
    if (!root.__ppc) { root.__ppc = 1; root.addEventListener('click', e => { const b = e.target.closest('[data-pab]'); if (!b || !root.contains(b)) return; e.stopPropagation(); e.preventDefault(); const was = b.classList.contains('on'); root.querySelectorAll('.jr-ppop').forEach(x => x.remove()); root.querySelectorAll('[data-pab].on').forEach(x => x.classList.remove('on')); if (was) return;
      const tid = b.dataset.pab || b.closest('tr[data-id]')?.dataset.id || b.closest('tr[data-tid]')?.dataset.tid, t = S.trades.find(y => String(y.id) === String(tid)), card = b.closest('.jr-card'); if (!t || !card) return; const L = paOf(t), pop = document.createElement('div'); pop.className = 'jr-ppop'; pop.setAttribute('role', 'dialog');
      if (t.sample) pop.innerHTML = `<b>Taken on ${L.length} prop account${L.length === 1 ? '' : 's'}</b>${L.map(a => `<div><span>${esc(a.n)}${a.b ? ' <small class="neg">blown</small>' : ''}</span>${a.m !== 1 ? `<em>×${a.m}</em>` : ''}</div>`).join('')}<p class="jr-ppn">Sample trade: nothing saves.</p>`;
      else { /* tag prop accounts right from the Trades box (J 5:42pm ET 16 Dec) */
        const cur = Object.fromEntries((t.pa || []).map(id => [String(id), (t.pm && +t.pm[id]) || 1])), A = (S.pa || []).filter(a => a.stage !== 'blown' || cur[String(a.id)]);
        pop.classList.add('jr-ppe');
        pop.innerHTML = A.length ? `<b>Prop accounts on this trade</b><div class="jr-ppa"><button type="button" data-ppall="1">All</button><button type="button" data-ppall="0">None</button></div>${A.map(a => { const id = String(a.id); return `<label><input type="checkbox" data-ppid="${id}"${cur[id] ? ' checked' : ''}><span>${esc((a.firm ? a.firm + ' ' : '') + (a.name || ''))}${a.stage === 'blown' ? ' <small class="neg">blown</small>' : ''}</span><i>×<input data-ppm="${id}" inputmode="decimal" value="${cur[id] || 1}" title="This account ran this many times the trade's contracts"></i></label>`; }).join('')}<div class="jr-ppf"><button type="button" class="btn sm" data-ppsave>Save</button><span class="jr-ppe-err neg" hidden></span></div>`
          : `<b>No prop accounts yet</b><p class="jr-ppn">Add your accounts in the <a href="/members/props/">Prop tracker</a>, then tag trades here.</p>`;
        pop.querySelectorAll('[data-ppall]').forEach(x => x.onclick = () => pop.querySelectorAll('[data-ppid]').forEach(c => { c.checked = x.dataset.ppall === '1'; }));
        const sv = pop.querySelector('[data-ppsave]'); if (sv) sv.onclick = async () => {
          const pa = [], pm = {}; pop.querySelectorAll('[data-ppid]').forEach(c => { if (!c.checked) return; const id = c.dataset.ppid, m = +pop.querySelector(`[data-ppm="${id}"]`).value; pa.push(+id); if (isFinite(m) && m > 0 && m !== 1) pm[id] = Math.min(50, Math.max(.1, m)); });
          const n = { ...t }; delete n.id; delete n.pic; delete n.sample; n.pa = pa; n.pm = pm; sv.disabled = true;
          const res = await post({ action: 'update', id: t.id, trade: n });
          if (!res || !res.ok) { sv.disabled = false; const er = pop.querySelector('.jr-ppe-err'); er.textContent = 'That didn\'t save. Try again.'; er.hidden = false; return; }
          t.pa = pa; t.pm = pm; pop.remove(); draw(); };
      }
      card.append(pop); b.classList.add('on'); const cr = card.getBoundingClientRect(), br = b.getBoundingClientRect(); pop.style.top = (br.bottom - cr.top + 4) + 'px'; pop.style.right = Math.max(8, cr.right - br.right) + 'px';
      if (pop.getBoundingClientRect().bottom > cr.bottom - 4) pop.style.top = (br.top - cr.top - pop.offsetHeight - 4) + 'px'; pop.onclick = e2 => e2.stopPropagation(); }, true); } /* which props took the trade (J 2:30pm ET 16 Dec); one capture listener so it also works in Trade history and trade details (J 5:50pm ET 16 Dec) */
    if (!window.__jrPp) { window.__jrPp = true; const cl = () => { document.querySelectorAll('.jr-ppop').forEach(x => x.remove()); document.querySelectorAll('[data-pab].on').forEach(x => x.classList.remove('on')); }; document.addEventListener('click', cl); document.addEventListener('keydown', e => { if (e.key === 'Escape') cl(); }); }
    root.querySelectorAll('[data-lkall]').forEach(b => b.onclick = e => { e.stopPropagation(); S.ula = !S.ula; UNL.clear(); if (S.ula) S.trades.forEach(t => UNL.add(String(t.id))); draw(); });
    root.querySelectorAll('[data-dlock]').forEach(b => b.onclick = e => { e.stopPropagation(); const id = String(S.sel); UNL.has(id) ? UNL.delete(id) : UNL.add(id); draw(); }); /* lock in the trade box's top right (J 2:29pm ET 16 Dec) */
    root.querySelectorAll('tr[data-id] [data-lock]').forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.closest('tr').dataset.id; UNL.has(id) ? UNL.delete(id) : UNL.add(id); draw(); });
    root.querySelectorAll('[data-qe]').forEach(x => x.onclick = e => { e.stopPropagation(); const id = x.closest('[data-id]')?.dataset.id || S.sel, t = S.trades.find(y => String(y.id) === String(id)); if (!t) return; if (t.sample) { const h = root.querySelector('.jr-dhint'); if (h) { h.classList.remove('fl'); void h.offsetWidth; h.classList.add('fl'); } return; } if (x.classList.contains('qe-on')) return qeClose(); qeOpen(x, t, x.dataset.qe); });
    root.querySelectorAll('.jr-eq [data-eqt]').forEach(c => c.onclick = e => { e.stopPropagation(); const t = S.trades.find(x => String(x.id) === c.dataset.eqt); if (!t) return; eqTip(c, t); }); // a dot opens a small card on the curve (J 2:11pm ET 16 Dec)
    root.querySelectorAll('tr[data-id]').forEach(r => r.onclick = () => { S.sel = S.sel === r.dataset.id && !S.edit ? null : r.dataset.id; S.edit = null; draw(); }); // the trade opens under its own row in Trades (J 1:23am ET 15 Dec)
    root.querySelectorAll('[data-goview]').forEach(b => b.onclick = () => { S.jump = true; setView(b.dataset.goview); scrollTo({ top: 0, behavior: 'smooth' }); });
    root.querySelector('[data-imp]').onclick = e => { e.stopPropagation(); impOpen(e.currentTarget); };
    { const an = root.querySelector('[data-ainew]'); if (an) an.onclick = () => { root.querySelector('[data-lnew=hand]')?.click(); const a = root.querySelector('.jr-form [data-aitop]'); if (a) a.click(); }; } // AI log trade beside + Log trade (J 3:31am ET 16 Dec): opens Log a trade and the picture picker in one tap
    // ONE log button (J 5:40am ET 16 Dec): it opens Robo Bull, which reads the picture or the typed trade, asks what is missing and logs it. The form stays for editing a trade.
    root.querySelectorAll('[data-lnew]').forEach(b => b.onclick = e => { e.stopPropagation(); const m = b.dataset.lnew; const same = S.pop === m && !S.edit; S.fp = ''; S.sel = null; S.edit = null; S.pop = same ? '' : m; if (S.view !== 'journal' && S.pop) { S.view = 'journal'; LS('oneind_jr_view', 'journal'); } draw(); });
    { const dd = root.querySelector('.jr-dd'), lb = root.querySelector('.jr-logb'), hd = root.querySelector('.jr-hd'); if (dd && lb && hd && innerWidth > 700) { const l = lb.getBoundingClientRect().left - hd.getBoundingClientRect().left; if (l + dd.offsetWidth < hd.clientWidth - 40) { dd.style.left = Math.max(0, l) + 'px'; dd.style.right = 'auto'; } } } // panel sits under its buttons when they wrap to the left
    { const dd = root.querySelector('.jr-dd'); if (dd) { const shut = () => { S.pop = ''; S.edit = null; draw(); };
      dd.querySelector('[data-ddx]').onclick = shut; dd.onclick = e => e.stopPropagation();
      if (!root._ddOut) { root._ddOut = 1; document.addEventListener('click', e => { if (!root.isConnected || !(S.pop || S.edit) || e.target.closest('.jr-dd,[data-lnew],[data-redit],[data-edit],.ab-p,.qe-pop,.jr-qo,.jr-fp,[data-fp]')) return; S.pop = ''; S.edit = null; draw(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.isConnected && (S.pop || S.edit) && !document.querySelector('.ab-p.open')) { S.pop = ''; S.edit = null; draw(); } }); }
      dd.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
    root.querySelector('[data-csv]')?.addEventListener('click', csv);
    root.querySelectorAll('[data-trash]').forEach(b => b.addEventListener('click', () => TR.open((b.closest('.jr-card') || root).querySelector('.tr-box'), '/api/journal', x => `${esc(fdt(x.at))} · ${esc(x.sym)} ${x.side === 'S' ? 'short' : 'long'}${x.setup ? ' · ' + esc(x.setup) : ''} · ${money(Math.round(pnl(x)))}`, load)));
    const det = root.querySelector('.jr-det');
    if (det) {
      det.querySelector('[data-close]').onclick = () => { S.sel = null; draw(); }; det.querySelectorAll('.jr-clamp').forEach(x => x.onclick = () => x.classList.toggle('open'));
      det.querySelector('[data-edit]')?.addEventListener('click', e => { e.stopPropagation(); S.edit = sel; S.pop = 'hand'; draw(); });
      const del = det.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again to delete'; return; } del.disabled = true; await post({ action: 'delete', id: sel.id }); S.sel = null; load(); };
      const pb = det.querySelector('[data-pic]'); if (pb) fetch('/api/journal?pic=' + encodeURIComponent(sel.id), { credentials: 'same-origin' }).then(r => r.json()).then(r => { pb.innerHTML = r.pic ? `<a href="${r.pic}" target="_blank" rel="noopener"><img src="${r.pic}" alt="Chart picture"></a>` : ''; }).catch(() => { pb.innerHTML = ''; });
    }
    const f = root.querySelector('.jr-form'); if (f) wireForm(f);
  }

  function wireForm(f) {
    if (S.pop === 'hand' && !S.edit && f.classList.contains('jr-rb')) { f.classList.remove('jr-rb'); f.classList.add('jr-hand'); f.querySelector('.jr-mango')?.remove(); const m = f.querySelector('details.jr-man'); if (m) m.open = true; } // Log by hand drop-down (J 1:37pm ET 16 Dec)
    const st = { side: f.querySelector('[data-seg=side] .on')?.dataset.v || 'L', plan: (v => (v == null ? null : v === '1'))(f.querySelector('[data-seg=plan] .on')?.dataset.v), mood: +(f.querySelector('.jr-mood .on')?.dataset.mood) || null, setup: f.querySelector('.jr-chips .on')?.dataset.setup || '', pic: undefined, pa: [], pm: {} };
    const parts = () => [...f.querySelectorAll('.jr-prow')].map(r => ({ q: +r.querySelector('[data-pq]').value, p: r.querySelector('[data-pp]').value === '' ? NaN : +r.querySelector('[data-pp]').value })).filter(e => e.q > 0 && Number.isFinite(e.p));
    const val = n => f.elements[n].value, tr = () => { const sym = val('sym') === '_' ? val('osym').trim().toUpperCase() : val('sym'), pt = f.elements.partials.checked, ex = pt ? parts() : null;
      const qty = pt ? ex.reduce((a, e) => a + e.q, 0) : +val('qty'), exit = pt ? (qty ? Math.round(ex.reduce((a, e) => a + e.q * e.p, 0) / qty * 1e4) / 1e4 : null) : val('exit') === '' ? null : +val('exit');
      return { sym, side: st.side, entry: val('entry') === '' ? null : +val('entry'), exit, exits: pt && ex.length ? ex : undefined, qty, stop: val('stop') === '' ? null : +val('stop'), fees: (+val('fee') || 0) * (qty || 0),
        pv: val('sym') === '_' && +val('pv') ? +val('pv') : undefined, setup: st.setup, pa: st.pa, pm: Object.keys(st.pm).length ? st.pm : undefined, plan: st.plan, mood: st.mood, notes: val('notes'), lesson: val('lesson'), ai: aiTxt(), at: new Date(val('at')).getTime(), pl: keepPl(sym, entry0(), exit, qty) }; };
    const entry0 = () => (val('entry') === '' ? null : +val('entry')), keepPl = (sym, en, ex, q) => { const e = S.edit; return e && e.pl != null && e.sym === sym && e.side === st.side && e.entry === en && e.exit === ex && e.qty === q ? e.pl : undefined; };
    const aiTxt = () => { const e = f.querySelector('.jr-aisum'); const ed = S.edit && !S.edit.sample ? S.edit : null; return e ? (e.textContent + (st.aiNote ? ' · ' + st.aiNote : '')).trim() : st.pic === undefined && ed ? ed.ai : undefined; };
    const res = () => { const t = tr(), b = f.querySelector('.jr-res'); if (t.entry == null || t.exit == null || !t.qty || !t.sym) { b.innerHTML = `<span class="note">${f.elements.partials.checked && t.entry != null ? 'Add each exit below (contracts @ price) to see the result.' : 'Fill in entry, exit and contracts to see the result.'}</span>`; return; }
      const v = pnl(t), r = rOf(t), known = t.pv || PV[t.sym];
      b.innerHTML = `Result: <b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b> · ${(pts(t) > 0 ? '+' : '') + px(Math.round(pts(t) * 100) / 100)} pts${r != null ? ' · ' + r.toFixed(1) + ' R' : ''} <small>${known ? `(${esc(t.sym)} $${known}/pt${t.fees ? ', after fees' : ''})` : '(add $ per point)'}</small>`; };
    const ptSync = () => { const on = f.elements.partials.checked; f.querySelector('.jr-parts').hidden = !on; f.elements.exit.disabled = on; f.elements.qty.disabled = on; f.elements.exit.required = !on; f.elements.qty.required = !on;
      if (on) { const t = tr(); f.elements.qty.value = t.qty || ''; f.elements.exit.value = t.exit ?? ''; } };
    // ticking "Took partials" and unticking it again gives back the exit and contracts that were there (J 1:44am ET 15 Dec: they were wiped)
    f.elements.partials.onchange = () => { if (f.elements.partials.checked) f._keep = { q: val('qty'), x: val('exit') }; ptSync();
      if (!f.elements.partials.checked && f._keep) { if (val('exit') === '') f.elements.exit.value = f._keep.x; if (!(+val('qty') > 0)) f.elements.qty.value = f._keep.q; } res(); };
    f.querySelector('.jr-parts').onclick = e => { if (e.target.closest('.jr-addp')) { e.target.closest('.jr-addp').insertAdjacentHTML('beforebegin', prow({})); return; }
      const d = e.target.closest('[data-delp]'); if (d && f.querySelectorAll('.jr-prow').length > 1) { d.parentNode.remove(); ptSync(); res(); } };
    f.querySelector('.jr-parts').addEventListener('input', ptSync); ptSync();
    f.addEventListener('input', res); res();
    f.elements.sym.onchange = () => { st.needSize = false; f.querySelector('.jr-size')?.remove(); f.querySelector('.jr-oth').hidden = val('sym') !== '_'; res(); };
    f.querySelectorAll('[data-seg]').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = g.dataset.seg, on = !b.classList.contains('on') || k === 'side';
      g.querySelectorAll('button').forEach(x => x.classList.remove('on', 'r')); if (on) { b.classList.add('on'); if (b.dataset.v === 'S' || b.dataset.v === '0') b.classList.add('r'); }
      st[k] = k === 'side' ? b.dataset.v : on ? b.dataset.v === '1' : null; res(); });
    f.querySelector('.jr-mood').onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = !b.classList.contains('on'); f.querySelectorAll('.jr-mood button').forEach(x => x.classList.remove('on')); if (on) b.classList.add('on'); st.mood = on ? +b.dataset.mood : null; };
    f.querySelector('.jr-chips').onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-addsetup')) { const n = b.previousElementSibling && b.parentNode.querySelector('input.jr-new'); if (n) return n.focus(); b.insertAdjacentHTML('beforebegin', '<input class="jr-new" maxlength="30" placeholder="Name, then Enter">'); const i = b.parentNode.querySelector('.jr-new'); i.focus();
        i.onkeydown = ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); const v = i.value.replace(/[<>]/g, '').trim().slice(0, 30); if (!v) return; let x = []; try { x = JSON.parse(LS('oneind_jr_setups') || '[]'); } catch { x = []; } LS('oneind_jr_setups', JSON.stringify([...new Set([...x, v])]));
          i.insertAdjacentHTML('beforebegin', `<button type="button" data-setup="${esc(v)}">${esc(v)}</button>`); i.remove(); f.querySelector(`[data-setup="${CSS.escape(v)}"]`).click(); }; return; }
      const on = !b.classList.contains('on'); f.querySelectorAll('[data-setup]').forEach(x => x.classList.remove('on')); if (on) b.classList.add('on'); st.setup = on ? b.dataset.setup : ''; };
    const pad = f.querySelector('.jr-pad'), paw = pad && pad.querySelector('.jr-pa');
    const paRead = () => { st.pa = []; st.pm = {}; if (!paw) return; paw.querySelectorAll('.jr-par').forEach(x => { const c = x.querySelector('[data-pa]'); x.classList.toggle('on', c.checked); if (!c.checked) return; const id = +c.dataset.pa, m = Math.max(0.1, Math.min(50, +x.querySelector('[data-pm]').value || 1)); st.pa.push(id); if (m !== 1) st.pm[id] = m; });
      const n = st.pa.length, all = paw.querySelectorAll('[data-pa]').length; pad.querySelector('.jr-pas').innerHTML = n ? `<b>${n}</b> of ${all} account${all === 1 ? '' : 's'}${Object.keys(st.pm).length ? ' · with multipliers' : ''}` : 'None picked · tap to add prop accounts';
      (pad.dataset.keep || '').split(',').filter(Boolean).forEach(id => st.pa.push(+id)); f.querySelector('[data-gsave]').hidden = !n; };
    const paSet = sel => { paw.querySelectorAll('.jr-par').forEach(x => { const c = x.querySelector('[data-pa]'), o = sel[c.dataset.pa] != null; c.checked = o; if (o) x.querySelector('[data-pm]').value = sel[c.dataset.pa]; }); paRead(); };
    if (pad) { paRead();
      paw.addEventListener('input', paRead); paw.addEventListener('change', paRead);
      if (!S.padDoc) { S.padDoc = 1; document.addEventListener('click', e => { const d = root.querySelector('.jr-pad'); if (d && d.open && !d.contains(e.target)) d.open = false; }); }
      pad.querySelectorAll('[data-paall]').forEach(b => b.onclick = () => { paw.querySelectorAll('[data-pa]').forEach(c => { c.checked = b.dataset.paall === '1'; }); paRead(); });
      const gw = pad.querySelector('.jr-grp');
      gw.onclick = e => { const b = e.target.closest('button'); if (!b) return; const G = paGroups();
        if (b.dataset.grp != null) { const g = G[+b.dataset.grp]; if (g) paSet(Object.fromEntries(Object.entries(gIds(g)).filter(([id]) => paw.querySelector(`[data-pa="${id}"]`)))); gw.querySelectorAll('[data-grp]').forEach(x => x.classList.toggle('on', x === b)); return; }
        if (b.dataset.grpx != null) { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Delete?'; return; } G.splice(+b.dataset.grpx, 1); LS('oneind_jr_groups', JSON.stringify(G)); gw.innerHTML = grpHtml(); paRead(); return; }
        if (b.hasAttribute('data-gsave')) { if (gw.querySelector('.jr-gname')) return gw.querySelector('.jr-gname').focus(); b.insertAdjacentHTML('beforebegin', '<input class="jr-gname" maxlength="24" placeholder="Group name, then Enter">'); const i = gw.querySelector('.jr-gname'); i.focus();
          i.onkeydown = ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); const n = i.value.replace(/[<>]/g, '').trim().slice(0, 24); if (!n) return; paRead();
            const a = Object.fromEntries(st.pa.filter(id => paw.querySelector(`[data-pa="${id}"]`)).map(id => [id, st.pm[id] || 1])), G2 = paGroups().filter(g => g.n !== n).concat([{ n, a }]).slice(-20); LS('oneind_jr_groups', JSON.stringify(G2));
            gw.innerHTML = grpHtml(); gw.querySelectorAll('[data-grp]').forEach(x => x.classList.toggle('on', x.textContent.includes(n))); paRead(); }; } }; }
    // picture: shrink in the browser to a JPEG under ~380 KB
    const drop = f.querySelector('.jr-drop'), fin = drop.querySelector('input');
    const take = async file => { if (!file || !/^image\//.test(file.type)) return; drop.querySelector('span').textContent = 'Adding picture…';
      try { const img = await createImageBitmap(file), k = Math.min(1, 1400 / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let q = .82, u = c.toDataURL('image/jpeg', q); while (u.length > 380000 && q > .35) { q -= .12; u = c.toDataURL('image/jpeg', q); }
        if (u.length > 395000) throw new Error('big'); st.pic = u;
        // the AI gets a SHARPER copy (up to 2400px, high quality) so it can read prices exactly (J 1:48am ET 15 Dec); only the small one is saved
        { const k2 = Math.min(1, 2400 / img.width, 2400 / img.height), c2 = document.createElement('canvas'); c2.width = Math.round(img.width * k2); c2.height = Math.round(img.height * k2); c2.getContext('2d').drawImage(img, 0, 0, c2.width, c2.height);
          let q2 = .93, u2 = c2.toDataURL('image/jpeg', q2); while (u2.length > 3800000 && q2 > .5) { q2 -= .1; u2 = c2.toDataURL('image/jpeg', q2); } st.aiPic = u2.length <= 3900000 ? u2 : u; } drop.classList.add('has'); drop.querySelector('span').innerHTML = `<img src="${u}" alt=""> Picture added · tap to change`;
        f.querySelector('[data-ai]').hidden = false; f.querySelector('.jr-aiout').innerHTML = ''; { const pv = f.querySelector('.jr-pv'); pv.querySelector('img').src = u; pv.classList.add('has'); pv.querySelector('.jr-pin').placeholder = '✓ Picture added · ✕ to remove'; } if (st.aiAuto) { st.aiAuto = false; f.querySelector('[data-ai]').click(); }
      } catch { drop.querySelector('span').textContent = 'That picture didn\'t work. Try a smaller screenshot.'; } };
    fin.onchange = () => take(fin.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); e.stopPropagation(); drop.classList.remove('over'); aitop.classList.remove('over'); take(e.dataTransfer.files[0]); };
    // drag a picture anywhere onto Log a trade (or the green button): it is added and the AI reads it (J 12:32am ET 15 Dec)
    const aitop = f.querySelector('[data-aitop]'); let dn = 0;
    f.ondragenter = e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dn++; aitop.classList.add('over'); } }; f.ondragleave = () => { if (--dn <= 0) { dn = 0; aitop.classList.remove('over'); } };
    f.ondragover = e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); };
    f.ondrop = e => { const fl = e.dataTransfer?.files?.[0]; dn = 0; aitop.classList.remove('over'); if (!fl) return; e.preventDefault(); st.aiAuto = true; take(fl); };
    // paste a copied picture (Ctrl/Cmd+V) anywhere on the journal page: added + read by the AI (J 12:36am ET 15 Dec)
    if (window.__jrPaste) document.removeEventListener('paste', window.__jrPaste);
    window.__jrPaste = e => { if (!f.isConnected || !f.offsetParent) return; const it = [...(e.clipboardData?.items || [])].find(x => /^image\//.test(x.type)); if (it) { e.preventDefault(); st.aiAuto = true; take(it.getAsFile()); f.scrollIntoView({ block: 'nearest' }); } };
    document.addEventListener('paste', window.__jrPaste);
    // New trades go through Robo Bull: a picture dropped or pasted here is handed to the chat, which pops up and takes it from there (J 5:41am ET 16 Dec).
    if (f.classList.contains('jr-rb')) { const go = f.querySelector('.jr-rbgo'), rb = fl => { if (window.__askLog) { window.__askLog(fl); return true; } f.classList.remove('jr-rb'); return false; };
      go.onclick = () => rb();
      const q = f.querySelector('.jr-rbq'), tp = f.querySelector('.jr-rbtips'); if (q && tp) q.onclick = () => { tp.hidden = !tp.hidden; q.setAttribute('aria-expanded', String(!tp.hidden)); }; // picture tips (J 1:19pm ET 16 Dec)
      f.querySelector('.jr-mango').onclick = e => { e.stopPropagation(); S.pop = 'hand'; draw(); }; // by hand (J 1:37pm ET 16 Dec: its own drop-down)
      f.ondragenter = e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dn++; go.classList.add('over'); } }; f.ondragleave = () => { if (--dn <= 0) { dn = 0; go.classList.remove('over'); } };
      f.ondrop = e => { const fl = e.dataTransfer?.files?.[0]; dn = 0; go.classList.remove('over'); if (!fl) return; e.preventDefault(); e.stopPropagation(); if (!rb(fl)) { st.aiAuto = true; take(fl); } };
      document.removeEventListener('paste', window.__jrPaste);
      window.__jrPaste = e => { if (!f.isConnected || !f.offsetParent || (e.target.closest && e.target.closest('.ab-p'))) return; const it = [...(e.clipboardData?.items || [])].find(x => /^image\//.test(x.type)); if (it) { e.preventDefault(); const fl = it.getAsFile(); if (!rb(fl)) { st.aiAuto = true; take(fl); } } };
      document.addEventListener('paste', window.__jrPaste); }
    // AI reads the picture and fills the form (J 8:12pm ET 14 Dec). Nothing is saved until the member presses Save.
    const setv = (n, v) => { if (v != null && f.elements[n]) f.elements[n].value = v; };
    const fill = t => { if (t.sym) { if (TICKS.includes(t.sym)) setv('sym', t.sym); else { setv('sym', '_'); setv('osym', t.sym); } f.querySelector('.jr-oth').hidden = val('sym') !== '_'; }
      if (t.side === 'L' || t.side === 'S') f.querySelector(`[data-seg=side] [data-v="${t.side}"]`).click();
      setv('entry', t.entry);
      const parts = f.querySelector('.jr-parts');
      if (t.exits && t.exits.length > 1) { f.elements.partials.checked = true; parts.querySelectorAll('.jr-prow').forEach(r => r.remove()); t.exits.forEach(e => parts.querySelector('.jr-addp').insertAdjacentHTML('beforebegin', prow(e))); }
      else { f.elements.partials.checked = false; setv('exit', t.exit ?? (t.exits && t.exits[0] ? t.exits[0].p : null)); if (t.qty != null) setv('qty', t.qty); }
      if (t.stop != null) setv('stop', t.stop);
      if (t.setup) { const sb = [...f.querySelectorAll('[data-setup]')].find(x => x.dataset.setup.toLowerCase() === t.setup.toLowerCase()); if (sb && !sb.classList.contains('on')) sb.click(); }
      if (t.date) { const tm = t.time ? t.time.padStart(5, '0') : val('at').slice(11, 16) || '09:30'; setv('at', t.date + 'T' + tm); }
      ptSync(); res(); };
    // AFTER AN AI READ: show only what it missed; "Edit more" shows every box (J 1:27am ET 15 Dec)
    const man = f.querySelector('.jr-man'), mb = man.querySelector('summary b'), MB = mb.textContent;
    // The picture often can't show mini vs micro: then the member picks the size before saving (J 2:39pm ET 15 Dec "it needs to ask if micro or mini or nano")
    const FAMS = [['ES', 'MES'], ['NQ', 'MNQ'], ['YM', 'MYM'], ['RTY', 'M2K'], ['GC', 'MGC'], ['CL', 'MCL']];
    const sizeAsk = t => { const o = f.querySelector('.jr-aiout'); o.querySelector('.jr-size')?.remove(); st.needSize = false;
      const fam = t && (t.est || []).includes('sym') && FAMS.find(x => x.includes(t.sym)); if (!fam) return;
      st.needSize = true; o.insertAdjacentHTML('beforeend', `<div class="jr-size"><b>Which contract size was it?</b><div class="jr-chips"><button type="button" data-sz="${fam[0]}">Mini · ${fam[0]}</button><button type="button" data-sz="${fam[1]}">Micro · ${fam[1]}</button><button type="button" data-sz="_">Nano / other</button></div><small>The picture doesn't show the size, so pick it.</small></div>`);
      o.querySelectorAll('[data-sz]').forEach(b => b.onclick = () => { o.querySelectorAll('[data-sz]').forEach(y => y.classList.toggle('on', y === b)); st.needSize = false; const er = f.querySelector('.jr-err'); if (er) er.hidden = true;
        if (b.dataset.sz === '_') { setv('sym', '_'); setv('osym', ''); f.querySelector('.jr-oth').hidden = false; f.querySelector('.jr-man').open = true; f.elements.osym && f.elements.osym.focus(); }
        else { setv('sym', b.dataset.sz); f.querySelector('.jr-oth').hidden = true; }
        f.dispatchEvent(new Event('input', { bubbles: true })); const sm = o.querySelector('[data-sum] b'); if (sm && b.dataset.sz !== '_') sm.textContent = sm.textContent.replace(/^\S+/, b.dataset.sz); }); };
    const unask = () => { man.classList.remove('jr-ask'); f.querySelectorAll('.need').forEach(x => x.classList.remove('need')); mb.textContent = MB; };
    f.elements.partials.addEventListener('change', () => { if (!man.classList.contains('jr-ask')) return; const on = f.elements.partials.checked; f.querySelector('.jr-parts').classList.toggle('need', on); f.elements.qty.closest('label').classList.toggle('need', !on); });
    // POSITION BOX: red hit without green = loss (exit at stop), green without red = win (exit at target);
    // when the AI can't tell which came first it asks here (J 1:54am ET 15 Dec)
    const hitAsk = t => { f.querySelector('.jr-hit')?.remove(); if (!t || (t.hit !== 'unclear' && t.hit !== 'neither')) return;
      const tg = t.tgt ?? t.exit, sp = t.stop; const q = document.createElement('div'); q.className = 'jr-hit';
      q.innerHTML = `<b>${t.hit === 'neither' ? 'Price didn\'t reach the target or the stop on the picture.' : 'The AI couldn\'t tell which got hit first.'} How did it end?</b><span>${tg != null ? `<button type="button" data-h="t" class="pos">🎯 Hit the target first · ${px(tg)}</button>` : ''}${sp != null ? `<button type="button" data-h="s" class="neg">🛑 Hit the stop first · ${px(sp)}</button>` : ''}<button type="button" data-h="o">Closed somewhere else (type the exit)</button></span>`;
      f.querySelector('.jr-aiout').after(q); f.elements.exit.value = ''; res(); // no exit until the trader answers
      q.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const h = b.dataset.h;
        if (h === 'o') { setv('exit', ''); f.elements.exit.value = ''; unask(); man.open = true; f.elements.exit.focus(); } else f.elements.exit.value = h === 't' ? tg : sp;
        const sm = f.querySelector('.jr-aisum'); if (sm) sm.insertAdjacentHTML('beforeend', h === 't' ? ' · <b class="pos">hit the target ✓</b>' : h === 's' ? ' · <b class="neg">hit the stop</b>' : ' · closed elsewhere');
        q.remove(); res(); ask({ ...t, hit: null, exit: f.elements.exit.value === '' ? null : +f.elements.exit.value }); }); };
    const ask = (rt = {}) => { unask(); const miss = [], need = (el, n) => { if (el) { el.classList.add('need'); miss.push(n); } }, lab = n => f.elements[n] && f.elements[n].closest('label');
      if (val('entry') === '') need(lab('entry'), 'entry');
      if (!f.elements.partials.checked && val('exit') === '') need(lab('exit'), 'exit');
      if (rt.qty == null && !(rt.exits && rt.exits.length)) { need(f.elements.partials.closest('label'), 'partials?'); if (f.elements.partials.checked) f.querySelector('.jr-parts').classList.add('need'); else need(lab('qty'), 'contracts'); } // asked only when the picture shows no executions (J 1:39-1:40am ET 15 Dec)
      if (val('stop') === '') need(lab('stop'), 'stop');
      (rt.est || []).forEach(k => { const L = lab(k); if (L && !L.classList.contains('need') && val(k) !== '') { L.classList.add('need'); miss.push(k + ' ≈ check it'); } }); // prices the AI measured off the axis, not printed
      if (!st.setup) { f.querySelectorAll('[data-f=setup]').forEach(x => x.classList.add('need')); miss.push('setup'); }
      if (st.plan == null) need(f.querySelector('[data-seg=plan]').closest('label'), 'followed plan');
      if (!miss.length) { man.open = false; mb.textContent = 'All read ✓ · fill in or fix by hand'; return; }
      man.classList.add('jr-ask'); man.open = true; mb.textContent = (miss.every(m => m.includes('≈')) ? 'Check what the AI measured: ' : 'Just add what the AI missed: ') + miss.join(', '); };
    f.addEventListener('input', () => { const e = f.querySelector('.jr-err'); if (e) e.hidden = true; }); f.addEventListener('click', e => { if (e.target.closest('[data-seg],[data-setup],.jr-pt')) { const x = f.querySelector('.jr-err'); if (x) x.hidden = true; } });
    man.querySelector('[data-more]').onclick = () => { unask(); man.open = true; };
    // preview ✕: take the picture off so a new one can go in (J 12:47am ET 15 Dec); boxes already filled stay as they are
    f.querySelector('.jr-pin').oninput = e => { e.target.value = ''; };
    f.querySelector('[data-pvx]').onclick = () => { unask(); st.needSize = false; delete st.pic; delete st.aiPic; st.aiAuto = false; f.querySelector('.jr-pv').classList.remove('has'); f.querySelector('.jr-pv img').removeAttribute('src'); f.querySelector('.jr-pin').placeholder = '📋 Paste a screenshot here (Ctrl+V)'; f.querySelector('[data-ai]').hidden = true; f.querySelector('.jr-aiout').innerHTML = ''; drop.classList.remove('has'); drop.querySelector('span').textContent = 'Drop, paste or tap to add a screenshot'; fin.value = ''; };
    f.querySelector('.jr-man').ontoggle = e => { if (!S.edit) LS('oneind_jr_man', e.target.open ? '1' : '0'); };
    f.querySelector('[data-aitop]').onclick = () => { if (st.pic && !f.querySelector('[data-ai]').hidden) { st.aiAuto = true; f.querySelector('.jr-drop input').click(); } else { st.aiAuto = true; f.querySelector('.jr-drop input').click(); } }; // AI button always visible at the top (J 12:27am ET 15 Dec)
    f.querySelector('[data-ai]').onclick = async () => { const b = f.querySelector('[data-ai]'), o = f.querySelector('.jr-aiout'); if (!st.pic) return; b.disabled = true; b.textContent = 'Reading…'; o.innerHTML = '';
      let r; try { r = await (await fetch('/api/journal-read', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pic: st.aiPic || st.pic, last: LS('oneind_jr_sym') || '' }) })).json(); } catch { r = { error: 'ai' }; }
      b.disabled = false; b.textContent = '✨ Read the picture again';
      if (r.error) { o.innerHTML = `<p class="jr-err">${{ off: 'AI reading isn\'t switched on yet.', limit: 'You\'ve used today\'s picture reads. Try again tomorrow.', pic: 'That picture can\'t be read. Try a screenshot.' }[r.error] || 'The AI couldn\'t read it. Try again or fill it in yourself.'}${r.why ? `<br><small>(${esc(r.why)})</small>` : ''}</p>`; return; }
      st.aiNote = r.note || ''; const ts = (r.trades || []).filter(t => t.entry != null || t.exit != null || (t.exits && t.exits.length));
      if (!ts.length) { o.innerHTML = `<p class="note">No trade found on the picture.${r.note ? ' ' + esc(r.note) : ''}</p>`; return; }
      const ap = (t, k) => ((t.est || []).includes(k) ? '≈' : '');
      const sumOf = t => `<p class="jr-aisum"><b>${esc(t.sym || '?')} ${t.side === 'S' ? 'short' : 'long'}</b>${t.setup ? ` <i>${esc(t.setup)}</i>` : ''}${t.entry != null ? ' · in ' + ap(t, 'entry') + px(t.entry) : ''}${t.exit != null ? ' · out ' + ap(t, 'exit') + px(t.exit) : t.exits && t.exits.length ? ' · ' + t.exits.length + ' exits' : ''}${t.stop != null ? ' · stop ' + ap(t, 'stop') + px(t.stop) : ''}${t.qty != null ? ' · ' + t.qty + ' contract' + (t.qty === 1 ? '' : 's') : ''}</p>`;
      fill(ts[0]); ask(ts[0]); hitAsk(ts[0]);
      o.innerHTML = `<div data-sum>${sumOf(ts[0])}</div><p class="note">${ts.some(t => (t.est || []).length) ? "≈ = measured off the price axis, so check it. " : ""}Filled in ${ts.length > 1 ? 'trade 1 of ' + ts.length : 'the trade'}. Check every number before saving.${r.note ? ' ' + esc(r.note) : ''}</p>` + (ts.length > 1 ? `<div class="jr-chips">${ts.map((t, i) => `<button type="button" data-pick="${i}" class="${i ? '' : 'on'}">${esc(t.sym || '?')} ${t.side === 'S' ? 'short' : 'long'} ${t.entry != null ? '@ ' + px(t.entry) : ''}</button>`).join('')}</div>` : '');
      sizeAsk(ts[0]);
      o.querySelectorAll('[data-pick]').forEach(x => x.onclick = () => { o.querySelectorAll('[data-pick]').forEach(y => y.classList.toggle('on', y === x)); fill(ts[+x.dataset.pick]); ask(ts[+x.dataset.pick]); hitAsk(ts[+x.dataset.pick]); o.querySelector('[data-sum]').innerHTML = sumOf(ts[+x.dataset.pick]); sizeAsk(ts[+x.dataset.pick]); }); };
    f.querySelector('[data-cancel]')?.addEventListener('click', () => { S.edit = null; S.pop = ''; draw(); });
    f.onsubmit = async e => { e.preventDefault(); const t = tr(), er = f.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; unask(); f.querySelector('.jr-man').open = true; };
      if (st.needSize) return say('Pick the contract size (mini or micro) under the AI result first.');
      if (!t.sym || !/^[A-Z0-9]{1,6}$/.test(t.sym)) return say('Pick a ticker.'); if (f.elements.partials.checked && (!t.exits || !t.exits.length)) return say('You ticked "Took partials": add each exit (contracts @ price), or untick it.'); if (t.entry == null) return say('Add the entry price.'); if (t.exit == null) return say('Add the exit price.'); if (!(t.qty > 0)) return say('Add how many contracts.'); if (!t.at) return say('Add the date and time.');
      if (!TICKS.includes(t.sym) && !PV[t.sym] && !t.pv) return say('Add the $ per point for ' + t.sym + '.');
      // A price far from the entry is nearly always a missing digit (J 2:36pm ET 15 Dec: 2690 typed for 26290 saved a win as a huge loss). Warn once; Save again keeps it.
      { const far = [...(t.exits && t.exits.length ? t.exits.map(x => ['Exit', x.p]) : [['Exit', t.exit]]), ['Stop', t.stop]].filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && t.entry > 0 && Math.abs(v - t.entry) / t.entry > 0.1);
        const sig = far.map(x => x[1]).join(',') + '|' + t.entry;
        if (far.length && f.dataset.farOk !== sig) { f.dataset.farOk = sig; return say(far.map(([n, v]) => n + ' ' + v.toLocaleString('en-US')).join(' and ') + (far.length > 1 ? ' are' : ' is') + ' a long way from your entry ' + t.entry.toLocaleString('en-US') + '. Check for a missing digit. If it is right, press Save again.'); } }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Saving…';
      if (val('sym') !== '_') LS('oneind_jr_sym', t.sym); if (!S.edit) { LS('oneind_jr_fee', val('fee')); LS('oneind_jr_pa', JSON.stringify(Object.fromEntries(st.pa.filter(id => f.querySelector(`[data-pa="${id}"]`)).map(id => [id, st.pm[id] || 1])))); }
      const editing = S.edit && !S.edit.sample ? S.edit : null;
      const r = await post({ action: editing ? 'update' : 'add', id: editing && editing.id, trade: t, pic: st.pic });
      if (!r || !r.ok) { btn.disabled = false; btn.textContent = 'Save trade'; return say(r && r.error === 'big' ? 'That picture is too big.' : r && r.error === 'full' ? 'Your journal is full (3,000 trades).' : 'That didn\'t save. Try again.'); }
      const d = new Date(t.at); S.y = d.getFullYear(); S.m = d.getMonth(); S.sel = editing ? String(editing.id) : null; S.edit = null; S.pop = ''; S.day = ''; await load(); };
  }

  async function post(b) { try { return await (await fetch('/api/journal', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json(); } catch { return null; } }
  function csv() {
    const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Date', 'Ticker', 'Side', 'Entry', 'Exit', 'Stop', 'Contracts', 'Fees', 'Partials', 'Points', 'P&L', 'R', 'Setup', 'Followed plan', 'Mood', 'Notes', 'Lesson']].concat(S.trades.slice().sort((a, b) => a.at - b.at).map(t => {
      const r = rOf(t); return [new Date(t.at).toISOString(), t.sym, t.side === 'S' ? 'Short' : 'Long', t.entry, t.exit, t.stop, t.qty, t.fees, t.exits && t.exits.length > 1 ? t.exits.map(e => e.q + '@' + e.p).join(' ') : '', Math.round(pts(t) * 100) / 100, Math.round(pnl(t) * 100) / 100, r == null ? '' : r.toFixed(2), t.setup, t.plan == null ? '' : t.plan ? 'Yes' : 'No', t.mood ? MOODN[t.mood - 1] : '', t.notes, t.lesson]; }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'trade-journal.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // TUTORIAL (J 2:28am ET 15 Dec): while the website tour runs, the journal shows the sample trades so it looks real; your own trades come back after
  if (window.__jrTour) removeEventListener('tourdemo', window.__jrTour);
  window.__jrTour = () => { if (!S.trades) return; if (window.__tourDemo && !S.sample) { S._real = S.trades; S.sample = 'tour'; S.trades = sample(); draw(); }
    else if (!window.__tourDemo && S.sample === 'tour') { S.trades = S._real || []; S._real = null; S.sample = false; draw(); } };
  addEventListener('tourdemo', window.__jrTour);
  AP.pull().then(() => { fInit(); S.view = (v => VIEWS.some(x => x[0] === v) ? v : 'journal')(LS('oneind_jr_view'));S.eqp = (v => ['all', 'm', 'w', 'd'].includes(v) ? v : 'm')(LS('oneind_jr_eqp2')); S.hide = (() => { try { const h = JSON.parse(LS('oneind_jr_hide') || '{}'); return { tick: h.tick || [], setup: h.setup || [], side: h.side || [], plan: h.plan || [] }; } catch { return { tick: [], setup: [], side: [], plan: [] }; } })(); load(); });
}
