// Today's Daily Trading Mindset quote: same counting as the Discord bot (weekdays from the start date, New York time).
(async () => {
  const box = document.getElementById('dq'); if (!box) return;
  try {
    const qs = await (await fetch('/assets/quotes.json')).json();
    const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    const day = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
    const start = day('2026-12-13'), today = day(ny);
    let n = 0; for (let d = start; d < today; d++) { const w = new Date(d * 864e5).getUTCDay(); if (w && w < 6) n++; }
    const w = new Date(today * 864e5).getUTCDay(), wk = !w || w === 6;
    if (wk) n = Math.max(0, n - 1);
    const q = qs[((n % qs.length) + qs.length) % qs.length];
    document.getElementById('dqText').textContent = q[1];
    document.getElementById('dqTheme').textContent = q[0];
    document.getElementById('dqDay').textContent = today <= start ? 'FIRST ONE MONDAY' : wk ? 'FRIDAY' : 'TODAY';
    box.hidden = false;
  } catch (e) {}
})();
