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
