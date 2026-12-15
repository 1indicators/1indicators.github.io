// Price ticker across the top of every page (TradingView ticker tape, free embed).
(() => {
  if (document.querySelector('.tkr')) return;
  const box = document.createElement('div'); box.className = 'tkr';
  box.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
  const s = document.createElement('script');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js'; s.async = true;
  s.textContent = JSON.stringify({
    // CME futures don't show in the free embed, so these are the matching cash/CFD prices.
    symbols: [
      { proName: 'OANDA:SPX500USD', title: 'S&P 500' }, { proName: 'OANDA:NAS100USD', title: 'Nasdaq' }, { proName: 'OANDA:US30USD', title: 'Dow' },
      { proName: 'FOREXCOM:US2000', title: 'Russell' }, { proName: 'OANDA:XAUUSD', title: 'Gold' }, { proName: 'TVC:USOIL', title: 'Oil' },
      { proName: 'CAPITALCOM:DXY', title: 'Dollar' }, { proName: 'CAPITALCOM:VIX', title: 'VIX' }, { proName: 'BITSTAMP:BTCUSD', title: 'Bitcoin' },
    ],
    showSymbolLogo: true, isTransparent: true, displayMode: 'regular', colorTheme: 'dark', locale: 'en',
  });
  box.firstChild.appendChild(s);
  document.body.prepend(box);
})();

const chev = (w, d, label, onOpen) => { // phones: a small arrow opens the options (J 3:05pm ET 13 Dec)
  const b = document.createElement('button'); b.type = 'button'; b.className = 'mechev'; b.setAttribute('aria-label', label); b.setAttribute('aria-expanded', 'false');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>';
  b.addEventListener('click', e => { e.preventDefault(); const on = w.classList.toggle('open'); b.setAttribute('aria-expanded', on); if (on && onOpen) onOpen(); });
  w.insertBefore(b, d);
};
// Check it out has a dropdown: the page itself + the two indicators (J 2:39pm ET 14 Dec)
document.querySelectorAll('.menu > a[href$="what-you-get/"]').forEach(a => {
  const w = document.createElement('span'); w.className = 'mewrap mz cio'; a.replaceWith(w);
  const d = document.createElement('div'); d.className = 'medrop';
  const here = location.pathname;
  if (here.startsWith('/indicators/')) a.classList.add('on');
  d.innerHTML = '<div><a href="/what-you-get/">Look inside</a><a href="/indicators/1strat/" class="mdi">#1STRAT indicator</a><a href="/indicators/companion/" class="mdi">#1STRAT Companion</a></div>';
  w.append(a, d); chev(w, d, 'Check it out pages');
});
// Top menu: when logged in, show the person's name instead of "Log in".
(async () => {
  const login = document.querySelector('.menu a.login');
  if (!login) return;
  try {
    const r = await (await fetch('/api/whoami', { credentials: 'same-origin' })).json();
    // Members zone is always in the menu; without a membership it shows locked and leads to Pricing (J 2:56pm ET 13 Dec)
    document.querySelectorAll('.menu a[data-mem]').forEach(a => {
      a.hidden = false;
      if (r.signedIn && r.member) { // members: hover shows the tabs inside (J 3:02pm ET 13 Dec)
        const w = document.createElement('span'); w.className = 'mewrap mz'; a.replaceWith(w);
        const d = document.createElement('div'); d.className = 'medrop';
        const LK = r.tier === 1 ? ' <svg class="lk" viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>' : ''; // Tier 1: ALL-ACCESS pages show a lock (J 4:47pm ET 13 Dec)
        d.innerHTML = `<div><a href="/members/">Dashboard</a><a href="/members/journal/">Journal</a><a href="/members/digest/">Market Digest${LK}</a><a href="/members/channels/">Channels</a><a href="/members/live/">Livestream${LK}</a><a href="/members/props/">Prop tracker</a><a href="/members/resources/">Resources</a></div>`;
        a.href = '/members/welcome/'; // J 12:52pm 14 Dec: Members zone opens the Welcome page; pick a card to get the tabs
        w.append(a, d); chev(w, d, 'Members zone pages'); return;
      }
      a.classList.add('locked'); a.href = '/pricing/'; a.title = 'Members only. Join to unlock.';
      a.insertAdjacentHTML('afterbegin', '<svg class="lk" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>');
    });
    if (!r.signedIn) return;
    login.textContent = '';
    const dot = document.createElement('span'); dot.className = 'me-dot'; dot.textContent = (r.firstName || '?')[0].toUpperCase();
    if (r.level) { // the circle shows their Discord level in their rank color (J 3:07am ET 13 Dec)
      dot.textContent = r.level.n; dot.classList.add('lv');
      dot.style.background = r.level.color; dot.style.boxShadow = '0 0 10px ' + r.level.color;
      dot.title = 'Level ' + r.level.n + ' · ' + r.level.name;
      if (r.level.name === 'King of the Break' || r.level.n >= 100) { // only the top rank wears the crown (J 4:06pm ET 13 Dec)
        dot.classList.add('king');
        dot.insertAdjacentHTML('beforeend', '<svg class="kcrown" viewBox="0 0 24 20" width="19" height="16" aria-hidden="true"><path d="M3 15.5L1.5 4.5l5.8 4.3L12 1.5l4.7 7.3 5.8-4.3L21 15.5z" fill="#ffd84a" stroke="#3a2a00" stroke-width="1.3" stroke-linejoin="round"/><rect x="3" y="16.3" width="18" height="2.7" rx="1" fill="#ffb400" stroke="#3a2a00" stroke-width="1"/><circle cx="12" cy="11" r="1.6" fill="#39ff14"/></svg>');
      }
      login.style.color = r.level.color; login.style.setProperty('--mc', r.level.color); // name in the rank colour (J 3:18pm ET 13 Dec)
    }
    login.append(dot, document.createTextNode(r.discordName || r.username || r.firstName || 'My account')); // Discord name when linked (J 3:10am ET 13 Dec)
    login.href = r.member ? '/members/account/' : '/account/'; login.title = 'Your account';   // J 12:52pm ET 14 Dec: the name opens your account (the 2x2 page)
    login.classList.add('me');
    // Hover the name: Account / Sign out
    const wrap = document.createElement('span'); wrap.className = 'mewrap';
    login.replaceWith(wrap);
    const drop = document.createElement('div'); drop.className = 'medrop';
    drop.innerHTML = '<div><a href="/account/">Account</a><a href="/auth/logout">Sign out</a></div>';
    wrap.append(login, drop);
    // Full menu (plan, rank, shortcuts) loads the first time it is opened.
    let filled = false;
    const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // NOTIFICATIONS (J 4:17pm ET 13 Dec): membership ending warnings at 14, 7 and 3 days left, plus failed payments.
    const NOTE_KEY = 'oneind_notes_seen';
    const notesFor = me => {
      const out = [], plan = me && me.plan, q = new URLSearchParams(location.search), test = +q.get('notetest');
      let ends = plan && plan.cancelAtPeriodEnd && plan.renews ? plan.renews * 1000 : 0;
      if (test) ends = Date.now() + (test - .5) * 864e5;   // ?notetest=14|7|3 previews a warning
      if (ends) {
        const days = Math.max(0, Math.ceil((ends - Date.now()) / 864e5)), step = days <= 3 ? 3 : days <= 7 ? 7 : days <= 14 ? 14 : 0;
        if (step) {
          const d = new Date(ends).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
          out.push({ id: 'end-' + Math.round(ends / 864e5) + '-' + step, lvl: step === 3 ? 'red' : step === 7 ? 'amber' : 'info',
            title: days === 0 ? 'Your membership ends today' : `Your membership ends in ${days} day${days === 1 ? '' : 's'}`,
            text: `Access to the Members zone and your Discord role stops on ${d}. Keep your plan to stay in.`, act: ['Keep my plan', '/api/portal'] });
        }
      }
      if (plan && plan.status === 'past_due') out.push({ id: 'pastdue-' + plan.renews, lvl: 'red', title: 'Your payment didn\'t go through', text: 'Update your card to keep your access.', act: ['Update card', '/api/portal'] });
      return out;
    };
    const seen = () => { try { return JSON.parse(localStorage.getItem(NOTE_KEY) || '[]'); } catch { return []; } };
    const badge = document.createElement('span'); badge.className = 'me-badge'; badge.hidden = true; login.append(badge);
    const showBadge = notes => { const n = notes.filter(x => !seen().includes(x.id)).length; badge.hidden = !n; badge.textContent = n; const bg = document.querySelector('.burger'); if (bg) bg.classList.toggle('has-note', !!n); login.title = n ? n + ' new notification' + (n > 1 ? 's' : '') : 'Your account'; };
    const markSeen = notes => { try { localStorage.setItem(NOTE_KEY, JSON.stringify([...new Set([...seen(), ...notes.map(x => x.id)])].slice(-40))); } catch { /* private mode */ } badge.hidden = true; login.title = 'Your account'; const bg = document.querySelector('.burger'); if (bg) bg.classList.remove('has-note'); };
    // /api/me asks Stripe, so keep its answer for 10 minutes per tab instead of asking on every page.
    let meP = null;
    const getMe = () => meP || (meP = (async () => {
      // fresh on the account page (people land there after changing their plan in Stripe)
      try { const c = JSON.parse(sessionStorage.getItem('oneind_me') || 'null'); if (c && c.id === r.id && Date.now() - c.t < 6e5 && !location.pathname.startsWith('/account')) return c.me; } catch { /* none */ }
      const me = await (await fetch('/api/me', { credentials: 'same-origin' })).json();
      try { sessionStorage.setItem('oneind_me', JSON.stringify({ t: Date.now(), id: r.id, me })); } catch { /* full */ }
      return me;
    })().catch(() => { meP = null; return null; }));
    getMe().then(me => me && me.signedIn && showBadge(notesFor(me)));
    const fill = async () => {
      if (filled) return; filled = true;
      const me = await getMe(); if (!me) { filled = false; return; }
      if (!me || !me.signedIn) return;
      const tier = (me.access && me.access.tier) || 0, plan = me.plan, u = me.user || {};
      const tn = tier === 2 ? 'ALL-ACCESS' : tier === 1 ? 'INDICATORS' : 'No membership';
      let sub = tier ? 'Active' : 'Join to unlock the Members zone';
      if (plan && plan.renews) { const d = new Date(plan.renews * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); if (plan.cancelAtPeriodEnd) sub = 'Ends ' + d; } // no renewal date (J 3:18pm ET 13 Dec)
      else if (tier && me.access.source === 'discord') sub = 'Active · External processor';
      const ext = !plan && tier && me.access.source === 'discord', mg = ext && me.access.manage;
      const acts = plan ? (plan.cancelAtPeriodEnd ? '<a href="/api/portal">Keep my plan</a>' : '<a href="/api/portal">Change plan</a>') : tier ? (mg ? '<a href="' + esc(mg.url) + '" target="_blank" rel="noopener">' + esc(mg.label) + '</a>' : '') : (u.discord ? '' : '<a href="/auth/discord">Already a member? Link Discord</a>') + '<a href="/pricing/">See plans</a>';
      const notes = notesFor(me), old = seen();
      let h = `<div class="md-notes"><small>NOTIFICATIONS</small>${notes.length ? notes.map(x => `<div class="md-note ${x.lvl}${old.includes(x.id) ? '' : ' new'}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span>${x.act ? `<a href="${esc(x.act[1])}">${esc(x.act[0])}</a>` : ''}</div>`).join('') : '<p class="md-none">You\'re all caught up.</p>'}</div>`;
      markSeen(notes);
      h += `<div class="md-plan t${tier}"><small>YOUR PLAN</small><b>${tier ? 'TIER ' + tier + ' · ' : ''}${tn}</b><span>${esc(sub)}</span>${ext ? '<span class="md-ext">Billed ' + (mg ? (mg.via === 'whop' ? 'through Whop' : 'through Discord') : 'outside the website') + '. Nothing to pay here.</span>' : ''}<p class="md-acts md-accrow"><a class="md-acct" href="${tier ? '/members/account/' : '/account/'}">Your account ›</a></p>${acts ? '<p class="md-acts">' + acts + '</p>' : ''}</div>`;
      const lv = me.level, lvs = me.levels || [];
      if (lv) {
        const cur = lv.exact || lv.level, nx = lvs.find(x => x.level > cur), base = (lvs.filter(x => x.level <= cur).pop() || { level: 0 }).level;
        const pct = nx ? Math.max(4, Math.min(100, Math.round((cur - base) / (nx.level - base) * 100))) : 100;
        h += `<a class="md-rank" href="/members/level/" style="--lc:${esc(lv.color)}"><small>YOUR RANK</small><b>LV ${cur} · ${esc(lv.name)}</b><i><em style="width:${pct}%"></em></i><span>${nx ? 'Next: ' + esc(nx.name) + ' at level ' + nx.level : 'Top rank'}</span></a>`;
      }
      // Member bank = its own block, not grouped with anything else (J 12:44pm ET 14 Dec)
      if (tier) h += '<a class="md-bank" href="/members/bank/"><small>MEMBER BANK</small><b>Share your code, earn every month <em class="md-soon">SOON</em></b></a>';
      // J 3:03pm ET 13 Dec: everything from the old Account tab lives here now.
      // J 1:16pm ET 14 Dec: no Discord / Account settings rows; the account lives inside the Your plan card
      h += '<nav>' + (u.discord ? '' : '<a class="md-up" href="/auth/discord">Link your Discord</a>')
        + (u.admin ? '<a href="/admin/">Admin</a>' : '')
        + '<a href="https://discord.gg/Gunycfzjbr" target="_blank" rel="noopener">Help</a><a class="md-out" href="/auth/logout">Sign out</a></nav>';
      drop.firstChild.innerHTML = h; drop.firstChild.classList.add('full');
    };
    chev(wrap, drop, 'Your account options', fill);
    wrap.addEventListener('mouseenter', fill); wrap.addEventListener('focusin', fill); wrap.addEventListener('touchstart', fill, { passive: true });
    if (r.member) { document.querySelectorAll('.menu a.btn.sm').forEach(j => { if (j.textContent.trim() === 'Join') j.remove(); }); document.querySelectorAll('.jbar').forEach(j => j.remove()); }
  } catch { /* stays "Log in" */ }
})();
// phones: the Join now bar slides in once the first screen is scrolled away
(() => { const j = document.querySelector('.jbar'); if (!j) return; const f = () => j.classList.toggle('on', scrollY > 520); addEventListener('scroll', f, { passive: true }); f(); })();
