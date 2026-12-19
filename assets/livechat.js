// SITE LIVE CHAT (J 8:22pm ET 17 Dec "a live chat on the right", 8:24pm "a toggle between discord chat and live chat thats only for the site").
// One chat for the whole site: the Studio (right column), the Livestream page and the Dashboard chat box. Messages stay 7 days.
// The host (head admin / employees) can delete any message.
import { api, esc } from './rtc.js?v=19';

// REACTIONS like Discord (J 12:24am ET 18 Dec): 🙂 button on a message opens the picker, chips under the message, click a chip to add or take back yours.
const REACTS = ['👍', '❤️', '😂', '🔥', '🚀', '💯', '👀', '🎯', '😮', '🙏', '💰', '📈', '📉', '🐂', '🐻', '🤝', '👏', '😭', '💀', '🤑', '✅', '❌', '🟢', '🔴'];
const QUICK = ['👍', '🔥', '😂', '🐂'];

export function mount(el, { title = 'Stream chat', page = null, onUnread = null, onShow = null } = {}) {
  el.classList.add('lc');
  el.innerHTML = `<div class="lc-h"><b>${esc(title)}</b><small>Only on the site</small></div>
    <div class="lc-list" role="log" aria-live="polite"><p class="note lc-empty">Loading…</p></div>
    <div class="lc-pv" hidden><img alt="Picture to send"><button type="button" class="lc-pvx" aria-label="Remove the picture">✕</button></div><form class="lc-f" autocomplete="off"><button type="button" class="lc-pb" title="Add a picture (or paste / drop one)" aria-label="Add a picture"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg></button><input type="file" accept="image/*" class="lc-file" hidden><textarea rows="1" maxlength="300" placeholder="Say something or paste a chart…" aria-label="Chat message"></textarea><button class="btn sm" type="submit">Send</button></form>
    <p class="lc-msg note" hidden></p><div class="lc-pk" hidden role="dialog" aria-label="Pick a reaction">${REACTS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>`;
  const list = el.querySelector('.lc-list'), inp = el.querySelector('textarea'), msg = el.querySelector('.lc-msg');
  const pk = el.querySelector('.lc-pk'); let pkFor = 0, rxLast = {};
  let since = 0, host = false, dead = false, n = 0;
  // ALWAYS AT THE NEWEST (J 12:41am ET 18 Dec "have the chat always be at the most recent"): the list stays pinned to the bottom through loads,
  // pictures, reactions, resizes and hidden tabs. Only when someone scrolls up to read does it let go; a "New messages" button brings them back.
  let stick = true; const jump = document.createElement('button'); jump.type = 'button'; jump.className = 'lc-jump'; jump.hidden = true; jump.textContent = '↓ New messages';
  list.after(jump);
  const toEnd = () => { list.scrollTop = list.scrollHeight; };
  const pin = () => { stick = true; jump.hidden = true; toEnd(); };
  jump.onclick = pin;
  list.addEventListener('scroll', () => { const d = list.scrollHeight - list.scrollTop - list.clientHeight; if (d < 40) { stick = true; jump.hidden = true; } else if (d > 80) stick = false; }, { passive: true });
  list.addEventListener('load', () => { if (stick) toEnd(); }, true);
  if (window.ResizeObserver) new ResizeObserver(() => { if (stick) toEnd(); }).observe(list);
  const say = t => { msg.hidden = !t; msg.textContent = t || ''; if (t) setTimeout(() => { if (msg.textContent === t) say(''); }, 4000); };
  const time = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  const row = m => `<span class="lc-qr">${QUICK.map(e => `<button type="button" class="lc-q" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}<button type="button" class="lc-add" title="Add a reaction" aria-label="Add a reaction">🙂<i>+</i></button></span><span class="lr-av">${m.avatar ? `<img src="${esc(m.avatar)}" alt="">` : esc((m.name || '?')[0])}</span><div class="lc-b"><div class="lc-t"><b>${esc(m.name)}</b>${m.host ? '<small class="lr-hostt">HOST</small>' : ''}<time title="${esc(new Date(m.at * 1000).toLocaleString())}">${time(m.at)}</time>${onShow ? '<button type="button" class="lc-show" title="Show this message on the stream" aria-label="Show on stream">📺</button>' : ''}${host ? '<button type="button" class="lc-del" title="Delete this message" aria-label="Delete stream message" style="display:inline-flex;align-items:center;justify-content:center;opacity:1;visibility:visible;min-width:24px;min-height:24px;color:#ff96a3"><svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button>' : ''}</div>${m.text ? `<p>${esc(m.text)}</p>` : '<p hidden></p>'}${m.pic ? `<a class="lc-pic" href="/api/rtc?chatpic=${m.id}" target="_blank" rel="noopener"><img src="/api/rtc?chatpic=${m.id}" alt="Picture from ${esc(m.name)}" loading="lazy"></a>` : ''}<div class="lc-rx"></div></div>`;
  let unread=0, initialized=false;
  if (onUnread) {
    jump.textContent='↓ Jump to latest';
    list.addEventListener('scroll',()=>{if (!stick) jump.hidden=false},{passive:true});
    new MutationObserver(()=>{if (!el.hidden) { unread=0; onUnread(0); if(stick) pin(); }}).observe(el,{attributes:true,attributeFilter:['hidden']});
  }
  const add = rows => {
    const previous=since;
    let fresh = false;
    rows.forEach(m => { since = Math.max(since, m.id); if (list.querySelector(`[data-id="${m.id}"]`)) return;
      if (onUnread && initialized && el.hidden && +m.id>previous) unread++;
      fresh = true; const d = document.createElement('div'); d.className = 'lc-m' + (m.host ? ' host' : ''); d.dataset.id = m.id; d.innerHTML = row(m); list.append(d); });
    initialized=true; if (onUnread) onUnread(unread);
    const e = list.querySelector('.lc-empty'); const has = !!list.querySelector('.lc-m');
    if (has && e) e.remove(); else if (!has && e) e.textContent = 'No messages yet. Say hi 👋';
    while (list.querySelectorAll('.lc-m').length > 200) list.querySelector('.lc-m').remove();
    if (stick) toEnd(); else if (fresh) jump.hidden = false;
  };
  const chips = a => a.map(r => `<button type="button" class="lc-rc${r.me ? ' on' : ''}" data-e="${r.e}" title="${esc(r.who)}">${r.e}<b>${r.n}</b></button>`).join('') + (a.length ? '<button type="button" class="lc-rc lc-add2" title="Add a reaction" aria-label="Add a reaction">🙂<i>+</i></button>' : '');
  const paint = rx => { if (!rx || !rx.list) return; const by = {}; rx.list.forEach(r => (by[r.id] = by[r.id] || []).push(r));
    list.querySelectorAll('.lc-m').forEach(d => { const id = +d.dataset.id; if (id <= rx.from) return; const h = chips(by[id] || []);
      if (rxLast[id] !== h) { rxLast[id] = h; const box = d.querySelector('.lc-rx'); box.innerHTML = h; if (stick) toEnd(); } }); };
  const react = async (id, e) => { try { paint((await api('chat_react', { id, e })).rx); } catch (x) { say(x.code === 'many' ? 'That\'s enough reactions on one message.' : x.code === 'kicked' ? 'The host paused your chat for now.' : 'Reaction not sent.'); } };
  const pkClose = () => { pk.hidden = true; pkFor = 0; };
  const pkOpen = (btn, id) => { if (pkFor === id && !pk.hidden) { pkClose(); return; } pkFor = id; pk.hidden = false;
    const r = btn.getBoundingClientRect(), w = pk.offsetWidth, h = pk.offsetHeight; // fixed to the window, so no parent box can clip or move it
    let top = r.bottom + 4; if (top + h > innerHeight - 6) top = Math.max(6, r.top - h - 4);
    pk.style.top = top + 'px'; pk.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.right - w)) + 'px'; };
  addEventListener('scroll', () => { if (!pk.hidden) pkClose(); }, { passive: true });
  list.addEventListener('wheel', () => { if (!pk.hidden) pkClose(); }, { passive: true });
  pk.onclick = e => { const b = e.target.closest('[data-e]'); if (!b || !pkFor) return; const id = pkFor; pkClose(); react(id, b.dataset.e); };
  document.addEventListener('pointerdown', e => { if (!pk.hidden && !pk.contains(e.target) && !e.target.closest('.lc-add,.lc-add2')) pkClose(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pk.hidden) pkClose(); });
  const poll = async (full = false) => {
    if (dead) return;
    let j; try { j = await (await fetch('/api/rtc?chat=' + (full ? 0 : since), { credentials: 'same-origin' })).json(); } catch { return; }
    if (!j || !j.chat) { if (j && j.error === 'tier') list.innerHTML = '<p class="note">The stream chat is for ALL-ACCESS members.</p>'; return; }
    host = !!(j.me && j.me.host);
    if (full && j.chat.length) { const keep = new Set(j.chat.map(m => String(m.id))), min = j.chat[0].id; list.querySelectorAll('.lc-m').forEach(d => { if (+d.dataset.id >= min && !keep.has(d.dataset.id)) d.remove(); }); }
    add(j.chat); paint(j.rx);
  };
  list.onclick = async e => {
    const rb = e.target.closest('.lc-q,.lc-rc:not(.lc-add2)'); if (rb) { react(+rb.closest('.lc-m').dataset.id, rb.dataset.e); return; }
    const ab = e.target.closest('.lc-add,.lc-add2'); if (ab) { pkOpen(ab, +ab.closest('.lc-m').dataset.id); return; }
    const sh = e.target.closest('.lc-show'); if (sh && onShow) { const d = sh.closest('.lc-m'); onShow({ name: d.querySelector('.lc-t b').textContent, text: d.querySelector('p').textContent }); return; }
    const b = e.target.closest('.lc-del'); if (!b || b.disabled || !host || !confirm('Delete this message and any attached image from stream chat for everyone?')) return; const d = b.closest('.lc-m'); b.disabled=true; try { await api('chat_del', { id: +d.dataset.id }); d.remove(); } catch (x) { b.disabled=false; say(x.message); } };
  // the box grows with the text (J 12:25am ET 18 Dec "as you type the text box gets longer"), up to about 6 lines, then scrolls. Enter sends, Shift+Enter is a new line.
  const fit = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight + 2, 140) + 'px'; inp.style.overflowY = inp.scrollHeight > 138 ? 'auto' : 'hidden'; };
  inp.addEventListener('input', fit);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); el.querySelector('form').requestSubmit(); } });
  // PICTURES (J 6:02am ET 19 Dec "in the live chat you should be able to add pictures"): picture button, paste or drop a screenshot.
  // Shrunk in the browser to a JPEG up to 1600px wide (small GIFs stay as they are) and sent with the message.
  const pv = el.querySelector('.lc-pv'), file = el.querySelector('.lc-file'); let pic = '';
  const setPic = d => { pic = d || ''; pv.hidden = !pic; pv.querySelector('img').src = pic || ''; if (stick) toEnd(); };
  const readPic = f => { if (!f || !/^image\//.test(f.type)) return; if (f.size > 15e6) { say('That picture is too big.'); return; }
    const fr = new FileReader(); fr.onload = () => { const src = fr.result;
      if (f.type === 'image/gif' && src.length < 650000) { setPic(src); return; }
      const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        let q = .85, out = c.toDataURL('image/jpeg', q); while (out.length > 650000 && q > .4) { q -= .15; out = c.toDataURL('image/jpeg', q); }
        if (out.length > 650000) { say('That picture is too big.'); return; } setPic(out); };
      im.onerror = () => say('Could not read that picture.'); im.src = src; };
    fr.readAsDataURL(f); };
  el.querySelector('.lc-pb').onclick = () => file.click();
  file.onchange = () => { readPic(file.files[0]); file.value = ''; };
  pv.querySelector('.lc-pvx').onclick = () => setPic('');
  inp.addEventListener('paste', e => { const it = [...(e.clipboardData && e.clipboardData.items || [])].find(i => i.type.startsWith('image/')); if (it) { e.preventDefault(); readPic(it.getAsFile()); } });
  el.addEventListener('dragover', e => { if ([...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); el.classList.add('lc-drop'); } });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('lc-drop'); });
  el.addEventListener('drop', e => { el.classList.remove('lc-drop'); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); readPic(f); } });
  el.querySelector('form').onsubmit = async e => { e.preventDefault(); const text = inp.value.trim(), p0 = pic; if (!text && !p0) return;
    inp.value = ''; fit(); setPic(''); try { const r = await api('chat_send', p0 ? { text, since, pic: p0 } : { text, since }); add(r.chat || []); paint(r.rx); pin(); }
    catch (x) { inp.value = text; fit(); setPic(p0); say(x.code === 'slow' ? 'Easy, one message a second.' : x.code === 'kicked' ? 'The host paused your chat for now.' : x.code === 'pic' ? 'That picture could not be sent.' : 'Not sent. Try again.'); } };
  const t = setInterval(() => { if (!el.isConnected || (page && document.body.dataset.page !== page)) { stop(); return; } if (document.hidden) return; if (stick) toEnd(); n++; poll(n % 12 === 0); }, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stick) toEnd(); });
  poll();
  function stop() { dead = true; clearInterval(t); }
  return stop;
}
