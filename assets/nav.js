// Top menu: when logged in, show the person's name instead of "Log in".
(async () => {
  const login = document.querySelector('.menu a.login');
  if (!login) return;
  try {
    const r = await (await fetch('/api/whoami', { credentials: 'same-origin' })).json();
    if (!r.signedIn) return;
    login.textContent = '';
    const dot = document.createElement('span'); dot.className = 'me-dot'; dot.textContent = (r.firstName || '?')[0].toUpperCase();
    login.append(dot, document.createTextNode(r.firstName || 'My account'));
    login.href = '/account/'; login.title = 'Your account';
    login.classList.add('me');
    if (r.member) { const j = document.querySelector('.menu a.btn.sm[href$="pricing/"]'); if (j) j.remove(); }
  } catch { /* stays "Log in" */ }
})();
