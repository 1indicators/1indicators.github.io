// Members zone PLAYBOOK tab (J 6:14pm ET 15 Dec; open to every tier): each member writes up their own setups
// (what it looks like, the rules, stop, target, when to skip it, a picture). Private to the member (/api/playbook).
// The journal links to it by NAME: a setup saved here becomes a setup chip in the journal, and every journal trade
// tagged with that name counts on the card (trades, win rate, net, average).
import * as P from '/assets/acct-prefs.js?v=2';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BASE = ['FBD', 'FBO', 'Reclaim', 'A+']; // the journal's own first setup chips
const JR = ['FBD', 'FBO', 'Reclaim', 'A+', 'Short', 'Long', 'Tilted 😈', 'Guessed 🤔', 'FOMO 🙃'];
const COLS = ['#39ff14', '#ff4d5e', '#b78cff', '#22d3ee', '#ffd60a', '#ff8a1f', '#4a9dff', '#eef2ee'];
const SIDE = { L: 'Long', S: 'Short', B: 'Long or short' };
const money = n => (n < 0 ? '−$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US');

// shrink a picture to a JPEG that fits the account (same idea as the journal)
async function shrink(file) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  let w = 1200, q = .82, out = '';
  for (let k = 0; k < 6; k++) {
    const s = Math.min(1, w / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q);
    if (out.length < 380000) break; w *= .8; q -= .07;
  }
  return out.length < 400000 ? out : null;
}

export async function mount(el) {
  await P.pull();
  const S = { setups: [], trades: [], pnl: null, edit: null, pics: {}, msg: '', busy: false, err: false };
  const api = async (body) => { try { return await (await fetch('/api/playbook', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); } catch { return { error: 'net' }; } };
  const load = async () => { try { const r = await (await fetch('/api/playbook', { credentials: 'same-origin' })).json(); S.setups = r.setups || []; S.err = !!r.error; } catch { S.err = true; } };
  try { const [j, J] = await Promise.all([fetch('/api/journal', { credentials: 'same-origin' }).then(r => r.json()), import('/assets/journal.js?v=67')]); S.trades = j.trades || []; S.pnl = J.pnl; } catch { /* cards show without numbers */ }
  const stats = name => { const ts = S.pnl ? S.trades.filter(t => t.setup === name) : []; if (!ts.length) return null; const pl = ts.map(S.pnl), net = pl.reduce((a, b) => a + b, 0); return { n: ts.length, win: Math.round(pl.filter(x => x > 0).length / ts.length * 100), net, avg: net / ts.length }; };
  const pic = async id => { if (S.pics[id] !== undefined) return; S.pics[id] = null; try { const r = await (await fetch('/api/playbook?pic=' + id, { credentials: 'same-origin' })).json(); S.pics[id] = r.pic || null; } catch { /* no picture */ }
    el.querySelectorAll(`[data-pic="${id}"]`).forEach(b => { if (S.pics[id]) b.innerHTML = `<img src="${S.pics[id]}" alt="">`; }); };
  const st = s => { const x = stats(s); return x ? `<div class="pb-st"><span><b>${x.n}</b>trade${x.n === 1 ? '' : 's'}</span><span><b>${x.win}%</b>win rate</span><span><b class="${x.net >= 0 ? 'g' : 'r'}">${money(x.net)}</b>net</span><span><b class="${x.avg >= 0 ? 'g' : 'r'}">${money(x.avg)}</b>a trade</span></div>` : '<p class="pb-none">No journal trades with this setup yet.</p>'; };
  const card = s => `<article class="pb-c" style="--c:${s.color}"><button type="button" class="pb-pic" data-edit="${s.id}" data-pic="${s.pic ? s.id : ''}">${s.pic && S.pics[s.id] ? `<img src="${S.pics[s.id]}" alt="">` : `<span>${s.pic ? 'Loading the picture…' : 'No picture yet'}</span>`}</button>
    <div class="pb-b"><h3>${esc(s.name)}<em class="${s.side}">${SIDE[s.side]}</em></h3>${s.sum ? `<p class="pb-sum">${esc(s.sum)}</p>` : ''}
      ${s.rules.length ? `<ol class="pb-rules">${s.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ol>` : '<p class="pb-none">No rules written yet.</p>'}
      ${s.stop || s.target ? `<div class="pb-kv">${s.stop ? `<span><small>Stop</small>${esc(s.stop)}</span>` : ''}${s.target ? `<span><small>Target</small>${esc(s.target)}</span>` : ''}</div>` : ''}
      ${s.avoid ? `<p class="pb-avoid"><small>Skip it when</small>${esc(s.avoid)}</p>` : ''}
      ${st(s.name)}<div class="pb-act"><button type="button" class="btn ghost sm" data-edit="${s.id}">Edit</button><a class="btn ghost sm" href="/members/journal/">Open the journal</a></div></div></article>`;

  function draw() {
    const have = new Set(S.setups.map(s => s.name)), used = [...new Set(S.trades.map(t => t.setup).filter(Boolean))];
    const todo = [...new Set([...(S.setups.length ? [] : BASE), ...used])].filter(n => !have.has(n));
    el.innerHTML = `<div class="pb">
      <div class="pb-head"><h2>Playbook</h2><p>Your setups, written down once. Each one becomes a setup chip in the journal, and the trades you tag with it count here.</p><button type="button" class="btn sm" data-new>+ New setup</button></div>
      ${S.err ? '<p class="note">The playbook didn\'t load. Refresh to try again.</p>' : ''}
      ${S.setups.length ? `<div class="pb-grid">${S.setups.map(card).join('')}</div>` : `<div class="pb-empty"><b>Your playbook is empty.</b><span>Write down the setups you trade: what it looks like, your rules, where the stop goes. Start with one below or press + New setup.</span></div>`}
      ${todo.length ? `<div class="pb-todo"><h4>${S.setups.length ? 'In your journal, not written up yet' : 'Start with one of these'}</h4><div>${todo.map(n => { const x = stats(n); return `<button type="button" data-start="${esc(n)}"><b>${esc(n)}</b><small>${x ? `${x.n} trade${x.n === 1 ? '' : 's'} · ${x.win}% wins` : 'write the rules'}</small></button>`; }).join('')}</div></div>` : ''}
      ${S.edit ? form(S.edit) : ''}</div>`;
    S.setups.filter(s => s.pic).forEach(s => pic(s.id));
  }
  const form = d => `<div class="rc-pop" data-pop><form class="cal-form pb-form"><h3>${d.id ? 'Edit setup' : 'New setup'}</h3>
    <div class="cal-fr"><label>Name<input name="name" maxlength="30" required value="${esc(d.name || '')}" placeholder="Reclaim"></label><label>Side<span class="hmseg pb-side">${Object.entries(SIDE).map(([k, t]) => `<button type="button" data-side="${k}" class="${(d.side || 'B') === k ? 'on' : ''}">${t}</button>`).join('')}</span></label></div>
    <label>Colour<span class="pb-cols">${COLS.map(c => `<button type="button" data-col="${c}" class="${(d.color || COLS[0]) === c ? 'on' : ''}" style="--c:${c}" aria-label="Colour ${c}"></button>`).join('')}</span></label>
    <label>What it looks like<textarea name="sum" maxlength="600" rows="2" placeholder="In your own words: what has to happen on the chart.">${esc(d.sum || '')}</textarea></label>
    <label>Your rules, one per box</label><div class="pb-rl">${[...(d.rules || []), ...Array(1 + (d.extra || 0)).fill('')].slice(0, 12).map(r => `<input name="rule" maxlength="160" value="${esc(r)}" placeholder="A rule you must see before you take it">`).join('')}</div><button type="button" class="pb-addr" data-addr>+ Another rule</button>
    <div class="cal-fr"><label>Where the stop goes<input name="stop" maxlength="200" value="${esc(d.stop || '')}"></label><label>Where you take profit<input name="target" maxlength="200" value="${esc(d.target || '')}"></label></div>
    <label>Skip it when<input name="avoid" maxlength="400" value="${esc(d.avoid || '')}" placeholder="News in 2 minutes, third try at the same level…"></label>
    <label>Example picture</label><div class="pb-drop" data-drop>${d.newPic ? `<img src="${d.newPic}" alt=""><button type="button" data-nopic>✕ Remove</button>` : d.pic && d.newPic !== null ? `${S.pics[d.id] ? `<img src="${S.pics[d.id]}" alt="">` : '<span>Picture saved</span>'}<button type="button" data-nopic>✕ Remove</button>` : '<span>Drop a chart picture here, paste it (Ctrl+V), or click to pick one</span>'}<input type="file" accept="image/*" hidden></div>
    <p class="cal-msg">${esc(S.msg)}</p>
    <div class="cal-fb">${d.id ? `<button type="button" class="btn ghost sm pb-del" data-del>Delete</button>` : ''}<button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn sm">${S.busy ? 'Saving…' : 'Save setup'}</button></div></form></div>`;
  // keep what is typed when the form redraws (side, colour, picture changes)
  const grab = () => { const f = el.querySelector('.pb-form'); if (!f || !S.edit) return; const v = n => f.elements[n] ? f.elements[n].value : ''; Object.assign(S.edit, { name: v('name'), sum: v('sum'), stop: v('stop'), target: v('target'), avoid: v('avoid'), rules: [...f.querySelectorAll('[name=rule]')].map(i => i.value.trim()).filter(Boolean) }); };
  const setPic = async file => { if (!file || !S.edit) return; grab(); const p = await shrink(file).catch(() => null); if (p) { S.edit.newPic = p; S.msg = ''; } else S.msg = "That picture didn't work. Try a screenshot."; draw(); };

  el.addEventListener('click', async e => {
    const t = e.target;
    if (t.closest('[data-new]')) { S.edit = { side: 'B', color: COLS[S.setups.length % COLS.length], rules: [] }; S.msg = ''; return draw(); }
    const start = t.closest('[data-start]'); if (start) { S.edit = { name: start.dataset.start, side: 'B', color: COLS[S.setups.length % COLS.length], rules: [] }; S.msg = ''; return draw(); }
    const ed = t.closest('[data-edit]'); if (ed && !t.closest('[data-pop]')) { const s = S.setups.find(x => x.id === +ed.dataset.edit); if (s) { S.edit = { ...s, rules: [...s.rules] }; S.msg = ''; draw(); } return; }
    if (!S.edit) return;
    const side = t.closest('[data-side]'), colb = t.closest('[data-col]');
    if (side) { grab(); S.edit.side = side.dataset.side; return draw(); }
    if (colb) { grab(); S.edit.color = colb.dataset.col; return draw(); }
    if (t.closest('[data-addr]')) { const blank = [...el.querySelectorAll('[name=rule]')].filter(i => !i.value.trim()).length; grab(); S.edit.extra = blank; draw(); const i = [...el.querySelectorAll('[name=rule]')].pop(); if (i) i.focus(); return; }
    if (t.closest('[data-nopic]')) { e.stopPropagation(); grab(); S.edit.newPic = null; S.edit.pic = false; return draw(); }
    if (t.closest('[data-drop]')) return t.closest('[data-drop]').querySelector('input').click();
    const del = t.closest('[data-del]'); if (del) { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Sure? Press again'; return; } await api({ action: 'delete', id: S.edit.id }); S.edit = null; await load(); return draw(); }
    if (t.closest('[data-x]') || t.matches('[data-pop]')) { S.edit = null; draw(); }
  });
  el.addEventListener('change', e => { if (e.target.type === 'file') setPic(e.target.files[0]); });
  el.addEventListener('dragover', e => { if (S.edit && e.target.closest('[data-drop]')) e.preventDefault(); });
  el.addEventListener('drop', e => { if (S.edit && e.target.closest('[data-drop]')) { e.preventDefault(); setPic([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))); } });
  addEventListener('paste', e => { if (!S.edit || !el.isConnected) return; const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); setPic(f); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && S.edit && el.isConnected) { S.edit = null; draw(); } });
  el.addEventListener('submit', async e => {
    e.preventDefault(); if (S.busy) return; grab();
    const d = S.edit, name = (d.name || '').trim();
    if (!name) { S.msg = 'Give the setup a name.'; return draw(); }
    if (S.setups.some(s => s.name.toLowerCase() === name.toLowerCase() && s.id !== d.id)) { S.msg = 'You already have a setup with that name.'; return draw(); }
    S.busy = true; draw();
    const body = { action: d.id ? 'update' : 'add', id: d.id, setup: { name, side: d.side, color: d.color, sum: d.sum, rules: d.rules, stop: d.stop, target: d.target, avoid: d.avoid } };
    if (d.newPic !== undefined) body.pic = d.newPic;
    const r = await api(body); S.busy = false;
    if (!r.ok) { S.msg = r.error === 'full' ? 'The playbook is full (60 setups).' : r.error === 'big' ? 'That picture is too big.' : "That didn't save. Try again."; return draw(); }
    // the journal shows it as a setup chip (its own first chips are already there)
    if (!JR.includes(name)) { let x = []; try { x = JSON.parse(P.get('oneind_jr_setups') || '[]'); } catch { x = []; } if (!x.includes(name)) P.set('oneind_jr_setups', JSON.stringify([...x, name])); }
    if (d.newPic !== undefined && r.id) delete S.pics[r.id];
    S.edit = null; S.msg = ''; await load(); draw();
  });
  el.innerHTML = '<p class="note">Loading your playbook…</p>';
  await load(); draw();
}
