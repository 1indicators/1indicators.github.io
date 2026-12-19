// Admin: TradingView indicator access list (J 2:55am ET 15 Dec).
// Every buyer gives their TradingView username at checkout. You add them to the invite-only scripts on TradingView,
// then tick them off here. When a plan ends a "Take off" job shows up. Nothing here talks to TradingView itself.
const DAY = 86400;
const LS = 'oneind_tvq_tab';
const post = async body => {
  try { return await (await fetch('/api/admin-action', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); }
  catch { return { error: 'network error' }; }
};
const ago = s => { const d = Math.floor((Date.now() / 1000 - s) / 60); return d < 60 ? Math.max(1, d) + 'm' : d < 1440 ? Math.floor(d / 60) + 'h' : Math.floor(d / 1440) + 'd'; };
const day = s => new Date(s * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });

export function mount(el, rows, { esc }) {
  const S = { tab: localStorage.getItem(LS) || 'add', q: '', rows: rows || [], open: false };
  const tn = t => t === 2 ? '<span class="tvq-t t2">ALL-ACCESS</span>' : t === 1 ? '<span class="tvq-t t1">INDICATORS</span>' : '';
  const list = () => {
    const q = S.q.toLowerCase();
    return S.rows.filter(r => (S.tab === 'done' ? r.status === 'done' : r.status === 'pending' && r.kind === S.tab))
      .filter(r => !q || [r.tv, r.email, r.name, r.discord, r.note].some(v => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => S.tab === 'done' ? (b.done_at || 0) - (a.done_at || 0) : a.created - b.created); // oldest waiting first
  };
  const cnt = k => S.rows.filter(r => r.status === 'pending' && r.kind === k).length;
  const row = r => {
    const late = r.status === 'pending' && Date.now() / 1000 - r.created > DAY;
    const who = esc(r.name || '—') + (r.email ? `<br><small>${esc(r.email)}</small>` : '') + (r.discord ? `<br><small>@${esc(r.discord)}</small>` : '');
    const btn = r.status === 'done'
      ? `<button class="tvq-b ghost" data-tv="undo" data-id="${esc(r.id)}">Undo</button>`
      : `<button class="tvq-b go" data-tv="done" data-id="${esc(r.id)}">✓ ${r.kind === 'remove' ? 'Taken off' : 'Added'}</button>`;
    return `<tr data-id="${esc(r.id)}" class="${late ? 'late' : ''}">
      <td class="tvq-name"><b class="tvq-u">${esc(r.tv)}</b><span class="tvq-ua"><button class="tvq-cp" data-cp="${esc(r.tv)}" title="Copy">Copy</button><a href="https://www.tradingview.com/u/${encodeURIComponent(r.tv)}/" target="_blank" rel="noopener">Profile ↗</a></span></td>
      <td>${who}</td><td>${tn(r.tier)}${S.tab === 'done' ? `<br><small>${r.kind === 'remove' ? 'Taken off' : 'Added'}</small>` : ''}</td>
      <td>${S.tab === 'done' ? `${r.done_at ? day(r.done_at) : ''}<br><small>${esc((r.done_by || '').split('@')[0])}</small>` : `<span class="tvq-age${late ? ' red' : ''}">${ago(r.created)} ago</span><br><small>${esc(r.source || '')}</small>`}</td>
      <td class="tvq-nt"><input value="${esc(r.note || '')}" placeholder="Note" data-note="${esc(r.id)}" maxlength="300"></td>
      <td class="tvq-act">${btn}<button class="tvq-x" data-tv="del" data-id="${esc(r.id)}" title="Delete from the list">✕</button></td></tr>`;
  };
  const csv = () => {
    const h = ['tradingview', 'name', 'email', 'discord', 'tier', 'job', 'status', 'asked', 'done', 'done_by', 'source', 'note'];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const t = [h.join(',')].concat(S.rows.map(r => [r.tv, r.name, r.email, r.discord, r.tier, r.kind, r.status, day(r.created), r.done_at ? day(r.done_at) : '', r.done_by, r.source, r.note].map(q).join(','))).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([t], { type: 'text/csv' })), download: 'tradingview-access.csv' }); a.click();
  };
  const draw = () => {
    const y = scrollY, L = list(), na = cnt('add'), nr = cnt('remove');
    el.innerHTML = `<div class="tvq">
      <div class="tvq-head"><h3>📈 TradingView access</h3>
        <span class="tvq-sum">${na ? `<b class="${na ? 'red' : ''}">${na}</b> to add` : 'Nobody waiting to be added'}${nr ? ` · <b>${nr}</b> to take off` : ''}</span><span class="sd-sp"></span>
        <button class="tvq-b ghost" data-tv="csv">Export CSV</button><button class="tvq-b" data-tv="new">+ Add someone</button></div>
      <p class="note">Add each username to the invite-only indicators on TradingView, then tick them off here. When a plan ends with no tier you set by hand, they show up under To take off. Waiting more than a day turns red.</p>
      <form class="tvq-new" ${S.open ? '' : 'hidden'}><input name="tv" placeholder="TradingView username" required maxlength="60"><input name="email" type="email" placeholder="Site account email (optional)"><input name="name" placeholder="Name (optional)"><input name="discord" placeholder="Discord name (optional)">
        <select name="tier"><option value="2">ALL-ACCESS</option><option value="1">INDICATORS</option></select><select name="source"><option>Whop</option><option>Discord shop</option><option>by hand</option><option>giveaway</option></select>
        <select name="kind"><option value="add">Needs adding</option><option value="remove">Needs taking off</option></select><label class="tvq-dn"><input type="checkbox" name="done"> Already done</label><button class="tvq-b go">Save</button></form>
      <div class="tvq-bar"><div class="sd-seg"><button data-tab="add" class="${S.tab === 'add' ? 'on' : ''}">To add${na ? ` · ${na}` : ''}</button><button data-tab="remove" class="${S.tab === 'remove' ? 'on' : ''}">To take off${nr ? ` · ${nr}` : ''}</button><button data-tab="done" class="${S.tab === 'done' ? 'on' : ''}">Done</button></div>
        <input class="tvq-q" type="search" placeholder="Search username, name, email" value="${esc(S.q)}"></div>
      ${L.length ? `<div class="tblwrap"><table class="tbl tvq-tbl"><thead><tr><th>TradingView</th><th>Member</th><th>Plan</th><th>${S.tab === 'done' ? 'Done' : 'Waiting'}</th><th>Note</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>`
        : `<p class="note tvq-empty">${S.q ? 'No match.' : S.tab === 'done' ? 'Nothing ticked off yet.' : 'All caught up. ✅'}</p>`}
    </div>`;
    scrollTo(0, y);
  };
  el.addEventListener('click', async e => {
    const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; localStorage.setItem(LS, S.tab); return draw(); }
    const cp = e.target.closest('[data-cp]');
    if (cp) { try { await navigator.clipboard.writeText(cp.dataset.cp); cp.textContent = 'Copied'; setTimeout(() => { cp.textContent = 'Copy'; }, 1200); } catch { /* old browser */ } return; }
    const b = e.target.closest('[data-tv]'); if (!b) return;
    const a = b.dataset.tv, id = b.dataset.id, r = S.rows.find(x => x.id === id);
    if (a === 'csv') return csv();
    if (a === 'new') { S.open = !S.open; draw(); if (S.open) el.querySelector('.tvq-new input').focus(); return; }
    if (a === 'del') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = '✕'; } }, 2500); return; }
      const res = await post({ action: 'tv_delete', id }); if (res.ok) { S.rows = S.rows.filter(x => x !== r); draw(); } return; }
    if (a === 'done' || a === 'undo') {
      b.disabled = true;
      const res = await post({ action: a === 'done' ? 'tv_done' : 'tv_undo', id });
      if (res.ok && r) { r.status = a === 'done' ? 'done' : 'pending'; r.done_at = a === 'done' ? Math.floor(Date.now() / 1000) : null; r.done_by = a === 'done' ? 'you' : null;
        const tr = b.closest('tr'); tr.classList.add('tvq-gone'); setTimeout(draw, 350); }
      else { b.disabled = false; b.textContent = '⚠️ ' + (res.error || 'Try again'); }
    }
  });
  el.addEventListener('input', e => { if (e.target.matches('.tvq-q')) { S.q = e.target.value; const p = e.target.selectionStart; draw(); const q = el.querySelector('.tvq-q'); q.focus(); q.setSelectionRange(p, p); } });
  el.addEventListener('change', async e => {
    const n = e.target.dataset.note; if (!n) return;
    const r = S.rows.find(x => x.id === n), res = await post({ action: 'tv_note', id: n, note: e.target.value });
    if (res.ok && r) { r.note = e.target.value; e.target.classList.add('saved'); setTimeout(() => e.target.classList.remove('saved'), 900); }
  });
  el.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    const body = { action: 'tv_add', tv: f.tv.value, email: f.email.value, name: f.name.value, discord: f.discord.value, tier: +f.tier.value, source: f.source.value, kind: f.kind.value, done: f.done.checked };
    const res = await post(body);
    if (!res.ok) { alert(res.error || 'Something went wrong'); return; }
    if (res.id) S.rows.unshift({ id: res.id, tv: f.tv.value.trim().replace(/^@/, ''), email: body.email, name: body.name, discord: body.discord, tier: body.tier, kind: body.kind, status: body.done ? 'done' : 'pending', source: body.source, created: Math.floor(Date.now() / 1000), done_at: body.done ? Math.floor(Date.now() / 1000) : null, done_by: body.done ? 'you' : null });
    S.open = false; S.tab = body.done ? 'done' : body.kind; draw();
  });
  draw();
}
