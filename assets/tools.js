// Member Zone TRADING PLAN tab (was Prop Plan; renamed J 5:10pm ET 16 Dec, works for live accounts too) (open to every tier): the plan builder, then risk / reward, prop drawdown room and
// points-ticks-dollars. Trimmed 16 Dec (J 3:46am ET): position size calculator and contract table removed. All of it is worked out in the browser; the numbers a member types
// are saved on their account (acct-prefs, key oneind_jr_tools) so they are there next time.
import * as P from '/assets/acct-prefs.js?v=2';
import { accounts as propAccts, progress as propProg } from '/assets/propcore.js?v=4';
import { pnl as tradePnl } from '/assets/journal.js?v=115';

// ticker: [$ per point, tick size, name]
const C = { ES: [50, .25, 'S&P 500'], MES: [5, .25, 'Micro S&P 500'], NQ: [20, .25, 'Nasdaq 100'], MNQ: [2, .25, 'Micro Nasdaq'], YM: [5, 1, 'Dow'], MYM: [.5, 1, 'Micro Dow'],
  RTY: [50, .1, 'Russell 2000'], M2K: [5, .1, 'Micro Russell'], GC: [100, .1, 'Gold'], MGC: [10, .1, 'Micro gold'], CL: [1000, .01, 'Crude oil'], MCL: [100, .01, 'Micro crude'] };
const C0 = JSON.parse(JSON.stringify(C));
const PAIR = { ES: 'MES', NQ: 'MNQ', YM: 'MYM', RTY: 'M2K', GC: 'MGC', CL: 'MCL' };
const DEF = { plname: 'My plan', plsize: 50000, pldd: 2500, pltype: 'eod', pltgt: 3000, pldaily: 1000, plmode: 'n', pln: 10, plrisk: 250, plpct: 10, pltpls: [], plr: 2, plwr: 50, placc: 1, plsyms: ['MES', 'MNQ'], plqty: {}, plstops: {},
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
  if (!['man', 'prop'].includes(S.plsrc)) S.plsrc = Array.isArray(S.placts) && S.placts.length ? 'prop' : 'man'; /* Enter my numbers | Use my prop accounts (J 6:07pm ET 16 Dec) */
  S.plstops = { ...(S.plstops || {}) }; if (!S.stp0) { S.stp0 = 1; const OLD = { ES: 10, MES: 10, NQ: 30, MNQ: 30, YM: 60, MYM: 60, RTY: 8, M2K: 8, GC: 8, MGC: 8, CL: .3, MCL: .3 }; for (const k in OLD) if (+S.plstops[k] === OLD[k]) delete S.plstops[k]; } /* stops start at 0 unless you set them (J 5:55pm ET 16 Dec) */ S.plqty = { ...(S.plqty || {}) }; if (!Array.isArray(S.pltpls)) S.pltpls = []; if (!['n', 'usd', 'pct', 'auto'].includes(S.plmode)) S.plmode = 'n'; if (!S.plauto0) { S.plauto0 = 1; S.plmode = 'auto'; } /* Auto = default for prop accounts (J 6:55pm ET 16 Dec) */
  if (!S.pctdd) { S.pctdd = 1; if (+S.plpct === 1) S.plpct = 10; } /* % per trade is now % of the DRAWDOWN, not the account (J 5:23pm ET 16 Dec) */ if (!Array.isArray(S.plsyms)) S.plsyms = DEF.plsyms.slice(); S.plsyms = S.plsyms.filter(k => C[k]);
  const save = () => P.set(KEY, JSON.stringify(S));
  let PA = null, TR = [];
  if (typeof S.pldllon !== 'boolean') S.pldllon = false; /* DLL hidden until you tap + Add a DLL (J 6:18pm ET 16 Dec) */
  S.plby = S.plby && typeof S.plby === 'object' && !Array.isArray(S.plby) ? S.plby : {}; /* prop account id -> saved plan name, read by the Prop tracker */
  // boxes 02 and 03 only offer the tickers picked in the plan (J 5:15pm ET 16 Dec: tie 1-3 together)
  const psyms = () => S.plsyms.length ? S.plsyms : Object.keys(C);
  const selP = k => { if (!psyms().includes(S[k])) S[k] = psyms()[0]; return `<select data-k="${k}" aria-label="Ticker" data-selp>${psyms().map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`; };
  const sel = k => `<select data-k="${k}" aria-label="Ticker">${Object.keys(C).map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
  const inp = (k, lab, pre, ph) => `<label class="tl-f"><span>${lab}</span><span class="tl-in">${pre ? `<i>${pre}</i>` : ''}<input data-k="${k}" inputmode="decimal" autocomplete="off" value="${S[k] === '' || S[k] == null ? '' : S[k]}" placeholder="${ph || ''}"></span></label>`;
  const seg = (k, opts) => `<span class="tl-seg hmseg" data-seg="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;

  // the calculators under the plan start folded (J 8:27pm ET 15 Dec); tap a title to open one, kept open on the account
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!S.tlc0) { S.tlc0 = 1; S.tlopen = (Array.isArray(S.tlopen) ? S.tlopen : []).filter(k => k !== 'conv'); } /* Tick table folded by default (J 6:41pm ET 16 Dec); tap its title to open */
  const open = new Set(Array.isArray(S.tlopen) ? S.tlopen : []);
  const paBox = lab => `<div class="tl-f tl-paf"><span>${lab}</span><details class="tl-pa"><summary><span class="tl-pas">${PA === null ? 'Loading your accounts…' : 'None picked (tap to pick)'}</span><b>▾</b></summary><div class="tl-pam"></div></details><small class="tl-ddsrc"></small></div>`;
  let TKO = false; /* ticker panel open (step 3 removed, J 7:31pm ET 16 Dec) */
  const paint = () => { el.innerHTML = `<div class="tl">
    <div class="tl-head"><h2>Trading Plan</h2></div>
    <div class="tl-grid">
      <section class="tl-card tl-wide tl-plan src-${S.plsrc}" data-c="plan"><h3><b>01</b> Your trading plan</h3>
        <div class="tl-pl">
          <div class="tl-plin">
            <label class="tl-f tl-srcf"><span>Plan from</span>${seg('plsrc', [['man', '✎ Enter my numbers'], ['prop', '👥 Analyze my prop account']])}</label>
            ${S.plsrc === 'prop' ? `<div class="tl-stp">Pick your prop accounts</div>${paBox('Prop accounts on this plan')}` : ''}
            ${S.plsrc === 'prop' ? '' : `<div class="tl-stp">Set your drawdown</div><div class="tl-row tl-ddrow">${inp('pldd', 'Account drawdown', '$')}${S.pldllon ? `<div class="tl-dllf">${inp('pldaily', 'Daily loss limit (DLL)', '$', '1000')}<button type="button" class="tl-dllx" data-dll="0" title="Remove the DLL" aria-label="Remove the DLL">✕</button></div>` : `<div class="tl-f tl-dlladd"><span>&nbsp;</span><button type="button" class="btn ghost sm" data-dll="1">+ Add a DLL</button></div>`}</div><label class="tl-f tl-ddt"><span>Drawdown type</span>${seg('pltype', [['static', 'Static'], ['eod', 'EOD trailing'], ['intraday', 'Intraday trailing']])}</label>`}
            <div class="tl-stp">Size each trade</div>
            <div class="tl-szbx"><label class="tl-f"><span>Size each trade by</span>${seg('plmode', [['auto', 'Auto'], ['n', 'Losers to fail it'], ['usd', '$ per trade'], ['pct', '% per trade']])}</label>
            <span class="tl-autol" data-plm="auto">${S.plsrc === 'prop' ? 'Worked out from the account&#39;s drawdown left.' : 'Worked out from your drawdown.'} Pick a loss option.</span>
            <span class="tl-in" data-plm="n"><input data-k="pln" inputmode="decimal" autocomplete="off" value="${S.pln}"></span>
            <span class="tl-in" data-plm="usd"><i>$</i><input data-k="plrisk" inputmode="decimal" autocomplete="off" value="${S.plrisk}"></span>
            <span class="tl-in" data-plm="pct"><input data-k="plpct" inputmode="decimal" autocomplete="off" value="${S.plpct ?? ''}" placeholder="10"><i style="padding-right:12px">%</i></span>
            <div class="tl-szr"></div></div>
            <div class="tl-stp">Name and save your plan</div>
            <div class="tl-plnm"><label class="tl-f"><span>Plan name</span><span class="tl-in"><input data-k="plname" autocomplete="off" value="${String(S.plname || '').replace(/"/g, '&quot;')}" maxlength="40"></span></label><button type="button" class="btn sm tl-plsave">Save plan</button></div>
            <small class="tl-svm" aria-live="polite"></small>
            <div class="tl-tpls"></div>
            <div class="tl-stp">Put the plan on your accounts</div>
            <div class="tl-put"><details class="tl-pa tl-pa2"><summary><span class="tl-puts">Loading your accounts…</span><b>▾</b></summary><div class="tl-putm"></div></details><button type="button" class="btn sm tl-putgo">Save to accounts</button><small class="tl-putmsg" aria-live="polite"></small></div>
          </div>
          <div class="tl-out tl-plout"><div data-o="plan"></div><div class="tl-rrow"><div class="tl-rail" data-o="rail"></div><div class="tl-ratio" data-o="ratio"></div></div><div class="tl-tkp"${TKO ? '' : ' hidden'}><div class="tl-tkph"><b>Add your own ticker</b><button type="button" class="tl-tkx" data-tkx aria-label="Close">✕</button></div>
            <details class="tl-addt" open><summary>+ Add a ticker</summary>
              <div class="tl-row3"><label class="tl-f"><span>Ticker</span><span class="tl-in"><input data-at="sym" autocomplete="off" maxlength="8" placeholder="e.g. MBT"></span></label><label class="tl-f"><span>Tick size</span><span class="tl-in"><input data-at="tick" inputmode="decimal" autocomplete="off" placeholder="0.25"></span></label><label class="tl-f"><span>$ per tick</span><span class="tl-in"><i>$</i><input data-at="ptick" inputmode="decimal" autocomplete="off" placeholder="1.25"></span></label></div>
              <button type="button" class="btn sm tl-atgo">Add ticker</button><p class="tl-atm" aria-live="polite"></p></details>
          </div></div>
        </div>
      </section>
      <section class="tl-card tl-wide tl-cx${open.has('conv') ? '' : ' tl-cl'}" data-c="conv"><h3><b>02</b> Tick table</h3><p class="tl-sub">What a tick and a point are worth on each ticker, and a quick calculator.</p>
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
  const PF = ['plname', 'plsize', 'pldd', 'pltype', 'pltgt', 'pldaily', 'plmode', 'pln', 'plrisk', 'plpct', 'plr', 'plwr', 'plsrc', 'pldllon', 'plsyms', 'plstops', 'placts'];
  const QS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
  // ── prop accounts on this plan, from the Prop tracker (J 5:25pm ET 16 Dec): pick single accounts, all, or a whole firm
  S.placts = Array.isArray(S.placts) ? S.placts : [];
  const linked = () => (PA || []).filter(a => S.placts.includes(a.id));
  const firmsOf = L => Object.entries(L.reduce((m, a) => (m[a.firm] = (m[a.firm] || 0) + 1, m), {})).map(([f, n]) => `${esc(f)} ${n}`).join(' · ');
  const ddWarn = (L, dd) => { const ds = [...new Set(L.map(a => a.dd).filter(x => x > 0))]; if (!ds.length) return ''; const lo = Math.min(...ds);
    return lo < dd - .005 ? `<p class="tl-hint r">Your smallest picked account has a ${$(lo)} drawdown, under the plan's ${$(dd)}. <button type="button" class="btn ghost sm" data-usedd="${lo}">Use ${$(lo)}</button></p>`
      : ds.length > 1 ? hint(`Your picked accounts have drawdowns of ${ds.sort((a, b) => a - b).map(x => $(x)).join(', ')}. The plan should fit the smallest.`) : ''; };
  function acctPick() {
    const sm = el.querySelector('.tl-pas'), w = el.querySelector('.tl-pam'); if (!sm || !w) return;
    if (PA === null) return;
    if (!PA.length) { sm.textContent = 'No prop accounts yet'; w.innerHTML = `<p class="tl-hint">Add accounts in the <a href="/members/props/">Prop tracker</a> to link them here.</p>`; return; }
    const lk = linked(); sm.textContent = lk.length ? `${lk.length} of ${PA.length} accounts · ${firmsOf(lk).replace(/&amp;/g, '&')}` : 'None picked (tap to pick)';
    const firms = [...new Set(PA.map(a => a.firm))];
    w.innerHTML = `<div class="tl-patop"><button type="button" data-paall="1">All</button><button type="button" data-paall="0">None</button>${firms.length > 1 ? `<i class="tl-padiv"></i>${firms.map(f => { const fa = PA.filter(a => a.firm === f), n = fa.filter(a => S.placts.includes(a.id)).length; return `<button type="button" data-pafirm="${esc(f)}" class="${n === fa.length ? 'on' : n ? 'half' : ''}">${esc(f)} <i>${n}/${fa.length}</i></button>`; }).join('')}` : ''}</div>
      <div class="tl-pal">${PA.map(a => `<label class="${S.placts.includes(a.id) ? 'on' : ''}"><input type="checkbox" data-paid="${a.id}"${S.placts.includes(a.id) ? ' checked' : ''}><span class="tl-pan"><b>${esc(a.firm)} ${esc(a.name)}</b><small>${a.stage === 'eval' ? 'Eval' : a.stage === 'live' ? 'Live' : 'Funded'}${a.dd ? ` · ${$(a.dd)} ${a.ddt === 'static' ? 'static' : a.ddt === 'intraday' ? 'intraday' : 'EOD'} drawdown` : ''}</small></span></label>`).join('')}</div>`;
  }
  const loadPA = async () => { let p, j; try { [p, j] = await Promise.all(['/api/props', '/api/journal'].map(u => fetch(u, { credentials: 'same-origin' }).then(r => r.json()).catch(() => null))); } catch { p = null; }
    TR = (j && Array.isArray(j.trades)) ? j.trades : [];
    PA = p && Array.isArray(p.entries) ? propAccts(p.entries).filter(a => a.id != null && a.stage !== 'blown') : [];
    const ids = new Set(PA.map(a => a.id)); S.placts = S.placts.filter(i => ids.has(i)); acctPick(); putBox(); plan(); };
  // last step (J 7:02pm ET 16 Dec): pick prop accounts and put this plan on them. One plan per account; the Prop tracker cards show it.
  let PUT = null;
  function putBox() {
    const sm = el.querySelector('.tl-puts'), w = el.querySelector('.tl-putm'); if (!sm || !w || PA === null) return;
    if (!PA.length) { sm.textContent = 'No prop accounts yet'; w.innerHTML = `<p class="tl-hint">Add accounts in the <a href="/members/props/">Prop tracker</a> first.</p>`; return; }
    const name = String(S.plname || '').trim() || 'My plan';
    if (!PUT || PUT.name !== name) PUT = { name, ids: new Set(PA.filter(a => S.plby[String(a.id)] === name || (S.plsrc === 'prop' && S.placts.includes(a.id))).map(a => String(a.id))) };
    sm.textContent = PUT.ids.size ? `${PUT.ids.size} of ${PA.length} accounts picked` : 'Pick accounts (tap to open)';
    w.innerHTML = `<div class="tl-patop"><button type="button" data-putall="1">All</button><button type="button" data-putall="0">None</button></div><div class="tl-pal">${PA.map(a => { const id = String(a.id), on = PUT.ids.has(id), other = S.plby[id] && S.plby[id] !== name ? S.plby[id] : ''; return `<label class="${on ? 'on' : ''}"><input type="checkbox" data-putid="${id}"${on ? ' checked' : ''}><span class="tl-pan"><b>${esc(a.firm)} ${esc(a.name)}</b><small>${a.stage === 'eval' ? 'Eval' : a.stage === 'live' ? 'Live' : 'Funded'}${other ? ` · on "${esc(other)}" now` : S.plby[id] === name ? ' · on this plan' : ''}</small></span></label>`; }).join('')}</div>`;
  }
  function tpls() {
    const w = el.querySelector('.tl-tpls'); if (!w) return;
    w.innerHTML = S.pltpls.length ? `<span>Saved plans</span>${S.pltpls.map((t, i) => `<span class="tl-tpl${t.plname === S.plname ? ' on' : ''}"><button type="button" data-tpl="${i}">${esc(t.plname || 'Plan ' + (i + 1))}</button><button type="button" data-tpld="${i}" aria-label="Delete ${esc(t.plname || '')}">✕</button></span>`).join('')}` : '';
  }
  function planStops() {
    el.querySelectorAll('[data-plm]').forEach(x => { x.hidden = x.dataset.plm !== S.plmode; });
    el.querySelectorAll('select[data-selp]').forEach(x => { const k = x.dataset.k; if (!psyms().includes(S[k])) S[k] = psyms()[0]; x.innerHTML = psyms().map(s => `<option${S[k] === s ? ' selected' : ''}>${s}</option>`).join(''); });
  }
  const planDD = () => { if (S.plsrc !== 'prop') return num(S.pldd); const ds = (PA ? linked() : []).map(a => +a.dd).filter(x => x > 0); return ds.length ? Math.min(...ds) : NaN; };
  const selAcct = () => { const lk = PA ? linked() : []; return lk.find(x => String(x.id) === String(S.plsel)) || lk[0] || null; };
  const autoBase = () => { const a = S.plsrc === 'prop' ? selAcct() : null; if (a) { const p = propProg(a, TR, tradePnl); if (p.ddLeft != null && p.ddLeft > 0) return Math.min(p.ddLeft, planDD() || Infinity); } return planDD(); };
  const budgetOf = () => { if (S.plmode === 'auto') { const b = autoBase(), n = +S.plautoN || 10; return b > 0 ? b / n : NaN; } const dd = planDD(); /* prop mode: the picked accounts' drawdown, not the manual box (J 6:25pm ET 16 Dec) */
    return S.plmode === 'n' ? (num(S.pln) >= 1 && dd > 0 ? dd / num(S.pln) : NaN) : S.plmode === 'pct' ? (dd > 0 && num(S.plpct) > 0 ? dd * num(S.plpct) / 100 : NaN) : num(S.plrisk); };
  // the stop for q contracts of ticker k at this risk, rounded DOWN to a whole tick so the loss never passes the risk
  const stopFor = (k, q, b) => { const [pv, tk] = C[k]; return +(Math.floor(b / (q * pv) / tk + 1e-9) * tk).toFixed(4); };
  // most contracts whose stop is still at least your usual stop
  // default stops per ticker (J 7:03pm ET 16 Dec; 15 for ES/MES); a stop you type wins
  const STOPD = { ES: 15, MES: 15, NQ: 30, MNQ: 30, YM: 60, MYM: 60, RTY: 8, M2K: 8, GC: 8, MGC: 8, CL: .3, MCL: .3 };
  const usOf = k => { const v = num(S.plstops[k]); return v > 0 ? v : STOPD[k] || NaN; };
  const fitOf = (k, b) => { const [pv] = C[k], us = usOf(k); return us > 0 ? Math.floor(b / (us * pv) + 1e-9) : NaN; };
  function rail() { const r = O('rail'); if (!r) return;
    r.innerHTML = `<span class="tl-raill">Tickers</span>${Object.keys(C).map(k => `<button type="button" data-ps="${k}" class="${S.plsyms.includes(k) ? 'on' : ''}${S.plcus[k] ? ' cus' : ''}" title="${esc(C[k][2])}">${k}${S.plcus[k] ? `<i data-pcx="${k}" title="Remove your ${k}">✕</i>` : ''}</button>`).join('')}<button type="button" class="tl-railadd" data-tkadd aria-expanded="${TKO}" title="Add your own ticker">+</button>`; }
  function ratio(b) {
    rail();
    const w = O('ratio'); if (!w) return;
    if (!(b > 0) || !S.plsyms.length) { w.dataset.ks = ''; return w.innerHTML = b > 0 ? `<div class="tl-addtk"><b>Select a ticker</b><p>Pick the tickers you trade from the list on the left to see your max stop for each.</p></div>` : ''; } /* box goes away once a ticker is picked (J 7:09pm ET 16 Dec) */
    const ks = S.plsyms, fit = Object.fromEntries(ks.map(k => [k, fitOf(k, b)]));
    const qs = [...new Set([...QS, ...ks.map(k => fit[k]).filter(q => q >= 1 && q <= 200)])].sort((a, c) => a - c)
      .filter(q => ks.some(k => { const st = stopFor(k, q, b), us = usOf(k) || st; return st >= C[k][1] && st <= us * 6; }) || ks.some(k => fit[k] === q));
    const cell = (k, q) => { const st = stopFor(k, q, b), [pv, tk] = C[k], us = usOf(k);
      if (st < tk) return '<td class="tl-x">·</td>';
      const cls = q === fit[k] ? 'tl-fit' : us > 0 && st < us * .4 ? 'r' : us > 0 && st >= us * .6 && st <= us * 1.6 ? 'g' : '';
      return `<td class="${cls}" title="${q} ${k} with a ${N(st)} pt stop risks ${$(st * pv * q)}">${N(st)}<small> pts</small></td>`; };
    const tb = `${qs.map(q => `<tr><td class="tl-q">${q}</td>${ks.map(k => cell(k, q)).join('')}</tr>`).join('')}`, key = ks.join(',');
    if (w.dataset.ks === key && w.querySelector('tbody')) { w.querySelector('.tl-rth h4').textContent = `Max stop for ${$(b)} a trade`; w.querySelector('tbody').innerHTML = tb; return; } /* typing a stop keeps the boxes (and focus) in place */
    w.dataset.ks = key;
    w.innerHTML = `<div class="tl-rth"><div class="tl-rthh"><h4>Max stop for ${$(b)} a trade</h4></div><p>Type your stop above each ticker. Cells = widest stop for that many contracts. <i class="tl-fitk">Boxed</i> = most contracts that fit your stop, <i class="g">green</i> = close to it, <i class="r">red</i> = very tight.</p></div>
      <div class="tl-tblw"><table class="tl-tbl tl-rtbl"><thead><tr class="tl-stin"><th>Your stop</th>${ks.map(k => `<th><span class="tl-in"><input data-us="${k}" inputmode="decimal" autocomplete="off" placeholder="${STOPD[k] || 0}" value="${Number.isFinite(usOf(k)) ? usOf(k) : ''}" aria-label="Your ${k} stop in points"><i>pts</i></span></th>`).join('')}</tr><tr><th>Contracts</th>${ks.map(k => `<th>${k} max stop<small>${C[k][2]} · ${$(C[k][0])} a pt</small></th>`).join('')}</tr></thead>
      <tbody>${tb}</tbody></table></div>`;
    if (TKO) requestAnimationFrame(tkPos);
  }
  // pick one linked account: its drawdown left from the journal trades tagged with it, and how many plan-sized losers it can still take (J 5:37pm ET 16 Dec)
  const dayKey = ms => { const d = new Date(ms); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
  function acctNow(lk, budget, daily) {
    if (!lk.length) return '';
    const a = lk.find(x => String(x.id) === String(S.plsel)) || lk[0], id = String(a.id), p = propProg(a, TR, tradePnl); if (a.dll > 0) daily = a.dll; /* each account's own DLL from the Prop tracker */
    const opt = lk.map(x => `<option value="${x.id}"${x === a ? ' selected' : ''}>${esc(x.firm)} ${esc(x.name)}${x.stage === 'eval' ? ' · Eval' : x.stage === 'live' ? ' · Live' : ' · Funded'}</option>`).join('');
    const today = dayKey(Date.now()), tp = TR.filter(t => Array.isArray(t.pa) && t.pa.some(x => String(x) === id) && dayKey(t.at) === today).reduce((s, t) => s + tradePnl(t) * ((t.pm && +t.pm[id]) || 1), 0);
    const left = p.ddLeft, lose = left != null ? Math.max(0, Math.floor(left / budget + 1e-9)) : NaN, dRoom = daily > 0 ? Math.max(0, daily + Math.min(0, tp)) : NaN, dLose = Number.isFinite(dRoom) ? Math.floor(dRoom / budget + 1e-9) : NaN, toGo = p.goal ? p.goal - p.pnl : NaN;
    const tone = n => n >= 5 ? 'g' : n >= 3 ? 'a' : 'r', ddt = a.ddt === 'static' ? 'static' : a.ddt === 'intraday' ? 'intraday trailing' : 'EOD trailing';
    const used = a.dd > 0 && left != null ? Math.max(0, a.dd - left) : NaN, pctUsed = Number.isFinite(used) ? Math.min(100, used / a.dd * 100) : 0;
    const bar = Number.isFinite(used) ? `<div class="tl-ddb"><div class="tl-ddbt"><span>Current drawdown · ${esc(a.firm)} ${esc(a.name)}</span><b class="${pctUsed >= 70 ? 'r' : pctUsed >= 40 ? 'a' : 'g'}">${$(Math.max(0, left))} left</b></div><div class="tl-ddbb"><i style="width:${pctUsed.toFixed(1)}%"></i></div><small>${$(used)} used of ${$(a.dd)}${p.lim != null ? ` · fails at ${$(p.lim)}` : ''} · from your journal trades</small></div>` : '';
    return { left: Number.isFinite(used) ? Math.max(0, left) : NaN, bar, sel: `<label class="tl-acs"><span>Account</span><select data-k="plsel">${opt}</select></label>`,
      tiles: p.ddHit ? `<div class="tl-st r tl-stw"><b>Past its drawdown</b><span>by your journal. Mark it blown in the Prop tracker if it is.</span></div>`
        : `${st(left != null ? $(left) : '·', 'Drawdown left', left != null ? tone(lose) : '')}${st(Number.isFinite(lose) ? lose : '·', 'Losers before it fails', tone(lose))}${st(Number.isFinite(dLose) ? dLose : '·', 'Losers left today', Number.isFinite(dLose) && !dLose ? 'r' : '')}`,
      line: `Balance ${$(p.bal)}${p.lim != null ? ` · fails at ${$(p.lim)} (${ddt})` : ''} · today ${tp >= 0 ? '+' : ''}${$(tp)}${Number.isFinite(toGo) ? ` · ${toGo > 0 ? $(toGo) + ' to the ' + (a.stage === 'eval' ? 'profit' : 'payout') + ' target' : 'target reached'}` : ''} · from ${p.n} journal trade${p.n === 1 ? '' : 's'}, not live` };
  }
  // OPTIONS (J 6:47pm ET 16 Dec): every 'losers to fail it' choice and the $ per trade it gives, as bars. Tap one to use it.
  const LOSE = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25];
  function opts(base, budget, label) {
    if (!(base > 0)) return '';
    const mx = base / LOSE[0], cur = Math.floor(base / budget + 1e-9);
    return `<div class="tl-opt"><div class="tl-optt"><b>Your options</b><span>${label}</span></div>${LOSE.map(n => { const v = base / n, on = S.plmode === 'auto' ? n === (+S.plautoN || 10) : S.plmode === 'n' ? +S.pln === n && base === planDD() : n === cur;
      return `<button type="button" class="tl-optr${on ? ' on' : ''}" data-optn="${n}" title="Use ${n} losers to fail it"><span class="tl-optn">${n} losers</span><span class="tl-optb"><i style="width:${(v / mx * 100).toFixed(1)}%"></i></span><b>${$(Math.floor(v))}</b><small>${N(100 / n, 1)}%</small></button>`; }).join('')}</div>`;
  }
  const st = (v, lab, cls) => `<div class="tl-st ${cls || ''}"><b>${v}</b><span>${lab}</span></div>`;
  function plan() {
    const prop = S.plsrc === 'prop', lk = PA && prop ? linked() : [], ds = lk.map(a => +a.dd).filter(x => x > 0), dd = prop ? (ds.length ? Math.min(...ds) : NaN) : num(S.pldd), dls = lk.map(a => +a.dll).filter(x => x > 0), daily = prop ? (dls.length ? Math.min(...dls) : NaN) : S.pldllon ? num(S.pldaily) : NaN, acc = Math.max(1, lk.length);
    const DT = { static: 'static', eod: 'EOD trailing', intraday: 'intraday trailing' }, dts = [...new Set(lk.filter(a => +a.dd > 0).map(a => DT[a.ddt] || 'static'))].join(' / ');
    const dsrc = el.querySelector('.tl-ddsrc'); if (dsrc) dsrc.innerHTML = prop && ds.length ? `Drawdown ${$(dd)} ${dts}${new Set(ds).size > 1 ? ' (the smallest)' : ''} · ${dls.length ? `DLL ${$(daily)}${new Set(dls).size > 1 ? ' (the smallest)' : ''}` : 'DLL not set (<a href="/members/props/">Prop tracker</a>)'}` : '';
    { const z = el.querySelector('.tl-szr'); if (z) z.innerHTML = ''; }
    if (prop && PA === null) { ratio(NaN); return O('plan').innerHTML = hint('Loading your prop accounts…'); }
    if (prop && !lk.length) { ratio(NaN); return O('plan').innerHTML = hint(PA && PA.length ? 'Pick the prop accounts this plan is for. Their drawdown fills in on its own.' : 'Add your accounts in the <a href="/members/props/">Prop tracker</a> first, or switch to Enter my numbers.'); }
    if (prop && !ds.length) { ratio(NaN); return O('plan').innerHTML = hint('Your picked accounts have no drawdown saved. Add it in the Prop tracker.'); }
    if (!(dd > 0)) { ratio(NaN); return O('plan').innerHTML = hint('Type the account\'s drawdown (or the most you\'re willing to lose on a live account) to start.'); }
    const budget = budgetOf();
    if (!(budget > 0)) { ratio(NaN); return O('plan').innerHTML = hint(S.plmode === 'n' ? 'Type how many losing trades in a row it takes to fail the account.' : S.plmode === 'pct' ? 'Type the % of the drawdown you risk on each trade.' : 'Type how much you want to risk on each trade.'); }
    const isAuto = S.plmode === 'auto', losers = isAuto ? (+S.plautoN || 10) : Math.floor(dd / budget + 1e-9), perDay = daily > 0 ? Math.floor(daily / budget + 1e-9) : NaN;
    { const z = el.querySelector('.tl-szr'); if (z) z.innerHTML = `<b>${$(budget)}</b><span>risk on every trade · ${losers} loser${losers === 1 ? '' : 's'} in a row fails it${isAuto && S.plsrc === 'prop' ? ` · from ${$(autoBase())} left` : ''}</span>`; }
    const rows = S.plsyms.map(k => { const q = fitOf(k, budget), [pv] = C[k]; if (!(q >= 1)) return { k, bad: !(usOf(k) > 0) ? 'nostop' : 'big', one: stopFor(k, 1, budget) };
      const st = stopFor(k, q, budget), mini = Object.keys(PAIR).find(m => PAIR[m] === k); return { k, q, st, risk: st * pv * q, mini: mini && q >= 10 && !S.plcus[k] ? `${Math.floor(q / 10)} ${mini}${q % 10 ? ` + ${q % 10} ${k}` : ''}` : '' }; });
    ratio(budget);
    const an = acctNow(lk, budget, daily);
    O('plan').innerHTML = `<div class="tl-ph"><b class="tl-plt">${esc(S.plname || 'My plan')}</b>${an ? an.sel : ''}<span class="sp"></span><button type="button" class="btn ghost sm tl-plcopy">Copy my plan</button></div>
      <div class="tl-strip${an ? ' two' : ''}"><div class="tl-sg">${st($(budget), 'Risk a trade', 'g')}${st(losers, 'Losers to the drawdown', losers >= 8 ? 'g' : losers >= 5 ? 'a' : 'r')}${st(Number.isFinite(perDay) ? perDay : '—', Number.isFinite(perDay) ? 'Losers to the DLL' : 'No DLL added', '')}</div>${an ? `<div class="tl-sg tl-sga">${an.tiles}</div>` : ''}</div>
      ${an ? `<p class="tl-acl">${an.line}${acc > 1 ? ` · ${$(budget * acc)} risked across ${acc} accounts` : ''}</p>` : acc > 1 ? `<p class="tl-acl">${$(budget * acc)} risked across ${acc} accounts on each trade</p>` : ''}${!prop ? `<p class="tl-acl">${$(dd)} ${({ static: 'static', eod: 'EOD trailing', intraday: 'intraday trailing' })[S.pltype] || 'static'} drawdown</p>` : ''}
      ${an && an.bar ? an.bar : ''}${opts(an && Number.isFinite(an.left) ? an.left : dd, budget, an && Number.isFinite(an.left) ? `$ a trade from the ${$(an.left)} this account has left` : `$ a trade from a ${$(dd)} drawdown`)}
`;
    return { budget, rows, losers, perDay, acc };
  }
  // the ticker panel floats under the button that opened it, so the box never moves (J 7:29pm ET 16 Dec)
  function tkPos() { const p = el.querySelector('.tl-tkp'), w = el.querySelector('.tl-plout'), btn = el.querySelector('[data-tkadd]'); if (!p) return; p.hidden = !TKO; el.querySelectorAll('[data-tkadd]').forEach(x => x.setAttribute('aria-expanded', TKO)); if (!TKO || !btn || !w) return;
    const r = btn.getBoundingClientRect(), wr = w.getBoundingClientRect(); p.style.top = (r.bottom - wr.top + 6) + 'px'; p.style.left = Math.max(0, Math.min(r.left - wr.left, wr.width - p.offsetWidth)) + 'px'; }
  function addTicker() {
    const v = k => el.querySelector(`[data-at="${k}"]`).value.trim(), sym = v('sym').toUpperCase().replace(/[^A-Z0-9!]/g, ''), tick = num(v('tick')), ptick = num(v('ptick')), m = el.querySelector('.tl-atm');
    if (!sym || !(tick > 0) || !(ptick > 0)) { m.textContent = 'Type the ticker, its tick size and what one tick is worth for one contract.'; m.className = 'tl-atm r'; return; }
    if (Object.keys(S.plcus).length >= 12 && !S.plcus[sym]) { m.textContent = 'You can add up to 12 of your own tickers.'; m.className = 'tl-atm r'; return; }
    S.plcus[sym] = { tick, ptick }; cusC(sym, S.plcus[sym]); if (!S.plsyms.includes(sym)) S.plsyms.push(sym);
    save(); paint(); boot(); tkPos(); const a = el.querySelector('.tl-addt'); a.open = true; const mm = el.querySelector('.tl-atm'); mm.textContent = `${sym} added: ${$(ptick)} a tick, ${$(ptick / tick)} a point. Type your usual stop for it below.`; mm.className = 'tl-atm';
  }
  function copyPlan(cp) {
    const r = plan(); if (!r) return;
    const mode = S.plmode === 'auto' ? `Auto, ${+S.plautoN || 10} losers to fail it` : S.plmode === 'n' ? `${S.pln} losers to fail it` : S.plmode === 'pct' ? `${N(num(S.plpct))}% a trade` : `${$(r.budget)} a trade`;
    const lines = [S.plname || 'My plan', `Drawdown ${$(planDD())}`, `Risk per trade ${$(r.budget)} (${mode}) · ${r.losers} losers in a row before the drawdown`];
    for (const k of S.plsyms) { const ok = QS.map(q => [q, stopFor(k, q, r.budget)]).filter(([, st]) => st >= C[k][1] * 4).slice(0, 6); if (ok.length) lines.push(`${k}: ` + ok.map(([q, st]) => `${q} = ${N(st)} pts`).join(' · ')); }
    for (const x of r.rows) if (!x.bad) lines.push(`Best fit ${x.k}: ${x.q} contracts, ${N(x.st)} pt stop`);
    if (Number.isFinite(r.perDay)) lines.push(`Stop for the day after ${r.perDay} full loser${r.perDay === 1 ? '' : 's'}`);
    navigator.clipboard?.writeText(lines.join('\n')).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => { cp.textContent = 'Copy my plan'; }, 1600); }).catch(() => { cp.textContent = 'Couldn\'t copy'; });
  }

  function rr() { if (!O('rr')) return;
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
  const all = () => { plan(); }; /* Check a trade removed (J 5:34pm ET 16 Dec) */ /* drawdown room removed (J 5:21pm ET 16 Dec) */
  const boot = () => { tpls(); planStops(); all(); conv(); ref(); acctPick(); putBox(); };
  boot(); loadPA();
  installPlanLayout(el);

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cv) { conv(t.dataset.cv); save(); return; }
    if (t.dataset.at || t.dataset.paid != null) return;
    if (t.dataset.us) { S.plstops[t.dataset.us] = t.value.trim(); save(); plan(); return; }
    const k = t.dataset.k; if (!k) return;
    S[k] = t.tagName === 'SELECT' ? t.value : t.value.trim();
    save(); if (k === 'csym' || k === 'cq') { conv(); ref(); } else all();
    if (k === 'plname') { tpls(); PUT = null; putBox(); }
  });
  el.addEventListener('click', e => {
    const hd = e.target.closest('.tl-cx > h3');
    if (hd) { const c = hd.parentNode, k = c.dataset.c, shut = c.classList.toggle('tl-cl'); shut ? open.delete(k) : open.add(k); S.tlopen = [...open]; save(); return; }
    if (e.target.closest('.tl-atgo')) return addTicker();
    if (TKO && !e.target.closest('.tl-tkp,[data-tkadd]')) { TKO = false; tkPos(); }
    if (e.target.closest('[data-tkadd],[data-tkx]')) { TKO = !!e.target.closest('[data-tkadd]') && !TKO; tkPos(); return; }
    const ud = e.target.closest('[data-usedd]');
    if (ud) { S.pldd = ud.dataset.usedd; const i = el.querySelector('[data-k="pldd"]'); if (i) i.value = S.pldd; save(); all(); return; }
    const pa = e.target.closest('[data-paall],[data-pafirm],[data-paid]');
    if (pa && PA) { const d = pa.dataset;
      if (d.paall != null) S.placts = d.paall === '1' ? PA.map(a => a.id) : [];
      else if (d.pafirm != null) { const ids = PA.filter(a => a.firm === d.pafirm).map(a => a.id), allOn = ids.every(i => S.placts.includes(i)); S.placts = allOn ? S.placts.filter(i => !ids.includes(i)) : [...new Set([...S.placts, ...ids])]; }
      else if (d.paid != null) { const id = isNaN(+d.paid) ? d.paid : +d.paid; S.placts = pa.checked ? [...new Set([...S.placts, id])] : S.placts.filter(i => i !== id); }
      save(); acctPick(); plan(); const dt = el.querySelector('.tl-pa'); if (dt) dt.open = true; return; }
    const rk = e.target.closest('[data-rk]');
    if (rk) { S.csym = rk.dataset.rk; const cs = el.querySelector('select[data-k="csym"]'); if (cs) cs.value = S.csym; save(); conv(); ref(); return; }
    const px = e.target.closest('[data-pcx]');
    if (px) { const k = px.dataset.pcx; delete S.plcus[k]; if (C0[k]) C[k] = C0[k].slice(); else { delete C[k]; S.plsyms = S.plsyms.filter(x => x !== k); for (const f of ['rsym', 'psym', 'csym']) if (S[f] === k) S[f] = 'MES'; } save(); paint(); boot(); return; }
    const on = e.target.closest('[data-optn]');
    if (on && S.plmode === 'auto') { S.plautoN = +on.dataset.optn; save(); plan(); return; }
    if (on) { const n = +on.dataset.optn, base = planDD(); S.plmode = 'n'; S.pln = String(n); const lk = PA ? linked() : [], a = lk.find(x => String(x.id) === String(S.plsel)) || lk[0]; if (a && S.plsrc === 'prop') { const p = propProg(a, TR, tradePnl); if (p.ddLeft != null && p.ddLeft > 0 && base > 0 && p.ddLeft < base - .5) { /* account already down: size from what it has left */ S.plmode = 'usd'; S.plrisk = String(Math.floor(p.ddLeft / n)); } } save(); paint(); boot(); return; }
    const pu = e.target.closest('[data-putall],[data-putid]');
    if (pu && PA && PUT) { if (pu.dataset.putall != null) PUT.ids = new Set(pu.dataset.putall === '1' ? PA.map(a => String(a.id)) : []); else if (pu.checked) PUT.ids.add(pu.dataset.putid); else PUT.ids.delete(pu.dataset.putid); putBox(); const d = el.querySelector('.tl-pa2'); if (d) d.open = true; return; }
    const pg = e.target.closest('.tl-putgo');
    if (pg && PUT) { const name = PUT.name; for (const k of Object.keys(S.plby)) if (S.plby[k] === name && !PUT.ids.has(k)) delete S.plby[k]; for (const k of PUT.ids) S.plby[k] = name;
      if (!S.pltpls.some(x => x.plname === name)) { const t = Object.fromEntries(PF.map(k => [k, JSON.parse(JSON.stringify(S[k] ?? ''))])); t.plname = name; if (S.pltpls.length >= 20) S.pltpls.shift(); S.pltpls.push(t); tpls(); }
      save(); putBox(); const d = el.querySelector('.tl-pa2'); if (d) d.open = false; const m = el.querySelector('.tl-putmsg'); if (m) m.textContent = PUT.ids.size ? `"${name}" is on ${PUT.ids.size} account${PUT.ids.size === 1 ? '' : 's'}. It shows on their cards in the Prop tracker.` : `"${name}" is on no accounts now.`; pg.textContent = 'Saved ✓'; setTimeout(() => { pg.textContent = 'Save to accounts'; }, 1600); return; }
    const dl = e.target.closest('[data-dll]');
    if (dl) { S.pldllon = dl.dataset.dll === '1'; save(); paint(); boot(); if (S.pldllon) el.querySelector('[data-k="pldaily"]')?.focus(); return; }
    const sv = e.target.closest('.tl-plsave');
    if (sv) { const name = String(S.plname || '').trim() || 'My plan'; S.plname = name; const t = Object.fromEntries(PF.map(k => [k, JSON.parse(JSON.stringify(S[k] ?? ''))]));
      /* Save plan (J 6:18pm ET 16 Dec): saves it by name AND puts it on the picked prop accounts. An account has one plan, so it leaves any other saved plan. */
      const i = S.pltpls.findIndex(x => x.plname === name); if (i >= 0) S.pltpls[i] = t; else { if (S.pltpls.length >= 20) S.pltpls.shift(); S.pltpls.push(t); }
      save(); tpls(); sv.textContent = i >= 0 ? 'Updated ✓' : 'Saved ✓'; setTimeout(() => { sv.textContent = 'Save plan'; }, 1600);
      const m = el.querySelector('.tl-svm'); if (m) m.textContent = `"${name}" saved. Put it on your accounts below.`; PUT = null; putBox();
      return; }
    const tl = e.target.closest('[data-tpl]');
    if (tl) { const t = S.pltpls[+tl.dataset.tpl]; if (!t) return; for (const k of PF) if (k in t) S[k] = JSON.parse(JSON.stringify(t[k])); S.plstops = { ...DEF.plstops, ...(S.plstops || {}) }; S.plsyms = (S.plsyms || []).filter(k => C[k]); save(); paint(); boot(); return; }
    const td = e.target.closest('[data-tpld]');
    if (td) { S.pltpls.splice(+td.dataset.tpld, 1); save(); tpls(); return; }
    const ps = e.target.closest('[data-ps]');
    if (ps) { const k = ps.dataset.ps, on = !S.plsyms.includes(k); S.plsyms = on ? Object.keys(C).filter(x => x === k || S.plsyms.includes(x)) : S.plsyms.filter(x => x !== k); el.querySelectorAll(`[data-ps="${k}"]`).forEach(x => x.classList.toggle('on', on)); save(); planStops(); all(); return; }
    const cp = e.target.closest('.tl-plcopy');
    if (cp) return copyPlan(cp);
    const b = e.target.closest('[data-seg] button'); if (!b) return;
    const g = b.parentNode; S[g.dataset.seg] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    save(); if (g.dataset.seg === 'plmode') planStops(); if (g.dataset.seg === 'plsrc') { S.plmode = 'auto'; save(); paint(); boot(); return; } all();
  });
}
// Use the existing calculator and save controls. Only the phone shortcuts scroll the page.
function installPlanLayout(el) {
  const style = document.createElement('style');
  style.textContent = `#jumpPlan{display:none}

html body #mout #toolsout .tl{--a:#9afa72;--soft:#b7c7bf;--line:#29362f;--mint:#50dfba;--card:#101613}
#toolsout .tl-head h2{letter-spacing:-.045em;font-size:clamp(30px,3.4vw,50px)!important}#toolsout .tl-head{margin-bottom:16px}#mout #toolsout .tl-card{border:1px solid var(--line)!important;background:linear-gradient(145deg,#121b16,#0c1110 55%);border-radius:18px;padding:20px;box-shadow:0 12px 34px #0002}
#mout #toolsout .tl-card>h3{font-size:15px;color:#f0f6f2;padding-bottom:13px;margin-bottom:16px;border-bottom:1px solid var(--line)}#mout #toolsout .tl-plin{border-color:var(--line);border-right-style:solid}#mout #toolsout .tl-stp{font-size:14px;letter-spacing:-.15px;color:#f4faf6;margin-top:13px}#mout #toolsout .tl-stp:before{background:#223c29;color:var(--a);box-shadow:inset 0 0 0 1px #406f49;width:23px;height:23px;font:700 12px system-ui}#mout #toolsout .tl-f>span:first-child,#mout #toolsout .tl-raill{letter-spacing:.075em;color:#b6c8be;font-size:11px;font-weight:650}
#mout #toolsout .tl-in,#mout #toolsout .tl-pa>summary{background:#080d0b;border:1px solid #324139;border-radius:10px}#mout #toolsout .tl-in:focus-within{border-color:var(--mint);box-shadow:0 0 0 3px #50dfba17}#mout #toolsout .tl-seg{background:#080d0b;border-color:#354a3c;padding:3px}#mout #toolsout .tl-seg button{color:#b9c9bf;font-size:11.5px;min-height:28px;padding-inline:6px}#mout #toolsout .tl-seg button.on,#mout #toolsout .tl-rail>button.on{background:linear-gradient(110deg,#9aff67,#42e9ad)!important;color:#07150d;border-color:transparent;box-shadow:none}
#mout #toolsout .tl-szbx{background:linear-gradient(130deg,#172b1b,#111b17);border:1px solid #3b6445;box-shadow:none;border-radius:14px}#mout #toolsout .tl-szr b{color:var(--a);letter-spacing:-1px}#mout #toolsout :is(.tl-acl,.tl-autol,.tl-note,.tl-optt small){font-size:12px;color:var(--soft);line-height:1.5}#mout #toolsout .tl-plt{font-size:18px}#mout #toolsout .tl-plcopy{font-size:12px;padding:7px 12px;color:var(--a);border-color:#3e604b}#mout #toolsout .tl-st{border-radius:12px;border:1px solid #2a3933;background:#111a17;padding:13px 12px}#mout #toolsout .tl-st.g{background:linear-gradient(120deg,#1d3824,#111e18);border-color:#335d40}#mout #toolsout .tl-st.a{background:linear-gradient(120deg,#2d2517,#191911);border-color:#51442a}#mout #toolsout .tl-st>b{font-size:clamp(19px,2vw,27px);letter-spacing:-.04em}#mout #toolsout .tl-st.g>b{color:var(--a)}#mout #toolsout .tl-st>span{font-size:12px;color:#cddbd4}#mout #toolsout .tl-st>span:before{display:none!important}
#mout #toolsout .tl-optr{min-height:35px;border-radius:8px;color:#cddbd4;font-size:12px}#mout #toolsout .tl-optr:hover{background:#19271e}#mout #toolsout .tl-optr.on{border-color:#5bba7f;background:#1a3527;box-shadow:inset 3px 0 var(--a)}#mout #toolsout .tl-optr.on .tl-optn{color:#c0ffa7;font-weight:750}#mout #toolsout .tl-optr b{color:#f4f8f5;font-size:13px}#mout #toolsout .tl-optr small{color:#c0f4d4}#mout #toolsout .tl-optt{font-size:14px;margin-bottom:7px}#mout #toolsout .tl-rrow{border-color:var(--line);padding-top:16px}#mout #toolsout .tl-rail>button{min-height:31px;font-size:12px;border-radius:8px}#mout #toolsout .tl-tblw{border-radius:10px;border:1px solid #2c3b33}#mout #toolsout .tl-tblw tbody tr:nth-child(even){background:#ffffff04}#mout #toolsout .tl-tblw tbody tr:hover{background:#183024}#mout #toolsout .tl-tblw td{font-size:13px;padding-block:8px}#mout #toolsout .tl-tblw td.tl-fit{background:#20452e;color:#b4ff93}#mout #toolsout .tl-tblw td small{color:#a1b2a7}#mout #toolsout button:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
@media(max-width:850px){#mout #toolsout .tl-card{padding:13px;border-radius:13px}#mout #toolsout .tl-plin{border-right:0}#mout #toolsout .tl-seg button{min-height:35px;padding-inline:5px;font-size:11px}#mout #toolsout .tl-seg{flex-wrap:wrap;border-radius:15px}#mout #toolsout .tl-st{padding:10px 7px}#mout #toolsout .tl-st>span{font-size:11px;white-space:normal;line-height:1.3}#mout #toolsout .tl-optr{min-height:40px}#mout #toolsout .tl-rail>button{min-height:36px}#mout #toolsout .tl-plin,#mout #toolsout .tl-plout,#mout #toolsout .tl-pl{min-width:0;max-width:100%}}

@media(max-width:760px){
 html body[data-page=tools]>.sec{width:100%!important;max-width:none!important;padding:12px 10px 26px!important;box-sizing:border-box}
 
 
 #mout #toolsout .tl-head{margin:15px 2px 10px;height:auto!important}#mout #toolsout .tl-head h2{font-size:29px!important;line-height:1.1}
 #mout #toolsout .tl-card{padding:12px!important;border-radius:16px!important}#mout #toolsout .tl-card>h3{font-size:14px!important;margin:0 0 12px!important;padding-bottom:10px!important}
 #mout #toolsout .tl-plan :is(.tl-plin,.tl-plout,.tl-rrow,.tl-plnm,.tl-opt,.tl-put,.tl-stp,.tl-szbx,.tl-sg){scroll-margin-top:68px;min-width:0;max-width:100%}
 #mout #toolsout :is(.tl-plin,.tl-plout){padding:0!important;border:0!important}#mout #toolsout .tl-plin{gap:11px}#mout #toolsout .tl-stp{margin:9px 0 0!important}
 #mout #toolsout .tl-plan .tl-seg.hmseg{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;gap:4px;padding:4px!important;height:auto!important;min-height:0;border-radius:14px!important}
 #mout #toolsout .tl-plan .tl-seg[data-seg=pltype]{grid-template-columns:.73fr 1fr 1.15fr}
 #mout #toolsout .tl-plan .tl-seg.hmseg>button{width:100%;height:auto!important;min-height:44px!important;padding:6px 4px!important;white-space:normal!important;font-size:12px!important;line-height:1.2!important;border-radius:10px!important;touch-action:manipulation}
 #mout #toolsout .tl-plan .tl-in input,#mout #toolsout .tl-cx input,#mout #toolsout select{font-size:16px!important;min-width:0;line-height:1.3}#mout #toolsout .tl-in{min-height:44px!important;min-width:0;box-sizing:border-box}#mout #toolsout .tl-f{min-width:0}
 #mout #toolsout .tl-ddrow{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end}#mout #toolsout .tl-ddrow .tl-f>span:first-child{letter-spacing:.025em;font-size:10.5px;line-height:1.3;white-space:normal}
 #mout #toolsout .tl-szbx{padding:10px!important;min-height:0}#mout #toolsout .tl-szr{gap:10px;flex-wrap:wrap}#mout #toolsout .tl-szr>span{flex:1 1 125px;white-space:normal;line-height:1.35}
 #mout #toolsout .tl-plnm{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:7px}#mout #toolsout :is(.btn,.tl-pa summary,.tl-pa label,.tl-optr,.tl-patop button){min-height:44px!important;box-sizing:border-box}#mout #toolsout .tl-plan .tl-stin th:not(:first-child){white-space:normal!important}#mout #toolsout .tl-pa label{align-items:center}#mout #toolsout .tl-pa{min-width:0;max-width:100%}
 #mout #toolsout .tl-put{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}#mout #toolsout .tl-putgo{width:100%}#mout #toolsout .tl-plout{margin-top:4px!important}#mout #toolsout .tl-strip{gap:8px;display:grid;grid-template-columns:minmax(0,1fr)}#mout #toolsout .tl-sg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;width:100%}#mout #toolsout .tl-st{min-width:0;padding:10px 6px!important;overflow-wrap:anywhere}#mout #toolsout .tl-stw{grid-column:1/-1}#mout #toolsout .tl-st>b{font-size:clamp(15px,4.5vw,20px)!important}#mout #toolsout .tl-st>span{font-size:11px!important;line-height:1.25!important;white-space:normal!important}
 #mout #toolsout .tl-optr{width:100%;grid-template-columns:66px minmax(10px,1fr) 62px 54px;gap:6px;font-size:13px!important;padding-inline:7px}#mout #toolsout .tl-optr small{font-size:11px!important}
 #mout #toolsout .tl-plan .tl-rail{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;width:100%}#mout #toolsout .tl-raill{grid-column:1/-1;padding:4px 0}#mout #toolsout .tl-plan .tl-rail>button{width:100%;min-width:0;min-height:44px!important;padding:5px 2px!important;overflow-wrap:anywhere}
 #mout #toolsout .tl-plan .tl-tblw{overflow-x:auto;overscroll-behavior-x:contain;max-width:100%;scrollbar-color:#599b71 #101613}#mout #toolsout .tl-plan .tl-rtbl{display:table!important;overflow:visible!important;table-layout:auto!important;border-collapse:separate;border-spacing:0;width:100%!important}
 #mout #toolsout .tl-plan .tl-rtbl :is(td,th){min-width:93px!important;padding:8px 3px!important;font-size:12px!important}#mout #toolsout .tl-plan .tl-rtbl tr>:first-child{position:sticky;left:0;min-width:72px!important;width:72px!important;z-index:2;background:#14211b!important;box-shadow:1px 0 #365344;font-size:11px!important}#mout #toolsout .tl-plan .tl-rtbl th small{font-size:10px;line-height:1.25;white-space:normal}#mout #toolsout .tl-plan .tl-rtbl .tl-in{padding:0 3px!important;gap:2px!important;justify-content:center}.tl-rtbl .tl-stin th:first-child{white-space:normal!important}#mout #toolsout .tl-plan .tl-rtbl .tl-in input{width:52px!important;padding:4px!important;text-align:center}#mout #toolsout .tl-plan .tl-rtbl .tl-in i{display:inline;font-size:10px;padding:0 4px 0 0!important}
 #mout #toolsout .tl-rth p{font-size:12px;line-height:1.5}#mout #toolsout .tl-plan .tl-ratio:has(th:nth-child(4)) .tl-rth:after{content:'Swipe across for more tickers →';display:block;color:#a7ff90;font-size:12px;margin:7px 0}
 #jumpPlan{position:sticky;top:0;z-index:20;display:grid;grid-template-columns:repeat(3,1fr);background:#0a100ef7;padding:5px;gap:4px;border:1px solid #293c30;border-radius:14px;margin:10px 0;box-shadow:0 5px 14px #0005}#jumpPlan button{font:650 12px system-ui;color:#c1d0c7;min-height:44px;border:0;border-radius:9px;background:transparent;cursor:pointer}#jumpPlan button[aria-current=true]{background:#203b29;color:#a0ff7f}
}
@media(max-width:355px){#mout #toolsout .tl-card{padding:9px!important}#mout #toolsout .tl-optr{grid-template-columns:60px minmax(6px,1fr) 54px 48px;gap:4px}#mout #toolsout .tl-plan .tl-seg.hmseg>button{font-size:11px!important}}

  `;
  const jump = document.createElement('div');
  jump.id = 'jumpPlan';
  jump.setAttribute('role','navigation');
  jump.setAttribute('aria-label','Plan sections');
  const sections = [['Inputs','.tl-plin'],['Options','.tl-plout'],['Stops','.tl-rrow']];
  for (const [label,selector] of sections) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.onclick = () => { el.querySelector(selector)?.scrollIntoView({block:'start',behavior:'instant'}); update(); };
    jump.append(b);
  }
  el.before(style,jump);
  function update() {
    if (!jump.isConnected) {
      removeEventListener('scroll',update); removeEventListener('resize',update); return;
    }
    if (!jump.offsetWidth) return;
    let current=0;
    sections.forEach(([,selector],i)=>{ if(el.querySelector(selector)?.getBoundingClientRect().top<=110) current=i; });
    [...jump.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===current)));
  }
  addEventListener('scroll',update,{passive:true}); addEventListener('resize',update); update();
}
