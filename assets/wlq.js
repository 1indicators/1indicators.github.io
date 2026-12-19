// Admin: website waitlist (J 8:41-8:42pm ET 15 Dec). People save a card when they join and are charged only when you press Accept.
const LS = 'oneind_wlq_tab';
const post = async body => {
  try { return await (await fetch('/api/admin-action', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); }
  catch { return { error: 'network error' }; }
};
const day = s => s ? new Date(s * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
const ago = s => { const d = Math.floor((Date.now() / 1000 - s) / 60); return d < 60 ? Math.max(1, d) + 'm' : d < 1440 ? Math.floor(d / 60) + 'h' : Math.floor(d / 1440) + 'd'; };

export function mount(el, d, { esc, money }) {
  const S = { tab: localStorage.getItem(LS) || 'wait', q: '', rows: d.waitlist || [], on: d.wlon !== false };
  const price = t => money((d.prices || {})[t === 1 ? 1 : 2] || 0);
  const tn = t => t === 1 ? '<span class="tvq-t t1">INDICATORS</span>' : '<span class="tvq-t t2">ALL-ACCESS</span>';
  const TABS = [['wait', 'Waiting'], ['ok', 'Accepted'], ['no', 'Declined'], ['card', 'No card yet']];
  const cnt = k => S.rows.filter(r => r.status === k).length;
  const list = () => {
    const q = S.q.toLowerCase();
    return S.rows.filter(r => r.status === S.tab)
      .filter(r => !q || [r.email, r.first_name, r.last_name, r.discord_username, r.tv, r.heard].some(v => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => S.tab === 'wait' || S.tab === 'card' ? a.created - b.created : (b.decided_at || 0) - (a.decided_at || 0));
  };
  const row = (r, i) => {
    const who = `<b>${esc([r.first_name, r.last_name].filter(Boolean).join(' ') || '—')}</b><br><small>${esc(r.email || '')}</small>` + (r.discord_username ? `<br><small>@${esc(r.discord_username)}</small>` : '<br><small class="warnc">Discord not linked</small>');
    const act = r.status === 'wait'
      ? `<button class="tvq-b go" data-wl="accept" data-uid="${esc(r.uid)}">Accept · charge ${price(r.tier)}</button><button class="tvq-b ghost" data-wl="decline" data-uid="${esc(r.uid)}">Decline</button>`
      : r.status === 'no' ? `<button class="tvq-b ghost" data-wl="reset" data-uid="${esc(r.uid)}">Put back</button>` : '';
    return `<tr data-uid="${esc(r.uid)}"><td class="num">${S.tab === 'wait' ? '#' + (i + 1) : ''}</td><td>${who}</td><td>${tn(r.tier)}${r.code ? `<br><small>code ${esc(r.code)}</small>` : ''}</td>
      <td>${r.tv ? `<b>${esc(r.tv)}</b>` : '<small class="warnc">not given yet</small>'}</td><td><small>${esc(r.heard || '')}</small></td>
      <td>${S.tab === 'wait' || S.tab === 'card' ? `${ago(r.created)} ago` : `${day(r.decided_at)}<br><small>${esc((r.decided_by || '').split('@')[0])}</small>`}</td>
      <td class="tvq-act"><div class="wl-acts">${act}</div></td></tr>`;
  };
  const csv = () => {
    const h = ['status', 'joined', 'name', 'email', 'discord', 'tier', 'tradingview', 'heard', 'code', 'decided', 'decided_by'];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const t = [h.join(',')].concat(S.rows.map(r => [r.status, day(r.created), [r.first_name, r.last_name].filter(Boolean).join(' '), r.email, r.discord_username, r.tier, r.tv, r.heard, r.code, day(r.decided_at), r.decided_by].map(q).join(','))).join('\n');
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([t], { type: 'text/csv' })), download: 'website-waitlist.csv' }).click();
  };
  const draw = (msg) => {
    const y = scrollY, L = list(), nw = cnt('wait');
    el.innerHTML = `<div class="tvq wlq">
      <div class="tvq-head"><h3>⏳ Website waitlist</h3>
        <span class="tvq-sum">${nw ? `<b class="red">${nw}</b> waiting for you` : 'Nobody waiting'}</span><span class="sd-sp"></span>
        <button class="tvq-b ghost" data-wl="csv">Export CSV</button>
        <button class="tvq-b ${S.on ? 'go' : 'ghost'}" data-wl="onoff">${S.on ? 'Waitlist ON' : 'Waitlist OFF'}</button></div>
      <p class="note">${S.on ? 'Website buyers save a card and wait here. <b>Accept charges their card right away</b> and starts the plan (Discord role, TradingView list, a "You\'re in" DM). Decline removes the saved card; they are never charged. The Discord store (Whop, Server Shop) is not affected.' : 'The waitlist is off: website buyers pay and get in straight away. People already waiting stay below.'}</p>
      ${msg ? `<p class="note wlq-msg">${esc(msg)}</p>` : ''}
      <div class="tvq-bar"><div class="sd-seg">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${n}${cnt(k) ? ' · ' + cnt(k) : ''}</button>`).join('')}</div>
        <input class="tvq-q" type="search" placeholder="Search name, email, TradingView" value="${esc(S.q)}"></div>
      ${L.length ? `<div class="tblwrap"><table class="tbl tvq-tbl"><thead><tr><th></th><th>Person</th><th>Plan</th><th>TradingView</th><th>Heard from</th><th>${S.tab === 'wait' || S.tab === 'card' ? 'Joined' : 'Decided'}</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>`
        : `<p class="note tvq-empty">${S.q ? 'No match.' : S.tab === 'wait' ? 'Nobody waiting.' : S.tab === 'card' ? 'Nobody stopped before saving a card.' : 'Nobody here yet.'}</p>`}
      ${S.tab === 'card' && L.length ? '<p class="note">These people started joining but left before saving a card. They are not on the list until they finish.</p>' : ''}
    </div>`;
    scrollTo(0, y);
  };
  el.addEventListener('click', async e => {
    const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; localStorage.setItem(LS, S.tab); return draw(); }
    const b = e.target.closest('[data-wl]'); if (!b) return;
    const a = b.dataset.wl, r = S.rows.find(x => x.uid === b.dataset.uid);
    if (a === 'csv') return csv();
    if (a === 'onoff') {
      if (!confirm(S.on ? 'Turn the waitlist OFF? Website buyers will pay and get in straight away.' : 'Turn the waitlist ON? Website buyers will save a card and wait for you.')) return;
      const res = await post({ action: 'wl_onoff', on: !S.on }); if (res.ok) S.on = !S.on; return draw(res.message || res.error);
    }
    if (!r) return;
    if (a === 'accept' && !confirm(`Accept ${r.first_name || r.email}? Their saved card is charged ${price(r.tier)} now and their ${r.tier === 1 ? 'Tier 1 INDICATORS' : 'Tier 2 ALL-ACCESS'} membership starts.`)) return;
    if (a === 'decline' && !confirm(`Decline ${r.first_name || r.email}? Their saved card is removed and they are not charged.`)) return;
    b.disabled = true; b.textContent = '…';
    const res = await post({ action: 'wl_' + a, uid: r.uid });
    if (res.ok) { r.status = a === 'accept' ? 'ok' : a === 'decline' ? 'no' : (r.card ? 'wait' : 'card'); r.decided_at = a === 'reset' ? null : Math.floor(Date.now() / 1000); r.decided_by = 'you'; }
    draw(res.message || res.error);
  });
  el.addEventListener('input', e => { if (e.target.matches('.tvq-q')) { S.q = e.target.value; const p = e.target.selectionStart; draw(); const q = el.querySelector('.tvq-q'); q.focus(); q.setSelectionRange(p, p); } });
  draw();
}
