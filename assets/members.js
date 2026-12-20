// Member Zone: Dashboard, Course, Member bank. Needs an account with Tier 1 or Tier 2
// (website plan, access given by the admin, or a tier role in Discord).
(async () => {
  const setInterval = (f, ms) => { const id = window.setInterval(f, ms); (window.__mzIv = window.__mzIv || []).push(id); return id; }; // timers are cleared when a tab switches pages without a reload (nav.js soft switch)
  const hh = document.querySelector('.pagehead');
  if (hh && !hh.querySelector('.dbull')) hh.insertAdjacentHTML('beforeend', `<div class="dbull" aria-hidden="true"><img src="/hero.jpg" alt="" width="1200" height="900"><svg viewBox="0 0 1200 900"><defs><radialGradient id="bhg"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#d8ffc8"/><stop offset=".3" stop-color="#7dff5a" stop-opacity=".9"/><stop offset="1" stop-color="#39ff14" stop-opacity="0"/></radialGradient></defs><ellipse class="halo" cx="528" cy="472" rx="175" ry="125" fill="url(#bhg)"/><ellipse class="halo" cx="672" cy="472" rx="175" ry="125" fill="url(#bhg)"/><polygon class="eye" points="493.6,446.2 573.4,480.4 512.6,491.8"/><polygon class="eye" points="706.4,446.2 626.6,480.4 687.4,491.8"/></svg></div>`), window.holidayBull && holidayBull.apply(hh.querySelector('.dbull'));
  const PAGE = document.body.dataset.page, out = document.getElementById('mout'), q = new URLSearchParams(location.search);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = c => '$' + (c / 100).toFixed(2);
  const GUILD = 'https://discord.com/channels/1503855753465696336';
  const errors = {
    format: 'Codes are 3 to 15 letters or numbers, no spaces.',
    taken: 'That code is taken. Try another one.',
    have: 'You already have a code.',
    members: 'Only members can make a code.',
    fail: 'We couldn\'t do that just now. Try again in a minute.',
    same: 'That is already your code.',
    none: 'You don\'t have a code yet.',
  };
  let me;
  try { me = await (await fetch('/api/me', { credentials: 'same-origin' })).json(); } catch { out.innerHTML = '<p class="note">Couldn\'t load. Refresh to try again.</p>'; return; }
  // Visitors and signed-in non-members (J 4:40pm ET 17 Dec "for the public when you hit member zone just have the regular member zone but a big lock over it"):
  // the page draws as a member would see it (their own calls return nothing, so no paid data shows), blurred, with a big lock card over it.
  const GUEST = !me.signedIn || !(me.access && me.access.tier);
  if (GUEST) {
    const was = me;
    me = { ...was, signedIn: true, guest: true, user: { firstName: 'Trader', lastName: '', email: '', id: 'guest', admin: false, discord: null }, access: { tier: 2, source: 'preview' }, plan: null, level: null };
    const sec = out.closest('section') || out.parentElement; sec.classList.add('mzguest');
    const why = was.signedIn ? (was.user && was.user.discord ? 'Already paid through Whop or the Discord Server Shop? Open a ticket in Discord and we\'ll sort it out.' : 'Already a member in our Discord? <a href="/auth/discord?next=/members/">Continue with Discord</a> and your tier comes with you.') : 'Already a member? <a href="/account/?mode=signin&next=/members/">Log in</a>';
    out.insertAdjacentHTML('beforebegin', `<div class="mzg-cw"><div class="mzg-card"><div class="mzg-ic"><svg viewBox="0 0 24 24" width="64" height="64" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg></div><small>MEMBERS ONLY</small><h2>The Member Zone is locked.</h2><p class="note">Your dashboard, the daily digest, the journal, the prop tracker and the live room all live in here.</p><div class="ctas"><a class="btn" href="/waitlist/">Join waitlist →</a><a class="btn ghost" href="/pricing/">See the tiers</a></div><p class="note mzg-in">${why}</p></div></div>`);
    out.setAttribute('inert', '');
    // J 4:47pm ET 17 Dec "just be blurred out in the background and you cant change tabs or anything": tabs blurred and dead too
    document.body.classList.add('mzg-on');
    const deaden = () => document.querySelectorAll('nav.subnav, .sn-wrap, .nbull').forEach(x => x.setAttribute('inert', ''));
    deaden(); setTimeout(deaden, 300); setTimeout(deaden, 1500);
  }
  const u = me.user, A = me.access || { tier: 0 }, p = me.plan;
  const names = { 1: 'TIER 1 · INDICATORS', 2: 'TIER 2 · ALL-ACCESS' };
  // admins can look at the Tier 1 view with ?t1=1
  if (u.admin && (A.tier === 1 || new URLSearchParams(location.search).has('t1'))) { u.admin = false; A.tier = 1; } // an admin on Tier 1 sees exactly what Tier 1 sees (J 2:46am ET 15 Dec)
  // Tier 1: Dashboard, Market Digest, Livestream and the Prop tracker are ALL-ACCESS (J 2:35am ET 15 Dec). They still open, blurred, titles only.
  const LOCKED = A.tier === 1 && !u.admin ? ['/members/', '/members/digest/', '/members/live/', '/members/props/'] : [];
  window.__mLocked = LOCKED;
  const lockIt = (el, title, text) => import('/assets/lockpg.js?v=1').then(M => M.lockPage(el, { title, text })).catch(() => {});
  if (LOCKED.length) document.querySelectorAll(LOCKED.map(h => `.subnav a[href="${h}"]`).join(',')).forEach(a => { if (a.classList.contains('lktab')) return; a.classList.add('lktab'); a.insertAdjacentHTML('beforeend', ' <svg class="lk" viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>'); });
  // Tier 1: Journal sits far left, then the locked tabs (J 2:56am ET 15 Dec)
  if (LOCKED.length) document.querySelectorAll('.subnav').forEach(n => { const j = n.querySelector('a[href="/members/journal/"]'); if (j) n.prepend(j); const lks = [...n.querySelectorAll('a.lktab')]; if (lks.length) { n.append(Object.assign(document.createElement('span'), { className: 'tsep', textContent: 'ALL-ACCESS' }), ...lks); } });
  // tab style previews: ?tabs=a..h (kept on this browser until ?tabs=0)
  { const q = new URLSearchParams(location.search).get('tabs'); if (q != null) { if (q === '0') localStorage.removeItem('oneind_tabs_try'); else localStorage.setItem('oneind_tabs_try', q); }
    const ts = localStorage.getItem('oneind_tabs_try') || 'h'; // H corner brackets = the tabs for everyone (J 3:21pm ET 15 Dec "i like H lets try it"); ?tabs=old shows the old pills, ?tabs=a..g the other looks, ?tabs=0 back to H
    const TI = { '/members/': '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>', '/members/digest/': '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4"/>', '/members/journal/': '<path d="M6 3h12v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18M12 8h4M12 12h4"/>', '/members/props/': '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4"/>', '/members/live/': '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m10 10 5 2.5-5 2.5z"/>', '/members/playbook/': '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/>', '/members/tools/': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h0M16 11h0M8 14h2M12 14h0M16 14h0M8 17h2M12 17h4"/>', '/members/calendar/': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h2M14 14h2"/>', '/members/recaps/': '<path d="M4 6h12v12H4zM16 10l4-2v8l-4-2M8 10l3 2-3 2z"/>' };
    document.querySelectorAll('.subnav a').forEach(a => { const d = TI[a.getAttribute('href')]; if (d && !a.querySelector('.ti')) a.insertAdjacentHTML('afterbegin', '<svg class="ti" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'); });
    if (ts && /^[a-h]$/.test(ts)) document.body.classList.add('tabs-' + ts); }
  document.getElementById('mhello').innerHTML = u.firstName ? 'Welcome back, <span class="mname">' + esc(u.firstName) + '</span>' : 'Welcome back';
  // Discord XP rank: badge under the welcome line (the highest level role they hold)
  // unread messages: total on the Channels tab (J 2:06pm ET 14 Dec), filled by chat.js while a chat is on screen
  /* no unread count on the #1DASHBOARD tab any more (J 3:18pm ET 16 Dec) */
  const LV = me.level, LVS = me.levels || [];
  const RANKS = !!(u.discord || u.username); // site-only members rank from site XP (J 1:36pm ET 14 Dec)
  if (RANKS) {
    const h1 = document.getElementById('mhello').closest('h1');
    const b = document.createElement('a'); b.className = 'mlevel'; b.href = '/members/level/';
    b.style.setProperty('--lc', LV ? LV.color : '#6b7a6b');
    b.innerHTML = LV ? `<span class="mlv-n">LVL ${LV.exact || LV.level}</span><b>${esc(LV.name.toUpperCase())}</b>${LV.index === LVS.length - 1 ? '<i>👑</i>' : ''}` : '<span class="mlv-n">LVL 0</span><b>NO RANK YET</b>';
    h1.insertAdjacentElement('afterend', b);
  }
  // Level-up moment: the first visit after a new rank shows a RANK UP card (confetti + share image). ?rankup=1 previews it.
  if (RANKS && LV) {
    const KEY = 'oneind_rank_seen_' + ((u.discord && u.discord.id) || u.id), lvn = LV.exact || LV.level;
    const was = localStorage.getItem(KEY);
    if (q.get('rankup') || (was != null && LV.index > +was)) rankUp(LV, lvn);
    localStorage.setItem(KEY, String(LV.index));
  }
  function rankUp(L, n) {
    const ov = document.createElement('div'); ov.className = 'rkup'; ov.style.setProperty('--lc', L.color);
    ov.innerHTML = `<canvas class="rk-conf"></canvas><div class="rk-card" role="dialog" aria-label="Rank up"><small>RANK UP</small><div class="rk-lv">LVL ${n}</div><h2>${esc(L.name)}</h2><p class="note">You just reached a new rank in the #1 Indicators Discord. Keep chatting and posting trades to climb.</p><div class="rk-btns"><button class="btn" data-a="share">Save share image</button><button class="btn ghost" data-a="close">Let's go</button></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (e.target === ov || (a && a.dataset.a === 'close')) { ov.remove(); } else if (a && a.dataset.a === 'share') shareImg(L, n); });
    const cv = ov.querySelector('canvas'), cx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const cols = [L.color, '#ffffff', '#39ff14', '#ffd84a'];
    const ps = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight / 2.4, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 3, r: Math.random() * 6.28, s: 4 + Math.random() * 6, c: cols[Math.random() * 4 | 0] }));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let t = 0; (function f() { if (!ov.isConnected || t++ > 260) { cx.clearRect(0, 0, cv.width, cv.height); return; } cx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += .15; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.globalAlpha = Math.max(0, 1 - t / 260); cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore(); });
      requestAnimationFrame(f); })();
  }
  async function shareImg(L, n) {
    try { await document.fonts.load('120px Anton'); } catch {}
    const c = document.createElement('canvas'); c.width = c.height = 1080; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1080);
    const g = x.createRadialGradient(540, 470, 40, 540, 470, 560); g.addColorStop(0, L.color + '88'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    x.strokeStyle = L.color; x.lineWidth = 10; x.strokeRect(40, 40, 1000, 1000);
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 40px system-ui,sans-serif'; x.fillText('R A N K   U P', 540, 210);
    x.fillStyle = L.color; x.font = '230px Anton,Impact,sans-serif'; x.shadowColor = L.color; x.shadowBlur = 40; x.fillText('LVL ' + n, 540, 520); x.shadowBlur = 0;
    x.fillStyle = '#fff'; let fs = 110; do { x.font = fs + 'px Anton,Impact,sans-serif'; fs -= 4; } while (x.measureText(L.name.toUpperCase()).width > 900);
    x.fillText(L.name.toUpperCase(), 540, 690);
    x.fillStyle = '#39ff14'; x.font = '64px Anton,Impact,sans-serif'; x.fillText('#1NDICATORS', 540, 930);
    const a = document.createElement('a'); a.download = 'rank-up-lvl-' + n + '.png'; a.href = c.toDataURL('image/png'); a.click();
  }
  const levelCard = () => !RANKS ? '' : `<div class="mcard mlad" id="level"><small class="note">MEMBER LEVEL</small>
      <span class="big" style="color:${LV ? LV.color : 'var(--muted)'}">${LV ? 'Level ' + (LV.exact || LV.level) + ' · ' + esc(LV.name) : 'No rank yet'}</span>
      <p class="note">${LV ? (LV.index < LVS.length - 1 ? 'Next up: <b>' + esc(LVS[LV.index + 1].name) + '</b> at level ' + LVS[LV.index + 1].level + '.' : 'Top rank. You are the King of the Break.') : 'Chat and post your trades in the Discord to earn XP. Your first rank is Paper Hands.'} Earn XP by chatting and posting trades; +50% XP in the PnL chat.</p>
      ${road()}</div>`;
  // "The road" (J's pick 4, 4:04am ET 13 Dec): one track, filled up to the member's exact level.
  function road() {
    if (!LVS.length) return '';
    const n = LVS.length - 1, ex = LV ? (LV.exact || LV.level) : 0, i = LV ? LV.index : -1;
    const nx = i >= 0 && i < n ? LVS[i + 1] : null;
    const pos = i < 0 ? 0 : (i + (nx ? Math.min(1, Math.max(0, (ex - LVS[i].level) / (nx.level - LVS[i].level))) : 0)) * 100 / n;
    const grad = LVS.slice(0, Math.max(1, i + 1)).map(x => x.color).join(',');
    return `<div class="road" style="--rp:${pos.toFixed(1)}%"><div class="road-fill" style="background:linear-gradient(90deg,${grad}${i < 1 ? ',' + (LVS[0] || {}).color : ''})"></div>
      ${LV ? `<span class="road-you" style="--lc:${LV.color}">YOU · ${ex}</span>` : ''}
      ${LVS.map((x, k) => `<div class="road-st${LV && k <= i ? ' on' : ''}${LV && k === i ? ' cur' : ''}" style="--c:${x.color};left:${(k * 100 / n).toFixed(2)}%"><i>${LV && k <= i ? '' : '<svg viewBox="0 0 24 24" aria-label="Locked"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'}</i><b>${x.level}</b><small>${esc(x.name)}</small></div>`).join('')}</div>`;
  }
  if (!A.tier) {
    out.innerHTML = `<div class="mcard" style="max-width:640px"><h3>🔒 The members area is for members</h3>
      <p class="note">Join Tier 1 or Tier 2 to unlock the courses, your dashboard and the member bank.</p>
      <div class="ctas"><a class="btn" href="/pricing/">See the tiers</a></div>
      <p class="note" style="margin-top:14px">Already a member through Whop or the Discord Server Shop? ${u.discord ? 'Your Discord role wasn\'t found. Open a ticket in Discord and we\'ll sort it out.' : '<a href="/account/">Link your Discord on your account page</a> and you\'re in.'}</p></div>`;
    return;
  }

  // Rank emblem (J 12:52pm 14 Dec): a shield in the rank colour, the rank number inside, one pip per rank, a crown for King.
  // i = rank index (0-7), -1 = no rank. locked = grey silhouette.
  function emblem(i, size, locked) {
    const L = LVS[i] || { color: '#6b7a6b', level: 0, name: '' }, c = locked ? '#3a433b' : L.color, id = 'em' + Math.random().toString(36).slice(2, 7);
    const pips = LVS.map((_, k) => { const ang = (-70 + k * (140 / Math.max(1, LVS.length - 1))) * Math.PI / 180;
      return `<circle cx="${(60 + Math.sin(ang) * 47).toFixed(1)}" cy="${(64 - Math.cos(ang) * 47).toFixed(1)}" r="3.2" fill="${!locked && k <= i ? c : '#ffffff22'}"/>`; }).join('');
    return `<svg class="emb${locked ? ' lk' : ''}" viewBox="0 0 120 136" width="${size}" height="${Math.round(size * 136 / 120)}" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity=".9"/></linearGradient></defs>
      ${pips}
      <path d="M60 20 L96 33 V70 C96 95 80 112 60 122 C40 112 24 95 24 70 V33 Z" fill="url(#${id})" stroke="${c}" stroke-width="3" stroke-linejoin="round"${locked ? '' : ` style="filter:drop-shadow(0 0 8px ${c})"`}/>
      <path d="M60 29 L88 39 V70 C88 90 76 104 60 112 C44 104 32 90 32 70 V39 Z" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width="1.4"/>
      ${locked ? '<g transform="translate(48 56)" fill="none" stroke="#8a948b" stroke-width="3" stroke-linecap="round"><rect x="0" y="10" width="24" height="18" rx="3"/><path d="M5 10V6a7 7 0 0 1 14 0v4"/></g>'
        : `<text x="60" y="${i < 0 ? 80 : 78}" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="${L.level >= 100 ? 30 : 36}" fill="#fff">${i < 0 ? '?' : L.level}</text><text x="60" y="96" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="8" letter-spacing="2" fill="${c}">RANK ${i + 1}</text>`}
      ${!locked && i === LVS.length - 1 ? '<path d="M38 18 L34 2 L47 10 L60 0 L73 10 L86 2 L82 18 Z" fill="#ffd84a" stroke="#3a2a00" stroke-width="1.5" stroke-linejoin="round"/>' : ''}
    </svg>`;
  }
  // Your level page = M1 game HUD on top + M5 leaderboard under it (J 1:22pm 14 Dec, from /level-mocks/)
  const levelPage = () => {
    const i = LV ? LV.index : -1, ex = LV ? (LV.exact || LV.level) : 0, nx = i < LVS.length - 1 ? LVS[i + 1] : null, base = i >= 0 ? LVS[i].level : 0;
    const pct = nx ? Math.max(3, Math.min(100, Math.round((ex - base) / (nx.level - base) * 100))) : 100;
    const who = u.discord ? '@' + esc(u.discord.username || u.discord.name || '') : u.username ? '@' + esc(u.username) + ' · web' : esc(u.firstName || 'member');
    return `<div class="lvp" style="--lc:${LV ? LV.color : '#6b7a6b'}">
      <div class="hud"><div class="hud-em">${emblem(i, 180)}</div><div class="hud-tx"><small class="note hud-k">PLAYER · ${who}</small>
        <div class="hud-n">${LV ? 'LVL ' + ex : RANKS ? 'LVL 0' : 'NO LEVEL'}</div><div class="hud-r">${LV ? esc(LV.name) : RANKS ? 'No rank yet' : 'Pick a username or link Discord to rank up'}</div>
        ${nx ? `<div class="hud-xp"><i style="width:${pct}%"></i><b>${pct}% → ${esc(nx.name)} (LVL ${nx.level})</b></div>` : LV ? '<div class="hud-xp"><i style="width:100%"></i><b>👑 Top rank</b></div>' : ''}
        <div class="hud-st"><div><small>RANK</small><b>${i + 1} of ${LVS.length}</b></div><div><small>NEXT RANK IN</small><b>${nx ? (nx.level - ex) + ' level' + (nx.level - ex === 1 ? '' : 's') : '—'}</b></div><div><small>SERVER SPOT</small><b id="lvspot">…</b></div>
          ${LV ? '<button class="btn sm" data-share>Save share image</button>' : ''}${u.discord ? '' : '<a class="btn discord sm" href="/auth/discord">Link Discord</a>'}</div></div></div>
      <div class="hud-q">${u.discord ? '<div><b>💬 Daily chat</b><span>Talking in the Discord earns XP.</span></div><div><b>📈 Post a trade</b><span>+50% XP in the PnL chat.</span></div>' : '<div><b>💬 Chat on the site</b><span>Every post in Channels earns 15-25 XP (once a minute).</span></div><div><b>🔗 Link Discord</b><span>Chat in the Discord too. Your level then follows your Discord level.</span></div>'}<div><b>🎯 Next unlock</b><span>${nx ? esc(nx.name) + ' at level ' + nx.level + '.' : 'You hold the top rank.'}</span></div></div>
      <h2 class="lvp-sec">This week's top XP</h2><p class="note lvwk">XP gained since Monday 12 AM ET, from the Discord and from site chat. Resets every Monday.</p>
      <div class="lb" id="lvboard"><p class="note">Loading the leaderboard…</p></div>
    </div>`;
  };
  async function loadBoard(el) {
    const box = el.querySelector('#lvboard'), spot = el.querySelector('#lvspot');
    let d; try { d = await (await fetch('/api/leaderboard', { credentials: 'same-origin' })).json(); } catch { d = { error: 'net' }; }
    if (!d || d.error || !d.top) { box.innerHTML = '<p class="note">The leaderboard didn\'t load. Refresh to try again.</p>'; if (spot) spot.textContent = '—'; return; }
    if (spot) spot.textContent = d.server ? '#' + d.server.pos : '—'; /* J 1:28pm: just #N */
    const col = r => (LVS[r] || {}).color || '#93a093', nm = r => esc((LVS[r] || {}).name || '');
    const av = x => x.avatar ? `<img src="${esc(x.avatar)}" alt="" width="30" height="30" loading="lazy">` : esc((x.name || '?')[0].toUpperCase());
    const xp = x => '+' + (x.xp || 0).toLocaleString() + ' XP';
    // J 1:27pm ET 14 Dec: top 5 by XP gained this week, then the member's own row if they aren't in it
    const P = d.top.slice(0, 3), podium = [[P[1], 'p2', '🥈'], [P[0], 'p1', '👑'], [P[2], 'p3', '🥉']].filter(x => x[0]);
    const row = x => `<li class="${x.me ? 'me' : ''}"><span class="rk">${x.pos ? '#' + x.pos : '–'}</span><span class="av">${av(x)}</span><span>${x.me ? '<b>You</b> · ' : ''}${esc(x.name)}<br><small style="color:${col(x.rank)}">LVL ${x.level} · ${nm(x.rank)}</small></span><span class="lvl" style="color:${col(x.rank)}">${xp(x)}</span></li>`;
    const rest = d.top.slice(3, 5), meOut = d.me && !d.top.some(x => x.me);
    box.innerHTML = (d.top.length ? `<div class="pod">${podium.map(([x, c, md]) => `<div class="${c}${x.me ? ' me' : ''}" style="--c:${col(x.rank)}"><span class="medal">${md}</span><span class="pav">${av(x)}</span><b>${esc(x.name)}</b><small>${xp(x)}</small></div>`).join('')}</div>`
      : '<p class="note">No level-ups yet this week. Chat in the Discord to take the top spot.</p>')
      + `<ol class="lbl">${rest.map(row).join('')}${meOut ? (d.top.length ? '<li class="gap">…</li>' : '') + row(d.me) : ''}</ol>`;
  }
  // TradingView username: we add it to the invite-only indicators by hand (J 2:55am ET 15 Dec)
  const tvBox = async el => {
    if (!el) return;
    let r; try { r = await (await fetch('/api/tv', { credentials: 'same-origin' })).json(); } catch { r = {}; }
    const ST = { pending: ['⏳', 'Waiting to be added. We add you by hand, usually within a day.'], active: ['✅', 'You have access to the indicators.'], removing: ['⌛', 'Access ends soon.'], removed: ['—', 'No access right now.'], none: ['⚠️', 'Add your TradingView username so we can give you the indicators.'] };
    const draw = (edit, err) => { const st = ST[r.state] || ST.none;
      el.innerHTML = `<small class="note">TRADINGVIEW (FOR THE INDICATORS)</small>` + (!edit && r.tv ? `<b>${esc(r.tv)}</b><span class="note">${st[0]} ${st[1]}</span><button class="btn ghost sm" data-tvedit>Change</button>`
        : `<form class="tvf"><input name="tv" required maxlength="60" placeholder="Your TradingView username" value="${esc(r.tv || '')}"><button class="btn sm">Save</button>${r.tv ? '<button type="button" class="btn ghost sm" data-tvx>Cancel</button>' : ''}</form><span class="note">${err ? '⚠️ ' + esc(err) : r.tv ? 'A new name goes back on our to-add list.' : st[0] + ' ' + st[1]}</span>`); };
    draw(!r.tv);
    el.addEventListener('click', e => { if (e.target.closest('[data-tvedit]')) draw(true); if (e.target.closest('[data-tvx]')) draw(false); });
    el.addEventListener('submit', async e => { e.preventDefault(); const v = e.target.tv.value;
      let x; try { x = await (await fetch('/api/tv', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tv: v }) })).json(); } catch { x = { error: 'Network error. Try again.' }; }
      if (x.ok) { r = { tv: x.tv, state: x.state }; draw(false); } else draw(true, x.error === 'tier' ? 'You need a plan for indicator access.' : x.error); });
  };
  const account = () => {
    const pn = p && p.next, nd = pn && Math.max(1, Math.ceil((pn.at * 1000 - Date.now()) / 864e5));
    const src = A.source === 'website' && pn ? `Switches to Tier ${pn.tier} in ${nd} day${nd === 1 ? '' : 's'} (${new Date(pn.at * 1000).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}). Tier ${p.tier} until then.` : A.source === 'website' ? (p.cancelAtPeriodEnd ? 'Cancelled. Access ends ' : 'Renews ') + new Date(p.renews * 1000).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
      : A.source === 'admin' ? 'Access given by #1 Indicators' : 'Membership through Discord or Whop';
    const start = A.tier === 2 ? GUILD + '/1579657754786795581' : GUILD + '/1581222653656698881';
    const rf = me.referral, B = rf && rf.bank;
    // J's sketch 12:52pm 14 Dec: 2x2 = Your plan | Discord rank emblem / Your account & Discord | Need help
    const lvn = LV ? (LV.exact || LV.level) : 0, nx = LV && LV.index < LVS.length - 1 ? LVS[LV.index + 1] : (!LV ? LVS[0] : null);
    return `<div class="acg">
      <div class="mcard plancard pc${A.tier}"><i class="pc-shine" aria-hidden="true"></i>
        <div class="pc-top"><small>YOUR PLAN</small><span class="pc-live"><i></i>ACTIVE</span></div>
        <div class="pc-tier"><span class="pc-num">TIER ${A.tier}</span><span class="pc-name">${A.tier === 2 ? 'ALL-ACCESS' : 'INDICATORS'}</span></div>
        <ul class="pc-perks">${(A.tier === 2 ? ['#1STRAT + every indicator', 'Daily digest, levels and game plan', 'Live alerts, courses and the full Discord'] : ['#1STRAT + every indicator', 'Indicator alerts and setup help', 'Courses and the members Discord']).map(x => `<li>${x}</li>`).join('')}</ul>
        <p class="note pc-src">${esc(src)}</p>
        ${A.source === 'website' ? '<a class="btn ghost sm" href="/api/portal">Manage plan</a>' : A.tier === 1 ? '<a class="btn ghost sm" href="/pricing/">Upgrade to ALL-ACCESS</a>' : ''}</div>
      <a class="mcard acrank" href="/members/level/" data-go style="--lc:${LV ? LV.color : '#6b7a6b'}"><small class="note">MEMBER RANK</small>
        <div class="acr-em">${emblem(LV ? LV.index : -1, 170)}</div>
        <b class="acr-n">${LV ? esc(LV.name) : RANKS ? 'No rank yet' : 'Chat to rank up'}</b>
        <span class="acr-l">${LV ? 'Level ' + lvn + (nx ? ' · ' + (nx.level - lvn) + ' to ' + esc(nx.name) : ' · Top rank') : (u.discord ? 'Chat in the Discord to earn XP' : 'Chat in Channels to earn XP')}</span>
        <em class="acr-go">See your level ›</em></a>
      <div class="mcard acacc"><small class="note">YOUR ACCOUNT</small><span class="big">${esc([u.firstName, u.lastName].filter(Boolean).join(' ') || 'Your account')}</span><p class="note">${esc(u.email)}</p>
        <p class="ac-btns">${u.admin ? '<a class="btn ghost sm" href="/admin/">Admin Portal</a>' : u.staff ? '<a class="btn ghost sm" href="/admin/">Employee Portal</a>' : ''}<a class="btn ghost sm" href="/auth/logout">Log out</a></p>
        <div class="acdc"><small class="note">DISCORD</small>${u.discord ? `<b>@${esc(u.discord.username)}</b><span class="note">Linked. Your role and channels are on.</span><a class="btn discord sm" href="${GUILD}" target="_blank" rel="noopener">Open Discord</a>`
        : `<b>Not linked</b><span class="note">Link it to get your role and member channels.</span><a class="btn discord sm" href="/auth/discord">Link Discord</a>`}</div>
        <div class="acdc actv" id="actv"><small class="note">TRADINGVIEW (FOR THE INDICATORS)</small><span class="note">Loading…</span></div></div>
      <div class="mcard achelp"><h3>🛟 Need help?</h3><p class="note">Open a ticket in the Discord support channel and the team will sort it out, or send us a message.</p>
        <p class="ac-btns"><a class="btn ghost sm" href="${GUILD}" target="_blank" rel="noopener">Open a ticket</a><a class="btn ghost sm" href="/faq/#contact">Contact form</a><a class="btn ghost sm" href="/faq/">FAQ</a></p></div>
    </div>`;
  };


  // ---- Dashboard: Market Maker audio, the digest in sections, current inputs, live alerts ----
  const day = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
  const dash = () => `<div class="dgrid solo"><div class="dmain" id="dmain"><div class="dcard"><p class="note" style="margin:0">Loading today's digest…</p></div></div></div>`;
  // ES red, NQ blue, YM purple, GC gold, CL white (same as the digest tiles)
  const symColor = sym => ({ ES: '#ff3b3b', MES: '#ff3b3b', NQ: '#4a9dff', MNQ: '#4a9dff', YM: '#b78cff', MYM: '#b78cff', GC: '#ffd400', MGC: '#ffd400', CL: '#ffffff', MCL: '#ffffff' })[String(sym || '').toUpperCase().replace(/[^A-Z].*$/, '')] || '#e8eaf0';
  const symRoot = sym => String(sym || '').toUpperCase().replace(/[^A-Z].*$/, '').replace(/^M(ES|NQ|YM|GC|CL)$/, '$1');
  const alHidden = () => { try { const h = JSON.parse(localStorage.getItem('oneind_alert_hide') || '[]'); return Array.isArray(h) ? h : []; } catch { return []; } };
  const AL = { last: null };
  document.addEventListener('click', e => document.querySelectorAll('details.afilt[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  // Market Digest extras (J 12:06pm 14 Dec): the bull top right, and the settings (size − / + plus Customize layout) in one bar at the BOTTOM right
  const digestBar = web => {
    const bar = web.querySelector('.wgbar'), grid = web.querySelector('#wgrid'); if (!bar || !grid) return;
    bar.classList.add('bot'); web.append(bar);
    const ZK = 'oneind_digest_zoom', clamp = v => Math.min(1.3, Math.max(.5, Math.round(v * 100) / 100));
    bar.insertAdjacentHTML('afterbegin', '<div class="hxz dgz" role="group" aria-label="Digest size"><button type="button" data-z="-" aria-label="Smaller">−</button><b>100%</b><button type="button" data-z="+" aria-label="Bigger">+</button><button type="button" data-z="1" title="Back to normal size">Reset</button></div>');
    const zb = bar.querySelector('.dgz'); let z = 1;
    const set = (v, save) => { z = clamp(v); grid.style.zoom = z === 1 ? '' : z; zb.querySelector('b').textContent = Math.round(z * 100) + '%'; if (save) try { localStorage.setItem(ZK, z); } catch { /* private */ } dispatchEvent(new Event('wgrelayout')); };
    zb.onclick = e => { const b = e.target.closest('[data-z]'); if (b) set(b.dataset.z === '1' ? 1 : z + (b.dataset.z === '+' ? .1 : -.1), true); };
    try { const sv = +localStorage.getItem(ZK); if (sv && matchMedia('(min-width:1001px)').matches) set(sv); } catch { /* private */ }
    const top = document.querySelector('.dtop2'), bull = document.querySelector('.dbull');
    if (top && bull && !top.querySelector('.dbull')) { const c = bull.cloneNode(true); c.innerHTML = c.innerHTML.replace(/(id="|url\(#|href="#)/g, '$1dg'); const w = document.createElement('div'); w.className = 'dgbull'; w.append(c); top.append(w); }
  };
  // Dashboard-only alert presentation. Keep the existing poll, popup and ticker filter.
  const signalKey = 'oneind_signals_v1_' + (u?.id || u?.discord?.id || 'guest');
  const signalId = x => JSON.stringify([x.at,x.sym,x.id ?? x.label,x.dir,x.price]);
  const signalState = () => { try {return JSON.parse(localStorage.getItem(signalKey)) || {};} catch {return {};} };
  let sig = signalState(), signalAudio;
  const pendingSignals = new Set(sig.unread || []);
  const saveSignals = () => {sig.unread = [...pendingSignals].slice(-300);try{localStorage.setItem(signalKey,JSON.stringify(sig))}catch{}};
  const signalTimes = () => document.querySelectorAll('.signal-row time').forEach(t=>{
    const mins=Math.max(0,Math.floor((Date.now()-Number(t.dataset.ms))/60000));
    t.textContent=mins<1?'Just now':mins<60?mins+' min ago':mins<1440?Math.floor(mins/60)+'h ago':Math.floor(mins/1440)+'d ago';
  });
  const enableChime = () => {try{signalAudio ||= new AudioContext();signalAudio.resume().catch(()=>{});}catch{}};
  function ringSignal(){
    if(!sig.sound || !signalAudio || signalAudio.state!=='running')return;
    const a=signalAudio,o=a.createOscillator(),g=a.createGain(),t=a.currentTime;
    o.frequency.value=740;o.frequency.setValueAtTime(990,t+.1);g.gain.value=.035;g.gain.exponentialRampToValueAtTime(.0001,t+.42);o.connect(g).connect(a.destination);o.start();o.stop(t+.45);
  }
  function drawSignals(list,rows){
    const panel=list.closest('.hx-al'); if(!panel)return;
    const head=panel.querySelector('.hmh');
    if(!head.classList.contains('signal-head')){
      if(!document.getElementById('signal-css')){const css=document.createElement('style');css.id='signal-css';css.textContent=`
.hx-al:has(.signal-head){container-type:inline-size}
html body #mout .hx-al .signal-head{display:flex;align-items:center;gap:6px;min-height:30px;height:auto;flex-wrap:wrap;flex-shrink:0;letter-spacing:0;text-transform:none}
.signal-head b{font:800 12px Inter,system-ui;letter-spacing:.7px;text-transform:uppercase}
.signal-head .signal-n{background:#87ff67;color:#091709;border-radius:16px;font:700 11px monospace;padding:2px 6px}
html body #mout .signal-head button{background:none;border:0;color:#a6bfb4;font:600 11px Inter,system-ui;cursor:pointer;padding:0;text-transform:none;letter-spacing:0}
html body #mout .signal-head .signal-all{margin-left:auto}
html body #mout .signal-head .signal-sound{width:29px;height:29px;border:1px solid #30463c;border-radius:9px;display:grid;place-items:center}
html body #mout .signal-head button:hover,html body #mout .signal-head .signal-sound[aria-pressed=true]{color:#84ff85;background:#112d20}
.signal-sound[aria-pressed=true] .muted,.signal-sound[aria-pressed=false] .audible{display:none}
html body #mout .halist .signal-row{display:block;padding:0!important;margin:0;border:0;border-top:1px solid #24302f;white-space:normal}
html body #mout .halist .signal-row.unread{background:linear-gradient(90deg,#71ff8312,transparent);border-radius:9px}
html body #mout .signal-row button{display:grid;width:100%;align-items:center;grid-template-columns:max-content minmax(0,1fr) auto;gap:4px 7px;color:#eaf2f0;padding:10px 6px;text-align:left;cursor:pointer;border:0;background:none;line-height:1.35;font:600 12px Inter,system-ui}
html body #mout .signal-row button:hover{background:#aaffaa09}
html body #mout .signal-row .signal-sym{grid-row:span 2;color:var(--sig);background:color-mix(in srgb,var(--sig) 12%,transparent);border-radius:6px;min-width:33px;max-width:65px;overflow-wrap:anywhere;font:bold 12px monospace;padding:5px 2px;text-align:center}
html body #mout .signal-row strong{font:bold 12px monospace}
html body #mout .signal-row .signal-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html body #mout .signal-row time,html body #mout .signal-row small{font:500 10.5px Inter,system-ui;color:#abbeb8}
html body #mout .signal-row small{text-align:right}
.signal-row.unread time:before{content:'●';color:#7fff6c;margin-right:5px}
html body #mout .signal-row .signal-extra{font:12px/1.6 Inter,system-ui;color:#c0d8d0;overflow-wrap:anywhere;padding:0 8px 10px 10px}
@media(prefers-reduced-motion:no-preference){.signal-row.arrived{animation:signalFlash 1.4s ease-out}@keyframes signalFlash{from{box-shadow:inset 3px 0 #75ff71,inset 0 0 32px #49dd853b;transform:translateY(-3px)}}}
@container(max-width:230px){.signal-head b{font-size:10px;letter-spacing:0}.signal-head{gap:3px!important}html body #mout .signal-head button.signal-all{font-size:10px}}
`;document.head.append(css)}
      head.classList.add('signal-head');
      head.insertAdjacentHTML('beforeend','<span hidden class="signal-n" aria-live="polite"></span><button type="button" class="signal-all">Mark all read</button><button type="button" class="signal-sound" aria-label="Alert sound" aria-pressed="false"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="muted" d="m16 10 5 5m0-5-5 5"/><path class="audible" d="M16 8q4 4 0 8m3-11q7 7 0 14"/></svg></button>');
      if(sig.sound)document.addEventListener('pointerdown',enableChime,{once:true});
      const timer=setInterval(()=>{if(!list.isConnected)clearInterval(timer);else if(!document.hidden)signalTimes()},15000);
    }
    const sound=head.querySelector('.signal-sound'),all=head.querySelector('.signal-all'),count=head.querySelector('.signal-n');
    const paintSound=()=>{sound.setAttribute('aria-pressed',String(!!sig.sound));sound.title=sig.sound?'Mute alert sound':'Turn on alert sound'};
    sound.onclick=()=>{sig.sound=!sig.sound;if(sig.sound)enableChime();saveSignals();paintSound()};paintSound();
    const ids=rows.map(signalId),prior=sig.latest||0;
    const latest=Math.max(prior,...(AL.last?.alerts||rows).map(x=>Date.parse(x.at)||0));
    const fresh=new Set(ids.filter((id,i)=>prior && Date.parse(rows[i].at)>prior));
    for(const id of fresh)pendingSignals.add(id);
    if(latest!==prior){sig.latest=latest;saveSignals()}
    if(fresh.size && rows.some((x,i)=>fresh.has(ids[i]) && Date.now()-Date.parse(x.at)<900000))ringSignal();
    const paint=()=>{const n=ids.filter(id=>pendingSignals.has(id)).length;count.hidden=!n;count.textContent=n?n+'':'';all.disabled=!n;all.textContent=n?'Mark all read':'All read'};
    all.onclick=()=>{ids.forEach(id=>pendingSignals.delete(id));list.querySelectorAll('.unread').forEach(r=>r.classList.remove('unread'));saveSignals();paint()};paint();
    const signature=JSON.stringify(ids); if(list._signalIds===signature && list.querySelector('.signal-row')){signalTimes();return}
    list._signalIds=signature;
    const opened=new Set([...list.querySelectorAll('[aria-expanded=true]')].map(b=>b.dataset.id));
    const scroll=list.scrollTop;list.replaceChildren();let day='';
    for(const [i,x] of rows.entries()){
      const date=new Date(x.at),id=ids[i],stamp=date.toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',second:'2-digit'})+' ET';
      const group=date.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'});
      if(day!==group){day=group;const h=document.createElement('li');h.className='aday';h.textContent=day+' · ET';list.append(h)}
      const item=document.createElement('li'),label=String(x.label||x.raw||'Alert').replace(/[🟢🔴⬆⬇️]/gu,'').trim()||'Alert';
      item.className='signal-row'+(pendingSignals.has(id)?' unread':'')+(fresh.has(id)?' arrived':'');item.style.setProperty('--sig',symColor(x.sym));
      const dir=x.dir==='up'?'<span style="color:#6dfb9c">▲</span> ':x.dir==='down'?'<span style="color:#ff7c80">▼</span> ':'';
      item.innerHTML='<button type="button"><b class="signal-sym">'+esc(String(x.sym||''))+'</b><span class="signal-text">'+dir+esc(label)+'</span><strong>'+esc(String(x.price??''))+'</strong><time></time><small></small></button><div class="signal-extra" hidden></div>';
      const b=item.firstChild,t=b.querySelector('time'),extra=item.lastChild;
      b.dataset.id=id;t.dataset.ms=date.getTime();t.title=stamp;
      extra.textContent=stamp+' · '+x.sym+' · '+label+(x.price!=null?' · '+x.price:'');
      const expand=on=>{b.setAttribute('aria-expanded',String(on));extra.hidden=!on;b.lastChild.textContent=on?'Close ⌃':'Details ⌄'};expand(opened.has(id));
      b.onclick=()=>{pendingSignals.delete(id);item.classList.remove('unread');expand(extra.hidden);saveSignals();paint();if(!extra.hidden){const delta=extra.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom;if(delta>0)list.scrollTop+=delta*list.offsetHeight/list.getBoundingClientRect().height}};
      list.append(item);
    }
    signalTimes();list.scrollTop=scroll;
  }
  const loadAlerts = async (r) => {
    const uls = [...document.querySelectorAll('#alist, .halist')]; if (!uls.length) return;
    const ul = { set innerHTML(h) { uls.forEach(x => x.innerHTML = h); } };   // the digest card and the home card show the same list
    if (!r) try { r = await (await fetch('/api/alerts', { credentials: 'same-origin' })).json(); } catch { r = { error: 1 }; }
    if (r.error) { ul.innerHTML = '<li class="note">Alerts are not available right now.</li>'; return; }
    AL.last = r;
    // ticker filter (J 14 Dec): a tick box per ticker above the list; unticked ones are hidden here and get no pop-up
    const hid = alHidden(), syms = [...new Set(['ES', 'NQ', 'YM', 'GC', 'CL'].concat(r.alerts.map(x => symRoot(x.sym)), hid))].filter(Boolean);
    const shown = syms.filter(x => !hid.includes(x));
    uls.forEach(u => { let f = u.previousElementSibling; if (!f || !f.classList.contains('afilt')) { f = document.createElement('details'); f.className = 'afilt'; f.innerHTML = '<summary></summary><div class="afm"></div>'; u.before(f);
        f.addEventListener('change', e => { const s = e.target.value; let h = alHidden().filter(x => x !== s); if (!e.target.checked) h.push(s); try { localStorage.setItem('oneind_alert_hide', JSON.stringify(h)); } catch { /* private */ } loadAlerts(AL.last); }); }
      f.firstChild.innerHTML = `<span>Tickers</span><b>${!hid.length ? 'All' : shown.length ? shown.map(esc).join(' · ') : 'None'}</b>`;
      f.lastChild.innerHTML = syms.map(s => `<label style="--sc:${symColor(s)}"><input type="checkbox" value="${esc(s)}"${hid.includes(s) ? '' : ' checked'}><i></i>${esc(s)}</label>`).join('');
      u.style.setProperty('--af', (f.firstChild.offsetHeight + 10) + 'px'); });
    r = { alerts: r.alerts.filter(x => !hid.includes(symRoot(x.sym))) };
    uls.filter(x=>x.closest('.hx-al')).forEach(x=>drawSignals(x,r.alerts));
    if (!r.alerts.length) { ul.innerHTML = `<li class="note">${hid.length ? 'No alerts for the tickers you ticked.' : 'No alerts yet.'}</li>`; return; }
    const t = s => new Date(s).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    const dd = s => new Date(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
    let last = '';
    const digestRows = r.alerts.map(x => { const d = dd(x.at), head = d !== last ? `<li class="aday">${d}</li>` : ''; last = d;
      return head + `<li class="al ${x.dir || ''}"><span class="asym" style="--sc:${symColor(x.sym)}">${esc(x.sym)}</span><span class="adir">${x.dir === 'up' ? '▲' : x.dir === 'down' ? '▼' : '•'}</span><span class="alab">${esc(String(x.label || x.raw || '').replace(/[\u{1F7E2}\u{1F534}\u2B06\u2B07\uFE0F]/gu, '').trim())}</span><span class="apx">${esc(x.price)}</span><time>${t(x.at)}</time></li>`; }).join('');
    uls.filter(x=>!x.closest('.hx-al')).forEach(x=>x.innerHTML=digestRows);
  };
  const renderPdf = async (canvases) => {
    try {
      const pdfjs = await import('/assets/vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ url: '/api/daily?file=pdf', withCredentials: true }).promise;
      for (const [n, cv] of canvases) {
        if (n > doc.numPages) { cv.closest('.wg, .dcard').remove(); continue; }
        const page = await doc.getPage(n), w = cv.parentElement.clientWidth, base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: (w / base.width) * (window.devicePixelRatio || 1) });
        cv.width = vp.width; cv.height = vp.height; cv.style.width = '100%';
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        cv.previousElementSibling?.remove();
      }
    } catch (e) { canvases.forEach(([, cv]) => { cv.outerHTML = '<p class="note">Couldn\'t show the digest here. <a href="/api/daily?file=pdf" target="_blank">Open the PDF</a>.</p>'; }); }
  };
  const loadDaily = async () => {
    const box = document.getElementById('dmain');
    let r; try { r = await (await fetch('/api/daily', { credentials: 'same-origin' })).json(); } catch { r = { error: 'net' }; }
    if (r.locked) {
      // Tier 1: a blurred stand-in of the digest (made-up shapes, no real data) under a lock card.
      const rnd = (a => () => (a = (a * 9301 + 49297) % 233280) / 233280)(7);
      let y = 60; const cs = Array.from({ length: 48 }, (_, i) => { const o = y, c = y + (rnd() - .48) * 10; y = c; const h = Math.max(o, c) + rnd() * 4, l = Math.min(o, c) - rnd() * 4; return `<line x1="${i * 12 + 6}" x2="${i * 12 + 6}" y1="${120 - h}" y2="${120 - l}" stroke="${c >= o ? '#39ff14' : '#ff3b3b'}"/><rect x="${i * 12 + 2}" y="${120 - Math.max(o, c)}" width="8" height="${Math.max(1.5, Math.abs(c - o))}" fill="${c >= o ? '#39ff14' : '#ff3b3b'}"/>`; }).join('');
      const tile = () => `<div class="lkd-tile"><b></b><i></i><svg viewBox="0 0 100 30" preserveAspectRatio="none"><path d="M0 ${20 + rnd() * 8} ${Array.from({ length: 10 }, (_, i) => `L${(i + 1) * 10} ${6 + rnd() * 20}`).join(' ')}" fill="none" stroke="${rnd() > .4 ? '#39ff14' : '#ff3b3b'}" stroke-width="2"/></svg></div>`;
      const H = t => `<h3 class="lkt">${t}</h3>`;
      box.innerHTML = `<div class="lkd lkg">
          <div class="lkd-row"><div class="lkd-card w4">${H('News')}${'<span></span>'.repeat(6)}</div><div class="lkd-card w3">${H('Schedule')}${'<span></span>'.repeat(5)}</div><div class="lkd-card w2">${H('Fear &amp; Greed')}<div class="lkd-gauge"></div></div><div class="lkd-card w3 lkd-tiles">${H('Markets at the close')}${Array.from({ length: 6 }, tile).join('')}</div></div>
          <div class="lkd-row"><div class="lkd-card w12">${H('The day on the chart')}<svg viewBox="0 0 576 120" preserveAspectRatio="none" class="lkd-chart">${cs}</svg></div></div>
          <div class="lkd-row"><div class="lkd-card w3">${H('ES outlook &amp; the plan')}${'<span></span>'.repeat(3)}</div><div class="lkd-card w3">${H('Game plan')}${'<span></span>'.repeat(3)}</div><div class="lkd-card w3">${H('Daily chart')}${'<span></span>'.repeat(3)}</div><div class="lkd-card w3">${H('4-hour chart')}${'<span></span>'.repeat(3)}</div></div></div>`;
      lockIt(box.firstChild, 'The Futures Daily Digest', 'Every evening ALL-ACCESS members get tomorrow\'s ES game plan and key levels, the market recap, news, the economic calendar, the Market Maker audio and one-tap copy of the level inputs, all right here.');
      return;
    }
    if (r.error) { box.innerHTML = '<div class="dcard"><p class="note" style="margin:0">Today\'s digest couldn\'t load. Refresh in a minute, or find it in the Discord #market-digest channel.</p></div>'; return; }
    const D = r.digest, A = r.audio, I = r.inputs;
    box.innerHTML = `
      <div class="dtop2">
        <div class="dtitle"><small>FUTURES DAILY DIGEST</small><h2>${D ? 'Plan for ' + day(D.date) : 'No digest yet'}</h2></div>
        <div class="dctl">
          <div class="dbtns">
          ${A ? `<div class="mm" id="mm"><button class="mmplay" id="mmb" aria-label="Play the Market Maker audio"><span class="ico">▶</span></button>
            <div class="mmtxt"><b>Market Maker</b><small id="mmt">90-second briefing${A.date ? ' · ' + day(A.date).split(',')[0] : ''}</small><i class="mmbar"><i id="mmp"></i></i></div>
            <audio id="mma" preload="none" src="/api/daily?file=audio"></audio></div>` : '<div class="mm off"><span class="mmplay">🎧</span><div class="mmtxt"><b>Market Maker</b><small>posts around 7pm ET</small></div></div>'}
          ${I ? `<button class="cpy" id="cpy" title="Copy the inputs for ${esc(day(I.date))}">📋 <span>Copy inputs</span></button>` : ''}
          </div>
        </div>
      </div>
      ${I ? `<textarea id="cpyt" class="cpyt" readonly hidden>${esc(I.block)}</textarea>` : ''}
      <div id="dweb" class="dweb"></div>`;
    const b = document.getElementById('cpy');
    if (b) b.onclick = async () => {
      const lab = b.querySelector('span');
      try { await navigator.clipboard.writeText(I.block); lab.textContent = 'Copied ✓'; b.classList.add('ok'); setTimeout(() => { lab.textContent = 'Copy inputs'; b.classList.remove('ok'); }, 2500); }
      catch { const t = document.getElementById('cpyt'); t.hidden = false; t.select(); lab.textContent = 'Press Ctrl+C'; }
    };
    const au = document.getElementById('mma');
    if (au) {
      const btn = document.getElementById('mmb'), bar = document.getElementById('mmp'), tt = document.getElementById('mmt');
      const fmt = x => isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '';
      btn.onclick = () => au.paused ? au.play() : au.pause();
      au.onplay = () => { btn.querySelector('.ico').textContent = '❚❚'; document.getElementById('mm').classList.add('on'); };
      au.onpause = au.onended = () => { btn.querySelector('.ico').textContent = '▶'; document.getElementById('mm').classList.remove('on'); };
      au.ontimeupdate = () => { bar.style.width = (au.currentTime / (au.duration || 1) * 100) + '%'; tt.textContent = `${fmt(au.currentTime)} / ${fmt(au.duration)}`; };
      document.querySelector('.mmbar').onclick = e => { if (au.duration) au.currentTime = au.duration * (e.offsetX / e.currentTarget.clientWidth); };
    }
    const web = document.getElementById('dweb'), pdfLink = D ? '<p class="note"><a href="/api/daily?file=pdf" target="_blank" rel="noopener">📄 Open the full PDF</a></p>' : '';
    if (r.web) {
      try {
        const [m, L] = await Promise.all([import('/assets/digest-view.js?v=31'), import('/assets/dash-layout.js?v=31')]);
        const ws = m.digestWidgets(r.web);
        // no Live alerts card on Market Digest (J 6:10pm ET 15 Dec); the Dashboard has them
        // Desktop: Market Maker is its own card (J 3:45am ET 13 Dec). Phones keep the pill at the top.
        const big = matchMedia('(min-width:701px)').matches;
        if (big) ws.push({ id: 'audio', title: '🎧 Market Maker', sub: '', html: `<div class="mmbox mms-${Math.min(5, Math.max(1, +q.get('mm') || 2))}" id="mmslot"></div>` });
        document.querySelector('.dside')?.remove(); document.querySelector('.dgrid')?.classList.add('solo');
        L.mount(web, ws, g => m.wire(g));
        const slot = document.getElementById('mmslot'), mmEl = document.querySelector('.dbtns .mm');
        if (slot && mmEl) { slot.append(mmEl); slot.insertAdjacentHTML('beforeend', '<div class="mmwave" aria-hidden="true">' + '<i></i>'.repeat(16) + '</div>'); dispatchEvent(new Event('wgrelayout')); }
        web.insertAdjacentHTML('beforeend', pdfLink); digestBar(web);
        loadAlerts(); return;
      } catch (e) { console.error(e); }
    }
    if (D) {
      const ws = [
        { id: 'pdf1', title: '📰 The day at the close', sub: 'news, markets, Fear & Greed, and the day against its levels', html: '<p class="note">Loading…</p><canvas data-p="1"></canvas>' },
        { id: 'pdf2', title: "🎯 Tomorrow's game plan", sub: 'ES outlook, levels and what to expect', html: '<p class="note">Loading…</p><canvas data-p="2"></canvas>' }];
      try {
        const L = await import('/assets/dash-layout.js?v=31');
        document.querySelector('.dside')?.remove(); document.querySelector('.dgrid')?.classList.add('solo');
        L.mount(web, ws); web.insertAdjacentHTML('beforeend', pdfLink); digestBar(web); loadAlerts();
      } catch (e) { console.error(e); web.innerHTML = ws.slice(0, 2).map(w => `<div class="dcard"><div class="dh"><b>${w.title}</b></div>${w.html}</div>`).join('') + pdfLink; }
      renderPdf([...web.querySelectorAll('canvas[data-p]')].map(c => [+c.dataset.p, c]));
    }
  };

  const FORUM = GUILD + '/1572068832175063110';
  const COURSES = [
    ['📘', 'Futures 101', 'Start here if futures are new to you.'],
    ['🎯', '#1STRAT Strategy Course', 'How to trade with #1STRAT, step by step.'],
    ['🧰', 'Trading Toolkit', 'The tools and setups to use alongside the indicators.'],
    ['🧠', 'Monthly Trading Psychology', 'A new mindset session every month.'],
  ];
  const qsTier = A.tier >= 2 ? 2 : 1;
  const resources = () => `${u.admin ? `<div class="qstoggle rx-admin" role="group" aria-label="Preview quickstart tier"><span>Quickstart preview</span><button type="button" data-qt="1"${qsTier === 1 ? ' class="on"' : ''}>Tier 1</button><button type="button" data-qt="2"${qsTier === 2 ? ' class="on"' : ''}>Tier 2</button></div>` : ''}<div id="rxout"><p class="note">Loading…</p></div><div id="recapsout" class="rx-recaps"></div>`;

  // Member bank is COMING SOON (J 3:33am ET 13 Dec): locked for everyone. Admins can peek with ?bankpreview=1.
  const BANK_SOON = !(u.admin && q.get('bankpreview'));
  const bankSoon = () => `<div class="lkd bksoon"><div class="lkd-ghost" aria-hidden="true">
      <div class="lkd-row"><div class="lkd-card w4"><b></b>${'<span></span>'.repeat(4)}</div><div class="lkd-card w4"><b></b>${'<span></span>'.repeat(4)}</div><div class="lkd-card w4"><b></b>${'<span></span>'.repeat(4)}</div></div>
      <div class="lkd-row"><div class="lkd-card w12"><b></b>${'<span></span>'.repeat(6)}</div></div></div>
    <div class="lkd-lock"><div class="lkd-ic">🔒</div><p class="bk-pill">COMING SOON</p><h2>Member bank</h2>
      <p class="note">Soon you'll get your own code to share. Friends save on their first month, and you earn on every month they stay. Use it on your membership or cash it out.</p></div></div>`;
  const bankPage = () => {
  if (BANK_SOON) return bankSoon();
  let earn = '';
    const rf = me.referral;
    if (!rf) return '<p class="note">Your member bank opens once you have a membership.</p>';
    {
      const money = c => '$' + (c / 100).toFixed(2);
      const R = rf.rates, rerr = q.get('referror') && errors[q.get('referror')] ? `<p class="err">${errors[q.get('referror')]}</p>` : '';
      const how = `Friends who use your code get ${R.off}% off their first month. You earn ${R.first}% of their first payment, then ${R.later}% of every month they stay. Use it on your membership or withdraw it.`;
      if (!rf.code) {
        earn = `<div class="earn" id="earn"><h3>🎟️ Earn with your own code</h3><p class="note" style="margin:0">${how}</p>
          <form method="post" action="/api/referral"><input name="code" required minlength="3" maxlength="15" pattern="[A-Za-z0-9]{3,15}" placeholder="YOURNAME20" aria-label="Your code"><button class="btn" type="submit">Make my code</button></form>
          ${rerr}<p class="note">3 to 15 letters or numbers. It can't be changed later.</p></div>`;
      } else {
        const c = rf.code, B = rf.bank, link = location.origin + '/pricing/?code=' + encodeURIComponent(c.code);
        const day = t => new Date(t * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const up = B.upcoming.length ? `<ul class="blist">${B.upcoming.map(x => `<li><span>${money(x.amount)}</span><small>ready ${day(x.at)}</small></li>`).join('')}</ul>` : '<p class="note" style="margin:0">Nothing on hold right now.</p>';
        const hist = B.history.map(x => `<li><span>${x.kind === 'earned' ? '+' : '−'}${money(x.amount)}</span><small>${day(x.at)} · ${x.kind === 'earned' ? `${x.rate}% of a ${esc(x.code)} payment (${x.status === 'cleared' ? 'cleared' : 'on hold until ' + day(x.available_at)})` : x.kind === 'credit' ? 'used on your membership' : x.status === 'paid' ? 'withdrawn' : 'withdrawal requested'}</small></li>`).join('');
        earn = `<div class="earn" id="earn"><h3>🏦 Member bank</h3>
          <div class="code"><b>${esc(c.code)}</b><button type="button" class="btn ghost sm" data-copy="${esc(link)}">Copy share link</button><small class="note" style="margin:0">${c.referred} ${c.referred === 1 ? 'person' : 'people'} joined with your code</small></div>
          <div class="codeacts"><button type="button" class="linkbtn" id="chg">Change code</button> · <form method="post" action="/api/referral" id="delf" style="display:inline"><input type="hidden" name="action" value="delete"><button type="submit" class="linkbtn">Delete code</button></form></div>
          <form method="post" action="/api/referral" id="chgf" class="chg" hidden><input type="hidden" name="action" value="change"><input name="code" required minlength="3" maxlength="15" pattern="[A-Za-z0-9]{3,15}" placeholder="NEWCODE20" aria-label="New code"><button class="btn sm" type="submit">Save new code</button><small class="note">Your old code stops working right away.</small></form>
          ${c.active ? '' : '<p class="err" style="margin:0 0 8px">Your code is switched off. It works again when your membership is active.</p>'}
          ${c.demo ? '<p class="note" style="margin:0 0 8px">Sample data for preview. These numbers are not real.</p>' : ''}
          <div class="nums bank"><div class="ready"><small>Ready to use</small><b>${money(Math.max(0, B.available))}</b></div><div><small>On hold (${R.holdDays} days)</small><b>${money(B.onHold)}</b></div>
            <div><small>Earned all time</small><b>${money(B.earned)}</b></div><div><small>Used or withdrawn</small><b>${money(B.usedOnBill + B.withdrawn)}</b></div></div>
          ${B.requested ? `<p class="note" style="margin:0 0 8px">⏳ ${money(B.requested)} withdrawal on its way.</p>` : ''}
          ${B.available < 0 ? `<p class="note" style="margin:0 0 8px">A refunded payment took back ${money(-B.available)}. Your next earnings cover it first.</p>` : ''}
          <div class="bacts">
            <button type="button" class="btn" id="bcredit" ${B.available > 0 && p && p.tier ? '' : 'disabled'}>Use on my membership</button>
            <button type="button" class="btn ghost" id="bwd" ${B.available >= B.minWithdraw ? '' : 'disabled'}>Withdraw</button>
          </div>
          <form id="wdform" class="wd" hidden><label for="wm">Where should we send it?</label><input id="wm" maxlength="120" placeholder="PayPal: you@email.com  or  Cash App: $you" required><button class="btn" type="submit">Request ${money(Math.max(0, B.available))}</button></form>
          <p id="bmsg" class="note" hidden></p>
          <h4>Clearing soon</h4>${up}
          ${hist ? `<h4>History</h4><ul class="blist">${hist}</ul>` : ''}
          <p class="note" style="margin-top:12px">${how} Money stays on hold for ${R.holdDays} days after each payment in case of a refund, then it's ready to use on your membership or withdraw ($10 minimum).</p>
          <p class="note">When you post your code, say that you earn from it (for example "#ad" or "I get a cut if you join").</p></div>`;
      }
    }
    return earn;
  
  };

  // New RADAR alert -> a pop-up in the top right corner on every members page (J 2:31am ET 13 Dec).
  // First check only remembers the newest alert; after that each new one pops up (max 3 at once, none older than 15 min).
  const AKEY = 'oneind_alert_last';
  const toastBox = () => document.getElementById('atoasts') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'atoasts', className: 'atoasts' }));
  const toast = x => {
    const box = toastBox(), el = document.createElement('a'); el.href = '/members/digest/'; el.className = 'atoast ' + (x.dir || '');
    const tm = new Date(x.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    const lab = String(x.label || x.raw || '').replace(/[\u{1F7E2}\u{1F534}\u2B06\u2B07\uFE0F]/gu, '').trim();
    el.innerHTML = `<small>🚨 RADAR ALERT · ${tm}</small><div class="at-row"><span class="asym" style="--sc:${symColor(x.sym)}">${esc(x.sym)}</span><span class="adir">${x.dir === 'up' ? '▲' : x.dir === 'down' ? '▼' : '•'}</span><b>${esc(lab)}</b><span class="apx">${esc(x.price)}</span></div><button class="at-x" aria-label="Close">✕</button><i class="at-bar"></i>`;
    const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    el.querySelector('.at-x').onclick = e => { e.preventDefault(); e.stopPropagation(); bye(); };
    box.prepend(el); setTimeout(bye, 15000);
    while (box.children.length > 3) box.lastElementChild.remove();
  };
  const pollAlerts = async () => {
    let r; try { r = await (await fetch('/api/alerts', { credentials: 'same-origin' })).json(); } catch { return; }
    if (r.error || !r.alerts) { loadAlerts(r); return; }
    const newest = r.alerts.reduce((m, x) => x.at > m ? x.at : m, ''), last = localStorage.getItem(AKEY);
    if (last) r.alerts.filter(x => x.at > last && !alHidden().includes(symRoot(x.sym)) && Date.now() - new Date(x.at) < 15 * 60000).slice(0, 3).reverse().forEach(toast);
    if (newest && (!last || newest > last)) localStorage.setItem(AKEY, newest);
    loadAlerts(r);
  };
  if (A.tier >= 1) { pollAlerts(); setInterval(pollAlerts, 30000); }
  if (q.get('alerttest')) setTimeout(() => toast({ at: new Date().toISOString(), sym: 'ES', dir: 'down', label: 'FBO sweep', price: '7084.50' }), 1200);

  // ---- Live: the YouTube Live stream inside the Member Zone (J 4:33pm ET 13 Dec) ----
  // The player sits in one box on the page that never reloads: over its spot on the Live tab, or as a mini player
  // in the corner on the other tabs (J 4:41pm ET 13 Dec). Moving an iframe would restart the stream, so only the box moves.
  let FL = window.__mzFL && window.__mzFL.isConnected ? window.__mzFL : null; /* one player across tab switches: a page swap never leaves a second one playing in the corner (J 12:37am ET 17 Dec) */
  // one player for the whole Member Zone: docked over the Livestream slot or the Dashboard stream box, else the corner (J 2:19pm ET 14 Dec)
  const phonePlayer = matchMedia('(max-width:760px), (max-width:960px) and (pointer:coarse) and (orientation:landscape)');
  const floatPlayer = (v, slot, page = 'live') => {
    if (GUEST) return; // locked Member Zone: no player
    if (!FL) {
      FL = document.createElement('div'); FL.className = 'lvfloat'; FL.hidden = true;
      FL.innerHTML = '<div class="lvfbar"><span class="lvdot"><i></i>LIVE</span><button type="button" data-back title="Back to Live">⤢</button><button type="button" data-x title="Close">✕</button></div><div class="lvframe"></div>';
      document.body.append(FL); window.__mzFL = FL;
      FL.querySelector('[data-x]').onclick = () => { if (FL._pinned && document.body.dataset.page === 'home') { FL._pinned=false; FL._place(); FL._miniKey?.(); return; } FL._pinned=false; FL.querySelector('.lvframe').innerHTML = ''; FL.dataset.v = ''; FL.hidden = true; };
      FL.querySelector('[data-back]').onclick = () => { FL._pinned=false; if(document.body.dataset.page!=='home')document.querySelector('.subnav a[href="/members/"]')?.click(); FL._place(); FL._miniKey?.(); }; // the Dashboard is the live room now (J 6:24am ET 19 Dec)
      const place = () => {
        const sl = (FL._slots || {})[document.body.dataset.page], on = !!(sl && sl.isConnected && sl.offsetParent);
        if (phonePlayer.matches) FL._pinned = false;
        const miniOk = !phonePlayer.matches && (() => { try { return localStorage.getItem('oneind_live_mini') !== '0'; } catch { return true; } })();
        if (!FL.dataset.v) { FL.hidden = true; return; }
        if (document.body.classList.contains('mz-swap')) return; /* mid tab switch: stay put, never bump out to the corner and back */
        if (on && !FL._pinned) { const r = sl.getBoundingClientRect(), wide=document.body.classList.contains('stream-wide'); FL.className = 'lvfloat docked'; Object.assign(FL.style, { top: r.top + (wide?0:scrollY) + 'px', left: r.left + (wide?0:scrollX) + 'px', width: r.width + 'px', height: r.height + 'px' }); FL.hidden = false; }
        else if (miniOk || FL._pinned) { FL.className = 'lvfloat mini'; Object.assign(FL.style, { top: '', left: '', width: '', height: '' }); FL.hidden = false; }
        else { FL.querySelector('.lvframe').innerHTML = ''; FL.dataset.v = ''; FL.hidden = true; }
      };
      FL._place = place;
      addEventListener('resize', place); addEventListener('mtab', () => setTimeout(place, 0)); addEventListener('wgrelayout', place);
      if (window.ResizeObserver) FL._ro = new ResizeObserver(place);
    }
    FL._slots = { ...(FL._slots || {}), [page]: slot }; FL._ro && (FL._ro.disconnect(), Object.values(FL._slots).forEach(x => x.isConnected && FL._ro.observe(x)), FL._ro.observe(document.body));
    if (FL.dataset.v !== v) { FL.dataset.v = v;
      // plays by itself (J 2:21pm ET 14 Dec). Browsers only allow sound after a click on the page: before that it starts muted with a "Tap for sound" button.
      const loud = !navigator.userActivation || navigator.userActivation.hasBeenActive;
      FL.querySelector('.lvframe').innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(v)}?autoplay=1${loud ? '' : '&mute=1'}&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="Live stream" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>${loud ? '' : '<button type="button" class="lvsnd">🔊 Tap for sound</button>'}`;
      const sb = FL.querySelector('.lvsnd'); if (sb) sb.onclick = () => { const f = FL.querySelector('iframe'); ['unMute', 'playVideo'].forEach(fn => f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: [] }), '*')); sb.remove(); }; }
    FL._place();
  };
  // COUNTDOWN to the next stream time (J 7:04pm ET 17 Dec): shown on top of the player whenever our own stream isn't on.
  // Times come from the Admin Portal > Livestream schedule (/api/live → next).
  const OURS = L => !!(L && L.live && (L.source === 'youtube' || L.source === 'backup' || L.source === 'admin'));
  const cdLeft = n => { const ms = Date.parse(n.at) - Date.now(); if (n.on || ms <= 0) return 'any minute'; const t = Math.floor(ms / 1000), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), x = t % 60, p = v => String(v).padStart(2, '0'); return d ? `${d}d ${h}h ${p(m)}m` : h ? `${h}h ${p(m)}m ${p(x)}s` : `${p(m)}:${p(x)}`; };
  const cdWhen = n => new Date(n.at).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' ET';
  const cdTick = () => document.querySelectorAll('[data-cd]').forEach(e => { const t = e.querySelector('.lvcd-t'); if (t) t.textContent = cdLeft({ at: e.dataset.cd, on: e.dataset.on === '1' }); });
  const cdBar = n => n ? `<div class="lvcd" data-cd="${esc(n.at)}" data-on="${n.on ? 1 : 0}"><span class="lvcd-k">${n.on ? 'Starting soon' : 'Next live'}</span><b>${esc(n.name)}</b><span class="lvcd-w">${cdWhen(n)}</span><span class="lvcd-t">${cdLeft(n)}</span></div>` : '';
  if (!window.__cdT) window.__cdT = setInterval(() => cdTick(), 1000);
  // LIVESTREAM SETTINGS back on the Livestream page (J 8:04pm ET 17 Dec "put all the livestream settings back in livestream and make the studio button there too").
  // One panel, built once and moved back in after every redraw, so a half-typed change is never wiped by the minute refresh.
  // J 12:57am ET 18 Dec "the livestream to open studio should just have the button below": staff get one button under the stream; settings live in Admin Portal > Livestream
  // J 2:19am ET 18 Dec: the Studio link moved to the username menu, so nothing is added under the stream any more
  const keepSet = el => { if (el._set) { el._set.remove(); el._set = null; } };
  const liveTab = async el => {
    // OUR OWN LIVE ROOM (J 7:29pm ET 17 Dec): while the host is live from the Studio, it replaces the YouTube player here
    if (!GUEST) { let R = null; try { R = await (await fetch('/api/rtc', { credentials: 'same-origin' })).json(); } catch { /* YouTube as before */ }
      if (el._lr) { el._lr(); el._lr = null; }
      clearInterval(el._rt);
      if (R && R.live) { clearTimeout(el._t); if (FL && FL.dataset.v) { FL.querySelector('.lvframe').innerHTML = ''; FL.dataset.v = ''; FL.hidden = true; }
        try { const m = await import('/assets/liveroom.js?v=37'); el._lr = m.mount(el, R, () => { el._lr = null; if (document.body.dataset.page === 'live') liveTab(el); }); if (R.me && R.me.host) keepSet(el); return; } catch (e) { console.error(e); } }
      el._rt = setInterval(async () => { if (document.body.dataset.page !== 'live' || !el.isConnected) return; let n = null; try { n = await (await fetch('/api/rtc', { credentials: 'same-origin' })).json(); } catch { /* */ } if (n && n.live) liveTab(el); }, 15000); }
    let L; try { L = await (await fetch('/api/live', { credentials: 'same-origin' })).json(); } catch { L = { error: 'net' }; }
    if (L.error === 'tier') { const S = n => '<span></span>'.repeat(n);
      el.innerHTML = `<div class="lkd lkg"><div class="lkd-row"><div class="lkd-card w12"><h2 class="lkt">Livestream</h2>${S(1)}</div></div><div class="lkd-row"><div class="lkd-card w8"><h3 class="lkt">Live now: The Morning Breakdown</h3><div class="lkg-vid"></div></div><div class="lkd-card w4"><h3 class="lkt">Stream chat</h3>${S(9)}</div></div><div class="lkd-row"><div class="lkd-card w12"><h3 class="lkt">Past streams</h3><div class="lkg-thumbs"><i></i><i></i><i></i></div></div></div></div>`;
      lockIt(el.firstChild, 'Livestreams', 'Watch The Morning Breakdown and every live session right here with ALL-ACCESS.'); return; }
    if (L.error) { el.innerHTML = '<p class="note">The live stream didn\'t load. Refresh to try again.</p>'; return; }
    const host = location.hostname, v = L.video;
    // Livestream settings moved to the Admin Portal > Livestream tab (J 7:04pm ET 17 Dec)
    const admin = '';
    const cd = OURS(L) ? '' : cdBar(L.next);
    if (v) {
      const mini = (() => { try { return localStorage.getItem('oneind_live_mini') !== '0'; } catch { return true; } })();
      el.innerHTML = `<div class="lvx"><div class="lvhead"><span class="lvdot${L.live ? '' : ' soon'}"><i></i>${!L.live ? 'STARTING SOON' : OURS(L) ? 'LIVE NOW' : 'NOW PLAYING'}</span>
        <style>@media(max-width:760px),(max-width:960px) and (pointer:coarse) and (orientation:landscape){#mout .lvmini-opt{display:none!important}}</style><label class="lvmini-opt"><input type="checkbox"${mini ? ' checked' : ''}> Keep playing in the corner on other tabs</label>
        <a class="note" href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Open on YouTube ↗</a></div>
        ${cd}<div class="lvgrid lvgc${(() => { try { return localStorage.getItem('oneind_live_chatc') === '1' ? ' nochat' : ''; } catch { return ''; } })()}"><div class="lvplayer lvslot"></div><aside class="lvchat"><div class="lvch"><button type="button" class="lvcc" title="Hide or show the stream chat" aria-label="Hide or show the stream chat"><span>⇥</span></button><b>Stream chat</b><span class="hmsp"></span><a href="https://www.youtube.com/live_chat?is_popout=1&amp;v=${encodeURIComponent(v)}" target="_blank" rel="noopener">Pop out ↗</a></div><iframe src="https://www.youtube.com/live_chat?v=${encodeURIComponent(v)}&amp;embed_domain=${encodeURIComponent(host)}&amp;dark_theme=1" title="YouTube live chat" loading="lazy"></iframe></aside></div>${admin}</div>`; /* YouTube chat back on the right, in our frame (J 9:34pm ET 16 Dec; SUPERSEDES "no YouTube chat" 2:15pm ET 14 Dec) */
      floatPlayer(v, el.querySelector('.lvslot')); if (L.admin) keepSet(el);
      { const g = el.querySelector('.lvgc'), cb = el.querySelector('.lvcc'); if (g && cb) cb.onclick = () => { const on = !g.classList.contains('nochat'); g.classList.toggle('nochat', on); try { localStorage.setItem('oneind_live_chatc', on ? '1' : '0'); } catch { /* private */ } requestAnimationFrame(() => dispatchEvent(new Event('resize'))); }; } /* collapse the live chat (J 12:27am ET 17 Dec) */
      el.querySelector('.lvmini-opt input').onchange = e => { try { localStorage.setItem('oneind_live_mini', e.target.checked ? '1' : '0'); } catch { /* private */ } };
      // a new stream (or the admin's "Show this" link) switches in by itself: check again every minute
      const recheck = async () => { if (document.body.dataset.page !== 'live') { el._t = setTimeout(recheck, 60000); return; } let n; try { n = await (await fetch('/api/live', { credentials: 'same-origin' })).json(); } catch { n = null; } if (n && !n.error && (n.video !== v || OURS(n) !== OURS(L) || (n.next && n.next.at + n.next.on) !== (L.next && L.next.at + L.next.on))) liveTab(el); else el._t = setTimeout(recheck, 60000); };
      clearTimeout(el._t); el._t = setTimeout(recheck, 60000);
    } else {
      if (FL && FL.dataset.v) { FL.querySelector('.lvframe').innerHTML = ''; FL.dataset.v = ''; FL.hidden = true; }
      el.innerHTML = `<div class="lvx"><div class="lvoff"><span class="lvdot off"><i></i>OFFLINE</span><h2>No stream right now</h2>
        ${cd || '<p class="note">This page switches on by itself when a stream starts.</p>'}
        <a class="btn ghost" href="https://www.youtube.com/channel/${L.channel}/streams" target="_blank" rel="noopener">Past streams on YouTube</a></div>${admin}</div>`;
      if (L.admin) keepSet(el);
      clearTimeout(el._t); el._t = setTimeout(() => { if (document.body.dataset.page === 'live') liveTab(el); }, 60000);
    }
  };
  // Home dashboard (J 9:26am ET 14 Dec: "make it simple": tomorrow's plan, live alerts, channels, live).
  // Welcome back + the bull only show here; the other tabs start right at the top.
  const LOCKI = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>';
  const bold = t => esc(String(t || '')).replace(/&lt;(\/?)b&gt;/g, '<$1b>');
  // J's own layout (sketch 11:26am ET 14 Dec): quote + today's economic news on top; Discord channels | live alerts |
  // stream over the day's game plan; live news (FinancialJuice, #live-newsfeed) along the bottom with an on/off switch.
  const NEWS_CH = '1578239232860749904';
  const homeTab = el => {
    const t2 = A.tier >= 2 || u.admin;
    const lockBody = what => `<a class="hmlock" href="/pricing/">${LOCKI}<b>ALL-ACCESS only</b><span>${what}</span><em>Upgrade ›</em></a>`;
    const newsMode = (() => { try { return localStorage.getItem('oneind_home_newsmode') === 'eco' ? 'eco' : 'live'; } catch { return 'live'; } })();
    el.innerHTML = `<div class="hxz" role="group" aria-label="Dashboard zoom"><button type="button" data-z="-" aria-label="Smaller">−</button><b id="hxzv">100%</b><button type="button" data-z="+" aria-label="Bigger">+</button><button type="button" data-z="fit" title="Shrink the whole dashboard onto one screen">Fit</button><button type="button" data-z="1" title="Back to our default dashboard: size and box layout">Reset</button><i class="hxzsep"></i><button type="button" data-z="edit" title="Move and resize the boxes">✥ Edit layout</button><i class="hxzsep"></i><span class="hxtpl"><button type="button" id="hxtsel" aria-expanded="false" aria-controls="hx-templates" popovertarget="hx-templates">Default ▾</button><span id="hx-templates" popover="auto" role="group" aria-label="Dashboard templates"></span><button type="button" data-z="tsave" title="Save this layout and size as a template">Save template</button></span><span class="hxtname" hidden><input maxlength="30" placeholder="Template name" aria-label="Template name"><button type="button" data-z="tok">Save</button><button type="button" data-z="tno" aria-label="Cancel">✕</button></span></div><div class="hx">
      <div class="hx-head"><h2 class="hx-ttl">#1DASHBOARD</h2><span class="hxfbs"><button type="button" class="hxfb hxfb1 hxfb2" title="Dashboard fills this browser window only, your other windows stay where they are (Esc to leave)">▣ Fill window</button><button type="button" class="hxfb hxfb1" title="Dashboard takes over the whole screen (Esc to leave)">⛶ Full screen</button></span></div><div class="hx-top">
      </div>
      <div class="hx-mid">
        <div data-b="chat" class="hx-chat${t2 ? ' hx-chsw' : ''}">${t2 ? '<div id="hxTheaterVoice"></div><div class="hxseg hxcsw" role="tablist" aria-label="Chat"><button type="button" data-c="dc" role="tab">Discord</button><button type="button" data-c="live" role="tab">Stream chat</button></div>' : ''}<div id="hxchat"></div><div id="hxlc" hidden></div></div>
          <div data-b="news" class="hmc hx-news" data-mode="${newsMode}"><div class="hxseg" role="tablist"><button type="button" data-m="live" role="tab">Live news</button><button type="button" data-m="eco" role="tab">Economic news</button></div><div class="hxcd" id="hxcd" hidden></div><div class="hxpane" data-p="live"><ul id="hxnews"><li class="note">Loading…</li></ul></div><div class="hxpane" data-p="eco"><small class="hxsrc" id="hxecoday"></small><div id="hxeco">${t2 ? '<p class="note">Loading…</p>' : lockBody('The day\'s data releases and events.')}</div></div></div>
          <div data-b="alerts" class="hmc alerts hx-al"><div class="hmh"><b>Live alerts</b></div><ul class="halist"><li class="note">Loading…</li></ul></div>
        <div data-b="voice" class="hmc hx-vcp"><div class="hmh"><b>Voice room</b><span class="hmsp"></span><small class="vcp-n"></small></div><div id="hxvcp">${t2 ? '<p class="note">Loading…</p>' : lockBody('Talk live with the traders in the room.')}</div></div>
        <div data-b="quote" class="hmc hx-qx"><div class="hmh"><b>Daily quote</b></div><div class="hx-q"><p id="hxq">&nbsp;</p><em id="hxqt"></em></div></div>
        <div data-b="stream" class="hmc hx-lv"><div class="hmh"><b>Livestream</b><span class="hmsp"></span><small id="hxlvs"></small></div><div id="hxlv">${t2 ? '<div class="hxvid off"><span>Checking…</span></div>' : lockBody('Live streams with the team.')}</div></div>
        <div data-b="bull" class="hmc hx-bull" aria-hidden="true"></div><div data-b="plan" class="hmc hx-gp"><div class="hmh"><b id="hxgpt">Game plan</b><span class="hmsp"></span><div class="hmseg sm hxpm" role="tablist" aria-label="Game plan view"><button type="button" data-v="plan">Game plan</button><button type="button" data-v="live">Live</button></div>${t2 ? '' : '<a class="hmgo" href="/pricing/">Upgrade ›</a>'}</div><div id="hxgp">${t2 ? '<p class="note">Loading…</p>' : lockBody('The daily game plan, levels and charts.')}</div><div id="hxgplive"><div class="hxgpl"><b>Live chart</b><span>Loading the chart…</span></div></div></div>
        <div data-b="gauge" class="hmc hx-ga"><div class="hmh"><div class="hmseg sm hxhg" role="tablist" aria-label="Show"><button type="button" data-g="heat">Heatmap</button><button type="button" data-g="gauge">Gauges</button></div><b>Momentum</b><span class="hmsp"></span><div class="hmseg sm" data-k="iv"><button type="button" data-v="1m">1m</button><button type="button" data-v="5m">5m</button><button type="button" data-v="15m">15m</button><button type="button" data-v="1h">1H</button><button type="button" data-v="1D">1D</button></div></div><div id="hxga" class="hxga"></div></div>
        <div data-b="heat" class="hmc hx-hm"><div class="hmh"><div class="hmseg sm hxhg" role="tablist" aria-label="Show"><button type="button" data-g="heat">Heatmap</button><button type="button" data-g="gauge">Gauges</button></div><b>Market heatmap</b><span class="hmsp"></span><button type="button" class="hmlk" aria-pressed="true" title="Locked. Click to unlock and zoom or hover the map">🔒</button><select class="hxhmsel" aria-label="Heatmap market"><option value="SPX500">S&amp;P 500</option><option value="NASDAQ100">Nasdaq 100</option><option value="DJDJI">Dow 30</option><option value="ALL3">All three</option></select></div><div id="hxhm" class="hxhm locked"></div></div>
      </div>
    </div>`;
    el.addEventListener('click', e => { const a = e.target.closest('a[data-go]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (show(new URL(a.href).pathname, true)) { e.preventDefault(); scrollTo(0, 0); } });
    // Zoom (J 11:41am 14 Dec): make the whole dashboard bigger or smaller; the boxes re-flow to the new size. Fit = one screen.
    // the bull lives top right of the dashboard, the size buttons sit beside it at the bottom of that row (J 11:53am 14 Dec)
    { const top = el.querySelector('.hx-top'), bull = document.querySelector('.pagehead>.dbull'); if (bull) { top.append(bull); const bb = el.querySelector('[data-b=bull]'); if (bb && !bb.querySelector('.dbull')) bb.append(bull.cloneNode(true)); } const bot = document.createElement('div'); bot.className = 'hx-bot'; bot.append(el.querySelector('.hxz')); const head = el.querySelector('.hx-head');
      head.insertBefore(bot, head.querySelector('.hxfbs'));
      head.classList.add('dashboard-tools');
      if (!document.getElementById('dashboard-tools-style')) {
        const style = document.createElement('style');
        style.id = 'dashboard-tools-style';
        style.textContent = `
@media (min-width:1101px), (min-width:900px) and (max-aspect-ratio:20/23) {
  html body.tabs-h:not(.hxfull) #mout .hx .hx-head.dashboard-tools,
  html body.tabs-h:not(.hxfull) .hx .hx-head.dashboard-tools {
    order:1; height:auto!important; min-height:0; margin:4px 0 0!important; padding:9px 12px;
    display:flex; align-items:center!important; justify-content:space-between!important;
    flex-wrap:wrap; gap:8px; zoom:calc(1 / var(--z,1));
    border:1px solid #2c4039; border-radius:15px;
    background:linear-gradient(110deg,#121b19,#101415 60%); box-shadow:0 6px 24px #0005;
  }
  .hx:has(>.dashboard-tools)>.tv-dash {order:2}
  .dashboard-tools .hx-bot {margin:0;min-width:0}
  .dashboard-tools .hx-bot>.hxz {zoom:1;flex-wrap:wrap;justify-content:flex-start;gap:6px}
  html body.tabs-h:not(#_):not(#_) .hx .dashboard-tools>.hxfbs {
    position:static; align-self:center; align-items:center; margin:0 0 0 auto; gap:6px;
  }
  html body.tabs-h:not(#_) .hx .dashboard-tools :is(button,select){
    height:36px; padding:0 11px!important; font:600 12px Inter,system-ui!important;
    background:#171e20!important; border:1px solid #303b3b!important; border-radius:9px!important; color:#e6eeed;
  }
  html body.tabs-h:not(#_) .hx .dashboard-tools button:is(:hover,.on,:focus-visible){background:#172c20!important;border-color:#70f794!important;color:#91ff93}
  html body.tabs-h:not(#_) .hx .dashboard-tools button[data-z=tsave],html body.tabs-h:not(#_) .hx .dashboard-tools button[data-z=tok]{background:linear-gradient(105deg,#8bff3e,#29eac2)!important;color:#04100a!important;font-weight:800!important}
  .dashboard-tools #hxzv{color:#90ff77;font:700 14px monospace}
  .dashboard-tools .hxzsep{background:#34403e}
  .dashboard-tools #hxtsel{min-width:125px;max-width:190px;white-space:pre;text-overflow:ellipsis;overflow:hidden}
  #hx-templates{zoom:1;position:fixed;inset:auto;margin:0;width:min(292px,94vw);box-sizing:border-box;overflow:auto;background:#0c1213;color:white;border:1px solid #375346;border-radius:14px;padding:6px;box-shadow:0 12px 36px #000a}
  #hx-templates>div{display:flex;align-items:center;gap:4px;margin:2px 0}
  #hx-templates small{display:block;font:600 11px/1.4 Inter,system-ui;color:#a9bdb4;padding:7px;overflow-wrap:anywhere}
  #hx-templates>small{letter-spacing:1px;border-top:1px solid #293833;margin-top:5px}
  #hx-templates button{cursor:pointer;flex:1;text-align:left;overflow-wrap:anywhere;white-space:normal;height:auto;min-height:36px;background:transparent!important;border:1px solid transparent!important;color:#eef6f1;padding:7px!important}
  #hx-templates button[aria-pressed=true],#hx-templates button:hover{background:#173123!important;color:#90ff89}
  #hx-templates button:disabled{opacity:.6}
  #hx-templates .hx-trash,#hx-templates .hx-remove{flex:none;display:grid;place-items:center;min-width:36px;color:#ffa39b}
  #hx-templates .hx-trash:hover,#hx-templates .hx-remove:hover{background:#482528!important;color:#ffbbb6}
}`;
        document.head.append(style);
      } }
    // the game plan lives INSIDE the stream box now: one big box with a Livestream / Game plan switch (J's drawing, 6:02am ET 19 Dec)
    const WQ = '(min-width:1101px),(min-width:900px) and (max-aspect-ratio:20/23)'; // the free grid: desktops, and tall screens from 900px wide
    const hx = el.querySelector('.hx'), ZK = 'oneind_home_zoom', zclamp = v => Math.min(1.4, Math.max(.45, Math.round(v * 100) / 100));
    const zset = (v, save) => { v = zclamp(v); hx.style.zoom = v === 1 ? '' : v; el.querySelector('#hxzv').textContent = Math.round(v * 100) + '%'; hx.dataset.z = v; hx.style.setProperty('--z', v);
      if (save) try { localStorage.setItem(ZK, v); } catch { /* private */ } dispatchEvent(new Event('resize')); };
    // Free layout (J 11:55am 14 Dec): every box sits on a 24-column grid of short rows; in Edit mode drag a box to move it, drag its corner to resize.
    // A box that gets in the way is pushed down. Saved per browser. Desktop only (phones keep the stacked order).
    const mid = el.querySelector('.hx-mid'), LK = 'oneind_home_layout_v1', COLS = 24, RH0 = 34, MINW = 4, MINH = 5;
    // Default 1 = J's own saved template "YEP" (5:04pm ET 14 Dec): stream over game plan left, Momentum strip top right, chat middle,
    // Live alerts | news on the right with the heatmap under them. Opens at 70% (as saved). Defaults 2 and 3 were removed (J).
    // J 9:27pm ET 16 Dec: Live alerts = the smallest box (3 of 24 wide), news takes the space
    // J's drawing (6:02am ET 19 Dec) REPLACES the above: alerts, news, daily quote down the left; gauges, the big Livestream / Game plan box and
    // the heat map in the middle; the voice room (Join, volume, Mute, everyone's picture) over a tall Discord / Live chat box on the right
    // J 6:16am ET 19 Dec: narrower sides, the stream up top in the middle and sized to its picture, the gauges short and on top of the heat map
    const DEF = { quote: [0, 0, 3, 3], alerts: [0, 3, 3, 14], news: [0, 17, 3, 20], stream: [3, 0, 16, 25], gauge: [3, 25, 7, 12], heat: [10, 25, 9, 12], voice: [19, 0, 5, 7], chat: [19, 7, 5, 18], plan: [19, 25, 5, 12] }; // J 6:31am ET 19 Dec: game plan its own box, bottom right under the chat // J 6:28am: chat + voice a little narrower // J 6:26am ET 19 Dec: the small bull top right shows only in Full screen / Fill window (fitFullAll gives it 2 columns of the voice box); 6:24am: quote top left, gauges | heat map side by side under the stream // J 9:35pm ET 16 Dec: chat on the far right // J 3:44am ET 16 Dec: heat map lower and shorter, Live alerts + news longer
    // VERTICAL SCREENS (J 11:40am ET 15 Dec "redesign it on vertical"): a screen taller than it is wide (a monitor turned on its side, 900px+ wide)
    // gets its own default: Momentum strip across the top, stream with live alerts beside it, chat | game plan under them,
    // then news | heat map. portFit() below sizes it to the screen. A template saved on a tall screen is only used on tall screens
    // (and a wide one only on wide screens); the other kind of screen shows its own default.
    const DEFP = { stream: [0, 0, 24, 25], alerts: [0, 25, 6, 20], news: [6, 25, 8, 20], gauge: [0, 45, 14, 6], plan: [0, 51, 14, 16], voice: [14, 25, 10, 7], chat: [14, 32, 10, 25], heat: [14, 57, 10, 10] }; // J's 4th vertical drawing 7:24am ET 19 Dec: stream full width; alerts | news | voice over chat; gauges + game plan under alerts/news; heatmap bottom right
    const ALW = 222; // px the live alerts rows need (ticker, arrow, label, price)
    const PORT = () => innerWidth >= 900 && innerHeight >= innerWidth * 1.15;
    const BUILT = {};
    const LY = { it: {}, rh: RH0 };
    const lyDefault = (D = PORT() ? DEFP : DEF) => { LY.it = {}; for (const k in D) { const [x, y, w, h] = D[k]; LY.it[k] = { x, y, w, h }; } LY.rh = RH0; };
    lyDefault();
    // (J 1:51pm ET 14 Dec) the saved layout now comes from the member's active template, or our default; unsaved moves don't carry over
    const lyRows = () => Math.max(...Object.values(LY.it).map(q => q.y + q.h));
    let lySave = () => {}; // set below: marks the template as edited
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const push = (k, done) => { const a = LY.it[k]; done.add(k); Object.keys(LY.it).filter(o => !done.has(o) && hit(a, LY.it[o])).sort((p, q) => LY.it[p].y - LY.it[q].y).forEach(o => { LY.it[o].y = a.y + a.h; push(o, new Set(done)); }); };
    const gpFit = () => { const bx = el.querySelector('#hxgp'), zc = bx && bx.querySelector('.zc'), sv = zc && zc.querySelector('svg'); if (!sv || !matchMedia(WQ).matches) return;
      const kids = [...bx.children], ext = () => { const v = kids.filter(k => k.offsetParent); return v.length ? v[v.length - 1].offsetTop + v[v.length - 1].offsetHeight - v[0].offsetTop : 0; };
      bx.classList.remove('tight'); let want = bx.clientHeight - (ext() - sv.clientHeight) - 2;
      if (want < 170) { bx.classList.add('tight'); want = bx.clientHeight - (ext() - sv.clientHeight) - 2; }   // short box: drop the legend rows, keep the chart
      if (Math.abs(want - sv.clientHeight) > 3) zc.dispatchEvent(new CustomEvent('zsize', { detail: Math.max(110, want) })); };
    let fitT = 0, dragging = false;
    const lyApply = () => { mid.style.setProperty('--rh', LY.rh + 'px'); mid.querySelectorAll('[data-b]').forEach(b => { const q = LY.it[b.dataset.b]; if (!q) return; b.style.setProperty('--x', q.x); b.style.setProperty('--y', q.y); b.style.setProperty('--w', q.w); b.style.setProperty('--h', q.h); });
      clearTimeout(fitT); fitT = setTimeout(() => { if (dragging) return; gpFit(); setTimeout(gpFit, 60); }, 40); };
    mid.querySelectorAll('[data-b]').forEach(b => b.insertAdjacentHTML('beforeend', '<div class="hxh" aria-hidden="true"><span>✥ Drag to move</span><i class="hxr" title="Drag to resize"></i></div>'));
    lyApply(); addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(gpFit, 120); });
    // Drag & drop v2 (J 3:23pm ET 14 Dec "a little clunky"): the box follows the mouse smoothly, a dashed outline shows where it will land,
    // the other boxes slide out of the way (and back up into gaps), and the work only happens once per frame.
    const compact = () => { const ks = Object.keys(LY.it).sort((a, b) => LY.it[a].y - LY.it[b].y || LY.it[a].x - LY.it[b].x);
      ks.forEach(k => { const q = LY.it[k]; while (q.y > 0) { q.y--; if (ks.some(o => o !== k && hit(q, LY.it[o]))) { q.y++; break; } } }); };
    const flip = (skip, fn) => { const z = +hx.dataset.z || 1, before = new Map();
      mid.querySelectorAll('[data-b]').forEach(b => { if (b !== skip) before.set(b, b.getBoundingClientRect()); });
      fn();
      before.forEach((r, b) => { const n = b.getBoundingClientRect(), dx = (r.left - n.left) / z, dy = (r.top - n.top) / z; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        b.style.transition = 'none'; b.style.transform = `translate(${dx}px,${dy}px)`; void b.offsetWidth; b.style.transition = 'transform .2s cubic-bezier(.2,.7,.3,1)'; b.style.transform = '';
        clearTimeout(b._ft); b._ft = setTimeout(() => { b.style.transition = ''; }, 260); }); };
    mid.addEventListener('pointerdown', e => { const h = e.target.closest('.hxh'); if (!h || !hx.classList.contains('edit') || e.button) return; e.preventDefault();
      const box = h.parentNode, k = box.dataset.b, rs = !!e.target.closest('.hxr'), z = +hx.dataset.z || 1, cw = mid.clientWidth / COLS, snap = JSON.stringify(LY.it), o = { ...LY.it[k] }, sx = e.clientX, sy = e.clientY + scrollY;
      h.setPointerCapture(e.pointerId); box.classList.add('moving'); dragging = true;
      const ph = document.createElement('div'); ph.className = 'hxph'; mid.append(ph);
      const vars = (el2, q) => { el2.style.setProperty('--x', q.x); el2.style.setProperty('--y', q.y); el2.style.setProperty('--w', q.w); el2.style.setProperty('--h', q.h); };
      vars(ph, o);
      let ev = e, raf = 0, key = JSON.stringify(o);
      const follow = () => { if (FL && FL._place) FL._place(); };
      const frame = () => { raf = 0;
        // near the top/bottom of the window the page scrolls by itself, so a box can go anywhere on a long dashboard
        const edge = ev.clientY < 90 ? -1 : ev.clientY > innerHeight - 70 ? 1 : 0; if (edge) { scrollBy(0, edge * 14); raf = requestAnimationFrame(frame); }
        const px = (ev.clientX - sx) / z, py = (ev.clientY + scrollY - sy) / z;
        if (rs) { box.style.width = Math.max(MINW * cw - 16, o.w * cw - 16 + px) + 'px'; box.style.height = Math.max(MINH * LY.rh - 16, o.h * LY.rh - 16 + py) + 'px'; }
        else box.style.transform = `translate(${px}px,${py}px)`;
        const q = { ...o }, dx = Math.round(px / cw), dy = Math.round(py / LY.rh);
        if (rs) { q.w = Math.max(MINW, Math.min(COLS - o.x, o.w + dx)); q.h = Math.max(MINH, o.h + dy); } else { q.x = Math.max(0, Math.min(COLS - o.w, o.x + dx)); q.y = Math.max(0, o.y + dy); }
        const nk = JSON.stringify(q); if (nk !== key) { key = nk;
          flip(box, () => { LY.it = JSON.parse(snap); LY.it[k] = q; push(k, new Set()); compact(); lyApply(); vars(box, o); vars(ph, LY.it[k]); }); }
        follow(); };
      const mv = ev2 => { ev = ev2; if (!raf) raf = requestAnimationFrame(frame); };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); cancelAnimationFrame(raf);
        dragging = false; ph.remove(); box.classList.remove('moving');
        flip(null, () => { box.style.transform = ''; box.style.width = ''; box.style.height = ''; lyApply(); });
        const t0 = performance.now(), tick = () => { follow(); if (performance.now() - t0 < 320) requestAnimationFrame(tick); }; tick();
        lySave(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); });
    // Fit = keep your layout, shorten the rows until the whole dashboard is on one screen
    const zfitNow = () => { const z = +hx.dataset.z || 1, r = mid.getBoundingClientRect(), room = (innerHeight - (r.top + scrollY) - 10) / z; LY.rh = Math.max(10, Math.min(60, Math.floor(room / lyRows()))); lyApply(); lySave(); };
    // TEMPLATES (J 1:51pm ET 14 Dec): save the layout + size as a named template, pick one from the dropdown. The picked template
    // (or our Default) is what the member sees next time, on any device (saved on the account via /api/prefs; this browser keeps a copy).
    const TPK = 'oneind_dash_tpl', sel = el.querySelector('#hxtsel'), tplBox = el.querySelector('.hxtpl'), nameBox = el.querySelector('.hxtname'), nameIn = nameBox.querySelector('input'), menu = el.querySelector('#hx-templates');
    let TP = { active: null, templates: {} }, dirty = false;
    try { const c = JSON.parse(localStorage.getItem(TPK) || 'null'); if (c && c.templates) TP = c; } catch { /* none */ }
    if (TP.active && TP.active.startsWith('__')) TP.active = null; // the old built-in Default 2 / 3 are gone
    const tpMig = t => { if (t && !t.v20) { t.v19 = t.v20 = 1; const a = t.active && t.templates && t.templates[t.active]; if (a && !(a.it && a.it.voice && a.it.plan)) t.active = null; return true; } return false; }; // J's new layout (19 Dec): show it once to everyone
    const tplUi = () => {
      const names = Object.keys(TP.templates);
      const active = names.includes(TP.active) ? TP.active : '';
      const incompatible = active && !!TP.templates[active].p !== PORT();
      sel.textContent = (incompatible ? 'Default' : active || 'Default') + (dirty ? ' (edited)' : '') + '  ▾';
      sel.title = sel.textContent;
      menu.replaceChildren();
      function row(name) {
        const line = document.createElement('div'), pick = document.createElement('button');
        const mismatch = name && !!TP.templates[name].p !== PORT();
        pick.type = 'button'; pick.textContent = (name || 'Default') + (mismatch ? (PORT() ? ' (wide screens only)' : ' (tall screens only)') : '');
        pick.disabled = !!mismatch;
        pick.setAttribute('aria-pressed', String((incompatible ? '' : active) === name));
        pick.onclick = () => { menu.hidePopover(); TP.active = name || null; tplApply(); tplPut(); sel.focus({preventScroll:true}); };
        line.append(pick);
        if (name) {
          const trash = document.createElement('button'); trash.type = 'button'; trash.className = 'hx-trash';
          trash.title = 'Delete ' + name; trash.setAttribute('aria-label',trash.title);
          trash.innerHTML = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>';
          trash.onclick = () => {
            const cancel = document.createElement('button'), remove = document.createElement('button');
            cancel.type = remove.type = 'button'; cancel.textContent = 'Cancel'; remove.textContent = 'Delete'; remove.className = 'hx-remove';
            const label = document.createElement('small'); label.textContent = 'Delete “' + name + '”?';
            line.replaceChildren(label,cancel,remove); cancel.focus();
            cancel.onclick = () => { line.replaceChildren(pick,trash); trash.focus(); };
            remove.onclick = () => {
              menu.hidePopover(); delete TP.templates[name];
              if (TP.active === name) { TP.active = null; tplApply(); } else tplUi();
              tplPut(); sel.focus({preventScroll:true});
            };
          };
          line.append(trash);
        }
        menu.append(line);
      }
      row('');
      if (names.length) { const label = document.createElement('small'); label.textContent = 'MY TEMPLATES'; menu.append(label); names.forEach(row); }
    };
    menu.addEventListener('beforetoggle', e => {
      if(e.newState !== 'open') return;
      tplUi();
      const r = sel.getBoundingClientRect(), above = r.top > innerHeight - r.bottom;
      Object.assign(menu.style,{left:Math.max(8, Math.min(innerWidth-300,r.left))+'px', top:above?'auto':(r.bottom+6)+'px',bottom:above?(innerHeight-r.top+6)+'px':'auto',maxHeight:Math.min(370,Math.max(r.top,innerHeight-r.bottom)-16)+'px'});
    });
    menu.addEventListener('toggle',()=>sel.setAttribute('aria-expanded',String(menu.matches(':popover-open'))));
    const markDirty = () => { if (!dirty) { dirty = true; tplUi(); } };
    lySave = markDirty;
    let usingT = false, wasPort = PORT();
    const tplApply = () => { const t0 = TP.active && !BUILT[TP.active] && TP.templates[TP.active], t = t0 && !!t0.p === PORT() ? t0 : null; usingT = !!t; wasPort = PORT();
      if (t) { lyDefault(); const miss = []; for (const k in DEF) { const q = t.it[k]; if (!q) miss.push(k); else LY.it[k] = { x: Math.max(0, Math.min(COLS - MINW, q.x)), y: Math.max(0, q.y), w: Math.max(MINW, Math.min(COLS, q.w)), h: Math.max(MINH, q.h) }; } // a box added after the template was saved (the heatmap) goes full width under everything
        miss.forEach(k => { const bot = Math.max(0, ...Object.keys(LY.it).filter(o => !miss.includes(o)).map(o => LY.it[o].y + LY.it[o].h)); LY.it[k] = { x: 0, y: bot, w: COLS, h: DEF[k][3] }; });
        LY.rh = t.rh || RH0; }
      else if (BUILT[TP.active]) lyDefault(BUILT[TP.active]);
      else { if (!t0) TP.active = null; lyDefault(); }
      autoZ = !t; dirty = false; zset(matchMedia(WQ).matches ? (t ? (t.z || 1) : zAuto()) : 1); lyApply(); tplUi(); if (!t) { requestAnimationFrame(() => autoFit()); setTimeout(autoFit, 700); } };
    // Default 1 scales itself to the screen (J 6:46pm ET 14 Dec): J's "YEP" layout was set at 70% on a ~1470px Mac window, so the zoom is the
    // dashboard's width over that same logical width; every screen sees the same picture, just bigger or smaller. A saved template keeps its own zoom.
    // Pressing the zoom buttons turns auto off until the page is reloaded or Default 1 is picked again.
    let autoZ = true, W0 = 0; const zAuto = () => zclamp(el.clientWidth / (PORT() ? 1400 : (W0 || 2350)));
    // SCREEN FIT (J 2:17am ET 15 Dec "fit to your computer screen the best it can, keeping the integrity of the info"): Default 1 also
    // stretches or squeezes its ROW height so the whole dashboard lands on one screen. Rows never go under 62% or over 150% of normal,
    // so text and charts stay readable; a screen too short for that just scrolls. A saved template keeps its own rows.
    const autoFit = () => { if(hx.classList.contains('wide-show'))return; hx.classList.toggle('port', PORT()); document.body.classList.toggle('hxport', PORT() && document.body.dataset.page === 'home'); if (PORT() !== wasPort && !hx.classList.contains('edit') && !document.body.classList.contains('hxfull')) { tplApply(); return; }
      if (!autoZ || usingT || document.body.classList.contains('hxfull') || !matchMedia(WQ).matches || hx.classList.contains('edit') || !el.offsetWidth) return;
      const z = zAuto(); if (Math.abs(z - (+hx.dataset.z || 1)) > .01) zset(z); lyDefault();
      if (PORT()) { const itp = {}; for (const k in DEFP) { const [x, y, w, h] = DEFP[k]; itp[k] = { x, y, w, h }; } { const cw = mid.clientWidth / 24, n = Math.max(3, Math.min(6, Math.ceil(ALW / cw))); if (itp.alerts && itp.news && cw && itp.news.x === itp.alerts.x + itp.alerts.w) { const e = itp.news.x + itp.news.w; itp.alerts.w = n; itp.news.x = itp.alerts.x + n; itp.news.w = e - itp.news.x; } } // J 6:54am: alerts only as wide as the text const gb0 = mid.querySelector('[data-b=gauge]'); if (gb0) gb0.style.removeProperty('--gk');
        fitting = true; fitCore(itp, innerHeight - (mid.getBoundingClientRect().top + scrollY) - 14, z, 1700);
        fitting = false; portFix(); // alerts only as tall as the stream (J 7:09am); the row under it starts right below
        { const q = LY.it.quote, h = LY.it.heat; if (q && h && q.x === h.x && q.y === h.y + h.h) { const end = q.y + q.h, n = Math.min(q.h, Math.ceil(56 / LY.rh)); q.h = n; q.y = end - n; h.h = q.y - h.y; lyApply(); } } return; } // vertical: the quote stays a thin strip, the heat map takes the rest
      const top = mid.getBoundingClientRect().top + scrollY, room = (innerHeight - top - 14) / z;
      const fitRows = () => { LY.rh = Math.max(Math.round(RH0 * .62), Math.min(Math.round(RH0 * 1.5), Math.floor(room / lyRows() * 10) / 10)); lyApply(); };
      // every column ends level: the last box of a column runs down to the bottom of the layout (J 3:43am ET 16 Dec: the game plan stopped short when the gauges pushed the other columns down)
      const level = () => { const R = lyRows(); let ch = false; for (const k in LY.it) { const q = LY.it[k]; if (q.y + q.h >= R) continue;
        if (!Object.keys(LY.it).some(o => o !== k && LY.it[o].y >= q.y + q.h && LY.it[o].x < q.x + q.w && q.x < LY.it[o].x + LY.it[o].w)) { q.h = R - q.y; ch = true; } } if (ch) lyApply(); };
      fitRows();
      // the Momentum gauges are a fixed picture: draw them a little smaller (down to 80%); if they still don't fit, that box gets more rows
      // (the boxes under it move down) and the rows are fitted again, so nothing is ever cut off
      const gb = mid.querySelector('[data-b=gauge]'), ga2 = gb && gb.querySelector('.hxga'), g = LY.it.gauge; if (!ga2 || !g) { level(); pinQuote(); return; } gb.style.removeProperty('--gk');
      const over = () => ga2.scrollHeight > ga2.clientHeight + 1;
      for (let n = 0; n < 5 && over(); n++) {
        let k = .66; for (let i = 0; i < 4 && over(); i++) { k = Math.max(.56, k * ga2.clientHeight / ga2.scrollHeight - .01); gb.style.setProperty('--gk', k.toFixed(3)); if (k <= .56) break; }
        if (!over()) break;
        const d = Math.max(1, Math.ceil((ga2.scrollHeight - ga2.clientHeight) / LY.rh)), bot = g.y + g.h;
        for (const o in LY.it) { const q = LY.it[o]; if (o !== 'gauge' && q.y >= bot && q.x < g.x + g.w && q.x + q.w > g.x) q.y += d; }
        for (const o in LY.it) { const q = LY.it[o]; if (o === 'gauge' || q.y >= bot + d) continue;
          for (const r in LY.it) { const w = LY.it[r]; if (r !== o && r !== 'gauge' && w.y >= bot + d && w.y < q.y + q.h && q.y < w.y + w.h && w.x < q.x + q.w && q.x < w.x + w.w) w.y = q.y + q.h; } }
        g.h += d; gb.style.removeProperty('--gk'); fitRows(); }
      streamFit(); if (over()) { g.h += Math.ceil((ga2.scrollHeight - ga2.clientHeight) / LY.rh); lyApply(); } level(); pinQuote(); setTimeout(gpFit, 60); };
    // the daily quote is a TINY strip at the bottom of its column and the box over it (news) runs down to it (J 6:21am ET 19 Dec)
    const pinQuote = () => { const q = LY.it.quote; if (!q) return; const R = lyRows(); if (q.y + q.h < R) return; const H = 3;
      const ab = Object.keys(LY.it).filter(o => o !== 'quote' && LY.it[o].x < q.x + q.w && q.x < LY.it[o].x + LY.it[o].w && LY.it[o].y + LY.it[o].h <= q.y)
        .sort((a, b) => (LY.it[b].y + LY.it[b].h) - (LY.it[a].y + LY.it[a].h))[0];
      q.y = R - H; q.h = H; if (ab) LY.it[ab].h = q.y - LY.it[ab].y; lyApply(); };
    // STREAM SIZED TO ITS PICTURE (J 6:16am ET 19 Dec "optimized for area ... too much deadspace"): the stream box gets the height a 16:9 picture
    // needs for its width; the last box under it in its column (the heat map) gives or takes the rows, never going under 9 rows; when the screen is too short for that the page scrolls a little (the stream stays a full 16:9 picture)
    const streamFit = () => { const sb = mid.querySelector('[data-b=stream]'), sq = LY.it.stream, hd = sb && sb.querySelector('.hmh'); if (!sb || !sq || !hd || !sb.clientWidth) return;
      const below = Object.keys(LY.it).filter(o => o !== 'stream' && LY.it[o].y >= sq.y + sq.h && LY.it[o].x >= sq.x && LY.it[o].x + LY.it[o].w <= sq.x + sq.w).sort((a, b) => LY.it[a].y - LY.it[b].y);
      if (!below.length) return; const lastY = Math.max(...below.map(o => LY.it[o].y)), row = below.filter(o => LY.it[o].y === lastY).map(o => LY.it[o]), last = { h: Math.min(...row.map(q => q.h)) };
      const want = (sb.clientWidth - 28) * 9 / 16 + hd.offsetHeight + 34; let d = Math.ceil(want / LY.rh) - sq.h;
      if (!d) return; const take = Math.max(Math.min(d, last.h - 9), d < 0 ? d : 0); // a shorter stream gives its rows to the heat map
      sq.h += d; below.forEach(o => { LY.it[o].y += d; }); row.forEach(q => { q.h -= take; });
      { const pl = LY.it.plan, ch = LY.it.chat, ny = sq.y + sq.h; if (pl && ch && pl.x === ch.x && pl.x >= sq.x + sq.w && ch.y < pl.y && ny - ch.y >= 8) { pl.h = Math.max(6, pl.y + pl.h - ny); pl.y = ny; ch.h = ny - ch.y; } } // game plan lines up with the gauges row
      lyApply(); };
    let afT = 0; addEventListener("resize", () => { clearTimeout(afT); afT = setTimeout(autoFit, 120); }); addEventListener('mtab', () => { if (document.body.dataset.page === 'home') setTimeout(autoFit, 60); });
    const tplPut = () => { try { localStorage.setItem(TPK, JSON.stringify(TP)); } catch { /* private */ }
      fetch('/api/prefs', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dash: TP }) }).catch(() => {}); };
    nameIn.onkeydown = e => { if (e.key === 'Enter') el.querySelector('[data-z=tok]').click(); if (e.key === 'Escape') el.querySelector('[data-z=tno]').click(); };
    if (tpMig(TP)) { try { localStorage.setItem(TPK, JSON.stringify(TP)); } catch { /* private */ } }
    tplApply();
    fetch('/api/prefs', { credentials: 'same-origin' }).then(r => r.json()).then(r => { if (!r || !r.dash || dirty) return;
      const mig = tpMig(r.dash);
      const same = JSON.stringify(r.dash) === JSON.stringify(TP); TP = r.dash; try { localStorage.setItem(TPK, JSON.stringify(TP)); } catch { /* private */ } if (!same) tplApply(); if (mig) tplPut(); }).catch(() => {});
    // FULL SCREEN (J 3:58pm ET 14 Dec): the dashboard takes over the screen; menu, ticker, tabs, quote and footer hide.
    // In full screen everything fits ONE screen (J 4:05pm ET 14 Dec, 1440x900 Mac): shorter rows first, then zoom out a little
    // (never below 72%). Your saved size and layout come back when you leave; nothing is saved while full.
    let fullPrev = null, fullT = 0;
    let fitting = false;
    // FULL SCREEN FIT v2 (J 11:22am ET 15 Dec "no dead space in the boxes and no distortion"): works on a 4x finer row grid, built fresh
    // from the member's own layout each time. Boxes whose content has a fixed shape get exactly the height it needs (the stream = 16:9
    // for its width, Momentum = its gauges at full size); the boxes under them slide up, and the last box in every column is stretched
    // to the bottom of the screen. Lists, the chart and the heat map fill whatever box they are given, so nothing is squashed or left empty.
    const FF = 4;
    const fitFullAll = () => { if (!document.body.classList.contains('hxfull') || !fullPrev) return; fitting = true; scrollTo(0, 0);
      const gb = mid.querySelector('[data-b=gauge]'); if (gb) gb.style.removeProperty('--gk');
      const src = fullPrev.it, rows0 = Math.max(...Object.values(src).map(q => q.y + q.h)), room = innerHeight - hx.getBoundingClientRect().top - 12, r1 = room / rows0;
      let z = 1; if (r1 < 26) z = Math.max(.72, r1 / 26); z = Math.round(z * 100) / 100; zset(z, false);
      // BULL BOX (J 11:56am ET 15 Dec): in full screen the page head (and its bull) is hidden, so a small box with our bull sits top right.
      // The box that was in that corner gives up 2 of its columns; the bull box is as tall as that box.
      const src2 = JSON.parse(JSON.stringify(src)), tr = Object.keys(src2).filter(k => src2[k].y === 0 && src2[k].x + src2[k].w === COLS && src2[k].w >= 5 && !hx.classList.contains('port'))[0], bb = mid.querySelector('[data-b=bull]');
      if (tr && bb) { src2[tr].w -= 2; src2.bull = { x: COLS - 2, y: 0, w: 2, h: src2[tr].h };
        if (!bb.querySelector('.dbull')) bb.insertAdjacentHTML('beforeend', '<div class="dbull"><img src="/hero.jpg" alt="" width="1200" height="900"><svg viewBox="0 0 1200 900"><defs><radialGradient id="bhg2"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#d8ffc8"/><stop offset=".3" stop-color="#7dff5a" stop-opacity=".9"/><stop offset="1" stop-color="#39ff14" stop-opacity="0"/></radialGradient></defs><ellipse class="halo" cx="528" cy="472" rx="175" ry="125" fill="url(#bhg2)"/><ellipse class="halo" cx="672" cy="472" rx="175" ry="125" fill="url(#bhg2)"/><polygon class="eye" points="493.6,446.2 573.4,480.4 512.6,491.8"/><polygon class="eye" points="706.4,446.2 626.6,480.4 687.4,491.8"/></svg></div>'); } // the plain bull: no holiday look in full screen (J 12:02pm ET 15 Dec) }
      fitCore(src2, room, z, 0, src2.bull ? { bull: tr } : null, src.alerts ? { alerts: src.alerts.h * fullPrev.rh * (fullPrev.z || 1) } : null);
      if (LY.it.bull && tr && LY.it[tr]) { LY.it.bull.h = LY.it[tr].h; lyApply(); }
      if (hx.classList.contains('port')) portFix(); // vertical full screen: alerts end with the stream too (J 7:15am ET 19 Dec)
      // Live alerts stays as narrow as it was before full screen (J 3:41am ET 16 Dec: "narrow at all times, never expand"); the columns it gives up go to the box beside it.
      { const a = LY.it.alerts, cw = mid.getBoundingClientRect().width / COLS; if (a && fullPrev.aw && cw > 0) { const t = Math.max(3, Math.round(fullPrev.aw / cw)); if (a.w > t) { const d = a.w - t, yo = o => o.y < a.y + a.h && a.y < o.y + o.h, inY = o => o.y >= a.y && o.y + o.h <= a.y + a.h, ks = Object.keys(LY.it).filter(k => k !== 'alerts' && yo(LY.it[k]));
        const rt = ks.filter(k => LY.it[k].x === a.x + a.w), lf = ks.filter(k => LY.it[k].x + LY.it[k].w === a.x);
        if (rt.length && rt.every(k => inY(LY.it[k]))) { a.w = t; rt.forEach(k => { LY.it[k].x -= d; LY.it[k].w += d; }); lyApply(); }
        else if (lf.length && lf.every(k => inY(LY.it[k]))) { a.x += d; a.w = t; lf.forEach(k => { LY.it[k].w += d; }); lyApply(); }
        else if (!rt.length) { a.w = t; lyApply(); } } } }
      fitting = false; };
    // minPx = the least height (before zoom) the whole layout may be squeezed to; under that the page scrolls instead
    function portFix() { { const v = LY.it.voice, c = LY.it.chat; if (v && c && c.x === v.x && c.y === v.y + v.h) { const n = Math.min(v.h, Math.ceil(200 / LY.rh)); c.y -= v.h - n; c.h += v.h - n; v.h = n; lyApply(); } } /* voice box stays short, the chat takes the rest */ const st = LY.it.stream, al = LY.it.alerts; if (st && al && al.x >= st.x + st.w) { const sb = st.y + st.h, low = Object.keys(LY.it).filter(k => k !== 'stream' && k !== 'alerts'), ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w; al.y = st.y; al.h = st.h; low.forEach(k => { const q = LY.it[k]; if (q.y !== sb && !low.some(o => o !== k && ov(LY.it[o], q) && LY.it[o].y < q.y)) { const d = q.y - sb, nx = low.map(o => LY.it[o]).find(o => o !== q && ov(o, q) && o.y === q.y + q.h); q.y = sb; if (nx) { nx.y -= d; nx.h += d; } else q.h += d; } }); lyApply(); } }
    function fitCore(src, room, z, minPx, tie, keep) { /* tie = { box: other }: box always takes other's height (the full screen bull box) */ const rows0 = Math.max(...Object.values(src).map(q => q.y + q.h)), rhOf = R => Math.max(2, Math.floor(Math.max(room / z, minPx) / R * 100) / 100);
      LY.it = {}; for (const k in src) { const q = src[k]; LY.it[k] = { x: q.x, y: q.y * FF, w: q.w, h: q.h * FF }; }
      let R = rows0 * FF;
      const need = { gauge: b => { const ga = b.querySelector('.hxga'), c = ga && [...ga.children].filter(e => e.offsetParent); if (!c || !c.length) return 0;
          return b.offsetHeight - ga.clientHeight + (Math.max(...c.map(e => e.offsetTop + e.offsetHeight)) - Math.min(...c.map(e => e.offsetTop))) + 4; },
        stream: b => { const v = b.querySelector('.hxvid'); if (!v || !v.clientWidth) return 0; return Math.min(b.offsetHeight - v.clientHeight + v.clientWidth * 9 / 16 + 2, src.stream.h * FF * LY.rh * 1.25); } };
      const xo = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
      for (let pass = 0; pass < 4; pass++) {
        LY.rh = rhOf(R); lyApply();
        let changed = false;
        for (const k in need) { const q = LY.it[k], b = mid.querySelector('[data-b=' + k + ']'); if (!q || !b) continue;
          const px = need[k](b); if (!px) continue; const h = Math.max(FF * 3, Math.ceil((px + 16) / LY.rh)); if (h !== q.h) { q.h = h; changed = true; } }
        if (tie) for (const k in tie) if (LY.it[k] && LY.it[tie[k]] && LY.it[k].h !== LY.it[tie[k]].h) { LY.it[k].h = LY.it[tie[k]].h; changed = true; }
        Object.keys(LY.it).sort((a, b) => LY.it[a].y - LY.it[b].y).forEach(k => push(k, new Set())); compact();
        const tot = lyRows(), R0 = R; R = Math.max(tot, rows0 * FF);
        // the last box of every column runs to the bottom; a box with another one under it runs down to that one
        Object.keys(LY.it).sort((a, b) => LY.it[b].y - LY.it[a].y).forEach(k => { const q = LY.it[k]; let bot = R;
          for (const o in LY.it) { const w = LY.it[o]; if (o !== k && xo(q, w) && w.y >= q.y + q.h) bot = Math.min(bot, w.y); }
          if ((need[k] || (tie && tie[k])) && bot !== R) return; q.h = bot - q.y; });
        if (!changed && R === R0) break; }
      LY.rh = rhOf(R);
      // keep = { box: px }: that box stays the height it had before full screen (J 3:28am ET 16 Dec: Live alerts doesn't need to grow).
      // The rows it gives up go to the box right under it, else the box right over it (only when that box sits inside its columns); at the bottom of a column it just ends early.
      if (keep) for (const k in keep) { const a = LY.it[k]; if (!a) continue; const t = Math.max(FF * 3, Math.ceil(keep[k] / (LY.rh * z))); if (a.h <= t) continue;
        const d = a.h - t, inX = o => o.x >= a.x && o.x + o.w <= a.x + a.w, ks = Object.keys(LY.it).filter(o => o !== k && xo(a, LY.it[o]));
        const below = ks.filter(o => LY.it[o].y === a.y + a.h), above = ks.filter(o => LY.it[o].y + LY.it[o].h === a.y);
        if (below.length && below.every(o => inX(LY.it[o]))) { a.h = t; below.forEach(o => { LY.it[o].y -= d; LY.it[o].h += d; }); }
        else if (above.length && above.every(o => inX(LY.it[o]) && !need[o] && !(tie && tie[o]))) { a.y += d; a.h = t; above.forEach(o => { LY.it[o].h += d; }); }
        else if (below.length) { // the box under it is wider (heat map under Live alerts + news): the boxes standing on it beside this one keep step, and the box under takes the rows
          const row = Object.keys(LY.it).filter(o => below.some(w => xo(LY.it[o], LY.it[w]) && LY.it[o].y + LY.it[o].h === LY.it[w].y));
          if (row.every(o => o === k || (!need[o] && !(tie && tie[o]) && LY.it[o].h - d >= FF * 3)) && below.every(w => Object.keys(LY.it).every(o => o === w || !xo(LY.it[o], LY.it[w]) || LY.it[o].y + LY.it[o].h <= LY.it[w].y - 0 && (row.includes(o) || LY.it[o].y + LY.it[o].h < LY.it[w].y) || LY.it[o].y >= LY.it[w].y + LY.it[w].h))) {
            row.forEach(o => { LY.it[o].h -= d; }); below.forEach(w => { LY.it[w].y -= d; LY.it[w].h += d; }); } }
        else a.h = t; }
      lyApply(); }
    addEventListener('resize', () => { if (!el.isConnected || fitting || !document.body.classList.contains('hxfull') || hx.classList.contains('edit')) return; clearTimeout(fullT); fullT = setTimeout(fitFullAll, 150); });
    const fullSet = on => { const was = document.body.classList.contains('hxfull'); document.body.classList.toggle('hxfull', on);
      if (on && !was) { const ab = mid.querySelector('[data-b=alerts]'); fullPrev = { rh: LY.rh, z: +hx.dataset.z || 1, it: JSON.parse(JSON.stringify(LY.it)), aw: ab && ab.offsetParent ? ab.getBoundingClientRect().width : 0 }; if (PORT() && !usingT && autoZ) { fullPrev.rh = RH0; fullPrev.it = {}; for (const k in DEFP) { const [x, y, w, h] = DEFP[k]; fullPrev.it[k] = { x, y, w, h }; } } setTimeout(fitFullAll, 60); setTimeout(fitFullAll, 500); }
      if (!on && was && fullPrev) { clearTimeout(fullT); { const gb = mid.querySelector('[data-b=gauge]'); if (gb) gb.style.removeProperty('--gk'); } zset(fullPrev.z, false); LY.rh = fullPrev.rh; LY.it = fullPrev.it; lyApply(); fullPrev = null; } el.querySelectorAll('.hxfb').forEach(b => { b.classList.toggle('on', on); b.textContent = on ? '✕ Exit' : b.classList.contains('hxfb2') ? '▣ Fill window' : '⛶ Full screen'; }); }; // after exiting, Fill window kept being relabelled Full screen (J 9:37pm ET 16 Dec)
    // Two ways in (J 1:11pm ET 15 Dec): Full screen = the whole monitor; Fill window (win) = only this browser window, no browser full screen.
    const fullTog = win => { const de = document.documentElement, on = !document.body.classList.contains('hxfull');
      const fx = el.querySelector('.hxfx'); if (fx) fx.textContent = win === true ? '✕ Exit fill window' : '✕ Exit full screen';
      // when the browser refuses real full screen (some built-in browsers do), say so: without this the two buttons look the same (J 3:20pm ET 15 Dec)
      const noFs = () => { if (fx) fx.textContent = '✕ Exit fill window'; let n = document.querySelector('.hxfsno'); if (!n) { n = document.createElement('div'); n.className = 'hxfsno'; document.body.append(n); }
        n.innerHTML = '<b>This browser blocked full screen</b>, so the Dashboard filled the window instead. Press <kbd>F11</kbd> for the whole monitor, or open the site in Chrome.'; clearTimeout(n._t); n._t = setTimeout(() => n.remove(), 9000); n.onclick = () => n.remove(); };
      if (on) { fullSet(true); if (win !== true && !document.fullscreenElement) { if (de.requestFullscreen) de.requestFullscreen().catch(noFs); else noFs(); } }
      else { fullSet(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } };
    document.addEventListener('fullscreenchange', () => { if (!el.isConnected) return; /* a listener left by a page from an earlier tab switch does nothing (J 12:45am ET 17 Dec: Esc left two Exit buttons) */ if (!document.fullscreenElement && document.body.classList.contains('hxfull')) fullSet(false); });
    el.querySelector('.hxfb1:not(.hxfb2)').onclick = () => fullTog(); el.querySelector('.hxfb2').onclick = () => fullTog(true);
    addEventListener('keydown', e => { if (el.isConnected && e.key === 'Escape' && document.body.classList.contains('hxfull') && !document.fullscreenElement && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !hx.classList.contains('edit')) fullSet(false); }); // Full screen sits top left of the dashboard (J 2:18am ET 15 Dec)
    { const x = document.createElement('button'); x.type = 'button'; x.className = 'hxfx'; x.textContent = '✕ Exit full screen'; x.onclick = () => fullTog(); el.append(x);
      /* J 12:27am ET 17 Dec: the Exit button sits top middle and only shows when the mouse is up there */
      document.addEventListener('mousemove', e => { if (!x.isConnected || !document.body.classList.contains('hxfull')) return; const near = e.clientY < 90 && Math.abs(e.clientX - innerWidth / 2) < 260; x.classList.toggle('show', near); }, { passive: true }); }
    el.querySelector('.hxz').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const k = b.dataset.z, v = +hx.dataset.z || 1;
      if (k === 'full') { fullTog(); return; }
      if (k === 'edit') { const on = hx.classList.toggle('edit'); b.classList.toggle('on', on); b.textContent = on ? '✓ Done' : '✥ Edit layout'; return; }
      if (k === '1') { // Reset = back to our default dashboard: normal size + default box layout (J 1:50pm ET 14 Dec)
        hx.classList.remove('edit'); const eb = el.querySelector('[data-z=edit]'); if (eb) { eb.classList.remove('on'); eb.textContent = '✥ Edit layout'; }
        if (!BUILT[TP.active]) TP.active = null; tplApply(); tplPut(); return; }
      if (k === 'tsave') { nameBox.hidden = false; tplBox.hidden = true; nameIn.value = TP.active && !BUILT[TP.active] ? TP.active : ''; nameIn.focus(); nameIn.select(); return; }
      if (k === 'tno') { nameBox.hidden = true; tplBox.hidden = false; return; }
      if (k === 'tok') { const n = nameIn.value.replace(/[<>]/g, '').trim().slice(0, 30); if (!n || BUILT[n] || /^default(?:$| [123])/i.test(n)) { nameIn.focus(); return; }
        if (!TP.templates[n] && Object.keys(TP.templates).length >= 12) { nameIn.value = ''; nameIn.placeholder = '12 templates max'; return; }
        TP.templates[n] = { it: JSON.parse(JSON.stringify(LY.it)), rh: LY.rh, z: +hx.dataset.z || 1, p: PORT() }; TP.active = n; dirty = false; nameBox.hidden = true; tplBox.hidden = false; tplUi(); tplPut(); return; }
      if (k === 'fit') { scrollTo(0, 0); zfitNow(); } else { autoZ = false; markDirty(); zset(k === '1' ? 1 : v + (k === '+' ? .1 : -.1), true); lyApply(); } };
    const J = url => fetch(url, { credentials: 'same-origin' }).then(r => r.json()).catch(() => ({ error: 'net' }));
    const $ = id => el.querySelector('#' + id);
    // Daily quote: same counting as the Discord bot (weekdays from the start date, New York time; weekends keep Friday's)
    fetch('/assets/quotes.json').then(r => r.json()).then(qs => {
      const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
      const day = x => Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) / 864e5, start = day('2026-12-13'), today = day(ny);
      let n = 0; for (let d = start; d < today; d++) { const w = new Date(d * 864e5).getUTCDay(); if (w && w < 6) n++; }
      const w = new Date(today * 864e5).getUTCDay(); if (!w || w === 6) n = Math.max(0, n - 1);
      const q = qs[((n % qs.length) + qs.length) % qs.length]; $('hxq').textContent = '“' + q[1] + '”'; $('hxqt').textContent = q[0]; $('hxq').title = q[1];
    }).catch(() => { $('hxq').textContent = ''; });
    loadAlerts();
    // Discord channels, the real thing in a box
    // J 12:03-12:05pm 14 Dec: no quote-of-the-day / live-newsfeed / member-level-ups in the Dashboard chat box (Channels tab keeps them)
    const chatSheet=document.createElement('style'); chatSheet.textContent=`
@media(max-width:760px){html body:not(.stream-wide) #mout:not(#_) .hx:not(.wide-show) .hx-mid>.hx-chat[data-b=chat]{height:960px!important;max-height:960px!important;min-height:960px!important}}
@media(max-width:760px),(max-width:960px) and (pointer:coarse) and (orientation:landscape){#mout .show-tools :is([data-wide],[data-mini]){display:none!important}}
#hxTheaterVoice{display:none!important}
body.stream-wide .hx.wide-show .hx-chat #hxTheaterVoice{display:block!important;order:-2;flex:none;width:100%}
#hxTheaterVoice .vc-bar{display:flex!important;align-items:center;gap:7px;background:linear-gradient(115deg,#163023,#0f1c1d);border:1px solid #2a493a;border-radius:12px;padding:8px 10px;margin:0 0 5px;min-height:46px;width:100%;box-sizing:border-box}
#hxTheaterVoice .vc-avs,#hxTheaterVoice [hidden]{display:none!important}
#hxTheaterVoice .vc-bt{flex:1;min-width:0;font-size:13px}#hxTheaterVoice .vc-n{display:block;white-space:normal;font:11px/1.25 system-ui;color:#b9cebf}
#hxTheaterVoice button{padding:7px 10px!important;font:700 12px system-ui!important;flex:none}#hxTheaterVoice .vc-leave{color:#ffb8b9;background:#472029}
.hx-chat .hxcsw button[data-unread]::after{content:attr(data-unread);margin-left:5px;border-radius:20px;background:#84ff65;color:#071008;padding:2px 5px;font:800 11px system-ui}
.hx-chat .hxcsw button.on,#hxTheaterVoice .vc-join,#hxchat .chat-latest,#hxlc .lc-jump{background:linear-gradient(110deg,#8bff43,#24edbf)!important;color:#051409!important}
#hxchat .cx-wrap.stack{position:relative}#hxchat .cx-wrap.stack .cx-head>div{cursor:pointer}
#hxchat .cx-wrap.stack.picking .cx-side{display:block!important;position:absolute!important;inset:46px 6px auto!important;max-height:calc(100% - 54px)!important;width:auto!important;height:auto!important;z-index:80;overflow:auto!important;background:#101917;border:1px solid #375047;border-radius:12px;box-shadow:0 16px 38px #000b;padding:6px}
#hxchat .cx-wrap.stack .cx-ch.on{background:#1b3427;color:#96ff78}#hxchat .cx-wrap.stack.picking .cx-back{transform:rotate(180deg)}
#hxchat .chat-latest{flex:none;align-self:center;border:0;border-radius:30px;cursor:pointer;padding:7px 14px;font:bold 12px system-ui;margin:3px auto}
#hxchat .chat-latest[hidden]{display:none!important}
#hxchat .cx-msg.verified,#hxlc .lc-m.host{background:linear-gradient(100deg,#73ff5b12,transparent);box-shadow:inset 2px 0 #78ef60}
#hxchat .cx-tag.verified{color:#98ff84;background:#20402b}#hxchat time,#hxlc time{cursor:help}
.hx-picture{max-width:96vw;max-height:95dvh;padding:14px;background:#0b1012;color:white;border:1px solid #375047;border-radius:14px}.hx-picture::backdrop{background:#000d}.hx-picture button,.hx-picture a{cursor:pointer;background:none;color:#99ff86;border:0;font:700 14px system-ui;padding:6px 12px}.hx-picture img{display:block;max-width:90vw;max-height:80dvh;object-fit:contain;margin:10px auto 0}
`; el.append(chatSheet);
    const chatPanel = el.querySelector('.hx-chat');
    const chatCount = tab => n => {
      const b=chatPanel.querySelector('[data-c="'+tab+'"]'); if (!b) return;
      if (n) b.dataset.unread=n>99?'99+':String(n); else delete b.dataset.unread;
    };
    chatPanel.addEventListener('click',e=>{
      const a=e.target.closest('a.cx-img,a.lc-pic');
      if(!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const original=a.querySelector('img'); if(!original) return;
      e.preventDefault();
      const viewer=document.createElement('dialog'); viewer.className='hx-picture'; viewer.setAttribute('aria-label','Chat attachment');
      const image=new Image(); image.alt=original.alt || 'Chat image'; image.src=original.currentSrc || original.src;
      const close=document.createElement('button'); close.type='button'; close.textContent='Close ✕'; close.onclick=()=>viewer.close();
      const link=document.createElement('a'); link.href=a.href; link.target='_blank'; link.rel='noopener'; link.textContent='Open original ↗';
      viewer.append(close,link,image); chatPanel.append(viewer); viewer.addEventListener('close',()=>viewer.remove(),{once:true});
      viewer.onclick=ev=>{if(ev.target===viewer)viewer.close()}; viewer.showModal();
    });
    const HX = { fmt: null, t: 0 };
    import('/assets/chat.js?v=24').then(C => { C.mount($('hxchat'), { stack: true, hide: [NEWS_CH], hideVoiceLink: true, onUnread: chatCount('dc') }); HX.fmt = C.fmt; }).catch(() => { $('hxchat').innerHTML = '<p class="note">The channels didn\'t load.</p>'; });
    // Discord chat or the site's own Live chat (J 8:24pm ET 17 Dec), remembered per browser; + a small voice room button (same night)
    if (t2) { const CK = 'oneind_dash_chat'; let cm = 'dc'; try { cm = localStorage.getItem(CK) === 'live' ? 'live' : 'dc'; } catch { /* default */ }
      let lcOn = false; const setC = m => { cm = m; el.querySelectorAll('.hxcsw button').forEach(b => { b.classList.toggle('on', b.dataset.c === m); b.setAttribute('aria-selected', b.dataset.c === m); });
        $('hxchat').hidden = m !== 'dc'; $('hxlc').hidden = m !== 'live'; try { localStorage.setItem(CK, m); } catch { /* private */ }
        if (!lcOn && !GUEST) { lcOn = true; import('/assets/livechat.js?v=10').then(C => C.mount($('hxlc'), { title: 'Stream chat', page: 'home', onUnread: chatCount('live') })).catch(() => { $('hxlc').innerHTML = '<p class="note">The live chat didn\'t load.</p>'; }); } };
      el.querySelectorAll('.hxcsw button').forEach(b => b.onclick = () => setC(b.dataset.c)); setC(cm);
      import('/assets/voice.js?v=16').then(V => {
        V.mountVoice($('hxvcp'), { panel: true });
        if (!GUEST && $('hxTheaterVoice')) {
          const bar=$('hxTheaterVoice'); V.mountVoice(bar,{bar:true,startMuted:true});
          bar.querySelector('b').textContent='Voice chat'; bar.querySelector('.vc-join').textContent='Join site + Discord';
        }
      }).catch(() => { $('hxvcp').innerHTML = '<p class="note">The voice room didn\'t load.</p>'; }); }
    // phones (J's drawing 6:10am ET 19 Dec): the heat map and the gauges share one spot with a Heatmap / Gauges switch
    { const HG = 'oneind_home_phonehg'; let g = 'heat'; try { g = localStorage.getItem(HG) === 'gauge' ? 'gauge' : 'heat'; } catch { /* default */ }
      const setG = m => { g = m; hx.dataset.hg = m; el.querySelectorAll('.hxhg button').forEach(b => { b.classList.toggle('on', b.dataset.g === m); b.setAttribute('aria-selected', b.dataset.g === m); }); try { localStorage.setItem(HG, m); } catch { /* private */ } dispatchEvent(new Event('resize')); };
      el.querySelectorAll('.hxhg button').forEach(b => b.onclick = () => setG(b.dataset.g)); setG(g); }
    if (t2) J('/api/daily').then(async r => { const w = r.web;
      // today's events from the digest's week schedule
      const TONE = {r:['#ff6969','High impact'],a:['#ffb020','Watch'],g:['#74ee73','Quiet']};
      const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], FULL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const etParts=()=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
      const dayOf=p=>Date.UTC(+p.year,+p.month-1,+p.day)/86400000;
      const initial=dayOf(etParts()),dow=new Date(initial*86400000).getUTCDay();
      // The digest rolls to the next trading week on weekends. Compare Eastern wall times across DST.
      const monday=initial+(dow===6?2:1-dow),groups=new Map();
      for(const x of w?.schedule||[]){
        const [d,...clock]=String(x.when||'').trim().split(/\s+/),idx=DOW.indexOf(d),date=idx<0?null:monday+((idx+6)%7);
        const tm=clock.join(' ').replace(/\s*(am|pm)$/i,(_,ap)=>' '+ap.toUpperCase())||'All day';
        const m=tm.match(/^(\d{1,2})(?::(\d{2}))? (AM|PM)$/),minute=m?(+m[1]%12+(m[3]==='PM'?12:0))*60+ +(m[2]||0):null;
        if(!groups.has(d))groups.set(d,{d,date,idx,events:[]});groups.get(d).events.push({x,tm,minute});
      }
      const scheduleBox=$('hxeco');
      scheduleBox.innerHTML=[...groups.values()].sort((a,b)=>a.date-b.date).map(g=>{
        const rows=g.events.sort((a,b)=>a.minute-b.minute).map(({x,tm,minute})=>{
          const [color,label]=TONE[x.tone]||TONE.g;
          return '<li style="--c:'+color+'"'+(minute!=null&&g.date!=null?' data-release="'+(g.date*1440+minute)+'"':'')+'><time>'+esc(tm)+'</time><div><b>'+esc(x.what)+'</b>'+(x.note?'<span>'+esc(x.note)+'</span>':'')+'</div><em>'+label+'</em></li>';
        }).join('');
        return '<section class="hxday" data-day="'+(g.date??'')+'"><h4>'+esc(FULL[g.idx]||g.d)+'<i hidden>Today</i></h4><ul class="hxev">'+rows+'</ul></section>';
      }).join('')||'<p class="note">'+(w?'Nothing on the calendar this week.':'The calendar posts with the next digest.')+'</p>';
      const refreshSchedule=()=>{
        const p=etParts(),today=dayOf(p),now=today*1440+Number(p.hour)*60+Number(p.minute);let next=false;
        $('hxecoday').textContent=(today<monday?'Next week':'This week')+' · Eastern time';
        for(const day of scheduleBox.querySelectorAll('.hxday')){
          const isToday=+day.dataset.day===today;day.classList.toggle('today',isToday);day.querySelector('i').style.display=isToday?'inline-block':'none';day.querySelector('i').hidden=!isToday;
          for(const item of day.querySelectorAll('li')){
            const at=Number(item.dataset.release),past=Number.isFinite(at)?at<now:!!day.dataset.day && +day.dataset.day<today;
            item.classList.toggle('finished',past);
            const upcoming=!next&&Number.isFinite(at)&&!past;item.classList.toggle('next-release',upcoming);if(upcoming)next=true;
          }
        }
      };
      refreshSchedule();const scheduleTimer=setInterval(()=>{if(!scheduleBox.isConnected)clearInterval(scheduleTimer);else refreshSchedule()},15000);
      ecoToday();
      // the day's game plan: lean + the chart from the digest
      const box = $('hxgp');
      if (!w || !w.h1) { box.innerHTML = `<p class="note">${r.digest ? 'The plan is posted. Open the Market Digest to read it.' : 'The next plan posts after the close.'}</p>`; return; }
      $('hxgpt').textContent = ((w.planDay || '').split(' ')[0] || 'The') + (w.planDay ? "'s game plan" : ' game plan');
      const lean = (w.plan || []).find(x => x.k === 'Lean') || (w.plan || [])[0];
      try { const m = await import('/assets/digest-view.js?v=31'), g = m.digestWidgets(w).find(x => x.id === 'gameplan');
        box.innerHTML = g ? g.html : (lean ? `<p class="hmlean">${bold(lean.text)}</p>` : ''); /* J 6:36am ET 19 Dec: no lean text or legend, the chart gets the whole box */ m.wire(box); setTimeout(gpFit, 50); setTimeout(gpFit, 400); }
      catch (e) { console.error(e); box.innerHTML = lean ? `<p class="hmlean">${bold(lean.text)}</p>` : '<p class="note">Open the Market Digest for the plan.</p>'; } });
    // Stream box: the zone's one live player docks in here (J 2:19-2:21pm ET 14 Dec); checks for a stream every minute and starts it by itself
    let LIVE = null, ROOM = false, replay = null, audience = null, staffRoom = false;
    let tray = null, studioMini = null, currentRoom = null, pendingRoom = null;
    const isHome = () => document.body.dataset.page === 'home';
    const setWide = on => {
      if (on && (phonePlayer.matches || hx.classList.contains('edit') || !isHome())) return;
      hx.classList.toggle('wide-show',on); document.body.classList.toggle('stream-wide',on);
      const key = tray.querySelector('[data-wide]'); key.textContent = on ? '✕ Exit theater' : '▭ Theater'; key.setAttribute('aria-pressed',String(on));
      FL?._place(); requestAnimationFrame(()=>FL?._place());
    };
    const miniKey = () => {
      if (!tray) return;
      const b = tray.querySelector('[data-mini]'), floating = !!studioMini || !!FL?._pinned;
      b.textContent = floating ? '↙ Dock' : '▣ Mini player'; b.setAttribute('aria-pressed',String(floating));
      b.hidden = ROOM ? !currentRoom : !(LIVE?.video || replay);
    };
    const dockRoom = () => {
      if (!studioMini) return;
      if (currentRoom) $('hxlv').replaceChildren(currentRoom);
      studioMini.remove(); studioMini = null; miniKey();
    };
    const toggleMini = () => {
      if (phonePlayer.matches) return;
      if (hx.classList.contains('wide-show')) setWide(false);
      if (studioMini) return dockRoom();
      if (ROOM && currentRoom) {
        studioMini = document.createElement('div'); studioMini.className='lvfloat mini';
        studioMini.innerHTML='<div class="lvfbar"><span class="stream-label">LIVE</span><button type="button" title="Return to dashboard">⤢</button><button type="button" title="Close mini player">✕</button></div>';
        document.body.append(studioMini); studioMini.append(currentRoom);
        const [back,close]=studioMini.querySelectorAll('button');
        back.onclick=()=>{ if(!isHome()) document.querySelector('.subnav a[href="/members/"]')?.click(); dockRoom(); };
        close.onclick=()=>{dockRoom(); if(!isHome()){ $('hxlv')._lr?.(); $('hxlv')._lr=null; currentRoom=null; }};
      } else if (FL && !ROOM) {
        FL._pinned=!FL._pinned; FL._place();
      }
      miniKey();
    };
    const badge = () => {
      const n = ROOM ? (staffRoom ? audience : null) : (LIVE.admin ? LIVE.viewers : null);
      $('hxlvs').innerHTML='<span class="show-badge"><i></i>LIVE</span>'+(Number.isFinite(n)?'<span class="show-count">'+n+' watching</span>':'');
    };
    const dashLive = () => {
      const box = $('hxlv'), L = LIVE; if (!box || !L || !tray || !box.isConnected) return;
      const own = ROOM || OURS(L), N = !own && L.next, last = L.replay || L.recap;
      if (own || L.ytOff || !last || replay?.id !== last.id) replay = null;
      const btn = tray.querySelector('[data-replay]'); btn.hidden = !!(own || !last || L.ytOff);
      btn.textContent = replay ? '↩ Return' : L.replay ? '▶ Replay' : '▶ Recap'; btn.title = last?.title || '';
      if (own) badge();
      else $('hxlvs').innerHTML = N ? '<span class="hxcd" data-cd="'+esc(N.at)+'" data-on="'+(N.on?1:0)+'" title="'+esc(N.name || 'Next stream')+' · '+esc(cdWhen(N))+'">'+(N.on?'Starting soon':'Next stream')+'<span class="show-date">'+esc(cdWhen(N))+'</span><span class="lvcd-t">'+cdLeft(N)+'</span></span>' : 'Offline';
      if (ROOM) {
        if (FL && FL.dataset.v) { FL._pinned=false; FL.querySelector('.lvframe').replaceChildren(); FL.dataset.v=''; FL.hidden=true; }
        miniKey();
        if (box._lr || pendingRoom || !isHome()) return;
        box.innerHTML='<div class="hxvid hxlr"></div>'; const slot = pendingRoom = box.firstElementChild;
        J('/api/rtc').then(R=>import('/assets/liveroom.js?v=37').then(m=>{
          if (!R?.live || !ROOM || !slot.isConnected || !isHome()) return;
          currentRoom=slot; staffRoom=!!R.me?.host; audience=R.watching; badge();
          box._lr=m.mount(slot,R,()=>{dockRoom(); currentRoom=null; box._lr=null; ROOM=false; dashLive();},{page:'home',mini:true,floating:()=>!!studioMini,count:n=>{if(staffRoom && ROOM){audience=n;badge();}}}); miniKey();
        })).catch(()=>{ if(slot.isConnected)slot.innerHTML='<a href="/members/live/">Open live room ↗</a>'; }).finally(()=>{if(pendingRoom===slot)pendingRoom=null;});
        return;
      }
      if(box._lr){dockRoom();box._lr();box._lr=null;currentRoom=null;}
      const video = replay?.id || L.video;
      if(video){
        if (!box.querySelector('.hxslot')) box.innerHTML='<div class="hxvid hxslot"></div>';
        if(isHome() || FL?.dataset.v){
          floatPlayer(video,box.querySelector('.hxslot'),'home');
          const label=FL?.querySelector('.lvfbar span');
          if(label){label.className='stream-label';label.textContent=own?'LIVE':replay?(L.replay?'REPLAY':'RECAP'):'STREAM';}
          if(FL) FL._miniKey=miniKey;
        }
      } else {
        if(FL?.dataset.v){FL._pinned=false;FL.querySelector('.lvframe').replaceChildren();FL.dataset.v='';FL.hidden=true;}
        box.innerHTML='<div class="hxvid off"><span>'+(N ? esc(N.name || 'Next stream')+' · '+esc(cdWhen(N)):'No stream scheduled')+'<br>Playback starts here when the team goes live.</span></div>';
      }
      miniKey();
    };
    if(t2 && !GUEST){
      const sheet=document.createElement('style');sheet.textContent=`
.hx-lv>.hmh:has(.show-tools){flex-wrap:wrap;gap:5px;flex-shrink:0;height:auto!important;min-height:32px}
.hx-lv:has(.show-tools){container-type:inline-size}
@media(min-width:900px){body:not(.stream-wide) .hx-lv>.hmh:has(.show-tools){zoom:clamp(1,calc(.91 / var(--z,1)),2)}}
.show-tools{display:inline-flex;gap:5px;align-items:center;flex-wrap:wrap;pointer-events:auto}
html body .hx .show-tools button{display:inline-flex;align-items:center;gap:4px;background:#101e1b!important;border:1px solid #345449!important;border-radius:8px!important;color:#d7f9e8;font:650 12px Inter,system-ui!important;cursor:pointer;padding:6px 9px!important;min-height:29px;white-space:nowrap;text-transform:none;letter-spacing:0}
html body .hx .show-tools button[hidden]{display:none!important}
html body .hx .show-tools button:is(:hover,[aria-pressed=true]){color:#88ff93;border-color:#69ed9d!important;background:#152d23!important}
#hxlvs .show-badge{display:inline-flex;align-items:center;gap:6px;color:#fff;font:800 11px Inter,system-ui;letter-spacing:1px;padding:5px 9px;border-radius:8px;background:#43181f;border:1px solid #913342}
.show-badge i{background:#ff586c;width:7px;height:7px;border-radius:50%}
@media(prefers-reduced-motion:no-preference){.show-badge i{animation:showPulse 1.65s infinite}@keyframes showPulse{0%{box-shadow:0 0 0 0 #ff5369aa}90%,100%{box-shadow:0 0 0 6px #ff536900}}}
#hxlvs .show-count{color:#b9cfc5;margin-left:7px;font:600 12px Inter,system-ui}
#hxlvs .hxcd{padding:6px 10px;font-size:12px;color:#e2f5ea}#hxlvs .lvcd-t{font-size:13px;color:#85ff65}
@container(max-width:820px){.hx-lv .hmh:has(.show-tools)>b,.hx-lv .hmh:has(.show-tools)>.hmsp,.show-date{display:none!important}.show-tools{margin-left:auto}}
@container(max-width:510px){.hx-lv>.hmh:has(.show-tools){justify-content:center}.show-tools{margin:0 auto}.hx-lv #hxlvs{margin:auto}.show-tools button{min-height:32px}}
body.stream-wide{overflow:hidden!important}
html body.stream-wide .hx.wide-show{zoom:1!important}
html body.stream-wide .hx.wide-show>.hx-mid{position:fixed!important;inset:0!important;z-index:90010!important;display:grid!important;grid-template-columns:minmax(0,1fr) clamp(290px,25vw,435px)!important;grid-template-rows:minmax(0,1fr)!important;gap:10px!important;padding:12px!important;background:#050708!important;width:100vw!important;height:100dvh!important;box-sizing:border-box!important;overflow:hidden!important}
html body.stream-wide .hx.wide-show>.hx-mid>:not(.hx-chat,.hx-lv){display:none!important}
html body.stream-wide #mout:not(#_) .hx.wide-show>.hx-mid>:is(.hx-lv,.hx-chat){position:relative!important;display:flex!important;flex-direction:column!important;grid-row:1!important;grid-column:1!important;inset:auto!important;width:100%!important;height:100%!important;min-height:0!important;min-width:0!important;max-width:none!important;max-height:none!important;transform:none!important;zoom:1!important}
html body.stream-wide #mout:not(#_) .hx.wide-show>.hx-mid>.hx-chat{grid-column:2!important}
html body.stream-wide .wide-show #hxlv{display:flex!important;flex:1;min-height:0;align-items:center;justify-content:center;background:black}
html body.stream-wide .wide-show #hxlv>.hxvid{width:100%!important;height:100%!important;max-height:100%!important}
body.stream-wide .lvfloat.docked{z-index:90011!important;position:fixed!important}
body.stream-wide :is(.ab-b,.hxfx){visibility:hidden}
body .lvfloat.mini{z-index:90015!important}body .lvfloat.mini .hxlr{position:absolute;inset:30px 0 0;width:100%;height:auto}
body .lvfloat .lvfbar .stream-label{color:#a5ff99;font:750 11px Inter,system-ui;letter-spacing:1px;margin-right:auto}
@media(max-width:800px){html body.stream-wide .hx.wide-show>.hx-mid{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,54fr) minmax(0,46fr)!important;padding:5px!important}html body.stream-wide #mout:not(#_) .hx.wide-show>.hx-mid>.hx-chat{grid-column:1!important;grid-row:2!important}}
@media(max-height:580px) and (max-width:800px){html body.stream-wide .hx.wide-show>.hx-mid{grid-template-columns:minmax(0,1fr) minmax(265px,42vw)!important;grid-template-rows:minmax(0,1fr)!important}html body.stream-wide #mout:not(#_) .hx.wide-show>.hx-mid>.hx-chat{grid-column:2!important;grid-row:1!important}}
`;el.append(sheet);
      tray=document.createElement('span');tray.className='show-tools';
      tray.innerHTML='<button type="button" data-replay hidden></button><button type="button" data-wide aria-pressed="false">▭ Theater</button><button type="button" data-mini hidden title="Float the player over other member tools">▣ Mini player</button>';
      $('hxlvs').after(tray);
      const syncPlayerSize = () => {
        if (!hx.isConnected) { phonePlayer.removeEventListener('change',syncPlayerSize); return; }
        if (!phonePlayer.matches) return;
        if (hx.classList.contains('wide-show')) setWide(false);
        if (studioMini) {
          if (isHome()) dockRoom();
          else studioMini.querySelector('[title="Close mini player"]')?.click();
        }
        if (FL) { FL._pinned=false; FL._place(); }
      };
      phonePlayer.addEventListener('change',syncPlayerSize);
      tray.querySelector('[data-wide]').onclick=()=>{dockRoom();if(FL) FL._pinned=false;miniKey();setWide(!hx.classList.contains('wide-show'));};
      tray.querySelector('[data-mini]').onclick=toggleMini;
      tray.querySelector('[data-replay]').onclick=()=>{replay=replay?null:LIVE.replay||LIVE.recap;dashLive();};
      addEventListener('keydown',e=>{if(e.key==='Escape' && !hx.querySelector('.hx-picture[open],.cx-wrap.picking') && hx.classList.contains('wide-show') && !document.fullscreenElement){e.stopImmediatePropagation();setWide(false);}},true);
      let running=false;
      const poll=async()=>{
        if(running || !el.isConnected)return; running=true;
        try{
          const [L,R]=await Promise.all([J('/api/live?panel=1'),J('/api/rtc')]);
          if(!L || L.error)return;
          if(!R?.error){ROOM=!!R?.live;staffRoom=!!R?.me?.host;audience=R?.watching;}
          LIVE=L;dashLive();
        } finally{running=false;}
      };
      poll();setInterval(()=>{if(!document.hidden)poll()},60000);addEventListener('livechanged',poll);
      addEventListener('mtab',()=>setTimeout(()=>{
        if(!isHome()){
          if(hx.classList.contains('wide-show'))setWide(false);
          if($('hxlv')._lr && (!studioMini || document.body.dataset.page==='live')){dockRoom();$('hxlv')._lr();$('hxlv')._lr=null;currentRoom=null;}
        }else dashLive();
      },0));
    }
    // Market heatmap (J 2:31-2:34pm ET 14 Dec): live TradingView stock heatmap, a wide strip across the bottom.
    // S&P 500 / Nasdaq 100 / Dow 30 / All (the three side by side); colour by last hour, today, pre-market or gap. Choices remembered.
    { const HK = 'oneind_home_heat', hb = el.querySelector('.hx-hm'), hm = $('hxhm'), NM = { SPX500: 'S&P 500', NASDAQ100: 'Nasdaq 100', DJDJI: 'Dow 30' }, CN = { 'change|60': 'last hour', change: 'today', premarket_change: 'pre-market', gap: 'gap' };
      let H = { src: 'SPX500', col: 'change' }; try { H = { ...H, ...JSON.parse(localStorage.getItem(HK) || '{}') }; } catch { /* none */ }
      H.col = 'change'; // always coloured by today (J 5:21pm ET 14 Dec: the 1H / Pre / Gap options are gone)
      const tv = (box, src) => { box.innerHTML = (H.src === 'ALL3' ? `<span class="hxhmt">${NM[src]}</span>` : '') + '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
        const sc = document.createElement('script'); sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-stock-heatmap.js'; sc.async = true;
        sc.textContent = JSON.stringify({ exchanges: [], dataSource: src, grouping: 'sector', blockSize: 'market_cap_basic', blockColor: H.col, locale: 'en', symbolUrl: '', colorTheme: 'dark', hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false, width: '100%', height: '100%' });
        box.querySelector('.tradingview-widget-container').append(sc); };
      const sel2 = hb.querySelector('.hxhmsel'); sel2.value = H.src; sel2.onchange = () => { H.src = sel2.value; try { localStorage.setItem(HK, JSON.stringify(H)); } catch { /* private */ } draw(); };
      const draw = () => { sel2.value = H.src;
        const list = H.src === 'ALL3' ? ['SPX500', 'NASDAQ100', 'DJDJI'] : [H.src]; hm.className = 'hxhm n' + list.length + (hm._open ? '' : ' locked'); hm.innerHTML = list.map(() => '<div class="hxhmb"></div>').join('');
        [...hm.children].forEach((b, i) => tv(b, list[i])); };
      hb.querySelector('.hmh').addEventListener('click', e => {
        const lk = e.target.closest('.hmlk'); // starts LOCKED on every load so scrolling the page never zooms the map (J 2:58pm ET 14 Dec)
        if (lk) { hm._open = !hm._open; hm.classList.toggle('locked', !hm._open); lk.textContent = hm._open ? '🔓' : '🔒'; lk.setAttribute('aria-pressed', !hm._open); lk.title = hm._open ? 'Unlocked. Click to lock' : 'Locked. Click to unlock and zoom or hover the map'; return; }
        const b = e.target.closest('.hmseg button'); if (!b) return; H[b.parentNode.dataset.k] = b.dataset.v; try { localStorage.setItem(HK, JSON.stringify(H)); } catch { /* private */ } draw(); });
      // load it only when it scrolls near the screen (TradingView maps are heavy)
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); draw(); } }, { rootMargin: '300px' }); io.observe(hb); }
    // Momentum gauges (J 3:02pm ET 14 Dec): TradingView's free technicals gauge (strong sell .. strong buy) for S&P, Nasdaq, Dow.
    // Index ETFs because CME futures (and the CFDs) don't show in this free embed. Timeframe remembered.
    { const GK = 'oneind_home_gauge2', gb = el.querySelector('.hx-ga'), ga = $('hxga');
      // each gauge wears its futures ticker's alert colour (J 3:41pm ET 14 Dec): ES red, NQ blue, YM purple, GC gold, CL white, dollar teal
      const SY = [['AMEX:SPY', 'S&P 500 · SPY', symColor('ES')], ['NASDAQ:QQQ', 'Nasdaq 100 · QQQ', symColor('NQ')], ['AMEX:DIA', 'Dow 30 · DIA', symColor('YM')], ['AMEX:GLD', 'Gold · GLD', symColor('GC')], ['AMEX:USO', 'Oil · USO', symColor('CL')], ['AMEX:UUP', 'Dollar · UUP', '#39ff14']]; // OANDA CFDs are refused in this widget (J's screen 3:05pm); the index ETFs embed freely
      let iv = '1D'; try { iv = localStorage.getItem(GK) || iv; } catch { /* private */ } // default 1D (J 5:36pm ET 14 Dec; new key so everyone starts on 1D)
      const draw = () => { gb.querySelectorAll('.hmseg button').forEach(b => b.classList.toggle('on', b.dataset.v === iv));
        // only the needle + its Buy / Neutral / Sell word: the widget is drawn at a fixed 240x420 and cropped to the gauge (J 3:10pm ET 14 Dec)
        ga.innerHTML = SY.map(([, n, c], i) => `<div class="hxgab" style="--sc:${c}"><b class="hxgn">${n}</b><div class="hxgw"><div class="hxgi"><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div></div><i class="gz gz1"></i><i class="gz gz2"></i><i class="gz gz3"></i><i class="gz gz4"></i>${gaSvg(i)}</div><b class="hxgr"></b><div class="hxgq"><span class="hxgqp"><b></b><i></i></span><span class="hxgqc"><span class="hxgqi"><span class="tradingview-widget-container"><span class="tradingview-widget-container__widget"></span></span></span></span></div></div>`).join(''); rate();
        // price + today's % and a tiny chart on one slim line under each gauge (J 11:54am ET 15 Dec, draft B): the numbers come with our
        // ratings feed, the line is TradingView's free mini chart (today, chart only), drawn at a fixed size and shrunk to fit
        [...ga.children].forEach((b, i) => { const sc = document.createElement('script'); sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js'; sc.async = true;
          sc.textContent = JSON.stringify({ symbol: SY[i][0], width: '100%', height: '100%', locale: 'en', dateRange: '1D', colorTheme: 'dark', isTransparent: true, autosize: true, chartOnly: true, noTimeScale: true, largeChartUrl: '' });
          b.querySelector('.hxgqi .tradingview-widget-container').append(sc); });
        [...ga.children].forEach((b, i) => { const sc = document.createElement('script'); sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js'; sc.async = true;
          sc.textContent = JSON.stringify({ interval: iv, width: '100%', height: '100%', isTransparent: true, symbol: SY[i][0], showIntervalTabs: false, displayMode: 'single', locale: 'en', colorTheme: 'dark' });
          b.querySelector('.tradingview-widget-container').append(sc); }); };
      // the word under each gauge in colour (J 6:03pm ET 14 Dec): our own copy of TradingView's rating (/api/ratings, their public scanner),
      // TradingView's white word cropped off. If the feed fails, their word stays and ours stays hidden.
      // ONE smooth arc (J 6:41pm ET 14 Dec): red fading lighter into a grey-white neutral at the top, then into green; the needle
      // sits on the rating (-1..1) and the word takes the arc's colour right under the needle. Drawn by us when the feed answers;
      // TradingView's own gauge stays underneath as the fallback.
      const GS = [[0, [255, 31, 31]], [.18, [255, 104, 104]], [.36, [236, 196, 196]], [.5, [222, 226, 222]], [.64, [198, 236, 201]], [.82, [118, 255, 132]], [1, [57, 255, 20]]]; // wide grey-white middle, slow fade out of neutral (J 7:01pm ET 14 Dec)
      const gcol = v => { const t = Math.max(0, Math.min(1, (v + 1) / 2)); let k = 1; while (k < GS.length - 1 && t > GS[k][0]) k++;
        const [t0, a] = GS[k - 1], [t1, b] = GS[k], f = (t - t0) / (t1 - t0 || 1); return 'rgb(' + a.map((x, j) => Math.round(x + (b[j] - x) * f)).join(',') + ')'; };
      function gaSvg(i) { const id = 'hxgg' + i, st = GS.map(([o, c]) => `<stop offset="${o}" stop-color="rgb(${c})"/>`).join('');
        const ticks = [...Array(11)].map((_, k) => { const a = Math.PI * (1 - k / 10), c = Math.cos(a), s2 = Math.sin(a);
          return `<line x1="${(60 + 37 * c).toFixed(1)}" y1="${(58 - 37 * s2).toFixed(1)}" x2="${(60 + (k % 5 ? 40 : 42) * c).toFixed(1)}" y2="${(58 - (k % 5 ? 40 : 42) * s2).toFixed(1)}"/>`; }).join('');
        return `<svg class="hxgs" viewBox="0 0 120 64" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="110" y2="0">${st}</linearGradient></defs>`
          + `<path d="M10 58 A50 50 0 0 1 110 58" fill="none" stroke="url(#${id})" stroke-width="8" stroke-linecap="round"/><g class="tk">${ticks}</g>`
          + `<g class="nd"><line x1="60" y1="58" x2="60" y2="16"/><circle cx="60" cy="58" r="4.5"/></g></svg>`; }
      const RC = { 'Strong sell': 'ss', Sell: 's', Neutral: 'n', Buy: 'b', 'Strong buy': 'sb' };
      let rT = 0; const rate = async () => { clearTimeout(rT); const want = iv; let r; try { r = await (await fetch('/api/ratings?iv=' + encodeURIComponent(want), { credentials: 'same-origin' })).json(); } catch { r = null; }
        if (want !== iv) return; const R = (r && r.ratings) || {}, ok = SY.every(([sy]) => R[sy] && R[sy].word);
        ga.classList.toggle('rated', ok); [...ga.children].forEach((b, i) => { const x = R[SY[i][0]], w = b.querySelector('.hxgr'); if (!w) return; w.textContent = ok ? x.word : ''; w.className = 'hxgr' + (ok ? ' r-' + RC[x.word] : '');
          const v = ok && typeof x.v === 'number' ? x.v : 0, col = gcol(v), nd = b.querySelector('.hxgs .nd'); w.style.color = ok ? col : ''; w.style.textShadow = ok && Math.abs(v) > .5 ? `0 0 8px ${col}` : '';
          if (nd) nd.style.transform = `rotate(${(v * 90).toFixed(1)}deg)`;
          const q = b.querySelector('.hxgq'); if (q) { const has = x && typeof x.px === 'number'; q.classList.toggle('has', !!has); if (has) { q.querySelector('b').textContent = x.px.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); const c = q.querySelector('i'), ch = typeof x.ch === 'number' ? x.ch : null; c.textContent = ch == null ? '' : (ch > 0 ? '+' : '') + ch.toFixed(2) + '%'; c.className = ch > 0 ? 'pos' : ch < 0 ? 'neg' : ''; } } });
        rT = setTimeout(tick, POLL[iv] || 60000); };
      // near-live (J 6:45pm ET 14 Dec): short timeframes re-read every 10s, the needle glides between readings; paused while the tab is hidden
      const POLL = { '1m': 10000, '5m': 10000, '15m': 20000, '1h': 30000, '1D': 60000 };
      const tick = () => { if (!ga.isConnected) return; if (document.hidden) { rT = setTimeout(tick, 5000); return; } rate(); };
      gb.querySelector('.hmh').addEventListener('click', e => { const b = e.target.closest('.hmseg button'); if (!b) return; iv = b.dataset.v; try { localStorage.setItem(GK, iv); } catch { /* private */ } draw(); });
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); draw(); } }, { rootMargin: '300px' }); io.observe(gb); }
    // Live news: the newest posts of #live-newsfeed, with an on/off switch that is remembered
    const newsStyle=document.createElement('style');newsStyle.textContent=`
html body #mout .hx-news .hxseg{display:grid;grid-template-columns:1fr 1.36fr;gap:4px;padding:4px;border:1px solid #24312d;background:#050809;border-radius:11px;width:100%;flex:none}
html body #mout .hx-news .hxseg button{border-radius:8px;padding:9px 2px;font:700 12px Inter,system-ui;letter-spacing:0;text-transform:none;white-space:normal;min-width:0;color:#a4b2ae;background:none}
html body #mout .hx-news .hxseg button.on{color:#05160b;background:linear-gradient(110deg,#91ff44,#34eebb)}
#mout .hx-news .news-meta,#mout .hx-news #hxecoday{display:flex;justify-content:space-between;gap:6px;font:600 10px/1.5 monospace;letter-spacing:.7px;color:#a5b9b0;text-transform:uppercase;padding:3px 4px 10px;flex:none;flex-wrap:wrap}
#mout .news-meta b{color:#87fdb5}
#mout .hx-news #hxnews,#mout .hx-news #hxeco{scrollbar-width:thin;scrollbar-color:#344a42 transparent;padding:0 3px 6px;overflow:auto;min-width:0;overflow-anchor:none}
#mout #hxnews .story{display:block;padding:0!important;margin:0;background:transparent;border:0;border-top:1px solid #24312e;white-space:normal}
#mout #hxnews .story button{display:block;cursor:pointer;text-align:left;padding:13px 2px;width:100%;color:#eef4f1;background:none;border:none;font:600 13px/1.47 Inter,system-ui;white-space:normal;overflow-wrap:anywhere}
#mout #hxnews .story button:hover{color:#afffc4}
#mout #hxnews .story button span{display:flex;gap:5px;align-items:center;color:#83ebbc;font:650 10px monospace;letter-spacing:.5px;margin-bottom:7px}
#mout #hxnews .story button time{margin-left:auto;font:11px monospace;color:#a2b7af;white-space:nowrap}
#mout #hxnews .story button i{font:16px system-ui;color:#88ba9e}
#mout #hxnews .story .story-body{font:12px/1.55 Inter,system-ui;color:#bdcdc6;padding:0 4px 12px;overflow-wrap:anywhere;white-space:pre-wrap}
#mout #hxnews .story-body[hidden]{display:none!important}
#mout #hxnews .story-body small{display:block;color:#84e8bf;font:11px monospace;margin-top:9px}
#mout #hxeco .hxday{opacity:1;background:none;padding:0 3px;border:0;margin:0 0 9px}
#mout #hxeco .hxday h4{display:flex;justify-content:space-between;color:#dce9e6;font:700 11px monospace;letter-spacing:1px;text-transform:uppercase;padding:10px 0;margin:0}
#mout #hxeco .hxev{gap:0}
#mout #hxeco .hxev li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;background:transparent;padding:12px 3px;border:0;border-top:1px solid #23302b;border-radius:0}
#mout #hxeco .hxev li>div{grid-column:1/-1;grid-row:2;overflow-wrap:anywhere}
#mout #hxeco .hxev li time{font:600 12px monospace;color:#ddece5;white-space:normal}
#mout #hxeco .hxev li em{font:600 10px monospace;text-transform:none;letter-spacing:0;background:color-mix(in srgb,var(--c) 11%,transparent);color:var(--c);border-radius:6px;padding:4px 6px;grid-column:2;grid-row:1;justify-self:end}
#mout #hxeco .hxev li b{font:650 13px/1.4 system-ui}
#mout #hxeco .hxev li span{display:block;margin-top:4px;color:#aec0b8;font:12px/1.45 Inter,system-ui}
#mout #hxeco li.finished{opacity:.62}
#mout #hxeco li.finished time:before{content:'✓ '}
#mout #hxeco li.next-release{background:linear-gradient(110deg,#172f24,#0b1817);border:1px solid #497d55;border-radius:12px;box-shadow:inset 3px 0 #81ff68;padding:12px;margin:4px 0}
#mout #hxeco li.next-release time:before{content:'● NEXT UP';display:block;color:#93ff8b;font:700 10px monospace;letter-spacing:1px;margin-bottom:6px}
@media(prefers-reduced-motion:no-preference){#mout #hxnews li.news-arrived{animation:feedArrival 1.6s ease-out}@keyframes feedArrival{from{background:#245739;transform:translateY(-6px)}to{background:transparent;transform:none}}}
`;el.append(newsStyle);
    const newsList=$('hxnews');newsList.insertAdjacentHTML('beforebegin','<div class="news-meta"><b>● Headlines</b><span>Newest first</span></div>');
    const relativeNews=()=>{for(const t of newsList.querySelectorAll('time[data-stamp]')){
      const m=Math.max(0,Math.floor((Date.now()-Number(t.dataset.stamp))/60000));
      t.textContent=m<1?'Just now':m<60?m+' min ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago';
    }};
    const newsTimer=setInterval(()=>{if(!newsList.isConnected)clearInterval(newsTimer);else if(!document.hidden)relativeNews()},15000);
    let lastNews=0,loadingNews=false;
    const news=async()=>{
      const ul=newsList;if(!ul.isConnected||nbox.dataset.mode!=='live'||loadingNews)return;
      loadingNews=true;const r=await J('/api/chat?ch='+NEWS_CH);loadingNews=false;
      if(!Array.isArray(r?.messages)){if(!ul.querySelector('.story'))ul.innerHTML='<li class="note">'+(t2?'The news feed isn’t available right now.':'Live news is part of ALL-ACCESS.')+'</li>';return}
      const rows=r.messages.map(m=>({m,text:String(m.text||m.embeds?.[0]?.text||m.embeds?.[0]?.title||'').trim(),stamp:Date.parse(m.at)})).filter(x=>x.text).sort((a,b)=>b.stamp-a.stamp).slice(0,25);
      if(!rows.length){ul.innerHTML='<li class="note">No headlines yet.</li>';return}
      const old=new Map([...ul.querySelectorAll('.story')].map(e=>[e.dataset.key,e]));
      ul.querySelector('.note')?.remove();const first=ul.querySelector('.story'),before=first?.getBoundingClientRect().top,scroll=ul.scrollTop;
      rows.forEach(({m,text,stamp},i)=>{
        const key=String(m.id||m.at+'-'+text.slice(0,40));let item=old.get(key);old.delete(key);
        if(!item){item=document.createElement('li');item.dataset.key=key;item.className='story'+(lastNews&&stamp>lastNews?' news-arrived':'');
          item.innerHTML='<button type="button" aria-expanded="false"><span><time></time><i aria-hidden="true">＋</i></span></button><div class="story-body" hidden></div>';
          const b=item.firstChild,body=item.lastChild;
          b.onclick=()=>{body.hidden=!body.hidden;b.setAttribute('aria-expanded',String(!body.hidden));b.querySelector('i').textContent=body.hidden?'＋':'−'};
        }
        const b=item.firstChild,body=item.lastChild,t=b.querySelector('time');
        if(item._text!==text||item._formatted!==!!HX.fmt){
          item._text=text;item._formatted=!!HX.fmt;
          const clean=text.replace(/[*_]/g,'').trim(),head=clean.split('\n')[0].trim()||clean;
          const title=head.length>100?head.slice(0,97)+'…':head;
          const topic=/\b(oil|crude|opec|energy)\b/i.test(head)?['Energy','#ffb274']:/\b(gold|silver|metals)\b/i.test(head)?['Metals','#ffda67']:/\b(yields?|rates?|treasury|fed)\b/i.test(head)?['Rates','#76bdff']:/\b(stocks?|shares|equities|nasdaq|s&p)\b/i.test(head)?['Equities','#85ff88']:['News','#7ae7da'];
          b.firstChild.firstChild===t?b.firstChild.prepend(topic[0].toUpperCase()):b.firstChild.firstChild.textContent=topic[0].toUpperCase();b.firstChild.style.color=topic[1];
          if(b.lastChild===b.firstChild)b.append(title);else b.lastChild.textContent=title;
          const date=new Date(stamp),exact=Number.isFinite(stamp)?date.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET':'';
          if(exact)t.dataset.stamp=stamp;t.title=exact;
          body.innerHTML=HX.fmt?HX.fmt(text):esc(text);const foot=document.createElement('small');foot.textContent=exact;body.append(foot);
        }
        if(ul.children[i]!==item)ul.insertBefore(item,ul.children[i]||null);
      });
      old.forEach(item=>item.remove());lastNews=Math.max(lastNews,...rows.map(x=>x.stamp||0));relativeNews();
      if(scroll>5&&first?.isConnected)ul.scrollTop=scroll+ (first.getBoundingClientRect().top-before)*ul.offsetHeight/ul.getBoundingClientRect().height;
    };
    // News countdown inside the news box (J 7:55pm ET 14 Dec: "tie that into the economic news").
    // Calm (green) > 15 min · heads up (amber) <= 15 min · NO NEW TRADES (red) 2 min either side of a high-impact release · just out (let it settle, 10 min).
    const newsClock = (sched, ti) => { const cd = $('hxcd'); if (!cd || !sched.length) return;
      const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], NY = 'America/New_York';
      const p = new Intl.DateTimeFormat('en-US', { timeZone: NY, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()), g = k => +p.find(x => x.type === k).value;
      const off = dt => { const z = new Intl.DateTimeFormat('en-US', { timeZone: NY, timeZoneName: 'shortOffset' }).formatToParts(dt).find(x => x.type === 'timeZoneName').value.match(/([+-]\d+)(?::(\d+))?/); return z ? (+z[1]) * 60 + Math.sign(+z[1]) * (+(z[2] || 0)) : -300; };
      const ev = sched.map(x => { const [d, t] = String(x.when || '').split(' '), di = DOW.indexOf(d), m = String(t || '').match(/^(\d{1,2})(?::(\d\d))?\s*(am|pm)$/i); if (di < 0 || !m) return null;
        let dd = di - ti; if (ti === 0 || ti === 6) dd = (di - ti + 7) % 7;
        const h = (+m[1] % 12) + (/pm/i.test(m[3]) ? 12 : 0), u = Date.UTC(g('year'), g('month') - 1, g('day') + dd, h, +(m[2] || 0));
        return { at: u - off(new Date(u)) * 6e4, hi: x.tone === 'r', what: x.what, tm: t.replace(/(am|pm)$/i, s => ' ' + s.toUpperCase()), d }; }).filter(Boolean).sort((a, b) => a.at - b.at);
      if (!ev.length) return;
      const hms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
      const when = e => (e.d === DOW[ti] ? '' : e.d + ' ') + e.tm;
      const draw = () => { const now = Date.now(), win = ev.find(e => e.hi && now >= e.at - 12e4 && now < e.at + 12e4), out = ev.filter(e => e.hi && now >= e.at + 12e4 && now < e.at + 6e5).pop(), nx = ev.find(e => e.at > now);
        let st, html;
        if (win) { st = 'red'; html = `<b>⛔ NO NEW TRADES</b><span>${esc(win.what)} ${now < win.at ? 'in ' + hms((win.at - now) / 1e3) : 'is out'}</span><small>window ends ${hms((win.at + 12e4 - now) / 1e3)}</small>`; }
        else if (out) { st = 'amb'; html = `<b>+${hms((now - out.at) / 1e3)}</b><span>${esc(out.what)} is out · let it settle</span><i class="hxcdbar"><i style="width:${Math.min(100, (now - out.at) / 6e3)}%"></i></i>${nx ? `<small>Next: ${esc(nx.what)} in ${hms((nx.at - now) / 1e3)}</small>` : ''}`; }
        else if (nx) { const s = (nx.at - now) / 1e3, nx2 = ev[ev.indexOf(nx) + 1]; st = s <= 900 ? 'amb' : 'calm';
          html = `<b>${hms(s)}</b><span>${esc(nx.what)} · ${esc(when(nx))}${nx.hi ? '<em>HIGH</em>' : ''}</span><small>${s <= 900 ? (nx.hi ? 'Heads up · no new entries 2 min before' : 'Heads up') : nx2 ? 'then ' + esc(nx2.what) + ' ' + esc(when(nx2)) : ''}</small>`; }
        else { cd.hidden = true; return; }
        cd.hidden = false; cd.className = 'hxcd ' + st; cd.innerHTML = html; };
      draw(); clearInterval(HX.cd); HX.cd = setInterval(() => { if (!document.hidden) draw(); }, 1000); };
    const ecoToday = () => { const bx = $('hxeco'), td = bx && bx.querySelector('.hxday.today'); if (td && bx.offsetHeight) bx.scrollTop = Math.max(0, td.offsetTop - 4); };
    // Game plan box: Game plan / Live switch (J 4:32pm ET 14 Dec). Live = placeholder until the live data feed is connected.
    { const gp = el.querySelector('.hx-gp'), pm = gp.querySelector('.hxpm'); let m = 'plan'; try { m = localStorage.getItem('oneind_home_planmode') === 'live' ? 'live' : 'plan'; } catch { /* private */ }
      // LIVE = a working TradingView chart (J 11:50am ET 15 Dec). TradingView does not allow its signed-in site inside another page,
      // so this is their free chart (timeframes, drawing tools, built-in indicators; no login, no invite-only scripts), and the
      // "Open my TradingView" button opens the member's own signed-in chart in a window beside the dashboard. Loaded on first use.
      const lv = gp.querySelector('#hxgplive'); let tvOn = false;
      const tvLive = () => { if (tvOn || !t2) return; tvOn = true;
        lv.innerHTML = '<div class="hxtv"><div class="hxtvb"><span>Free TradingView chart. For your own layouts and #1STRAT, open your TradingView.</span><button type="button" class="btn sm" data-tvopen>Open my TradingView ↗</button></div><div class="hxtvc"><div class="tradingview-widget-container" style="height:100%;width:100%"><div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div></div></div></div>';
        const sc = document.createElement('script'); sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'; sc.async = true;
        sc.textContent = JSON.stringify({ autosize: true, symbol: 'OANDA:SPX500USD', interval: '5', timezone: 'America/New_York', theme: 'dark', style: '1', locale: 'en', backgroundColor: '#050806', gridColor: 'rgba(35,48,37,.35)', allow_symbol_change: true, hide_side_toolbar: false, withdateranges: true, save_image: false, calendar: false, watchlist: ['OANDA:SPX500USD', 'OANDA:NAS100USD', 'OANDA:US30USD', 'OANDA:XAUUSD', 'TVC:USOIL'], support_host: 'https://www.tradingview.com' });
        lv.querySelector('.tradingview-widget-container').append(sc);
        lv.querySelector('[data-tvopen]').onclick = () => { const w = Math.min(1200, Math.round(screen.availWidth * .55)), h = Math.round(screen.availHeight * .9); window.open('https://www.tradingview.com/chart/', 'oneind_tv', `popup=yes,width=${w},height=${h},left=${Math.max(0, screen.availWidth - w)},top=0`); }; };
      const show = () => { gp.classList.toggle('live', m === 'live'); if (m === 'live') tvLive(); pm.querySelectorAll('button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); if (m === 'plan') dispatchEvent(new Event('resize')); };
      show(); pm.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; m = b.dataset.v; try { localStorage.setItem('oneind_home_planmode', m); } catch { /* private */ } show(); }; }
    const nbox = el.querySelector('.hx-news'), seg = () => nbox.querySelectorAll('.hxseg button').forEach(b => { const on = b.dataset.m === nbox.dataset.mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    seg(); nbox.querySelector('.hxseg').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; nbox.dataset.mode = b.dataset.m; try { localStorage.setItem('oneind_home_newsmode', b.dataset.m); } catch { /* private */ } seg(); news(); ecoToday(); };
    setTimeout(news, 600); setInterval(() => { if (document.body.dataset.page === 'home' && !document.hidden) news(); }, 30000);
  };
  // Welcome page after login (J 11:54am 14 Dec): "Welcome back, NAME" + a 2x2 of the apps to pick from
  const welcomeTab = el => {
    const t2 = A.tier >= 2 || u.admin, I = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
    // J's sketch 12:32pm 14 Dec: four tall cards in a row = title on top, a picture of the page, a short description under it.
    // Pictures are assets/welcome/<key>.jpg (placeholders shot from the test site until J sends his own; same file names).
    const APPS = [
      ['/members/', '#1DASHBOARD', 'dashboard', 'Discord|Alerts|Stream|Game plan|News', !t2],
      ['/members/digest/', 'Market Digest', 'digest', 'Levels|Charts|News|Week ahead', !t2],
      ['/members/journal/', 'Journal', 'journal', 'Log trades|Report card|Streaks|Badges', false],
      ['/members/props/', 'Prop Tracker', 'props', 'Every account|Payouts|Break-even|Tax sheet', !t2],
      ['/members/tools/', 'Trading Plan', 'tools', 'Risk per trade|Max stops|Prop accounts', false],
      ['/members/calendar/', 'Calendar', 'calendar', 'News|Streams|Holidays|Rolls', false],
      ['/members/resources/', 'Resources', 'resources', 'Quickstart|Courses|Videos', false]];
    const bull = document.querySelector('.dbull');
    const ranked = RANKS && LVS.length;
    const rankLabel = ranked ? '<a class="level-title" href="/members/level/" data-go>MEMBER LEVEL' + (LV ? ' · <b style="color:' + LV.color + '">' + esc(LV.name.toUpperCase()) + '</b>' : '') + '</a>' : '';
    const progress = ranked ? '<a class="wl-road" href="/members/level/" data-go title="Your member level">' + road() + '</a>' : '';
    el.innerHTML = `<style>

.wl .welcome-banner{display:flex;align-items:center;justify-content:space-between;background:radial-gradient(ellipse at 79% 125%,#19442470,transparent 52%),linear-gradient(110deg,#0f1612,#070a09);border:1px solid #26382b;border-radius:20px;position:relative;isolation:isolate;overflow:hidden;padding:28px 34px;gap:8px}
.welcome-banner:before{content:'';position:absolute;inset:0;background-image:linear-gradient(#85ff8012 1px,transparent 1px),linear-gradient(90deg,#85ff8012 1px,transparent 1px);background-size:30px 30px;mask-image:linear-gradient(90deg,transparent 25%,#000);z-index:-1}
.welcome-banner .wl-h{font-size:clamp(30px,4vw,54px)!important;line-height:1.1;margin:10px 0 18px!important}.welcome-banner .wl-k{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.welcome-banner time,.zone-tag{color:#a6b8ab;font:600 11px ui-monospace,monospace;letter-spacing:1px;text-transform:uppercase}.welcome-banner .wl-bull{width:260px!important;height:172px!important;flex:none;margin-right:4%;display:grid;place-items:center}.welcome-banner .dbull{display:block!important;width:100%!important;max-width:100%!important;height:auto!important;mix-blend-mode:screen}
.zone-row{display:flex;align-items:center;justify-content:space-between;margin:0 0 13px}.zone-row h2{font-size:21px;margin:0;letter-spacing:-.7px}
.wl .wl-grid>a.wl-app{min-height:0!important;height:auto!important;padding:20px 12px!important;gap:12px!important;border-radius:16px!important}.wl .wl-grid>a.wl-app>b{font-size:clamp(17px,1.6vw,23px)!important}.wl .wl-grid>a.wl-app .wl-art{width:100%!important;max-width:236px!important}.wl .wl-grid>a.wl-app .wl-tags{min-height:48px!important;align-content:center}.wl .wl-grid>a.wl-app .wl-tags i{font-size:11px!important}.wl .wl-grid>a.wl-app:hover{border-color:#7fff51!important}
@media(max-width:850px){.welcome-banner .wl-bull{width:168px!important;height:130px!important;margin:0}.wl .welcome-banner{padding:22px}.wl .wl-grid>a.wl-app{flex:0 0 calc(50% - 8px)!important;max-width:calc(50% - 8px)!important}}
@media(max-width:620px){.wl .welcome-banner{padding:20px 14px}.welcome-banner .wl-h{max-width:65%;font-size:29px!important}.welcome-banner .wl-bull{position:absolute;right:4px;top:28px;width:32%!important;height:95px!important}.welcome-banner .wl-k{gap:6px;font-size:10px!important}.welcome-banner time{font-size:9px}.wl .wl-grid>a.wl-app{padding:14px 7px!important}.wl .wl-grid>a.wl-app>b{font-size:15px!important}.wl .wl-grid>a.wl-app .wl-tags i{font-size:9px!important}.wl > .wl-grid{gap:10px!important}}
.wl .zone-row h2{font-size:23px!important;line-height:1.2!important;letter-spacing:-.6px!important}body[data-page=welcome]>.sec{padding-top:22px!important}.wl .welcome-banner{padding-block:18px}.wl .zone-row{margin-bottom:11px}.wl .wl-grid>a.wl-app{background:linear-gradient(155deg,#0f1812,#090d0b)!important} @media(max-width:740px){body[data-page=welcome]>.sec{padding-top:12px!important}.wl .zone-row h2{font-size:19px!important}}
.wl>.welcome-banner+.zone-row{margin-top:22px}.wl-grid>a:has([data-art="dashboard"]){--tone:123 255 83}
.wl-grid>a:has([data-art="digest"]){--tone:80 174 255}
.wl-grid>a:has([data-art="journal"]){--tone:183 138 255}
.wl-grid>a:has([data-art="props"]){--tone:255 186 66}
.wl-grid>a:has([data-art="tools"]){--tone:48 233 209}
.wl-grid>a:has([data-art="calendar"]){--tone:255 115 133}
.wl-grid>a:has([data-art="resources"]){--tone:249 136 66}
.wl .wl-grid>a.wl-app{background:radial-gradient(ellipse 115% 92% at 50% -14%,rgb(var(--tone)/.19),transparent 90%),linear-gradient(rgb(var(--tone)/.035),rgb(var(--tone)/.02)),#090b0e!important;border-color:rgb(var(--tone)/.38)!important;box-shadow:inset 0 1px 0 rgb(var(--tone)/.13)!important}
.wl .wl-grid>a.wl-app>b{color:color-mix(in srgb,rgb(var(--tone)) 76%,white)!important;text-shadow:0 0 24px rgb(var(--tone)/.18)!important}
.wl .wl-grid>a.wl-app .wl-tags i{color:color-mix(in srgb,rgb(var(--tone)) 44%,white)!important;background:rgb(var(--tone)/.075)!important;border-color:rgb(var(--tone)/.29)!important;box-shadow:inset 0 1px 0 rgb(var(--tone)/.05)!important}
.wl .wl-grid>a.wl-app:is(:hover,:focus-visible){border-color:rgb(var(--tone)/.89)!important;box-shadow:0 6px 30px rgb(var(--tone)/.13),inset 0 0 24px rgb(var(--tone)/.07)!important}

.wl .welcome-banner{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:0!important;padding:14px 32px 4px!important}
.welcome-banner .wl-h{margin:9px 0 11px!important}.welcome-banner .wl-tx{min-width:0}.welcome-banner .wl-bull{width:190px!important;height:132px!important;margin:0 22px 0 0!important}.welcome-banner .wl-bull .dbull{max-width:174px!important}
.welcome-banner .level-title{font:700 11px/1.4 ui-monospace,monospace;letter-spacing:1.6px;color:#acb9b1;text-decoration:none;display:inline-block}
.wl .welcome-banner .wl-road{grid-column:1/-1;display:block!important;width:100%!important;min-width:0;margin:0!important;padding:0!important;background:none!important;box-shadow:none!important;border:none!important;transform:none!important}
.wl .welcome-banner .road{margin-top:30px!important}
.wl .wl-grid>a.wl-app{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:1fr auto 1fr!important;justify-items:center!important;align-items:center!important;gap:6px!important;padding:6px 12px!important}
.wl .wl-grid>a.wl-app .wl-art{margin:0 auto!important;align-self:center!important;justify-self:center!important;min-width:0!important}.wl .wl-grid>a.wl-app .wl-tags{margin:0!important;min-height:60px!important;align-items:center!important;align-content:center!important;justify-content:center!important}.wl .wl-grid>a.wl-app>b{margin:0!important;text-align:center}
@media(max-width:740px){.wl .welcome-banner{padding:15px 10px 4px!important}.welcome-banner .wl-bull{width:124px!important;height:98px!important;margin:0!important}.welcome-banner .wl-tx{padding-left:6px}.wl .wl-grid>a.wl-app{padding:5px 7px!important}.welcome-banner .level-title{font-size:10px;letter-spacing:1px}}
@media(max-width:620px){.wl .welcome-banner{grid-template-columns:100%}.welcome-banner .wl-bull{width:29%!important;top:24px!important;right:8px!important}.welcome-banner .wl-h{margin-block:8px!important}.wl .welcome-banner .wl-road{overflow-x:auto!important}.wl .welcome-banner .road{margin-top:36px!important}}
.wl .welcome-banner .wl-tx,.wl .welcome-banner .wl-tx :is(.wl-k,.wl-h,.level-title){text-align:left!important}.wl .welcome-banner .wl-tx{justify-self:stretch;min-width:0}.wl .welcome-banner .wl-k{justify-content:flex-start!important}

.wl > .wl-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:14px!important}.wl .wl-grid>a.wl-app{width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important}.wl > .wl-grid>a.wl-app:has([data-art="resources"]){grid-column:span 2}.wl .wl-grid>a.wl-app .wl-art[data-art="resources"]{max-width:266px!important}@media(max-width:940px){.wl > .wl-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}}@media(max-width:520px){.wl .wl-grid>a.wl-app .wl-art[data-art="resources"]{max-width:228px!important}}

</style><div class="wl"><div class="welcome-banner"><div class="wl-tx"><p class="wl-k">MEMBER ZONE <time></time></p><h1 class="wl-h">Welcome back${u.firstName ? ', <b>' + esc(u.firstName) + '</b>' : ''}</h1>${rankLabel}</div><div class="wl-bull"></div>${progress}</div><div class="zone-row"><h2>Your tools</h2></div>
      ${(() => { const card = ([href, name, key, sub, lk]) => `<a class="wl-app${lk ? ' lk' : ''}" href="${href}" data-go><b>${name}${lk ? LOCKI : ''}</b><span class="wl-art" data-art="${key}"${lk ? ' data-lk="1"' : ''}><span class="wa"></span></span><span class="wl-d wl-tags">${lk ? '<i>ALL-ACCESS</i>' : sub.split('|').map(x => `<i>${x}</i>`).join('')}</span></a>`;
        const open = APPS.filter(x => !x[4]), shut = APPS.filter(x => x[4]);
        // Tier 1 (J 2:47am ET 15 Dec): only their open pages as big cards; the locked ones small, down the side
        return shut.length ? `<div class="wl-split"><div class="wl-grid wl-main">${open.map(card).join('')}</div><aside class="wl-side"><p class="wl-sk">${LOCKI} ALL-ACCESS</p>${shut.map(card).join('')}<a class="btn sm wl-up" href="/pricing/">Upgrade</a></aside></div>` : `<div class="wl-grid">${APPS.map(card).join('')}</div>`; })()}</div>`;
    const clock = el.querySelector('.welcome-banner time');
    const eastern = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const showTime = () => { if(clock.isConnected) clock.textContent = eastern.format(new Date()) + ' ET'; };
    showTime(); setInterval(showTime,10000);
    if (bull) { const c = bull.cloneNode(true); c.innerHTML = c.innerHTML.replace(/(id="|url\(#|href="#)/g, '$1wl'); el.querySelector('.wl-bull').append(c); }
    // moving pictures (J's picks 1:15pm 14 Dec): assets/welcome-art.js
    import('/assets/welcome-art.js?v=6').then(W => el.querySelectorAll('[data-art]').forEach(s => { s.innerHTML = W.art(s.dataset.art, !!s.dataset.lk); })).catch(() => {});
    el.addEventListener('click', e => { const a = e.target.closest('a[data-go]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (show(new URL(a.href).pathname, true)) { e.preventDefault(); scrollTo(0, 0); } });
  };
  const renderPage = (PAGE, out) => {
  if (PAGE === 'welcome') welcomeTab(out);
  const LK = PAGE => LOCKED.includes(Object.keys(TABS).find(k => TABS[k][0] === PAGE));
  if (PAGE === 'home') { homeTab(out); if (LK('home')) lockIt(out, 'The Dashboard', 'Everything on one screen with ALL-ACCESS: every Discord channel, live alerts, the stream, the game plan and the news.'); }
  if (PAGE === 'dash') { out.innerHTML = dash(); loadDaily(); loadAlerts(); }
  if (PAGE === 'live') { out.innerHTML = '<div id="lvout"></div>'; liveTab(out.querySelector('#lvout')); }
  if (PAGE === 'channels') { // Discord chats on the site (J 4:24pm ET 13 Dec)
    out.innerHTML = '<div id="cxout"></div>';
    import('/assets/chat.js?v=24').then(C => C.mount(out.querySelector('#cxout'))).catch(e => { console.error(e); out.innerHTML = '<p class="note">The channels didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'journal') { // trade journal (J 7:54pm ET 14 Dec)
    out.innerHTML = '<div id="jrout"></div>';
    import('/assets/journal.js?v=115').then(J => J.mount(out.querySelector('#jrout'))).catch(e => { console.error(e); out.innerHTML = '<p class="note">The journal didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'tools') { // J 6:14pm ET 15 Dec: new tab, open to every tier
    out.innerHTML = '<div id="toolsout"><p class="note">Loading…</p></div>';
    import('/assets/tools.js?v=61-8cd1412').then(M => M.mount(out.querySelector('#toolsout'))).catch(e => { console.error(e); out.innerHTML = '<p class="note">The tools didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'calendar') { // J 6:14pm ET 15 Dec: new tab, open to every tier
    out.innerHTML = '<div id="calendarout"><p class="note">Loading…</p></div>';
    import('/assets/calendar.js?v=44').then(M => M.mount(out.querySelector('#calendarout'))).catch(e => { console.error(e); out.innerHTML = '<p class="note">The calendar didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'recaps') { // J 6:14pm ET 15 Dec: new tab, open to every tier
    out.innerHTML = '<div id="recapsout"><p class="note">Loading…</p></div>';
    import('/assets/recaps.js?v=3').then(M => M.mount(out.querySelector('#recapsout'))).catch(e => { console.error(e); out.innerHTML = '<p class="note">The recaps didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'props') { // prop firm tracker (J 8:14pm ET 14 Dec)
    out.innerHTML = '<div id="ptout"></div>';
    import('/assets/props.js?v=169-compact').then(P => { P.mount(out.querySelector('#ptout'), { locked: LK('props') }); if (LK('props')) lockIt(out.querySelector('#ptout'), 'The Prop tracker', 'Track every prop firm account with ALL-ACCESS: evals, funded and live, payouts vs spent, your break-even day and a tax sheet. The numbers here are made up.'); }).catch(e => { console.error(e); out.innerHTML = '<p class="note">The prop tracker didn\'t load. Refresh to try again.</p>'; });
  }
  if (PAGE === 'resources') {
    out.innerHTML = resources();
    const css = h => new Promise(r => { if (document.querySelector(`link[href^="${h.split('?')[0]}"]`)) return r(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = r; l.onerror = r; document.head.appendChild(l); });
    Promise.all([import('/assets/resources.js?v=20'), css('/assets/qs-themes.css?v=30x')]).then(([R]) => {
      const skin = 1; // Neon (J's pick 13 Dec)
      R.mount(out.querySelector('#rxout'), { tier: qsTier, skin, full: A.tier >= 2 || u.admin });
      // Recaps live inside Resources now (J 8:17pm ET 15 Dec), under everything else
      import('/assets/recaps.js?v=3').then(M => M.mount(out.querySelector('#recapsout'))).then(() => { if (location.hash === '#recaps') out.querySelector('#recapsout')?.scrollIntoView(); }).catch(e => console.error(e));
      out.querySelectorAll('[data-qt]').forEach(b => b.onclick = () => {
        out.querySelectorAll('[data-qt]').forEach(x => x.classList.toggle('on', x === b));
        R.mount(out.querySelector('#rxout'), { tier: qsTier, qsTier: +b.dataset.qt, skin });
      });
    });
  }
  if (PAGE === 'account') { out.innerHTML = account(); tvBox(out.querySelector('#actv')); out.addEventListener('click', e => { const a = e.target.closest('a[data-go]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; if (show(new URL(a.href).pathname, true)) { e.preventDefault(); scrollTo(0, 0); } }); }
  if (PAGE === 'level') { out.innerHTML = levelPage(); loadBoard(out); const sb = out.querySelector('[data-share]'); if (sb && LV) sb.onclick = () => shareImg(LV, LV.exact || LV.level); }
  if (PAGE === 'bank') {
    const m = document.getElementById('mmsg'), say = t => { m.textContent = t; m.hidden = false; };
    if (q.get('refmade')) say('🎟️ Your code is live. Share it and you earn on every payment it brings in.');
    if (q.get('refchanged')) say('✅ Code changed. Your old code no longer works; share the new one.');
    if (q.get('refdeleted')) say('Code deleted. You can make a new one anytime. People who joined with it still earn for you.');
    if (q.get('referror') && errors[q.get('referror')]) say('⚠️ ' + errors[q.get('referror')]);
    out.innerHTML = `<div class="members">${bankPage()}</div>`;
  out.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied ✓'; } catch { prompt('Copy your link:', b.dataset.copy); }
    });
    const bmsg = document.getElementById('bmsg');
    const bank = async (body, btn) => {
      btn.disabled = true;
      let res;
      try { res = await (await fetch('/api/bank', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); }
      catch { res = { error: 'Network error. Try again.' }; }
      bmsg.textContent = res.ok ? '✅ ' + res.message : '⚠️ ' + res.error; bmsg.hidden = false;
      if (res.ok) setTimeout(() => location.reload(), 2000); else btn.disabled = false;
    };
    const bc = document.getElementById('bcredit'), bw = document.getElementById('bwd'), wf = document.getElementById('wdform');
    const chg = document.getElementById('chg'), delf = document.getElementById('delf');
  if (chg) chg.onclick = () => { const f = document.getElementById('chgf'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input[name=code]').focus(); };
  if (delf) delf.onsubmit = e => { if (!confirm('Delete your code? Buyers can\'t use it anymore. People who already joined with it keep earning for you.')) e.preventDefault(); };
  if (bc) bc.onclick = () => bank({ action: 'credit' }, bc);
    if (bw) bw.onclick = () => { wf.hidden = false; wf.querySelector('input').focus(); };
    if (wf) wf.onsubmit = e => { e.preventDefault(); bank({ action: 'withdraw', method: wf.querySelector('input').value }, wf.querySelector('button')); };
  
  }
  };

  // Tabs switch in place, no page reload (J 12:03am ET 13 Dec). Each tab renders once and is kept,
  // so the dashboard (audio, chart zoom, alerts) stays as you left it.
  const TABS = { '/members/welcome/': ['welcome', 'Welcome'], '/members/': ['home', '#1DASHBOARD'], '/members/digest/': ['dash', 'Market Digest'], '/members/live/': ['live', 'Livestream'], '/members/resources/': ['resources', 'Resources'], '/members/bank/': ['bank', 'Member bank'], '/members/account/': ['account', 'Your account'], '/members/level/': ['level', 'Your level'], '/members/journal/': ['journal', 'Journal'], '/members/props/': ['props', 'Prop tracker'], '/members/tools/': ['tools', 'Trading Plan'], '/members/calendar/': ['calendar', 'Calendar'] };
  const panes = {};
  out.innerHTML = '';
  const show = (path, push) => {
    const t = TABS[path]; if (!t) return false;
    const [page, title] = t;
    Object.values(panes).forEach(el => el.hidden = true);
    if (!panes[page]) { const el = panes[page] = document.createElement('div'); el.className = 'mpane'; out.append(el); renderPage(page, el); }
    panes[page].hidden = false; dispatchEvent(new Event('wgrelayout')); dispatchEvent(new Event('mtab'));
    document.body.dataset.page = page;
    // the bull sits in the corner on Market Digest, Journal, Prop tracker and Livestream too (J 2:02am ET 15 Dec): one copy at the end of the tabs row
    { const nav = document.querySelector('.subnav'), src = document.querySelector('.dbull'); if (nav && src && !document.querySelector('.nbull')) { const c = src.cloneNode(true); c.innerHTML = c.innerHTML.replace(/(id="|url\(#|href="#)/g, '$1nb'); c.classList.add('nbull'); nav.append(c); } }
    document.title = `${title} | Members | #1 Indicators`;
    document.querySelectorAll('.subnav a').forEach(a => a.classList.toggle('on', new URL(a.href).pathname === path));
    if (push) history.pushState({ path }, '', path);
    return true;
  };
  show(TABS[location.pathname] ? location.pathname : '/members/', false);
  // website tutorial (J 2:14am ET 15 Dec): asks members to take it the first time in; replay from Resources
  window.__mShow = show; if (!GUEST) import('/assets/tour.js?v=10').catch(() => {});
  document.querySelector('.subnav')?.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (a.closest('.sn-tg') || !document.contains(out)) return; /* nav.js swaps the page (one switch, not two); a listener left by an older page does nothing (J 12:36am ET 17 Dec "not seamless") */
    const path = new URL(a.href).pathname;
    if (path === location.pathname) { e.preventDefault(); return; }
    if (show(path, true)) e.preventDefault();
  });
  if (!window.__mzPopM) { window.__mzPopM = 1; addEventListener('popstate', () => { if (!document.querySelector('.sn-tg') && !show(location.pathname, false)) location.reload(); }); }
  // The big bull never sits on top of anything (J 4:40pm ET 13 Dec): the tabs wrap short of it and the page content starts below it.
  const keepClear = () => {
    const bull = document.querySelector('.pagehead>.dbull'), nav = document.querySelector('.subnav'), mout = document.getElementById('mout');
    if (!bull || !nav || !mout) return;
    nav.style.paddingRight = ''; mout.style.paddingTop = '';
    if (!bull.offsetWidth) return;   // hidden off the home page
    if (getComputedStyle(bull).position !== 'absolute') return;
    const b = bull.getBoundingClientRect(), v = { l: b.left + b.width * .2, t: b.top + b.height * .02, b: b.bottom - b.height * .03 };
    const tabs = [...nav.children].map(a => a.getBoundingClientRect());
    const navR = Math.max(...tabs.map(r => r.right)), navT = Math.min(...tabs.map(r => r.top));
    if (navR > v.l - 14 && navT < v.b) nav.style.paddingRight = Math.ceil(nav.getBoundingClientRect().right - v.l + 18) + 'px';
    const top = mout.getBoundingClientRect().top;
    if (top < v.b + 12) mout.style.paddingTop = Math.ceil(v.b + 12 - top) + 'px';
  };
  keepClear(); addEventListener('resize', keepClear); addEventListener('load', keepClear); addEventListener('mtab', keepClear); document.fonts?.ready.then(keepClear);
  { const ph = document.querySelector('.pagehead'); if (ph && window.ResizeObserver) new ResizeObserver(() => keepClear()).observe(ph); new MutationObserver(() => keepClear()).observe(ph || document.body, { childList: true }); }
})();
