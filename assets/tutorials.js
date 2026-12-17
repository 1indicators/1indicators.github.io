// Tutorials (J 9:01-9:02pm ET 15 Dec): a Tutorials column at the very bottom of every page (footer, added by nav.js).
// Tap a topic and Robo Bull hops around a stage and walks you through it.
// PLACEHOLDER CONTENT: J will change it before go-live. Edit the TUTS list below (title, blurb, steps).
const TUTS = [
  { k: 'indicator', tier: 1, ic: '📈', t: '#1STRAT on your chart', b: 'Add it, set it up, read it.', steps: ['Placeholder: how to add #1STRAT to your TradingView chart.', 'Placeholder: the settings that matter.', 'Placeholder: what you\'re looking at when price reacts.'] },
  { k: 'inputs', tier: 2, ic: '⧉', t: 'Daily ES inputs', b: 'One tap into the indicator.', steps: ['Placeholder: where the nightly inputs live.', 'Placeholder: copying them in one tap.', 'Placeholder: pasting them into #1STRAT.'] },
  { k: 'dash', tier: 2, ic: '🖥️', t: '#1DASHBOARD', b: 'Your whole day on one screen.', steps: ['Placeholder: a tour of the boxes.', 'Placeholder: moving and resizing boxes.', 'Placeholder: full screen and saved layouts.'] },
  { k: 'radar', tier: 1, ic: '🚨', t: 'RADAR alerts', b: 'What an alert means.', steps: ['Placeholder: where alerts show up.', 'Placeholder: reading an alert.', 'Placeholder: turning pop-ups on or off.'] },
  { k: 'journal', tier: 1, ic: '📓', t: 'Trade Journal', b: 'Log a trade from a screenshot.', steps: ['Placeholder: drop a screenshot.', 'Placeholder: check what the AI read.', 'Placeholder: stats, calendar and report card.'] },
  { k: 'plan', tier: 1, ic: '🧮', t: 'Trading Plan', b: 'Size every trade for your account.', steps: ['Placeholder: enter the account and drawdown.', 'Placeholder: pick how many losers you can take.', 'Placeholder: read the stop for each ticker.'] },
  { k: 'props', tier: 2, ic: '🏦', t: 'Prop tracker', b: 'Accounts, payouts and receipts.', steps: ['Placeholder: add a prop account.', 'Placeholder: tag trades to accounts.', 'Placeholder: mark funded and payouts.'] },
  { k: 'calendar', tier: 1, ic: '🗓️', t: 'Calendar', b: 'News, streams and recaps.', steps: ['Placeholder: what the colours mean.', 'Placeholder: watching a recap from a day.', 'Placeholder: contract roll and expiry dates.'] },
  { k: 'discord', tier: 1, ic: '💬', t: 'Discord & community', b: 'Channels, ranks and XP.', steps: ['Placeholder: linking your Discord.', 'Placeholder: posting trades for XP.', 'Placeholder: climbing the ranks.'] },
];
const BOT = '<svg viewBox="0 0 120 120"><defs><linearGradient id="tbg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8a948a"/><stop offset="1" stop-color="#2a302a"/></linearGradient></defs><path d="M34 42 L10 20 L22 48Z M86 42 L110 20 L98 48Z" fill="#8a948a" stroke="#222" stroke-width="1.5"/><path d="M60 30 L94 46 V82 L60 102 L26 82 V46Z" fill="url(#tbg)" stroke="#1a1f1a" stroke-width="2"/><rect x="32" y="50" width="56" height="14" rx="3" fill="#050805"/><g class="tu-scan"><rect x="56" y="54" width="16" height="6" fill="#39ff14" opacity=".25"/><rect x="58" y="51" width="14" height="12" rx="2" fill="#39ff14" style="filter:drop-shadow(0 0 4px #39ff14)"/></g><path d="M42 74 h36 l-6 20 h-24Z" fill="#1a1f1a"/><circle cx="53" cy="82" r="2.5" fill="#000"/><circle cx="67" cy="82" r="2.5" fill="#000"/><path d="M60 34 v-14" stroke="#8a948a" stroke-width="3"/><circle cx="60" cy="18" r="4.5" fill="#39ff14" style="filter:drop-shadow(0 0 4px #39ff14)"/></svg>';
const SPOTS = [14, 62, 34, 78, 48]; // where he lands on the stage, % from the left, one per step

// LOCKED TO THE TIER (J 9:07pm ET 15 Dec): tier 1 = any member, tier 2 = ALL-ACCESS. Visitors see them all locked.
// Tier comes from nav.js's cached /api/me (sessionStorage oneind_me).
export const tierNow = () => { try { const c = JSON.parse(sessionStorage.getItem('oneind_me') || 'null'); return (c && c.me && c.me.signedIn && c.me.access && c.me.access.tier) || 0; } catch { return 0; } };
export const locked = i => tierNow() < TUTS[i].tier;
export const items = TUTS.map(x => ({ ic: x.ic, t: x.t, tier: x.tier }));
let ov = null, cur = 0, step = 0;
const close = () => { if (ov) { ov.remove(); ov = null; document.removeEventListener('keydown', key); } };
const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
const lockMsg = i => { const t = tierNow(); return TUTS[i].tier === 2 ? (t ? 'This one is for ALL-ACCESS members. Upgrade and I\'ll walk you through it.' : 'This one is for ALL-ACCESS members. Join and I\'ll walk you through it.') : 'Tutorials are for members. Join and I\'ll walk you through every one.'; };
const draw = () => {
    const lk = locked(cur);
    const x = lk ? { steps: [lockMsg(cur)] } : TUTS[cur], n = x.steps.length, last = step === n - 1;
    const bot = ov.querySelector('.tu-bot');
    bot.style.left = SPOTS[step % SPOTS.length] + '%';
    bot.classList.remove('hop'); void bot.offsetWidth; bot.classList.add('hop');
    ov.querySelector('.tu-say').textContent = x.steps[step];
    ov.querySelector('.tu-say').style.setProperty('--x', SPOTS[step % SPOTS.length] + '%');
    ov.querySelector('.tu-dots').innerHTML = x.steps.map((_, j) => `<i class="${j === step ? 'on' : ''}"></i>`).join('');
    ov.querySelector('[data-tu=back]').disabled = step === 0;
    ov.querySelector('[data-tu=next]').textContent = lk ? (tierNow() ? 'Upgrade →' : 'See the tiers →') : last ? (cur < TUTS.length - 1 ? 'Next topic →' : 'Done ✓') : 'Next →';
    ov.querySelector('.tu-screen span').textContent = lk ? '🔒 Locked' : 'Video or screenshot goes here';
    ov.classList.toggle('tu-lk', lk);
    ov.querySelector('.tu-n').textContent = `Step ${step + 1} of ${n}`;
  };
const go = d => {
    if (locked(cur) && d > 0) { location.href = tierNow() ? '/members/account/' : '/pricing/'; return; }
    const n = TUTS[cur].steps.length;
    if (d > 0 && step === n - 1) { if (cur < TUTS.length - 1) return open(cur + 1); return close(); }
    step = Math.max(0, Math.min(n - 1, step + d)); draw();
  };
export const open = i => {
    if (!document.getElementById('tucss')) document.head.appendChild(Object.assign(document.createElement('link'), { id: 'tucss', rel: 'stylesheet', href: '/assets/tutorials.css?v=2' }));
    cur = i; step = 0;
    if (!ov) {
      ov = document.createElement('div'); ov.className = 'tu-ov';
      ov.innerHTML = `<div class="tu-box" role="dialog" aria-modal="true"><button class="tu-x" data-tu="x" aria-label="Close">✕</button>
        <p class="kicker tu-k"></p><h3 class="tu-h"></h3>
        <div class="tu-stage"><div class="tu-screen"><span>Video or screenshot goes here</span></div><div class="tu-say"></div><div class="tu-bot">${BOT}<i class="tu-sh"></i></div></div>
        <div class="tu-ctl"><button class="btn ghost sm" data-tu="back">← Back</button><span class="tu-dots"></span><span class="tu-n"></span><button class="btn sm" data-tu="next">Next →</button></div></div>`;
      document.body.appendChild(ov);
      ov.addEventListener('click', e => { if (e.target === ov) return close(); const b = e.target.closest('[data-tu]'); if (!b) return; const a = b.dataset.tu; if (a === 'x') close(); else go(a === 'next' ? 1 : -1); });
      document.addEventListener('keydown', key);
    }
    ov.querySelector('.tu-k').textContent = `TUTORIAL ${i + 1} OF ${TUTS.length}`;
    ov.querySelector('.tu-h').textContent = (locked(i) ? '🔒 ' : TUTS[i].ic + ' ') + TUTS[i].t;
    draw(); ov.querySelector('[data-tu=next]').focus();
  };
