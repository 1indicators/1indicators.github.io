// Members zone TOOLS tab (J 6:14pm ET 15 Dec; open to every tier): position size, risk / reward, prop drawdown room,
// points-ticks-dollars, and the contract table. All of it is worked out in the browser; the numbers a member types
// are saved on their account (acct-prefs, key oneind_jr_tools) so they are there next time.
import * as P from '/assets/acct-prefs.js?v=2';

// ticker: [$ per point, tick size, name]
const C = { ES: [50, .25, 'S&P 500'], MES: [5, .25, 'Micro S&P 500'], NQ: [20, .25, 'Nasdaq 100'], MNQ: [2, .25, 'Micro Nasdaq'], YM: [5, 1, 'Dow'], MYM: [.5, 1, 'Micro Dow'],
  RTY: [50, .1, 'Russell 2000'], M2K: [5, .1, 'Micro Russell'], GC: [100, .1, 'Gold'], MGC: [10, .1, 'Micro gold'], CL: [1000, .01, 'Crude oil'], MCL: [100, .01, 'Micro crude'] };
const PAIR = { ES: 'MES', NQ: 'MNQ', YM: 'MYM', RTY: 'M2K', GC: 'MGC', CL: 'MCL' };
const DEF = { plname: 'My 50K plan', plsize: 50000, pldd: 2500, pltype: 'eod', pltgt: 3000, pldaily: 1000, plmode: 'n', pln: 10, plrisk: 250, plr: 2, plwr: 50, placc: 1, plsyms: ['MES', 'MNQ'], plqty: {}, plstops: { ES: 10, MES: 10, NQ: 30, MNQ: 30, YM: 60, MYM: 60, RTY: 8, M2K: 8, GC: 8, MGC: 8, CL: .3, MCL: .3 },
  acct: 50000, rmode: 'pct', rv: 1, sym: 'MES', stop: 10, rsym: 'MES', e: 7082.75, s: 7072.75, t: 7108, q: 1, psize: 50000, pdd: 2500, ptype: 'eod', ppeak: '', pbal: '', pstop: 10, psym: 'MES', csym: 'MES', cq: 1, cpts: 10 };
const KEY = 'oneind_jr_tools';
const $ = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0, minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0 });
const N = (n, d = 2) => (+n).toLocaleString('en-US', { maximumFractionDigits: d });
const num = v => { const n = parseFloat(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : NaN; };

export async function mount(el) {
  await P.pull();
  let S = { ...DEF }; try { S = { ...DEF, ...JSON.parse(P.get(KEY) || '{}') }; } catch { /* defaults */ }
  for (const k of ['sym', 'rsym', 'psym', 'csym']) if (!C[S[k]]) S[k] = 'MES';
  S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plqty = { ...(S.plqty || {}) }; if (!Array.isArray(S.plsyms)) S.plsyms = DEF.plsyms.slice(); S.plsyms = S.plsyms.filter(k => C[k]);
  const save = () => P.set(KEY, JSON.stringify(S));
  const sel = k => `<select data-k="${k}" aria-label="Ticker">${Object.keys(C).map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
  const inp = (k, lab, pre, ph) => `<label class="tl-f"><span>${lab}</span><span class="tl-in">${pre ? `<i>${pre}</i>` : ''}<input data-k="${k}" inputmode="decimal" autocomplete="off" value="${S[k] === '' || S[k] == null ? '' : S[k]}" placeholder="${ph || ''}"></span></label>`;
  const seg = (k, opts) => `<span class="tl-seg hmseg" data-seg="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;

  // the calculators under the plan start folded (J 8:27pm ET 15 Dec); tap a title to open one, kept open on the account
  const open = new Set(Array.isArray(S.tlopen) ? S.tlopen : []);
  el.innerHTML = `<div class="tl">
    <div class="tl-head"><h2>Prop Plan</h2><p>Build your plan for a prop account, then check any trade with the calculators under it. Your numbers save on your account.</p></div>
    <div class="tl-grid">
      <section class="tl-card tl-wide tl-plan" data-c="plan"><h3><b>01</b> Prop plan</h3><p class="tl-sub">Design your plan for a prop account: how much to risk on each trade, how many losers you can take, and what size that means on each ticker you trade.</p>
        <div class="tl-pl">
          <div class="tl-plin">
            <label class="tl-f"><span>Plan name</span><span class="tl-in"><input data-k="plname" autocomplete="off" value="${String(S.plname || '').replace(/"/g, '&quot;')}" maxlength="40"></span></label>
            <div class="tl-row">${inp('plsize', 'Account size', '$')}${inp('pldd', 'Max drawdown', '$')}</div>
            <label class="tl-f"><span>Drawdown type</span>${seg('pltype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
            <div class="tl-row">${inp('pltgt', 'Profit target', '$', 'none')}${inp('pldaily', 'Daily loss limit', '$', 'none')}</div>
            <label class="tl-f"><span>Risk on each trade ${seg('plmode', [['n', 'Losers'], ['usd', '$ per trade']])}</span><span class="tl-in" data-plm="n"><input data-k="pln" inputmode="decimal" autocomplete="off" value="${S.pln}"><i style="padding-right:10px">losers in a row</i></span><span class="tl-in" data-plm="usd"><i>$</i><input data-k="plrisk" inputmode="decimal" autocomplete="off" value="${S.plrisk}"></span></label>
            <div class="tl-row3">${inp('plr', 'Target (R)', '', '2')}${inp('plwr', 'Win rate %', '', '50')}${inp('placc', 'Accounts', '', '1')}</div>
            <div class="tl-f"><span>Tickers you trade · contracts on each</span><div class="tl-plsy">${Object.keys(C).map(k => `<button type="button" data-ps="${k}" class="${S.plsyms.includes(k) ? 'on' : ''}">${k}</button>`).join('')}</div></div>
            <div class="tl-plst"></div>
          </div>
          <div class="tl-out tl-plout" data-o="plan"></div>
        </div></section>
      <section class="tl-card tl-cx${open.has('size') ? '' : ' tl-cl'}" data-c="size"><h3><b>02</b> Position size</h3><p class="tl-sub">How many contracts fit the risk you picked.</p>
        <div class="tl-row">${inp('acct', 'Account size', '$')}<label class="tl-f"><span>Risk per trade ${seg('rmode', [['pct', '%'], ['usd', '$']])}</span><span class="tl-in"><input data-k="rv" inputmode="decimal" autocomplete="off" value="${S.rv}"></span></label></div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('sym')}</label>${inp('stop', 'Stop (points)')}</div>
        <div class="tl-out" data-o="size"></div></section>
      <section class="tl-card tl-cx${open.has('rr') ? '' : ' tl-cl'}" data-c="rr"><h3><b>03</b> Risk and reward</h3><p class="tl-sub">What the trade risks, what it can make, and the win rate it needs.</p>
        <div class="tl-row3">${inp('e', 'Entry', '', '7082.75')}${inp('s', 'Stop', '', '7072.75')}${inp('t', 'Target', '', '7108')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('rsym')}</label>${inp('q', 'Contracts')}</div>
        <div class="tl-out" data-o="rr"></div></section>
      <section class="tl-card tl-cx${open.has('prop') ? '' : ' tl-cl'}" data-c="prop"><h3><b>04</b> Prop drawdown room</h3><p class="tl-sub">How far you are from the limit, and how big you can trade.</p>
        <div class="tl-row">${inp('psize', 'Account size', '$')}${inp('pdd', 'Drawdown', '$')}</div>
        <label class="tl-f"><span>Drawdown type</span>${seg('ptype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
        <div class="tl-row">${inp('pbal', 'Balance now', '$', 'same as size')}${inp('ppeak', 'Highest balance', '$', 'same as now')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('psym')}</label>${inp('pstop', 'Stop (points)')}</div>
        <div class="tl-out" data-o="prop"></div></section>
      <section class="tl-card tl-cx${open.has('conv') ? '' : ' tl-cl'}" data-c="conv"><h3><b>05</b> Points, ticks and dollars</h3><p class="tl-sub">Type in any one box and the other two follow.</p>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('csym')}</label>${inp('cq', 'Contracts')}</div>
        <div class="tl-row3"><label class="tl-f"><span>Points</span><span class="tl-in"><input data-cv="pts" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Ticks</span><span class="tl-in"><input data-cv="ticks" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Dollars</span><span class="tl-in"><i>$</i><input data-cv="usd" inputmode="decimal" autocomplete="off"></span></label></div>
        <div class="tl-out" data-o="conv"></div></section>
      <section class="tl-card tl-wide tl-cx${open.has('tbl') ? '' : ' tl-cl'}" data-c="tbl"><h3><b>06</b> Contract table</h3><p class="tl-sub">What one point and one tick are worth on each contract.</p>
        <div class="tl-tblw"><table class="tl-tbl"><thead><tr><th>Ticker</th><th>Market</th><th>1 point</th><th>Tick size</th><th>1 tick</th><th>10 points</th></tr></thead><tbody>${Object.entries(C).map(([s, [pv, tk, nm]]) => `<tr><td><b>${s}</b></td><td>${nm}</td><td>${$(pv)}</td><td>${tk}</td><td>${$(pv * tk)}</td><td>${$(pv * 10)}</td></tr>`).join('')}</tbody></table></div></section>
    </div>
    <p class="note tl-note">Maths only, not advice. Fees and slippage are not counted. Always check a prop firm's own rules for how its drawdown moves.</p></div>`;

  const O = k => el.querySelector(`[data-o="${k}"]`);
  const big = (v, lab, cls) => `<div class="tl-big ${cls || ''}"><b>${v}</b><span>${lab}</span></div>`;
  const kv = (k, v, cls) => `<div class="tl-kv"><span>${k}</span><b class="${cls || ''}">${v}</b></div>`;
  const hint = t => `<p class="tl-hint">${t}</p>`;

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function planStops() {
    const w = el.querySelector('.tl-plst');
    w.innerHTML = S.plsyms.length ? S.plsyms.map(k => `<label class="tl-f"><span>${k} contracts</span><span class="tl-in"><input data-pq="${k}" inputmode="numeric" autocomplete="off" value="${S.plqty[k] ?? 1}"><i style="padding-right:10px">${k}</i></span></label>`).join('') : hint('Tap the tickers you trade.');
    el.querySelectorAll('[data-plm]').forEach(x => { x.hidden = x.dataset.plm !== S.plmode; });
  }
  function plan() {
    const size = num(S.plsize), dd = num(S.pldd), tgt = num(S.pltgt), daily = num(S.pldaily), acc = Math.max(1, Math.floor(num(S.placc)) || 1);
    const R = num(S.plr) > 0 ? num(S.plr) : 2, wr = Math.min(99, Math.max(1, num(S.plwr) > 0 ? num(S.plwr) : 50)) / 100;
    if (!(dd > 0)) return O('plan').innerHTML = hint('Type the account\'s max drawdown to start.');
    const n = num(S.pln), budget = S.plmode === 'n' ? (n >= 1 ? dd / n : NaN) : num(S.plrisk);
    if (!(budget > 0)) return O('plan').innerHTML = hint(S.plmode === 'n' ? 'Type how many losing trades in a row you want to be able to take.' : 'Type how much you want to risk on each trade.');
    // the stop each ticker gets: your risk on each trade ÷ (contracts × $ per point), rounded down to a whole tick
    const rows = S.plsyms.map(k => { const q = Math.floor(num(S.plqty[k] ?? 1)), [pv, tk] = C[k]; if (!(q >= 1)) return { k, bad: 1 }; const st = Math.floor(budget / (q * pv) / tk + 1e-9) * tk, per = st * pv * q; return { k, q, st: +st.toFixed(4), risk: per, win: per * R, tgt: +(st * R).toFixed(4), tiny: st < tk * 4 }; });
    const ok = rows.filter(r => !r.bad && r.st > 0), real = ok.length ? Math.max(...ok.map(r => r.risk)) : budget;
    const losers = Math.floor(dd / real + 1e-9), perDay = daily > 0 ? Math.floor(daily / real + 1e-9) : NaN;
    const exp = wr * R - (1 - wr), wins = tgt > 0 ? Math.ceil(tgt / (real * R) - 1e-9) : NaN, trades = tgt > 0 && exp > 0 ? Math.ceil(tgt / (exp * real)) : NaN;
    const tbl = rows.length ? `<div class="tl-tblw"><table class="tl-tbl tl-pltbl"><thead><tr><th>Ticker</th><th>Size</th><th>Your stop</th><th>Risk</th><th>Target ${N(R)}R</th></tr></thead><tbody>${rows.map(r => r.bad ? `<tr><td><b>${r.k}</b></td><td colspan="4" class="r">Type how many contracts</td></tr>` : `<tr><td><b>${r.k}</b></td><td>${r.q} contract${r.q === 1 ? '' : 's'}</td><td class="${r.st > 0 && !r.tiny ? 'g' : 'r'}"><b>${r.st > 0 ? N(r.st) + ' pts' : 'Too big'}</b></td><td>${r.st > 0 ? $(-r.risk) : '·'}</td><td>${r.st > 0 ? `+${N(r.tgt)} pts · +${$(r.win)}` : '·'}</td></tr>`).join('')}</tbody></table></div>` : hint('Tap the tickers you trade to see the size for each.');
    const too = rows.filter(r => !r.bad && !(r.st > 0)).map(r => r.k), tight = rows.filter(r => !r.bad && r.st > 0 && r.tiny).map(r => r.k);
    O('plan').innerHTML = `<div class="tl-plt">${esc(S.plname || 'My plan')}</div>
      <div class="tl-bigs tl-bigs3">${big($(budget), 'risk on each trade', 'g')}${big(losers, 'full losers in a row before the drawdown', losers >= 8 ? 'g' : losers >= 5 ? 'a' : 'r')}${big(Number.isFinite(wins) ? wins : '·', Number.isFinite(wins) ? `${N(R)}R winners to the target` : 'add a profit target', '')}</div>
      ${tbl}
      ${too.length ? hint(`${too.join(', ')}: that many contracts can't fit a stop inside your risk. Use fewer contracts or the micro.`) : ''}${tight.length ? hint(`${tight.join(', ')}: the stop is very tight for that size. Fewer contracts give it more room.`) : ''}
      ${kv('Risk per trade', `${$(budget)} · ${size > 0 ? N(budget / size * 100) + '% of the account · ' : ''}${N(budget / dd * 100, 1)}% of the drawdown`)}
      ${Number.isFinite(perDay) ? kv('Full losers before the daily limit', perDay ? `${perDay} a day` : 'not even 1', perDay ? '' : 'r') : ''}
      ${Number.isFinite(trades) ? kv(`Trades to the target at ${N(wr * 100, 0)}% wins`, `about ${trades}`) : tgt > 0 ? kv('Trades to the target', `${N(wr * 100, 0)}% wins at ${N(R)}R loses money over time`, 'r') : ''}
      ${acc > 1 ? kv(`Across ${acc} accounts (copy trading)`, `${$(-real * acc)} risk · +${$(real * R * acc)} at target`) : ''}
      ${hint(S.pltype === 'static' ? 'Static drawdown: the limit never moves, so every dollar of profit is extra room.' : S.pltype === 'eod' ? 'EOD drawdown: the limit follows your best end-of-day balance up until it reaches the starting size, so a winner doesn\'t add room until the limit locks.' : 'Intraday drawdown: the limit follows your best balance during the day, open profit included at most firms. Giving back a winner costs room.')}
      <button type="button" class="btn ghost sm tl-plcopy">Copy my plan</button>`;
    return { budget, rows, losers, perDay, wins, trades, R, wr, acc, real };
  }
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
  const all = () => { plan(); size(); rr(); prop(); };
  planStops(); all(); conv();

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cv) { conv(t.dataset.cv); save(); return; }
    if (t.dataset.pq) { S.plqty[t.dataset.pq] = t.value.trim(); save(); plan(); return; }
    const k = t.dataset.k; if (!k) return;
    S[k] = t.tagName === 'SELECT' ? t.value : t.value.trim();
    save(); if (k === 'csym' || k === 'cq') conv(); else all();
  });
  el.addEventListener('click', e => {
    const hd = e.target.closest('.tl-cx > h3');
    if (hd) { const c = hd.parentNode, k = c.dataset.c, shut = c.classList.toggle('tl-cl'); shut ? open.delete(k) : open.add(k); S.tlopen = [...open]; save(); return; }
    const ps = e.target.closest('[data-ps]');
    if (ps) { const k = ps.dataset.ps, on = !S.plsyms.includes(k); S.plsyms = on ? Object.keys(C).filter(x => x === k || S.plsyms.includes(x)) : S.plsyms.filter(x => x !== k); ps.classList.toggle('on', on); save(); planStops(); plan(); return; }
    const cp = e.target.closest('.tl-plcopy');
    if (cp) { const r = plan(); if (!r) return; const lines = [S.plname || 'My plan', `Account ${$(num(S.plsize) || 0)} · drawdown ${$(num(S.pldd))} ${S.pltype === 'static' ? 'static' : S.pltype === 'eod' ? 'EOD' : 'intraday'}`, `Risk per trade ${$(r.budget)} · ${r.losers} losers in a row before the drawdown`, ...r.rows.filter(x => !x.bad).map(x => `${x.k}: ${x.q} contract${x.q === 1 ? '' : 's'} · ${x.st > 0 ? `stop ${N(x.st)} pts · risk ${$(x.risk)} · target +${N(x.tgt)} pts / +${$(x.win)} (${N(r.R)}R)` : 'too big for the plan'}`)];
      if (Number.isFinite(r.perDay)) lines.push(`Stop for the day after ${r.perDay} full loser${r.perDay === 1 ? '' : 's'}`); if (Number.isFinite(r.wins)) lines.push(`${r.wins} winners at ${N(r.R)}R to the profit target`);
      navigator.clipboard?.writeText(lines.join('\n')).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => { cp.textContent = 'Copy my plan'; }, 1600); }).catch(() => { cp.textContent = 'Couldn\'t copy'; }); return; }
    const b = e.target.closest('[data-seg] button'); if (!b) return;
    const g = b.parentNode; S[g.dataset.seg] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    save(); if (g.dataset.seg === 'plmode') planStops(); all();
  });
}
