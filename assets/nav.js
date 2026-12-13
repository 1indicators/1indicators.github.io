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
    if (!r.signedIn) return;
    document.querySelectorAll('.menu a[data-mem]').forEach(a => a.hidden = false); // Members zone once logged in
    login.textContent = '';
    const dot = document.createElement('span'); dot.className = 'me-dot'; dot.textContent = (r.firstName || '?')[0].toUpperCase();
    if (r.level) { // Discord rank color on the profile pic + level number (J 3:05am ET 13 Dec)
      dot.style.background = r.level.color; dot.style.boxShadow = '0 0 10px ' + r.level.color;
      const lv = document.createElement('i'); lv.className = 'me-lv'; lv.textContent = r.level.n; lv.style.borderColor = r.level.color;
      dot.append(lv); dot.title = 'Level ' + r.level.n + ' · ' + r.level.name;
    }
    login.append(dot, document.createTextNode(r.firstName || 'My account'));
    login.href = '/account/'; login.title = 'Your account';
    login.classList.add('me');
    if (r.member) document.querySelectorAll('.menu a.btn.sm').forEach(j => { if (j.textContent.trim() === 'Join') j.remove(); });
  } catch { /* stays "Log in" */ }
})();
