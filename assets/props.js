// Prop firm tracker tab (J 8:14pm ET 14 Dec): purchases, resets, activation and monthly fees vs payouts, up or down on the year,
// and a tax estimate at the member's own rate. Saved on the account (/api/props). With no entries it shows SAMPLE numbers.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const FIRMS = ['Apex', 'Topstep', 'Tradeify', 'Lucid', 'Take Profit Trader', 'MyFundedFutures', 'Alpha Futures', 'Bulenox', 'FundedNext Futures', 'Earn2Trade'];
const KIND = { buy: ['Account purchase', 'cost'], reset: ['Reset', 'cost'], activation: ['Activation fee', 'cost'], fee: ['Monthly / data fee', 'cost'], payout: ['Payout', 'in'] };
const money = (v, sign) => (v < 0 ? '−' : sign && v > 0 ? '+' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) % 1 ? 2 : 0 });
const isIn = e => e.kind === 'payout';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function sample() {
  const y = new Date().getFullYear(), m = new Date().getMonth(), out = [];
  const rows = [[0, 3, 'buy', 'Apex', 167, '50K eval'], [0, 9, 'buy', 'Apex', 167, '50K eval'], [0, 20, 'activation', 'Apex', 85, '50K PA'], [1, 2, 'fee', 'Topstep', 49, ''], [1, 6, 'buy', 'Topstep', 165, '100K combine'],
    [1, 25, 'payout', 'Apex', 1850, 'First payout'], [2, 4, 'reset', 'Topstep', 99, ''], [2, 18, 'buy', 'Tradeify', 199, '100K'], [3, 8, 'payout', 'Apex', 2400, ''], [3, 22, 'buy', 'Apex', 167, '50K eval'],
    [4, 10, 'payout', 'Tradeify', 1500, ''], [5, 3, 'reset', 'Apex', 80, ''], [5, 27, 'payout', 'Topstep', 2100, ''], [6, 12, 'buy', 'Lucid', 150, '50K'], [7, 5, 'payout', 'Apex', 3200, ''], [8, 9, 'buy', 'Apex', 167, '50K eval'],
    [8, 14, 'fee', 'Topstep', 49, ''], [9, 2, 'payout', 'Lucid', 1200, ''], [10, 11, 'buy', 'Tradeify', 199, '100K'], [10, 20, 'payout', 'Apex', 2750, ''], [11, 4, 'reset', 'Tradeify', 99, ''], [11, 9, 'payout', 'Tradeify', 1650, '']];
  rows.forEach(([mo, d, kind, firm, amt, acct], i) => { if (mo > m) return; out.push({ id: 's' + i, sample: true, kind, firm, amt, acct, note: '', at: new Date(y, mo, Math.min(d, new Date().getDate() + (mo < m ? 31 : 0)), 12).getTime() }); });
  return out;
}

export function mount(el) {
  const S = { entries: [], sample: false, y: new Date().getFullYear(), edit: null, kind: 'buy', firm: '' };
  el.innerHTML = '<div class="jr pt"><p class="note">Loading your prop tracker…</p></div>';
  const root = el.firstChild;
  const load = async () => {
    let r; try { r = await (await fetch('/api/props', { credentials: 'same-origin' })).json(); } catch { r = null; }
    if (!r || r.error) { root.innerHTML = `<p class="note">${r && r.error === 'signin' ? 'Sign in to use the prop tracker.' : 'The prop tracker didn\'t load. Refresh to try again.'}</p>`; return; }
    S.entries = r.entries || []; S.sample = !S.entries.length; if (S.sample) S.entries = sample(); draw();
  };
  const rate = () => { const v = parseFloat(LS('oneind_prop_tax')); return Number.isFinite(v) && v >= 0 && v <= 70 ? v : 25; };
  const firms = () => [...new Set([...FIRMS, ...S.entries.map(e => e.firm)])];

  function chart(ys) {
    const by = MON.map(() => ({ i: 0, o: 0 })); ys.forEach(e => { const k = new Date(e.at).getMonth(); if (isIn(e)) by[k].i += e.amt; else by[k].o += e.amt; });
    const mx = Math.max(1, ...by.map(b => Math.max(b.i, b.o))), W = 600, H = 170, bw = 16, gx = W / 12, sy = v => v / mx * (H - 34);
    const bars = by.map((b, k) => { const x = k * gx + gx / 2; return `<g><rect x="${x - bw - 1}" y="${H - 18 - sy(b.i)}" width="${bw}" height="${Math.max(0, sy(b.i))}" rx="3" fill="#39ff14"><title>${MON[k]} payouts ${money(b.i)}</title></rect>
      <rect x="${x + 1}" y="${H - 18 - sy(b.o)}" width="${bw}" height="${Math.max(0, sy(b.o))}" rx="3" fill="#ff4d5e"><title>${MON[k]} costs ${money(b.o)}</title></rect>
      <rect x="${x - gx / 2}" y="0" width="${gx}" height="${H}" fill="transparent"><title>${MON[k]}: payouts ${money(b.i)}, costs ${money(b.o)}, net ${money(b.i - b.o, true)}</title></rect>
      <text x="${x}" y="${H - 4}" text-anchor="middle" fill="#93a093" font-size="10">${MON[k]}</text></g>`; }).join('');
    return `<div class="jr-card"><h3>By month <span class="pt-lg"><i style="background:#39ff14"></i>Payouts <i style="background:#ff4d5e"></i>Costs</span></h3><svg viewBox="0 0 ${W} ${H}" class="pt-ch"><line x1="0" x2="${W}" y1="${H - 18}" y2="${H - 18}" stroke="#2a382b"/>${bars}</svg></div>`;
  }

  function draw() {
    const ys = S.entries.filter(e => new Date(e.at).getFullYear() === S.y).sort((a, b) => b.at - a.at);
    const inn = ys.filter(isIn).reduce((a, e) => a + e.amt, 0), out = ys.filter(e => !isIn(e)).reduce((a, e) => a + e.amt, 0), net = inn - out, r = rate();
    const accts = ys.filter(e => e.kind === 'buy').length, pays = ys.filter(isIn).length, tax = Math.max(0, net) * r / 100;
    const years = [...new Set([S.y, new Date().getFullYear(), ...S.entries.map(e => new Date(e.at).getFullYear())])].sort((a, b) => b - a);
    const fm = {}; ys.forEach(e => { const f = fm[e.firm] = fm[e.firm] || { i: 0, o: 0, n: 0, p: 0 }; if (isIn(e)) { f.i += e.amt; f.p++; } else { f.o += e.amt; if (e.kind === 'buy') f.n++; } });
    const tile = (l, v, s, c = '') => `<div class="jr-st"><small>${l}</small><b class="${c}">${v}</b><span>${s}</span></div>`;
    root.innerHTML = `<div class="jr-hd"><h2>Prop firm tracker</h2><select data-y>${years.map(y => `<option${y === S.y ? ' selected' : ''}>${y}</option>`).join('')}</select><span class="sp"></span>${S.sample ? '' : '<button type="button" class="btn ghost sm" data-csv>Export CSV</button>'}<button type="button" class="btn sm" data-new>+ Add entry</button></div>
      ${S.sample ? '<div class="jr-sample"><b>SAMPLE NUMBERS</b><span>Made-up entries so you can see how it works. Add your first purchase or payout and they disappear. Only you can see this.</span></div>' : ''}
      <div class="pt-hero ${net >= 0 ? 'up' : 'down'}"><small>${S.y} · ${net >= 0 ? 'YOU\'RE UP' : 'YOU\'RE DOWN'}</small><b>${money(net, true)}</b><span>${money(inn)} in payouts − ${money(out)} spent${out ? ` · ${(inn / out).toFixed(1)}x return on what you spent` : ''}</span></div>
      <div class="jr-stats">${tile('Payouts', money(inn), pays + ' payout' + (pays === 1 ? '' : 's'), 'pos')}${tile('Spent', money(out), accts + ' account' + (accts === 1 ? '' : 's') + ' bought', 'neg')}
        ${(() => { const b = Object.entries(fm).sort((x, y) => (y[1].i - y[1].o) - (x[1].i - x[1].o))[0]; return tile('Best firm', b ? esc(b[0]) : '–', b ? money(b[1].i - b[1].o, true) + ' net' : 'no entries yet'); })()}
        ${tile('Cost per payout', pays ? money(out / pays) : '–', 'spent ÷ payouts')}
        <div class="jr-st pt-tax"><small>Tax estimate</small><b>${money(tax)}</b><span>at <input type="number" min="0" max="70" step="0.5" value="${r}" data-rate aria-label="Your tax rate"> % of your net</span></div>
        ${tile('After tax', money(net - tax, true), 'what you keep', net - tax >= 0 ? 'pos' : 'neg')}</div>
      <div class="pt-grid"><div class="pt-left">${chart(ys)}
        <div class="jr-card"><h3>By firm</h3>${Object.keys(fm).length ? `<div class="jr-tw"><table><thead><tr><th>Firm</th><th>Accounts</th><th class="r">Spent</th><th class="r">Payouts</th><th class="r">Net</th></tr></thead><tbody>${Object.entries(fm).sort((a, b) => (b[1].i - b[1].o) - (a[1].i - a[1].o)).map(([n, f]) => `<tr><td class="tk">${esc(n)}</td><td>${f.n}</td><td class="r neg">${money(f.o)}</td><td class="r pos">${money(f.i)}</td><td class="r ${f.i - f.o >= 0 ? 'pos' : 'neg'}">${money(f.i - f.o, true)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nothing this year yet.</p>'}</div></div>
      <div class="jr-card jr-list"><h3>Entries · ${S.y}</h3>${ys.length ? `<div class="jr-tw"><table><thead><tr><th>Date</th><th>Firm</th><th>What</th><th class="r">Amount</th><th></th></tr></thead><tbody>${ys.map(e => `<tr data-id="${e.id}"><td>${new Date(e.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td><td class="tk">${esc(e.firm)}${e.acct ? ` <small class="jr-np">${esc(e.acct)}</small>` : ''}</td><td><span class="jr-tag" style="--sc:${isIn(e) ? '#39ff14' : '#ff4d5e'}">${KIND[e.kind][0]}</span></td><td class="r ${isIn(e) ? 'pos' : 'neg'}">${isIn(e) ? '+' : '−'}${money(e.amt)}</td><td class="r">${e.sample ? '' : '<button type="button" class="jr-x" data-ed>Edit</button>'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No entries this year.</p>'}</div>
      <div class="jr-right">${form(S.edit)}</div></div>
      <p class="note pt-disc">Tax estimate = your net for the year × your rate. A rough guide only, not tax advice: fees you can deduct, state tax and how payouts are reported vary. Ask a tax professional.</p>`;
    wire();
  }

  function form(e) {
    e = e || {}; const k = e.kind || S.kind, d = new Date(e.at || Date.now()), loc = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), fs = firms(), firm = e.firm || S.firm || LS('oneind_prop_firm') || 'Apex', other = !fs.includes(firm);
    return `<form class="jr-card jr-form" autocomplete="off"><h3>${e.id ? 'Edit entry' : 'Add entry'}</h3>
      <label>What</label><div class="pt-kinds">${Object.entries(KIND).map(([key, [lab, t]]) => `<button type="button" data-k="${key}" class="${k === key ? 'on ' : ''}${t}">${lab}</button>`).join('')}</div>
      <div class="jr-r2"><label>Firm<select name="firm">${fs.map(x => `<option${x === firm ? ' selected' : ''}>${esc(x)}</option>`).join('')}<option value="_"${other ? ' selected' : ''}>Other…</option></select></label><label>Amount ($)<input name="amt" type="number" step="0.01" min="0" required value="${e.amt ?? ''}"></label></div>
      <label class="pt-oth"${other ? '' : ' hidden'}>Firm name<input name="ofirm" maxlength="40" value="${other ? esc(firm) : ''}"></label>
      <div class="jr-r2"><label>Date<input name="at" type="date" required value="${loc}"></label><label>Account <small>(optional)</small><input name="acct" maxlength="40" placeholder="e.g. 50K eval" value="${esc(e.acct || '')}"></label></div>
      <label>Note<input name="note" maxlength="300" placeholder="optional" value="${esc(e.note || '')}"></label>
      <p class="jr-err" hidden></p><div class="jr-btns"><button class="btn" type="submit">${e.id ? 'Save changes' : 'Add'}</button>${e.id ? '<button type="button" class="btn ghost" data-cancel>Cancel</button><button type="button" class="btn ghost jr-del" data-del>Delete</button>' : ''}</div></form>`;
  }

  function wire() {
    root.querySelector('[data-y]').onchange = e => { S.y = +e.target.value; draw(); };
    root.querySelector('[data-rate]').onchange = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= 70) LS('oneind_prop_tax', String(v)); draw(); };
    root.querySelector('[data-new]').onclick = () => { S.edit = null; draw(); const f = root.querySelector('.jr-form'); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.elements.amt.focus({ preventScroll: true }); };
    root.querySelector('[data-csv]')?.addEventListener('click', csv);
    root.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { S.edit = S.entries.find(e => String(e.id) === b.closest('tr').dataset.id); draw(); root.querySelector('.jr-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    const f = root.querySelector('.jr-form'), val = n => f.elements[n].value;
    let kind = f.querySelector('.pt-kinds .on').dataset.k;
    f.querySelector('.pt-kinds').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; S.kind = kind; f.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); };
    f.elements.firm.onchange = () => { f.querySelector('.pt-oth').hidden = val('firm') !== '_'; };
    f.querySelector('[data-cancel]')?.addEventListener('click', () => { S.edit = null; draw(); });
    const del = f.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Tap again'; return; } await post({ action: 'delete', id: S.edit.id }); S.edit = null; load(); };
    f.onsubmit = async e => { e.preventDefault(); const er = f.querySelector('.jr-err'), say = m => { er.textContent = m; er.hidden = false; };
      const firm = val('firm') === '_' ? val('ofirm').trim() : val('firm'), amt = +val('amt'), at = new Date(val('at') + 'T12:00').getTime();
      if (!firm) return say('Add the firm name.'); if (!(amt > 0)) return say('Add the amount.'); if (!at) return say('Add the date.');
      const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Saving…'; LS('oneind_prop_firm', firm); S.firm = firm;
      const ed = S.edit && !S.edit.sample ? S.edit : null;
      const r = await post({ action: ed ? 'update' : 'add', id: ed && ed.id, entry: { kind, firm, amt, at, acct: val('acct'), note: val('note') } });
      if (!r || !r.ok) { b.disabled = false; b.textContent = 'Add'; return say('That didn\'t save. Try again.'); }
      S.y = new Date(at).getFullYear(); S.edit = null; load(); };
  }
  async function post(b) { try { return await (await fetch('/api/props', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json(); } catch { return null; } }
  function csv() {
    const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Date', 'Firm', 'Account', 'Type', 'Amount', 'In/Out', 'Note']].concat(S.entries.slice().sort((a, b) => a.at - b.at).map(e => [new Date(e.at).toISOString().slice(0, 10), e.firm, e.acct, KIND[e.kind][0], e.amt, isIn(e) ? 'In' : 'Out', e.note]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'prop-tracker.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  load();
}
