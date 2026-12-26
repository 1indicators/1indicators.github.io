// Prop firm tracker tab (J 8:14pm ET 14 Dec): purchases, resets, activation and monthly fees vs payouts, up or down on the year,
// and a tax estimate at the member's own rate. Saved on the account (/api/props). With no entries it shows SAMPLE numbers.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
import * as AP from '/assets/acct-prefs.js?v=2';
import * as TR from '/assets/trash.js?v=2';
import * as LAY from '/assets/lay.js?v=11';
import * as MF from '/assets/mfold.js?v=2';
import { accounts, progress } from '/assets/propcore.js?v=4';
import { pnl } from '/assets/journal.js?v=115';
// settings follow the member's account (acct-prefs.js), not just this browser
const LS = (k, v) => (v === undefined ? AP.get(k) : AP.set(k, v));
const FIRMS = ['Apex', 'Topstep', 'Tradeify', 'Lucid', 'Take Profit Trader', 'MyFundedFutures', 'Alpha Futures', 'Bulenox', 'FundedNext Futures', 'Earn2Trade'];
// each firm's main colour, read off its own website 14 Dec 2026 (J 8:39pm ET). No logos: their marks are theirs.
const FCOL = { Apex: '#1a2a6c', Topstep: '#f4f6f4', Tradeify: '#32cd32', Lucid: '#5a605c', 'Take Profit Trader': '#1fbf4f', MyFundedFutures: '#1e40af', // J 10:06pm ET 16 Dec: Apex navy, Tradeify lime, MFF navy blue, FundedNext indigo, TPT green, Topstep white, Lucid black // J 10:50pm ET 16 Dec: Tradeify = true lime green #32cd32 (the old #a6ff1a read as a weird yellow-green)
   'Alpha Futures': '#00e096', Bulenox: '#5b6cf0', 'FundedNext Futures': '#4b3fd6', Earn2Trade: '#f67504' };
const MONO = { Apex: 'AP', Topstep: 'TS', Tradeify: 'TF', Lucid: 'LU', 'Take Profit Trader': 'TPT', MyFundedFutures: 'MFF', 'Alpha Futures': 'AF', Bulenox: 'BX', 'FundedNext Futures': 'FN', Earn2Trade: 'E2T' };
const mono = f => MONO[f] || String(f).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase() || '?';
// the member's own firm list (J 9:09pm ET 14 Dec "edit the prop firms"): oneind_prop_firms = [{n, c}] in their order, on the account
let MYF = null;
const fcol = f => (MYF && (MYF.find(x => x.n === f) || {}).c) || FCOL[f] || '#93a093';
const HEX = /^#[0-9a-f]{6}$/i;
// money kinds + two status kinds (passed eval, blown) that carry no amount (J 8:24pm ET 14 Dec: account timeline)
const KIND = { buy: ['Account purchase', 'cost'], reset: ['Reset', 'cost'], activation: ['Activation fee', 'cost'], fee: ['Monthly / data fee', 'cost'], payout: ['Payout', 'in'], pass: ['Funded', 'st'], golive: ['Went live', 'st'], blown: ['Blown / failed', 'st'], adj: ['Profit adjustment', 'st'] };
const money = (v, sign) => (v < 0 ? '−' : sign && v > 0 ? '+' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 || !(Math.abs(v) % 1) ? 0 : 2 });
const isIn = e => e.kind === 'payout', isSt = e => KIND[e.kind] && KIND[e.kind][1] === 'st', isCost = e => !isIn(e) && !isSt(e);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fd = ms => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function sample() {
  const y = new Date().getFullYear(), now = Date.now(), out = [];
  const A = [['Apex', '50K #1', [[0, 4, 'buy', 167], [1, 10, 'pass'], [1, 11, 'activation', 85], [2, 12, 'payout', 1850], [3, 9, 'payout', 2400], [3, 20, 'blown']]],
    ['Topstep', '50K', [[0, 15, 'buy', 165], [1, 2, 'fee', 49], [1, 18, 'blown']]],
    ['Topstep', '100K', [[1, 21, 'buy', 165], [2, 4, 'reset', 99], [2, 20, 'pass'], [4, 1, 'payout', 2100], [5, 15, 'payout', 1600], [6, 22, 'blown']]],
    ['Tradeify', '100K', [[2, 12, 'buy', 199], [2, 28, 'blown']]],
    ['Apex', '50K #2', [[3, 6, 'buy', 167], [4, 4, 'pass'], [4, 5, 'activation', 85], [6, 7, 'payout', 3200], [8, 2, 'payout', 2750], [10, 12, 'payout', 2400]]],
    ['Take Profit Trader', '50K', [[4, 1, 'buy', 150], [4, 22, 'blown']]],
    ['Lucid', '50K', [[5, 3, 'buy', 150], [5, 28, 'pass'], [7, 10, 'payout', 1200]]],
    ['MyFundedFutures', '50K', [[6, 2, 'buy', 165], [6, 14, 'blown']]],
    ['Tradeify', '50K', [[7, 6, 'buy', 129], [8, 1, 'pass'], [9, 20, 'payout', 1500], [11, 9, 'payout', 1650]]],
    ['Bulenox', '50K', [[8, 3, 'buy', 115], [8, 20, 'reset', 80], [8, 28, 'blown']]],
    ['Topstep', '150K', [[9, 1, 'buy', 375], [9, 3, 'fee', 49], [10, 5, 'pass']]],
    ['Take Profit Trader', '100K', [[10, 10, 'buy', 200], [10, 24, 'blown']]],
    ['Lucid', '50K #2', [[11, 3, 'buy', 150]]]];
  let i = 0;
  A.forEach(([firm, acct, rows], j) => rows.forEach(([mo, d, kind, amt]) => { const at = new Date(y, mo, d, 12).getTime(); if (at > now) return;
    const e = { id: 's' + i++, sample: true, kind, firm, acct, amt: amt || 0, note: '', at };
    if (kind === 'buy') { const sz = parseInt(acct, 10) * 1000; Object.assign(e, { size: sz, start: 'eval', target: sz * .06, dd: sz * .05, ddt: 'eod', ptgt: sz * .04, spnl: sz * [.02, .065, .035, .01, .045][j % 5], sfp: sz * [.025, .041, .012][j % 3] }); }
    if (kind === 'pass') e.ptgt = parseInt(acct, 10) * 40;
    out.push(e); }));
  return out;
}

export function mount(el, opts = {}) {
  const S = { lay: false, entries: [], trades: [], sample: false, y: new Date().getFullYear(), edit: null, kind: 'buy', firm: '' };
  el.innerHTML = '<div class="jr pt jx"><p class="note">Loading your prop tracker…</p></div>';
  const root = el.firstChild;
  const phoneStyle = document.createElement('style');
  phoneStyle.textContent = `#ptout :is(.phoneNav,.density,.foldOne,.brief){display:none}
@media screen and (max-width:700px){
html body #mout #ptout:is(#ptout) {min-width:0;--lime:#9afa72;--edge:#29372f;overflow-wrap:anywhere}
html body #mout #ptout:is(#ptout) :is(.pt-lay,.pt-blk,.pt-ebox,.pt-eright,.pt-eright>.jr-card,.pt-board,.pt-ins,.pt-insp:not([hidden]),.pt-top1,.pt-byf,.pt-stx,.pt-split,.pt-tx2){display:block!important;width:100%!important;min-width:0!important;height:auto!important;max-height:none!important;min-height:0!important;overflow:visible!important;zoom:1!important;transform:none!important}
html body #mout #ptout:is(#ptout) .pt-blk{margin:12px 0!important;padding:0!important;position:relative!important;inset:auto!important}
html body #mout #ptout:is(#ptout) .jr-card{padding:12px!important;border-radius:16px;max-width:100%}
html body #mout #ptout:is(#ptout) :is(button,summary,.pt-hb,.pt-rcb){min-height:44px!important;touch-action:manipulation;white-space:normal!important;line-height:1.2!important;font-size:13px!important}
html body #mout #ptout:is(#ptout) summary,html body #mout #ptout:is(#ptout) .pt-hb{display:flex;align-items:center}
html body #mout #ptout:is(#ptout) :is(input:not([type=checkbox]),select){font-size:16px!important;min-width:0!important;max-width:100%;min-height:44px!important}
html body #mout #ptout:is(#ptout) input[type=checkbox]{width:22px!important;height:22px!important;flex-shrink:0}
html body #mout #ptout:is(#ptout) :is(.jr-hd,.jr-hr,.pt-bh,.pt-bulk2,.pt-bff,.pt-reph,.pt-fh,.pt-insh,.pt-wh,.jr-btns,h3){flex-wrap:wrap!important;height:auto!important;gap:7px!important}
html body #mout #ptout:is(#ptout) .jr-hr2{display:flex!important;justify-content:space-between}html body #mout #ptout:is(#ptout) .jr-hr2>.sp{display:none}
html body #mout #ptout:is(#ptout) .pt-yrs{flex-wrap:wrap;max-width:100%}html body #mout #ptout:is(#ptout) .pt-yrs button{min-width:50px}html body #mout #ptout:is(#ptout) [data-new]{padding:0 13px!important}
html body #mout #ptout:is(#ptout) .phoneNav{display:grid;grid-template-columns:repeat(3,1fr);position:sticky;top:0;background:#0c120f;z-index:18;padding:4px;border:1px solid var(--edge);border-radius:15px;box-shadow:0 6px 18px #0005;margin:10px 0}
html body #mout #ptout:is(#ptout) .phoneNav button{border:0;background:none;color:#c5cec8;font-weight:700;border-radius:11px}html body #mout #ptout:is(#ptout) .phoneNav [aria-current=true]{color:var(--lime);background:#203b29}
html body #mout #ptout:is(#ptout) :is(.pt-top1,.pt-board,.pt-ins){scroll-margin-top:65px}
html body #mout #ptout:is(#ptout) :is(.jr-stats,.pt-kpis,.pt-insv){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;width:100%!important;gap:7px!important;height:auto!important;overflow:visible!important}
html body #mout #ptout:is(#ptout) .pt-hero{grid-column:1/-1;width:100%;padding:12px}html body #mout #ptout:is(#ptout) .pt-hero>b{font-size:28px!important}
html body #mout #ptout:is(#ptout) :is(.jr-st,.pt-kpi){width:auto!important;min-width:0!important;padding:10px!important;height:auto!important}html body #mout #ptout:is(#ptout) :is(.jr-st,.pt-kpi)>b{font-size:17px!important;white-space:normal!important}html body #mout #ptout:is(#ptout) .pt-top1>h3{display:flex!important;align-items:center;min-height:44px}
html body #mout #ptout:is(#ptout) .pt-cl,html body #mout #ptout:is(#ptout) .pt-firms{display:grid!important;grid-template-columns:minmax(0,1fr)!important;height:auto!important;max-height:none!important;overflow:visible!important;gap:10px!important}
html body #mout #ptout:is(#ptout) .pt-ac2{height:auto!important;min-width:0;width:100%!important;padding:12px!important;overflow:visible!important}html body #mout #ptout:is(#ptout) .pt-ah>span{min-width:0}html body #mout #ptout:is(#ptout) .pt-ah :is(b,small){white-space:normal!important}html body #mout #ptout:is(#ptout) .pt-ah b{font-size:16px}html body #mout #ptout:is(#ptout) .pt-ah small,html body #mout #ptout:is(#ptout) .pt-ddn,html body #mout #ptout:is(#ptout) .pt-pgl{font-size:12px!important}html body #mout #ptout:is(#ptout) .pt-emenu>div{max-width:75vw}html body #mout #ptout:is(#ptout) .pt-emenu>summary{padding:0 10px}html body #mout #ptout:is(#ptout) .pt-abtn{display:grid;grid-template-columns:1fr 1fr;gap:10px}html body #mout #ptout:is(#ptout) .pt-abtn button{width:100%!important}
html body #mout #ptout:is(#ptout) .pt-insh{display:block!important}html body #mout #ptout:is(#ptout) .pt-insv{margin:10px 0;padding:4px;border-radius:14px}html body #mout #ptout:is(#ptout) .pt-insv button{width:100%!important;padding:4px!important;border-radius:10px}
html body #mout #ptout:is(#ptout) :is(.pt-repw,.pt-scr,.pt-tlw,.pt-stg>.jr-card,.pt-herw,.pt-fpop,.pt-sheet){max-width:100%;overflow-x:auto!important;overscroll-behavior-x:contain}
html body #mout #ptout:is(#ptout) :is(.pt-stg,.pt-split,.pt-tx2){display:block!important}html body #mout #ptout:is(#ptout) .pt-ch{min-width:580px}html body #mout #ptout:is(#ptout) .pt-split section{margin-bottom:14px}html body #mout #ptout:is(#ptout) .pt-rept th:first-child,html body #mout #ptout:is(#ptout) .pt-rept td:first-child{position:sticky;left:0;background:#121c17;z-index:1}
html body #mout #ptout:is(#ptout) .pt-ndd{position:fixed!important;inset:auto 0 0!important;max-width:100vw!important;width:100%!important;max-height:92dvh!important;overflow:auto!important;overscroll-behavior:contain;background:#101713!important;padding:12px 12px calc(16px + env(safe-area-inset-bottom))!important;z-index:2000!important;transform:none!important;box-shadow:0 -50vh 0 50vh #0009;border-radius:20px 20px 0 0}
html body #mout #ptout:is(#ptout):has(.pt-ndd) .phoneNav{visibility:hidden}html body #mout #ptout:is(#ptout) .pt-ddx{position:sticky!important;float:right;top:0;width:44px;background:#223328;z-index:3}
html body #mout #ptout:is(#ptout) .pt-ndd :is(.jr-right,.pt-nf,.pt-sx,.pt-m,.pt-g){min-width:0!important;max-width:100%!important;width:100%!important;overflow:visible!important;height:auto!important;max-height:none!important}
html body #mout #ptout:is(#ptout) .pt-ndd .pt-g,html body #mout #ptout:is(#ptout) .pt-apan .jr-r2{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px!important}html body #mout #ptout:is(#ptout) .pt-sz{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}html body #mout #ptout:is(#ptout) .pt-sz>span{grid-column:1/-1}html body #mout #ptout:is(#ptout) .pt-sz>*{width:100%!important}html body #mout #ptout:is(#ptout) .pt-nf>.jr-btns{position:sticky;bottom:0;background:#101713;z-index:2;padding:8px 0}
}@media screen and (max-width:700px){html body #mout #ptout:is(#ptout) .pt-top1.mf .jr-stats,html body #mout #ptout:is(#ptout) .pt-board.mf>:not(.pt-bh){display:none!important}html body #mout #ptout:is(#ptout) .jr-stats>*{grid-area:auto!important;flex:none!important;width:100%!important}html body #mout #ptout:is(#ptout) .jr-stats .pt-hero{grid-column:1/-1!important}html body #mout #ptout:is(#ptout) .pt-insv button{min-width:0!important;max-width:100%!important}html body #mout #ptout:is(#ptout) .pt-top1 h3{margin:0!important;padding:0!important}html body #mout #ptout:is(#ptout) .pt-top1:not(.mf) h3{margin-bottom:10px!important}html body #mout #ptout:is(#ptout) .pt-insv{display:grid!important;grid-auto-flow:row!important}html body #mout #ptout:is(#ptout) .pt-ac2 .pt-cb{min-height:0!important}html body #mout #ptout:is(#ptout) .pt-yrs{height:auto!important}html body #mout #ptout:is(#ptout) .pt-blk{border:none!important}html body #mout #ptout:is(#ptout) .pt-bh h3{margin:0!important}html body #mout #ptout:is(#ptout) .pt-firms{margin-top:12px} }@media screen and (max-width:700px){
#ptout .density{display:flex;gap:4px;background:#090e0c;border:1px solid #2c3730;border-radius:12px;padding:3px;margin:8px 0}#ptout .density button{flex:1;border:0;background:transparent;border-radius:9px;font-weight:700;color:#c5ccc7}#ptout .density [aria-pressed=true]{color:#a7fc81;background:#223a29}
#ptout .pt-ac2 .brief{display:none}html body #mout #ptout:is(#ptout) .pt-ac2.slim{display:block!important;min-height:0!important;background:#111815!important;border:1px solid #2b3c32!important;border-left:3px solid var(--fc)!important;border-radius:14px!important;cursor:pointer;padding:11px 13px!important}html body #mout #ptout:is(#ptout) .slim>:not(.pt-ah,.brief),#ptout .slim .pt-emenu{display:none!important}
#ptout .slim .pt-ah{margin:0!important;padding:0!important;gap:8px!important;border:0!important}#ptout .slim .pt-ah:after{content:'⌄';font:700 22px system-ui;color:#b4c9ba;margin-left:auto}#ptout .slim .brief{display:block!important;width:100%;padding:0;background:transparent;border:0;text-align:left;color:#f2f6f2;font:500 13px system-ui;font-variant-numeric:tabular-nums}#ptout .brief span{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:10px;color:#b8c5bd;font-size:12px}#ptout .brief strong{color:#f3f7f4;font-size:14px}#ptout .brief i{display:block;height:5px;background:#2b3731;border-radius:4px;margin:7px 0 0}#ptout .brief i:before{content:'';display:block;width:var(--pct);height:100%;background:linear-gradient(90deg,#91fd58,#2ce8aa);border-radius:4px}#ptout .brief span:last-child strong{color:#9dfa78}#ptout .brief span.warn strong{color:#ffae72}#ptout .brief span.hit strong{color:#ff7983}#ptout .foldOne{width:100%;background:transparent;color:#badaaf;border:0;border-top:1px solid #2d3e33;margin-top:8px;font-weight:600}#ptout .pt-ac2.slim .foldOne{display:none!important}#ptout .pt-board:not(.dense) .foldOne{display:none!important}}
@media screen and (max-width:700px){
#ptout .pt-board.dense .pt-ac2:not(.slim):not(.open) .foldOne{display:block}
#ptout .pt-board .pt-ac2.slim .brief{display:block!important}
#ptout .pt-board .pt-ac2.slim .pt-ah .pt-emenu{display:none!important}
#ptout .pt-board .pt-ac2.slim:focus-within{outline:2px solid #8afb78;outline-offset:2px}
#ptout .pt-board .pt-ac2.slim .pt-ah span{overflow-wrap:anywhere}
#ptout .pt-board .pt-ac2.slim .brief strong{text-align:right}
}
/* Short labels and roomy hit areas on narrow phones. Stack ledger records inside their panel. */
@media screen and (max-width:480px){
html body #mout #ptout .pt.jr.jx .pt-insv,html body #mout #ptout .pt.jr.jx .pt-bff .pt-seg3{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important;border-radius:14px!important;padding:5px!important;width:100%!important;height:auto!important;min-width:0!important;box-sizing:border-box!important;background:#0a100e!important}
html body #mout #ptout .pt.jr.jx :is(.pt-insv,.pt-bff .pt-seg3) button{display:flex!important;align-items:center;justify-content:center;text-align:center;border-radius:9px!important;border:1px solid #28372e!important;font:650 12px/1.25 system-ui!important;white-space:normal!important;min-width:0!important;min-height:44px!important;padding:5px!important;letter-spacing:0!important;box-shadow:none!important;text-wrap:balance}
html body #mout #ptout .pt.jr.jx :is(.pt-insv,.pt-bff .pt-seg3) button:not(.on){background:#121a16!important;color:#d4ded7!important}
html body #mout #ptout .pt.jr.jx :is(.pt-insv,.pt-bff .pt-seg3) button.on{background:linear-gradient(110deg,#92fb62,#39e6ac)!important;color:#061109!important}
html body #mout #ptout .pt.jr.jx .pt-bff{flex:1 0 100%!important;width:100%!important;flex-wrap:wrap!important}html body #mout #ptout .pt.jr.jx .pt-bff :is(select,input){width:100%!important;max-width:100%!important}
html body #mout #ptout .pt.jr.jx :is(.pt-bh,.pt-chd,.pt-top1 h3,.pt-reph,.pt-rep summary,.pt-fer,.pt-herw,.pt-bulk2){margin-inline:0!important;max-width:100%!important;min-width:0!important;flex-wrap:wrap!important;white-space:normal!important;height:auto!important}
html body #mout #ptout .pt.jr.jx :is(.pt-hero,.jr-st,.pt-kpi,.pt-fh,.pt-pgl,.pt-ah,.pt-prev) :is(b,small,span){max-width:100%!important;min-width:0!important;white-space:normal!important;overflow-wrap:anywhere!important;text-overflow:clip!important;height:auto!important}
html body #mout #ptout .pt.jr.jx :is(.pt-split section,.pt-fpop,.pt-side,.pt-sheet,.pt-rep,.pt-tx2,.pt-scr,.pt-repw){width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
html body #mout #ptout .pt.jr.jx :is(.pt-rept,.pt-allt,.pt-q),html body #mout #ptout .pt.jr.jx :is(.pt-rept,.pt-allt,.pt-q) :is(tbody,tfoot){display:block!important;width:100%!important;min-width:0!important;max-width:100%!important}
html body #mout #ptout .pt.jr.jx :is(.pt-rept,.pt-allt) thead{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip-path:inset(50%)}
html body #mout #ptout .pt.jr.jx :is(.pt-rept,.pt-allt,.pt-q) :is(tbody,tfoot) tr{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 8px;border-bottom:1px solid #29352e!important;padding:10px 0!important;height:auto!important;align-items:center}
html body #mout #ptout .pt.jr.jx :is(.pt-rept,.pt-allt,.pt-q) td{display:block!important;position:static!important;width:auto!important;min-width:0!important;max-width:100%!important;white-space:normal!important;overflow-wrap:anywhere!important;padding:2px!important;height:auto!important;border:0!important;background:none!important;font-size:12px!important;text-align:left!important}
html body #mout #ptout .pt.jr.jx .pt-allt td:nth-child(2),html body #mout #ptout .pt.jr.jx td[colspan],html body #mout #ptout .pt.jr.jx .pt-rept td:first-child,html body #mout #ptout .pt.jr.jx .pt-rept td:last-child{grid-column:1/-1}
html body #mout #ptout .pt.jr.jx .pt-allt td:nth-child(2){grid-row:1;font-weight:700}html body #mout #ptout .pt.jr.jx .pt-allt td:nth-child(3){grid-column:1/-1;grid-row:3;color:#bbc9c0}html body #mout #ptout .pt.jr.jx .pt-allt td:nth-child(4){text-align:right!important;font-weight:750}
html body #mout #ptout .pt.jr.jx .pt-rept td::before{display:block;font:600 11px/1.4 system-ui;color:#a6baac;margin-bottom:2px}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(1):not([colspan])::before{content:'Firm'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(2):not([colspan])::before{content:'Account'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(3):not([colspan])::before{content:'Size'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(4):not([colspan])::before{content:'Type'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(5):not([colspan])::before{content:'Status'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(6):not([colspan])::before{content:'Bought'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(7):not([colspan])::before{content:'Ended'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(8):not([colspan])::before{content:'Spent'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(9):not([colspan])::before{content:'Paid out'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(10):not([colspan])::before{content:'Net'}
html body #mout #ptout .pt.jr.jx .pt-rept tbody td:nth-child(11):not([colspan])::before{content:'Receipts'}
html body #mout #ptout .pt.jr.jx .pt-rept tfoot td:nth-child(2)::before{content:'Spent'}
html body #mout #ptout .pt.jr.jx .pt-rept tfoot td:nth-child(3)::before{content:'Paid out'}
html body #mout #ptout .pt.jr.jx .pt-rept tfoot td:nth-child(4)::before{content:'Net'}
html body #mout #ptout .pt.jr.jx .pt-rept tfoot td:nth-child(5)::before{content:'Receipts'}
html body #mout #ptout .pt.jr.jx .pt-q td:nth-child(even){text-align:right!important}html body #mout #ptout .pt.jr.jx .pt-q td:nth-child(3)::before{content:'Est. ';color:#a6baac}html body #mout #ptout .pt.jr.jx .pt-reph>*{max-width:100%!important;flex-wrap:wrap!important}
html body #mout #ptout .pt.jr.jx .pt-fer{display:flex!important;gap:5px!important}html body #mout #ptout .pt.jr.jx .pt-fer input:not([type=color]){flex:1 1 65%!important}html body #mout #ptout .pt.jr.jx .pt-herw input{max-width:100%!important;width:100%!important}
html body #mout #ptout .pt.jr.jx .pt-ndd .pt-step button,html body #mout #ptout .pt.jr.jx .pt-ndd .pt-sz button{padding-inline:5px!important}
html body #mout #ptout .pt.jr.jx .pt-ch,html body #mout #ptout .pt.jr.jx .pt-tl{min-width:0!important;width:100%!important;max-width:100%!important;height:auto!important}html body #mout #ptout .pt.jr.jx :is(.pt-tlw,.pt-stg>.jr-card){padding-inline:2px!important}
}
#ptout .firmFold{display:none!important}
@media screen and (max-width:700px){
#ptout .pt-board.grouped .pt-cl .pt-ac2{order:var(--firm-order)!important}
html body #mout #ptout:is(#ptout) .pt.jr.jx .pt-board.grouped .pt-cl .pt-ac2.firmClosed{display:none!important}
#ptout .pt-board.grouped .pt-cl .firmFold{display:grid!important;grid-template-columns:minmax(0,1fr) 16px;gap:3px 6px;align-items:center;text-align:left;color:#eff7f3;border:1px solid #2b3932;background:#101914;border-radius:12px;padding:10px 12px;width:100%;min-width:0;scroll-margin-top:64px;overflow-wrap:anywhere}
#ptout .firmFold strong{font-size:14px}#ptout .firmFold span{font-size:12px;color:#b9ccbe;grid-column:1}#ptout .firmFold:after{content:'⌄';grid-column:2;grid-row:1/3;color:#a0fa7e;font-size:21px}#ptout .firmFold[aria-expanded=true]:after{transform:rotate(180deg)}#ptout .firmFold[aria-expanded=true]{border-color:#61965a!important}
html body #mout #ptout:is(#ptout) .jr.pt .density button{min-width:0!important;padding:3px!important;font:650 12px system-ui!important}
html body #mout #ptout .jr.pt .pt-byf>h3{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center}#ptout .pt-byf .pt-bff{grid-column:1/-1;grid-row:2;margin:0!important}#ptout .pt-byf h3 [data-fe]{grid-column:2;grid-row:1}
html body #mout #ptout:is(#ptout) .jr.pt .pt-insv button[data-iv]{font-size:12px!important;padding-inline:6px!important;letter-spacing:0!important}
}`;
  el.append(phoneStyle);
  const load = async () => {
    if (S.sample === 'demo' && S.trades) { draw(); return; } /* sample edits live in memory only */
    // Tier 1 (J 2:35am ET 15 Dec): the prop tracker is ALL-ACCESS; it shows made-up accounts, blurred, under an upgrade card
    if (opts.locked) { S.sample = 'lock'; S.entries = sample(); S.trades = []; draw(); return; }
    let r; try { r = await (await fetch('/api/props', { credentials: 'same-origin' })).json(); } catch { r = null; }
    if (!r || r.error) { root.innerHTML = `<p class="note">${r && r.error === 'signin' ? 'Sign in to use the prop tracker.' : 'The prop tracker didn\'t load. Refresh to try again.'}</p>`; return; }
    S.entries = r.entries || []; S.sample = !S.entries.length; if (S.sample) S.entries = sample(); else if (window.__tourDemo) { S._real = S.entries; S.sample = 'tour'; S.entries = sample(); } else if (LS('oneind_prop_demo') !== '0') { S._real = S.entries; S.sample = 'demo'; S.entries = sample(); } /* J 11:23pm ET 16 Dec: sample ON by default (until turned off), editable, resets each time it's turned on */
    // journal trades tagged with prop accounts drive each account's progress bar
    let j; try { j = await (await fetch('/api/journal', { credentials: 'same-origin' })).json(); } catch { j = null; }
    S.trades = (j && j.trades) || [];
    if (S.addTpl) { const q = S.addTpl; S.addTpl = null; const A = accounts(S.entries).filter(a => a.id != null && a.firm === q.firm && q.names.includes(a.name) && a.stage !== 'blown'), G = TPL(); q.tpl.forEach(i => { const g = G[i]; if (g && !g.rule) { g.a = g.a || {}; A.forEach(a => { g.a[String(a.id)] = g.a[String(a.id)] || 1; }); } }); tplSet(G); } // a new account goes straight into the templates picked on the form
    draw();
  };
  const rate = () => { const v = parseFloat(LS('oneind_prop_tax')); return Number.isFinite(v) && v >= 0 && v <= 70 ? v : 25; };
  const myFirms = () => { let L = null; try { L = JSON.parse(LS('oneind_prop_firms') || 'null'); } catch { L = null; }
    MYF = Array.isArray(L) ? L.filter(x => x && typeof x.n === 'string' && x.n.trim()).map(x => ({ n: x.n.trim().slice(0, 40), c: HEX.test(x.c) ? x.c : '' })) : FIRMS.map(n => ({ n, c: '' })); return MYF; };
  const firms = () => [...new Set([...myFirms().map(x => x.n), ...S.entries.filter(e => !e.sample).map(e => e.firm)])];
  // year picker: All, then each year (J 11:56pm ET 14 Dec). All time runs from the first entry's year to the end of this year.
  const NOWY = () => new Date().getFullYear(), yspan = () => { const ys = S.entries.map(e => new Date(e.at).getFullYear()); return [Math.min(NOWY(), ...ys), Math.max(NOWY(), ...ys)]; };
  const yr = () => S.all ? [new Date(yspan()[0], 0, 1).getTime(), new Date(yspan()[1] + 1, 0, 1).getTime() - 1] : [new Date(S.y, 0, 1).getTime(), new Date(S.y + 1, 0, 1).getTime() - 1];
  const yl = () => S.all ? 'All time' : S.y;
  // chart ticks: months of the year, or (All time) each year plus its quarters when there's room
  const ticks = () => { if (!S.all) return MON.map((m, k) => [new Date(S.y, k, 1).getTime(), m]); const [a, b] = yspan(), T = []; for (let y = a; y <= b; y++) { T.push([new Date(y, 0, 1).getTime(), String(y)]); if (b - a < 3) [3, 6, 9].forEach(k => T.push([new Date(y, k, 1).getTime(), MON[k]])); } return T; };

  // LOOK D: break-even race, cumulative payouts vs spent, net dashed, the day you crossed into profit
  function race(ys) {
    const a = ys.filter(e => !isSt(e)).sort((x, y) => x.at - y.at), [t0, t1] = yr(), tn = Math.min(Date.now(), t1);
    let ci = 0, co = 0, cross = null, was = 0; const P = [{ at: t0, i: 0, o: 0 }];
    a.forEach(e => { if (isIn(e)) ci += e.amt; else co += e.amt; const n = ci - co; if (was < 0 && n >= 0 && !cross) cross = e.at; was = n; P.push({ at: e.at, i: ci, o: co, e }); });
    P.push({ at: tn, i: ci, o: co });
    const W = 760, H = 300, L = 54, B = H - 24, lo = Math.min(0, ...P.map(p => p.i - p.o)), hi = Math.max(1, ...P.map(p => Math.max(p.i, p.o)));
    const X = t => L + (t - t0) / (t1 - t0) * (W - L - 10), Y = v => 10 + (hi - v) / ((hi - lo) || 1) * (B - 10);
    const step = (f) => P.map((p, k) => (k ? `L${X(p.at).toFixed(1)} ${Y(f(P[k - 1])).toFixed(1)} L` : 'M') + `${X(p.at).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join(' ');
    const nice = v => { const m = Math.pow(10, Math.floor(Math.log10(v || 1))); return [1, 2, 2.5, 5, 10].map(k => k * m).find(k => v / k <= 5); }, gs = nice((hi - lo) || 1), grid = [];
    for (let v = Math.ceil(lo / gs) * gs; v <= hi; v += gs) grid.push(`<line x1="${L}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? '#5c6b5c' : '#1e2a1f'}"${v === 0 ? ' stroke-dasharray="4 4"' : ''}/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#93a093" font-size="10">${v < 0 ? '−' : ''}$${Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'k' : Math.abs(v)}</text>`);
    const mons = ticks().map(([tt, m]) => `<text x="${X(tt) + 2}" y="${H - 6}" fill="#93a093" font-size="10">${m}</text>`).join('');
    const hits = P.filter(p => p.e).map(p => `<circle cx="${X(p.at).toFixed(1)}" cy="${Y(isIn(p.e) ? p.i : p.o).toFixed(1)}" r="6" class="hit"><title>${fd(p.at)} · ${esc(p.e.firm)} ${KIND[p.e.kind][0].toLowerCase()} ${isIn(p.e) ? '+' : '−'}${money(p.e.amt)} · net ${money(p.i - p.o, true)}</title></circle>`).join('');
    const cx = cross ? `<circle cx="${X(cross)}" cy="${Y(0)}" r="6" fill="#ffd60a"/><text x="${X(cross) + (X(cross) > W - 190 ? -10 : 10)}" y="${Y(0) - 10}" fill="#ffd60a" font-size="12" font-weight="700" text-anchor="${X(cross) > W - 190 ? 'end' : 'start'}">Break-even · ${fd(cross)}</text>` : '';
    return { cross, html: `<div class="jr-card pt-race"><h3>Break-even race <span class="pt-lg"><i style="background:#39ff14"></i>Paid out <i style="background:#ff4d5e"></i>Spent <i class="dash"></i>Net</span></h3>
      ${a.length ? `<svg viewBox="0 0 ${W} ${H}" class="pt-ch">${grid.join('')}${mons}<path d="${step(p => p.o)}" fill="none" stroke="#ff4d5e" stroke-width="2.2"/><path d="${step(p => p.i)}" fill="none" stroke="#39ff14" stroke-width="2.5"/><path d="${step(p => p.i - p.o)}" fill="none" stroke="#eef3ee" stroke-width="1.6" stroke-dasharray="6 4"/>${cx}${hits}</svg>` : '<p class="note">Add a purchase or payout to start the race.</p>'}</div>` };
  }
  // LOOK A: one card per firm
  // By firm period filter (J 11:38-11:39pm ET 16 Dec "filters for month year and all" + "pick what year and custom date"); saved oneind_prop_bf
  const BF = () => { let v = {}; try { v = JSON.parse(LS('oneind_prop_bf') || '{}') || {}; } catch (e) { } const d = new Date(); return { m: ['month', 'year', 'all', 'custom'].includes(v.m) ? v.m : 'year', y: v.y || S.y || d.getFullYear(), mo: v.mo || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, a: v.a || '', b: v.b || '' }; };
  const bfIn = (e, f) => { const t = new Date(e.at); if (f.m === 'all') return true; if (f.m === 'year') return t.getFullYear() === +f.y; if (f.m === 'month') return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}` === f.mo; const a = f.a ? new Date(f.a + 'T00:00').getTime() : -Infinity, b = f.b ? new Date(f.b + 'T23:59:59').getTime() : Infinity; return e.at >= a && e.at <= b; };
  function bfBar(f) {
    const yl = [...new Set([NOWY(), ...S.entries.map(e => new Date(e.at).getFullYear())])].sort((a, b) => b - a);
    const ex = f.m === 'year' ? `<select data-bfy aria-label="Year">${yl.map(y => `<option${+f.y === y ? ' selected' : ''}>${y}</option>`).join('')}</select>`
      : f.m === 'month' ? `<input type="month" data-bfmo value="${esc(f.mo)}" aria-label="Month">`
      : f.m === 'custom' ? `<input type="date" data-bfa value="${esc(f.a)}" aria-label="From"><span>to</span><input type="date" data-bfb value="${esc(f.b)}" aria-label="To">` : '';
    return `<div class="pt-bff"><div class="hmseg sm pt-seg3">${[['month', 'Month'], ['year', 'Year'], ['all', 'All'], ['custom', 'Custom']].map(([k, l]) => `<button type="button" data-bfm="${k}" class="${f.m === k ? 'on' : ''}">${l}</button>`).join('')}</div>${ex}</div>`;
  }
  function firmCards(ys0, accs) {
    const BFv = BF(), ys = S.entries.filter(e => bfIn(e, BFv));
    const fm = {}; ys.forEach(e => { if (isSt(e)) return; const f = fm[e.firm] = fm[e.firm] || { i: 0, o: 0, n: 0 }; if (isIn(e)) f.i += e.amt; else f.o += e.amt; });
    Object.keys(fm).forEach(f => { fm[f].live = accs.filter(a => a.firm === f && a.st !== 'blown').length; });
    const L = Object.entries(fm).sort((a, b) => (b[1].i - b[1].o) - (a[1].i - a[1].o));
    if (S.feIn) return firmEd(); /* J 11:22pm ET 16 Dec: Edit firms opens the firm list right in the By firm box, not the New account panel */
    if (!L.length) return `<div class="jr-card pt-byf"><h3>By firm${bfBar(BFv)}<button type="button" class="jr-x" data-fe>Edit firms</button></h3><p class="note">Nothing in this period yet.</p></div>`;
    return `<div class="jr-card pt-byf${S.fpop && fm[S.fpop] ? ' pt-fopen' : ''}"><h3>By firm${bfBar(BFv)}<button type="button" class="jr-x" data-fe>Edit firms</button></h3><div class="pt-firms">${L.map(([n, f]) => { const net = f.i - f.o, sh = f.i + f.o ? f.i / (f.i + f.o) * 100 : 0, mxN = Math.max(1, ...L.map(([, g]) => Math.abs(g.i - g.o))), bp = 50 + (net ? Math.sign(net) * Math.min(46, Math.max(8, Math.sqrt(Math.abs(net) / mxN) * 46)) : 0), bc = net >= 0 ? '#39ff14' : '#ff4d5e';
      return `<div class="pt-firm${S.fpop === n ? ' on' : ''}" data-fpk="${esc(n)}" title="${esc(n)}: in ${money(f.o)} · out ${money(f.i)}. Tap to see and fix every entry" style="--fc:${fcol(n)}"><div class="pt-fh"><i class="pt-mono">${esc(mono(n))}</i><b>${esc(n)}</b><small title="open accounts">${f.live} open</small></div><div class="pt-fn ${net >= 0 ? 'pos' : 'neg'}">${money(net, true)}</div>
        <div class="pt-be" title="In ${money(f.o)} · Out ${money(f.i)}"><i class="ln"></i><i class="fill" style="left:${Math.min(50, bp)}%;width:${Math.abs(bp - 50)}%;--c:${bc}"></i><i class="mid"></i><i class="dot" style="left:${bp}%;--c:${bc}"></i><span class="l">Loss</span><span class="m">Breakeven</span><span class="r">Profit</span></div>
        <small class="note">${f.i ? (f.o ? 'Paid back ' + (f.i / f.o).toFixed(1) + 'x' : 'All profit') : 'Still chasing the first payout'}</small></div>`; }).join('')}</div>${S.fpop && fm[S.fpop] ? fpop(S.fpop) : ''}</div>`;
  }
  // FIRM EDITOR: add, rename, recolour, reorder, remove. Renaming also renames that firm on your past entries.
  function firmEd() {
    const L = myFirms(), used = new Set(S.entries.filter(e => !e.sample).map(e => e.firm));
    return `<div class="jr-card pt-fe"><h3>Your firms <button type="button" class="jr-x" data-fe-close>Done</button></h3><p class="note">Rename, pick a colour, change the order or remove a firm. Renaming a firm also renames it on your past entries. Removing it only takes it off the list.</p>
      ${L.map((x, i) => `<div class="pt-fer" data-i="${i}"><i class="pt-mono" style="--fc:${fcol(x.n)}">${esc(mono(x.n))}</i><input data-fn value="${esc(x.n)}" maxlength="40" aria-label="Firm name"><input type="color" data-fc value="${fcol(x.n)}" aria-label="Colour"><button type="button" data-fm="-1" title="Up">↑</button><button type="button" data-fm="1" title="Down">↓</button><button type="button" data-fx title="Remove">✕</button>${used.has(x.n) ? '<small>in use</small>' : ''}</div>`).join('')}
      <div class="pt-fer add"><input data-fnew maxlength="40" placeholder="Add a firm, e.g. Elite Trader Funding"><input type="color" data-fcnew value="#93a093" aria-label="Colour"><button type="button" class="btn sm" data-fadd>Add</button></div>
      <div class="jr-btns"><button type="button" class="jr-x" data-freset>Back to the standard list</button></div><p class="jr-err" hidden></p></div>`;
  }
  function wireFe() {
    root.querySelectorAll('[data-fe]').forEach(b => b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); if (!b.closest('.pt-ndd')) { const c = b.closest('.jr-card'); S.feIn = true; S.fpop = null; if (c) { c.outerHTML = firmEd(); wireFe(); } else draw(); return; } S.fe = true; setPanel(true); });
    const box = root.querySelector('.pt-fe'); if (!box) return;
    const L = myFirms(), save = () => { LS('oneind_prop_firms', JSON.stringify(L)); draw(); }, er = box.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
    box.querySelector('[data-fe-close]').onclick = ev => { ev.stopPropagation(); if (S.feIn && !box.closest('.pt-ndd')) { S.feIn = false; draw(); return; } S.fe = false; setPanel(true); };
    box.querySelector('[data-freset]').onclick = () => { LS('oneind_prop_firms', null); draw(); };
    box.querySelectorAll('.pt-fer[data-i]').forEach(r => { const i = +r.dataset.i;
      r.querySelector('[data-fc]').onchange = e => { L[i].c = e.target.value; save(); };
      r.querySelector('[data-fx]').onclick = () => { L.splice(i, 1); save(); };
      r.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { const j = i + +b.dataset.fm; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(); });
      const nm = r.querySelector('[data-fn]'); nm.onchange = async () => { const old = L[i].n, nu = nm.value.trim().slice(0, 40);
        if (!nu || nu === old) { nm.value = old; return; } if (L.some((x, k) => k !== i && x.n.toLowerCase() === nu.toLowerCase())) { nm.value = old; return say('You already have a firm called ' + nu + '.'); }
        if (S.entries.some(e => !e.sample && e.firm === old)) { nm.disabled = true; const res = await post({ action: 'renamefirm', from: old, to: nu }); if (!res || !res.ok) { nm.disabled = false; nm.value = old; return say('That didn\'t save. Try again.'); }
          S.entries.forEach(e => { if (e.firm === old) e.firm = nu; }); }
        L[i].n = nu; if (LS('oneind_prop_firm') === old) LS('oneind_prop_firm', nu); save(); }; });
    box.querySelector('[data-fadd]').onclick = () => { const n = box.querySelector('[data-fnew]').value.trim().slice(0, 40); if (!n) return; if (L.some(x => x.n.toLowerCase() === n.toLowerCase())) return say('That firm is already on your list.');
      const c = box.querySelector('[data-fcnew]').value; L.push({ n, c: c === '#93a093' ? '' : c }); save(); };
    box.querySelector('[data-fnew]').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('[data-fadd]').click(); } };
  }
  // YOUR ACCOUNTS (J 9:57pm ET 14 Dec): Eval → Funded (→ Live). Each card's bar fills from the journal trades tagged with that
  // account. Eval hits its profit target → the Funded button glows; funding asks for a payout target; reaching it unlocks Payout.
  // Straight-to-funded accounts start at the payout step. Every move is saved as entries, so the timeline and taxes follow.
  const STG = [['eval', 'Eval', '#eef2ee'], ['funded', 'Funded', '#ffc21a'], ['live', 'Live', '#39ff14']];
  const DDT = { static: 'Static', eod: 'EOD trailing', intraday: 'Intraday trailing' };
  const kfmt = v => v >= 1000 ? (v / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'K' : String(v);
  // J 10:23pm ET 14 Dec: edit on the card itself. Each card has an Edit menu; tick cards (or Select all) to do the same thing to many.
  const ACTS = { set: '⚙ Account settings', fund: '✅ Mark funded', pay: '💰 Log a payout', adj: '± Adjust profit', reset: '↺ Reset', live: '🚀 Went live', blown: '💥 Blown', del: '🗑 Delete account' };
  const actsFor = a => a.stage === 'blown' ? ['set', 'del'] : a.stage === 'eval' ? ['set', 'adj', 'fund', 'reset', 'blown', 'del'] : ['set', 'adj', 'pay', a.stage === 'funded' ? 'live' : null, 'reset', 'blown', 'del'].filter(Boolean);
  const emenu = a => `<details class="pt-emenu"><summary>Edit ▾</summary><div>${a.ents.length ? '<button type="button" data-ehist>✎ Fix an entry</button>' : ''}${actsFor(a).map(w => `<button type="button" data-act="${w}">${ACTS[w]}</button>`).join('')}</div></details>`;
  const inp = (n, l, v, ph) => `<label>${l}<span class="pt-amt2 sm"><span>$</span><input name="${n}" type="number" step="0.01" min="0" inputmode="decimal" value="${v || ''}" placeholder="${ph || ''}"></span></label>`;
  function panel(w, A, p) {
    const one = A.length === 1 ? A[0] : null, each = one ? '' : ' each', today = ymdL(Date.now()), dt = `<label>Date<input name="at" type="date" value="${today}"></label>`;
    const btn = (l, cls = 'btn sm', save = '') => `<button type="button" class="${cls}" data-save="${save || w}">${l}</button>`, cancel = '<button type="button" class="jr-x" data-cancel>Cancel</button>';
    const who = one ? '' : `<small class="note">${A.length} accounts: ${esc(A.slice(0, 4).map(a => a.name).join(', '))}${A.length > 4 ? '…' : ''}</small>`;
    const ddsel = v => `<label>Drawdown type<select name="ddt"><option value="">${one ? '' : 'keep as is'}</option>${Object.entries(DDT).map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const body = {
      set: `<b>Account settings</b>${who}${one ? `<label>Name<input name="name" maxlength="40" value="${esc(one.name)}"></label>` : '<small class="note">Leave a box empty to keep what each account has.</small>'}
        <div class="jr-r2">${inp('target', 'Profit target', one ? one.target : '', one ? '' : 'keep')}${inp('ptgt', 'Payout target', one ? one.ptgt : '', one ? '' : 'keep')}</div>
        <div class="jr-r2">${inp('dd', 'Drawdown', one ? one.dd : '', one ? '' : 'keep')}${ddsel(one ? one.ddt : '')}</div>
        <div class="jr-r2">${inp('dll', 'Daily loss limit (DLL)', one ? one.dll || '' : '', one ? 'none' : 'keep')}</div>`,
      fund: `<b>Mark funded</b>${who}${inp('ptgt', 'Payout target', one ? one.ptgt || cfgFor(one).ptgt || '' : '', 'e.g. 2000')}${inp('fee', 'Activation fee' + each, lastAmt(A[0].firm, 'activation') || '', '0 if none')}${dt}`,
      pay: `<b>Log a payout</b>${who}${inp('amt', 'Payout amount' + each, one && p && p.pnl > 0 ? Math.round(p.pnl) : '', '')}${inp('ptgt', 'Next payout target', one ? one.ptgt : '', one ? '' : 'keep')}${dt}`,
      adj: `<b>Adjust profit</b>${who}${one && p ? `<small class="note">The bar shows <b class="${p.pnl < 0 ? 'neg' : 'pos'}">${money(Math.round(p.pnl * 100) / 100, true)}</b> from your journal trades.</small>` : ''}<label>Profit should be${each}<span class="pt-amt2 sm"><span>$</span><input name="pl" type="number" step="0.01" inputmode="decimal" value="${one && p ? Math.round(p.pnl * 100) / 100 : ''}" placeholder="what the firm shows"></span></label><label>Note<input name="note" maxlength="300" placeholder="optional · e.g. commissions"></label><small class="note">Type what the firm's dashboard shows. Use a minus for a loss. No money is added to your spending or payouts.</small>`,
      reset: `<b>Reset</b>${who}${inp('amt', 'Reset cost' + each, lastAmt(A[0].firm, 'reset') || '', '')}<small class="note">Progress starts again from that day.</small>${dt}`,
      live: `<b>Went live?</b>${who}${dt}`,
      blown: `<b>Blown. Did you reset ${one ? 'it' : 'them'}?</b>${who}${inp('amt', 'Reset cost' + each, lastAmt(A[0].firm, 'reset') || '', '')}<small class="note">Reset: progress starts again from that day. Not reset: it's hidden under Hide blown.</small>${dt}`,
      del: `<b>Delete ${one ? 'this account' : A.length + ' accounts'}?</b>${who}<small class="note">Accounts with a receipt stay on your records and are skipped. Deleted ones go to Recently deleted.</small>`,
    }[w];
    const btns = w === 'blown' ? btn('↺ Yes, I reset', 'btn sm', 'reset') + btn('No, it\'s done', 'btn ghost sm pt-nores', 'blown') : btn({ set: 'Save', adj: 'Save profit', fund: 'Mark funded', pay: 'Save payout', reset: 'Save reset', live: 'Went live', del: 'Delete' }[w], w === 'del' ? 'btn ghost sm pt-nores' : 'btn sm');
    return `${body}<div class="jr-btns">${btns}${cancel}</div>`;
  }
  // one history line, changed in place
  const hrow = (x, cs = 3) => `<tr class="pt-her"><td colspan="${cs}"><div class="pt-herw" data-hid="${x.id}">${x.kind === 'adj' ? `<span class="pt-amt2 sm"><span>±$</span><input name="pl" type="number" step="0.01" value="${x.pl}"></span>` : KIND[x.kind][1] === 'st' ? '' : `<span class="pt-amt2 sm"><span>$</span><input name="amt" type="number" step="0.01" min="0" value="${x.amt}"></span>`}<input name="at" type="date" value="${ymdL(x.at)}"><input name="note" maxlength="300" placeholder="note" value="${esc(x.note || '')}">
    <div class="jr-btns"><button type="button" class="btn sm" data-hsave>Save</button><button type="button" class="jr-x" data-hcancel>Cancel</button>${x.rcpt ? '<small class="pt-keep2">🧾 kept: has a receipt</small>' : '<button type="button" class="jr-x pt-nores" data-hdel>Delete</button>'}</div></div></td></tr>`;
  async function runAct(w, A, v) { // v(name) reads the panel
    const at = new Date((v('at') || ymdL(Date.now())) + 'T12:00').getTime(), E = [], U = [], D = [], num = n => +v(n) || 0;
    for (const a of A) { const base = { firm: a.firm, acct: a.name, at, note: '' };
      if (w === 'fund') { E.push({ ...base, kind: 'pass', amt: 0, ptgt: num('ptgt') }); if (num('fee') > 0) E.push({ ...base, kind: 'activation', amt: num('fee') }); }
      else if (w === 'pay') { if (!(num('amt') > 0)) return 'Add the payout amount.'; E.push({ ...base, kind: 'payout', amt: num('amt') }); if (num('ptgt') && num('ptgt') !== a.ptgt) E.push({ ...base, kind: 'pass', amt: 0, ptgt: num('ptgt'), note: 'new payout target' }); }
      else if (w === 'reset') { if (!(num('amt') > 0)) return 'Add what the reset cost.'; E.push({ ...base, kind: 'reset', amt: num('amt') }); }
      else if (w === 'adj') { if (v('pl') === '' || !Number.isFinite(+v('pl'))) return 'Type what the profit should be.'; const pl = Math.round((+v('pl') - progress(a, S.trades, pnl).pnl) * 100) / 100; if (pl) E.push({ ...base, kind: 'adj', amt: 0, pl, at: Date.now(), note: (v('note') || '').trim() }); }
      else if (w === 'live' || w === 'blown') E.push({ ...base, kind: w === 'live' ? 'golive' : 'blown', amt: 0 });
      else if (w === 'set') { const b = a.buy; if (!b) continue; const e = { kind: 'buy', firm: b.firm, amt: b.amt, at: b.at, acct: A.length === 1 && v('name').trim() ? v('name').trim() : b.acct, note: b.note || '', size: b.size, start: b.start, target: b.target, dd: b.dd, ddt: b.ddt, ptgt: b.ptgt, dll: b.dll };
        ['target', 'dd', 'ptgt', 'dll'].forEach(n => { if (v(n) !== '') e[n] = num(n); }); if (v('ddt')) e.ddt = v('ddt'); U.push({ id: b.id, entry: e });
        // renaming: carry the new name onto the account's other entries (Funded, payouts, resets...) or they split off into a ghost account
        if (e.acct !== b.acct) a.ents.forEach(x => { if (x === b || x.kind === 'buy' || x.id == null) return; const y = { kind: x.kind, firm: x.firm, amt: x.amt, at: x.at, acct: e.acct, note: x.note || '' }; if (x.ptgt) y.ptgt = x.ptgt; if (x.pl) y.pl = x.pl; U.push({ id: x.id, entry: y }); });
        // a funded account's payout target lives on its last Funded entry
        if (v('ptgt') !== '' && num('ptgt') !== a.ptgt && a.stage !== 'eval' && !a.direct) E.push({ ...base, acct: e.acct, kind: 'pass', amt: 0, ptgt: num('ptgt'), note: 'new payout target', at: Date.now() }); } /* only when the target really changed, under the (new) name */
      else if (w === 'del') { if (a.ents.some(x => x.rcpt)) continue; a.ents.forEach(x => D.push(x.id)); } }
    for (let i = 0; i < E.length; i += 120) { const r = await post({ action: 'addmany', entries: E.slice(i, i + 120) }); if (!r || !r.ok) return 'That didn\'t save. Try again.'; }
    for (const u of U) { const r = await post({ action: 'update', id: u.id, entry: u.entry }); if (!r || !r.ok) return 'That didn\'t save. Try again.'; }
    for (const id of D) await post({ action: 'delete', id });
    return '';
  }
  /* the Trading Plan each account is on (Save plan on the Trading Plan page, J 6:18pm ET 16 Dec) */
  const planOf = a => { try { const m = JSON.parse(LS('oneind_jr_tools') || '{}').plby || {}; return a.id != null ? m[String(a.id)] || '' : ''; } catch { return ''; } };
  function acard(a) {
    const p = progress(a, S.trades, pnl), ev = a.stage === 'eval', act = S.act && S.act.k === a.key ? S.act.w : '', lk = !S.sample || S.sample === 'demo';
    const bar = (l, v, g, cl) => `<div class="pt-pg ${cl}"><div class="pt-pgl"><span>${l}</span><b>${money(Math.round(v), true)}${g ? ` <small>/ ${money(g)}</small>` : ''}</b></div><div class="pt-pgb"><i style="width:${(g ? Math.max(0, Math.min(1, v / g)) * 100 : 0).toFixed(1)}%"></i></div></div>`;
    const dd = a.dd ? `<div class="pt-dd${p.ddHit ? ' hit' : p.ddLeft != null && p.ddLeft < a.dd * .3 ? ' low' : ''}" title="${a.size ? `Limit ${money(Math.round(p.lim))} · ` : ''}${money(a.dd)} ${DDT[a.ddt] || ''}"><span>${p.ddHit ? '⚠ Drawdown hit' : 'Room before the limit'}</span><b>${money(Math.max(0, Math.round(p.ddLeft)))}</b><small class="pt-ddn">${a.size ? `Limit ${money(Math.round(p.lim))} · ` : ''}${money(a.dd)} ${DDT[a.ddt] || ''}${a.dll ? ` · DLL ${money(a.dll)}` : ''}</small><div class="pt-pgb"><i style="width:${(Math.max(0, Math.min(1, p.ddLeft / a.dd)) * 100).toFixed(1)}%"></i></div></div>` : '';
    const goal = ev ? (a.target ? bar('Profit target', p.pnl, a.target, p.ready ? 'done' : '') : `<p class="note pt-ng">No profit target set. <button type="button" class="jr-x" data-act="set">Set it</button></p>`)
      : (a.ptgt ? bar(a.pays.length ? 'Next payout' : 'Payout target', p.pnl, a.ptgt, p.ready ? 'done' : '') : `<p class="note pt-ng">No payout target yet. <button type="button" class="jr-x" data-act="set">Set it</button></p>`);
    const btns = a.stage === 'blown' ? `<span class="pt-blt">💥 Blown ${fd(a.end)}</span>` : ev ? `<button type="button" class="btn sm pt-gofund${p.ready ? ' glow' : ''}" data-act="fund"${!p.ready && a.target && lk ? ' disabled title="Reach the profit target first"' : ''}>${p.ready ? '✓ ' : ''}Funded</button>`
      : `<button type="button" class="btn sm pt-gopay${p.ready ? ' glow' : ''}" data-act="pay"${!p.ready && a.ptgt && lk ? ' disabled title="Reach the payout target first"' : ''}>${!p.ready && a.ptgt ? '🔒 ' : '💰 '}Payout</button>`;
    const gt = ev ? a.target : a.ptgt, gpc = gt ? Math.max(0, Math.min(100, Math.round(p.pnl / gt * 100))) : 0; /* J 11:16pm ET 16 Dec card design B+C+D: progress ring */
    const ring = gt && a.stage !== 'blown' ? `<div class="pt-ring" style="--p:${gpc}"><b>${gpc}%<small>${ev ? 'to pass' : 'to payout'}</small></b></div>` : '';
    const pan = act ? `<div class="pt-apan" data-w="${act}">${panel(act, [a], p)}</div>` : '';
    return `<div class="pt-ac2 st-${esc(a.stage)}${a.stage === 'blown' ? ' dead' : ''}${p.ready && a.stage !== 'blown' ? ' ready' : ''}${p.ddHit ? ' hit' : ''}${act ? ' open' : ''}" data-ak="${esc(a.key)}" style="--fc:${a.stage === 'blown' ? '#ff4d5e' : (STG.find(g => g[0] === a.stage) || [])[2] || fcol(a.firm)}">
      <div class="pt-ah">${lk ? `<input type="checkbox" class="pt-selc" data-sel="${esc(a.key)}"${S.sel && S.sel.has(a.key) ? ' checked' : ''} aria-label="Select ${esc(a.name)}">` : ''}<i class="pt-mono" style="--fc:${fcol(a.firm)}">${esc(mono(a.firm))}</i><span><b>${esc(a.name)}</b><small>${esc(a.firm)}${a.size ? ' · ' + kfmt(a.size) : ''}${a.direct ? ' · straight to funded' : ''} · ${p.n} trade${p.n === 1 ? '' : 's'}</small></span>
      ${lk ? emenu(a) : ''}</div>
      ${planOf(a) ? `<a class="pt-plan" href="/members/tools/" title="Open the Trading Plan">📋 Plan: <b>${esc(planOf(a))}</b></a>` : ''}<div class="pt-cb">${ring}${goal}${dd}${a.paid ? `<p class="pt-paid">Paid out <b class="pos">${money(a.paid)}</b> · ${a.pays.length} payout${a.pays.length === 1 ? '' : 's'}</p>` : ''}</div>
      ${a.ents.length ? `<details class="pt-hist" data-hk="${esc(a.key)}"${S.hopen && S.hopen.has(a.key) ? ' open' : ''}><summary>✎ Entries · ${a.ents.length}${a.ents.some(x => x.rcpt) ? ' · 🧾' : ''}</summary><table>${a.ents.slice().sort((x, y) => y.at - x.at).map(x => `<tr data-id="${x.id}"${S.hedit === x.id ? ' class="on"' : ''}><td>${fd(x.at)}</td><td>${esc(KSHORT[x.kind] === 'Buy account' ? 'Bought' : KSHORT[x.kind])}${x.rcpt ? ` <button type="button" class="pt-ri" data-rc="${x.id}" title="Open receipt">🧾</button>` : ''}</td><td class="r ${x.kind === 'adj' ? (x.pl < 0 ? 'neg' : 'pos') : isIn(x) ? 'pos' : isSt(x) ? 'note' : 'neg'}">${x.kind === 'adj' ? money(x.pl, true) : isSt(x) ? '–' : (isIn(x) ? '+' : '−') + money(x.amt)}</td></tr>${S.hedit === x.id ? hrow(x) : ''}`).join('')}</table>${S.sample && S.sample !== 'demo' ? '' : '<small class="note">Tap a line to fix the amount, date or note, or delete it.</small>'}</details>` : ''}
      <div class="pt-abtn">${btns}${a.stage === 'blown' ? '' : `<button type="button" class="jr-x pt-bl${p.ddHit ? ' glow' : ''}" data-act="blown">💥 Blown</button>`}</div>${pan}<button type="button" class="brief" aria-label="Expand ${esc(a.firm)} ${esc(a.name)}"><span>${ev?'Profit':'Payout'} target<strong>${money(p.pnl,true)} / ${gt?money(gt):'—'}</strong></span><i style="--pct:${gpc}%"></i><span class="${p.ddHit?'hit':a.dd&&p.ddLeft<a.dd*.3?'warn':''}">${p.ddHit?'Drawdown hit':'Drawdown left'}<strong>${a.dd?money(Math.max(0,p.ddLeft)):'Not set'}</strong></span></button><button class="foldOne" aria-expanded="true" type="button">Collapse ↑</button></div>`;
  }
  // J 10:09pm ET 14 Dec: no separate accounts box; the account cards sit in the entries box, blown ones hidden unless you untick "Hide blown"
  // stage groups fold open/shut (J 11:18pm ET 14 Dec); folded stages saved on the account
  const folded = () => { try { return JSON.parse(LS('oneind_prop_fold') || '[]'); } catch { return []; } };
  const hideBlown = () => LS('oneind_prop_hideblown') !== '0';
  // PROP TEMPLATES (J 2:07pm ET 16 Dec): named groups of accounts, used when logging a trade and in the journal filters. Saved as oneind_jr_groups (the journal reads the same list).
  // Pick = chosen accounts (a blown one is skipped when logging, its old trades still count). Auto = every live account at a firm / size / stage.
  const TPL = () => { try { const g = JSON.parse(LS('oneind_jr_groups') || '[]'); return Array.isArray(g) ? g : []; } catch { return []; } };
  const tplSet = g => LS('oneind_jr_groups', JSON.stringify(g.slice(0, 30)));
  const tplAccs = (g, accs) => g.rule ? accs.filter(a => a.stage !== 'blown' && a.id != null && (!g.rule.firm || a.firm === g.rule.firm) && (!+g.rule.size || +a.size === +g.rule.size) && (!g.rule.stage || a.stage === g.rule.stage)) : accs.filter(a => a.id != null && (g.a || {})[String(a.id)] != null);
  const ksz = v => (+v >= 1000 ? Math.round(+v / 1000) + 'K' : String(v));
  function tplBox(accs) {
    const G = TPL(), E = S.tpe, live = accs.filter(a => a.stage !== 'blown' && a.id != null);
    const row = (g, i) => { const A = tplAccs(g, accs), on = A.filter(a => a.stage !== 'blown').length, gone = A.length - on;
      return `<div class="pt-tr"><b>👥 ${esc(g.n)}</b><span class="note">${g.rule ? `Auto · every live ${esc([g.rule.firm || 'any firm', +g.rule.size ? ksz(g.rule.size) : '', g.rule.stage || ''].filter(Boolean).join(' '))} account` : `${on} live account${on === 1 ? '' : 's'}`}${gone ? ` · ${gone} blown (skipped when logging)` : ''}</span><span class="pt-trb"><button type="button" class="jr-x" data-tpe="${i}">Edit</button><button type="button" class="jr-x" data-tpx="${i}">Delete</button></span></div>`; };
    const ed = E ? (() => { const firms = [...new Set(live.map(a => a.firm))].sort(), sizes = [...new Set(live.filter(a => !E.firm || a.firm === E.firm).map(a => +a.size).filter(Boolean))].sort((a, b) => a - b);
      return `<div class="pt-te"><label>Name<input data-tn maxlength="40" value="${esc(E.n)}" placeholder="e.g. Apex evals"></label>
        <div class="rp-ch pt-tm"><button type="button" data-tmode="pick" class="${E.mode === 'pick' ? 'on' : ''}">Pick accounts</button><button type="button" data-tmode="auto" class="${E.mode === 'auto' ? 'on' : ''}">Auto (always up to date)</button></div>
        ${E.mode === 'pick' ? `<div class="pt-tp">${live.length ? live.map(a => `<label><input type="checkbox" data-tpa="${a.id}"${E.ids.includes(String(a.id)) ? ' checked' : ''}> ${esc(a.firm)} · ${esc(a.name)} <small>${a.stage}</small></label>`).join('') : '<p class="note">Add an account first.</p>'}</div>`
          : `<div class="pt-ta"><label>Firm<select data-tf><option value="">Any firm</option>${firms.map(f => `<option${f === E.firm ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></label><label>Size<select data-tz><option value="">Any size</option>${sizes.map(z => `<option value="${z}"${+E.size === z ? ' selected' : ''}>${ksz(z)}</option>`).join('')}</select></label><label>Stage<select data-ts>${[['', 'Any'], ['eval', 'Eval'], ['funded', 'Funded'], ['live', 'Live']].map(([v, l]) => `<option value="${v}"${E.stage === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
            <p class="note">Holds ${tplAccs({ rule: { firm: E.firm, size: E.size, stage: E.stage } }, accs).length} live account(s) right now. New accounts join on their own, blown ones drop out.</p></div>`}
        <p class="jr-err" hidden></p><div class="jr-btns"><button type="button" class="btn sm" data-tsave>Save template</button><button type="button" class="btn ghost sm" data-tcancel>Cancel</button></div></div>`; })() : '';
    return `<details class="pt-tpl"${S.tplOpen || E ? ' open' : ''}><summary>👥 Prop templates <span>${G.length}</span><i class="pt-car">▾</i></summary><p class="note">Pick a template when you log a trade in the Journal and it tags those accounts. Use them in the journal filters too.</p>
      ${G.map(row).join('')}${E ? ed : '<button type="button" class="btn ghost sm" data-tnew>+ New template</button>'}</details>`;
  }
  function wireTpl(accs) {
    const bx = root.querySelector('.pt-tpl'); if (!bx) return; bx.ontoggle = () => { S.tplOpen = bx.open; };
    const E = S.tpe, G = TPL();
    bx.querySelector('[data-tnew]')?.addEventListener('click', () => { S.tpe = { i: -1, n: '', mode: 'pick', ids: [], firm: '', size: '', stage: '' }; draw(); });
    bx.querySelectorAll('[data-tpe]').forEach(b => b.onclick = () => { const g = G[+b.dataset.tpe]; S.tpe = { i: +b.dataset.tpe, n: g.n, mode: g.rule ? 'auto' : 'pick', ids: Object.keys(g.a || {}), firm: (g.rule || {}).firm || '', size: (g.rule || {}).size || '', stage: (g.rule || {}).stage || '' }; draw(); });
    bx.querySelectorAll('[data-tpx]').forEach(b => b.onclick = () => { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Tap again'; return; } G.splice(+b.dataset.tpx, 1); tplSet(G); draw(); });
    if (!E) return; const nm = bx.querySelector('[data-tn]'); nm.oninput = () => { E.n = nm.value; };
    bx.querySelectorAll('[data-tmode]').forEach(b => b.onclick = () => { E.mode = b.dataset.tmode; draw(); });
    bx.querySelectorAll('[data-tpa]').forEach(c => c.onchange = () => { const id = c.dataset.tpa; E.ids = c.checked ? [...new Set([...E.ids, id])] : E.ids.filter(x => x !== id); });
    [['tf', 'firm'], ['tz', 'size'], ['ts', 'stage']].forEach(([a, k]) => { const el = bx.querySelector(`[data-${a}]`); if (el) el.onchange = () => { E[k] = el.value; if (k === 'firm') E.size = ''; draw(); }; });
    bx.querySelector('[data-tcancel]').onclick = () => { S.tpe = null; draw(); };
    bx.querySelector('[data-tsave]').onclick = () => { const er = bx.querySelector('.jr-err'), n = E.n.trim(); if (!n) { er.textContent = 'Give it a name.'; er.hidden = false; return; }
      const keep = E.i >= 0 ? Object.fromEntries(Object.entries(G[E.i].a || {}).filter(([id]) => E.ids.includes(id))) : {};
      const g = E.mode === 'auto' ? { n, rule: { firm: E.firm, size: +E.size || 0, stage: E.stage } } : { n, a: Object.fromEntries(E.ids.map(id => [id, keep[id] || 1])) };
      if (E.mode === 'pick' && !E.ids.length) { er.textContent = 'Tick at least one account.'; er.hidden = false; return; }
      const G2 = G.filter((x, i) => i !== E.i && x.n !== n); G2.splice(E.i >= 0 ? Math.min(E.i, G2.length) : G2.length, 0, g); tplSet(G2); S.tpe = null; S.tplOpen = true; draw(); };
  }
  function board(accs) {
    const hb = hideBlown(), open = accs.filter(a => a.stage !== 'blown'), nb = accs.length - open.length;
    const G = STG.concat([['blown', 'Blown', '#ff4d5e']]).filter(([k]) => k !== 'blown' || !hb);
    /* J 11:21pm ET 16 Dec: ready to pass / ready for payout first (left), then highest P&L, then firm + name */
    const ord = A => { const P = new Map(A.map(a => [a, progress(a, S.trades, pnl)])); return A.sort((x, y) => (P.get(y).ready ? 1 : 0) - (P.get(x).ready ? 1 : 0) || (+P.get(y).pnl || 0) - (+P.get(x).pnl || 0) || x.firm.localeCompare(y.firm) || x.name.localeCompare(y.name, undefined, { numeric: true })); };
    return `<div class="pt-board"><div class="pt-bh"><h3 title="Bars fill from the trades you tag with an account in the Journal. Hit the target and the button lights up.">Your accounts <em class="pt-opn">${open.length} open</em></h3><label class="pt-hb"><input type="checkbox" data-hideblown${hb ? ' checked' : ''}> Hide blown${nb ? ` (${nb})` : ''}</label>${(() => { const ks = G.map(g => g[0]).filter(k => accs.some(a => a.stage === k)), f = folded(), allF = ks.length && ks.every(k => f.includes(k)); return ks.length ? `<button type="button" class="jr-x pt-fall" data-foldall="${allF ? 0 : 1}">${allF ? '▸ Open all' : '▾ Fold all'}</button>` : ''; })()}<button type="button" class="jr-x tr-btn" data-trash>Recently deleted</button></div><div class="tr-box" hidden></div>
      ${S.sample && S.sample !== 'demo' ? '' : (() => { const vis = accs.filter(a => !hb || a.stage !== 'blown'), sel = vis.filter(a => S.sel && S.sel.has(a.key)), all = vis.length && sel.length === vis.length;
        const common = sel.length ? Object.keys(ACTS).filter(w => sel.every(a => actsFor(a).includes(w))) : [];
        return `<div class="pt-bulk2"><label class="pt-hb"><input type="checkbox" data-selall${all ? ' checked' : ''}> Select all</label>${sel.length ? `<b>${sel.length} selected</b><details class="pt-emenu"${S.bulk ? '' : ''}><summary>Edit selected ▾</summary><div>${common.map(w => `<button type="button" data-bulk="${w}">${ACTS[w]}</button>`).join('') || '<small class="note">No action fits all of them.</small>'}</div></details><button type="button" class="jr-x" data-selnone>Clear</button>` : '<small class="note">or tick accounts to edit several at once</small>'}
        ${S.bulk && sel.length ? `<div class="pt-apan pt-bpan" data-w="${S.bulk}">${panel(S.bulk, sel)}</div>` : ''}</div>`; })()}
      
      ${G.map(([k, l, c]) => { const A = ord(accs.filter(a => a.stage === k)); const rd = A.filter(a => progress(a, S.trades, pnl).ready).length; return A.length ? `<details class="pt-sg" data-sg="${k}" style="--sc:${c}"${folded().includes(k) ? '' : ' open'}><summary class="pt-chd"><b>${l}</b><span>${A.length}</span>${rd && k !== 'blown' ? `<em class="pt-rdy">${rd} ready</em>` : ''}<i class="pt-car">▾</i></summary><div class="pt-cl">${A.map(acard).join('')}</div></details>` : ''; }).join('') || '<p class="note">No accounts yet. Add one on the left.</p>'}<p class="jr-err" hidden></p></div>`;
  }
  const cfgAll = () => { try { return JSON.parse(LS('oneind_prop_cfg') || '{}') || {}; } catch { return {}; } };
  const cfgFor = a => cfgAll()[a.firm + '|' + a.size] || {};
  // UI-only changes in Your accounts (panels, ticks, hide blown, cancel) re-render just the board, not the page (J 11:50pm ET 16 Dec "clicking stuff in your accounts ... flickering")
  function drawBoard() { const bx = root.querySelector('.pt-board'); if (!bx) return draw(); const sy = window.scrollY, t = document.createElement('div'); t.innerHTML = board(accounts(S.entries)); const nb = t.firstElementChild; if (!nb || t.children.length !== 1) return draw(); nb.classList.add('nopop'); bx.replaceWith(nb); wireBoard(); MF.apply(root, [['pt-accts', '.pt-board', false, ':scope > .pt-bh']]); if (Math.abs(window.scrollY - sy) > 2) window.scrollTo(0, sy); }
  // Per-device display preference. Expanding one account never changes other accounts.
  const densityKey = 'oneind_prop_mobile_density';
  const expandedCards = new Set();
  let view, openFirm;
  try { view = localStorage.getItem(densityKey); } catch {}
  const views = ['groups','compact','expanded'];
  function wireDensity(board, accs) {
    const modes = document.createElement('div');
    modes.className = 'density';
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Account card view');
    modes.innerHTML = '<button type="button">Groups</button><button type="button">Compact</button><button type="button">Expanded</button>';
    board.querySelector('.pt-bh').after(modes);
    const cards = board.querySelectorAll('.pt-ac2');
    if (!views.includes(view)) view = cards.length >= 8 ? 'groups' : 'compact';
    const byKey = new Map(accs.map(a => [a.key, a]));
    const groups = new Map();
    cards.forEach(c => {
      const a = byKey.get(c.dataset.ak);
      if (!a) return;
      const id = JSON.stringify([a.stage,a.firm]);
      if (!groups.has(id)) groups.set(id, {id,firm:a.firm,items:[]});
      groups.get(id).items.push(c);
      if(c.classList.contains('open')) openFirm = id;
    });
    groups.forEach(({id,firm,items}, key) => {
      const b = document.createElement('button');
      b.type='button'; b.className='firmFold';
      const ready=items.filter(c=>c.classList.contains('ready')).length;
      const selected=items.filter(c=>c.querySelector('[data-sel]:checked')).length;
      const label=document.createElement('strong'); label.textContent=firm;
      const info=document.createElement('span');
      info.textContent=items.length+' account'+(items.length===1?'':'s')+' · '+ready+' at target'+(selected?' · '+selected+' selected':'');
      b.append(label,info);groups.get(key).button=b;
      const order=2*Array.from(groups.keys()).indexOf(id);
      b.style.order=order; items.forEach(c=>c.style.setProperty('--firm-order',order+1));
      items[0].before(b);
      b.onclick=()=>{
        openFirm=openFirm===id?null:id;
        paint();
        if(b.getBoundingClientRect().top<60)b.scrollIntoView({block:'start',behavior:'instant'});
      };
    });
    function paint() {
      const compact = view !== 'expanded';
      board.classList.toggle('grouped',view==='groups');
      groups.forEach(({id,items,button})=>{
        button.setAttribute('aria-expanded',String(openFirm===id));
        items.forEach(c=>c.classList.toggle('firmClosed',id!==openFirm));
      });
      board.classList.toggle('dense', compact);
      [...modes.children].forEach((b, i) => b.setAttribute('aria-pressed', String(view === views[i])));
      cards.forEach(c => {
        const folded = compact && !expandedCards.has(c.dataset.ak) && !c.classList.contains('open');
        c.classList.toggle('slim', folded);
        c.querySelector('.brief').setAttribute('aria-expanded', String(!folded));
      });
    }
    [...modes.children].forEach((b, i) => b.onclick = () => {
      view = views[i]; openFirm = null;
      expandedCards.clear();
      try { localStorage.setItem(densityKey, view); } catch {}
      paint();
    });
    cards.forEach(c => c.addEventListener('click', e => {
      if (!MF.phone() || view === 'expanded' || e.target.closest('input,label,summary,.pt-hist,.pt-emenu,a')) return;
      const opening = c.classList.contains('slim');
      if (!opening && !e.target.closest('.foldOne')) return;
      if (opening) expandedCards.add(c.dataset.ak);
      else expandedCards.delete(c.dataset.ak);
      paint();
      if (e.detail === 0) c.querySelector(opening ? '.foldOne' : '.brief').focus({preventScroll:true});
      if (!opening) c.scrollIntoView({block:'nearest',behavior:'instant'});
    }));
    paint();
  }
  function wireBoard() {
    const bx = root.querySelector('.pt-board'); if (!bx) return; const accs = accounts(S.entries), er = bx.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
    wireDensity(bx, accs);
    S.sel = S.sel || new Set();
    bx.querySelectorAll('details.pt-sg').forEach(d => d.ontoggle = () => { const f = new Set(folded()); d.open ? f.delete(d.dataset.sg) : f.add(d.dataset.sg); LS('oneind_prop_fold', f.size ? JSON.stringify([...f]) : null); const fa = bx.querySelector('[data-foldall]'); if (fa) { const ks = [...bx.querySelectorAll('details.pt-sg')].map(x => x.dataset.sg), all = ks.every(k => f.has(k)); fa.dataset.foldall = all ? 0 : 1; fa.textContent = all ? '▸ Open all' : '▾ Fold all'; } });
    bx.querySelector('[data-foldall]')?.addEventListener('click', e => { const fold = e.currentTarget.dataset.foldall === '1', ks = ['eval', 'funded', 'live', 'blown']; LS('oneind_prop_fold', fold ? JSON.stringify(ks) : null); bx.querySelectorAll('details.pt-sg').forEach(d => { d.ontoggle = null; d.open = !fold; }); const fa = e.currentTarget; fa.dataset.foldall = fold ? 0 : 1; fa.textContent = fold ? '▸ Open all' : '▾ Fold all'; setTimeout(() => bx.querySelectorAll('details.pt-sg').forEach(d => d.ontoggle = () => { const f = new Set(folded()); d.open ? f.delete(d.dataset.sg) : f.add(d.dataset.sg); LS('oneind_prop_fold', f.size ? JSON.stringify([...f]) : null); }), 0); }); /* J 11:22pm ET 16 Dec: Fold all in place, no redraw glitch */
    bx.querySelector('[data-hideblown]').onchange = e => { LS('oneind_prop_hideblown', e.target.checked ? null : '0'); drawBoard(); };
    const vis = () => accs.filter(a => !hideBlown() || a.stage !== 'blown');
    bx.querySelector('[data-selall]')?.addEventListener('change', e => { S.sel = new Set(e.target.checked ? vis().map(a => a.key) : []); S.bulk = null; drawBoard(); });
    bx.querySelector('[data-selnone]')?.addEventListener('click', () => { S.sel = new Set(); S.bulk = null; drawBoard(); });
    bx.querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? S.sel.add(c.dataset.sel) : S.sel.delete(c.dataset.sel); S.bulk = null; drawBoard(); });
    bx.querySelectorAll('[data-bulk]').forEach(b => b.onclick = () => { S.bulk = b.dataset.bulk; S.act = null; drawBoard(); });
    // close an open Edit menu when clicking elsewhere
    if (!S.menuDoc) { S.menuDoc = 1; document.addEventListener('click', e => { root.querySelectorAll('.pt-emenu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; });
      // a card's edit panel floats over the card: a click anywhere else closes it
      if (S.act && e.target.isConnected && !e.target.closest('.pt-ac2.open')) { S.act = null; drawBoard(); }
      else if (S.bulk && e.target.isConnected && !e.target.closest('.pt-bulk2')) { S.bulk = null; drawBoard(); } });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && (S.act || S.bulk)) { S.act = null; S.bulk = null; drawBoard(); } }); }
    const wirePan = (pn, A, done) => { const v = n => { const x = pn.querySelector(`[name=${n}]`); return x ? x.value : ''; };
      pn.querySelector('[data-cancel]').onclick = () => { done(); drawBoard(); };
      pn.querySelectorAll('[data-save]').forEach(sb => sb.onclick = async () => { const w = sb.dataset.save;
        if (w === 'fund' && +v('ptgt')) A.forEach(a => { if (a.size) { const C = cfgAll(); C[a.firm + '|' + a.size] = { ...(C[a.firm + '|' + a.size] || {}), ptgt: +v('ptgt') }; LS('oneind_prop_cfg', JSON.stringify(C)); } });
        sb.disabled = true; const m = await runAct(w, A, v); if (m) { sb.disabled = false; return say(m); } done(); load(); }); };
    const bp = bx.querySelector('.pt-bpan'); if (bp) wirePan(bp, accs.filter(a => S.sel.has(a.key)), () => { S.bulk = null; S.sel = new Set(); });
    bx.querySelectorAll('.pt-ac2').forEach(c => { const a = accs.find(x => x.key === c.dataset.ak); if (!a) return;
      c.querySelector('[data-ehist]')?.addEventListener('click', ev => { ev.stopPropagation(); const m = c.querySelector('.pt-emenu'); if (m) m.open = false; const h = c.querySelector('.pt-hist'); if (h) { h.open = true; S.hopen = S.hopen || new Set(); S.hopen.add(a.key); h.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } });
      c.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { if (S.sample && S.sample !== 'demo') return; S.act = S.act && S.act.k === a.key && S.act.w === b.dataset.act ? null : { k: a.key, w: b.dataset.act }; S.bulk = null; drawBoard(); });
      const pn = c.querySelector('.pt-apan'); if (pn) wirePan(pn, [a], () => { S.act = null; });
      // history line: change it right there
      c.querySelectorAll('.pt-hist tr[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('[data-rc]') || (S.sample && S.sample !== 'demo')) return; const id = isNaN(+tr.dataset.id) ? tr.dataset.id : +tr.dataset.id; S.hedit = S.hedit === id ? null : id; drawBoard(); });
      wireHe(c); });
  }
  // tap-to-fix editor (card history + Insights > All entries)
  function wireHe(c) {
    const hw = c.querySelector('.pt-herw'), say = m => { let n = hw && hw.querySelector('.jr-err'); if (!n && hw) { n = document.createElement('p'); n.className = 'jr-err'; hw.append(n); } if (n) n.textContent = m; }; if (hw) { const x = S.entries.find(e => String(e.id) === hw.dataset.hid), v = n => (hw.querySelector(`[name=${n}]`) || {}).value;
        hw.querySelector('[data-hcancel]').onclick = () => { S.hedit = null; draw(); };
        hw.querySelector('[data-hsave]').onclick = async () => { const st = KIND[x.kind][1] === 'st', amt = st ? 0 : +v('amt'); if (!st && !(amt > 0)) return say('Add the amount.');
          const e = { ...x, amt, at: ymdL(x.at) === v('at') ? x.at : new Date(v('at') + 'T12:00').getTime(), note: v('note') }; if (x.kind === 'adj') { if (!+v('pl')) return say('Type the adjustment, or delete the line.'); e.pl = +v('pl'); } delete e.id; delete e.rcpt; delete e.sample;
          const r = await post({ action: 'update', id: x.id, entry: e }); if (!r || !r.ok) return say('That didn\'t save. Try again.'); S.hedit = null; load(); };
        const hd = hw.querySelector('[data-hdel]'); if (hd) hd.onclick = async () => { if (!hd.classList.contains('sure')) { hd.classList.add('sure'); hd.textContent = 'Tap again'; return; } await post({ action: 'delete', id: x.id }); S.hedit = null; load(); }; }
  }
  // J 10:08pm ET 16 Dec "make the box only extend this far and reconfigure the other toggles to fit": Insights keeps ONE height on every tab
  // (the All entries height); a taller tab is scaled down to fit, the Report table scrolls inside instead.
  function fitIns() { const p = root.querySelector('.pt-insp:not([hidden])'); if (!p) return; const kids = [...p.children]; kids.forEach(c => { c.style.zoom = ''; }); if (p.dataset.ip === 'report' || p.dataset.ip === 'ents' || p.dataset.ip === 'firms' || p.querySelector('.pt-fpop')) return; /* By firm never zooms: 12 cards fit, more scroll (J 10:47pm ET 16 Dec) */ const h = p.clientHeight, need = p.scrollHeight; if (!h || need <= h + 1) return;
    let z = Math.max(.5, h / need); kids.forEach(c => { c.style.zoom = z; }); for (let i = 0; i < 6 && p.scrollHeight > h + 1 && z > .5; i++) { z = Math.max(.5, z * (h / p.scrollHeight) - .005); kids.forEach(c => { c.style.zoom = z; }); } }
  // J 9:55pm ET 16 Dec "by firm: when you select the firm it should have a bump out of all the ones you bought and make it editable"
  const fpop = n => `<div class="pt-fpop" style="--fc:${fcol(n)}"><div class="pt-fph"><i class="pt-mono">${esc(mono(n))}</i><b>${esc(n)}</b><span>purchases and payouts</span><button type="button" class="jr-x pt-fpb" data-fpx>← All firms</button></div>${entsSplit(n)}</div>`; // J 10:43pm ET 16 Dec "if you click the firm it brings up the purchases and payouts for that firm just in that box": the firm view REPLACES the firm cards inside the Insights box
  // J 9:53pm ET 16 Dec "edit the actual purchases in case you made a mistake": every purchase, fee, payout in one list, tap to fix or delete
  // J 9:58pm ET 16 Dec "in all entries half it with payouts and prop purchases with two separate scrollers"
  function entsSplit(firm) {
    const pay = e => e.kind === 'payout' || e.kind === 'adj', sum = f => S.entries.filter(e => f(e) && (!firm || e.firm === firm) && (S.all || (e.at >= yr()[0] && e.at <= yr()[1]))).reduce((t, e) => t + (e.kind === 'adj' ? 0 : +e.amt || 0), 0);
    return `<div class="pt-split"><section><h4>🧾 Prop purchases & fees<b class="neg">−${money(sum(isCost))}</b></h4><div class="pt-scr">${allEnts(firm || null, e => !pay(e))}</div></section><section><h4>💰 Payouts<b class="pos">+${money(sum(isIn))}</b></h4><div class="pt-scr">${allEnts(firm || null, pay)}</div></section></div>`;
  }
  function allEnts(firm, only) {
    const [t0, t1] = yr(), E = S.entries.filter(e => (!firm || e.firm === firm) && (!only || only(e)) && (S.all || (e.at >= t0 && e.at <= t1))).slice().sort((x, y) => y.at - x.at);
    if (!E.length) return `<p class="note">${only ? 'Nothing here for this year yet.' : 'No entries for this year yet.'}</p>`;
    return `<div class="pt-allh">${S.sample && S.sample !== 'demo' ? '' : '<small class="note">Tap a line to fix the amount, date or note, or delete it.</small>'}</div><table class="pt-allt"><thead><tr><th>Date</th><th>Account</th><th>What</th><th class="r">Amount</th></tr></thead><tbody>${E.map(x => `<tr data-id="${x.id}"${S.hedit === x.id ? ' class="on"' : ''}><td title="${new Date(x.at).toLocaleDateString()}">${fd(x.at)}${S.all ? ' ' + new Date(x.at).getFullYear() : ''}</td><td><i class="pt-mono" style="--fc:${fcol(x.firm)}">${esc(mono(x.firm))}</i> ${esc(x.firm)}${x.acct && !String(x.acct).startsWith(x.firm) ? ' · ' + esc(x.acct) : x.acct ? ' · ' + esc(String(x.acct).slice(x.firm.length).trim() || x.acct) : ''}</td><td>${esc(KSHORT[x.kind] === 'Buy account' ? 'Bought' : KSHORT[x.kind] || x.kind)}${x.rcpt ? ` <button type="button" class="pt-ri" data-rc="${x.id}" title="Open receipt">🧾</button>` : ''}</td><td class="r ${x.kind === 'adj' ? (x.pl < 0 ? 'neg' : 'pos') : isIn(x) ? 'pos' : isSt(x) ? 'note' : 'neg'}">${x.kind === 'adj' ? money(x.pl, true) : isSt(x) ? '–' : (isIn(x) ? '+' : '−') + money(x.amt)}</td></tr>${S.hedit === x.id ? hrow(x, 4) : ''}`).join('')}</tbody></table>`;
  }
  // LOOK B: every account from purchase to passed, payouts or blown
  function timeline(accs) {
    const [t0, t1] = yr(), tn = Math.min(Date.now(), t1), A = accs.filter(a => a.start <= t1 && (a.end || tn) >= t0).map((a, i) => [a, i]).sort((x, y) => (x[0].st === "blown") - (y[0].st === "blown") || x[1] - y[1]).map(x => x[0]); // blown accounts sink to the bottom (J 10:27pm ET 14 Dec)
    const inY = t => t && t >= t0 && t <= t1, c = { b: A.filter(a => inY(a.start) && !a.ghost).length, p: A.filter(a => inY(a.pass)).length, pd: A.filter(a => a.pays.some(e => inY(e.at))).length, bl: A.filter(a => inY(a.end)).length, al: A.filter(a => a.st !== 'blown').length };
    const tile = (l, v, cl = '', sub = '') => `<div class="jr-st"><small>${l}</small><b class="${cl}">${v}${sub ? ` <i>${sub}</i>` : ''}</b></div>`;
    const head = `<div class="pt-cnt">${tile('Accounts bought', c.b)}${tile('Funded', c.p, '', c.b ? Math.round(c.p / c.b * 100) + '%' : '')}${tile('Got paid', c.pd, 'pos')}${tile('Blown', c.bl, 'neg')}${tile('Still open', c.al, 'gd')}</div>`;
    if (!A.length) return `<div class="jr-card"><h3>Account timeline</h3>${head}<p class="note">Log an account purchase (give it a name like "50K #1") to see it here.</p></div>`;
    const W = 1000, LW = 150, RH = 28, H = 26 + A.length * RH, X = t => LW + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - LW - 52);
    const mons = ticks().map(([tt, m]) => { const x = X(tt); return `<line x1="${x}" x2="${x}" y1="18" y2="${H}" stroke="#1e2a1f"/><text x="${x + 3}" y="12" fill="#93a093" font-size="10">${m}</text>`; }).join('');
    const rows = A.map((a, k) => { const y = 22 + k * RH, e = a.end || tn, p = a.pass && a.pass <= e ? a.pass : null, cm = a.st === 'blown' ? '#ff4d5e' : a.pays.length ? '#39ff14' : '#ffd60a';
      const pays = a.pays.filter(x => inY(x.at)).map(x => `<text x="${X(x.at) - 7}" y="${y + 14}" font-size="13">💰<title>${fd(x.at)} payout ${money(x.amt)}</title></text>`).join('');
      const rs = a.resets.filter(x => inY(x.at)).map(x => `<text x="${X(x.at) - 4}" y="${y + 13}" font-size="11" fill="#eef3ee">↺<title>${fd(x.at)} reset ${money(x.amt)}</title></text>`).join('');
      const end = a.st === 'blown' ? `<text x="${X(e) + 5}" y="${y + 14}" fill="#ff4d5e" font-size="11" font-weight="800">✕ blown</text>` : `<text x="${X(e) + 5}" y="${y + 14}" fill="${{ eval: '#eef2ee', funded: '#ffc21a', live: '#39ff14' }[a.stage]}" font-size="10" font-weight="800">${{ eval: 'EVAL', funded: 'FUNDED', live: 'LIVE' }[a.stage]}</text>`;
      return `<g><text x="0" y="${y + 14}" fill="#eef3ee" font-size="12">${esc((a.firm + ' ' + a.name).replace(a.firm + ' ' + a.firm, a.firm).slice(0, 24))}<title>${esc(a.firm)} · ${esc(a.name)} · spent ${money(a.cost)} · paid ${money(a.paid)}</title></text>
        <rect x="${X(a.start)}" y="${y + 4}" width="${Math.max(3, X(p || e) - X(a.start))}" height="12" rx="6" fill="#eef2ee" opacity=".4"/>
        ${p ? `<rect x="${X(p)}" y="${y + 4}" width="${Math.max(3, X(e) - X(p))}" height="12" rx="6" fill="${cm}" opacity="${a.st === 'blown' ? .45 : .6}"/>` : ''}
        ${inY(a.start) && !a.ghost ? `<circle cx="${X(a.start)}" cy="${y + 10}" r="5" fill="#eef2ee"><title>Bought ${fd(a.start)}</title></circle>` : ''}${p && inY(p) ? `<text x="${X(p) + 3}" y="${y + 13.5}" fill="#000" font-size="8" font-weight="800">PASSED</text>` : ''}${rs}${pays}${end}</g>`; }).join('');
    return `<div class="jr-card"><h3>Account timeline <span class="pt-lg"><i style="background:#eef2ee"></i>Eval <i style="background:#39ff14"></i>Paid <i style="background:#ffd60a"></i>Funded <i style="background:#ff4d5e"></i>Blown</span></h3>${head}<div class="pt-tlw${A.length > 20 ? ' pt-tlsc' : ''}"${A.length > 20 ? ` style="aspect-ratio:${W}/${26 + 20 * RH + 4}"` : ''}><svg viewBox="0 0 ${W} ${H + 4}" class="pt-tl">${mons}${rows}</svg></div></div>`;
  }
  // STATISTICS (J 9:32pm ET 14 Dec "put by month and break-even race together into a statistics section with other necessary things")
  function statsBox(ys, accs, rc, inn, out) {
    const [t0, t1] = yr(), A = accs.filter(a => !a.sample && !a.ghost && a.start >= t0 && a.start <= t1), n = A.length, P = A.filter(a => a.pass), B = A.filter(a => a.end), pays = ys.filter(isIn);
    const days = P.map(a => (a.pass - a.start) / 864e5), mo = MON.map(() => 0); ys.forEach(e => { if (!isSt(e)) mo[new Date(e.at).getMonth()] += isIn(e) ? e.amt : -e.amt; });
    const act = mo.map((v, i) => [v, i]).filter(([v], i) => ys.some(e => new Date(e.at).getMonth() === i)), best = act.slice().sort((a, b) => b[0] - a[0])[0], worst = act.slice().sort((a, b) => a[0] - b[0])[0];
    const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', rs = ys.filter(e => e.kind === 'reset').length;
    const k = (l, v, s, c = '') => `<div class="pt-kpi"><small>${l}</small><b class="${c}">${v}</b><span>${s}</span></div>`;
    return `<div class="jr-card pt-stx"><h3>Statistics · ${yl()}</h3><div class="pt-kpis">
      ${k('Funded rate', pc(P.length, n), `${P.length} of ${n} accounts funded`, P.length && P.length / n >= .3 ? 'pos' : '')}
      ${k('Blown', pc(B.length, n), `${B.length} account${B.length === 1 ? '' : 's'}`, B.length ? 'neg' : '')}
      ${k('Days to funded', days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : '–', 'average')}
      ${k('Cost per account', n ? money(out / n) : '–', `incl. resets & fees${rs ? ' · ' + rs + ' reset' + (rs === 1 ? '' : 's') : ''}`)}
      ${k('Avg payout', pays.length ? money(inn / pays.length) : '–', `${pays.length} payout${pays.length === 1 ? '' : 's'}`, pays.length ? 'pos' : '')}
      ${k('Return', out ? (inn / out).toFixed(2) + 'x' : '–', 'paid out ÷ spent', inn >= out ? 'pos' : 'neg')}
      ${k('Best month', best && best[0] > 0 ? money(best[0], true) : '–', best && best[0] > 0 ? MON[best[1]] : 'no green month yet', 'pos')}
      ${k('Worst month', worst && worst[0] < 0 ? money(worst[0], true) : '–', worst && worst[0] < 0 ? MON[worst[1]] : 'no red month', 'neg')}</div>
      <div class="pt-stg">${rc.html}${bars(ys)}</div></div>`;
  }
  function bars(ys) {
    const by = MON.map(() => ({ i: 0, o: 0 })); ys.forEach(e => { if (isSt(e)) return; const k = new Date(e.at).getMonth(); if (isIn(e)) by[k].i += e.amt; else by[k].o += e.amt; });
    const mx = Math.max(1, ...by.map(b => Math.max(b.i, b.o))), W = 600, H = 300, bw = 18, gx = W / 12, sy = v => v / mx * (H - 34);
    const b = by.map((b, k) => { const x = k * gx + gx / 2; return `<g><rect x="${x - bw - 1}" y="${H - 18 - sy(b.i)}" width="${bw}" height="${Math.max(0, sy(b.i))}" rx="3" fill="#39ff14"></rect>
      <rect x="${x + 1}" y="${H - 18 - sy(b.o)}" width="${bw}" height="${Math.max(0, sy(b.o))}" rx="3" fill="#ff4d5e"></rect>
      <rect x="${x - gx / 2}" y="0" width="${gx}" height="${H}" fill="transparent"><title>${MON[k]}: payouts ${money(b.i)}, costs ${money(b.o)}, net ${money(b.i - b.o, true)}</title></rect>
      <text x="${x}" y="${H - 4}" text-anchor="middle" fill="#93a093" font-size="10">${MON[k]}</text></g>`; }).join('');
    return `<div class="jr-card"><h3>By month <span class="pt-lg"><i style="background:#39ff14"></i>Payouts <i style="background:#ff4d5e"></i>Costs</span></h3><svg viewBox="0 0 ${W} ${H}" class="pt-ch pt-bym"><line x1="0" x2="${W}" y1="${H - 18}" y2="${H - 18}" stroke="#2a382b"/>${b}</svg></div>`;
  }
  // LOOK C: tax year sheet you can print for your accountant + quarterly estimates
  const qKey = () => 'oneind_prop_qpaid_' + S.y, qPaid = () => { try { return JSON.parse(LS(qKey()) || '[]'); } catch { return []; } };
  function sheet(ys, inn, out, net, r) {
    const k = {}; ys.forEach(e => { if (isSt(e)) return; const x = k[e.kind] = k[e.kind] || { n: 0, v: 0 }; x.n++; x.v += e.amt; });
    const line = (l, n, v, c = '') => `<tr><td>${l}</td><td>${n}</td><td class="r ${c}">${v}</td></tr>`;
    const qs = [0, 1, 2, 3].map(q => { const qn = ys.filter(e => !isSt(e) && Math.floor(new Date(e.at).getMonth() / 3) === q).reduce((a, e) => a + (isIn(e) ? e.amt : -e.amt), 0); return { q, net: qn, tax: Math.max(0, qn) * r / 100 }; });
    const due = ['Apr 15', 'Jun 15', 'Sep 15', 'Jan 15'], pd = qPaid(), firms = {}; ys.forEach(e => { if (isSt(e)) return; firms[e.firm] = (firms[e.firm] || 0) + (isIn(e) ? e.amt : -e.amt); });
    return { sheet: `<div class="pt-sheet"><div class="pt-sh"><div><b>PROP FIRM SUMMARY · ${S.all ? 'ALL TIME' : S.y}</b><span>Made with #1 Indicators</span></div><div class="r"><span>${S.all ? `${yspan()[0]} to today` : `Jan 1 to ${S.y === new Date().getFullYear() ? fd(Date.now()) : 'Dec 31'}, ${S.y}`}</span><span>Rough guide, not tax advice · prints in black and white</span></div></div>
      <table>${line('Payouts received', k.payout ? k.payout.n : 0, money(inn), 'pos')}${['buy', 'reset', 'activation', 'fee'].map(x => line(KIND[x][0] + (x === 'buy' ? 's' : x === 'reset' ? 's' : 's'), k[x] ? k[x].n : 0, money(-(k[x] ? k[x].v : 0)))).join('')}
      <tr class="tot"><td>Total spent</td><td></td><td class="r">${money(-out)}</td></tr></table>
      <div class="pt-net"><b>Net profit</b><b class="${net >= 0 ? 'pos' : 'neg'}">${money(net)}</b></div>
      <p class="pt-byf">By firm: ${Object.entries(firms).sort((a, b) => b[1] - a[1]).map(([f, v]) => `${esc(f)} ${money(v, true)}`).join(' · ') || '–'}</p>
      <div class="pt-shb"><button type="button" class="btn sm" data-print>Print / save as PDF</button></div></div>`,
      side: `<div class="pt-side"><div class="jr-card"><h3>Set aside for taxes</h3><div class="pt-keep"><b class="gd">${money(Math.max(0, net) * r / 100)}</b><span>at <input type="number" min="0" max="70" step="0.5" value="${r}" data-rate aria-label="Your tax rate"> %</span></div>
        <div class="pt-fb gold"><i style="width:${Math.min(100, r)}%"></i></div><div class="pt-fio"><span>Keep ${money(net - Math.max(0, net) * r / 100)}</span><span>Tax ${money(Math.max(0, net) * r / 100)}</span></div></div>
      ${S.all ? '<div class="jr-card"><h3>Quarterly estimates</h3><p class="note">Pick a year at the top to see that year\'s quarters.</p></div>' : ''}<div class="jr-card"${S.all ? ' hidden' : ''}><h3>Quarterly estimates</h3><table class="pt-q">${qs.map(q => `<tr><td>Q${q.q + 1} · ${due[q.q]}</td><td class="note">${money(q.net, true)} net</td><td class="r ${pd.includes(q.q) ? 'pos' : q.tax ? 'gd' : 'note'}">${money(q.tax)}</td><td><label class="pt-pd"><input type="checkbox" data-qp="${q.q}"${pd.includes(q.q) ? ' checked' : ''}${q.tax ? '' : ' disabled'}> paid</label></td></tr>`).join('')}</table><p class="note">Each quarter's net × your rate. Tick when you've paid it.</p></div></div>` };
  }

  // DANGER ZONE (J 9:09pm ET 16 Dec): open accounts closest to their drawdown limit first
  const nm = a => esc(a.name.replace(a.firm + ' ', '')), row = (a, mid, right, tone, extra = '') => `<button type="button" class="pt-wr t-${tone}" data-goto="${esc(a.key)}"${extra}><i class="pt-mono" style="--fc:${fcol(a.firm)}">${esc(mono(a.firm))}</i><span class="pt-wn"><b>${nm(a)}</b><small>${esc(a.firm)}${a.size ? ' · ' + kfmt(a.size) : ''} · ${(STG.find(g => g[0] === a.stage) || [])[1] || ''}</small></span>${mid}${right}</button>`;
  const meter = (v, tone) => `<span class="pt-wm t-${tone}"><i style="width:${(Math.max(0, Math.min(1, v)) * 100).toFixed(1)}%"></i></span>`;
  function watchBox(accs) {
    const open = accs.filter(a => a.stage !== 'blown'), W = open.filter(a => a.dd > 0).map(a => { const p = progress(a, S.trades, pnl), r = p.ddHit ? 0 : Math.max(0, p.ddLeft) / a.dd; return { a, p, r }; }).sort((x, y) => x.r - y.r);
    const risk = W.filter(x => x.r < .3).length, none = open.length - W.length, top = W.slice(0, 5);
    const body = top.map(({ a, p, r }) => { const t = r < .3 ? 'r' : r < .6 ? 'y' : 'g'; return row(a, meter(r, t), `<span class="pt-wv"><b class="${t === 'r' ? 'neg' : t === 'y' ? 'gd' : 'pos'}">${p.ddHit ? 'Hit' : money(Math.round(Math.max(0, p.ddLeft)))}</b><small>${Math.round(r * 100)}% left</small></span>`, t); }).join('');
    return `<div class="jr-card pt-wb"><div class="pt-wh"><h3>⚠️ Danger zone</h3>${W.length ? `<em class="pt-pill ${risk ? 'r' : 'g'}">${risk ? risk + ' at risk' : 'All safe'}</em>` : ''}<span class="sp"></span><small class="note" hidden>room before the limit</small></div>
      <div class="pt-wl">${body || `<p class="note pt-we">${open.length ? 'Set a drawdown on your accounts to see how close each one is.' : 'No open accounts yet.'}</p>`}</div>
      ${W.length > 5 || none ? `<p class="note pt-wf">${W.length > 5 ? `+${W.length - 5} more with more room` : ''}${W.length > 5 && none ? ' · ' : ''}${none ? `${none} with no drawdown set` : ''}</p>` : ''}</div>`;
  }
  // PAYOUTS & TARGETS: evals toward funded, funded accounts toward the next payout. Ready ones first, with the button.
  function payBox(accs) {
    const G = accs.filter(a => a.stage !== 'blown').map(a => { const p = progress(a, S.trades, pnl), ev = a.stage === 'eval', g = ev ? a.target : a.ptgt; return { a, p, ev, g, r: g ? Math.max(0, p.pnl) / g : -1 }; }).filter(x => x.g > 0)
      .sort((x, y) => (y.p.ready - x.p.ready) || (y.r - x.r)), rd = G.filter(x => x.p.ready).length, top = G.slice(0, 5), none = accs.filter(a => a.stage !== 'blown').length - G.length;
    const body = top.map(({ a, p, ev, g, r }) => row(a, meter(r, p.ready ? 'g' : 'c'), p.ready ? `<span class="pt-wv"><span class="btn sm glow pt-wgo">${ev ? '✓ Funded' : '💰 Payout'}</span></span>` : `<span class="pt-wv"><b>${money(Math.max(0, Math.round(g - p.pnl)))}</b><small>to ${ev ? 'funded' : 'payout'}</small></span>`, p.ready ? 'g' : 'c', p.ready ? ` data-gw="${ev ? 'fund' : 'pay'}"` : '')).join('');
    return `<div class="jr-card pt-wb pt-pb"><div class="pt-wh"><h3>🎯 Payouts &amp; targets</h3>${G.length ? `<em class="pt-pill ${rd ? 'g' : 'n'}">${rd ? rd + ' ready' : 'none ready yet'}</em>` : ''}<span class="sp"></span><small class="note" hidden>from your tagged journal trades</small></div>
      <div class="pt-wl">${body || `<p class="note pt-we">Set a profit target or payout target on your accounts to track them here.</p>`}</div>
      ${G.length > 5 || none ? `<p class="note pt-wf">${G.length > 5 ? `+${G.length - 5} more` : ''}${G.length > 5 && none ? ' · ' : ''}${none ? `${none} with no target set` : ''}</p>` : ''}</div>`;
  }

  // EDIT LAYOUT (J 8:45pm ET 14 Dec: "make it so i can move around the prop firm page"): sections on a 12-column grid,
  // order + width saved on the account (oneind_prop_layout via acct-prefs). DEF is our default.
  const DEF = [['stats', 12, 0, 0], ['entries', 12, 0, 1], ['ins', 12, 0, 2]]; /* J 11:06pm ET 16 Dec: no Danger zone / Payouts & targets box */ // J 10:43pm ET 16 Dec picked layout B: stats, Danger zone | Payouts side by side, accounts full width, Insights full width // J 9:49pm ET 16 Dec "put all the prop firm tracker in the same box and reconfigure it": ONE box like the journal, accounts left, Insights under them, Danger zone over Payouts as a right rail // J 9:09pm ET 16 Dec "redo it so it fits the themes of the other, organizational and efficient": journal-style stat row, Danger zone + Payouts & targets, accounts, one Insights box // modern pass (J 9:01pm ET 16 Dec): the up/down hero sits beside a 3 x 2 tile grid // By firm, timeline and summary & taxes live in ONE collapse under the layout (J 12:08am ET 15 Dec) // sheet + tax are one box, even height (J 12:07am ET 15 Dec)
  const LAYN = { stats: 'Top numbers', entries: 'Accounts', ins: 'Insights' };
  const LY = LAY.make({ key: 'oneind_prop_layout8', fit: ['entries', 'ins'], def: DEF, names: LAYN, LS }); // J 12:02am ET 15 Dec

  // keep the page where it was on every redraw (J 10:29pm ET 14 Dec: saving jolted him back to the top)
  function draw() {
    const sy = window.scrollY, bx = root.querySelector('.pt-eright>.jr-card'), bs = bx ? bx.scrollTop : 0, h0 = root.offsetHeight;
    if (h0) root.style.minHeight = h0 + 'px';
    const __im = new Map(); root.querySelectorAll('img[src]').forEach(i => { if (i.complete && i.naturalWidth) { const a = __im.get(i.src) || []; a.push(i); __im.set(i.src, a); } }); /* keep already-loaded pictures across a redraw so they never blink (J 11:58pm ET 16 Dec "flickering") */
    draw0();
    root.querySelectorAll('img[src]').forEach(n => { const a = __im.get(n.src), o = a && a.shift(); if (!o) return; [...o.attributes].forEach(x => o.removeAttribute(x.name)); [...n.attributes].forEach(x => o.setAttribute(x.name, x.value)); n.replaceWith(o); }); MF.apply(root, [['pt-stats', '.pt-blk[data-k=stats] .jr-stw', true], ['pt-accts', '.pt-board', false, ':scope > .pt-bh']]); // phones: everything starts folded (J 3:37am ET 16 Dec) if (!S.counted) { S.counted = 1; countUp(); setTimeout(() => root.classList.add('nofx'), 900); } if (S.jump) { S.jump = false; root.style.minHeight = ''; return; }
    const back = () => { if (Math.abs(window.scrollY - sy) > 2) window.scrollTo(0, sy); const b2 = root.querySelector('.pt-eright>.jr-card'); if (b2 && bs) b2.scrollTop = bs; };
    back(); requestAnimationFrame(() => { back(); requestAnimationFrame(() => { back(); setTimeout(() => { back(); root.style.minHeight = ''; }, 120); }); });
  }
  // first load only: the big hero number and the tiles roll up to their value
  function countUp() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.querySelectorAll('.pt-hero>b,.pt>.pt-lay .jr-stats .jr-st>b,.pt-lay .jr-stats .jr-st>b').forEach(el => { const txt = el.textContent, m = txt.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/); if (!m) return; const to = +m[2].replace(/,/g, ''), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), D = 900;
      const step = t => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / D), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = m[1] + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3]; if (k < 1) requestAnimationFrame(step); else el.textContent = txt; }; requestAnimationFrame(step); });
  }
  function phoneBar(){
    if (S.stopNav) S.stopNav();
    const bar=document.createElement('nav');bar.className='phoneNav';bar.setAttribute('aria-label','Tracker sections');
    const parts=[['Stats','.pt-top1'],['Accounts','.pt-board'],['Insights','.pt-ins']];
    for(const [label,sel] of parts){const b=document.createElement('button');b.textContent=label;b.type='button';bar.append(b);b.onclick=()=>{const x=root.querySelector(sel);if(!x)return;if(x.classList.contains('mf'))x.querySelector('.mfh')?.click();x.scrollIntoView({block:'start',behavior:'instant'});sync()}}
    root.querySelector('.jr-hd').after(bar);
    function sync(){if(!bar.isConnected){removeEventListener('scroll',sync);return}let active=0;parts.forEach(([,s],i)=>{if(root.querySelector(s)?.getBoundingClientRect().top<=95)active=i});[...bar.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===active)))}
    S.stopNav=()=>removeEventListener('scroll',sync);
    addEventListener('scroll',sync,{passive:true});sync();
  }
  function draw0() {
    const ys = S.entries.filter(e => S.all || new Date(e.at).getFullYear() === S.y).sort((a, b) => b.at - a.at), accs = accounts(S.entries);
    const inn = ys.filter(isIn).reduce((a, e) => a + e.amt, 0), out = ys.filter(isCost).reduce((a, e) => a + e.amt, 0), net = inn - out, r = rate();
    const accts = ys.filter(e => e.kind === 'buy').length, pays = ys.filter(isIn).length, tax = Math.max(0, net) * r / 100, rc = race(ys);
    const years = [...new Set([S.y, new Date().getFullYear(), new Date(Date.now() + 31 * 864e5).getFullYear(), ...S.entries.map(e => new Date(e.at).getFullYear())])].sort((a, b) => a - b); // next year shows up in December
    const fm = {}; ys.forEach(e => { if (isSt(e)) return; const f = fm[e.firm] = fm[e.firm] || 0; fm[e.firm] = f + (isIn(e) ? e.amt : -e.amt); });
    // same tiles as the journal (J 5:29pm ET 16 Dec "same theme as the trade journal"): icon, coloured top line + glow
    const tile = (l, v, s, c = '', ic = '', tone = '') => `<div class="jr-st${tone ? ' t-' + tone : ''}"><small>${ic ? `<em>${ic}</em>` : ''}${l}</small><b class="${c}">${v}</b><span>${s}</span></div>`;
    const b = Object.entries(fm).sort((x, y) => y[1] - x[1])[0];
    root.innerHTML = `<div class="jr-hd"><div class="jr-hr jr-hr1"><h2>Prop firm tracker</h2><span class="sp"></span></div><div class="jr-hr jr-hr2"><span class="pt-seg3 pt-yrs"><button type="button" data-y="all" class="${S.all ? 'on' : ''}">All</button>${years.map(y => `<button type="button" data-y="${y}" class="${!S.all && y === S.y ? 'on' : ''}">${y}</button>`).join('')}</span><span class="sp"></span>${S.sample === true || S.sample === 'lock' ? '' : `<button type="button" class="btn ghost sm pt-demo${S.sample === 'demo' ? ' on' : ''}" data-demo title="See the tracker filled with made-up accounts. Nothing of yours changes.">${S.sample === 'demo' ? '✕ Back to my accounts' : '👀 Sample'}</button>`}<span class="jr-logrow pt-logrow"><span class="jr-logb"><button type="button" class="btn sm${S.pop || S.fe || S.edit ? ' on' : ''}" data-new>+ New account</button></span>${S.pop || S.fe || S.edit ? `<div class="jr-dd pt-ndd"><button type="button" class="jr-x pt-ddx" data-ddx aria-label="Close">✕</button><div class="jr-right">${S.fe ? firmEd() : acctForm()}</div></div>` : ''}</span></div></div>${LY.help(S.lay)}
      ${S.sample && S.sample !== 'lock' ? '<div class="jr-sample"><b>SAMPLE NUMBERS</b><span>' + (S.sample === 'tour' ? 'Made-up accounts for the tutorial. Your own come back as soon as the tour ends.' : S.sample === 'demo' ? 'Made-up accounts so you can see everything filled in. Change anything you like: nothing saves, and it starts fresh each time you turn the sample on. Tap ✕ Back to my accounts for your own.' : 'Made-up entries so you can see how it works. Add your first purchase or payout and they disappear. Only you can see this.') + '</span></div>' : ''}
      ${(() => { const sh = sheet(ys, inn, out, net, r), B = {
        heroH: `<div class="pt-hero ${net >= 0 ? 'up' : 'down'}"><small>${yl()} · ${net >= 0 ? 'YOU\'RE UP' : 'YOU\'RE DOWN'}</small><b>${money(net, true)}</b><span>${money(inn)} paid · ${money(out)} spent${out ? ` · ${(inn / out).toFixed(1)}x` : ''}</span></div>`,
        stats: () => `<div class="jr-card jr-stw pt-top1"><h3>Stats <b class="pos">${money(inn)}</b> <small>paid out</small></h3><div class="jr-stats">${B.heroH}${tile('Payouts', money(inn), pays + ' payout' + (pays === 1 ? '' : 's'), 'pos', '💵', 'g')}${tile('Spent', money(out), accts + ' account' + (accts === 1 ? '' : 's') + ' bought', 'neg', '🧾', 'r')}
        ${tile('Best firm', b ? esc(b[0]) : '–', b ? money(b[1], true) + ' net' : 'no entries yet', '', '🏆', 'c')}
        ${tile('Cost per payout', pays ? money(out / pays) : '–', 'spent ÷ payouts', '', '⚖️')}${tile('Tax estimate', money(tax), `at ${r}% of your net`, 'gd', '🏛️')}
        ${tile('After tax', money(net - tax, true), 'what you keep', net - tax >= 0 ? 'pos' : 'neg', '💰', net - tax >= 0 ? 'g' : 'r')}</div></div>`,
        entries: `<div class="pt-ebox pt-ebox1"><div class="pt-eright"><div class="jr-card">${board(accs)}</div></div></div>` }; // New account is a bump-out panel from the header button now (J 8:45pm ET 16 Dec)
        B.stats = B.stats(); delete B.heroH;
        const OP = (LS('oneind_prop_secs') || '').split(',');
        const sec = (k, n, sm, body) => `<details class="pt-more2" data-sec="${k}"${OP.includes(k) ? ' open' : ''}><summary><i>▾</i><b>${n}</b><small>${sm}</small><span></span></summary><div class="pt-more2in">${body}</div></details>`;
        // each lower box is its own collapsible section, closed by default (J 12:20am ET 15 Dec)
        const IV = [['firms', 'By firm'], ['timeline', 'Timeline'], ['statsx', 'Statistics'], ['taxes', 'Summary & taxes'], ['report', 'Report'], ['ents', '✎ All entries']], iv = IV.some(x => x[0] === LS('oneind_prop_view')) ? LS('oneind_prop_view') : 'firms';
        const pane = (k, body) => `<div class="pt-insp" data-ip="${k}"${k === iv ? '' : ' hidden'}>${body}</div>`;
        // the four old fold-down sections + the report = ONE box with a toggle, swapped in place (no redraw, no jolt)
        B.ins = `<div class="jr-card pt-ins"><div class="pt-insh"><h3>Insights</h3><div class="hmseg sm pt-insv">${IV.map(([k, l]) => `<button type="button" data-iv="${k}" class="${k === iv ? 'on' : ''}">${l}</button>`).join('')}</div></div>`
          + pane('firms', firmCards(ys, accs)) + pane('timeline', timeline(accs)) + pane('statsx', statsBox(ys, accs, rc, inn, out)) + pane('taxes', `<div class="pt-tx2 pt-tx1">${sh.sheet}${sh.side}</div>`) + pane('report', report(accs)) + pane('ents', entsSplit()) + `</div>`; return LY.html(B, S.lay); })()}
      <div class="jr-foot">${LY.bar(S.lay)}${S.sample ? '' : '<button type="button" class="btn ghost sm" data-csv>Export CSV</button>'}</div>
      <p class="note pt-disc">Tax estimate = your net for the year × your rate. A rough guide only, not tax advice: fees you can deduct, state tax and how payouts are reported vary. Ask a tax professional.</p>`;
    phoneBar(); wire(); wireFe(); wireBoard(); wireTpl(accounts(S.entries)); LY.wire(root, S.lay, () => { S.lay = !S.lay; draw(); }, draw);
  }

  // ADD / EDIT ENTRY v2 (J 9:31pm ET 14 Dec "i want the add entry to be better"): tap tiles and chips instead of dropdowns and typing.
  // A draft (S.fd) holds what you've picked, so switching type or firm redraws the box without losing it.
  const KI = { buy: '🛒', reset: '↺', activation: '⚡', fee: '📅', payout: '💰', pass: '✅', golive: '🚀', blown: '✕', adj: '±' };
  const KSHORT = { buy: 'Buy account', reset: 'Reset', activation: 'Activation', fee: 'Monthly fee', payout: 'Payout', pass: 'Funded', golive: 'Went live', blown: 'Blown', adj: 'Profit adjusted' };
  const ymdL = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  function draft() {
    const e = S.edit, id = e ? e.id : 'new';
    if (!S.fd || S.fd.for !== id) S.fd = e ? { for: id, kind: e.kind, firm: e.firm, acct: e.acct || '', picks: [], cnt: 1, amt: e.amt || '', at: ymdL(e.at), note: e.note || '', rc: undefined, other: false }
      : { for: id, kind: S.kind || 'buy', firm: S.firm || LS('oneind_prop_firm') || firms()[0] || 'Apex', acct: '', picks: [], cnt: 1, amt: '', at: ymdL(Date.now()), note: '', rc: undefined, other: false };
    return S.fd;
  }
  const lastAmt = (firm, kind) => { const x = S.entries.filter(e => !e.sample && e.firm === firm && e.kind === kind).sort((a, b) => b.at - a.at)[0]; return x ? x.amt : 0; };
  const dN = d => d.kind === 'buy' && !S.edit ? Math.max(1, Math.min(50, Math.floor(+d.cnt) || 1)) : Math.max(1, d.picks.length);
  const sumText = d => { const k = d.kind, n = dN(d), amt = +d.amt || 0; return KIND[k][1] === 'st' ? `${KSHORT[k]} · ${n > 1 ? n + ' accounts' : (d.picks[0] || d.acct || d.firm)}` : amt ? `${KSHORT[k]}${n > 1 ? ` × ${n}` : ''} · ${isIn({ kind: k }) ? '+' : '−'}${money(amt * n)}` : KSHORT[k]; };
  // NEW ACCOUNT (J 9:57pm ET 14 Dec "the only thing you should have is new account"): firm, size, eval or straight to funded,
  // profit target, drawdown + type, price. Resets, payouts and funding happen on the account's card.
  const SIZES = [25000, 50000, 75000, 100000, 150000, 250000];
  function ndraft() {
    const e = S.edit && S.edit.kind === 'buy' ? S.edit : null, id = e ? e.id : 'new';
    if (!S.nd || S.nd.for !== id) {
      if (e) S.nd = { for: id, firm: e.firm, size: e.size || '', start: e.start || 'eval', target: e.target || '', dd: e.dd || '', ddt: e.ddt || 'eod', ptgt: e.ptgt || '', dll: e.dll || '', amt: e.amt || '', cnt: 1, name: e.acct || '', at: ymdL(e.at), note: e.note || '', rc: undefined, other: false };
      else { const firm = S.firm || LS('oneind_prop_firm') || firms()[0] || 'Apex', size = +LS('oneind_prop_size') || 50000; S.nd = { for: id, firm, size, start: 'eval', pm: LS('oneind_prop_pmode') === 'total' ? 'total' : 'each', cnt: 1, name: '', at: ymdL(Date.now()), note: '', rc: undefined, other: false }; preset(S.nd); }
    }
    return S.nd;
  }
  // fill target, drawdown, payout target and price from the last account of that firm + size
  function preset(d) { const c = cfgAll()[d.firm + '|' + d.size] || {}, last = S.entries.filter(e => !e.sample && e.kind === 'buy' && e.firm === d.firm && +e.size === +d.size).sort((a, b) => b.at - a.at)[0] || {};
    d.target = last.target || c.target || ''; d.dd = last.dd || c.dd || ''; d.ddt = last.ddt || c.ddt || d.ddt || 'eod'; d.ptgt = last.ptgt || c.ptgt || ''; d.dll = last.dll || c.dll || ''; d.amt = last.amt || c.amt || ''; if (d.pm === 'total' && d.amt) d.amt = Math.round(d.amt * nN(d) * 100) / 100; }
  const nN = d => S.edit ? 1 : Math.max(1, Math.min(50, Math.floor(+d.cnt) || 1));
  const nTot = d => (d.pm === 'total' && !S.edit ? +d.amt || 0 : (+d.amt || 0) * nN(d));
  const nSum = d => `${nN(d) > 1 ? nN(d) + ' × ' : ''}${d.firm} ${d.size ? kfmt(+d.size) : ''} · ${d.start === 'funded' ? 'straight to funded' : 'eval'}${+d.amt ? ' · −' + money(nTot(d)) + (nN(d) > 1 ? ` (${money(nTot(d) / nN(d))} each)` : '') : ''}`;
  // editing a reset / fee / payout / funded / blown entry (J 10:19pm ET 14 Dec "in the entries it should only be new account"):
  // no type tiles or firm picker, just what that entry holds
  function entForm() {
    const e = S.edit, st = KIND[e.kind][1] === 'st', d = S.ed2 && S.ed2.for === e.id ? S.ed2 : (S.ed2 = { for: e.id, rc: undefined });
    return `<form class="jr-card jr-form pt-af pt-ef" autocomplete="off"><h3>Edit ${esc(KIND[e.kind][0].toLowerCase())}</h3><p class="note">${esc(e.firm)}${e.acct ? ' · ' + esc(e.acct) : ''}</p>
      ${st ? '' : `<label class="pt-m"><span>Amount</span><span class="pt-amt2 sm"><span>$</span><input name="amt" type="number" step="0.01" min="0" inputmode="decimal" value="${e.amt}"></span></label>`}
      ${e.kind === 'pass' ? `<label class="pt-m"><span>Payout target</span><span class="pt-amt2 sm"><span>$</span><input name="ptgt" type="number" step="0.01" min="0" value="${e.ptgt || ''}"></span></label>` : ''}
      <label>Date<input name="at" type="date" value="${ymdL(e.at)}"></label><label>Note<input name="note" maxlength="300" value="${esc(e.note || '')}" placeholder="optional"></label>
      <div class="pt-lab">Receipt <small>for your taxes · picture or PDF</small></div><div class="pt-rc"><label class="btn ghost sm pt-rcb"><input type="file" accept="image/*,application/pdf" hidden><span>${e.rcpt ? 'Replace receipt' : '📎 Upload receipt'}</span></label><span class="pt-rcn">${e.rcpt ? '<button type="button" class="jr-x" data-rview>🧾 View</button>' : ''}</span></div>
      <p class="jr-err" hidden></p><div class="jr-btns"><button class="btn" type="submit">Save changes</button><button type="button" class="btn ghost" data-cancel>Cancel</button>${e.rcpt ? '<small class="pt-keep2">🧾 Has a receipt, so it stays on your records</small>' : '<button type="button" class="btn ghost jr-del" data-del>Delete</button>'}</div></form>`;
  }
  function wireEnt() {
    const f = root.querySelector('.pt-ef'); if (!f) return; const e = S.edit, d = S.ed2, rin = f.querySelector('.pt-rcb input'), rname = f.querySelector('.pt-rcn');
    rin.onchange = async () => { const file = rin.files[0]; if (!file) return; rname.innerHTML = '<small class="note">Adding…</small>';
      try { d.rc = /pdf$/i.test(file.type) ? await pdfUrl(file) : await shrink(file); rname.innerHTML = `<small class="pos">✓ ${esc(file.name.slice(0, 40))} added</small>`; }
      catch (x) { d.rc = undefined; rname.innerHTML = `<small class="neg">${x.message === 'big' ? 'That file is too big. Keep PDFs under 650 KB, or upload a picture.' : 'That file didn\'t work. Try a picture or a PDF.'}</small>`; } };
    f.querySelector('[data-rview]')?.addEventListener('click', () => openRc(e.id));
    f.querySelector('[data-cancel]').onclick = () => { S.edit = null; draw(); };
    const del = f.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again'; return; } await post({ action: 'delete', id: e.id }); S.edit = null; S.pop = false; load(); };
    f.onsubmit = async ev => { ev.preventDefault(); const er = f.querySelector('.jr-err'), v = n => (f.elements[n] ? f.elements[n].value : ''), st = KIND[e.kind][1] === 'st', amt = st ? 0 : +v('amt'), at = new Date(v('at') + 'T12:00').getTime();
      if (!st && !(amt > 0)) { er.textContent = 'Add the amount.'; er.hidden = false; return; }
      const entry = { kind: e.kind, firm: e.firm, acct: e.acct, amt, at, note: v('note') }; if (e.kind === 'pass') entry.ptgt = +v('ptgt') || 0;
      const r = await post({ action: 'update', id: e.id, rcpt: d.rc, entry }); if (!r || !r.ok) { er.textContent = 'That didn\'t save. Try again.'; er.hidden = false; return; }
      S.edit = null; S.pop = false; load(); };
  }
  // names the new accounts will get: "<name> #n" carrying on from the numbers this firm already has
  function nNames(d, firm) {
    const base = String(d.name || '').trim() || (+d.size ? kfmt(+d.size) : 'Account'), cnt = nN(d), re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?: #(\\d+))?$', 'i');
    const used = S.entries.filter(x => !x.sample && x.firm === firm && x.kind === 'buy').map(x => String(x.acct || '').match(re)).filter(Boolean);
    let k = Math.max(0, ...used.map(m => +(m[1] || 1)));
    return cnt === 1 && !used.length ? [base] : Array.from({ length: cnt }, () => `${base} #${++k}`);
  }
  // live preview of the account card you are about to add (J 15 Dec: "updating the new account box")
  function prevHtml(d) {
    const ed = !!(S.edit && S.edit.kind === 'buy'), fu = d.start === 'funded', inList = firms().includes(d.firm), firm = d.firm || 'Firm', n = nN(d);
    const nm = ed ? [d.name || S.edit.acct || ''] : nNames(d, firm), tgt = fu ? +d.ptgt : +d.target, amt = +d.amt || 0, tot = ed ? amt : d.pm === 'total' ? amt : amt * n;
    const ddl = { static: 'Static', eod: 'EOD', intraday: 'Intraday' }[d.ddt] || '';
    return `<i class="pt-mono" style="--fc:${inList ? fcol(d.firm) : '#93a093'}">${esc(inList ? mono(d.firm) : '+')}</i>
      <div class="pt-pvn"><b>${esc(firm)} · ${esc(nm[0])}${nm.length > 1 ? ` <em>to #${esc(nm[nm.length - 1].split('#').pop())}</em>` : ''}</b><small>${nm.length > 1 ? nm.length + ' accounts · ' : ''}${+d.size ? money(+d.size) + ' account' : 'pick a size'}</small></div>
      <span class="pt-pvs">${fu ? 'Funded' : 'Eval'}</span>
      <div class="pt-pvr"><span><small>${fu ? 'Payout target' : 'Profit target'}</small><b>${tgt > 0 ? money(tgt) : '—'}</b></span><span><small>Drawdown</small><b>${+d.dd > 0 ? money(+d.dd) : '—'}${+d.dd > 0 && ddl ? ` <em>${ddl}</em>` : ''}</b></span><span><small>${ed ? 'Paid' : n > 1 ? 'You pay' : 'Price'}</small><b class="${tot > 0 ? 'neg' : ''}">${tot > 0 ? '−' + money(tot) : '—'}${!ed && n > 1 && tot > 0 ? ` <em>${money(Math.round(tot / n * 100) / 100)} each</em>` : ''}</b></span></div>`;
  }
  // one slim line beside the Add button (J 11:49pm ET 14 Dec: "more concise, the buttons are too big")
  function pline(d) {
    const ed = !!(S.edit && S.edit.kind === 'buy'), firm = d.firm || 'Firm', n = nN(d), nm = ed ? [d.name || S.edit.acct || ''] : nNames(d, firm), amt = +d.amt || 0, tot = ed ? amt : d.pm === 'total' ? amt : amt * n;
    return `<b>${esc(firm)} ${esc(nm[0])}${nm.length > 1 ? ' to #' + esc(nm[nm.length - 1].split('#').pop()) : ''}</b>${tot > 0 ? ` <em class="neg">−${money(tot)}</em>${!ed && n > 1 ? ` <small>${money(Math.round(tot / n * 100) / 100)} each</small>` : ''}` : ''}`;
  }
  function acctForm() {
    const d = ndraft(), ed = !!(S.edit && S.edit.kind === 'buy'), e = ed ? S.edit : {}, fs = firms(), inList = fs.includes(d.firm), n = nN(d), fu = d.start === 'funded';
    const today = ymdL(Date.now()), yday = ymdL(Date.now() - 864e5), last = !ed && lastAmt(d.firm, 'buy');
    const money2 = (nm, l, v, ph, extra = '') => `<label class="pt-m"><span>${l}</span><span class="pt-amt2 sm"><span>$</span><input name="${nm}" type="number" step="0.01" min="0" inputmode="decimal" value="${v}" placeholder="${ph}"></span>${extra}</label>`;
    return `<form class="jr-card jr-form pt-af pt-nf pt-nf2" autocomplete="off"><h3>${ed ? 'Edit account' : 'New account'}<span class="pt-sum" hidden><span></span></span></h3>
      <div class="pt-sx"><div class="pt-sxh"><i>1</i>Account</div>
      <div class="pt-g pt-g2">
        <div class="pt-m"><span>Firm <button type="button" class="pt-fel" data-fe>edit list</button></span>
          <div class="pt-fsel" style="--fc:${d.other || !inList ? '#93a093' : fcol(d.firm)}"><i class="pt-mono">${esc(d.other || !inList ? '+' : mono(d.firm))}</i><select name="firmsel" aria-label="Firm">${fs.map(f => `<option value="${esc(f)}"${f === d.firm && !d.other ? ' selected' : ''}>${esc(f)}${(c => c ? ` · ${c} open` : '')(accounts(S.entries).filter(a => a.firm === f && a.stage !== 'blown' && !S.sample).length)}</option>`).join('')}<option value="_other"${d.other || !inList ? ' selected' : ''}>+ Other firm…</option></select></div></div>
        <div class="pt-m"><span>Type</span><div class="pt-seg2"><button type="button" data-start="eval" class="${fu ? '' : 'on'}">Eval</button><button type="button" data-start="funded" class="${fu ? 'on' : ''}">Straight to funded</button></div></div>
      </div>
      ${d.other || !inList ? `<label class="pt-m"><span>Firm name</span><input name="ofirm" maxlength="40" value="${inList ? '' : esc(d.firm)}" placeholder="e.g. Elite Trader Funding"></label>` : ''}
      <div class="pt-m"><span>Account size</span><div class="pt-sz">${SIZES.map(z => `<button type="button" data-size="${z}" class="${+d.size === z ? 'on' : ''}">${kfmt(z)}</button>`).join('')}<span class="pt-amt2 sm"><span>$</span><input name="size" type="number" step="1000" min="0" value="${SIZES.includes(+d.size) ? '' : d.size}" placeholder="other"></span></div></div>
      </div><div class="pt-sx"><div class="pt-sxh"><i>2</i>Rules</div>
      <div class="pt-g pt-g3 pt-rules">
        ${fu ? money2('ptgt', 'Payout target', d.ptgt, 'e.g. 2000') : money2('target', 'Profit target', d.target, 'e.g. 3000')}${money2('dd', 'Drawdown', d.dd, 'e.g. 2500')}${money2('dll', 'Daily loss limit (DLL)', d.dll, 'none')}
        <div class="pt-m"><span>Drawdown type</span><div class="pt-seg2 three">${Object.entries({ static: 'Static', eod: 'EOD', intraday: 'Intraday' }).map(([k, l]) => `<button type="button" data-ddt="${k}" class="${d.ddt === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      </div>
      </div><div class="pt-sx"><div class="pt-sxh"><i>3</i>Purchase</div>
      <div class="pt-g pt-g3 pt-buy">
        ${money2('amt', ed ? 'Price paid' : `Price <span class="pt-pmode"><button type="button" data-pmode="each" class="${d.pm === 'total' ? '' : 'on'}">each</button><button type="button" data-pmode="total" class="${d.pm === 'total' ? 'on' : ''}">total</button></span>`, d.amt, '0.00', d.pm !== 'total' && last && +d.amt !== last ? `<button type="button" class="pt-lastb" data-last="${last}">Last time ${money(last)}</button>` : '')}
        ${ed ? `<label class="pt-m"><span>Account name</span><input name="name" maxlength="40" value="${esc(d.name)}"></label>` : `<label class="pt-m"><span>How many</span><span class="pt-step"><button type="button" data-cnt="-1">−</button><input name="cnt" type="number" min="1" max="50" value="${n}"><button type="button" data-cnt="1">+</button></span></label>`}
        <div class="pt-m"><span>Date <span class="pt-pmode"><button type="button" data-day="${today}" class="${d.at === today ? 'on' : ''}">today</button><button type="button" data-day="${yday}" class="${d.at === yday ? 'on' : ''}">yesterday</button></span></span><input name="at" type="date" value="${d.at}"></div>
      </div></div>
      <details class="pt-more"${d.note || e.rcpt || d.rc || (!ed && d.name) ? ' open' : ''}><summary>${ed ? 'Note & receipt' : 'Name, note & receipt'}</summary>
        <div class="pt-g pt-g2">${ed ? '' : `<label class="pt-m"><span>Name <small class="note">optional</small></span><input name="name" maxlength="40" value="${esc(d.name)}" placeholder="${d.size ? kfmt(+d.size) : 'e.g. 50K'}"></label>`}
        <label class="pt-m"><span>Note</span><input name="note" maxlength="300" placeholder="optional" value="${esc(d.note)}"></label></div>
        <div class="pt-rc"><label class="btn ghost sm pt-rcb"><input type="file" accept="image/*,application/pdf" hidden><span>${e.rcpt || d.rc ? 'Replace receipt' : '📎 Upload receipt'}</span></label><span class="pt-rcn">${d.rc ? '<small class="pos">✓ receipt added</small>' : d.rc === null ? '<small class="note">Receipt will be removed when you save.</small>' : e.rcpt && !e.sample ? '<button type="button" class="jr-x" data-rview>🧾 View</button>' : '<small class="note">for your taxes · picture or PDF</small>'}</span></div></details>
      ${!ed && TPL().some(g => !g.rule) ? `<div class="pt-lab">Add to prop templates <small>auto templates pick it up on their own</small></div><div class="rp-ch pt-ntpl">${TPL().map((g, i) => g.rule ? '' : `<button type="button" data-ntpl="${i}" class="${(S.ntpl || []).includes(i) ? 'on' : ''}">👥 ${esc(g.n)}</button>`).join('')}</div>` : ''}
      <p class="jr-err" hidden></p>
      <div class="jr-btns"><span class="pt-prev pt-pline">${pline(d)}</span><button class="btn sm" type="submit">${ed ? 'Save changes' : n > 1 ? `Add ${n} accounts` : 'Add account'}</button>${ed ? '<button type="button" class="btn ghost" data-cancel>Cancel</button>' + (e.rcpt ? '<small class="pt-keep2">🧾 Has a receipt, so it stays on your records</small>' : '<button type="button" class="btn ghost jr-del" data-del>Delete</button>') : ''}</div></form>`;
  }
  // the New account panel opens and closes in place, no page redraw, so nothing jumps or flickers (J 8:52pm ET 16 Dec)
  function setPanel(open) {
    S.pop = !!open; const lr = root.querySelector('.pt-logrow'); if (!lr) return draw();
    lr.querySelector('.pt-ndd')?.remove(); lr.querySelector('[data-new]')?.classList.toggle('on', S.pop);
    if (!S.pop) return;
    lr.insertAdjacentHTML('beforeend', `<div class="jr-dd pt-ndd"><button type="button" class="jr-x pt-ddx" data-ddx aria-label="Close">✕</button><div class="jr-right">${S.fe ? firmEd() : acctForm()}</div></div>`);
    lr.querySelector('[data-ddx]').onclick = ev => { ev.stopPropagation(); S.fe = false; S.edit = null; S.nd = null; setPanel(false); };
    if (S.fe) wireFe(); else wireAcct();
  }
  function wireAcct() {
    const f = root.querySelector('.pt-nf'); if (!f) return; const d = ndraft();
    const grab = () => { ['target', 'dd', 'ptgt', 'dll', 'amt', 'cnt', 'name', 'at', 'note'].forEach(n => { if (f.elements[n]) d[n] = f.elements[n].value; }); if (f.elements.size && f.elements.size.value) d.size = +f.elements.size.value; if (f.elements.ofirm) d.firm = f.elements.ofirm.value.trim() || d.firm; };
    const redo = () => { const box = f.parentNode; box.innerHTML = acctForm(); wireAcct(); };
    f.querySelectorAll('[data-ntpl]').forEach(b => b.onclick = () => { const i = +b.dataset.ntpl, a = S.ntpl = S.ntpl || []; const k = a.indexOf(i); if (k < 0) a.push(i); else a.splice(k, 1); b.classList.toggle('on', k < 0); });
    const pre = () => { if (!S.edit) preset(d); };
    f.elements.firmsel.onchange = () => { grab(); const v = f.elements.firmsel.value; if (v === '_other') { d.other = true; redo(); root.querySelector('.pt-nf [name=ofirm]')?.focus(); return; } d.firm = v; d.other = false; pre(); redo(); };
    f.querySelector('[data-fe]').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); S.fe = true; setPanel(true); };
    f.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { grab(); d.size = +b.dataset.size; pre(); redo(); });
    f.elements.size.onchange = () => { grab(); pre(); redo(); };
    f.querySelectorAll('[data-start]').forEach(b => b.onclick = () => { grab(); d.start = b.dataset.start; redo(); });
    f.querySelectorAll('[data-ddt]').forEach(b => b.onclick = () => { grab(); d.ddt = b.dataset.ddt; redo(); });
    f.querySelectorAll('[data-pmode]').forEach(b => b.onclick = ev => { ev.preventDefault(); grab(); if (d.pm !== b.dataset.pmode && +d.amt) d.amt = b.dataset.pmode === 'total' ? Math.round(+d.amt * nN(d) * 100) / 100 : Math.round(+d.amt / nN(d) * 100) / 100; d.pm = b.dataset.pmode; LS('oneind_prop_pmode', d.pm); redo(); });
    f.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { grab(); d.cnt = Math.max(1, Math.min(50, (Math.floor(+d.cnt) || 1) + +b.dataset.cnt)); redo(); });
    f.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { grab(); d.at = b.dataset.day; redo(); });
    f.querySelector('[data-last]')?.addEventListener('click', ev => { grab(); d.amt = ev.target.dataset.last; redo(); });
    f.addEventListener('input', () => { grab(); const pv = f.querySelector('.pt-prev'); if (pv) pv.innerHTML = pline(d); if (!S.edit) f.querySelector('[type=submit]').textContent = nN(d) > 1 ? `Add ${nN(d)} accounts` : 'Add account'; });
    const rin = f.querySelector('.pt-rcb input'), rname = f.querySelector('.pt-rcn');
    rin.onchange = async () => { const file = rin.files[0]; if (!file) return; rname.innerHTML = '<small class="note">Adding…</small>';
      try { d.rc = /pdf$/i.test(file.type) ? await pdfUrl(file) : await shrink(file); rname.innerHTML = `<small class="pos">✓ ${esc(file.name.slice(0, 40))} added</small>`; }
      catch (x) { d.rc = undefined; rname.innerHTML = `<small class="neg">${x.message === 'big' ? 'That file is too big. Keep PDFs under 650 KB, or upload a picture.' : 'That file didn\'t work. Try a picture or a PDF.'}</small>`; } };
    f.querySelector('[data-rview]')?.addEventListener('click', () => openRc(S.edit.id));
    f.querySelector('[data-rdel]')?.addEventListener('click', () => { d.rc = null; rname.innerHTML = '<small class="note">Receipt will be removed when you save.</small>'; });
    f.querySelector('[data-cancel]')?.addEventListener('click', () => { S.edit = null; S.nd = null; setPanel(false); });
    const del = f.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again'; return; } await post({ action: 'delete', id: S.edit.id }); S.edit = null; S.nd = null; load(); };
    f.onsubmit = async ev => { ev.preventDefault(); grab(); const er = f.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
      const firm = (f.elements.ofirm ? f.elements.ofirm.value.trim() : d.firm), at = new Date(d.at + 'T12:00').getTime(), amt = +d.amt, ed = S.edit && !S.edit.sample ? S.edit : null, fu = d.start === 'funded';
      if (!firm) return say('Pick or type the firm.'); if (!(+d.size > 0)) return say('Pick the account size.'); if (!(amt > 0)) return say('Add what you paid.'); if (!at) return say('Pick the date.');
      const cfg = { size: +d.size, start: fu ? 'funded' : 'eval', target: fu ? 0 : +d.target || 0, dd: +d.dd || 0, ddt: d.ddt, ptgt: +d.ptgt || 0, dll: +d.dll || 0 };
      const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Saving…'; LS('oneind_prop_firm', firm); LS('oneind_prop_size', String(+d.size)); S.firm = firm;
      const C = cfgAll(); C[firm + '|' + cfg.size] = { target: cfg.target || (C[firm + '|' + cfg.size] || {}).target, dd: cfg.dd, ddt: cfg.ddt, dll: cfg.dll, ptgt: cfg.ptgt || (C[firm + '|' + cfg.size] || {}).ptgt, amt: d.pm === 'total' && !ed ? Math.round(amt / nN(d) * 100) / 100 : amt }; LS('oneind_prop_cfg', JSON.stringify(C));
      let r;
      if (ed) r = await post({ action: 'update', id: ed.id, rcpt: d.rc, entry: { kind: 'buy', firm, amt, at, acct: d.name.trim() || ed.acct, note: d.note, ...cfg } });
      else { // names: "<name> #n" carrying on from the numbers this firm already has; one account with a fresh name keeps it plain
        const names = nNames(d, firm);
        // price total (J 10:08pm ET 14 Dec): split it across the accounts, the first one takes the leftover cent
        const each = d.pm === 'total' ? Math.floor(amt / names.length * 100) / 100 : amt, first = d.pm === 'total' ? Math.round((amt - each * (names.length - 1)) * 100) / 100 : amt;
        const E = names.map((acct, i) => ({ kind: 'buy', firm, amt: i ? each : first, at, acct, note: d.note, ...cfg }));
        r = await post(E.length > 1 ? { action: 'addmany', rcpt: d.rc || undefined, entries: E } : { action: 'add', rcpt: d.rc, entry: E[0] }); if (r && r.ok && S.ntpl && S.ntpl.length) S.addTpl = { firm, names, tpl: S.ntpl.slice() }; S.ntpl = []; }
      if (!r || !r.ok) { b.disabled = false; b.textContent = 'Try again'; return say(r && r.error === 'big' ? 'That receipt is too big.' : 'That didn\'t save. Try again.'); }
      if (!S.all) S.y = new Date(at).getFullYear(); S.edit = null; S.nd = null; S.pop = false; load(); };
  }
  function form() {
    const d = draft(), e = S.edit || {}, ed = !!e.id, k = d.kind, st = KIND[k][1] === 'st', fs = firms(), inList = fs.includes(d.firm);
    const open = accounts(S.entries).filter(a => !a.sample && a.firm === d.firm && (a.stage !== 'blown' || a.name === d.acct)), last = !st && lastAmt(d.firm, k);
    const n = k === 'buy' && !ed ? Math.max(1, Math.min(50, Math.floor(+d.cnt) || 1)) : Math.max(1, d.picks.length), amt = +d.amt || 0;
    const today = ymdL(Date.now()), yday = ymdL(Date.now() - 864e5);
    const sum = sumText(d);
    return `<form class="jr-card jr-form pt-af" autocomplete="off"><h3>${ed ? 'Edit entry' : 'Add entry'}</h3>
      <div class="pt-kt">${Object.keys(KIND).map(x => `<button type="button" data-k="${x}" class="${x === k ? 'on ' : ''}${KIND[x][1]}${x === 'golive' ? ' gl' : ''}"><i>${KI[x]}</i><span>${KSHORT[x]}</span></button>`).join('')}</div>
      <div class="pt-afg"><div class="pt-afr"><div class="pt-lab">Firm <button type="button" class="pt-fel" data-fe>edit list</button></div>
      <div class="pt-fch">${fs.map(f => `<button type="button" data-firm="${esc(f)}" class="${f === d.firm && !d.other ? 'on' : ''}" style="--fc:${fcol(f)}"><i class="pt-mono">${esc(mono(f))}</i><span>${esc(f)}</span>${(c => c ? `<small>${c} open</small>` : '')(accounts(S.entries).filter(a => !a.sample && a.firm === f && a.stage !== 'blown').length)}</button>`).join('')}<button type="button" data-fother class="${d.other || !inList ? 'on' : ''}">+ Other</button></div>
      ${d.other || !inList ? `<label>Firm name<input name="ofirm" maxlength="40" value="${inList ? '' : esc(d.firm)}" placeholder="e.g. Elite Trader Funding"></label>` : ''}</div><div class="pt-afl">
      ${k === 'buy' ? `<div class="jr-r2"><label>Account name<input name="acct" maxlength="40" placeholder="e.g. 50K" value="${esc(d.acct)}"></label>${ed ? '' : `<label>How many<span class="pt-step"><button type="button" data-cnt="-1">−</button><input name="cnt" type="number" min="1" max="50" value="${n}"><button type="button" data-cnt="1">+</button></span></label>`}</div>${n > 1 ? `<p class="note pt-hint">Named ${esc((d.acct || 'Account').trim())} #1, #2… (carrying on from the numbers you already have)</p>` : ''}`
      : `<div class="pt-lab">${ed ? 'Account' : 'Which account' + (k === 'payout' ? '' : 's')} <small>${ed ? '' : 'tap one or more'}</small></div>
        <div class="pt-ach">${open.length ? open.map(a => { const on = ed ? a.name === d.acct : d.picks.includes(a.name); return `<button type="button" data-acc="${esc(a.name)}" class="${on ? 'on' : ''}" style="--sc:${(STG.find(s => s[0] === a.stage) || [0, 0, '#93a093'])[2]}"><b>${esc(a.name)}</b><small>${a.stage}</small></button>`; }).join('') : `<p class="note">No open ${esc(d.firm)} accounts yet. Type a name below.</p>`}</div>
        <label class="pt-or">or type a name<input name="acct" maxlength="40" list="ptaccts" value="${esc(ed || !d.picks.length ? d.acct : '')}" placeholder="e.g. 50K #1"></label>`}
      ${st ? '' : `<div class="pt-lab">${k === 'buy' && !ed ? 'Price per account' : 'Amount'}</div><div class="pt-amt2"><span>$</span><input name="amt" type="number" step="0.01" min="0" inputmode="decimal" value="${d.amt}" placeholder="0.00">${last && +d.amt !== last ? `<button type="button" data-last="${last}">Last time ${money(last)}</button>` : ''}</div>`}
      <div class="pt-lab">Date</div><div class="pt-dch"><button type="button" data-day="${today}" class="${d.at === today ? 'on' : ''}">Today</button><button type="button" data-day="${yday}" class="${d.at === yday ? 'on' : ''}">Yesterday</button><input name="at" type="date" value="${d.at}"></div>
      <details class="pt-more"${d.note || e.rcpt || d.rc ? ' open' : ''}><summary>Note & receipt</summary>
        <label>Note<input name="note" maxlength="300" placeholder="optional" value="${esc(d.note)}"></label>
        <div class="pt-lab">Receipt <small>for your taxes · picture or PDF</small></div><div class="pt-rc"><label class="btn ghost sm pt-rcb"><input type="file" accept="image/*,application/pdf" hidden><span>${e.rcpt || d.rc ? 'Replace receipt' : '📎 Upload receipt'}</span></label><span class="pt-rcn">${d.rc ? '<small class="pos">✓ receipt added</small>' : d.rc === null ? '<small class="note">Receipt will be removed when you save.</small>' : e.rcpt && !e.sample ? '<button type="button" class="jr-x" data-rview>🧾 View</button>' : ''}</span></div></details>
      </div></div><p class="jr-err" hidden></p>
      <div class="pt-sum"><span>${esc(sum)}</span></div>
      <div class="jr-btns"><button class="btn" type="submit">${ed ? 'Save changes' : n > 1 ? `Add ${n}` : 'Add'}</button>${ed ? '<button type="button" class="btn ghost" data-cancel>Cancel</button>' + (e.rcpt ? '<small class="pt-keep2">🧾 Has a receipt, so it stays on your records</small>' : '<button type="button" class="btn ghost jr-del" data-del>Delete</button>') : ''}</div>
      <datalist id="ptaccts">${[...new Set(accounts(S.entries).filter(a => !a.sample && a.firm === d.firm).map(a => a.name))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></form>`;
  }
  function wireForm() {
    const f = root.querySelector('.pt-af:not(.pt-nf)'); if (!f) return; const d = draft(), val = n => (f.elements[n] ? f.elements[n].value : '');
    const grab = () => { ['acct', 'cnt', 'amt', 'at', 'note'].forEach(n => { if (f.elements[n]) d[n] = f.elements[n].value; }); if (f.elements.ofirm) d.firm = f.elements.ofirm.value.trim() || d.firm; };
    const redo = (keep) => { if (!keep) grab(); const box = f.parentNode; box.innerHTML = form(); wireForm(); };
    f.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { grab(); const was = d.kind; d.kind = b.dataset.k; S.kind = d.kind; if (KIND[d.kind][1] !== 'st' && !S.edit && (!+d.amt || +d.amt === lastAmt(d.firm, was))) d.amt = lastAmt(d.firm, d.kind) || ''; redo(true); });
    f.querySelectorAll('[data-firm]').forEach(b => b.onclick = () => { grab(); d.firm = b.dataset.firm; d.other = false; d.picks = []; d.acct = ''; if (!S.edit) d.amt = lastAmt(d.firm, d.kind) || ''; redo(true); });
    f.querySelector('[data-fother]').onclick = () => { d.other = true; d.picks = []; redo(); f.parentNode.querySelector('[name=ofirm]')?.focus(); };
    f.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { grab(); const a = b.dataset.acc; if (S.edit) d.acct = a; else { d.picks = d.picks.includes(a) ? d.picks.filter(x => x !== a) : [...d.picks, a]; d.acct = ''; } redo(true); });
    f.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { grab(); d.cnt = Math.max(1, Math.min(50, (Math.floor(+d.cnt) || 1) + +b.dataset.cnt)); redo(true); });
    f.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { grab(); d.at = b.dataset.day; redo(true); });
    f.querySelector('[data-last]')?.addEventListener('click', ev => { grab(); d.amt = ev.target.dataset.last; redo(true); });
    ['amt', 'cnt'].forEach(n => f.elements[n] && f.elements[n].addEventListener('input', () => { grab(); f.querySelector('.pt-sum span').textContent = sumText(d); if (!S.edit) f.querySelector('[type=submit]').textContent = dN(d) > 1 ? `Add ${dN(d)}` : 'Add'; }));
    f.elements.acct && f.elements.acct.addEventListener('input', () => { if (!S.edit && d.picks.length && f.elements.acct.value) { d.picks = []; f.querySelectorAll('[data-acc].on').forEach(x => x.classList.remove('on')); } });
    const rin = f.querySelector('.pt-rcb input'), rname = f.querySelector('.pt-rcn');
    rin.onchange = async () => { const file = rin.files[0]; if (!file) return; rname.innerHTML = '<small class="note">Adding…</small>';
      try { d.rc = /pdf$/i.test(file.type) ? await pdfUrl(file) : await shrink(file); rname.innerHTML = `<small class="pos">✓ ${esc(file.name.slice(0, 40))} added</small>`; }
      catch (x) { d.rc = undefined; rname.innerHTML = `<small class="neg">${x.message === 'big' ? 'That file is too big. Keep PDFs under 650 KB, or upload a picture.' : 'That file didn\'t work. Try a picture or a PDF.'}</small>`; } };
    f.querySelector('[data-rview]')?.addEventListener('click', () => openRc(S.edit.id));
    f.querySelector('[data-rdel]')?.addEventListener('click', () => { d.rc = null; rname.innerHTML = '<small class="note">Receipt will be removed when you save.</small>'; });
    f.querySelector('[data-cancel]')?.addEventListener('click', () => { S.edit = null; S.fd = null; draw(); });
    const del = f.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again'; return; } await post({ action: 'delete', id: S.edit.id }); S.edit = null; S.fd = null; load(); };
    f.onsubmit = async ev => { ev.preventDefault(); grab(); const er = f.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
      const kind = d.kind, firm = (f.elements.ofirm ? val('ofirm').trim() : d.firm), st = KIND[kind][1] === 'st', amt = st ? 0 : +d.amt, at = new Date(d.at + 'T12:00').getTime(), ed = S.edit && !S.edit.sample ? S.edit : null;
      if (!firm) return say('Pick or type the firm.'); if (!st && !(amt > 0)) return say('Add the amount.'); if (!at) return say('Pick the date.');
      const names = kind === 'buy' || ed ? [] : d.picks.length ? d.picks : [d.acct.trim()];
      const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Saving…'; LS('oneind_prop_firm', firm); S.firm = firm;
      const cnt = kind === 'buy' && !ed ? Math.max(1, Math.min(50, Math.floor(+d.cnt) || 1)) : 1; let r;
      if (cnt > 1) { // bulk buy (J 9:09pm ET 14 Dec): one purchase per account, named "<name> #n" after the ones you already have
        const base = d.acct.trim() || 'Account', re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' #(\\d+)$');
        let start = Math.max(0, ...S.entries.filter(x => !x.sample && x.firm === firm).map(x => +((String(x.acct || '').match(re) || [])[1] || 0)));
        r = await post({ action: 'addmany', rcpt: d.rc || undefined, entries: Array.from({ length: cnt }, () => ({ kind, firm, amt, at, acct: `${base} #${++start}`, note: d.note })) });
      } else if (names.length > 1) r = await post({ action: 'addmany', rcpt: d.rc || undefined, entries: names.map(acct => ({ kind, firm, amt, at, acct, note: d.note })) });
      else r = await post({ action: ed ? 'update' : 'add', id: ed && ed.id, rcpt: d.rc, entry: { kind, firm, amt, at, acct: ed || kind === 'buy' ? d.acct.trim() : names[0], note: d.note } });
      if (!r || !r.ok) { b.disabled = false; b.textContent = 'Add'; return say(r && r.error === 'big' ? 'That receipt is too big.' : 'That didn\'t save. Try again.'); }
      if (!S.all) S.y = new Date(at).getFullYear(); S.edit = null; S.fd = null; S.pop = false; load(); };
  }
  function wire() {
    root.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { if (b.dataset.y === 'all') S.all = true; else { S.all = false; S.y = +b.dataset.y; } draw(); });
    root.querySelector('[data-rate]').onchange = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= 70) LS('oneind_prop_tax', String(v)); draw(); };
    root.querySelectorAll('[data-qp]').forEach(c => c.onchange = () => { const q = +c.dataset.qp, p = qPaid().filter(x => x !== q); if (c.checked) p.push(q); LS(qKey(), JSON.stringify(p)); draw(); });
    root.querySelector('[data-print]').onclick = () => { document.body.classList.add('pt-print'); const done = () => { document.body.classList.remove('pt-print'); removeEventListener('afterprint', done); }; addEventListener('afterprint', done); window.print(); setTimeout(done, 1500); };
    root.querySelector('[data-demo]')?.addEventListener('click', () => { if (S.sample === 'demo') { S.entries = S._real || []; S._real = null; S.sample = false; LS('oneind_prop_demo', '0'); } else if (!S.sample) { S._real = S.entries; S.sample = 'demo'; S.entries = sample(); LS('oneind_prop_demo', null); } S.pop = false; S.fe = false; S.feIn = false; S.edit = null; S.act = null; S.hedit = null; S.fpop = null; draw(); }); // J 9:47pm ET 16 Dec "put a sampler in the prop area"
    root.querySelectorAll('[data-new]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const was = S.pop || S.fe || S.edit; S.edit = null; S.fe = false; S.nd = null; setPanel(!was); });
    root.querySelectorAll('[data-ddx]').forEach(b => b.onclick = ev => { ev.stopPropagation(); setPanel(false); });
    if (!S.ddDoc) { S.ddDoc = 1; const shut = () => { S.fe = false; S.edit = null; S.nd = null; setPanel(false); }; // outside click / Esc closes the New account panel
      document.addEventListener('click', e => { if (!(S.pop || S.fe || S.edit) || !e.target.isConnected) return; if (e.target.closest('.pt-ndd, [data-new], .ab-p, .ab-b')) return; shut(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && (S.pop || S.fe || S.edit)) shut(); }); }
    root.querySelector('[data-csv]')?.addEventListener('click', csv);
    const wireFp = () => { const fp = root.querySelector('.pt-fpop'); if (!fp) return; fp.querySelector('[data-fpx]').onclick = () => setFp(null);
      fp.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('[data-rc]') || (S.sample && S.sample !== 'demo')) return; const id = isNaN(+tr.dataset.id) ? tr.dataset.id : +tr.dataset.id; S.hedit = S.hedit === id ? null : id; draw(); }); wireHe(fp);
      fp.querySelectorAll('[data-rc]').forEach(x => x.onclick = ev => { ev.stopPropagation(); openRc(x.dataset.rc); }); };
    // open / close in place: no redraw, no jolt
    const setFp = n => { S.fpop = n; S.hedit = null; root.querySelector('.pt-fpop')?.remove(); root.querySelectorAll('.pt-firm[data-fpk]').forEach(f => f.classList.toggle('on', f.dataset.fpk === n)); root.querySelector('.pt-byf')?.classList.toggle('pt-fopen', !!n); if (n) { const g = root.querySelector('.pt-firms'); if (g) { g.insertAdjacentHTML('afterend', fpop(n)); wireFp(); } } fitIns(); };
    const wireBf = () => { root.querySelectorAll('.pt-firm[data-fpk]').forEach(f => f.onclick = () => setFp(S.fpop === f.dataset.fpk ? null : f.dataset.fpk)); wireFp();
      const pn = root.querySelector('.pt-insp[data-ip=firms]'); if (!pn) return;
      const setBf = ch => { const v = Object.assign(BF(), ch); LS('oneind_prop_bf', JSON.stringify(v)); if (S.fpop) S.fpop = null; pn.innerHTML = firmCards(null, accounts(S.entries)); wireFe(); wireBf(); fitIns(); };
      pn.querySelectorAll('[data-bfm]').forEach(b => b.onclick = () => setBf({ m: b.dataset.bfm }));
      const q = (k, f) => { const x = pn.querySelector(k); if (x) x.onchange = () => setBf(f(x.value)); };
      q('[data-bfy]', v => ({ y: +v })); q('[data-bfmo]', v => ({ mo: v })); q('[data-bfa]', v => ({ a: v })); q('[data-bfb]', v => ({ b: v })); };
    wireBf();
    { const ep = root.querySelector('.pt-insp[data-ip=ents]'); if (ep) { ep.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('[data-rc]') || (S.sample && S.sample !== 'demo')) return; const id = isNaN(+tr.dataset.id) ? tr.dataset.id : +tr.dataset.id; S.hedit = S.hedit === id ? null : id; draw(); }); wireHe(ep); } }
    root.querySelectorAll('[data-iv]').forEach(b => b.onclick = () => { const k = b.dataset.iv; LS('oneind_prop_view', k); root.querySelectorAll('[data-iv]').forEach(x => x.classList.toggle('on', x === b)); root.querySelectorAll('.pt-insp').forEach(x => { x.hidden = x.dataset.ip !== k; }); fitIns(); });
    fitIns(); if (!root.__fiR) { root.__fiR = 1; let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fitIns, 120); }); }
    // Danger zone / Payouts rows: jump to that account's card (and open its Funded / Payout panel when it's ready)
    root.querySelectorAll('[data-goto]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const k = b.dataset.goto, w = b.dataset.gw;
      const go = () => { const c = [...root.querySelectorAll('.pt-ac2')].find(x => x.dataset.ak === k); if (!c) return; const sg = c.closest('details'); if (sg && !sg.open) sg.open = true;
        c.scrollIntoView({ block: 'center', behavior: 'instant' }); c.classList.remove('pt-flash'); void c.offsetWidth; c.classList.add('pt-flash'); };
      if (w && (!S.sample || S.sample === 'demo')) { S.act = { k, w }; S.bulk = null; const f = folded(), a = accounts(S.entries).find(x => x.key === k); if (a && f.includes(a.stage)) LS('oneind_prop_fold', JSON.stringify(f.filter(x => x !== a.stage))); draw(); setTimeout(go, 200); } else go(); });
    const evenFT = () => { const c = [...root.querySelectorAll('.pt-ft2 .pt-more2in>*')]; c.forEach(x => x.style.minHeight = ''); if (c.length === 2 && c.every(x => x.offsetHeight) && c[0].getBoundingClientRect().top === c[1].getBoundingClientRect().top) { const h = Math.max(...c.map(x => x.offsetHeight)); c.forEach(x => x.style.minHeight = h + 'px'); } }; evenFT(); requestAnimationFrame(evenFT);
    root.querySelectorAll('[data-sec]').forEach(d => { d.ontoggle = () => { const pr = { firms: 'timeline', timeline: 'firms' }[d.dataset.sec], o = pr && root.querySelector(`[data-sec="${pr}"]`); if (o && o.open !== d.open) o.open = d.open; /* By firm + timeline open and close as a pair (J 12:23am ET 15 Dec) */ evenFT(); LS('oneind_prop_secs', [...root.querySelectorAll('[data-sec][open]')].map(x => x.dataset.sec).join(',')); }; });
    { const rp = root.querySelector('[data-rep]'), A = accounts(S.entries); if (rp) { rp.ontoggle = () => { S.repOpen = rp.open; };
      rp.querySelectorAll('[data-rep-p]').forEach(b => b.onclick = () => { S.rp = b.dataset.repP === 'all' ? 'all' : +b.dataset.repP; S.repOpen = true; draw(); });
      const rf = rp.querySelector('[data-rep-f]'); if (rf) rf.onchange = () => { S.rf = rf.value; S.repOpen = true; draw(); };
      rp.querySelector('[data-rep-csv]').onclick = () => repCsv(A);
      rp.querySelector('[data-rep-print]').onclick = () => { document.body.classList.add('pt-print2'); const done = () => { document.body.classList.remove('pt-print2'); removeEventListener('afterprint', done); }; addEventListener('afterprint', done); window.print(); setTimeout(done, 1500); }; } }
    root.querySelectorAll('[data-trash]').forEach(b => b.addEventListener('click', () => TR.open((b.closest('.jr-card') || root).querySelector('.tr-box'), '/api/props', x => `${esc(fd(x.at))} · ${esc(x.firm)}${x.acct ? ' ' + esc(x.acct) : ''} · ${KIND[x.kind] ? KIND[x.kind][0] : ''}${x.amt ? ' ' + money(x.amt) : ''}`, load)));
    root.querySelectorAll('[data-rc]').forEach(x => x.onclick = ev => { ev.stopPropagation(); openRc(x.dataset.rc); });
    root.querySelector('[data-all]')?.addEventListener('click', () => { S.all = !S.all; draw(); });
    root.querySelectorAll('.pt-hist').forEach(d => d.addEventListener('toggle', () => { S.hopen = S.hopen || new Set(); d.open ? S.hopen.add(d.dataset.hk) : S.hopen.delete(d.dataset.hk); }));
    wireAcct(); wireEnt();
  }
  // receipts: pictures are shrunk to a JPEG in the browser, PDFs kept as they are (up to ~650 KB)
  const shrink = file => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); const sc = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    let q = .85, d = c.toDataURL('image/jpeg', q); while (d.length > 850000 && q > .35) { q -= .1; d = c.toDataURL('image/jpeg', q); } d.length > 890000 ? no(new Error('big')) : ok(d); }; im.onerror = () => no(new Error('bad')); im.src = u; });
  const pdfUrl = file => new Promise((ok, no) => { if (file.size > 660000) return no(new Error('big')); const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^;]*;/, 'data:application/pdf;')); r.onerror = () => no(new Error('bad')); r.readAsDataURL(file); });
  async function openRc(id) { const w = window.open('', '_blank'); let r; try { r = await (await fetch('/api/props?rcpt=' + encodeURIComponent(id), { credentials: 'same-origin' })).json(); } catch { r = null; }
    if (!r || !r.rcpt) { if (w) w.close(); return; } const bin = atob(r.rcpt.split(',')[1]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([a], { type: r.rcpt.slice(5, r.rcpt.indexOf(';')) })); if (w) w.location = url; else location.href = url; setTimeout(() => URL.revokeObjectURL(url), 60000); }
  /* sample mode: every save changes the made-up entries in memory only; turning the sample off and on starts fresh */
  function demoPost(b) { const E = S.entries; S._dn = (S._dn || 0) + 1;
    if (b.action === 'addmany') (b.entries || []).forEach((e, i) => { E.push({ ...e, amt: +e.amt || 0, at: +e.at || Date.now(), id: 'd' + S._dn + '_' + i, sample: 1 });
      // sample progress numbers live on the buy entry: a payout / Funded restarts the payout count, a reset restarts the eval (J 11:51pm ET 16 Dec "payout on the sample didn't go back to locked")
      const by = E.filter(x => x.kind === 'buy' && x.firm === e.firm && (x.acct || '') === (e.acct || '')).pop(); if (!by) return;
      if (e.kind === 'payout' || (e.kind === 'pass' && e.note !== 'new payout target')) by.sfp = 0; else if (e.kind === 'reset') by.spnl = 0;
      else if (e.kind === 'adj') { const fu = E.some(x => x.kind === 'pass' && x.firm === e.firm && (x.acct || '') === (e.acct || '')) || by.start === 'funded'; if (fu) by.sfp = (+by.sfp || 0) + (+e.pl || 0); else by.spnl = (+by.spnl || 0) + (+e.pl || 0); } });
    else if (b.action === 'update') { const i = E.findIndex(x => String(x.id) === String(b.id)); if (i >= 0) E[i] = { ...E[i], ...(b.entry || {}), id: E[i].id, sample: 1 }; }
    else if (b.action === 'delete') { const i = E.findIndex(x => String(x.id) === String(b.id)); if (i >= 0) E.splice(i, 1); }
    else if (b.action === 'renamefirm') E.forEach(x => { if (x.firm === b.from) x.firm = b.to; });
    return { ok: true, sample: true }; }
  async function post(b) { if (S.sample === 'demo') return demoPost(b); try { return await (await fetch('/api/props', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json(); } catch { return null; } }
  // ALL ACCOUNTS REPORT (J 11:27pm ET 14 Dec): every account ever, blown ones too, folded at the bottom. Totals, receipts, CSV, print.
  // report has its own period (All years or one year) and firm pick (J 8:48pm ET 16 Dec)
  const repP = () => S.rp != null ? S.rp : S.all ? 'all' : S.y, repLbl = () => { const p = repP(); return (p === 'all' ? 'all years' : p) + (S.rf ? ' · ' + S.rf : ''); };
  const repRows = accs => { const p = repP(), inP = e => p === 'all' || new Date(e.at).getFullYear() === +p;
    return accs.map(a => { if (S.rf && a.firm !== S.rf) return null; const E = a.ents.filter(inP); if (!E.length) return null;
      const spent = E.filter(isCost).reduce((t, e) => t + (+e.amt || 0), 0), paid = E.filter(isIn).reduce((t, e) => t + (+e.amt || 0), 0);
      return { a, spent, paid, net: paid - spent, rc: E.filter(e => e.rcpt), n: E.length }; }).filter(Boolean)
      .sort((x, y) => x.a.firm.localeCompare(y.a.firm) || x.a.start - y.a.start); };
  const STL = { eval: 'Eval', funded: 'Funded', live: 'Live', blown: 'Blown' };
  function report(accs) {
    const R = repRows(accs), T = R.reduce((t, r) => ({ spent: t.spent + r.spent, paid: t.paid + r.paid, rc: t.rc + r.rc.length }), { spent: 0, paid: 0, rc: 0 }), p = repP();
    const ys = [...new Set(S.entries.map(e => new Date(e.at).getFullYear()))].sort((a, b) => b - a), fs = [...new Set(accs.map(a => a.firm))].sort();
    const dt = ms => ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }) : '–';
    return `<details class="pt-rep jr-card" data-rep open><summary><b>All accounts report</b><span>${R.length} account${R.length === 1 ? '' : 's'} · ${esc(String(repLbl()))} · net ${money(T.paid - T.spent, true)} · ${T.rc} receipt${T.rc === 1 ? '' : 's'}</span><i class="pt-car">▾</i></summary>
      <div class="pt-reph"><span class="pt-seg3"><button type="button" data-rep-p="all" class="${p === 'all' ? 'on' : ''}">All years</button>${ys.map(y => `<button type="button" data-rep-p="${y}" class="${+p === y ? 'on' : ''}">${y}</button>`).join('')}</span><select class="pt-repf" data-rep-f aria-label="Firm"><option value="">All firms</option>${fs.map(f => `<option${f === S.rf ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select><span class="sp"></span>
        <button type="button" class="btn ghost sm" data-rep-csv>Export report (CSV)</button><button type="button" class="btn ghost sm" data-rep-print>Print / save PDF</button></div>
      <div class="pt-repw"><table class="pt-rept"><thead><tr><th>Firm</th><th>Account</th><th>Size</th><th>Type</th><th>Status</th><th>Bought</th><th>Ended</th><th class="r">Spent</th><th class="r">Paid out</th><th class="r">Net</th><th>Receipts</th></tr></thead><tbody>
        ${R.map(r => { const a = r.a; return `<tr class="${a.stage === 'blown' ? 'dead' : ''}"><td><i class="pt-mono" style="--fc:${fcol(a.firm)}">${esc(mono(a.firm))}</i> ${esc(a.firm)}</td><td>${esc(a.name)}</td><td>${a.size ? kfmt(a.size) : '–'}</td><td>${a.direct ? 'Straight to funded' : 'Eval'}</td><td><b class="pt-stt" style="--sc:${a.stage === 'blown' ? '#ff4d5e' : (STG.find(g => g[0] === a.stage) || [])[2] || '#93a093'}">${STL[a.stage] || ''}</b></td><td>${dt(a.start)}</td><td>${a.end ? dt(a.end) : '–'}</td><td class="r neg">${r.spent ? money(-r.spent) : '–'}</td><td class="r pos">${r.paid ? money(r.paid) : '–'}</td><td class="r ${r.net >= 0 ? 'pos' : 'neg'}"><b>${money(r.net, true)}</b></td><td class="pt-rrc">${r.rc.length ? r.rc.map(e => `<button type="button" class="pt-ri" data-rc="${e.id}" title="${esc(KSHORT[e.kind] || '')} · ${dt(e.at)} · ${money(e.amt || 0)}">🧾</button>`).join('') : '<small>none</small>'}</td></tr>`; }).join('') || '<tr><td colspan="11" class="note">No accounts in this period.</td></tr>'}
        </tbody><tfoot><tr><td colspan="7"><b>Total · ${R.length} account${R.length === 1 ? '' : 's'}</b></td><td class="r neg"><b>${money(-T.spent)}</b></td><td class="r pos"><b>${money(T.paid)}</b></td><td class="r ${T.paid - T.spent >= 0 ? 'pos' : 'neg'}"><b>${money(T.paid - T.spent, true)}</b></td><td><b>${T.rc}</b> on file</td></tr></tfoot></table></div>
      <p class="note">Every account you've logged, blown ones included. Spent = purchase, resets, activation and monthly fees. Tap a 🧾 to open that receipt. Not tax advice.</p></details>`;
  }
  function repCsv(accs) {
    const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, d = ms => ms ? new Date(ms).toISOString().slice(0, 10) : '';
    const R = repRows(accs), T = R.reduce((t, r) => ({ spent: t.spent + r.spent, paid: t.paid + r.paid, rc: t.rc + r.rc.length }), { spent: 0, paid: 0, rc: 0 });
    const rows = [['Firm', 'Account', 'Size', 'Type', 'Status', 'Bought', 'Ended', 'Spent', 'Paid out', 'Net', 'Receipts on file', 'Entries']]
      .concat(R.map(r => [r.a.firm, r.a.name, r.a.size || '', r.a.direct ? 'Straight to funded' : 'Eval', STL[r.a.stage] || '', d(r.a.start), d(r.a.end), r.spent.toFixed(2), r.paid.toFixed(2), r.net.toFixed(2), r.rc.length, r.n]))
      .concat([['TOTAL', R.length + ' accounts', '', '', '', '', '', T.spent.toFixed(2), T.paid.toFixed(2), (T.paid - T.spent).toFixed(2), T.rc, '']]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = `prop-accounts-report-${String(repLbl()).replace(/[^\w]+/g, '-')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function csv() {
    const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Date', 'Firm', 'Account', 'Type', 'Amount', 'In/Out', 'Note']].concat(S.entries.slice().sort((a, b) => a.at - b.at).map(e => [new Date(e.at).toISOString().slice(0, 10), e.firm, e.acct, KIND[e.kind][0], isSt(e) ? '' : e.amt, isIn(e) ? 'In' : isSt(e) ? '' : 'Out', e.note]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'prop-tracker.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // TUTORIAL (J 2:28am ET 15 Dec): sample accounts while the website tour runs; your own come back after
  if (window.__ptTour) removeEventListener('tourdemo', window.__ptTour);
  window.__ptTour = () => { if (!S.entries) return; if (window.__tourDemo && !S.sample) { S._real = S.entries; S.sample = 'tour'; S.entries = sample(); draw(); }
    else if (!window.__tourDemo && S.sample === 'tour') { S.entries = S._real || []; S._real = null; S.sample = false; draw(); } };
  addEventListener('tourdemo', window.__ptTour);
  AP.pull().then(load);
}
