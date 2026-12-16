// Member Zone TRADING PLAN tab (was Prop Plan; renamed J 5:10pm ET 16 Dec, works for live accounts too) (open to every tier): the plan builder, then risk / reward, prop drawdown room and
// points-ticks-dollars. Trimmed 16 Dec (J 3:46am ET): position size calculator and contract table removed. All of it is worked out in the browser; the numbers a member types
// are saved on their account (acct-prefs, key oneind_jr_tools) so they are there next time.
import * as P from '/assets/acct-prefs.js?v=2';

// ticker: [$ per point, tick size, name]
const C = { ES: [50, .25, 'S&P 500'], MES: [5, .25, 'Micro S&P 500'], NQ: [20, .25, 'Nasdaq 100'], MNQ: [2, .25, 'Micro Nasdaq'], YM: [5, 1, 'Dow'], MYM: [.5, 1, 'Micro Dow'],
  RTY: [50, .1, 'Russell 2000'], M2K: [5, .1, 'Micro Russell'], GC: [100, .1, 'Gold'], MGC: [10, .1, 'Micro gold'], CL: [1000, .01, 'Crude oil'], MCL: [100, .01, 'Micro crude'] };
const C0 = JSON.parse(JSON.stringify(C));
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
  // tickers the member adds, with their own tick size and $ per tick (J 5:10pm ET 16 Dec); a built-in name overrides that ticker
  S.plcus = S.plcus && typeof S.plcus === 'object' && !Array.isArray(S.plcus) ? S.plcus : {};
  const cusC = (k, v) => { C[k] = [v.ptick / v.tick, v.tick, C0[k] ? `${C0[k][2]} (your $${N(v.ptick)} a tick)` : `Your ticker · $${N(v.ptick)} a tick`]; };
  for (const [k, v] of Object.entries(S.plcus)) if (v && v.tick > 0 && v.ptick > 0) cusC(k, v);
  for (const k of ['rsym', 'psym', 'csym']) if (!C[S[k]]) S[k] = 'MES';
  S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plqty = { ...(S.plqty || {}) }; if (!Array.isArray(S.pltpls)) S.pltpls = []; if (!['n', 'usd', 'pct'].includes(S.plmode)) S.plmode = 'n'; if (!Array.isArray(S.plsyms)) S.plsyms = DEF.plsyms.slice(); S.plsyms = S.plsyms.filter(k => C[k]);
  const save = () => P.set(KEY, JSON.stringify(S));
  // boxes 02 and 03 only offer the tickers picked in the plan (J 5:15pm ET 16 Dec: tie 1-3 together)
  const psyms = () => S.plsyms.length ? S.plsyms : Object.keys(C);
  const selP = k => { if (!psyms().includes(S[k])) S[k] = psyms()[0]; return `<select data-k="${k}" aria-label="Ticker" data-selp>${psyms().map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`; };
  const sel = k => `<select data-k="${k}" aria-label="Ticker">${Object.keys(C).map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
  const inp = (k, lab, pre, ph) => `<label class="tl-f"><span>${lab}</span><span class="tl-in">${pre ? `<i>${pre}</i>` : ''}<input data-k="${k}" inputmode="decimal" autocomplete="off" value="${S[k] === '' || S[k] == null ? '' : S[k]}" placeholder="${ph || ''}"></span></label>`;
  const seg = (k, opts) => `<span class="tl-seg hmseg" data-seg="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;

  // the calculators under the plan start folded (J 8:27pm ET 15 Dec); tap a title to open one, kept open on the account
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const open = new Set(Array.isArray(S.tlopen) ? S.tlopen : ['rr', 'prop', 'conv']);
  const paint = () => { el.innerHTML = `<div class="tl">
    <div class="tl-head"><h2>Trading Plan</h2><p>Build your plan for a prop or live account. Your numbers save on your account.</p></div>
    <div class="tl-grid">
      <section class="tl-card tl-wide tl-plan" data-c="plan"><h3><b>01</b> Your trading plan</h3>
        <div class="tl-pl">
          <div class="tl-plin">
            <div class="tl-plnm"><label class="tl-f"><span>Plan name</span><span class="tl-in"><input data-k="plname" autocomplete="off" value="${String(S.plname || '').replace(/"/g, '&quot;')}" maxlength="40"></span></label><button type="button" class="btn ghost sm tl-plsave">Save as template</button></div>
            <div class="tl-tpls"></div>
            <div class="tl-row">${inp('plsize', 'Account size', '$')}${inp('pldd', 'Account drawdown', '$')}</div>
            <label class="tl-f"><span>Size each trade by</span>${seg('plmode', [['n', 'Losers to fail it'], ['usd', '$ per trade'], ['pct', '% per trade']])}</label>
            <span class="tl-in" data-plm="n"><input data-k="pln" inputmode="decimal" autocomplete="off" value="${S.pln}"><i style="padding-right:10px">losing trades in a row fails it</i></span>
            <span class="tl-in" data-plm="usd"><i>$</i><input data-k="plrisk" inputmode="decimal" autocomplete="off" value="${S.plrisk}"><i style="padding-right:10px">risk on every trade</i></span>
            <div data-plm="pct"><span class="tl-in"><input data-k="plpct" inputmode="decimal" autocomplete="off" value="${S.plpct}"><i style="padding-right:10px">% of the account on every trade</i></span><small class="tl-pcth"></small></div>
            <div class="tl-f"><span>Tickers you trade</span><div class="tl-plsy">${Object.keys(C).map(k => `<button type="button" data-ps="${k}" class="${S.plsyms.includes(k) ? 'on' : ''}${S.plcus[k] ? ' cus' : ''}" title="${esc(C[k][2])}">${k}${S.plcus[k] ? `<i data-pcx="${k}" title="Remove your ${k}">✕</i>` : ''}</button>`).join('')}</div></div>
            <details class="tl-addt"><summary>+ Add a ticker</summary>
              <div class="tl-row3"><label class="tl-f"><span>Ticker</span><span class="tl-in"><input data-at="sym" autocomplete="off" maxlength="8" placeholder="e.g. MBT"></span></label><label class="tl-f"><span>Tick size</span><span class="tl-in"><input data-at="tick" inputmode="decimal" autocomplete="off" placeholder="0.25"></span></label><label class="tl-f"><span>$ per tick</span><span class="tl-in"><i>$</i><input data-at="ptick" inputmode="decimal" autocomplete="off" placeholder="1.25"></span></label></div>
              <button type="button" class="btn sm tl-atgo">Add ticker</button><p class="tl-atm" aria-live="polite"></p></details>
            <div class="tl-plst"></div>
            <details class="tl-more"${S.plmore ? ' open' : ''}><summary>More: drawdown type, daily loss limit, accounts</summary>
              <label class="tl-f"><span>Drawdown type</span>${seg('pltype', [['static', 'Static'], ['eod', 'EOD'], ['intra', 'Intraday']])}</label>
              <div class="tl-row">${inp('pldaily', 'Daily loss limit', '$', 'none')}${inp('placc', 'Accounts', '', '1')}</div>
            </details>
          </div>
          <div class="tl-out tl-plout"><div data-o="plan"></div><div class="tl-ratio" data-o="ratio"></div></div>
        </div></section>
      <section class="tl-card tl-cx${open.has('rr') ? '' : ' tl-cl'}" data-c="rr"><h3><b>02</b> Risk and reward</h3><p class="tl-sub">One trade checked against your plan: what it risks, what it can make, and the win rate it needs.</p>
        <div class="tl-row3">${inp('e', 'Entry', '', '7082.75')}${inp('s', 'Stop', '', '7072.75')}${inp('t', 'Target', '', '7108')}</div>
        <div class="tl-row"><label class="tl-f"><span>Ticker</span>${selP('rsym')}</label>${inp('q', 'Contracts')}</div>
        <div class="tl-row">${inp('plwr', 'Your win rate %', '', '50')}${inp('pltgt', 'Profit target', '$', 'none')}</div>
        <div class="tl-out" data-o="rr"></div></section>
      <section class="tl-card tl-cx${open.has('prop') ? '' : ' tl-cl'}" data-c="prop"><h3><b>03</b> Drawdown room</h3><p class="tl-sub">Uses your plan's account. Type where the balance is now to see the room you have left.</p>
        <p class="tl-from" data-o="pfrom"></p>
        <div class="tl-row">${inp('pbal', 'Balance now', '$', 'same as size')}${inp('ppeak', 'Highest balance', '$', 'same as now')}</div>
        <label class="tl-f"><span>Ticker (your usual stop from the plan)</span>${selP('psym')}</label>
        <div class="tl-out" data-o="prop"></div></section>
      <section class="tl-card tl-wide tl-cx${open.has('conv') ? '' : ' tl-cl'}" data-c="conv"><h3><b>04</b> Tick table</h3><p class="tl-sub">What a tick and a point are worth on each ticker, and a quick calculator.</p>
        <div class="tl-ref"><div class="tl-reft" data-o="ref"></div>
          <div class="tl-refc"><div class="tl-row"><label class="tl-f"><span>Ticker</span>${sel('csym')}</label>${inp('cq', 'Contracts')}</div>
            <div class="tl-row3"><label class="tl-f"><span>Points</span><span class="tl-in"><input data-cv="pts" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Ticks</span><span class="tl-in"><input data-cv="ticks" inputmode="decimal" autocomplete="off"></span></label><label class="tl-f"><span>Dollars</span><span class="tl-in"><i>$</i><input data-cv="usd" inputmode="decimal" autocomplete="off"></span></label></div>
            <div class="tl-out" data-o="conv"></div></div></div></section>
    </div>
    <p class="note tl-note">Maths only, not advice. Check your prop firm's own rules.</p></div>`; };
  paint();

  const O = k => el.querySelector(`[data-o="${k}"]`);
  const big = (v, lab, cls) => `<div class="tl-big ${cls || ''}"><b>${v}</b><span>${lab}</span></div>`;
  const kv = (k, v, cls) => `<div class="tl-kv"><span>${k}</span><b class="${cls || ''}">${v}</b></div>`;
  const hint = t => `<p class="tl-hint">${t}</p>`;

  // ── 01 YOUR PLAN (rebuilt J 4:52pm ET 16 Dec): name + saved templates, size + drawdown, ONE toggle for how each trade is sized
  // (losers to fail it / $ per trade / % per trade), tickers, then a ratio table: every contract count and the stop it gets
  // for that risk, per ticker (e.g. $500 on MNQ: 10 micros = 25 pts, 5 micros = 50 pts). Members can add their own tickers (tick size + $ per tick).
  const PF = ['plname', 'plsize', 'pldd', 'pltype', 'pltgt', 'pldaily', 'plmode', 'pln', 'plrisk', 'plpct', 'plr', 'plwr', 'placc', 'plsyms', 'plstops'];
  const QS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
  function tpls() {
    const w = el.querySelector('.tl-tpls'); if (!w) return;
    w.innerHTML = S.pltpls.length ? `<span>Saved plans</span>${S.pltpls.map((t, i) => `<span class="tl-tpl${t.plname === S.plname ? ' on' : ''}"><button type="button" data-tpl="${i}">${esc(t.plname || 'Plan ' + (i + 1))}</button><button type="button" data-tpld="${i}" aria-label="Delete ${esc(t.plname || '')}">✕</button></span>`).join('')}` : '';
  }
  function planStops() {
    const w = el.querySelector('.tl-plst');
    w.innerHTML = S.plsyms.length ? S.plsyms.map(k => `<label class="tl-f"><span>${k} usual stop</span><span class="tl-in"><input data-us="${k}" inputmode="decimal" autocomplete="off" value="${S.plstops[k] ?? ''}"><i style="padding-right:10px">pts</i></span></label>`).join('') : hint('Tap the tickers you trade.');
    el.querySelectorAll('[data-plm]').forEach(x => { x.hidden = x.dataset.plm !== S.plmode; });
    el.querySelectorAll('select[data-selp]').forEach(x => { const k = x.dataset.k; if (!psyms().includes(S[k])) S[k] = psyms()[0]; x.innerHTML = psyms().map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join(''); });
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
    const size = num(S.plsize), dd = num(S.pldd), daily = num(S.pldaily), acc = Math.max(1, Math.floor(num(S.placc)) || 1);
    const pcth = el.querySelector('.tl-pcth'); if (pcth) pcth.textContent = size > 0 && num(S.plpct) > 0 ? `= ${$(size * num(S.plpct) / 100)} a trade${dd > 0 ? `, ${N(size * num(S.plpct) / dd, 0)}% of the drawdown` : ''}` : '';
    if (!(dd > 0)) { ratio(NaN); return O('plan').innerHTML = hint('Type the account\'s drawdown (or the most you\'re willing to lose on a live account) to start.'); }
    const budget = budgetOf();
    if (!(budget > 0)) { ratio(NaN); return O('plan').innerHTML = hint(S.plmode === 'n' ? 'Type how many losing trades in a row it takes to fail the account.' : S.plmode === 'pct' ? 'Type the account size and the % you risk on each trade.' : 'Type how much you want to risk on each trade.'); }
    const losers = Math.floor(dd / budget + 1e-9), perDay = daily > 0 ? Math.floor(daily / budget + 1e-9) : NaN;
    const rows = S.plsyms.map(k => { const q = fitOf(k, budget), [pv] = C[k]; if (!(q >= 1)) return { k, bad: !(num(S.plstops[k]) > 0) ? 'nostop' : 'big', one: stopFor(k, 1, budget) };
      const st = stopFor(k, q, budget), mini = Object.keys(PAIR).find(m => PAIR[m] === k); return { k, q, st, risk: st * pv * q, mini: mini && q >= 10 && !S.plcus[k] ? `${Math.floor(q / 10)} ${mini}${q % 10 ? ` + ${q % 10} ${k}` : ''}` : '' }; });
    ratio(budget);
    O('plan').innerHTML = `<div class="tl-plt">${esc(S.plname || 'My plan')}</div>
      <div class="tl-bigs tl-bigs3">${big($(budget), 'risk on each trade', 'g')}${big(losers, 'full losers in a row before the drawdown', losers >= 8 ? 'g' : losers >= 5 ? 'a' : 'r')}${big(Number.isFinite(perDay) ? perDay : '·', Number.isFinite(perDay) ? 'full losers before the daily limit' : 'add a daily loss limit under More', Number.isFinite(perDay) && !perDay ? 'r' : '')}</div>
      ${rows.length ? `<div class="tl-bfit"><span>Best fit for your usual stop</span>${rows.map(r => r.bad ? kv(r.k, r.bad === 'nostop' ? 'type your usual stop' : r.one >= C[r.k][1] ? `1 contract only gets a ${N(r.one)} pt stop (your usual is ${N(num(S.plstops[r.k]))})` : 'too big for this risk, use the micro', 'r') : kv(r.k, `${r.q} contract${r.q === 1 ? '' : 's'}${r.mini ? ` (or ${r.mini})` : ''} · ${N(r.st)} pt stop`)).join('')}</div>` : hint('Tap the tickers you trade to see the contracts and stops for each.')}
      ${acc > 1 ? kv(`Across ${acc} accounts (copy trading)`, `${$(-budget * acc)} risk on each trade`) : ''}
      <button type="button" class="btn ghost sm tl-plcopy">Copy my plan</button>`;
    return { budget, rows, losers, perDay, acc };
  }
  function addTicker() {
    const v = k => el.querySelector(`[data-at="${k}"]`).value.trim(), sym = v('sym').toUpperCase().replace(/[^A-Z0-9!]/g, ''), tick = num(v('tick')), ptick = num(v('ptick')), m = el.querySelector('.tl-atm');
    if (!sym || !(tick > 0) || !(ptick > 0)) { m.textContent = 'Type the ticker, its tick size and what one tick is worth for one contract.'; m.className = 'tl-atm r'; return; }
    if (Object.keys(S.plcus).length >= 12 && !S.plcus[sym]) { m.textContent = 'You can add up to 12 of your own tickers.'; m.className = 'tl-atm r'; return; }
    S.plcus[sym] = { tick, ptick }; cusC(sym, S.plcus[sym]); if (!S.plsyms.includes(sym)) S.plsyms.push(sym);
    save(); paint(); boot(); const a = el.querySelector('.tl-addt'); a.open = true; const mm = el.querySelector('.tl-atm'); mm.textContent = `${sym} added: ${$(ptick)} a tick, ${$(ptick / tick)} a point. Type your usual stop for it below.`; mm.className = 'tl-atm';
  }
  function copyPlan(cp) {
    const r = plan(); if (!r) return;
    const mode = S.plmode === 'n' ? `${S.pln} losers to fail it` : S.plmode === 'pct' ? `${N(num(S.plpct))}% a trade` : `${$(r.budget)} a trade`;
    const lines = [S.plname || 'My plan', `Account ${$(num(S.plsize) || 0)} · drawdown ${$(num(S.pldd))} ${S.pltype === 'static' ? 'static' : S.pltype === 'eod' ? 'EOD' : 'intraday'}`, `Risk per trade ${$(r.budget)} (${mode}) · ${r.losers} losers in a row before the drawdown`];
    for (const k of S.plsyms) { const ok = QS.map(q => [q, stopFor(k, q, r.budget)]).filter(([, st]) => st >= C[k][1] * 4).slice(0, 6); if (ok.length) lines.push(`${k}: ` + ok.map(([q, st]) => `${q} = ${N(st)} pts`).join(' · ')); }
    for (const x of r.rows) if (!x.bad) lines.push(`Best fit ${x.k}: ${x.q} contracts, ${N(x.st)} pt stop`);
    if (Number.isFinite(r.perDay)) lines.push(`Stop for the day after ${r.perDay} full loser${r.perDay === 1 ? '' : 's'}`);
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
    const pb = budgetOf(); if (pb > 0) { const fitq = Math.floor(pb / (rp * pv) + 1e-9), over = risk - pb;
      O('rr').innerHTML += kv(`Your plan risks ${$(pb)} a trade`, over > 0.005 ? `this trade is ${$(over)} over` : 'this trade fits', over > 0.005 ? 'r' : 'g') + kv(`Most ${S.rsym} that fit your plan at this stop`, fitq ? `${fitq}` : 'not even 1', fitq ? '' : 'r'); }
    // win rate and profit target live here now (J 5:10pm ET 16 Dec: the plan box is just stops)
    if (has) { const wr = Math.min(99, Math.max(1, num(S.plwr) > 0 ? num(S.plwr) : 50)) / 100, ev = (wr * R - (1 - wr)) * risk, tgt = num(S.pltgt), win = wp * pv * q;
      O('rr').innerHTML += kv(`Average per trade at ${N(wr * 100, 0)}% wins`, `${ev >= 0 ? '+' : ''}${$(ev)}`, ev > 0 ? 'g' : 'r')
        + (tgt > 0 ? kv('Winners to the profit target', `${Math.ceil(tgt / win - 1e-9)} in a row`) + kv(`Trades to the target at ${N(wr * 100, 0)}% wins`, ev > 0 ? `about ${Math.ceil(tgt / ev)}` : 'never, it loses over time', ev > 0 ? '' : 'r') : ''); }
  }
  function prop() {
    const size = num(S.plsize), dd = num(S.pldd), bal = Number.isFinite(num(S.pbal)) ? num(S.pbal) : size, peak = Math.max(bal, Number.isFinite(num(S.ppeak)) ? num(S.ppeak) : bal, size), pt = S.pltype;
    const pf = O('pfrom'); if (pf) pf.innerHTML = size > 0 && dd > 0 ? `From your plan: <b>${$(size)}</b> account · <b>${$(dd)}</b> ${pt === 'static' ? 'static' : pt === 'eod' ? 'EOD' : 'intraday'} drawdown. Change them in box 01.` : 'Type the account size and drawdown in box 01 first.';
    if (!(size > 0) || !(dd > 0)) return O('prop').innerHTML = '';
    // static: the limit never moves. EOD / intraday: it follows your highest balance up, and stops at the starting size.
    const limit = pt === 'static' ? size - dd : Math.min(size, peak - dd), room = bal - limit, pct = Math.max(0, Math.min(100, room / dd * 100));
    if (!C[S.psym]) S.psym = psyms()[0]; const stop = num(S.plstops[S.psym]), [pv] = C[S.psym], per = stop > 0 ? stop * pv : NaN, pb = budgetOf();
    const rows = Number.isFinite(per) && room > 0 ? [1, 2, 3, 5].map(k => { const n = Math.floor(room / k / per + 1e-9); return kv(`Survive ${k} full stop${k > 1 ? 's' : ''} in a row`, n ? `up to ${n} ${S.psym}` : 'too big, even 1', n ? '' : 'r'); }).join('') : '';
    O('prop').innerHTML = `<div class="tl-bigs">${big($(room), room > 0 ? 'room before the limit' : 'past the limit', room <= 0 ? 'r' : pct < 35 ? 'a' : 'g')}${big($(limit), 'the account ends at', '')}</div>
      <div class="tl-bar tl-room"><i class="${pct < 35 ? 'low' : ''}" style="width:${pct}%"></i></div>
      ${kv('Room left', N(pct, 0) + '% of the drawdown')}${pb > 0 && room > 0 ? kv(`Full losers at your plan's ${$(pb)} before the limit`, `${Math.floor(room / pb + 1e-9)}`, room / pb < 3 ? 'r' : '') : ''}${Number.isFinite(per) ? '' : hint(`Type your usual stop for ${S.psym} in box 01 to see sizes.`)}${rows.replace(/Survive (\d) full stop(s?) in a row/g, `Survive $1 full ${N(stop)} pt stop$2`)}
      ${hint(pt === 'static' ? 'Static: the limit stays where it started.' : pt === 'eod' ? 'EOD: the limit follows your best end-of-day balance up, and stops at the starting size.' : 'Intraday: the limit follows your best balance during the day, open profit included at most firms.')}`;
  }
  const cv = k => el.querySelector(`[data-cv="${k}"]`);
  function conv(from) {
    const [pv, tk] = C[S.csym], q = num(S.cq) > 0 ? num(S.cq) : 1;
    let pts = from === 'ticks' ? num(cv('ticks').value) * tk : from === 'usd' ? num(cv('usd').value) / pv / q : from === 'pts' ? num(cv('pts').value) : num(S.cpts);
    if (!Number.isFinite(pts)) { for (const k of ['pts', 'ticks', 'usd']) if (k !== from) cv(k).value = ''; return O('conv').innerHTML = hint('Type a number in any box.'); }
    S.cpts = +pts.toFixed(4);
    if (from !== 'pts') cv('pts').value = +pts.toFixed(4); if (from !== 'ticks') cv('ticks').value = +(pts / tk).toFixed(2); if (from !== 'usd') cv('usd').value = +(pts * pv * q).toFixed(2);
    O('conv').innerHTML = `<div class="tl-bigs">${big($(pts * pv * q), `${N(pts)} points × ${N(q)} ${S.csym}`, 'g')}${big(N(pts / tk, 0), 'ticks', '')}</div>` + kv(`1 point on ${S.csym}`, $(pv)) + kv(`1 tick (${tk}) on ${S.csym}`, $(pv * tk))
;
  }
  // box 04 reference: tickers run across, one row per fact (J 5:15pm ET 16 Dec)
  function ref() {
    const ks = Object.keys(C), w = O('ref'); if (!w) return;
    const row = (lab, f) => `<tr><th>${lab}</th>${ks.map(k => `<td>${f(k, C[k])}</td>`).join('')}</tr>`;
    w.innerHTML = `<div class="tl-tblw"><table class="tl-tbl tl-reftbl"><thead><tr><th></th>${ks.map(k => `<th class="${k === S.csym ? 'on' : ''}${S.plcus[k] ? ' cus' : ''}" data-rk="${k}">${k}</th>`).join('')}</tr></thead><tbody>
      ${row('Name', (k, c) => `<small>${esc(c[2].replace(/ \(your .*\)$/, '').replace(/^Your ticker · .*$/, 'Your ticker'))}</small>`)}
      ${row('Tick size', (k, c) => N(c[1], 4))}${row('1 tick', (k, c) => `<b>${$(c[0] * c[1])}</b>`)}${row('1 point', (k, c) => `<b>${$(c[0])}</b>`)}
      ${row('Ticks in a point', (k, c) => N(1 / c[1], 2))}${row('10 points', (k, c) => $(c[0] * 10))}
      ${row('Mini / micro', k => PAIR[k] ? `= 10 ${PAIR[k]}` : Object.keys(PAIR).find(m => PAIR[m] === k) ? `1/10 ${Object.keys(PAIR).find(m => PAIR[m] === k)}` : '·')}
      </tbody></table></div><p class="tl-hint">Tap a ticker to use it in the calculator. Prices are per contract; check your broker for fees.</p>`;
  }
  const all = () => { plan(); rr(); prop(); };
  const boot = () => { tpls(); planStops(); all(); conv(); ref(); };
  boot();

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cv) { conv(t.dataset.cv); save(); return; }
    if (t.dataset.at) return;
    if (t.dataset.us) { S.plstops[t.dataset.us] = t.value.trim(); save(); plan(); prop(); return; }
    const k = t.dataset.k; if (!k) return;
    S[k] = t.tagName === 'SELECT' ? t.value : t.value.trim();
    save(); if (k === 'csym' || k === 'cq') { conv(); ref(); } else all();
    if (k === 'plname') tpls();
  });
  el.addEventListener('toggle', e => { if (e.target.classList?.contains('tl-more')) { S.plmore = e.target.open; save(); } }, true);
  el.addEventListener('click', e => {
    const hd = e.target.closest('.tl-cx > h3');
    if (hd) { const c = hd.parentNode, k = c.dataset.c, shut = c.classList.toggle('tl-cl'); shut ? open.delete(k) : open.add(k); S.tlopen = [...open]; save(); return; }
    if (e.target.closest('.tl-atgo')) return addTicker();
    const rk = e.target.closest('[data-rk]');
    if (rk) { S.csym = rk.dataset.rk; const cs = el.querySelector('select[data-k="csym"]'); if (cs) cs.value = S.csym; save(); conv(); ref(); return; }
    const px = e.target.closest('[data-pcx]');
    if (px) { const k = px.dataset.pcx; delete S.plcus[k]; if (C0[k]) C[k] = C0[k].slice(); else { delete C[k]; S.plsyms = S.plsyms.filter(x => x !== k); for (const f of ['rsym', 'psym', 'csym']) if (S[f] === k) S[f] = 'MES'; } save(); paint(); boot(); return; }
    const sv = e.target.closest('.tl-plsave');
    if (sv) { const name = String(S.plname || '').trim() || 'My plan', t = Object.fromEntries(PF.map(k => [k, JSON.parse(JSON.stringify(S[k] ?? ''))])); t.plname = name;
      const i = S.pltpls.findIndex(x => x.plname === name); if (i >= 0) S.pltpls[i] = t; else { if (S.pltpls.length >= 20) S.pltpls.shift(); S.pltpls.push(t); }
      save(); tpls(); sv.textContent = i >= 0 ? 'Updated ✓' : 'Saved ✓'; setTimeout(() => { sv.textContent = 'Save as template'; }, 1600); return; }
    const tl = e.target.closest('[data-tpl]');
    if (tl) { const t = S.pltpls[+tl.dataset.tpl]; if (!t) return; for (const k of PF) if (k in t) S[k] = JSON.parse(JSON.stringify(t[k])); S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plsyms = (S.plsyms || []).filter(k => C[k]); save(); paint(); boot(); return; }
    const td = e.target.closest('[data-tpld]');
    if (td) { S.pltpls.splice(+td.dataset.tpld, 1); save(); tpls(); return; }
    const ps = e.target.closest('[data-ps]');
    if (ps) { const k = ps.dataset.ps, on = !S.plsyms.includes(k); S.plsyms = on ? Object.keys(C).filter(x => x === k || S.plsyms.includes(x)) : S.plsyms.filter(x => x !== k); ps.classList.toggle('on', on); save(); planStops(); all(); return; }
    const cp = e.target.closest('.tl-plcopy');
    if (cp) return copyPlan(cp);
    const b = e.target.closest('[data-seg] button'); if (!b) return;
    const g = b.parentNode; S[g.dataset.seg] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    save(); if (g.dataset.seg === 'plmode') planStops(); all();
  });
}
