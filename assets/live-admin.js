// Admin Portal > Livestream tab (J 7:04pm ET 17 Dec: "i want all the livestream settings moved from there to a tab in the portal.
// so i want set times where we can set it"). Head admin and employees both get it (J 5:56pm ET 17 Dec).
// Saves through /api/live (POST { sched } | { video, mode } | { primary, list }).
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const t12 = hm => { const [h, m] = hm.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const whenET = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
const BADV = 'That link has no YouTube video in it. Paste the watch link (youtube.com/watch?v=..., youtu.be/... or youtube.com/live/...).';

export async function mount(box, opt = {}) { /* opt.stats false = no Stream stats here (J 10:51pm ET 17 Dec: stats live in the Admin Portal Livestream tab) */
  let L; try { const r = await fetch('/api/live', { credentials: 'same-origin' }); L = await r.json(); } catch { L = { error: 'net' }; }
  if (L.error || !L.admin) { box.innerHTML = '<p class="note">The livestream settings did not load. Refresh to try again.</p>'; return; }
  const S = JSON.parse(JSON.stringify(L.sched || { days: [], slots: [] })); S.off = S.off || [];
  const dflt = L.primary || ((L.list || []).find(x => x.id) || {}).id || null;
  const NOW = L.ytOff ? ['YouTube off', 'off'] : L.source === 'youtube' && L.live ? ['Our YouTube stream', 'on'] : L.source === 'backup' || L.source === 'admin' ? ['Members stream', 'on'] : L.source === 'primary' || L.source === 'list' ? ['Default link', ''] : ['Nothing (offline)', 'off'];
  const Y = L.yt || {}, yOk = Y.connected && !Y.error, q = new URLSearchParams(location.search).get('yt');
  const QM = { ok: '✓ YouTube connected.', fail: 'Connecting YouTube did not finish. Try again.', norefresh: 'Google did not give a lasting sign-in. Press Connect YouTube again.', admin: 'Only the head admin can connect YouTube.', noclient: 'Google sign-in is not set up on the site yet.' };
  const slotRow = (z, i) => `<div class="lvs-slot" data-i="${i}"><input class="lvs-nm" value="${esc(z.name)}" maxlength="40" placeholder="Name, like Public stream" aria-label="Stream name"><input type="time" class="lvs-st" value="${z.start}" aria-label="Starts"><span>to</span><input type="time" class="lvs-en" value="${z.end}" aria-label="Ends"><button type="button" class="lvs-x" title="Remove this time" aria-label="Remove this time">✕</button></div>`;
  const nextTxt = n => n ? (n.on ? `On now: <b>${esc(n.name)}</b> until ${whenET(n.end).replace(/^.*?, .*?, /, '')}` : `Next: <b>${esc(n.name)}</b>, ${whenET(n.at)}`) : 'No upcoming streams on this schedule.';
  box.innerHTML = `<div class="lvadmin lv2 lvs">
    <div class="lv2-h"><b>Livestream</b><a class="btn sm" href="/studio/">🎥 Open the Studio (go live from the browser)</a><button type="button" class="lv2-ytsw ${L.ytOff ? '' : 'on'}" aria-pressed="${!L.ytOff}" title="Turn YouTube on or off on the whole site"><i></i>YouTube ${L.ytOff ? 'OFF' : 'ON'}</button><span class="lv2-now">Playing now: <i class="lvst ${NOW[1]}">${NOW[0]}</i></span></div>
    ${L.ytOff ? '<p class="lv2-offnote">YouTube is off: members see no YouTube player (no streams, no Members stream link, no Default). Only the Live room from the Studio plays, and the countdown shows the rest of the time.</p>' : ''}
    <div class="lv2-yt ${yOk ? 'on' : ''}"><span>${yOk ? '✓ YouTube connected' + (Y.channel ? ' · ' + esc(Y.channel) : '') + '. Public and Unlisted streams switch on by themselves.' : Y.error ? esc(Y.error) : 'YouTube not connected: only Public streams are found on their own.'}</span>${Y.head ? `<a class="btn ${yOk ? 'ghost ' : ''}sm" href="/auth/youtube">${yOk ? 'Reconnect' : 'Connect YouTube'}</a>` : ''}${q && QM[q] ? `<em class="${q === 'ok' ? '' : 'bad'}">${QM[q]}</em>` : ''}</div>

    ${opt.stats === false ? '' : '<section class="lvs-box lvstat"><h4>Stream stats <small>(Studio streams)</small></h4><p class="note">Loading…</p></section>'}
    <section class="lvs-box"><h4>Stream times <small>(New York time)</small></h4>
      <p class="note">Members see a countdown to the next time on the Livestream page and the Dashboard whenever we're not live.</p>
      <div class="lvs-days" role="group" aria-label="Stream days">${DAYS.map((d, i) => `<button type="button" data-d="${i}" class="${S.days.includes(i) ? 'on' : ''}" aria-pressed="${S.days.includes(i)}">${d}</button>`).join('')}</div>
      <div class="lvs-slots">${S.slots.map(slotRow).join('')}</div>
      <button type="button" class="btn ghost sm lvs-add">+ Add a time</button>
      <div class="lvs-offw"><label>No stream on <input type="date" class="lvs-offd"></label><button type="button" class="btn ghost sm lvs-offadd">Skip that day</button><span class="lvs-offs">${S.off.map(d => `<i data-off="${d}">${new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })} <button type="button" aria-label="Remove">✕</button></i>`).join('')}</span></div>
      <div class="lvs-foot"><button type="button" class="btn sm lvs-save">Save times</button><span class="lvs-next">${nextTxt(L.next)}</span></div>
    </section>

    <section class="lvs-box"><h4>What plays</h4>
      <ol class="lv2-order"><li><b>Our stream</b><span>${yOk ? 'Go live on YouTube, Public or Unlisted, and it shows by itself.' : 'Go live Public on YouTube and it shows by itself.'}</span></li><li><b>Members stream</b><span>The Unlisted link below. Plays whenever the public stream isn't live.</span></li><li><b>Default</b><span>Plays the rest of the time, with the countdown on top.</span></li></ol>
      <form class="lv2-row lvs-set"><label for="lvset">Members stream <small>(Unlisted link)</small></label><div class="lv2-in"><input id="lvset" name="v" placeholder="Paste the Unlisted YouTube link" value="${L.set ? 'https://youtu.be/' + L.set : ''}"><button class="btn sm" type="submit">Save</button>${L.set ? '<button class="btn ghost sm" type="button" data-clear>Clear</button>' : ''}</div>
        <small class="note">${L.set ? (L.setStatus === 'ended' || L.setStatus === 'bad' ? 'This stream has ended, so the default is back on. Press Clear.' : L.setStatus === 'upcoming' ? 'Scheduled, not started yet.' : L.setStatus === 'live' ? 'Live.' : 'Saved.') : 'Empty. Not needed when YouTube is connected: Unlisted streams are found by themselves.'}</small></form>
      <form class="lv2-row lvs-def"><label for="lvdef">Default <small>(when we're not live)</small></label><div class="lv2-in"><input id="lvdef" name="prim" placeholder="YouTube link, e.g. Bloomberg live" value="${dflt ? 'https://youtu.be/' + dflt : ''}"><button class="btn sm" type="submit">Save</button></div>
        <small class="note">Change it any time to show something else.</small></form>
    </section>
    <section class="lvs-box"><h4>Discord "We're live" post</h4>
      <p class="note">When our stream goes live, the site posts once in this channel. Public stream: the YouTube link. Members stream: only the website link, so the Unlisted link stays private.</p>
      <form class="lvs-dc"><select name="ch" aria-label="Discord channel"><option value="">Off</option>${((L.dc || {}).chans || []).map(c => `<option value="${c.id}"${(L.dc || {}).ch === c.id ? ' selected' : ''}># ${esc(c.name)}</option>`).join('')}${(L.dc || {}).ch && !((L.dc || {}).chans || []).some(c => c.id === L.dc.ch) ? `<option value="${esc(L.dc.ch)}" selected>Channel ${esc(L.dc.ch)}</option>` : ''}</select>
        <select name="ping" aria-label="Ping"><option value="">No ping</option><option value="here"${(L.dc || {}).ping === 'here' ? ' selected' : ''}>@here</option><option value="everyone"${(L.dc || {}).ping === 'everyone' ? ' selected' : ''}>@everyone</option></select>
        <button class="btn sm" type="submit">Save</button><button class="btn ghost sm" type="button" data-dctest>Save and send a test</button></form>
      ${(L.dc || {}).err ? `<small class="note bad">Last post failed (${esc(L.dc.err)}). The site's bot needs "Manage Webhooks" in that channel.</small>` : ''}
    </section>
    <p class="lvmsg" hidden></p><small class="note">Changes reach every ALL-ACCESS member within a minute.</small></div>`;

  const say = (txt, bad) => { const m = box.querySelector('.lvmsg'); m.hidden = false; m.textContent = txt; m.classList.toggle('bad', !!bad); };
  const post = async body => { try { const r = await fetch('/api/live', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json(); return r.ok ? j : { error: j.error || 'x' }; } catch { return { error: 'net' }; } };
  const fail = r => say(r.error === 'badvideo' ? BADV : r.error === 'badsched' ? 'Check the times: every stream needs a start and an end, and the end must be after the start.' : r.error === 'admin' ? 'You are not signed in as an admin. Log in again and retry.' : 'It did not save. Check your connection and try again.', true);
  box.querySelector('.lv2-ytsw').onclick = async () => { const r = await post({ ytOff: !L.ytOff }); if (r.error) fail(r); else again(r.ytOff ? 'YouTube is off on the site.' : 'YouTube is back on.'); };
  const again = async ok => { const y = scrollY; await mount(box, opt); scrollTo(0, y); const m = box.querySelector('.lvmsg'); m.hidden = false; m.textContent = ok; };

  // schedule editor: edits stay in S until Save times
  const read = () => { S.slots = [...box.querySelectorAll('.lvs-slot')].map(r => ({ name: r.querySelector('.lvs-nm').value.trim(), start: r.querySelector('.lvs-st').value, end: r.querySelector('.lvs-en').value })); };
  box.querySelectorAll('.lvs-days button').forEach(b => b.onclick = () => { const d = +b.dataset.d, on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); S.days = on ? [...S.days, d] : S.days.filter(x => x !== d); });
  const wireSlots = () => box.querySelectorAll('.lvs-x').forEach(x => x.onclick = () => { x.closest('.lvs-slot').remove(); });
  wireSlots();
  if (box.querySelector('.lvstat')) import('/assets/live-stats.js?v=2').then(m => m.mount(box.querySelector('.lvstat'))).catch(() => {});
  box.querySelector('.lvs-add').onclick = () => { read(); const last = S.slots[S.slots.length - 1]; const st = last ? last.end : '08:00', [h, m] = st.split(':').map(Number), en = `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(h + 1 > 23 ? 59 : m).padStart(2, '0')}`;
    box.querySelector('.lvs-slots').insertAdjacentHTML('beforeend', slotRow({ name: '', start: st, end: en }, S.slots.length)); wireSlots(); box.querySelector('.lvs-slot:last-child .lvs-nm').focus(); };
  box.querySelector('.lvs-offadd').onclick = () => { const v = box.querySelector('.lvs-offd').value; if (!v) { say('Pick a date first.', true); return; } if (!S.off.includes(v)) S.off.push(v);
    box.querySelector('.lvs-offs').insertAdjacentHTML('beforeend', `<i data-off="${v}">${new Date(v + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })} <button type="button" aria-label="Remove">✕</button></i>`); wireOff(); say('Press Save times to keep it.'); };
  const wireOff = () => box.querySelectorAll('.lvs-offs i button').forEach(b => b.onclick = () => { const i = b.parentNode; S.off = S.off.filter(x => x !== i.dataset.off); i.remove(); });
  wireOff();
  box.querySelector('.lvs-save').onclick = async () => { read(); if (!S.days.length) { say('Pick at least one day.', true); return; }
    const r = await post({ sched: S }); if (r.error) { fail(r); return; }
    box.querySelector('.lvs-next').innerHTML = nextTxt(r.next); say('✓ Stream times saved. The countdown uses them within a minute.'); };

  const dcf = box.querySelector('.lvs-dc');
  const dcSave = async test => { const r = await post({ dc: { ch: dcf.ch.value, ping: dcf.ping.value, test } });
    if (r.error) { say(r.error === 'dcpost' ? 'Saved, but the test post failed. The site\'s bot needs "Manage Webhooks" in that channel.' : 'It did not save. Try again.', true); return; }
    say(!dcf.ch.value ? '✓ Discord post switched off.' : test ? '✓ Saved. A test message was posted in that channel.' : '✓ Saved. The next stream gets posted there.'); };
  dcf.onsubmit = e => { e.preventDefault(); dcSave(false); };
  dcf.querySelector('[data-dctest]').onclick = () => { if (!dcf.ch.value) { say('Pick a channel first.', true); return; } dcSave(true); };
  const sf = box.querySelector('.lvs-set');
  sf.onsubmit = async e => { e.preventDefault(); const v = sf.v.value.trim(); if (!v) { say('Paste the members stream link first.', true); return; } const r = await post({ video: v, mode: 'backup' }); r.error ? fail(r) : again("✓ Members stream saved. It plays whenever the public stream isn't live."); };
  sf.querySelector('[data-clear]')?.addEventListener('click', async () => { const r = await post({ video: '' }); r.error ? fail(r) : again('✓ Members stream cleared.'); });
  const df = box.querySelector('.lvs-def');
  df.onsubmit = async e => { e.preventDefault(); const v = df.prim.value.trim(); if (!v) { say('Paste a default link first.', true); return; } const r = await post({ primary: v, list: [] }); r.error ? fail(r) : again('✓ Default saved.'); };
}
export { t12 };
