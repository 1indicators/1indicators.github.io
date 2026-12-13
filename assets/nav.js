// Price ticker across the top of every page (TradingView ticker tape, free embed).
(() => {
  if (document.querySelector('.tkr')) return;
  const box = document.createElement('div'); box.className = 'tkr';
  box.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
  const s = document.createElement('script');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js'; s.async = true;
  s.textContent = JSON.stringify({
    symbols: [
      { proName: 'CME_MINI:ES1!', title: 'ES' }, { proName: 'CME_MINI:NQ1!', title: 'NQ' }, { proName: 'CBOT_MINI:YM1!', title: 'YM' },
      { proName: 'CME_MINI:RTY1!', title: 'RTY' }, { proName: 'COMEX:GC1!', title: 'Gold' }, { proName: 'NYMEX:CL1!', title: 'Crude' },
      { proName: 'CBOT:ZB1!', title: 'Bonds' }, { proName: 'TVC:DXY', title: 'Dollar' }, { proName: 'TVC:VIX', title: 'VIX' },
      { proName: 'BITSTAMP:BTCUSD', title: 'Bitcoin' },
    ],
    showSymbolLogo: false, isTransparent: true, displayMode: 'compact', colorTheme: 'dark', locale: 'en',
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
    document.querySelectorAll('.menu a[data-mem]').forEach(a => a.hidden = false); // Members area once logged in
    login.textContent = '';
    const dot = document.createElement('span'); dot.className = 'me-dot'; dot.textContent = (r.firstName || '?')[0].toUpperCase();
    login.append(dot, document.createTextNode(r.firstName || 'My account'));
    login.href = '/account/'; login.title = 'Your account';
    login.classList.add('me');
    if (r.member) document.querySelectorAll('.menu a.btn.sm').forEach(j => { if (j.textContent.trim() === 'Join') j.remove(); });
  } catch { /* stays "Log in" */ }
})();
