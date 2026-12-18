// STREAM STATS + COST PROJECTION (J 8:52pm ET 17 Dec "statistics for the stream that are captured and put into a livestream tab
// in the portal with also an overall cost projection"). Data: GET /api/rtc?stats=1 (functions/api/rtc.js rtc_stats / rtc_view).
// Costs are ESTIMATES from watch time; the real numbers are in Cloudflare's billing page.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Cloudflare prices (checked 17 Dec 2026): Realtime SFU: first 1,000 GB out per month free, then $0.05/GB.
// Workers/Pages Functions paid plan: $5/month with 10M requests, then $0.30 per million (free plan: 100,000 a day).
const MBPS = 2.5;           // what one viewer pulls on average (1080p screen + cameras + sound)
const REQ_PER_VIEW_S = 0.9; // a watching member's page asks the site ~0.9 times a second (stream every 2s + chat every 2.5s)
const REQ_PER_YT_S = 1;     // Send to YouTube: one piece + one list every 2s
const FREE_GB = 1000, PER_GB = 0.05, PLAN = 5, PLAN_REQ = 10e6, PER_M = 0.3;
const gbOf = watchMins => watchMins * 60 * MBPS / 8 / 1000;
const reqOf = (watchMins, ytMins) => watchMins * 60 * REQ_PER_VIEW_S + ytMins * 60 * REQ_PER_YT_S;
const money = n => '$' + (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString('en-US'));
const num = n => Math.round(n).toLocaleString('en-US');
const dur = m => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
const etParts = t => { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(t)); const g = k => +f.find(x => x.type === k).value; return { y: g('year'), m: g('month'), d: g('day') }; };
const when = s => new Date(s * 1000).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export async function mount(el) {
  if (!el) return;
  let r; try { r = await (await fetch('/api/rtc?stats=1', { credentials: 'same-origin' })).json(); } catch { r = { error: 'net' }; }
  if (r.error) { el.innerHTML = '<h4>Stream stats</h4><p class="note">Stats did not load. Refresh to try again.</p>'; return; }
  const list = r.streams || [], now = etParts(Date.now());
  const month = list.filter(s => { const p = etParts(s.started * 1000); return p.y === now.y && p.m === now.m; });
  const sum = (a, k) => a.reduce((t, s) => t + (s[k] || 0), 0);
  const mWatch = sum(month, 'watchMins'), mYt = sum(month, 'ytMins'), mLive = sum(month, 'mins');
  const days = new Date(now.y, now.m, 0).getDate(), k = days / Math.max(1, now.d);
  const cost = (gb, req) => { const sfu = Math.max(0, gb - FREE_GB) * PER_GB, wk = Math.max(0, req - PLAN_REQ) / 1e6 * PER_M; return { sfu, wk, total: sfu + wk }; };
  const gb = gbOf(mWatch), req = reqOf(mWatch, mYt), c = cost(gb, req), pGb = gb * k, pReq = req * k, pc = cost(pGb, pReq);
  const tile = (n, l, sub = '') => `<div class="lst-t"><b>${n}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  el.innerHTML = `<h4>Stream stats <small>(Studio streams, New York time)</small></h4>
    <div class="lst-tiles">
      ${tile(month.length, 'streams this month', dur(mLive) + ' live')}
      ${tile(num(sum(month, 'viewers')), 'viewers this month', 'each member counted once per stream')}
      ${tile(Math.max(0, ...month.map(s => s.peak)), 'most at once')}
      ${tile(dur(mWatch), 'total watch time')}
      ${tile(num(sum(month, 'chat')), 'chat messages')}
      ${tile(dur(mYt), 'sent to YouTube')}
    </div>
    <div class="lst-cost">
      <div><b>Cost so far this month</b><span class="lst-big">${money(c.total)}</span><small>${gb.toFixed(1)} GB of ${num(FREE_GB)} GB free stream data · ${(req / 1e6).toFixed(2)}M of ${num(PLAN_REQ / 1e6)}M site requests</small></div>
      <div><b>Projected for the month</b><span class="lst-big">${money(pc.total)}</span><small>${pGb.toFixed(1)} GB stream data · ${(pReq / 1e6).toFixed(2)}M site requests${pc.total ? ` · stream data ${money(pc.sfu)}, requests ${money(pc.wk)}` : ''}</small></div>
      <div class="lst-bar"><span>Free stream data used (yellow mark = projected by month end)</span><i><em style="width:${Math.min(100, gb / FREE_GB * 100).toFixed(1)}%"></em><u style="left:${Math.min(100, pGb / FREE_GB * 100).toFixed(1)}%"></u></i></div>
      <p class="note">Estimates from watch time (about ${MBPS} Mbps per viewer). Cloudflare Realtime: first ${num(FREE_GB)} GB a month free, then $${PER_GB}/GB. Site requests: the Workers paid plan ($${PLAN}/month for the whole site) includes ${PLAN_REQ / 1e6}M a month, then $${PER_M.toFixed(2)} per million; the free plan stops at 100,000 a day. The real bill is in Cloudflare under Billing.</p>
    </div>
    ${list.length ? `<div class="lst-tw"><table class="lst-tb"><thead><tr><th>Stream</th><th>Length</th><th>Viewers</th><th>Peak</th><th>Watch time</th><th>Chat</th><th>Voice</th><th>Guests</th><th>YouTube</th><th>Est. data</th><th></th></tr></thead><tbody>
      ${list.slice(0, 30).map(s => `<tr><td><b>${esc(s.title || 'Stream')}</b><small>${esc(when(s.started))} · ${esc(s.host)}</small></td><td>${dur(s.mins)}</td><td>${s.viewers}</td><td>${s.peak}</td><td>${dur(s.watchMins)}</td><td>${s.chat}</td><td>${s.voicePeak}</td><td>${s.guestsPeak}</td><td>${s.ytMins ? dur(s.ytMins) : '–'}</td><td>${gbOf(s.watchMins).toFixed(2)} GB</td><td>${s.chat ? `<button type="button" class="st-ib lst-dl" data-sid="${s.sid}" title="Download this stream's chat (chat is kept 7 days)">⬇ Chat</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="note">No Studio streams yet. Stats start with the next time you go live from the Studio.</p>'}`;
  el.onclick = async e => { const b = e.target.closest('.lst-dl'); if (!b) return; b.disabled = true;
    try { const j = await (await fetch('/api/rtc?export=' + b.dataset.sid, { credentials: 'same-origin' })).json(); const rows = j.chat || [];
      if (!rows.length) { b.textContent = 'No chat left'; return; }
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = 'Time (New York),Name,Host,Message\n' + rows.map(m => [new Date(m.at * 1000).toLocaleString('en-US', { timeZone: 'America/New_York' }), m.name, m.host ? 'yes' : '', m.text].map(q).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'stream-chat-' + b.dataset.sid + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { b.textContent = 'Try again'; } finally { b.disabled = false; } };
}
