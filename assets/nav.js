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

// Top menu: when logged in, show the person's name instead of "Log in".
(async () => {
  const login = document.querySelector('.menu a.login');
  if (!login) return;
  try {
    const r = await (await fetch('/api/whoami', { credentials: 'same-origin' })).json();
    // Members zone is always in the menu; without a membership it shows locked and leads to Pricing (J 2:56pm ET 13 Dec)
    document.querySelectorAll('.menu a[data-mem]').forEach(a => {
      a.hidden = false;
      if (r.signedIn && r.member) return;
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
    }
    login.append(dot, document.createTextNode(r.discordName || r.firstName || 'My account')); // Discord name when linked (J 3:10am ET 13 Dec)
    login.href = '/account/'; login.title = 'Your account';
    login.classList.add('me');
    // Hover the name: Account / Sign out
    const wrap = document.createElement('span'); wrap.className = 'mewrap';
    login.replaceWith(wrap);
    const drop = document.createElement('div'); drop.className = 'medrop';
    drop.innerHTML = '<div><a href="/account/">Account</a><a href="/auth/logout">Sign out</a></div>';
    wrap.append(login, drop);
    if (r.member) { document.querySelectorAll('.menu a.btn.sm').forEach(j => { if (j.textContent.trim() === 'Join') j.remove(); }); document.querySelectorAll('.jbar').forEach(j => j.remove()); }
  } catch { /* stays "Log in" */ }
})();
// phones: the Join now bar slides in once the first screen is scrolled away
(() => { const j = document.querySelector('.jbar'); if (!j) return; const f = () => j.classList.toggle('on', scrollY > 520); addEventListener('scroll', f, { passive: true }); f(); })();
