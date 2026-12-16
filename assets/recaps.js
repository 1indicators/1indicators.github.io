// Member Zone RECAPS tab (J 6:14pm ET 15 Dec; open to every tier): the channel's trade recap videos and Shorts in
// one place, newest first. /api/recaps reads the channel's public upload feed on its own, so a new upload shows up
// here without anyone adding it. A video plays in a pop-up over the page (no jump to YouTube).
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TABS = [['all', 'All'], ['recap', 'Trade recaps'], ['short', 'Shorts'], ['video', 'Other videos']];
const when = at => { const d = Math.floor((Date.now() - at) / 864e5); return d < 1 ? 'Today' : d < 2 ? 'Yesterday' : d < 7 ? d + ' days ago' : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
// a trade recap goes on the day in its title ("#1STRAT Trade Recap December 15th, 2026"), not the upload day (J 6:30pm ET 16 Dec)
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const titleAt = v => { if (v.kind !== 'recap') return 0; const t = String(v.title || '').toLowerCase(), up = new Date(v.at); let m = -1, d = 0, y = 0, x = /\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/.exec(t);
  if (x) { m = +x[1] - 1; d = +x[2]; y = +x[3] || 0; } else if ((x = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(20\d\d))?/.exec(t))) { m = MON.indexOf(x[1]); d = +x[2]; y = +x[3] || 0; }
  if (m < 0 || m > 11 || d < 1 || d > 31) return 0; if (y && y < 100) y += 2000; if (!y) y = m > up.getMonth() ? up.getFullYear() - 1 : up.getFullYear(); return new Date(y, m, d, 12).getTime(); };
const thumb = v => `https://i.ytimg.com/vi/${v.id}/${v.kind === 'short' ? 'oar2' : 'hqdefault'}.jpg`;

export async function mount(el) {
  const S = { tab: 'all', q: '', play: null, add: false, msg: '', vids: [], admin: false, err: false };
  const load = async () => { try { const r = await (await fetch('/api/recaps', { credentials: 'same-origin' })).json(); S.vids = (r.videos || []).map(v => { const ta = titleAt(v); return ta ? { ...v, up: v.at, at: ta } : v; }).sort((a, b) => b.at - a.at); S.admin = !!r.admin; S.feed = r.feed; S.err = !!r.error; } catch { S.err = true; } };
  const post = async body => { try { const r = await (await fetch('/api/recaps', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); return !!r.ok; } catch { return false; } };
  const card = v => `<article class="rc-v${v.kind === 'short' ? ' sh' : ''}${v.hidden ? ' hid' : ''}"><button type="button" class="rc-th" data-play="${v.id}" aria-label="Play ${esc(v.title)}"><img loading="lazy" src="${thumb(v)}" alt="" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${v.id}/hqdefault.jpg'"><i class="rc-pl"></i><em class="rc-k ${v.kind}">${v.kind === 'recap' ? 'Trade recap' : v.kind === 'short' ? 'Short' : 'Video'}</em></button>
    <div class="rc-m"><b>${esc(v.title)}</b><small>${when(v.at)}${v.hidden ? ' · hidden from members' : ''}</small>${S.admin ? `<button type="button" class="rc-hide" data-hide="${v.id}" data-on="${v.hidden ? 1 : ''}">${v.hidden ? 'Show' : 'Hide'}</button>` : ''}</div></article>`;

  function draw() {
    const q = S.q.trim().toLowerCase(), list = S.vids.filter(v => (S.tab === 'all' || v.kind === S.tab) && (!q || v.title.toLowerCase().includes(q)));
    const n = k => S.vids.filter(v => k === 'all' || v.kind === k).length, pv = S.play && S.vids.find(v => v.id === S.play);
    const keep = el.querySelector('.rc-q'), had = keep && document.activeElement === keep, pos = had ? keep.selectionStart : 0;
    el.innerHTML = `<div class="rc">
      <div class="rc-head"><h2>Recaps</h2><p>Every trade recap and Short, newest first. New uploads show up here on their own.</p>
        ${S.admin ? '<button type="button" class="btn sm" data-add>+ Add a video</button>' : ''}</div>
      <div class="rc-bar"><span class="hmseg rc-tabs">${TABS.map(([k, t]) => `<button type="button" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${t} <small>${n(k)}</small></button>`).join('')}</span>
        <input class="rc-q" type="search" placeholder="Search the titles" value="${esc(S.q)}" aria-label="Search the titles"></div>
      ${S.admin && S.feed === false ? '<p class="note rc-warn">Admin note: YouTube did not answer the last check, so new uploads may be missing. You can add one by its link with + Add a video.</p>' : ''}
      ${list.length ? `<div class="rc-grid">${list.map(card).join('')}</div>` : `<div class="rc-empty"><b>${S.vids.length ? 'Nothing matches that.' : S.err ? "The videos didn't load. Refresh to try again." : 'No videos here yet.'}</b>${S.vids.length || S.err ? '' : '<span>The next upload on the channel lands here by itself.</span>'}</div>`}
      ${pv ? `<div class="rc-pop" data-pop><div class="rc-box${pv.kind === 'short' ? ' sh' : ''}"><div class="rc-fr"><iframe src="https://www.youtube-nocookie.com/embed/${pv.id}?autoplay=1&rel=0" title="${esc(pv.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><div class="rc-bt"><b>${esc(pv.title)}</b><a class="btn ghost sm" href="https://www.youtube.com/watch?v=${pv.id}" target="_blank" rel="noopener">Open on YouTube ↗</a><button type="button" class="btn ghost sm" data-x>✕ Close</button></div></div></div>` : ''}
      ${S.add ? `<div class="rc-pop" data-pop><form class="cal-form rc-form"><h3>Add a video</h3><label>YouTube link<input name="url" required placeholder="https://www.youtube.com/watch?v=…"></label>
        <label>Kind<select name="kind"><option value="">Work it out from the title</option><option value="recap">Trade recap</option><option value="short">Short</option><option value="video">Other video</option></select></label>
        <label>Upload date (optional)<input type="date" name="date"></label><p class="cal-msg">${esc(S.msg)}</p>
        <div class="cal-fb"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn sm">Add video</button></div></form></div>` : ''}</div>`;
    if (had) { const i = el.querySelector('.rc-q'); i.focus(); try { i.setSelectionRange(pos, pos); } catch { /* fine */ } }
  }
  el.addEventListener('click', async e => {
    const t = e.target, tab = t.closest('[data-tab]'), play = t.closest('[data-play]'), hide = t.closest('[data-hide]');
    if (tab) { S.tab = tab.dataset.tab; return draw(); }
    if (play) { S.play = play.dataset.play; return draw(); }
    if (hide) { if (await post({ action: hide.dataset.on ? 'show' : 'hide', id: hide.dataset.hide })) { await load(); draw(); } return; }
    if (t.closest('[data-add]')) { S.add = true; S.msg = ''; return draw(); }
    if (t.closest('[data-x]') || t.matches('[data-pop]')) { S.play = null; S.add = false; draw(); }
  });
  el.addEventListener('input', e => { if (e.target.classList.contains('rc-q')) { S.q = e.target.value; draw(); } });
  el.addEventListener('submit', async e => {
    e.preventDefault(); const f = new FormData(e.target);
    if (await post({ action: 'add', url: f.get('url'), kind: f.get('kind'), date: f.get('date') })) { S.add = false; await load(); } else S.msg = "That link didn't work. Paste the video's YouTube link.";
    draw();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (S.play || S.add) && el.isConnected) { S.play = null; S.add = false; draw(); } });
  el.innerHTML = '<p class="note">Loading the videos…</p>';
  await load(); draw();
}
