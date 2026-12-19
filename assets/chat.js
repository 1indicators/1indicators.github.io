// Member Zone > Channels: the Discord chats on the website (J 4:24pm ET 13 Dec).
// Reads /api/chat, posts through it (Discord shows the member's name + picture with an APP tag).
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEEN = 'oneind_chat_seen', LAST = 'oneind_chat_ch';
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private */ } } };
const LOCK = '<svg class="cx-lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const big = (a, b) => (BigInt(a || 0) > BigInt(b || 0));

// Discord-style text: **bold**, *italic*, __underline__, ~~strike~~, `code`, ```blocks```, > quotes, ||spoilers||, links, custom emoji.
export function fmt(raw) {
  const keep = [], hold = h => { keep.push(h); return `\u0000${keep.length - 1}\u0000`; };
  let s = esc(raw).replace(/```(?:\w+\n)?([\s\S]*?)```/g, (m, c) => hold(`<pre>${c}</pre>`))
    .replace(/`([^`\n]+)`/g, (m, c) => hold(`<code>${c}</code>`))
    .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, u => hold(`<a href="${u}" target="_blank" rel="noopener nofollow">${u}</a>`))
    .replace(/&lt;(a?):(\w+):(\d+)&gt;/g, (m, a, n, id) => hold(`<img class="cmoji" src="https://cdn.discordapp.com/emojis/${id}.${a ? 'gif' : 'webp'}?size=48" alt=":${n}:" title=":${n}:">`));
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/__([^_]+)__/g, '<u>$1</u>').replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/\|\|([^|]+)\|\|/g, '<span class="cspoil" tabindex="0">$1</span>');
  s = s.split('\n').map(l => l.startsWith('&gt; ') ? `<span class="cq">${l.slice(5)}</span>` : l).join('\n').replace(/\n/g, '<br>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[i]);
}
const when = t => {
  const d = new Date(t), now = new Date(), tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return 'Today ' + tm;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday ' + tm;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + tm;
};

export async function mount(root, opts = {}) {
  root.innerHTML = '<div class="cx-wrap"><p class="note">Loading the channels…</p></div>';
  let info;
  try { const r = await fetch('/api/chat', { credentials: 'same-origin' }); info = await r.json(); }
  catch { info = { error: 'net' }; }
  if (opts.hide && info.channels) info.channels = info.channels.filter(c => !opts.hide.includes(c.id));   // the Dashboard box leaves some channels out
  if (info.error) {
    const why = {
      link: ['Link your Discord to use the channels', 'The channels show what your Discord roles let you see, so your Discord needs to be linked first.', '<a class="btn" href="/auth/discord">Link Discord</a>'],
      notinserver: ['Join the Discord first', 'Your linked Discord account is not in the #1 Indicators server yet.', '<a class="btn" href="https://discord.gg/Gunycfzjbr" target="_blank" rel="noopener">Join the Discord</a>'],
    }[info.error] || ['The channels didn\'t load', 'Try again in a minute.', '<button class="btn" onclick="location.reload()">Try again</button>'];
    root.innerHTML = `<div class="cx-empty"><h3>${why[0]}</h3><p class="note">${why[1]}</p>${why[2]}</div>`;
    return;
  }
  const G = info.guild, chans = info.channels || [];
  if (!chans.some(c => !c.locked)) { root.innerHTML = '<div class="cx-empty"><h3>No channels yet</h3><p class="note">Your Discord roles don\'t open any of the chat channels.</p></div>'; return; }
  const seen = ls.get(SEEN, {});
  let cur = (location.hash.slice(1) && chans.find(c => c.id === location.hash.slice(1))) || chans.find(c => c.id === ls.get(LAST, '') && !c.locked) || chans.find(c => !c.locked);
  // groups in order of first appearance
  const groups = []; chans.forEach(c => { let g = groups.find(x => x.name === c.group); if (!g) groups.push(g = { name: c.group, list: [] }); g.list.push(c); });
  root.innerHTML = `<div class="cx-wrap">
    <aside class="cx-side">${groups.map(g => `<div class="cx-grp"><small>${esc(g.name)}</small>${g.list.map(c => `<button type="button" class="cx-ch${c.locked ? ' lk' : ''}" data-ch="${c.id}"${c.locked ? ' title="ALL-ACCESS only"' : ''}><span class="cx-em">${esc(c.emoji)}</span><span class="cx-nm">${esc(c.name)}</span>${c.locked ? LOCK : '<i class="cx-dot"></i>'}</button>`).join('')}</div>`).join('')}</aside>
    <section class="cx-main">
      <header class="cx-head"><button type="button" class="cx-back" aria-label="Back to channels">‹</button><div><b><span class="cx-em"></span><span class="cx-title"></span><span class="cx-live"><i></i>LIVE</span></b><small class="cx-topic"></small></div>${!opts.hideVoiceLink && (info.voice || []).length ? `<a class="cx-vc" href="https://discord.com/channels/${G}/${info.voice[0].id}" target="_blank" rel="noopener" title="Opens ${esc(info.voice[0].name)} in Discord">🔊 Join <span class="cx-vct">the </span>livestream voice ↗</a>` : ''}<button type="button" class="cx-fs" title="Text size">Aa<sup></sup></button></header>
      <div class="cx-msgs" aria-live="polite"></div>
      <div class="cx-locked" hidden><div class="cx-lkcard">${LOCK}<h3>ALL-ACCESS only</h3><p class="note">This channel opens with the ALL-ACCESS plan. Upgrade to read it and post in it.</p><a class="btn" href="/pricing/">Upgrade</a></div></div>
      <form class="cx-form">
        <div class="cx-rbar" hidden><span>↪ Replying to <b></b></span><button type="button" class="cx-x" aria-label="Cancel reply">✕</button></div>
        <div class="cx-prev" hidden><img alt=""><button type="button" class="cx-x" aria-label="Remove picture">✕</button></div>
        <div class="cx-row"><label class="cx-att" title="Add a picture"><input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden>＋</label>
        <textarea rows="1" maxlength="2000" placeholder=""></textarea><button class="cx-send" type="submit">Send</button><a class="cx-xp" href="/members/level/" hidden title="Your member level"></a></div>
        <p class="cx-note"></p>
      </form>
      <form class="cx-nameform" hidden><p>No Discord? Pick a website username to post. It shows in Discord as <b>yourname · web</b>.</p>
        <div class="cx-row"><input name="name" maxlength="20" placeholder="Username" autocomplete="off"><button class="cx-send" type="submit">Save</button></div>
        <p class="cx-note"></p><a class="cx-linkd" href="/auth/discord">Or link your Discord to post as yourself</a></form>
    </section></div>`;
  const $ = s => root.querySelector(s), box = $('.cx-msgs'), form = $('.cx-form'), ta = form.querySelector('textarea'), fileIn = form.querySelector('input[type=file]');
  // text size button (J 12:27am ET 17 Dec): Aa cycles S / M / L / XL, saved per browser
  { const FS = [['S', .88], ['M', 1], ['L', 1.15], ['XL', 1.3]], fb = $('.cx-fs'); let fi = Math.max(0, FS.findIndex(x => x[0] === (ls.get('oneind_chat_fs2') || 'S')));
    const setFs = () => { root.style.setProperty('--cxz', FS[fi][1]); if (fb) { fb.querySelector('sup').textContent = FS[fi][0]; fb.title = 'Text size: ' + FS[fi][0] + ' (tap to change)'; } };
    setFs(); if (fb) fb.onclick = () => { fi = (fi + 1) % FS.length; ls.set('oneind_chat_fs2', FS[fi][0]); setFs(); }; }
  let file = null, replyTo = null, msgs = [], timer = null, listTimer = null, busy = false;
  // member level chip beside the send button, for every member (J 1:40pm ET 14 Dec); site XP fills its bar
  const xpChip = form.querySelector('.cx-xp');
  const drawXp = async (gain) => {
    let w; try { w = await (await fetch('/api/whoami', { credentials: 'same-origin' })).json(); } catch { return; }
    const L = w && w.level; if (!L) { xpChip.hidden = !w || !w.signedIn; xpChip.style.removeProperty('--lc'); xpChip.dataset.n = 0; xpChip.innerHTML = '<b>LVL 0</b><small>Chat to earn XP</small>'; if (gain) xpChip.insertAdjacentHTML('beforeend', `<em>+${gain} XP</em>`); return; }
    const pct = L.need ? Math.round(L.into / L.need * 100) : null;
    xpChip.hidden = false; xpChip.style.setProperty('--lc', L.color); xpChip.dataset.n = L.n; xpChip.title = `Member level ${L.n} · ${L.name || ''}`;
    xpChip.innerHTML = `<b>LVL ${L.n}</b><small>${L.need ? L.into + ' / ' + L.need + ' XP' : esc(L.name)}</small>${pct != null ? `<i><u style="width:${pct}%"></u></i>` : ''}${gain ? `<em>+${gain} XP</em>` : ''}`;
  };
  drawXp();
  const NOTE = () => info.web ? `Posts in Discord as ${info.webName || 'your username'} · web, with a small APP tag.` : 'Posts in Discord under your Discord name and picture, with a small APP tag.';
  form.querySelector('.cx-note').textContent = NOTE();
  // Members without Discord pick a website username first (J 4:34pm ET 13 Dec)
  const nf = root.querySelector('.cx-nameform');
  const nameGate = () => { const need = info.web && !info.webName && cur && cur.canSend; nf.hidden = !need; form.hidden = need; };
  nf.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(); fd.append('action', 'name'); fd.append('name', nf.name.value.trim());
    let r; try { r = await (await fetch('/api/chat', { method: 'POST', body: fd, credentials: 'same-origin' })).json(); } catch { r = { error: 'net' }; }
    if (r.ok) { info.webName = r.webName; form.querySelector('.cx-note').textContent = NOTE(); nameGate(); ta.focus(); }
    else nf.querySelector('.cx-note').textContent = '⚠️ ' + ({ badname: 'Use 3 to 20 letters, numbers, _ or .', takenname: 'That username is taken. Try another.' }[r.error] || 'That didn\'t save. Try again.');
  };

  // unread: a dot, and once the server has counted them, the NUMBER of new messages (J 2:06pm ET 14 Dec)
  const counts = {};
  const isUnread = c => !c.locked && (c !== cur || (opts.stack && root.hidden)) && c.last && (!seen[c.id] || big(c.last, seen[c.id]));
  const dots = () => { let total = 0; root.querySelectorAll('.cx-ch').forEach(b => { const c = chans.find(x => x.id === b.dataset.ch), un = isUnread(c), d = b.querySelector('.cx-dot');
    b.classList.toggle('on', c === cur); b.classList.toggle('unread', un);
    const n = un && seen[c.id] ? counts[c.id] : 0; if (d) { d.textContent = n ? (n >= 50 ? '50+' : n) : ''; d.classList.toggle('n', !!n); } if (un) total += n || 1; });
    opts.onUnread?.(total);
    document.dispatchEvent(new CustomEvent('cxunread', { detail: total })); };
  const msgHtml = (m, prev) => {
    const join = prev && prev.author.id === m.author.id && prev.author.name === m.author.name && prev.author.badge === m.author.badge && Date.parse(m.at) - Date.parse(prev.at) < 5 * 60e3 && !m.ref;
    const link = `https://discord.com/channels/${G}/${cur.id}/${m.id}`;
    const files = m.files.map(f => f.type === 'image' ? `<a class="cx-img" href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy"${f.w ? ` width="${f.w}" height="${f.h}"` : ''}></a>`
      : f.type === 'video' ? `<video class="cx-vid" src="${esc(f.url)}" controls preload="metadata"></video>` : `<a class="cx-file" href="${esc(f.url)}" target="_blank" rel="noopener">📎 ${esc(f.name)}</a>`).join('');
    const embeds = m.embeds.map(e => `<a class="cx-emb" href="${esc(e.url || link)}" target="_blank" rel="noopener" style="--ec:${esc(e.color || '#39ff14')}">${e.site ? `<small>${esc(e.site)}</small>` : ''}${e.title ? `<b>${esc(e.title)}</b>` : ''}${e.text ? `<span>${fmt(e.text)}</span>` : ''}${e.img ? `<span class="cx-thumb${e.video ? ' play' : ''}"><img src="${esc(e.img)}" alt="" loading="lazy"></span>` : ''}</a>`).join('');
    const reacts = m.reactions.length ? `<div class="cx-reacts">${m.reactions.map(r => `<a href="${link}" target="_blank" rel="noopener" title="React in Discord">${r.id ? `<img src="https://cdn.discordapp.com/emojis/${r.id}.${r.anim ? 'gif' : 'webp'}?size=32" alt=":${esc(r.name)}:">` : esc(r.e)} ${r.n}</a>`).join('')}</div>` : '';
    /* name colours (J 12:45am ET 17 Dec): everyone green, J blue, MikeFizz magenta. Only real Discord accounts get the admin colours (site posts never do) */
    const nmc = m.author.app || m.author.bot ? '' : /jpeezy/i.test(m.author.name) ? ' class="nm-j"' : /mike\s*fizz/i.test(m.author.name) ? ' class="nm-m"' : '';
    const badge = opts.stack && ['Admin','Staff'].includes(m.author.badge) ? m.author.badge : '';
    const tag = badge ? '<span class="cx-tag verified">'+badge+'</span>' : m.author.app ? '<span class="cx-tag app">APP</span>' : m.author.bot ? '<span class="cx-tag">BOT</span>' : '';
    return `<article class="cx-msg${badge ? ' verified' : ''}${join ? ' join' : ''}" data-id="${m.id}">
      ${join ? `<time class="cx-side-time" title="${esc(new Date(m.at).toLocaleString())}">${new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>` : `<img class="cx-av" src="${esc(m.author.avatar)}" alt="" loading="lazy">`}
      <div class="cx-body">${m.ref ? `<div class="cx-ref"${m.ref.id ? ` data-to="${esc(m.ref.id)}"` : ''}>↪ <b>${esc(m.ref.name)}</b> ${esc(m.ref.text)}</div>` : ''}
      ${join ? '' : `<div class="cx-who"><b${nmc}>${esc(m.author.name)}</b>${tag}<time title="${esc(new Date(m.at).toLocaleString())}">${when(m.at)}</time></div>`}
      ${m.text ? `<div class="cx-text">${fmt(m.text)}${m.edited ? ' <small class="cx-ed">(edited)</small>' : ''}</div>` : ''}${m.stickers.length ? `<div class="cx-text note">[sticker: ${esc(m.stickers.join(', '))}]</div>` : ''}
      ${files}${embeds}${reacts}</div>
      <span class="cx-acts">${cur.canSend ? '<button type="button" class="cx-rep" title="Reply">↩ Reply</button>' : ''}${m.mine ? '<button type="button" class="cx-edit" title="Edit your post">✏️ Edit</button>' : ''}${m.mine || info.canModerate ? '<button type="button" class="cx-del" title="Delete from Discord and the website">🗑 Delete</button>' : ''}<a class="cx-reply" href="${link}" target="_blank" rel="noopener" title="Open in Discord">↗</a></span></article>`;
  };
  const draw = keep => {
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    let html = '', prev = null, day = '';
    msgs.forEach(m => { const d = new Date(m.at).toDateString(); if (d !== day) { html += `<div class="cx-day">${new Date(m.at).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</div>`; day = d; prev = null; } html += msgHtml(m, prev); prev = m; });
    box.innerHTML = html || '<p class="note cx-none">No messages yet. Say hi 👋</p>';
    if (!keep || atBottom) box.scrollTop = box.scrollHeight;
    box.querySelectorAll('img').forEach(i => i.addEventListener('load', () => { if (!keep || atBottom) box.scrollTop = box.scrollHeight; }, { once: true }));
  };
  const load = async (first) => {
    if (busy) return; busy = true;
    try {
      const r = await (await fetch('/api/chat?ch=' + cur.id, { credentials: 'same-origin' })).json();
      if (r.messages && r.channel === cur.id) {
        const sig = m => m.id + (m.author.badge || '') + m.reactions.map(x => x.n).join() + (m.edited ? 'e' : '');
        if (!first && box.querySelector('.cx-eform')) { /* editing a post: the next poll redraws */ } else if (first || r.messages.map(sig).join() !== msgs.map(sig).join()) { msgs = r.messages; draw(!first); }
        const last = msgs.length ? msgs[msgs.length - 1].id : null;
        if (last && !(opts.stack && root.hidden)) { seen[cur.id] = last; cur.last = big(last, cur.last) ? last : cur.last; ls.set(SEEN, seen); dots(); }
      } else if (first) box.innerHTML = '<p class="note cx-none">This channel didn\'t load. Try again in a minute.</p>';
    } catch { if (first) box.innerHTML = '<p class="note cx-none">This channel didn\'t load. Try again in a minute.</p>'; }
    busy = false;
  };
  const pick = c => {
    const lk = !!c.locked; $('.cx-locked').hidden = !lk; box.hidden = lk; $('.cx-live').hidden = lk;
    if (lk) { // locked: show the upgrade card, keep the last open channel's polling paused
      cur = c; form.hidden = true; nf.hidden = true; $('.cx-head .cx-em').textContent = c.emoji; $('.cx-title').textContent = c.name; $('.cx-topic').textContent = 'ALL-ACCESS only';
      dots(); return;
    }
    form.hidden = false;
    cur = c; ls.set(LAST, c.id); if (!opts.stack) history.replaceState(history.state, '', '#' + c.id);
    $('.cx-head .cx-em').textContent = c.emoji; $('.cx-title').textContent = c.name; $('.cx-topic').textContent = c.topic || '';
    ta.placeholder = c.canSend ? '' : info.muted ? 'Posting is paused for your account right now' : 'Read only. Posting is off in this channel';
    form.classList.toggle('ro', !c.canSend); ta.disabled = !c.canSend; form.querySelector('.cx-send').disabled = !c.canSend;
    form.querySelector('.cx-att').hidden = !c.canAttach;
    msgs = []; setReply(null); box.innerHTML = '<p class="note cx-none">Loading…</p>'; dots(); nameGate(); load(true);
    const b = root.querySelector(`.cx-ch[data-ch="${c.id}"]`), side = root.querySelector('.cx-side'); // keep the picked chip in view without moving the page
    if (b && side.scrollWidth > side.clientWidth) side.scrollLeft = b.offsetLeft - side.clientWidth / 2 + b.offsetWidth / 2;
  };
  // Phones: Discord-style two screens (J 5:04pm ET 13 Dec). The list first; a channel opens a full-screen chat; back returns.
  const wrap = root.querySelector('.cx-wrap'), phone = () => matchMedia('(max-width:760px)').matches;
  // opts.stack (Dashboard box, J 2:05pm ET 14 Dec): the same two screens on desktop, inside the box: list first, pick a channel, ‹ back
  if (opts.stack) wrap.classList.add('stack');
  const openChat = push => {
    if (opts.stack) { wrap.classList.add('chat'); /* the Dashboard box opens the channel inside the box on phones too: the full-screen chat's Back reloaded the page and reopened it (J 8:41am ET 19 Dec) */ box.scrollTop = box.scrollHeight; return; }
    if (!phone()) return; wrap.classList.add('chat'); document.documentElement.classList.add('cx-lock');
    if (push && !(history.state && history.state.cxchat)) history.pushState({ ...(history.state || {}), cxchat: 1 }, '', location.href);
    box.scrollTop = box.scrollHeight;
  };
  const closeChat = () => { wrap.classList.remove('chat'); document.documentElement.classList.remove('cx-lock'); };
  const picker = $('.cx-back');
  const menu = on => { wrap.classList.toggle('picking',on); picker.setAttribute('aria-expanded',String(on)); };
  if (opts.stack) {
    picker.textContent = '⌄'; picker.setAttribute('aria-label','Choose channel'); menu(false);
    $('.cx-head > div').onclick = () => picker.click();
    wrap.addEventListener('click', e => { if (!e.target.closest('.cx-head,.cx-side')) menu(false); });
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
    $('.cx-side').addEventListener('click', () => menu(false));
    const jump = document.createElement('button'); jump.type='button'; jump.className='chat-latest'; jump.hidden=true; box.after(jump);
    let pending=0, latest='';
    const update = () => {
      if (!box.clientHeight) return;
      const rows=Array.from(box.querySelectorAll('.cx-msg')), id=rows.at(-1)?.dataset.id || '';
      const prev=rows.findIndex(r=>r.dataset.id===latest);
      if (!id || prev<0) pending=0; else if (latest!==id) pending+=rows.length-prev-1;
      latest=id;
      jump.hidden=box.scrollHeight-box.clientHeight-box.scrollTop<45;
      if (jump.hidden) pending=0;
      jump.textContent='↓ '+(pending ? pending+' new · ' : '')+'Jump to latest';
    };
    jump.onclick=()=>{box.scrollTop=box.scrollHeight;update()};
    box.addEventListener('scroll',update,{passive:true});
    new MutationObserver(update).observe(box,{childList:true});
    new ResizeObserver(update).observe(box);
    new MutationObserver(()=>{menu(false);if(!root.hidden){dots();tick();}}).observe(root,{attributes:true,attributeFilter:['hidden']});
  }
  $('.cx-back').onclick = () => { if (opts.stack) return menu(!wrap.classList.contains('picking')); if (history.state && history.state.cxchat) history.back(); else closeChat(); };
  addEventListener('popstate', () => { if (!opts.stack && !(history.state && history.state.cxchat)) closeChat(); });
  addEventListener('mtab', () => { if (!opts.stack && document.body.dataset.page !== 'channels') closeChat(); });
  root.querySelector('.cx-side').addEventListener('click', e => { const b = e.target.closest('.cx-ch'); if (b) { pick(chans.find(c => c.id === b.dataset.ch)); openChat(true); } });
  box.addEventListener('click', e => {
    const s = e.target.closest('.cspoil'); if (s) s.classList.add('show');
    const mm = e.target.closest('.cx-msg'); // phones: tap a message to show Reply / open in Discord
    if (mm && phone() && !e.target.closest('a,button,video,.cx-ref')) { const was = mm.classList.contains('sel'); box.querySelectorAll('.cx-msg.sel').forEach(x => x.classList.remove('sel')); if (!was) mm.classList.add('sel'); }
    const db = e.target.closest('.cx-del');
    if (db) { const el = db.closest('.cx-msg'), id = el.dataset.id;
      if (db.dataset.sure !== '1') { db.dataset.sure = '1'; db.textContent = 'Delete from Discord too? Confirm'; setTimeout(() => { db.dataset.sure = ''; db.textContent = '🗑 Delete'; }, 4000); return; }
      db.disabled = true; db.textContent = 'Deleting…';
      const fd = new FormData(); fd.append('action', 'delete'); fd.append('ch', cur.id); fd.append('msg', id);
      fetch('/api/chat', { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json()).catch(() => ({ error: 'net' })).then(r => {
        if (r.ok) { msgs = msgs.filter(x => x.id !== id); el.remove(); } else { db.disabled = false; db.dataset.sure = ''; db.textContent = r.error==='permission'?'Bot needs Manage Messages':'Delete failed'; }
      }); return; }
    // edit your own site post in place (J 7:51pm ET 14 Dec): Enter saves, Shift+Enter new line, Esc cancels
    const eb = e.target.closest('.cx-edit');
    if (eb) { const el = eb.closest('.cx-msg'), m = msgs.find(x => x.id === el.dataset.id); if (!m || el.querySelector('.cx-eform')) return;
      const body = el.querySelector('.cx-body'), tx = body.querySelector('.cx-text'); if (tx) tx.hidden = true;
      const ef = document.createElement('div'); ef.className = 'cx-eform';
      ef.innerHTML = '<textarea rows="2" maxlength="1900"></textarea><div><small>Enter to save · Esc to cancel</small><button type="button" class="cx-ecancel">Cancel</button><button type="button" class="cx-esave">Save</button></div>';
      (tx ? tx.after(ef) : body.append(ef)); const ta2 = ef.querySelector('textarea'); ta2.value = m.text || ''; ta2.focus(); ta2.setSelectionRange(ta2.value.length, ta2.value.length);
      const fit = () => { ta2.style.height = 'auto'; ta2.style.height = Math.min(240, ta2.scrollHeight) + 'px'; }; fit(); ta2.addEventListener('input', fit);
      const close = () => { ef.remove(); if (tx) tx.hidden = false; };
      const save = () => { const t = ta2.value.trim(); if (!t || t === (m.text || '').trim()) return close(); const sb = ef.querySelector('.cx-esave'); sb.disabled = true; sb.textContent = 'Saving…';
        const fd = new FormData(); fd.append('action', 'edit'); fd.append('ch', cur.id); fd.append('msg', m.id); fd.append('text', t);
        fetch('/api/chat', { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json()).catch(() => ({ error: 'net' })).then(r => {
          if (r.ok) { m.text = t; m.edited = true; draw(true); } else { sb.disabled = false; sb.textContent = 'Save'; ef.querySelector('small').textContent = r.error === 'long' ? 'Too long' : r.error === 'gone' ? 'That post is gone' : r.error === 'blocked' || r.error === 'invite' ? 'That text is not allowed' : 'Didn\'t save, try again'; } }); };
      ef.querySelector('.cx-esave').onclick = save; ef.querySelector('.cx-ecancel').onclick = close;
      ta2.addEventListener('keydown', k => { if (k.key === 'Escape') { k.preventDefault(); close(); } else if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); save(); } });
      return; }
    const rb = e.target.closest('.cx-rep'); if (rb) { const m = msgs.find(x => x.id === rb.closest('.cx-msg').dataset.id); if (m) setReply(m); }
    const to = e.target.closest('.cx-ref[data-to]'); if (to) { const el = box.querySelector(`.cx-msg[data-id="${to.dataset.to}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1400); } }
  });
  // Reply (J 5:02pm ET 13 Dec): Discord gets a small "↪ @name: …" line on top that pings them
  const rbar = form.querySelector('.cx-rbar');
  const setReply = m => { replyTo = m; rbar.hidden = !m; if (m) { rbar.querySelector('b').textContent = m.author.name; ta.focus(); } };
  rbar.querySelector('.cx-x').onclick = () => setReply(null);

  // composer
  const setFile = f => { file = f; const p = form.querySelector('.cx-prev'); p.hidden = !f; if (f) p.querySelector('img').src = URL.createObjectURL(f); };
  fileIn.onchange = () => setFile(fileIn.files[0] || null);
  form.querySelector('.cx-x').onclick = () => { fileIn.value = ''; setFile(null); };
  ta.addEventListener('paste', e => { const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/')); if (it && cur.canAttach) { setFile(it.getAsFile()); e.preventDefault(); } });
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  const ERR = { slow: 'Slow down a little: 6 messages a minute.', file: 'Pictures only (PNG, JPG, GIF or WEBP), up to 8 MB.', noreply: 'That message is gone, so the reply couldn\'t be sent.', invite: 'Invite links can\'t be posted from the website.', blocked: 'That message has a word that isn\'t allowed.',
    needname: 'Pick a website username first.', nosend: 'Posting is off for you in this channel.', noattach: 'Pictures are off for you in this channel.', muted: 'You are timed out in Discord right now.', long: 'Messages can be up to 2,000 characters.' };
  form.onsubmit = async e => {
    e.preventDefault(); const text = ta.value.trim(); if (!text && !file) return;
    const btn = form.querySelector('.cx-send'); btn.disabled = true; btn.textContent = 'Sending…';
    const fd = new FormData(); fd.append('ch', cur.id); fd.append('text', text); if (file) fd.append('file', file); if (replyTo) fd.append('reply', replyTo.id);
    let r; try { r = await (await fetch('/api/chat', { method: 'POST', body: fd, credentials: 'same-origin' })).json(); } catch { r = { error: 'net' }; }
    btn.disabled = false; btn.textContent = 'Send';
    if (r.ok) { setReply(null); ta.value = ''; ta.style.height = ''; fileIn.value = ''; setFile(null); if (r.message && !msgs.some(m => m.id === r.message.id)) { r.message.mine = true; msgs.push(r.message); draw(false); } setTimeout(() => load(false), 1500);
      if (r.xp) drawXp(r.xp); }
    else { const n = form.querySelector('.cx-note'); n.textContent = '⚠️ ' + (ERR[r.error] || 'That didn\'t send. Try again.'); n.classList.add('err'); setTimeout(() => { n.textContent = NOTE(); n.classList.remove('err'); }, 5000); }
  };

  // live: this channel every 8s, the others' unread dots every 30s (only while the tab is open and visible)
  const tick = () => { if (!document.hidden && root.offsetParent && !cur.locked) load(false); };
  const listTick = async () => {
    if (document.hidden || (!root.offsetParent && !(opts.stack && root.hidden && root.parentElement?.offsetParent))) return;
    const q = chans.filter(isUnread).filter(c => seen[c.id]).map(c => c.id + ':' + seen[c.id]).join(',');
    try { const r = await (await fetch('/api/chat' + (q ? '?seen=' + q : ''), { credentials: 'same-origin' })).json(); (r.channels || []).forEach(n => { const c = chans.find(x => x.id === n.id); if (c) c.last = n.last; });
      for (const k in counts) delete counts[k]; Object.assign(counts, r.counts || {}); dots(); } catch { /* next time */ }
  };
  clearInterval(timer); clearInterval(listTimer);
  timer = setInterval(tick, 8000); listTimer = setInterval(listTick, 30000); setTimeout(listTick, 1200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  const deep = location.hash.slice(1) && chans.some(c => c.id === location.hash.slice(1));
  pick(cur); if (deep || opts.stack) openChat(true);
}
