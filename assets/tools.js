// Member Zone PROP PLAN tab (open to every tier): the plan builder, then risk / reward, prop drawdown room and
// points-ticks-dollars. Trimmed 16 Dec (J 3:46am ET): position size calculator and contract table removed. All of it is worked out in the browser; the numbers a member types
// are saved on their account (acct-prefs, key oneind_jr_tools) so they are there next time.
import * as P from '/assets/acct-prefs.js?v=2';

// ticker: [$ per point, tick size, name]
const C = { ES: [50, .25, 'S&P 500'], MES: [5, .25, 'Micro S&P 500'], NQ: [20, .25, 'Nasdaq 100'], MNQ: [2, .25, 'Micro Nasdaq'], YM: [5, 1, 'Dow'], MYM: [.5, 1, 'Micro Dow'],
  RTY: [50, .1, 'Russell 2000'], M2K: [5, .1, 'Micro Russell'], GC: [100, .1, 'Gold'], MGC: [10, .1, 'Micro gold'], CL: [1000, .01, 'Crude oil'], MCL: [100, .01, 'Micro crude'] };
const PAIR = { ES: 'MES', NQ: 'MNQ', YM: 'MYM', RTY: 'M2K', GC: 'MGC', CL: 'MCL' };
const DEF = { plname: 'My 50K plan', plsize: 50000, pldd: 2500, pltype: 'eod', pltgt: 3000, pldaily: 1000, plmode: 'n', pln: 10, plrisk: 250, plpct: 1, pltpls: [], plr: 2, plwr: 50, placc: 1, plsyms: ['MES', 'MNQ'], plqty: {}, plstops: { ES: 10, MES: 10, NQ: 30, MNQ: 30, YM: 60, MYM: 60, RTY: 8, M2K: 8, GC: 8, MGC: 8, CL: .3, MCL: .3 },
  acct: 50000, rmode: 'pct', rv: 1, sym: 'MES', stop: 10, rsym: 'MES', e: 7082.75, s: 7072.75, t: 7108, q: 1, psize: 50000, pdd: 2500, ptype: 'eod', ppeak: '', pbal: '', pstop: 10, psym: 'MES', csym: 'MES', cq: 1, cpts: 10 };
const KEY = 'oneind_jr_tools';
const $ = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0, minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0 });
const N = (n, d = 2) => (+n).toLocaleString('en-US', { maximumFractionDigits: d });
const num = v => { const n = parseFloat(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : NaN; };

export async function mount(el) {
  await P.pull();
  let S = { ...DEF }; try { S = { ...DEF, ...JSON.parse(P.get(KEY) || '{}') }; } catch { /* defaults */ }
  for (const k of ['rsym', 'psym', 'csym']) if (!C[S[k]]) S[k] = 'MES';
  S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plqty = { ...(S.plqty || {}) }; if (!Array.isArray(S.pltpls)) S.pltpls = []; if (!['n', 'usd', 'pct'].includes(S.plmode)) S.plmode = 'n'; if (!Array.isArray(S.plsyms)) S.plsyms = DEF.plsyms.slice(); S.plsyms = S.plsyms.filter(k => C[k]);
  const save = () => P.set(KEY, JSON.stringify(S));
  const sel = k => `<select data-k="${k}" aria-label="Ticker">${Object.keys(C).map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
  const inp = (k, lab, pre, ph) => `<label class="tl-f"><span>${lab}</span><span class="tl-in">${pre ? `<i>${pre}</i>` : ''}<input data-k="${k}" inputmode="decimal" autocomplete="off" value="${S[k] === '' || S[k] == null ? '' : S[k]}" placeholder="${ph || ''}"></span></label>`;
  const seg = (k, opts) => `<span class="tl-seg hmseg" data-seg="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;

  // the calculators under the plan start folded (J 8:27pm ET 15 Dec); tap a title to open one, kept open on the account
  const open = new Set(Array.isArray(S.tlopen) ? S.tlopen : []);
  const paint = () => { el.innerHTML = `<div class="tl">
    <div class="tl-head"><h2>Prop Plan</h2><p>Build your plan for a prop account. Your numbers save on your account.</p></div>
    <div class="tl-grid">
      <section class="tl-card tl-wide tl-plan" data-c="plan"><h3><b>01</b> Your plan</h3>
        <div class="tl-qk"><label class="tl-f"><span>Quick plan · type a size, a risk and a ticker</span><span class="tl-in"><input data-qk autocomplete="off" placeholder="Try: 50K MNQ · $500 MNQ · 1% MES · 10 losers NQ"></span></label><button type="button" class="btn sm tl-qkgo">Build my plan</button><p class="tl-qkm" aria-live="polite"></p></div>
        <div class="tl-pl">
          <div class="tl-plin">
            <div class="tl-plnm"><label class="tl-f"><span>Plan name</span><span class="tl-in"><input data-k="plname" autocomplete="off" value="${String(S.plname || '').replace(/"/g, '&quot;')}" maxlength="40"></span></label><button type="button" class="btn ghost sm tl-plsave">Save as template</button></div>
            <div class="tl-tpls"></div>
            <div class="tl-row">${inp('plsize', 'Account size', '$')}${inp('pldd', 'Account drawdown', '$')}</div>
            <label class="tl-f"><span>Size each trade by</span>${seg('plmode', [['n', 'Losers to fail it'], ['usd', '$ per trade'], ['pct', '% per trade']])}</label>
            <span class="tl-in" data-plm="n"><input data-k="pln" inputmode="decimal" autocomplete="off" value="${S.pln}"><i style="padding-right:10px">losing trades in a row fails it</i></span>
            <span class="tl-in" data-plm="usd"><i>$</i><input data-k="plrisk" inputmode="decimal" autocomplete="off" value="${S.plrisk}"><i style="padding-right:10px">risk on every trade</i></span>
            <div data-plm="pct"><span class="tl-in"><input data-k="plpct" inputmode="decimal" autocomplete="off" value="${S.plpct}"><i style="padding-right:10px">% of the account on every trade</i></span><small class="tl-pcth"></small></div>
            <div class="tl-f"><span>Tickers you trade</span><div class="tl-plsy">${Object.keys(C).map(k => `<button type="button" data-ps="${k}" class="${S.plsyms.includes(k) ? 'on' : ''}">${k}</button>`).join('')}</div></div>
            <div class="tl-plst"></div>
            <details class="tl-more"${S.plmore ? ' open' : ''}><summary>More: drawdown type, profit target, daily limit, R, win rate, accounts</summary>
              <label class="tl-f"><span>Drawdown type</span>${seg('pltype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
              <div class="tl-row">${inp('pltgt', 'Profit target', '$', 'none')}${inp('pldaily', 'Daily loss limit', '$', 'none')}</div>
              <div class="tl-row3">${inp('plr', 'Target (R)', '', '2')}${inp('plwr', 'Win rate %', '', '50')}${inp('placc', 'Accounts', '', '1')}</div>
            </details>
          </div>
          <div class="tl-out tl-plout" data-o="plan"></div>
        </div>
        <div class="tl-ratio" data-o="ratio"></div></section>
      <section class="tl-card tl-cx${open.has('rr') ? '' : ' tl-cl'}" data-c="rr"><h3><b>02</b> Risk and reward</h3><p class="tl-sub">What the trade risks, what it can make, and the win rate it needs.</p>
        <div class="tl-row3">${inp('e', 'Entry', '', '7082.75')}${inp('s', 'Stop', '', '7072.75')}${inp('t', 'Target', '', '7108')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('rsym')}</label>${inp('q', 'Contracts')}</div>
        <div class="tl-out" data-o="rr"></div></section>
      <section class="tl-card tl-cx${open.has('prop') ? '' : ' tl-cl'}" data-c="prop"><h3><b>03</b> Drawdown room</h3><p class="tl-sub">How far you are from the limit, and how big you can trade.</p>
        <div class="tl-row">${inp('psize', 'Account size', '$')}${inp('pdd', 'Drawdown', '$')}</div>
        <label class="tl-f"><span>Drawdown type</span>${seg('ptype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
        <div class="tl-row">${inp('pbal', 'Balance now', '$', 'same as size')}${inp('ppeak', 'Highest balance', '$', 'same as now')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('psym')}</label>${inp('pstop', 'Stop (points)')}</div>
        <div class="tl-out" data-o="prop"></div></section>
      <section class="tl-card tl-cx${open.has('conv') ? '' : ' tl-cl'}" data-c="conv"><h3><b>04</b> Points, ticks and dollars</h3><p class="tl-sub">Type in any one box and the other two follow.</p>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('csym')}</label>${inp('cq', 'Contracts')}</div>
        <div class="tl-row3"><label class="tl-f"><span>Points</span><span class="tl-in"><input data-cv="pts" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Ticks</span><span class="tl-in"><input data-cv="ticks" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Dollars</span><span class="tl-in"><i>$</i><input data-cv="usd" inputmode="decimal" autocomplete="off"></span></label></div>
        <div class="tl-out" data-o="conv"></div></section>
    </div>
    <p class="note tl-note">Maths only, not advice. Check your prop firm's own rules.</p></div>`; };
  paint();

  const O = k => el.querySelector(`[data-o="${k}"]`);
  const big = (v, lab, cls) => `<div class="tl-big ${cls || ''}"><b>${v}</b><span>${lab}</span></div>`;
  const kv = (k, v, cls) => `<div class="tl-kv"><span>${k}</span><b class="${cls || ''}">${v}</b></div>`;
  const hint = t => `<p class="tl-hint">${t}</p>`;

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // ── 01 YOUR PLAN (rebuilt J 4:52pm ET 16 Dec): name + saved templates, size + drawdown, ONE toggle for how each trade is sized
  // (losers to fail it / $ per trade / % per trade), tickers, then a ratio table: every contract count and the stop it gets
  // for that risk, per ticker (e.g. $500 on MNQ: 10 micros = 25 pts, 5 micros = 50 pts). A quick box builds a plan from "50K MNQ".
  const PF = ['plname', 'plsize', 'pldd', 'pltype', 'pltgt', 'pldaily', 'plmode', 'pln', 'plrisk', 'plpct', 'plr', 'plwr', 'placc', 'plsyms', 'plstops'];
  const QS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
  const DDOF = { 25000: 1500, 50000: 2000, 75000: 2500, 100000: 3000, 150000: 4500, 200000: 6000, 250000: 6500, 300000: 7500 };
  function tpls() {
    const w = el.querySelector('.tl-tpls'); if (!w) return;
    w.innerHTML = S.pltpls.length ? `<span>Saved plans</span>${S.pltpls.map((t, i) => `<span class="tl-tpl${t.plname === S.plname ? ' on' : ''}"><button type="button" data-tpl="${i}">${esc(t.plname || 'Plan ' + (i + 1))}</button><button type="button" data-tpld="${i}" aria-label="Delete ${esc(t.plname || '')}">✕</button></span>`).join('')}` : '';
  }
  function planStops() {
    const w = el.querySelector('.tl-plst');
    w.innerHTML = S.plsyms.length ? S.plsyms.map(k => `<label class="tl-f"><span>${k} usual stop</span><span class="tl-in"><input data-us="${k}" inputmode="decimal" autocomplete="off" value="${S.plstops[k] ?? ''}"><i style="padding-right:10px">pts</i></span></label>`).join('') : hint('Tap the tickers you trade.');
    el.querySelectorAll('[data-plm]').forEach(x => { x.hidden = x.dataset.plm !== S.plmode; });
  }
  const budgetOf = () => { const size = num(S.plsize), dd = num(S.pldd);
    return S.plmode === 'n' ? (num(S.pln) >= 1 && dd > 0 ? dd / num(S.pln) : NaN) : S.plmode === 'pct' ? (size > 0 && num(S.plpct) > 0 ? size * num(S.plpct) / 100 : NaN) : num(S.plrisk); };
  // the stop for q contracts of ticker k at this risk, rounded DOWN to a whole tick so the loss never passes the risk
  const stopFor = (k, q, b) => { const [pv, tk] = C[k]; return +(Math.floor(b / (q * pv) / tk + 1e-9) * tk).toFixed(4); };
  // most contracts whose stop is still at least your usual stop
  const fitOf = (k, b) => { const [pv] = C[k], us = num(S.plstops[k]); return us > 0 ? Math.floor(b / (us * pv) + 1e-9) : NaN; };
  function ratio(b) {
    const w = O('ratio'); if (!w) return;
    if (!(b > 0) || !S.plsyms.length) return w.innerHTML = '';
    const ks = S.plsyms, fit = Object.fromEntries(ks.map(k => [k, fitOf(k, b)]));
    const qs = [...new Set([...QS, ...ks.map(k => fit[k]).filter(q => q >= 1 && q <= 200)])].sort((a, c) => a - c)
      .filter(q => ks.some(k => { const st = stopFor(k, q, b), us = num(S.plstops[k]) || st; return st >= C[k][1] && st <= us * 6; }) || ks.some(k => fit[k] === q));
    const cell = (k, q) => { const st = stopFor(k, q, b), [pv, tk] = C[k], us = num(S.plstops[k]);
      if (st < tk) return '<td class="tl-x">·</td>';
      const cls = q === fit[k] ? 'tl-fit' : us > 0 && st < us * .4 ? 'r' : us > 0 && st >= us * .6 && st <= us * 1.6 ? 'g' : '';
      return `<td class="${cls}" title="${q} ${k} with a ${N(st)} pt stop risks ${$(st * pv * q)}">${N(st)}<small> pts</small></td>`; };
    w.innerHTML = `<div class="tl-rth"><h4>Stops for ${$(b)} a trade</h4><p>Each column is a ticker. Pick a row: that many contracts with that stop loses about ${$(b)} if it hits. <i class="g">Green</i> is close to your usual stop, <i class="tl-fitk">boxed</i> is the best fit, <i class="r">red</i> is very tight.</p></div>
      <div class="tl-tblw"><table class="tl-tbl tl-rtbl"><thead><tr><th>Contracts</th>${ks.map(k => `<th>${k}<small>${C[k][2]} · ${$(C[k][0])} a pt</small></th>`).join('')}</tr></thead>
      <tbody>${qs.map(q => `<tr><td class="tl-q">${q}</td>${ks.map(k => cell(k, q)).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function plan() {
    const size = num(S.plsize), dd = num(S.pldd), tgt = num(S.pltgt), daily = num(S.pldaily), acc = Math.max(1, Math.floor(num(S.placc)) || 1);
    const R = num(S.plr) > 0 ? num(S.plr) : 2, wr = Math.min(99, Math.max(1, num(S.plwr) > 0 ? num(S.plwr) : 50)) / 100;
    const pcth = el.querySelector('.tl-pcth'); if (pcth) pcth.textContent = size > 0 && num(S.plpct) > 0 ? `= ${$(size * num(S.plpct) / 100)} a trade${dd > 0 ? `, ${N(size * num(S.plpct) / dd, 0)}% of the drawdown` : ''}` : '';
    if (!(dd > 0)) { ratio(NaN); return O('plan').innerHTML = hint('Type the account\'s max drawdown to start, or use the quick plan above.'); }
    const budget = budgetOf();
    if (!(budget > 0)) { ratio(NaN); return O('plan').innerHTML = hint(S.plmode === 'n' ? 'Type how many losing trades in a row it takes to fail the account.' : S.plmode === 'pct' ? 'Type the account size and the % you risk on each trade.' : 'Type how much you want to risk on each trade.'); }
    const losers = Math.floor(dd / budget + 1e-9), perDay = daily > 0 ? Math.floor(daily / budget + 1e-9) : NaN;
    const exp = wr * R - (1 - wr), wins = tgt > 0 ? Math.ceil(tgt / (budget * R) - 1e-9) : NaN, trades = tgt > 0 && exp > 0 ? Math.ceil(tgt / (exp * budget)) : NaN;
    const rows = S.plsyms.map(k => { const q = fitOf(k, budget), [pv] = C[k]; if (!(q >= 1)) return { k, bad: !(num(S.plstops[k]) > 0) ? 'nostop' : 'big', one: stopFor(k, 1, budget) };
      const st = stopFor(k, q, budget), mini = Object.keys(PAIR).find(m => PAIR[m] === k); return { k, q, st, risk: st * pv * q, win: st * pv * q * R, tgt: +(st * R).toFixed(4), mini: mini && q >= 10 ? `${Math.floor(q / 10)} ${mini}${q % 10 ? ` + ${q % 10} ${k}` : ''}` : '' }; });
    ratio(budget);
    O('plan').innerHTML = `<div class="tl-plt">${esc(S.plname || 'My plan')}</div>
      <div class="tl-bigs tl-bigs3">${big($(budget), 'risk on each trade', 'g')}${big(losers, 'full losers in a row before the drawdown', losers >= 8 ? 'g' : losers >= 5 ? 'a' : 'r')}${big(Number.isFinite(wins) ? wins : '·', Number.isFinite(wins) ? `${N(R)}R winners to the target` : 'add a profit target under More', '')}</div>
      ${rows.length ? `<div class="tl-bfit"><span>Best fit for your usual stop</span>${rows.map(r => r.bad ? kv(r.k, r.bad === 'nostop' ? 'type your usual stop' : r.one >= C[r.k][1] ? `1 contract only gets a ${N(r.one)} pt stop (your usual is ${N(num(S.plstops[r.k]))})` : 'too big for this risk, use the micro', 'r') : kv(r.k, `${r.q} contract${r.q === 1 ? '' : 's'}${r.mini ? ` (or ${r.mini})` : ''} · ${N(r.st)} pt stop · +${N(r.tgt)} pts at ${N(R)}R`)).join('')}</div>` : hint('Tap the tickers you trade to see the contracts and stops for each.')}
      ${Number.isFinite(perDay) ? kv('Full losers before the daily limit', perDay ? `${perDay} a day` : 'not even 1', perDay ? '' : 'r') : ''}
      ${Number.isFinite(trades) ? kv(`Trades to the target at ${N(wr * 100, 0)}% wins`, `about ${trades}`) : tgt > 0 ? kv('Trades to the target', `${N(wr * 100, 0)}% wins at ${N(R)}R loses money over time`, 'r') : ''}
      ${acc > 1 ? kv(`Across ${acc} accounts (copy trading)`, `${$(-budget * acc)} risk · +${$(budget * R * acc)} at target`) : ''}
      <button type="button" class="btn ghost sm tl-plcopy">Copy my plan</button>`;
    return { budget, rows, losers, perDay, wins, trades, R, wr, acc };
  }
  // quick plan: "50K MNQ", "$500 MNQ", "1% MES NQ", "10 losers 100k NQ", "50k dd 2500 $400 mnq"
  function quick(txt) {
    let t = ' ' + String(txt || '').toLowerCase().replace(/,/g, '') + ' ', size, dd, usd, pct, n; const got = [];
    const take = (re, f) => { t = t.replace(re, (...m) => { f(m); return ' '; }); };
    take(/(?:dd|drawdown|draw down)\s*\$?\s*(\d+(?:\.\d+)?)\s*(k?)\b/g, m => { dd = +m[1] * (m[2] ? 1000 : 1); });
    take(/(\d+(?:\.\d+)?)\s*%/g, m => { pct = +m[1]; });
    take(/(\d+)\s*(?:losers?|losses|loss|trades?|stops?|l)\b/g, m => { n = +m[1]; });
    take(/\$?\s*(\d+(?:\.\d+)?)\s*k\b/g, m => { size = +m[1] * 1000; });
    const syms = []; take(/\b([a-z][a-z0-9]{1,3})\b/g, m => { const k = m[1].toUpperCase(); if (C[k]) syms.push(k); else return; });
    for (const m of t.matchAll(/\$?\s*(\d+(?:\.\d+)?)/g)) { const v = +m[1]; if (v >= 5000 && !size) size = v; else if (v > 0 && v < 5000 && !usd) usd = v; }
    if (!size && !dd && !usd && !pct && !n && !syms.length) return 'Type something like 50K MNQ, $500 MNQ or 1% MES.';
    if (size) { S.plsize = size; got.push(`${$(size)} account`); }
    if (dd) S.pldd = dd; else if (size) { S.pldd = DDOF[size] || Math.round(size * .04); got.push(`${$(S.pldd)} drawdown (common for that size, change it to your firm's)`); }
    if (dd) got.push(`${$(dd)} drawdown`);
    if (usd) { S.plmode = 'usd'; S.plrisk = usd; got.push(`${$(usd)} a trade`); } else if (pct) { S.plmode = 'pct'; S.plpct = pct; got.push(`${N(pct)}% a trade`); } else if (n) { S.plmode = 'n'; S.pln = n; got.push(`${n} losers to fail it`); }
    if (syms.length) { S.plsyms = Object.keys(C).filter(k => syms.includes(k)); got.push(syms.join(', ')); }
    const sz = num(S.plsize); S.plname = `${sz >= 1000 ? N(sz / 1000) + 'K ' : ''}${S.plsyms.join('/')} plan`.trim();
    return 'Built: ' + got.join(' · ') + '.';
  }
  function copyPlan(cp) {
    const r = plan(); if (!r) return;
    const mode = S.plmode === 'n' ? `${S.pln} losers to fail it` : S.plmode === 'pct' ? `${N(num(S.plpct))}% a trade` : `${$(r.budget)} a trade`;
    const lines = [S.plname || 'My plan', `Account ${$(num(S.plsize) || 0)} · drawdown ${$(num(S.pldd))} ${S.pltype === 'static' ? 'static' : S.pltype === 'eod' ? 'EOD' : 'intraday'}`, `Risk per trade ${$(r.budget)} (${mode}) · ${r.losers} losers in a row before the drawdown`];
    for (const k of S.plsyms) { const ok = QS.map(q => [q, stopFor(k, q, r.budget)]).filter(([, st]) => st >= C[k][1] * 4).slice(0, 6); if (ok.length) lines.push(`${k}: ` + ok.map(([q, st]) => `${q} = ${N(st)} pts`).join(' · ')); }
    for (const x of r.rows) if (!x.bad) lines.push(`Best fit ${x.k}: ${x.q} contracts, ${N(x.st)} pt stop, target +${N(x.tgt)} pts (${N(r.R)}R)`);
    if (Number.isFinite(r.perDay)) lines.push(`Stop for the day after ${r.perDay} full loser${r.perDay === 1 ? '' : 's'}`); if (Number.isFinite(r.wins)) lines.push(`${r.wins} winners at ${N(r.R)}R to the profit target`);
    navigator.clipboard?.writeText(lines.join('\n')).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => { cp.textContent = 'Copy my plan'; }, 1600); }).catch(() => { cp.textContent = 'Couldn\'t copy'; });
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
  const all = () => { plan(); rr(); prop(); };
  const boot = () => { tpls(); planStops(); all(); conv(); };
  boot();

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cv) { conv(t.dataset.cv); save(); return; }
    if (t.dataset.qk != null) return;
    if (t.dataset.us) { S.plstops[t.dataset.us] = t.value.trim(); save(); plan(); return; }
    const k = t.dataset.k; if (!k) return;
    S[k] = t.tagName === 'SELECT' ? t.value : t.value.trim();
    save(); if (k === 'csym' || k === 'cq') conv(); else all();
    if (k === 'plname') tpls();
  });
  const runQuick = () => { const v = el.querySelector('[data-qk]').value, msg = quick(v), ok = msg.startsWith('Built'); save(); if (ok) { paint(); boot(); } const m = el.querySelector('.tl-qkm'); m.textContent = msg; m.classList.toggle('r', !ok); if (!ok) el.querySelector('[data-qk]').value = v; };
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.qk != null) { e.preventDefault(); runQuick(); } });
  el.addEventListener('toggle', e => { if (e.target.classList?.contains('tl-more')) { S.plmore = e.target.open; save(); } }, true);
  el.addEventListener('click', e => {
    const hd = e.target.closest('.tl-cx > h3');
    if (hd) { const c = hd.parentNode, k = c.dataset.c, shut = c.classList.toggle('tl-cl'); shut ? open.delete(k) : open.add(k); S.tlopen = [...open]; save(); return; }
    if (e.target.closest('.tl-qkgo')) return runQuick();
    const sv = e.target.closest('.tl-plsave');
    if (sv) { const name = String(S.plname || '').trim() || 'My plan', t = Object.fromEntries(PF.map(k => [k, JSON.parse(JSON.stringify(S[k] ?? ''))])); t.plname = name;
      const i = S.pltpls.findIndex(x => x.plname === name); if (i >= 0) S.pltpls[i] = t; else { if (S.pltpls.length >= 20) S.pltpls.shift(); S.pltpls.push(t); }
      save(); tpls(); sv.textContent = i >= 0 ? 'Updated ✓' : 'Saved ✓'; setTimeout(() => { sv.textContent = 'Save as template'; }, 1600); return; }
    const tl = e.target.closest('[data-tpl]');
    if (tl) { const t = S.pltpls[+tl.dataset.tpl]; if (!t) return; for (const k of PF) if (k in t) S[k] = JSON.parse(JSON.stringify(t[k])); S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plsyms = (S.plsyms || []).filter(k => C[k]); save(); paint(); boot(); return; }
    const td = e.target.closest('[data-tpld]');
    if (td) { S.pltpls.splice(+td.dataset.tpld, 1); save(); tpls(); return; }
    const ps = e.target.closest('[data-ps]');
    if (ps) { const k = ps.dataset.ps, on = !S.plsyms.includes(k); S.plsyms = on ? Object.keys(C).filter(x => x === k || S.plsyms.includes(x)) : S.plsyms.filter(x => x !== k); ps.classList.toggle('on', on); save(); planStops(); plan(); return; }
    const cp = e.target.closest('.tl-plcopy');
    if (cp) return copyPlan(cp);
    const b = e.target.closest('[data-seg] button'); if (!b) return;
    const g = b.parentNode; S[g.dataset.seg] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    save(); if (g.dataset.seg === 'plmode') planStops(); all();
  });
}
