// Trade journal tab (J 7:54pm ET 14 Dec: "lets also make a trade journal section", then "lets do a sample journal").
// Each member's trades live on their account (/api/journal). With no trades yet the page shows SAMPLE trades so it never looks empty;
// the first real trade replaces them.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// dollars per 1.00 point, per contract
const PV = { ES: 50, MES: 5, NQ: 20, MNQ: 2, YM: 5, MYM: 0.5, RTY: 50, M2K: 5, GC: 100, MGC: 10, CL: 1000, MCL: 100, SI: 5000, ZB: 1000, BTC: 5, MBT: 0.1 };
const TICKS = ['ES', 'MES', 'NQ', 'MNQ', 'YM', 'MYM', 'GC', 'MGC', 'CL', 'MCL', 'RTY', 'M2K'];
// J's setups and colours (8:07pm ET 14 Dec)
const SETUPS = ['FBD', 'FBO', 'Reclaim', 'A+', 'Short', 'Long', 'Tilted 😈', 'Guessed 🤔', 'FOMO 🙃'];
const SCOL = { FBD: '#39ff14', FBO: '#ff4d5e', Reclaim: '#b36bff', 'A+': '#00e5ff', Short: '#c0262f', Long: '#3d8bff', 'Tilted 😈': '#8a948a', 'Guessed 🤔': '#8a948a', 'FOMO 🙃': '#8a948a' };
const scol = x => SCOL[x] || '#93a093', stag = x => `<span class="jr-tag" style="--sc:${scol(x)}">${esc(x)}</span>`;
const MOODS = ['😤', '😬', '😐', '🙂', '😎'], MOODN = ['Tilted', 'Nervous', 'Neutral', 'Good', 'Locked in'];
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

const pvOf = t => t.pv || PV[t.sym] || 1;
export const pts = t => (t.exit - t.entry) * (t.side === 'S' ? -1 : 1);
export const pnl = t => pts(t) * pvOf(t) * t.qty - (t.fees || 0);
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
    ['YM', 'S', 18, 1, 'Short', 1, 3, ''], ['ES', 'L', 3, 2, 'FBD', 1, 3, ''], ['ES', 'L', 8.5, 2, 'A+', 0, 4, 'Moved my stop early, still worked.'], ['ES', 'L', -2.75, 2, 'Reclaim', 1, 2, '']];
  const out = [], d = new Date(); d.setHours(0, 0, 0, 0); let k = 0;
  for (let back = 0; out.length < rows.length && back < 40; back++) {
    const day = new Date(d); day.setDate(d.getDate() - back); const w = day.getDay(); if (!w || w === 6) continue;
    const per = back % 3 === 0 ? 2 : 1;
    for (let j = 0; j < per && k < rows.length; j++, k++) {
      const [sym, side, p, qty, setup, plan, mood, notes] = rows[k], base = P[sym] + ((k * 37) % 23) * (sym === 'CL' ? 0.05 : sym === 'GC' ? 1.3 : 3.25);
      const entry = Math.round(base * 4) / 4, exit = Math.round((entry + p * (side === 'S' ? -1 : 1)) * 100) / 100, risk = { ES: 6, NQ: 22, GC: 4, YM: 40, CL: 0.3 }[sym];
      const exits = qty === 2 && k % 4 === 0 ? [{ q: 1, p: Math.round((entry + (exit - entry) * .6) * 4) / 4 }, { q: 1, p: Math.round((entry + (exit - entry) * 1.4) * 4) / 4 }] : undefined;
      out.push({ id: 's' + k, sample: true, sym, side, entry, exit: exits ? (exits[0].p + exits[1].p) / 2 : exit, exits, qty, stop: entry - risk * (side === 'S' ? -1 : 1), fees: qty * 4.5, setup, plan: !!plan, mood, notes, lesson: plan ? '' : 'Stick to the plan.',
        at: day.getTime() + (9 * 60 + 36 + j * 95 + (k % 5) * 11) * 6e4 });
    }
  }
  return out;
}

export function mount(el) {
  const S = { trades: [], sample: false, y: new Date().getFullYear(), m: new Date().getMonth(), hide: (() => { try { const h = JSON.parse(LS('oneind_jr_hide') || '{}'); return { tick: h.tick || [], setup: h.setup || [], side: h.side || [], plan: h.plan || [] }; } catch { return { tick: [], setup: [], side: [], plan: [] }; } })(), day: '', sel: null, edit: null, err: '' };
  el.innerHTML = '<div class="jr"><p class="note">Loading your journal…</p></div>';
  const root = el.firstChild;
  const load = async () => {
    let r; try { r = await (await fetch('/api/journal', { credentials: 'same-origin' })).json(); } catch { r = null; }
    if (!r || r.error) { root.innerHTML = `<p class="note">${r && r.error === 'signin' ? 'Sign in to use your journal.' : 'Your journal didn\'t load. Refresh to try again.'}</p>`; return; }
    S.trades = r.trades || []; S.sample = !S.trades.length; if (S.sample) S.trades = sample();
    draw();
  };
  const setups = () => { let x = []; try { x = JSON.parse(LS('oneind_jr_setups') || '[]'); } catch { x = []; } return [...new Set([...SETUPS, ...x, ...S.trades.map(t => t.setup).filter(Boolean)])]; };
  const inMonth = t => { const d = new Date(t.at); return d.getFullYear() === S.y && d.getMonth() === S.m; };
  // tick-box filters (J 8:11pm ET 14 Dec): what's unticked is left out of the list, stats, calendar and equity curve. Saved per browser.
  const planKey = t => (t.plan == null ? 'Not marked' : t.plan ? 'Followed' : 'Broke it'), sideKey = t => (t.side === 'S' ? 'Short' : 'Long'), setKey = t => t.setup || 'No setup';
  const pass = t => !S.hide.tick.includes(t.sym) && !S.hide.setup.includes(setKey(t)) && !S.hide.side.includes(sideKey(t)) && !S.hide.plan.includes(planKey(t));
  const nHidden = () => Object.values(S.hide).reduce((a, v) => a + v.length, 0);
  const shown = () => S.trades.filter(t => inMonth(t) && pass(t)).sort((a, b) => b.at - a.at);

  function stats(ts) {
    const w = ts.filter(t => pnl(t) > 0), l = ts.filter(t => pnl(t) < 0), gw = w.reduce((s, t) => s + pnl(t), 0), gl = -l.reduce((s, t) => s + pnl(t), 0);
    const by = {}; ts.forEach(t => { const k = t.setup || 'No setup'; (by[k] = by[k] || { n: 0, w: 0, p: 0 }); by[k].n++; by[k].p += pnl(t); if (pnl(t) > 0) by[k].w++; });
    const best = Object.entries(by).filter(([, v]) => v.n >= 2 && v.p > 0).sort((a, b) => b[1].p - a[1].p)[0];
    const pl = ts.filter(t => t.plan != null), rs = ts.map(rOf).filter(v => v != null);
    const net = ts.reduce((s, t) => s + pnl(t), 0);
    const tile = (l, v, s, c = '') => `<div class="jr-st"><small>${l}</small><b class="${c}">${v}</b><span>${s}</span></div>`;
    return `<div class="jr-stats">
      ${tile('Net P&amp;L', ts.length ? money(net) : '$0', 'this month · after fees', net > 0 ? 'pos' : net < 0 ? 'neg' : '')}
      ${tile('Win rate', ts.length ? Math.round(w.length / ts.length * 100) + '%' : '–', `${w.length} W · ${l.length} L`)}
      ${tile('Profit factor', gl ? (gw / gl).toFixed(2) : gw ? '∞' : '–', 'won ÷ lost')}
      ${tile('Avg win / loss', `<span class="pos">${w.length ? money(gw / w.length, false) : '–'}</span><i>/</i><span class="neg">${l.length ? money(gl / l.length, false) : '–'}</span>`, rs.length ? (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(1) + ' R average' : 'add a stop to see R')}
      ${tile('Best setup', best ? `<span style="color:${scol(best[0])}!important">${esc(best[0])}</span>` : '–', best ? `${best[1].w} of ${best[1].n} won · ${money(best[1].p)}` : 'needs 2+ trades', 'cy')}
      ${tile('Rules kept', pl.length ? Math.round(pl.filter(t => t.plan).length / pl.length * 100) + '%' : '–', 'followed the plan')}</div>`;
  }
  function cal() {
    const days = {}; S.trades.filter(t => inMonth(t) && pass(t)).forEach(t => { const k = tday(t.at); days[k] = (days[k] || 0) + pnl(t); });
    const first = new Date(S.y, S.m, 1), last = new Date(S.y, S.m + 1, 0).getDate(), today = ymd(Date.now()), cells = [];
    let lead = first.getDay() - 1; if (lead < 0 || lead > 4) lead = 0;
    for (let i = 0; i < lead; i++) cells.push('<i></i>');
    for (let d = 1; d <= last; d++) { const dt = new Date(S.y, S.m, d), w = dt.getDay(); if (!w || w === 6) continue; const k = ymd(dt), v = days[k];
      cells.push(`<button type="button" data-day="${k}" class="${v > 0 ? 'w' : v < 0 ? 'lo' : ''}${k === today ? ' td' : ''}${S.day === k ? ' on' : ''}">${d}${v != null ? `<b>${money(Math.round(v))}</b>` : ''}</button>`); }
    const wk = ['MON', 'TUE', 'WED', 'THU', 'FRI'].map(x => `<small>${x}</small>`).join('');
    return `<div class="jr-card"><h3>Daily P&amp;L</h3><div class="jr-cal">${wk}${cells.join('')}</div></div>`;
  }
  function curve(ts) {
    const a = ts.slice().sort((x, y) => x.at - y.at); let c = 0; const ys = [0, ...a.map(t => (c += pnl(t)))];
    if (a.length < 2) return '<div class="jr-card"><h3>Equity curve</h3><p class="note">The line shows up after 2 trades this month.</p></div>';
    const W = 300, H = 140, lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), sy = v => H - 8 - (v - lo) / ((hi - lo) || 1) * (H - 16), sx = i => i / (ys.length - 1) * W;
    const d = ys.map((v, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(v).toFixed(1)).join(' '), up = c >= 0, col = up ? '#39ff14' : '#ff4d5e';
    const dots = ys.map((v, i) => i ? `<circle cx="${sx(i).toFixed(1)}" cy="${sy(v).toFixed(1)}" r="7" class="hit"><title>${esc(fdt(a[i - 1].at))} · ${a[i - 1].sym} ${money(pnl(a[i - 1]))} → ${money(v)}</title></circle>` : '').join('');
    return `<div class="jr-card"><h3>Equity curve <span class="${up ? 'pos' : 'neg'}">${money(c)}</span></h3><svg viewBox="0 0 ${W} ${H}" class="jr-eq" preserveAspectRatio="none"><defs><linearGradient id="jrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".32"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${sy(0)}" y2="${sy(0)}" stroke="#2a382b" stroke-dasharray="3 4"/><path d="${d} L${W} ${H} L0 ${H}Z" fill="url(#jrg)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/>${dots}</svg></div>`;
  }
  function list(ts) {
    const rows = (S.day ? ts.filter(t => tday(t.at) === S.day) : ts);
    if (!rows.length) return `<div class="jr-card jr-list"><h3>Trades</h3><p class="note">${S.trades.length && !S.sample ? 'No trades for this pick.' : 'No trades yet.'}</p></div>`;
    return `<div class="jr-card jr-list"><h3>Trades${S.day ? ` · ${new Date(S.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} <button type="button" class="jr-x" data-clearday>Show all ✕</button>` : ''}</h3>
      <div class="jr-tw"><table><thead><tr><th>Date</th><th>Ticker</th><th>Side</th><th>Entry → Exit</th><th>Qty</th><th>Setup</th><th class="r">P&amp;L</th></tr></thead><tbody>
      ${rows.map(t => { const v = pnl(t); return `<tr data-id="${t.id}" class="${S.sel === String(t.id) ? 'on' : ''}"><td>${fdt(t.at)}</td><td class="tk">${esc(t.sym)}</td><td class="${t.side === 'S' ? 'S' : 'L'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</td><td>${px(t.entry)} → ${px(t.exit)}${t.exits && t.exits.length > 1 ? ` <small class="jr-np">${t.exits.length} exits</small>` : ''}</td><td>${t.qty}</td><td>${t.setup ? stag(t.setup) : ''}${t.pic ? ' <span class="jr-pic" title="Has a chart picture">▣</span>' : ''}</td><td class="r ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</td></tr>`; }).join('')}
      </tbody></table></div><p class="note">Tap a trade to see its notes and picture.</p></div>`;
  }
  function detail(t) {
    const v = pnl(t), r = rOf(t);
    return `<div class="jr-card jr-det"><div class="jr-dh"><h3>${esc(t.sym)} <span class="${t.side === 'S' ? 'S' : 'L'}">${t.side === 'S' ? 'SHORT' : 'LONG'}</span></h3><button type="button" class="jr-x" data-close>✕</button></div>
      <div class="jr-big ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</div><p class="jr-sub">${(pts(t) > 0 ? '+' : '') + px(Math.round(pts(t) * 100) / 100)} pts${r != null ? ' · ' + r.toFixed(1) + ' R' : ''} · ${fdt(t.at)}</p>
      <dl class="jr-dl"><dt>Entry</dt><dd>${px(t.entry)}</dd><dt>Exit</dt><dd>${t.exits && t.exits.length > 1 ? t.exits.map(e => e.q + ' @ ' + px(e.p)).join('<br>') + `<br><small class="jr-np">avg ${px(t.exit)}</small>` : px(t.exit)}</dd><dt>Stop</dt><dd>${t.stop != null ? px(t.stop) : '–'}</dd><dt>Contracts</dt><dd>${t.qty}</dd><dt>Fees</dt><dd>${money(t.fees || 0, false)}</dd><dt>Setup</dt><dd>${t.setup ? stag(t.setup) : '–'}</dd>
      <dt>Followed plan</dt><dd>${t.plan == null ? '–' : t.plan ? '<span class="pos">Yes</span>' : '<span class="neg">No</span>'}</dd><dt>Felt</dt><dd>${t.mood ? MOODS[t.mood - 1] + ' ' + MOODN[t.mood - 1] : '–'}</dd></dl>
      ${t.notes ? `<h4>Notes</h4><p class="jr-txt">${esc(t.notes)}</p>` : ''}${t.lesson ? `<h4>What I'd do differently</h4><p class="jr-txt">${esc(t.lesson)}</p>` : ''}
      ${t.pic ? '<div class="jr-img" data-pic><p class="note">Loading picture…</p></div>' : ''}
      ${t.sample ? '<p class="note">This is a sample trade.</p>' : `<div class="jr-btns"><button type="button" class="btn ghost" data-edit>Edit</button><button type="button" class="btn ghost jr-del" data-del>Delete</button></div>`}</div>`;
  }
  const prow = e => `<div class="jr-prow"><input type="number" step="any" min="0" data-pq placeholder="Contracts" value="${e.q ?? ''}"><span>@</span><input type="number" step="any" data-pp placeholder="Exit price" value="${e.p ?? ''}"><button type="button" data-delp aria-label="Remove">✕</button></div>`;
  function form(t) {
    t = t || {}; const fee = LS('oneind_jr_fee') || '', sym = t.sym || LS('oneind_jr_sym') || 'ES', other = !TICKS.includes(sym);
    const dt = new Date(t.at || Date.now()), loc = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    return `<form class="jr-card jr-form" autocomplete="off"><h3>${t.id ? 'Edit trade' : 'Log a trade'}</h3>
      <div class="jr-r2"><label>Ticker<select name="sym">${TICKS.map(x => `<option${x === sym ? ' selected' : ''}>${x}</option>`).join('')}<option value="_"${other ? ' selected' : ''}>Other…</option></select></label>
        <label>Side<span class="jr-seg" data-seg="side"><button type="button" data-v="L" class="${t.side !== 'S' ? 'on' : ''}">Long</button><button type="button" data-v="S" class="${t.side === 'S' ? 'on r' : ''}">Short</button></span></label></div>
      <div class="jr-r2 jr-oth"${other ? '' : ' hidden'}><label>Symbol<input name="osym" maxlength="6" value="${other ? esc(sym) : ''}" placeholder="e.g. ZN"></label><label>$ per point<input name="pv" type="number" step="any" min="0" value="${t.pv || ''}"></label></div>
      <div class="jr-r3"><label>Entry<input name="entry" type="number" step="any" required value="${t.entry ?? ''}"></label><label>Exit<input name="exit" type="number" step="any" required value="${t.exit ?? ''}"></label><label>Contracts<input name="qty" type="number" step="any" min="0" required value="${t.qty ?? 1}"></label></div>
      <label class="jr-pt"><input type="checkbox" name="partials"${t.exits && t.exits.length > 1 ? ' checked' : ''}> Took partials <small>(scaled out at different prices)</small></label>
      <div class="jr-parts"${t.exits && t.exits.length > 1 ? '' : ' hidden'}>${(t.exits && t.exits.length > 1 ? t.exits : [{ q: '', p: '' }, { q: '', p: '' }]).map(prow).join('')}<button type="button" class="jr-addp">+ add exit</button></div>
      <div class="jr-r2"><label>Stop<input name="stop" type="number" step="any" value="${t.stop ?? ''}"></label><label>Fees / contract<input name="fee" type="number" step="any" min="0" value="${t.id ? (t.fees && t.qty ? Math.round(t.fees / t.qty * 100) / 100 : '') : fee}" placeholder="0"></label></div><label class="jr-when">Date &amp; time<input name="at" type="datetime-local" required value="${loc}"></label>
      <label>Setup</label><div class="jr-chips">${setups().map(x => `<button type="button" data-setup="${esc(x)}" style="--sc:${scol(x)}" class="${t.setup === x ? 'on' : ''}">${esc(x)}</button>`).join('')}<button type="button" data-addsetup>+ add</button></div>
      <div class="jr-r2"><label>Followed my plan?<span class="jr-seg" data-seg="plan"><button type="button" data-v="1" class="${t.plan === true ? 'on' : ''}">Yes</button><button type="button" data-v="0" class="${t.plan === false ? 'on r' : ''}">No</button></span></label>
        <label>How I felt<span class="jr-mood">${MOODS.map((m, i) => `<button type="button" data-mood="${i + 1}" title="${MOODN[i]}" class="${t.mood === i + 1 ? 'on' : ''}">${m}</button>`).join('')}</span></label></div>
      <label>Notes<textarea name="notes" rows="2" maxlength="2000" placeholder="Why I took it, how I managed it">${esc(t.notes || '')}</textarea></label>
      <label>What I'd do differently<input name="lesson" maxlength="500" value="${esc(t.lesson || '')}" placeholder="optional"></label>
      <label>Chart picture</label><label class="jr-drop"><input type="file" accept="image/*" hidden><span>${t.pic ? 'Picture saved · drop a new one to replace' : 'Drop, paste or tap to add a screenshot'}</span></label>
      <div class="jr-ai" hidden><button type="button" class="btn ghost sm" data-ai>✨ Fill in from the picture</button><small>AI reads your fills or chart. Check it before you save.</small><div class="jr-aiout"></div></div>
      <div class="jr-res" aria-live="polite"></div><p class="jr-err" hidden></p>
      <div class="jr-btns"><button class="btn" type="submit">${t.id ? 'Save changes' : 'Save trade'}</button>${t.id ? '<button type="button" class="btn ghost" data-cancel>Cancel</button>' : ''}</div></form>`;
  }

  function draw() {
    const ts = shown(), sel = S.sel && S.trades.find(t => String(t.id) === S.sel);
    const mname = new Date(S.y, S.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), ticks = [...new Set(S.trades.map(t => t.sym))].sort(), sets = setups();
    root.innerHTML = `<div class="jr-hd"><h2>Trade journal</h2><span class="jr-mon"><button type="button" data-mo="-1" aria-label="Previous month">‹</button><b>${mname}</b><button type="button" data-mo="1" aria-label="Next month">›</button></span>
      <details class="jr-fd"${S.fOpen ? ' open' : ''}><summary>Filter ${nHidden() ? `<b>${nHidden()} hidden</b>` : '<span>showing all</span>'} ▾</summary><div class="jr-fm">
        ${[['setup', 'Setups', sets.concat(S.trades.some(t => !t.setup) ? ['No setup'] : []), x => x === 'No setup' ? x : stag(x)], ['tick', 'Tickers', ticks, esc], ['side', 'Side', ['Long', 'Short'], esc], ['plan', 'Followed plan', ['Followed', 'Broke it', 'Not marked'], esc]]
          .map(([k, h, vals, lab]) => vals.length ? `<fieldset><legend>${h}<button type="button" data-fall="${k}">all</button><button type="button" data-fnone="${k}">none</button></legend>${vals.map(v => `<label><input type="checkbox" data-fk="${k}" value="${esc(v)}"${S.hide[k].includes(v) ? '' : ' checked'}> ${lab(v)}</label>`).join('')}</fieldset>` : '').join('')}
        <button type="button" class="jr-x" data-freset>Show everything</button></div></details><span class="sp"></span>
      ${S.sample ? '' : '<button type="button" class="btn ghost sm" data-csv>Export CSV</button>'}<button type="button" class="btn sm" data-new>+ Log trade</button></div>
      ${S.sample ? '<div class="jr-sample"><b>SAMPLE JOURNAL</b><span>These are made-up trades so you can see how it works. Log your first trade and they disappear. Only you can see your journal.</span></div>' : ''}
      ${stats(ts)}<div class="jr-grid"><div class="jr-left">${cal()}${curve(ts)}</div>${list(ts)}<div class="jr-right">${sel && S.edit !== sel ? detail(sel) : form(S.edit)}</div></div>`;
    wire(sel);
  }

  function wire(sel) {
    root.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { S.m += +b.dataset.mo; if (S.m < 0) { S.m = 11; S.y--; } if (S.m > 11) { S.m = 0; S.y++; } S.day = ''; draw(); });
    const saveHide = () => { LS('oneind_jr_hide', JSON.stringify(S.hide)); S.fOpen = true; draw(); };
    const fd = root.querySelector('.jr-fd'); fd.ontoggle = () => { S.fOpen = fd.open; };
    fd.querySelectorAll('[data-fk]').forEach(c => c.onchange = () => { const k = c.dataset.fk; S.hide[k] = c.checked ? S.hide[k].filter(v => v !== c.value) : [...S.hide[k], c.value]; saveHide(); });
    fd.querySelectorAll('[data-fall]').forEach(b => b.onclick = () => { S.hide[b.dataset.fall] = []; saveHide(); });
    fd.querySelectorAll('[data-fnone]').forEach(b => b.onclick = () => { const k = b.dataset.fnone; S.hide[k] = [...fd.querySelectorAll(`[data-fk="${k}"]`)].map(c => c.value); saveHide(); });
    fd.querySelector('[data-freset]').onclick = () => { S.hide = { tick: [], setup: [], side: [], plan: [] }; saveHide(); };
    if (!root._fdOut) { root._fdOut = true; document.addEventListener('click', e => { const d = root.querySelector('.jr-fd'); if (d && d.open && e.target.isConnected && !d.contains(e.target)) { d.open = false; S.fOpen = false; } }); }
    root.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { S.day = S.day === b.dataset.day ? '' : b.dataset.day; draw(); });
    root.querySelector('[data-clearday]')?.addEventListener('click', () => { S.day = ''; draw(); });
    root.querySelectorAll('tr[data-id]').forEach(r => r.onclick = () => { S.sel = r.dataset.id; S.edit = null; draw(); if (innerWidth < 1100) root.querySelector('.jr-right')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    root.querySelector('[data-new]').onclick = () => { S.sel = null; S.edit = null; draw(); const f = root.querySelector('.jr-form'); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.querySelector('[name=entry]').focus({ preventScroll: true }); };
    root.querySelector('[data-csv]')?.addEventListener('click', csv);
    const det = root.querySelector('.jr-det');
    if (det) {
      det.querySelector('[data-close]').onclick = () => { S.sel = null; draw(); };
      det.querySelector('[data-edit]')?.addEventListener('click', () => { S.edit = sel; draw(); });
      const del = det.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again to delete'; return; } del.disabled = true; await post({ action: 'delete', id: sel.id }); S.sel = null; load(); };
      const pb = det.querySelector('[data-pic]'); if (pb) fetch('/api/journal?pic=' + encodeURIComponent(sel.id), { credentials: 'same-origin' }).then(r => r.json()).then(r => { pb.innerHTML = r.pic ? `<a href="${r.pic}" target="_blank" rel="noopener"><img src="${r.pic}" alt="Chart picture"></a>` : ''; }).catch(() => { pb.innerHTML = ''; });
    }
    const f = root.querySelector('.jr-form'); if (f) wireForm(f);
  }

  function wireForm(f) {
    const st = { side: f.querySelector('[data-seg=side] .on')?.dataset.v || 'L', plan: (v => (v == null ? null : v === '1'))(f.querySelector('[data-seg=plan] .on')?.dataset.v), mood: +(f.querySelector('.jr-mood .on')?.dataset.mood) || null, setup: f.querySelector('.jr-chips .on')?.dataset.setup || '', pic: undefined };
    const parts = () => [...f.querySelectorAll('.jr-prow')].map(r => ({ q: +r.querySelector('[data-pq]').value, p: r.querySelector('[data-pp]').value === '' ? NaN : +r.querySelector('[data-pp]').value })).filter(e => e.q > 0 && Number.isFinite(e.p));
    const val = n => f.elements[n].value, tr = () => { const sym = val('sym') === '_' ? val('osym').trim().toUpperCase() : val('sym'), pt = f.elements.partials.checked, ex = pt ? parts() : null;
      const qty = pt ? ex.reduce((a, e) => a + e.q, 0) : +val('qty'), exit = pt ? (qty ? Math.round(ex.reduce((a, e) => a + e.q * e.p, 0) / qty * 1e4) / 1e4 : null) : val('exit') === '' ? null : +val('exit');
      return { sym, side: st.side, entry: val('entry') === '' ? null : +val('entry'), exit, exits: pt && ex.length ? ex : undefined, qty, stop: val('stop') === '' ? null : +val('stop'), fees: (+val('fee') || 0) * (qty || 0),
        pv: val('sym') === '_' && +val('pv') ? +val('pv') : undefined, setup: st.setup, plan: st.plan, mood: st.mood, notes: val('notes'), lesson: val('lesson'), at: new Date(val('at')).getTime() }; };
    const res = () => { const t = tr(), b = f.querySelector('.jr-res'); if (t.entry == null || t.exit == null || !t.qty || !t.sym) { b.innerHTML = '<span class="note">Fill in entry, exit and contracts to see the result.</span>'; return; }
      const v = pnl(t), r = rOf(t), known = t.pv || PV[t.sym];
      b.innerHTML = `Result: <b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${money(Math.round(v * 100) / 100)}</b> · ${(pts(t) > 0 ? '+' : '') + px(Math.round(pts(t) * 100) / 100)} pts${r != null ? ' · ' + r.toFixed(1) + ' R' : ''} <small>${known ? `(${esc(t.sym)} $${known}/pt${t.fees ? ', after fees' : ''})` : '(add $ per point)'}</small>`; };
    const ptSync = () => { const on = f.elements.partials.checked; f.querySelector('.jr-parts').hidden = !on; f.elements.exit.disabled = on; f.elements.qty.disabled = on; f.elements.exit.required = !on; f.elements.qty.required = !on;
      if (on) { const t = tr(); f.elements.qty.value = t.qty || ''; f.elements.exit.value = t.exit ?? ''; } };
    f.elements.partials.onchange = () => { ptSync(); res(); };
    f.querySelector('.jr-parts').onclick = e => { if (e.target.closest('.jr-addp')) { e.target.closest('.jr-addp').insertAdjacentHTML('beforebegin', prow({})); return; }
      const d = e.target.closest('[data-delp]'); if (d && f.querySelectorAll('.jr-prow').length > 1) { d.parentNode.remove(); ptSync(); res(); } };
    f.querySelector('.jr-parts').addEventListener('input', ptSync); ptSync();
    f.addEventListener('input', res); res();
    f.elements.sym.onchange = () => { f.querySelector('.jr-oth').hidden = val('sym') !== '_'; res(); };
    f.querySelectorAll('[data-seg]').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = g.dataset.seg, on = !b.classList.contains('on') || k === 'side';
      g.querySelectorAll('button').forEach(x => x.classList.remove('on', 'r')); if (on) { b.classList.add('on'); if (b.dataset.v === 'S' || b.dataset.v === '0') b.classList.add('r'); }
      st[k] = k === 'side' ? b.dataset.v : on ? b.dataset.v === '1' : null; res(); });
    f.querySelector('.jr-mood').onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = !b.classList.contains('on'); f.querySelectorAll('.jr-mood button').forEach(x => x.classList.remove('on')); if (on) b.classList.add('on'); st.mood = on ? +b.dataset.mood : null; };
    f.querySelector('.jr-chips').onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-addsetup')) { const n = b.previousElementSibling && b.parentNode.querySelector('input.jr-new'); if (n) return n.focus(); b.insertAdjacentHTML('beforebegin', '<input class="jr-new" maxlength="30" placeholder="Name, then Enter">'); const i = b.parentNode.querySelector('.jr-new'); i.focus();
        i.onkeydown = ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); const v = i.value.replace(/[<>]/g, '').trim().slice(0, 30); if (!v) return; let x = []; try { x = JSON.parse(LS('oneind_jr_setups') || '[]'); } catch { x = []; } LS('oneind_jr_setups', JSON.stringify([...new Set([...x, v])]));
          i.insertAdjacentHTML('beforebegin', `<button type="button" data-setup="${esc(v)}">${esc(v)}</button>`); i.remove(); f.querySelector(`[data-setup="${CSS.escape(v)}"]`).click(); }; return; }
      const on = !b.classList.contains('on'); f.querySelectorAll('[data-setup]').forEach(x => x.classList.remove('on')); if (on) b.classList.add('on'); st.setup = on ? b.dataset.setup : ''; };
    // picture: shrink in the browser to a JPEG under ~380 KB
    const drop = f.querySelector('.jr-drop'), fin = drop.querySelector('input');
    const take = async file => { if (!file || !/^image\//.test(file.type)) return; drop.querySelector('span').textContent = 'Adding picture…';
      try { const img = await createImageBitmap(file), k = Math.min(1, 1400 / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let q = .82, u = c.toDataURL('image/jpeg', q); while (u.length > 380000 && q > .35) { q -= .12; u = c.toDataURL('image/jpeg', q); }
        if (u.length > 395000) throw new Error('big'); st.pic = u; drop.classList.add('has'); drop.querySelector('span').innerHTML = `<img src="${u}" alt=""> Picture added · tap to change`;
        f.querySelector('.jr-ai').hidden = false; f.querySelector('.jr-aiout').innerHTML = '';
      } catch { drop.querySelector('span').textContent = 'That picture didn\'t work. Try a smaller screenshot.'; } };
    fin.onchange = () => take(fin.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); };
    f.onpaste = e => { const it = [...(e.clipboardData?.items || [])].find(x => /^image\//.test(x.type)); if (it) { e.preventDefault(); take(it.getAsFile()); } };
    // AI reads the picture and fills the form (J 8:12pm ET 14 Dec). Nothing is saved until the member presses Save.
    const setv = (n, v) => { if (v != null && f.elements[n]) f.elements[n].value = v; };
    const fill = t => { if (t.sym) { if (TICKS.includes(t.sym)) setv('sym', t.sym); else { setv('sym', '_'); setv('osym', t.sym); } f.querySelector('.jr-oth').hidden = val('sym') !== '_'; }
      if (t.side === 'L' || t.side === 'S') f.querySelector(`[data-seg=side] [data-v="${t.side}"]`).click();
      setv('entry', t.entry);
      const parts = f.querySelector('.jr-parts');
      if (t.exits && t.exits.length > 1) { f.elements.partials.checked = true; parts.querySelectorAll('.jr-prow').forEach(r => r.remove()); t.exits.forEach(e => parts.querySelector('.jr-addp').insertAdjacentHTML('beforebegin', prow(e))); }
      else { f.elements.partials.checked = false; setv('exit', t.exit ?? (t.exits && t.exits[0] ? t.exits[0].p : null)); setv('qty', t.qty); }
      if (t.date) { const tm = t.time ? t.time.padStart(5, '0') : val('at').slice(11, 16) || '09:30'; setv('at', t.date + 'T' + tm); }
      ptSync(); res(); };
    f.querySelector('[data-ai]').onclick = async () => { const b = f.querySelector('[data-ai]'), o = f.querySelector('.jr-aiout'); if (!st.pic) return; b.disabled = true; b.textContent = 'Reading…'; o.innerHTML = '';
      let r; try { r = await (await fetch('/api/journal-read', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pic: st.pic }) })).json(); } catch { r = { error: 'ai' }; }
      b.disabled = false; b.textContent = '✨ Fill in from the picture';
      if (r.error) { o.innerHTML = `<p class="jr-err">${{ off: 'AI reading isn\'t switched on yet.', limit: 'You\'ve used today\'s picture reads. Try again tomorrow.', pic: 'That picture can\'t be read. Try a screenshot.' }[r.error] || 'The AI couldn\'t read it. Try again or fill it in yourself.'}</p>`; return; }
      const ts = (r.trades || []).filter(t => t.entry != null || t.exit != null || (t.exits && t.exits.length));
      if (!ts.length) { o.innerHTML = `<p class="note">No trade found on the picture.${r.note ? ' ' + esc(r.note) : ''}</p>`; return; }
      fill(ts[0]);
      o.innerHTML = `<p class="note">Filled in ${ts.length > 1 ? 'trade 1 of ' + ts.length : 'the trade'}. Check every number before saving.</p>` + (ts.length > 1 ? `<div class="jr-chips">${ts.map((t, i) => `<button type="button" data-pick="${i}" class="${i ? '' : 'on'}">${esc(t.sym || '?')} ${t.side === 'S' ? 'short' : 'long'} ${t.entry != null ? '@ ' + px(t.entry) : ''}</button>`).join('')}</div>` : '');
      o.querySelectorAll('[data-pick]').forEach(x => x.onclick = () => { o.querySelectorAll('[data-pick]').forEach(y => y.classList.toggle('on', y === x)); fill(ts[+x.dataset.pick]); }); };
    f.querySelector('[data-cancel]')?.addEventListener('click', () => { S.edit = null; draw(); });
    f.onsubmit = async e => { e.preventDefault(); const t = tr(), er = f.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
      if (!t.sym || !/^[A-Z0-9]{1,6}$/.test(t.sym)) return say('Pick a ticker.'); if (t.entry == null || t.exit == null) return say('Add the entry and exit price.'); if (f.elements.partials.checked && (!t.exits || !t.exits.length)) return say('Add at least one exit: contracts and price.'); if (!(t.qty > 0)) return say('Add how many contracts.'); if (!t.at) return say('Add the date and time.');
      if (!TICKS.includes(t.sym) && !PV[t.sym] && !t.pv) return say('Add the $ per point for ' + t.sym + '.');
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Saving…';
      if (val('sym') !== '_') LS('oneind_jr_sym', t.sym); if (!S.edit) LS('oneind_jr_fee', val('fee'));
      const editing = S.edit && !S.edit.sample ? S.edit : null;
      const r = await post({ action: editing ? 'update' : 'add', id: editing && editing.id, trade: t, pic: st.pic });
      if (!r || !r.ok) { btn.disabled = false; btn.textContent = 'Save trade'; return say(r && r.error === 'big' ? 'That picture is too big.' : r && r.error === 'full' ? 'Your journal is full (3,000 trades).' : 'That didn\'t save. Try again.'); }
      const d = new Date(t.at); S.y = d.getFullYear(); S.m = d.getMonth(); S.sel = editing ? String(editing.id) : null; S.edit = null; S.day = ''; await load(); };
  }

  async function post(b) { try { return await (await fetch('/api/journal', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json(); } catch { return null; } }
  function csv() {
    const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Date', 'Ticker', 'Side', 'Entry', 'Exit', 'Stop', 'Contracts', 'Fees', 'Partials', 'Points', 'P&L', 'R', 'Setup', 'Followed plan', 'Mood', 'Notes', 'Lesson']].concat(S.trades.slice().sort((a, b) => a.at - b.at).map(t => {
      const r = rOf(t); return [new Date(t.at).toISOString(), t.sym, t.side === 'S' ? 'Short' : 'Long', t.entry, t.exit, t.stop, t.qty, t.fees, t.exits && t.exits.length > 1 ? t.exits.map(e => e.q + '@' + e.p).join(' ') : '', Math.round(pts(t) * 100) / 100, Math.round(pnl(t) * 100) / 100, r == null ? '' : r.toFixed(2), t.setup, t.plan == null ? '' : t.plan ? 'Yes' : 'No', t.mood ? MOODN[t.mood - 1] : '', t.notes, t.lesson]; }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'trade-journal.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  load();
}
