// Members zone TOOLS tab (J 6:14pm ET 15 Dec; open to every tier): position size, risk / reward, prop drawdown room,
// points-ticks-dollars, and the contract table. All of it is worked out in the browser; the numbers a member types
// are saved on their account (acct-prefs, key oneind_jr_tools) so they are there next time.
import * as P from '/assets/acct-prefs.js?v=2';

// ticker: [$ per point, tick size, name]
const C = { ES: [50, .25, 'S&P 500'], MES: [5, .25, 'Micro S&P 500'], NQ: [20, .25, 'Nasdaq 100'], MNQ: [2, .25, 'Micro Nasdaq'], YM: [5, 1, 'Dow'], MYM: [.5, 1, 'Micro Dow'],
  RTY: [50, .1, 'Russell 2000'], M2K: [5, .1, 'Micro Russell'], GC: [100, .1, 'Gold'], MGC: [10, .1, 'Micro gold'], CL: [1000, .01, 'Crude oil'], MCL: [100, .01, 'Micro crude'] };
const PAIR = { ES: 'MES', NQ: 'MNQ', YM: 'MYM', RTY: 'M2K', GC: 'MGC', CL: 'MCL' };
const DEF = { acct: 50000, rmode: 'pct', rv: 1, sym: 'MES', stop: 10, rsym: 'MES', e: 7082.75, s: 7072.75, t: 7108, q: 1, psize: 50000, pdd: 2500, ptype: 'eod', ppeak: '', pbal: '', pstop: 10, psym: 'MES', csym: 'MES', cq: 1, cpts: 10 };
const KEY = 'oneind_jr_tools';
const $ = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0, minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0 });
const N = (n, d = 2) => (+n).toLocaleString('en-US', { maximumFractionDigits: d });
const num = v => { const n = parseFloat(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : NaN; };

export async function mount(el) {
  await P.pull();
  let S = { ...DEF }; try { S = { ...DEF, ...JSON.parse(P.get(KEY) || '{}') }; } catch { /* defaults */ }
  for (const k of ['sym', 'rsym', 'psym', 'csym']) if (!C[S[k]]) S[k] = 'MES';
  const save = () => P.set(KEY, JSON.stringify(S));
  const sel = k => `<select data-k="${k}" aria-label="Ticker">${Object.keys(C).map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
  const inp = (k, lab, pre, ph) => `<label class="tl-f"><span>${lab}</span><span class="tl-in">${pre ? `<i>${pre}</i>` : ''}<input data-k="${k}" inputmode="decimal" autocomplete="off" value="${S[k] === '' || S[k] == null ? '' : S[k]}" placeholder="${ph || ''}"></span></label>`;
  const seg = (k, opts) => `<span class="tl-seg hmseg" data-seg="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;

  el.innerHTML = `<div class="tl">
    <div class="tl-head"><h2>Tools</h2><p>Quick maths for the trade in front of you. Your numbers save on your account.</p></div>
    <div class="tl-grid">
      <section class="tl-card" data-c="size"><h3><b>01</b> Position size</h3><p class="tl-sub">How many contracts fit the risk you picked.</p>
        <div class="tl-row">${inp('acct', 'Account size', '$')}<label class="tl-f"><span>Risk per trade ${seg('rmode', [['pct', '%'], ['usd', '$']])}</span><span class="tl-in"><input data-k="rv" inputmode="decimal" autocomplete="off" value="${S.rv}"></span></label></div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('sym')}</label>${inp('stop', 'Stop (points)')}</div>
        <div class="tl-out" data-o="size"></div></section>
      <section class="tl-card" data-c="rr"><h3><b>02</b> Risk and reward</h3><p class="tl-sub">What the trade risks, what it can make, and the win rate it needs.</p>
        <div class="tl-row3">${inp('e', 'Entry', '', '7082.75')}${inp('s', 'Stop', '', '7072.75')}${inp('t', 'Target', '', '7108')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('rsym')}</label>${inp('q', 'Contracts')}</div>
        <div class="tl-out" data-o="rr"></div></section>
      <section class="tl-card" data-c="prop"><h3><b>03</b> Prop drawdown room</h3><p class="tl-sub">How far you are from the limit, and how big you can trade.</p>
        <div class="tl-row">${inp('psize', 'Account size', '$')}${inp('pdd', 'Drawdown', '$')}</div>
        <label class="tl-f"><span>Drawdown type</span>${seg('ptype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
        <div class="tl-row">${inp('pbal', 'Balance now', '$', 'same as size')}${inp('ppeak', 'Highest balance', '$', 'same as now')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('psym')}</label>${inp('pstop', 'Stop (points)')}</div>
        <div class="tl-out" data-o="prop"></div></section>
      <section class="tl-card" data-c="conv"><h3><b>04</b> Points, ticks and dollars</h3><p class="tl-sub">Type in any one box and the other two follow.</p>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('csym')}</label>${inp('cq', 'Contracts')}</div>
        <div class="tl-row3"><label class="tl-f"><span>Points</span><span class="tl-in"><input data-cv="pts" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Ticks</span><span class="tl-in"><input data-cv="ticks" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Dollars</span><span class="tl-in"><i>$</i><input data-cv="usd" inputmode="decimal" autocomplete="off"></span></label></div>
        <div class="tl-out" data-o="conv"></div></section>
      <section class="tl-card tl-wide"><h3><b>05</b> Contract table</h3><p class="tl-sub">What one point and one tick are worth on each contract.</p>
        <div class="tl-tblw"><table class="tl-tbl"><thead><tr><th>Ticker</th><th>Market</th><th>1 point</th><th>Tick size</th><th>1 tick</th><th>10 points</th></tr></thead><tbody>${Object.entries(C).map(([s, [pv, tk, nm]]) => `<tr><td><b>${s}</b></td><td>${nm}</td><td>${$(pv)}</td><td>${tk}</td><td>${$(pv * tk)}</td><td>${$(pv * 10)}</td></tr>`).join('')}</tbody></table></div></section>
    </div>
    <p class="note tl-note">Maths only, not advice. Fees and slippage are not counted. Always check a prop firm's own rules for how its drawdown moves.</p></div>`;

  const O = k => el.querySelector(`[data-o="${k}"]`);
  const big = (v, lab, cls) => `<div class="tl-big ${cls || ''}"><b>${v}</b><span>${lab}</span></div>`;
  const kv = (k, v, cls) => `<div class="tl-kv"><span>${k}</span><b class="${cls || ''}">${v}</b></div>`;
  const hint = t => `<p class="tl-hint">${t}</p>`;

  function size() {
    const acct = num(S.acct), rv = num(S.rv), stop = num(S.stop), [pv] = C[S.sym];
    const risk = S.rmode === 'pct' ? acct * rv / 100 : rv;
    if (!(risk > 0) || !(stop > 0)) return O('size').innerHTML = hint('Type your risk and your stop.');
    const per = stop * pv, n = Math.floor(risk / per + 1e-9);
    const mic = PAIR[S.sym], other = mic || Object.keys(PAIR).find(k => PAIR[k] === S.sym), per2 = stop * C[other][0], n2 = Math.floor(risk / per2 + 1e-9);
    O('size').innerHTML = `<div class="tl-bigs">${big(n, `${S.sym} contract${n === 1 ? '' : 's'}`, n ? 'g' : 'r')}${big($(n * per), 'at risk if the stop hits', '')}</div>
      ${kv('Risk you picked', $(risk) + (S.rmode === 'pct' && acct > 0 ? '' : acct > 0 ? ` · ${N(risk / acct * 100)}% of the account` : ''))}${kv(`One ${S.sym} with a ${N(stop)} point stop`, $(per))}${kv(`Same risk in ${other}`, `${n2} contract${n2 === 1 ? '' : 's'} · ${$(n2 * per2)}`)}
      ${n ? '' : hint(mic ? `One ${S.sym} risks more than you picked. Use ${mic}: ${n2} contract${n2 === 1 ? '' : 's'}.` : `One ${S.sym} risks more than you picked. Tighten the stop or raise the risk.`)}`;
  }
  function rr() {
    const e = num(S.e), s = num(S.s), t = num(S.t), q = num(S.q) > 0 ? num(S.q) : 1, [pv] = C[S.rsym];
    if (!Number.isFinite(e) || !Number.isFinite(s) || e === s) return O('rr').innerHTML = hint('Type an entry and a stop. Add a target to see the reward.');
    const long = s < e, rp = Math.abs(e - s), risk = rp * pv * q, has = Number.isFinite(t), wp = has ? (t - e) * (long ? 1 : -1) : NaN;
    if (has && !(wp > 0)) return O('rr').innerHTML = `<div class="tl-bigs">${big(long ? 'LONG' : 'SHORT', 'from the entry and stop', long ? 'g' : 'r')}</div>` + hint(`For a ${long ? 'long' : 'short'}, the target has to be ${long ? 'above' : 'below'} the entry.`);
    const R = has ? wp / rp : NaN, be = has ? 100 / (1 + R) : NaN, w = has ? Math.max(8, Math.min(92, 100 * rp / (rp + wp))) : 100;
    O('rr').innerHTML = `<div class="tl-bigs">${big(long ? 'LONG' : 'SHORT', 'from the entry and stop', long ? 'g' : 'r')}${has ? big(N(R) + 'R', 'reward for each 1 risked', R >= 2 ? 'g' : R >= 1 ? '' : 'r') : ''}</div>
      <div class="tl-bar"><i style="width:${w}%"></i>${has ? `<u style="width:${100 - w}%"></u>` : ''}</div>
      ${kv('Risk', `${N(rp)} pts · ${$(-risk)}`, 'r')}${has ? kv('Reward', `${N(wp)} pts · +${$(wp * pv * q)}`, 'g') + kv('Win rate to break even', N(be, 0) + '%') + kv('1R, 2R, 3R sit at', [1, 2, 3].map(k => N(e + (long ? 1 : -1) * rp * k)).join(' · ')) : kv('1R, 2R, 3R sit at', [1, 2, 3].map(k => N(e + (long ? 1 : -1) * rp * k)).join(' · '))}`;
  }
  function prop() {
    const size = num(S.psize), dd = num(S.pdd), bal = Number.isFinite(num(S.pbal)) ? num(S.pbal) : size, peak = Math.max(bal, Number.isFinite(num(S.ppeak)) ? num(S.ppeak) : bal, size);
    if (!(size > 0) || !(dd > 0)) return O('prop').innerHTML = hint('Type the account size and its drawdown.');
    // static: the limit never moves. EOD / intraday: it follows your highest balance up, and stops at the starting size.
    const limit = S.ptype === 'static' ? size - dd : Math.min(size, peak - dd), room = bal - limit, pct = Math.max(0, Math.min(100, room / dd * 100));
    const stop = num(S.pstop), [pv] = C[S.psym], per = stop > 0 ? stop * pv : NaN;
    const rows = Number.isFinite(per) && room > 0 ? [1, 2, 3, 5].map(k => { const n = Math.floor(room / k / per + 1e-9); return kv(`Survive ${k} full stop${k > 1 ? 's' : ''} in a row`, n ? `up to ${n} ${S.psym}` : 'too big, even 1', n ? '' : 'r'); }).join('') : '';
    O('prop').innerHTML = `<div class="tl-bigs">${big($(room), room > 0 ? 'room before the limit' : 'past the limit', room <= 0 ? 'r' : pct < 35 ? 'a' : 'g')}${big($(limit), 'the account ends at', '')}</div>
      <div class="tl-bar tl-room"><i class="${pct < 35 ? 'low' : ''}" style="width:${pct}%"></i></div>
      ${kv('Room left', N(pct, 0) + '% of the drawdown')}${rows}
      ${hint(S.ptype === 'static' ? 'Static: the limit stays where it started.' : S.ptype === 'eod' ? 'EOD: the limit follows your best end-of-day balance up, and stops at the starting size.' : 'Intraday: the limit follows your best balance during the day, open profit included at most firms.')}`;
  }
  const cv = k => el.querySelector(`[data-cv="${k}"]`);
  function conv(from) {
    const [pv, tk] = C[S.csym], q = num(S.cq) > 0 ? num(S.cq) : 1;
    let pts = from === 'ticks' ? num(cv('ticks').value) * tk : from === 'usd' ? num(cv('usd').value) / pv / q : from === 'pts' ? num(cv('pts').value) : num(S.cpts);
    if (!Number.isFinite(pts)) { for (const k of ['pts', 'ticks', 'usd']) if (k !== from) cv(k).value = ''; return O('conv').innerHTML = hint('Type a number in any box.'); }
    S.cpts = +pts.toFixed(4);
    if (from !== 'pts') cv('pts').value = +pts.toFixed(4); if (from !== 'ticks') cv('ticks').value = +(pts / tk).toFixed(2); if (from !== 'usd') cv('usd').value = +(pts * pv * q).toFixed(2);
    O('conv').innerHTML = `<div class="tl-bigs">${big($(pts * pv * q), `${N(pts)} points × ${N(q)} ${S.csym}`, 'g')}${big(N(pts / tk, 0), 'ticks', '')}</div>` + kv(`1 point on ${S.csym}`, $(pv)) + kv(`1 tick (${tk}) on ${S.csym}`, $(pv * tk))
      + `<div class="tl-quick"><span>Quick look · ${N(q)} ${S.csym}</span>${[2, 5, 10, 20, 50, 100].map(k => `<div><b>${k} pts</b><i>${$(k * pv * q)}</i></div>`).join('')}</div>`;
  }
  const all = () => { size(); rr(); prop(); };
  all(); conv();

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cv) { conv(t.dataset.cv); save(); return; }
    const k = t.dataset.k; if (!k) return;
    S[k] = t.tagName === 'SELECT' ? t.value : t.value.trim();
    save(); if (k === 'csym' || k === 'cq') conv(); else all();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-seg] button'); if (!b) return;
    const g = b.parentNode; S[g.dataset.seg] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    save(); all();
  });
}
