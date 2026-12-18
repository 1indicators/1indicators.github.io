// SITE LIVE CHAT (J 8:22pm ET 17 Dec "a live chat on the right", 8:24pm "a toggle between discord chat and live chat thats only for the site").
// One chat for the whole site: the Studio (right column), the Livestream page and the Dashboard chat box. Messages stay 7 days.
// The host (head admin / employees) can delete any message.
import { api, esc } from './rtc.js?v=14';

export function mount(el, { title = 'Live chat', page = null, onShow = null } = {}) {
  el.classList.add('lc');
  el.innerHTML = `<div class="lc-h"><b>${esc(title)}</b><small>Only on the site</small></div>
    <div class="lc-list" role="log" aria-live="polite"><p class="note lc-empty">Loading…</p></div>
    <form class="lc-f" autocomplete="off"><input maxlength="300" placeholder="Say something…" aria-label="Chat message"><button class="btn sm" type="submit">Send</button></form>
    <p class="lc-msg note" hidden></p>`;
  const list = el.querySelector('.lc-list'), inp = el.querySelector('input'), msg = el.querySelector('.lc-msg');
  let since = 0, host = false, dead = false, n = 0, first = true;
  const say = t => { msg.hidden = !t; msg.textContent = t || ''; if (t) setTimeout(() => { if (msg.textContent === t) say(''); }, 4000); };
  const time = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  const row = m => `<span class="lr-av">${m.avatar ? `<img src="${esc(m.avatar)}" alt="">` : esc((m.name || '?')[0])}</span><div class="lc-b"><div class="lc-t"><b>${esc(m.name)}</b>${m.host ? '<small class="lr-hostt">HOST</small>' : ''}<time>${time(m.at)}</time>${onShow ? '<button type="button" class="lc-show" title="Show this message on the stream" aria-label="Show on stream">📺</button>' : ''}${host ? '<button type="button" class="lc-del" title="Delete this message" aria-label="Delete">✕</button>' : ''}</div><p>${esc(m.text)}</p></div>`;
  const add = rows => {
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    rows.forEach(m => { since = Math.max(since, m.id); if (list.querySelector(`[data-id="${m.id}"]`)) return;
      const d = document.createElement('div'); d.className = 'lc-m' + (m.host ? ' host' : ''); d.dataset.id = m.id; d.innerHTML = row(m); list.append(d); });
    const e = list.querySelector('.lc-empty'); const has = !!list.querySelector('.lc-m');
    if (has && e) e.remove(); else if (!has && e) e.textContent = 'No messages yet. Say hi 👋';
    while (list.querySelectorAll('.lc-m').length > 200) list.querySelector('.lc-m').remove();
    if (near || first) list.scrollTop = list.scrollHeight; first = false;
  };
  const poll = async (full = false) => {
    if (dead) return;
    let j; try { j = await (await fetch('/api/rtc?chat=' + (full ? 0 : since), { credentials: 'same-origin' })).json(); } catch { return; }
    if (!j || !j.chat) { if (j && j.error === 'tier') list.innerHTML = '<p class="note">The live chat is for ALL-ACCESS members.</p>'; return; }
    host = !!(j.me && j.me.host);
    if (full && j.chat.length) { const keep = new Set(j.chat.map(m => String(m.id))), min = j.chat[0].id; list.querySelectorAll('.lc-m').forEach(d => { if (+d.dataset.id >= min && !keep.has(d.dataset.id)) d.remove(); }); }
    add(j.chat);
  };
  list.onclick = async e => { const sh = e.target.closest('.lc-show'); if (sh && onShow) { const d = sh.closest('.lc-m'); onShow({ name: d.querySelector('.lc-t b').textContent, text: d.querySelector('p').textContent }); return; }
    const b = e.target.closest('.lc-del'); if (!b) return; const d = b.closest('.lc-m'); try { await api('chat_del', { id: +d.dataset.id }); d.remove(); } catch (x) { say(x.message); } };
  el.querySelector('form').onsubmit = async e => { e.preventDefault(); const text = inp.value.trim(); if (!text) return;
    inp.value = ''; try { const r = await api('chat_send', { text, since }); add(r.chat || []); list.scrollTop = list.scrollHeight; }
    catch (x) { inp.value = text; say(x.code === 'slow' ? 'Easy, one message a second.' : x.code === 'kicked' ? 'The host paused your chat for now.' : 'Not sent. Try again.'); } };
  const t = setInterval(() => { if (!el.isConnected || (page && document.body.dataset.page !== page)) { stop(); return; } if (document.hidden) return; n++; poll(n % 12 === 0); }, 2500);
  poll();
  function stop() { dead = true; clearInterval(t); }
  return stop;
}
