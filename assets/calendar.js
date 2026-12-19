// Member Zone CALENDAR tab (J 6:14pm ET 15 Dec; open to every tier): one month view with the economic calendar
// (from /api/calendar: each digest's week, kept by date), stream times and events an admin adds, US market holidays
// and early closes, index futures roll and expiry dates (both worked out here), and the member's own journal days.
// All times are New York time.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = n => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const key = d => iso(d.getFullYear(), d.getMonth(), d.getDate());
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const KIND = { econ: ['Economic news', '#ff4d4d'], stream: ['Streams', '#b78cff'], event: ['Events', '#ffd60a'], closed: ['Market closed', '#ff8a1f'], roll: ['Contract dates', '#5ad1ff'], trades: ['My trades', '#39ff14'] };
const TONE = { r: ['#ff4d4d', 'High impact'], a: ['#ffb020', 'Medium impact'], g: ['#5d6b5e', 'Low impact'] };
const t12 = t => { if (!t) return 'All day'; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
// TIME ZONE TOGGLE (J 1:00am ET 17 Dec): events are stored in New York time and shown in the zone the member picks
const TZS = [['America/New_York', 'ET'], ['America/Chicago', 'CT'], ['America/Denver', 'MT'], ['America/Los_Angeles', 'PT'], ['Europe/London', 'London'], ['', 'My time']];
let TZ = 'America/New_York'; try { const v = localStorage.getItem('oneind_cal_tz'); if (v !== null && TZS.some(z => z[0] === v)) TZ = v; } catch { /* default */ }
const zone = () => TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const tzToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: zone() }).format(new Date());
const tzNow = () => new Intl.DateTimeFormat('en-GB', { timeZone: zone(), hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
const wall = (ms, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, t: `${p.hour}:${p.minute}`, ms: Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) }; };
// New York date + time -> the same moment in the picked zone
const conv = (d, t) => { if (!t || zone() === 'America/New_York') return { d, t }; const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number), g = Date.UTC(y, m - 1, dd, h, mi), off = wall(g, 'America/New_York').ms - g, w = wall(g - off, zone()); return { d: w.d, t: w.t }; };
const nyNow = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());

// nth weekday of a month (n = -1 for the last one)
const nth = (y, m, wd, n) => { if (n > 0) { const f = new Date(y, m, 1).getDay(); return 1 + ((wd - f + 7) % 7) + (n - 1) * 7; } const l = new Date(y, m + 1, 0); return l.getDate() - ((l.getDay() - wd + 7) % 7); };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1, 12); }
// US stock market holidays (the futures follow a shorter schedule on these days), early closes, and the index futures dates
function fixedDates(y) {
  const out = [], add = (d, what, kind, note, t) => out.push({ d: typeof d === 'string' ? d : key(d), t: t || '', what, kind, note });
  const obs = (m, d, what) => { const x = new Date(y, m, d, 12), w = x.getDay(); if (w === 6) { if (m === 0 && d === 1) return; x.setDate(d - 1); } else if (w === 0) x.setDate(d + 1); add(x, what, 'closed', 'US stock market closed. Futures trade shorter hours: check the CME holiday calendar.'); };
  const shut = (d, what) => add(d, what, 'closed', 'US stock market closed. Futures trade shorter hours: check the CME holiday calendar.');
  obs(0, 1, "New Year's Day"); shut(new Date(y, 0, nth(y, 0, 1, 3), 12), 'Martin Luther King Jr. Day'); shut(new Date(y, 1, nth(y, 1, 1, 3), 12), "Presidents' Day");
  const gf = easter(y); gf.setDate(gf.getDate() - 2); shut(gf, 'Good Friday');
  shut(new Date(y, 4, nth(y, 4, 1, -1), 12), 'Memorial Day'); obs(5, 19, 'Juneteenth'); obs(6, 4, 'Independence Day'); shut(new Date(y, 8, nth(y, 8, 1, 1), 12), 'Labor Day');
  const tg = nth(y, 10, 4, 4); shut(new Date(y, 10, tg, 12), 'Thanksgiving'); obs(11, 25, 'Christmas Day');
  const early = (d, what) => { if (![0, 6].includes(d.getDay()) && !out.some(e => e.d === key(d))) add(d, what, 'closed', 'Stocks close at 1:00 PM ET. Futures close early too.', '13:00'); };
  early(new Date(y, 10, tg + 1, 12), 'Early close · day after Thanksgiving'); early(new Date(y, 11, 24, 12), 'Early close · Christmas Eve');
  if ([2, 3, 4, 5].includes(new Date(y, 6, 4).getDay())) early(new Date(y, 6, 3, 12), 'Early close · before July 4');
  for (const [m, code, mo] of [[2, 'H', 'June'], [5, 'M', 'September'], [8, 'U', 'December'], [11, 'Z', 'March']]) {
    const f = nth(y, m, 5, 3); // third Friday
    add(new Date(y, m, f, 12), 'Index futures expire', 'roll', `The ${MONTHS[m]} (${code}) ES, NQ, YM and RTY contracts stop trading at the open.`, '09:30');
    add(new Date(y, m, f - 4, 12), 'Contract roll', 'roll', `ES, NQ, YM and RTY move to the ${mo} contract from the 6:00 PM open. Chart the new contract so your levels line up.`, '18:00');
  }
  return out;
}

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function recapDays(vids) {
  const by = {};
  for (const v of vids) {
    if (v.kind !== 'recap' || v.hidden || !v.at) continue;
    const up = new Date(v.at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), y = +up.slice(0, 4), t = String(v.title || '').toLowerCase();
    let m = -1, d = 0, x = /\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/.exec(t);
    if (x) { m = +x[1] - 1; d = +x[2]; } else if ((x = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(20\d\d))?/.exec(t))) { m = MON.indexOf(x[1]); d = +x[2]; if (x[3]) x[3] = +x[3]; } /* "December 15th, 2026" (J 6:30pm ET 16 Dec: recaps go on the day in the title, not the upload day) */
    let k = up;
    if (m >= 0 && m < 12 && d >= 1 && d <= 31) { const ty = x && x[3] ? (x[3] < 100 ? 2000 + x[3] : x[3]) : 0, yy = ty || (m > +up.slice(5, 7) - 1 ? y - 1 : y); k = iso(yy, m, d); }
    (by[k] = by[k] || []).push(v);
  }
  return by;
}

export async function mount(el) {
  let api = {}, trades = [], pnl = null;
  try { api = await (await fetch('/api/calendar', { credentials: 'same-origin' })).json(); } catch { api = {}; }
  try { const [j, J] = await Promise.all([fetch('/api/journal', { credentials: 'same-origin' }).then(r => r.json()), import('/assets/journal.js?v=115')]); trades = j.trades || []; pnl = J.pnl; } catch { trades = []; }
  // trade recap videos by day (J 8:20pm ET 15 Dec): a small ▶ emblem on the day opens that day's recap.
  // The day is a date in the title (12/15, Dec 15) when there is one, else the New York upload day.
  let recaps = {}; try { const r = await (await fetch('/api/recaps', { credentials: 'same-origin' })).json(); recaps = recapDays(r.videos || []); } catch { recaps = {}; }
  let today = tzToday(); const S = { y: +today.slice(0, 4), m: +today.slice(5, 7) - 1, sel: today, off: new Set(), form: false, msg: '' };
  try { S.off = new Set(JSON.parse(localStorage.getItem('oneind_cal_off') || '[]')); } catch { /* all on */ }
  const dayPl = {}; if (pnl) for (const t of trades) { const k = key(new Date(t.at)); (dayPl[k] = dayPl[k] || { n: 0, pl: 0 }); dayPl[k].n++; dayPl[k].pl += pnl(t) || 0; }
  const money = n => (n < 0 ? '−$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US');

  // every event for a span of days, by date
  const build = (from, to) => {
    const by = {}, put = e => { if (e.t) { const c = conv(e.d, e.t); e = { ...e, nd: e.d, nt: e.t, d: c.d, t: c.t }; } if (e.d >= from && e.d <= to && !S.off.has(e.kind)) (by[e.d] = by[e.d] || []).push(e); };
    for (const [d, list] of Object.entries(api.econ || {})) for (const e of list) if (e.tone === 'r' || e.tone === 'a') put({ d, t: e.t, what: e.what, note: e.note, kind: 'econ', tone: e.tone });
    // the digest already lists the roll in its week: don't show it twice
    for (const y of new Set([+from.slice(0, 4), +to.slice(0, 4)])) fixedDates(y).forEach(e => { if (!(e.what === 'Contract roll' && (by[e.d] || []).some(x => /roll/i.test(x.what)))) put(e); });
    for (const e of api.events || []) {
      if (e.rep === 'weekly') { const d = D(e.d < from ? from : e.d), w = D(e.d).getDay(); while (d.getDay() !== w) d.setDate(d.getDate() + 1); for (; key(d) <= to; d.setDate(d.getDate() + 7)) put({ ...e, d: key(d) }); }
      else put(e);
    }
    for (const k of Object.keys(by)) by[k].sort((a, b) => (a.t || '') < (b.t || '') ? -1 : 1);
    return by;
  };
  const col = e => (e.kind === 'econ' ? (TONE[e.tone] || TONE.g)[0] : KIND[e.kind][1]);
  const row = (e, full) => `<li style="--c:${col(e)}"><time>${t12(e.t)}</time><div><b>${esc(e.what)}</b>${e.note ? `<span>${esc(e.note)}</span>` : ''}${full ? `<em>${e.kind === 'econ' ? TONE[e.tone || 'g'][1] : KIND[e.kind][0]}${e.rep ? ' · every week' : ''}</em>` : ''}</div>${api.admin && e.id ? `<button type="button" class="cal-del" data-del="${esc(e.id)}" title="Remove this event">✕</button>` : ''}</li>`;

  function draw() {
    today = tzToday();
    const first = new Date(S.y, S.m, 1, 12), start = new Date(first); start.setDate(1 - first.getDay());
    const cells = []; for (let i = 0, d = new Date(start); i < 42; i++, d.setDate(d.getDate() + 1)) cells.push(new Date(d));
    while (cells.length > 35 && cells[cells.length - 7].getMonth() !== S.m) cells.length -= 7;
    const by = build(key(cells[0]), key(cells[cells.length - 1]));
    // next up: the coming two weeks from right now
    const end = D(today); end.setDate(end.getDate() + 21); const ahead = build(today, key(end)), now = tzNow();
    const next = Object.keys(ahead).sort().flatMap(d => ahead[d].filter(e => !(e.kind === 'econ' && e.tone === 'g') && (d > today || !e.t || e.t >= now)).map(e => ({ ...e, d }))).slice(0, 7);
    const sel = by[S.sel] || build(S.sel, S.sel)[S.sel] || [], sd = D(S.sel), tp = dayPl[S.sel];
    el.innerHTML = `<div class="cal">
      <div class="cal-head"><h2>Calendar</h2>
        <div class="cal-nav"><button type="button" class="btn ghost sm" data-go="-1" aria-label="Month before">‹</button><b>${MONTHS[S.m]} ${S.y}</b><button type="button" class="btn ghost sm" data-go="1" aria-label="Month after">›</button><button type="button" class="btn ghost sm" data-go="0">Today</button></div></div>
      <div class="cal-keys">${Object.entries(KIND).filter(([k]) => k !== 'trades' || trades.length).map(([k, [n, c]]) => `<button type="button" data-kind="${k}" class="${S.off.has(k) ? '' : 'on'}" style="--c:${c}"><i></i>${n}</button>`).join('')}${api.admin ? '<button type="button" class="btn sm cal-add" data-add>+ Add event</button>' : ''}<span class="cal-tzw"><span class="hmseg sm cal-tz" role="group" aria-label="Time zone">${TZS.map(([z, n]) => `<button type="button" data-tz="${z}"${z === TZ ? ' class="on"' : ''}>${n}</button>`).join('')}</span></span></div>
      <div class="cal-body">
        <div class="cal-grid"><div class="cal-dow">${DOW.map(d => `<span>${d}</span>`).join('')}</div>
          <div class="cal-days">${cells.map(d => { const k = key(d), ev = by[k] || [], pl = !S.off.has('trades') && dayPl[k];
            return `<button type="button" class="cal-d${d.getMonth() !== S.m ? ' out' : ''}${k === today ? ' today' : ''}${k === S.sel ? ' sel' : ''}${[0, 6].includes(d.getDay()) ? ' we' : ''}" data-day="${k}"><span class="cal-n">${d.getDate()}</span>${recaps[k] ? `<span class="cal-rc" role="button" tabindex="0" data-rc="${recaps[k][0].id}" title="Watch the recap" aria-label="Watch the recap for this day">▶</span>` : ''}
              <span class="cal-evs">${ev.slice(0, 3).map(e => `<span class="cal-e" style="--c:${col(e)}"><i></i><u>${e.t ? t12(e.t).replace(':00', '').replace(' ', '').toLowerCase() + ' ' : ''}${esc(e.what)}</u></span>`).join('')}${ev.length > 3 ? `<span class="cal-more">+${ev.length - 3} more</span>` : ''}</span>
              ${pl ? `<span class="cal-pl ${pl.pl >= 0 ? 'g' : 'r'}">${money(pl.pl)}</span>` : ''}</button>`; }).join('')}</div></div>
        <aside class="cal-side">
          <div class="cal-card"><h3>${sd.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${S.sel === today ? '<i>Today</i>' : ''}</h3>
            ${sel.length ? `<ul class="cal-list">${sel.map(e => row(e, true)).join('')}</ul>` : '<p class="note">Nothing on the calendar this day.</p>'}
            ${(recaps[S.sel] || []).map(v => `<button type="button" class="cal-rcl" data-rc="${v.id}"><i>▶</i><span>Watch the recap<small>${esc(v.title)}</small></span></button>`).join('')}
            ${tp && !S.off.has('trades') ? `<a class="cal-tr" href="/members/journal/"><span>Your journal · ${tp.n} trade${tp.n === 1 ? '' : 's'}</span><b class="${tp.pl >= 0 ? 'g' : 'r'}">${money(tp.pl)}</b></a>` : ''}</div>
          <div class="cal-card"><h3>Next up</h3>${next.length ? `<ul class="cal-list cal-next">${next.map(e => `<li style="--c:${col(e)}" data-day="${e.d}"><time>${e.d === today ? 'Today' : D(e.d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}<small>${t12(e.t)}</small></time><div><b>${esc(e.what)}</b></div></li>`).join('')}</ul>` : '<p class="note">The week\'s economic news posts with each Market Digest.</p>'}</div>
        </aside></div>
      ${S.form ? form() : ''}${S.play ? player() : ''}</div>`;
  }
  const form = () => `<div class="cal-pop" data-pop><form class="cal-form"><h3>Add to the calendar</h3>
    <label>What<input name="what" maxlength="80" required placeholder="Live stream with the team"></label>
    <div class="cal-fr"><label>Date<input type="date" name="d" value="${S.sel}" required></label><label>Time (New York)<input type="time" name="t"></label></div>
    <label>Note (optional)<input name="note" maxlength="200"></label>
    <div class="cal-fr"><label>Kind<select name="kind"><option value="stream">Stream</option><option value="event">Event</option></select></label><label class="cal-ck"><input type="checkbox" name="rep"> Every week on this day</label></div>
    <p class="cal-msg">${esc(S.msg)}</p>
    <div class="cal-fb"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn sm">Add event</button></div></form></div>`;
  const player = () => { const v = Object.values(recaps).flat().find(x => x.id === S.play); if (!v) return ''; return `<div class="rc-pop" data-pop><div class="rc-box"><div class="rc-fr"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><div class="rc-bt"><b>${esc(v.title)}</b><a class="btn ghost sm" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">Open on YouTube ↗</a><button type="button" class="btn ghost sm" data-x>✕ Close</button></div></div></div>`; };
  const send = async body => { try { const r = await (await fetch('/api/calendar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); if (r.ok) { api.events = r.events; return true; } } catch { /* below */ } return false; };

  el.addEventListener('click', async e => {
    const t = e.target, go = t.closest('[data-go]'), day = t.closest('[data-day]'), kd = t.closest('[data-kind]'), del = t.closest('[data-del]');
    const tzb = t.closest('[data-tz]'); if (tzb) { TZ = tzb.dataset.tz; try { localStorage.setItem('oneind_cal_tz', TZ); } catch { /* fine */ } draw(); return; }
    const rc = t.closest('[data-rc]'); if (rc) { e.stopPropagation(); S.play = rc.dataset.rc; return draw(); }
    if (del) { e.stopPropagation(); if (del.dataset.sure) { await send({ action: 'delete', id: del.dataset.del }); draw(); } else { del.dataset.sure = 1; del.textContent = 'Sure?'; } return; }
    if (go) { const n = +go.dataset.go; if (!n) { S.y = +today.slice(0, 4); S.m = +today.slice(5, 7) - 1; S.sel = today; } else { const d = new Date(S.y, S.m + n, 1); S.y = d.getFullYear(); S.m = d.getMonth(); } return draw(); }
    if (kd) { const k = kd.dataset.kind; S.off.has(k) ? S.off.delete(k) : S.off.add(k); try { localStorage.setItem('oneind_cal_off', JSON.stringify([...S.off])); } catch { /* fine */ } return draw(); }
    if (t.closest('[data-add]')) { S.form = true; S.msg = ''; return draw(); }
    if (t.closest('[data-x]') || t.matches('[data-pop]')) { S.form = false; S.play = null; return draw(); }
    if (day && !t.closest('[data-pop]')) { S.sel = day.dataset.day; const d = D(S.sel); S.y = d.getFullYear(); S.m = d.getMonth(); draw(); }
  });
  el.addEventListener('submit', async e => {
    e.preventDefault(); const f = new FormData(e.target);
    const ok = await send({ action: 'add', ev: { what: f.get('what'), d: f.get('d'), t: f.get('t') || '', note: f.get('note'), kind: f.get('kind'), rep: f.get('rep') ? 'weekly' : '' } });
    if (ok) { S.form = false; S.sel = f.get('d'); const d = D(S.sel); S.y = d.getFullYear(); S.m = d.getMonth(); } else S.msg = "That didn't save. Check the date and try again.";
    draw();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (S.form || S.play) && el.isConnected) { S.form = false; S.play = null; draw(); } });
  el.addEventListener('keydown', e => { const rc = e.target.closest?.('.cal-rc'); if (rc && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); S.play = rc.dataset.rc; draw(); } });
  draw();
}
