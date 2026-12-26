// Old ?look previews were folded into site.css (J 12:43am ET 16 Dec); clear the saved pick.
try { localStorage.removeItem('oneind_look'); } catch { /* fine */ }
// Price ticker across the top of every page (TradingView ticker tape, free embed).
(() => {
  // Every page ships an empty .tkr[data-ph] strip so the page does not jump down when the ticker arrives (J 5:28am ET 16 Dec "kind of stutters").
  const ph = document.querySelector('.tkr[data-ph]');
  if (!ph && document.querySelector('.tkr')) return;
  // Phones get the small capsule strip, desktop keeps the full tape (J 3:12am ET 16 Dec).
  try { sessionStorage.removeItem('oneind_tk'); } catch { /* fine */ }
  const tk = matchMedia('(max-width:700px)').matches ? 'e' : '';
  const box = ph || document.createElement('div'); box.className = 'tkr' + (tk ? ' tkr-' + tk : '');
  box.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
  const s = document.createElement('script');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js'; s.async = true;
  const cfg = {
    // CME futures don't show in the free embed, so these are the matching cash/CFD prices.
    symbols: [
      { proName: 'OANDA:SPX500USD', title: 'SPX' }, { proName: 'OANDA:NAS100USD', title: 'NDX' }, { proName: 'OANDA:US30USD', title: 'DOW' },
      { proName: 'FOREXCOM:US2000', title: 'RUT' }, { proName: 'OANDA:XAUUSD', title: 'GOLD' }, { proName: 'TVC:USOIL', title: 'OIL' },
      { proName: 'CAPITALCOM:DXY', title: 'DXY' }, { proName: 'CAPITALCOM:VIX', title: 'VIX' }, { proName: 'BITSTAMP:BTCUSD', title: 'BTC' },
    ],
    // phones: no logos, and 'regular' = ONE line (TradingView's 'compact' is the tall 3-line tile; J 3:18am ET 16 Dec "too big again")
    showSymbolLogo: true, /* phones too (J 3:21am ET 16 Dec: symbol on the left of each ticker) */ isTransparent: true, displayMode: 'regular', colorTheme: 'dark', locale: 'en',
  };
  s.textContent = JSON.stringify(cfg);
  box.firstChild.appendChild(s);
  if (!ph) document.body.prepend(box);
})();
// Faster page changes: the browser fetches a page while the pointer rests on its link (never /api/ or /auth/ links).
try { if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) { const sr = document.createElement('script'); sr.type = 'speculationrules';
  sr.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/api/*' } }, { not: { href_matches: '/auth/*' } }, { not: { href_matches: '/members/charting*' } }] }, eagerness: 'moderate' }] }); document.head.append(sr); } } catch { /* older browsers */ }
// The saved menu answer is dropped when someone logs in or out.
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="/auth/"]'); if (a) try { sessionStorage.removeItem('oneind_who'); sessionStorage.removeItem('oneind_me'); } catch { /* fine */ } }, true);

const chev = (w, d, label, onOpen) => { // phones: a small arrow opens the options (J 3:05pm ET 13 Dec)
  const b = document.createElement('button'); b.type = 'button'; b.className = 'mechev'; b.setAttribute('aria-label', label); b.setAttribute('aria-expanded', 'false');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>';
  b.addEventListener('click', e => { e.preventDefault(); const on = w.classList.toggle('open'); b.setAttribute('aria-expanded', on); if (on && onOpen) onOpen(); });
  w.insertBefore(b, d);
};
// Explore has a dropdown: the page itself + the two indicators (J 2:39pm ET 14 Dec)
document.querySelectorAll('.menu > a[href$="what-you-get/"]').forEach(a => {
  const w = document.createElement('span'); w.className = 'mewrap mz cio'; a.replaceWith(w);
  const d = document.createElement('div'); d.className = 'medrop';
  const here = location.pathname;
  if (here.startsWith('/indicators/')) a.classList.add('on');
  d.innerHTML = '<div><a href="/what-you-get/">Look inside</a><a href="/indicators/1strat/" class="mdi">#1STRAT indicator</a><a href="/indicators/companion/" class="mdi">#1STRAT Companion</a></div>';
  a.textContent = 'Explore'; w.append(a, d); chev(w, d, 'Explore pages');
});
// Charting is a separate, server-authorized document. Never infer staff access
// from a subscription tier or the last account stored in this browser.
const chartNav = (() => {
  const path = '/members/charting/';
  let allowed = false;
  const css = document.createElement('style');
  css.textContent = `
    [data-chart-nav][disabled]{appearance:none;display:inline-flex;align-items:center;gap:6px;flex:none;border:0;background:transparent;color:#b0bdb7;cursor:not-allowed;opacity:1;font:inherit;white-space:nowrap}
    [data-chart-nav][disabled] svg{flex:none}
    .subnav [data-chart-nav][disabled]{padding:8px 11px;font-size:13px;font-weight:700}
    .sn-ddm [data-chart-nav][disabled],.medrop [data-chart-nav][disabled]{width:100%;padding:10px 12px;font-size:14px;font-weight:600;text-align:left;box-sizing:border-box}
    .sn-ddm [data-chart-nav][disabled],.medrop [data-chart-nav][disabled]{min-height:42px}
    [data-chart-nav] .chart-staff{margin-left:auto;font-size:10px;letter-spacing:.03em}
  `;
  document.head.append(css);
  function item(kind) {
    const account = kind === 'account', drop = kind === 'menu' || account;
    const el = document.createElement(allowed ? 'a' : account ? 'span' : 'button');
    el.dataset.chartNav = kind;
    if (kind === 'mobile') el.setAttribute('role', 'menuitem');
    if (!allowed && account) { el.hidden = true; return el; }
    const size = drop ? 16 : 18;
    el.innerHTML = '<svg class="' + (drop ? 'mdi-i' : 'ti') + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4v3m0 9v4M12 2v3m0 7v6m7-12v4m0 7v5M3 7h4v9H3zM10 5h4v7h-4zM17 10h4v7h-4z"/></svg>Charting';
    if (allowed) {
      el.href = path;
      el.dataset.full = '1';
    } else {
      el.type = 'button';
      el.disabled = true;
      el.title = 'Staff only';
      el.setAttribute('aria-disabled', 'true');
      el.setAttribute('aria-label', 'Charting, Staff only');
      el.insertAdjacentHTML('beforeend', '<svg class="lk" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>' + (kind === 'tab' ? '' : '<small class="chart-staff">Staff only</small>'));
    }
    return el;
  }
  function verify(r) {
    const next = !!(r && r.signedIn && (r.role === 1 || r.role === 2));
    if (allowed === next) return;
    allowed = next;
    document.querySelectorAll('[data-chart-nav]').forEach(el => el.replaceWith(item(el.dataset.chartNav)));
  }
  function place(container, kind, dashboard) {
    const divider = container.querySelector(':scope > .tsep, :scope > .medsep');
    const node = container.querySelector(':scope > [data-chart-nav]') || item(kind);
    if (divider) {
      if (divider.previousElementSibling !== node) divider.before(node);
    } else if (dashboard) {
      if (dashboard.nextElementSibling !== node) dashboard.after(node);
    } else if (!node.isConnected && !node.parentElement) container.append(node);
  }
  const refresh = async () => {
    const response = await fetch('/api/whoami', {credentials:'same-origin', cache:'no-store'});
    if (!response.ok) throw new Error('Account unavailable');
    const r = await response.json();
    verify(r);
    return r;
  };
  addEventListener('pageshow', e => {
    if (e.persisted) { verify(null); refresh().catch(() => {}); }
  });
  return { item, place, refresh };
})();
// Top menu: when logged in, show the person's name instead of "Log in".
(async () => {
  const login = document.querySelector('.menu a.login');
  if (!login) { if (document.querySelector('nav.subnav')) chartNav.refresh().catch(() => {}); return; }
  try {
    // The menu is filled from the last answer (5 minutes, this tab) so it does not flicker on every page; a fresh answer is fetched behind it for the next page.
    const fresh = () => chartNav.refresh().then(j => { try { sessionStorage.setItem('oneind_who', JSON.stringify({ t: Date.now(), r: j })); } catch { /* full */ } return j; });
    let r = null;
    // pages right after sign-in / checkout wait for a fresh answer, unless the last one already says "member" (no Log in flash on Member Zone, J 4:39pm ET 17 Dec)
    const strict = /^\/(account|checkout|waitlist|members\/welcome)/.test(location.pathname);
    if (!document.referrer || new URL(document.referrer).host === location.host) {
      try { const c = JSON.parse(sessionStorage.getItem('oneind_who') || 'null'); if (c && Date.now() - c.t < 6e4 && c.r && c.r.signedIn && (!strict || c.r.member)) r = c.r; /* a remembered signed-out answer is never reused: right after logging in it made Home show them logged out (J 5:44pm ET 17 Dec) */ } catch { /* none */ }
    }
    if (r) fresh().catch(() => {}); else r = await fresh();
    // Member Zone is always in the menu; without a membership it shows locked and leads to Pricing (J 2:56pm ET 13 Dec)
    document.querySelectorAll('.menu a[data-mem]').forEach(a => {
      a.hidden = false;
      if (r.signedIn && r.member) { // members: hover shows the tabs inside (J 3:02pm ET 13 Dec)
        const w = document.createElement('span'); w.className = 'mewrap mz'; a.replaceWith(w);
        const d = document.createElement('div'); d.className = 'medrop';
        const LK = r.tier === 1 ? ' <svg class="lk" viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z"/></svg>' : ''; // Tier 1: ALL-ACCESS pages show a lock (J 4:47pm ET 13 Dec; Dashboard + Prop tracker too, J 15 Dec)
        // Tier 1 (J 2:48am ET 15 Dec): their open pages first, the locked ones under them
        d.innerHTML = r.tier === 1
          ? `<div><a href="/members/journal/">Journal</a><a href="/members/resources/">Resources</a><a href="/members/tools/">Trading Plan</a><a href="/members/calendar/">Calendar</a><small class="medsep">ALL-ACCESS</small><a href="/members/" class="lkd2">#1DASHBOARD${LK}</a><a href="/members/digest/" class="lkd2">Market Digest${LK}</a><a href="/members/props/" class="lkd2">Prop tracker${LK}</a><a href="/members/live/" class="lkd2">Livestream${LK}</a></div>`
          : `<div><a href="/members/">#1DASHBOARD</a><a href="/members/digest/">Market Digest</a><a href="/members/journal/">Journal</a><a href="/members/props/">Prop tracker</a><a href="/members/tools/">Trading Plan</a><a href="/members/resources/">Resources</a><a href="/members/calendar/">Calendar</a></div>`;
        chartNav.place(d.firstElementChild, 'menu', d.querySelector('a[href="/members/"]'));
        a.href = '/members/welcome/'; // J 12:52pm 14 Dec: Member Zone opens the Welcome page; pick a card to get the tabs
        w.append(a, d); chev(w, d, 'Member Zone pages'); return;
      }
      a.classList.add('locked'); a.href = '/members/'; a.title = 'Members only. Join to unlock.'; // J 4:40pm ET 17 Dec: opens the Member Zone with a big lock over it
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
            text: `Access to the Member Zone and your Discord role stops on ${d}. Keep your plan to stay in.`, act: ['Keep my plan', '/api/portal'] });
        }
      }
      const u = me && me.user; // confirm-your-email reminder (J 4:26pm ET 17 Dec), only once email sending is on
      if (u && u.emailOk === false && u.mailOn) out.push({ id: 'confirm-email', lvl: 'amber', title: 'Verify your email', text: `Tap Verify email in the welcome email we sent to ${u.email}.`, act: ['Send it again', '/account/'] });
      if (plan && plan.status === 'past_due') out.push({ id: 'pastdue-' + plan.renews, lvl: 'red', title: 'Your payment didn\'t go through', text: 'Update your card to keep your access.', act: ['Update card', '/api/portal'] });
      return out;
    };
    const seen = () => { try { return JSON.parse(localStorage.getItem(NOTE_KEY) || '[]'); } catch { return []; } };
    // BELL (J 1:01pm ET 16 Dec): its own glowing bell at the far right next to the name, count in the corner; not in the name's drop-down any more
    const top = document.querySelector('header.top'), bell = document.createElement('span'); bell.className = 'nbell';
    bell.innerHTML = '<button type="button" class="nb-btn" aria-label="Notifications" aria-expanded="false"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"/></svg><span class="me-badge" hidden></span></button><div class="nb-pop" hidden></div>';
    if (top) top.insertBefore(bell, top.querySelector('.burger') || null);
    const badge = bell.querySelector('.me-badge'), bbtn = bell.querySelector('.nb-btn'), pop = bell.querySelector('.nb-pop');
    const showBadge = notes => { const n = notes.filter(x => !seen().includes(x.id)).length; badge.hidden = !n; badge.textContent = n > 9 ? '9+' : n; bell.classList.toggle('on', !!n); bbtn.setAttribute('aria-label', n ? n + ' new notification' + (n > 1 ? 's' : '') : 'Notifications'); };
    const markSeen = notes => { try { localStorage.setItem(NOTE_KEY, JSON.stringify([...new Set([...seen(), ...notes.map(x => x.id)])].slice(-40))); } catch { /* private mode */ } badge.hidden = true; bell.classList.remove('on'); bbtn.setAttribute('aria-label', 'Notifications'); };
    const closeBell = () => { pop.hidden = true; bbtn.setAttribute('aria-expanded', 'false'); };
    bbtn.addEventListener('click', async e => {
      e.stopPropagation(); if (!pop.hidden) return closeBell();
      pop.innerHTML = '<p class="md-none">Loading…</p>'; pop.hidden = false; bbtn.setAttribute('aria-expanded', 'true');
      const me = await getMe(); const notes = me && me.signedIn ? notesFor(me) : [], old = seen();
      pop.innerHTML = `<div class="md-notes"><small>NOTIFICATIONS</small>${notes.length ? notes.map(x => `<div class="md-note ${x.lvl}${old.includes(x.id) ? '' : ' new'}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span>${x.act ? `<a href="${esc(x.act[1])}">${esc(x.act[0])}</a>` : ''}</div>`).join('') : '<p class="md-none">You\'re all caught up.</p>'}</div>`;
      markSeen(notes);
    });
    document.addEventListener('click', e => { if (!pop.hidden && !bell.contains(e.target)) closeBell(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeBell(); });
    // /api/me asks Stripe, so keep its answer for 10 minutes per tab instead of asking on every page.
    let meP = null;
    const getMe = () => meP || (meP = (async () => {
      // fresh on the account page (people land there after changing their plan in Stripe)
      try { const c = JSON.parse(sessionStorage.getItem('oneind_me') || 'null'); if (c && c.id === r.id && c.role === r.role && c.tier === r.tier && Date.now() - c.t < 6e5 && !location.pathname.startsWith('/account')) return c.me; } catch { /* none */ }
      const me = await (await fetch('/api/me', { credentials: 'same-origin' })).json();
      if (((me.access && me.access.tier) || 0) === r.tier) try { sessionStorage.setItem('oneind_me', JSON.stringify({ t: Date.now(), id: r.id, role: r.role, tier: r.tier, me })); } catch { /* full */ } /* never keep an answer that disagrees with the menu (Discord hiccup) */
      return me;
    })().catch(() => { meP = null; return null; }));
    getMe().then(me => me && me.signedIn && showBadge(notesFor(me)));
    const fill = async () => {
      if (filled) return; filled = true;
      const me = await getMe(); if (!me) { filled = false; return; }
      if (!me || !me.signedIn) return;
      const tier = (me.access && me.access.tier) || 0, plan = me.plan, u = me.user || {};
      const tn = tier === 2 ? 'ALL-ACCESS' : tier === 1 ? 'INDICATORS' : 'No membership';
      let sub = tier ? 'Active' : 'Join to unlock the Member Zone';
      if (plan && plan.renews) { const d = new Date(plan.renews * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); if (plan.cancelAtPeriodEnd) sub = 'Ends ' + d; } // no renewal date (J 3:18pm ET 13 Dec)
      if (plan && plan.next) { const n = Math.max(1, Math.ceil((plan.next.at * 1000 - Date.now()) / 864e5)); sub = 'Switches to ' + (plan.next.tier === 2 ? 'ALL-ACCESS' : 'INDICATORS') + ' in ' + n + ' day' + (n === 1 ? '' : 's'); } // downgrade waits for the period end (J 2:46am ET 15 Dec)
      else if (tier && me.access.source === 'discord') sub = 'Active · External processor';
      const ext = !plan && tier && me.access.source === 'discord', mg = ext && me.access.manage;
      const acts = plan ? (plan.cancelAtPeriodEnd ? '<a href="/api/portal">Keep my plan</a>' : '<a href="/api/portal">Change plan</a>') : tier ? (mg ? '<a href="' + esc(mg.url) + '" target="_blank" rel="noopener">' + esc(mg.label) + '</a>' : '') : (u.discord ? '' : '<a href="/auth/discord">Already a member? Link Discord</a>') + '<a href="/pricing/">See plans</a>';
      let h = `<div class="md-plan t${tier}"><small>YOUR PLAN</small><b>${tier ? 'TIER ' + tier + ' · ' : ''}${tn}</b><span>${esc(sub)}</span>${ext ? '<span class="md-ext">Billed ' + (mg ? (mg.via === 'whop' ? 'through Whop' : 'through Discord') : 'outside the website') + '. Nothing to pay here.</span>' : ''}<p class="md-acts md-accrow"><a class="md-acct" href="${tier ? '/members/account/' : '/account/'}">Your account ›</a></p>${acts ? '<p class="md-acts">' + acts + '</p>' : ''}</div>`;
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
        + (u.admin ? '<a href="/admin/">Admin Portal</a>' : u.staff ? '<a href="/admin/">Employee Portal</a>' : '')
        // J 2:19am ET 18 Dec: the Livestream Studio link lives here for J and employees (moved off the Livestream page)
        + (u.admin || u.staff ? '<a href="/studio/">Livestream Studio</a>' : '')
        + '<a href="https://discord.gg/Gunycfzjbr" target="_blank" rel="noopener">Help</a><a class="md-out" href="/auth/logout">Sign out</a></nav>';
      drop.firstChild.innerHTML = h; drop.firstChild.classList.add('full');
      if (u.admin || u.staff) drop.querySelector('a[href="/studio/"]')?.after(chartNav.item('account'));
    };
    chev(wrap, drop, 'Your account options', fill);
    wrap.addEventListener('mouseenter', fill); wrap.addEventListener('focusin', fill); wrap.addEventListener('touchstart', fill, { passive: true });
    if (r.member) { document.querySelectorAll('.menu a.btn.sm').forEach(j => { if (j.classList.contains('nav-wait') || j.textContent.trim() === 'Join') j.remove(); }); document.querySelectorAll('.jbar').forEach(j => j.remove()); }
  } catch { /* stays "Log in" */ } finally { document.documentElement.classList.add('who-ok'); } // menu is final: show it (no Log in / Join flash, J 4:39pm ET 17 Dec)
})();
// phones: the Join waitlist bar slides in once the first screen is scrolled away
const PGI = window.__pgInit || (window.__pgInit = []);
PGI.push(() => { const j = document.querySelector('.jbar'); if (!j) return; const f = () => j.classList.toggle('on', scrollY > 520); addEventListener('scroll', f, { passive: true }); f(); });
// Price lock countdown (real deadline: Jan 1 2027 (back to Jan 1, J 11:41am ET 17 Dec), New York). [data-lockcd] gets "16d 20h 30m"; [data-lockhide] disappears after the deadline.
PGI.push(() => { const END = Date.parse('2027-01-01T00:00:00-05:00'); const cds = document.querySelectorAll('[data-lockcd]'), jb = document.querySelector('[data-jb]'); if (!cds.length && !jb && !document.querySelector('[data-lockhide]')) return;
  const f = () => { const s = Math.floor((END - Date.now()) / 1000);
    if (s <= 0) { document.querySelectorAll('[data-lockhide]').forEach(e => e.hidden = true); if (jb) jb.textContent = 'From $49.99/mo · Cancel anytime'; return false; }
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), txt = d ? d + 'd ' + h + 'h ' + m + 'm' : h + 'h ' + m + 'm';
    cds.forEach(e => e.textContent = txt); if (jb) jb.textContent = 'From $49.99/mo · Price lock ends in ' + (d ? d + 'd ' + h + 'h' : h + 'h ' + m + 'm'); return true; };
  clearInterval(window.__lkIv); if (f()) window.__lkIv = setInterval(f, 30000); });
PGI.forEach(f => f());

// Footer "Follow" links get their platform emblems (J 12:56am ET 15 Dec). Paths from simple-icons (CC0).
(function footIcons() {
  const I = {"youtube.com":["M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z","#ff0033"],"tiktok.com":["M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z","#ffffff"],"instagram.com":["M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077","#ff3d8b"],"x.com":["M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z","#ffffff"],"twitter.com":["M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z","#ffffff"],"discord.gg":["M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z","#7983f5"],"discord.com":["M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z","#7983f5"]};
  const go = () => document.querySelectorAll('footer h4').forEach(h => { if (h.textContent.trim() !== 'Follow') return;
    h.parentNode.querySelectorAll('a[href]').forEach(a => { if (a.querySelector('.fic')) return; let host = ''; try { host = new URL(a.href).hostname.replace(/^www\./, ''); } catch { return; }
      const v = I[host]; if (!v) return; a.classList.add('fol'); a.insertAdjacentHTML('afterbegin', `<svg class="fic" viewBox="0 0 24 24" aria-hidden="true" style="--ic:${v[1]}"><path d="${v[0]}"/></svg>`); }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); (window.__pgInit = window.__pgInit || []).push(go);
})();
// the chat bull, bottom right (askbot.js)
// TUTORIALS column in the footer (J 9:01-9:06pm ET 15 Dec): columns go Site · Legal · Follow · Tutorials (J 9:07pm: tutorials at the end).
// Tap one and Robo Bull walks you through it (assets/tutorials.js)
(function tutCol() {
  const go = () => {
    const c = document.querySelector('footer.foot .fcols'); if (!c || c.querySelector('.ftut')) return;
    import('/assets/tutorials.js?v=4').then(T => {
      const d = document.createElement('div'); d.className = 'ftut';
      const fill = () => { d.innerHTML = '<h4>Tutorials</h4>' + T.items.map((x, i) => `<a href="#" data-tut="${i}" class="${T.locked(i) ? 'tlk' : ''}">${T.locked(i) ? '🔒 ' : ''}${x.t}${x.tier === 2 ? ' <small>ALL-ACCESS</small>' : ''}</a>`).join(''); };
      fill(); setTimeout(fill, 1500); addEventListener('load', () => setTimeout(fill, 300)); // the tier lands once /api/me answers
      d.addEventListener('click', e => { const b = e.target.closest('[data-tut]'); if (b) { e.preventDefault(); T.open(+b.dataset.tut); } });
      const cols = [...c.children], by = n => cols.find(x => (x.querySelector('h4') || {}).textContent === n);
      [by('Site'), by('Legal'), by('Follow')].concat(cols.filter(x => !['Site', 'Legal', 'Follow'].includes((x.querySelector('h4') || {}).textContent))).concat([d]).forEach(x => x && c.appendChild(x));
      c.classList.add('fc4');
    }).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); (window.__pgInit = window.__pgInit || []).push(go);
})();
(function () { if (/^\/studio(\/|$)/.test(location.pathname)) return; /* no chat bull in the Studio (J 2:42pm ET 20 Dec) */ const s = document.createElement('script'); s.src = '/assets/askbot.js?v=28'; s.defer = true; document.body.append(s); })();
// phone menu style previews: ?mn=b full screen, c side drawer, g bottom sheet, h small pop-over; default = framed card (J 10:01pm ET 15 Dec, more 2:56am 16 Dec)
(() => { let m = (location.search.match(/[?&]mn=([abcgh])\b/) || [])[1]; try { if (m) sessionStorage.setItem('oneind_mn', m); else m = sessionStorage.getItem('oneind_mn'); } catch { /* fine */ }
  // J 3:03am ET 16 Dec picked H (small pop-over): it is the phone menu now; ?mn=a shows the old framed card.
  if (m !== 'a') document.documentElement.classList.add('mn-' + (m || 'h')); })();

// Icons beside the Member Zone drop-down links, same line icons as the tabs (J 1:20am ET 16 Dec)
(() => {
  const TI = { '/what-you-get/': '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', '/indicators/1strat/': '<path d="M3 3v18h18M7 15l4-5 3 3 5-7"/>', '/indicators/companion/': '<path d="M12 3 2 8l10 5 10-5zM2 13l10 5 10-5"/>', '/members/': '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>', '/members/digest/': '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4"/>', '/members/journal/': '<path d="M6 3h12v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18M12 8h4M12 12h4"/>', '/members/props/': '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4"/>', '/members/live/': '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m10 10 5 2.5-5 2.5z"/>', '/members/playbook/': '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/>', '/members/tools/': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h0M16 11h0M8 14h2M12 14h0M16 14h0M8 17h2M12 17h4"/>', '/members/calendar/': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h2M14 14h2"/>', '/members/recaps/': '<path d="M4 6h12v12H4zM16 10l4-2v8l-4-2M8 10l3 2-3 2z"/>' , '/members/resources/': '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h6M8 11h6"/>'};
  const deco = () => document.querySelectorAll('.medrop a').forEach(a => { const d = TI[a.getAttribute('href')]; if (d && !a.querySelector('.mdi-i')) a.insertAdjacentHTML('afterbegin', '<svg class="mdi-i" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'); });
  const go = () => { deco(); new MutationObserver(deco).observe(document.body, { childList: true, subtree: true }); };
  document.body ? go() : addEventListener('DOMContentLoaded', go);
})();
// Member Zone tabs = one sliding green toggle (J 2:45pm ET 16 Dec): the pill slides to the tab you tap, then the page opens
(function () {
  const go = () => {
    const sn = document.querySelector('nav.subnav'); if (!sn || sn.classList.contains('sn-tg')) return;
    // Set the order before the mobile dropdown copies the links.
    const calendarTab = sn.querySelector(':scope > a[href="/members/calendar/"]');
    if (calendarTab) sn.append(calendarTab);
    sn.classList.add('sn-tg'); { const w = document.createElement('div'); w.className = 'sn-wrap'; sn.before(w); w.append(sn); const mv = () => { const bl = sn.querySelector(':scope>.nbull'); if (bl) w.append(bl); pb(); }; /* the bull keeps its size and height but sits at the right edge of the page box, under the bell (J 12:49-12:52am ET 17 Dec) */ const pb = () => { const bl = w.querySelector(':scope>.nbull'); if (!bl || !w.isConnected) return; bl.style.left = ''; if (!bl.offsetWidth) return; const p = w.parentElement, pr = p.getBoundingClientRect(), right = Math.min(pr.right - parseFloat(getComputedStyle(p).paddingRight), (pr.left + pr.right) / 2 + 758); /* same spot on every tab: the #1DASHBOARD box is wider on big screens, so cap at the other tabs' box (1516px) (J 12:55am ET 17 Dec) */ bl.style.left = Math.round(right - w.getBoundingClientRect().left - bl.offsetWidth) + 'px'; }; mv(); new MutationObserver(mv).observe(sn, { childList: true }); addEventListener('resize', pb); addEventListener('mtab', pb); if (window.ResizeObserver) new ResizeObserver(pb).observe(w); setTimeout(pb, 300); } /* the bull sits beside the tabs, outside the scrolling bar (J 2:59pm ET 16 Dec) */ const pill = document.createElement('span'); pill.className = 'sn-pill'; pill.setAttribute('aria-hidden', 'true'); sn.prepend(pill);
    const put = (a, anim) => { if (!a) { pill.style.opacity = '0'; return; } pill.style.transition = anim ? '' : 'none'; pill.style.opacity = '1'; pill.style.left = a.offsetLeft + 'px'; pill.style.width = a.offsetWidth + 'px'; if (!anim) { void pill.offsetWidth; pill.style.transition = ''; } };
    /* window too narrow for the tabs = one drop-down button with the tab you're on (J 3:02pm ET 16 Dec) */
    const wrap = sn.parentElement, dd = document.createElement('div'); dd.className = 'sn-dd';
    const tabs = [...sn.querySelectorAll(':scope>a')];
    dd.innerHTML = '<button type="button" class="sn-ddb" aria-haspopup="true" aria-expanded="false"><span class="sn-ddl"></span><span class="sn-ddc" aria-hidden="true">▾</span></button><div class="sn-ddm" role="menu">' + tabs.map((a, i) => '<a href="' + a.getAttribute('href') + '" data-i="' + i + '" role="menuitem"' + (a.classList.contains('on') ? ' class="on"' : '') + '>' + a.innerHTML + '</a>').join('') + '</div>';
    // Keep Charting outside the soft-tab index. Its mobile copy is also a
    // native link (or disabled button), so it never dispatches a tab click.
    const dashboard = tabs.find(a => a.pathname === '/members/');
    const positionChart = () => chartNav.place(sn, 'tab', dashboard);
    positionChart();
    chartNav.place(dd.querySelector('.sn-ddm'), 'mobile', dd.querySelector('a[href="/members/"]'));
    wrap.append(dd); const ddb = dd.querySelector('.sn-ddb');
    const lab = () => { const a = sn.querySelector('a.on') || tabs.find(x => new URL(x.href).pathname === location.pathname); dd.querySelectorAll('.sn-ddm a[data-i]').forEach((m, i) => m.classList.toggle('on', tabs[i] === a)); dd.querySelector('.sn-ddl').innerHTML = a ? a.innerHTML : 'Member Zone'; };
    const shut = () => { dd.classList.remove('open'); ddb.setAttribute('aria-expanded', 'false'); };
    ddb.addEventListener('click', e => { e.stopPropagation(); const o = !dd.classList.contains('open'); dd.classList.toggle('open', o); ddb.setAttribute('aria-expanded', String(o)); });
    dd.querySelector('.sn-ddm').addEventListener('click', e => { const m = e.target.closest('a[data-i]'); if (!m || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); shut(); const a = tabs[+m.dataset.i]; if (a && !a.classList.contains('on')) { dd.querySelectorAll('.sn-ddm a').forEach(x => x.classList.toggle('on', x === m)); a.click(); lab(); } });
    document.addEventListener('click', e => { if (!dd.contains(e.target)) shut(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    const fit = () => { if (!sn.isConnected) return; wrap.classList.remove('sn-coll'); const need = sn.scrollWidth > sn.clientWidth + 1; wrap.classList.toggle('sn-coll', need); if (!need) shut(); };
    // Tier 1 pages move Dashboard under ALL-ACCESS after /api/me arrives.
    // Leave staff tools outside that paid group even after a tab switch.
    new MutationObserver(() => { positionChart(); fit(); }).observe(sn, { childList: true });
    lab(); new MutationObserver(lab).observe(sn, { subtree: true, attributes: true, attributeFilter: ['class'] }); fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit); setTimeout(fit, 400);
    const on = () => sn.querySelector('a.on'); put(on(), false); const see = () => { const a = on(); if (!a || sn.scrollWidth <= sn.clientWidth) return; if (a.offsetLeft < sn.scrollLeft + 4 || a.offsetLeft + a.offsetWidth > sn.scrollLeft + sn.clientWidth - 4) sn.scrollLeft = Math.max(0, a.offsetLeft - 8); }; see(); setTimeout(see, 300); /* the tab you're on is always fully in view */
    addEventListener('resize', () => put(on(), false)); if (window.ResizeObserver) { const ro = new ResizeObserver(() => put(on(), false)); ro.observe(sn); sn.querySelectorAll('a').forEach(x => ro.observe(x)); } /* the dashboard badge and icons arrive later */ if (document.fonts) document.fonts.ready.then(() => put(on(), false));
    sn.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || a.dataset.full || a.classList.contains('on') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault();
      sn.querySelectorAll('a.on').forEach(x => x.classList.remove('on')); a.classList.add('on'); put(a, true);
      soft(a.href).catch(() => { location.href = a.href; }); }); /* no wait: the tab bar stays on screen and keeps sliding while the page swaps */
    pre();
  };
  // SOFT SWITCH (J 2:55pm ET 16 Dec "the website should stay the same, just the content loads"): the header, ticker and tabs stay; only the page under the tabs is swapped, then members.js runs again for the new page
  let n = 0;
  // INSTANT TABS (J 3:21pm ET 16 Dec "it's already loaded so you can just click different tabs"): every tab page is fetched once in the background,
  // and the page data (/api/... reads) is kept for 2 minutes, so a switch needs no network at all. Any save (POST etc.) clears the data copy.
  const PG = window.__mzPg || (window.__mzPg = new Map());
  const page = u => { const k = new URL(u, location.href).pathname; if (/^\/members\/charting(?:\/|$)/.test(k)) return Promise.reject(new Error('Full navigation required')); if (!PG.has(k)) PG.set(k, fetch(k, { credentials: 'same-origin' }).then(r => { if (!r.ok || r.redirected) throw 0; return r.text(); }).catch(e => { PG.delete(k); throw e; })); return PG.get(k); };
  const WARM = ['/api/me', '/api/prefs', '/api/journal', '/api/props', '/api/daily', '/api/calendar', '/api/recaps', '/api/alerts', '/api/live', '/api/ratings?iv=1D'];
  function pre() { if (window.__mzPre) return; window.__mzPre = 1; const go2 = () => { document.querySelectorAll('nav.subnav>a[href]:not([data-full])').forEach((a, i) => setTimeout(() => page(a.href).catch(() => {}), i * 120)); WARM.forEach((u, i) => setTimeout(() => fetch(u, { credentials: 'same-origin' }).catch(() => {}), 200 + i * 80)); }; ('requestIdleCallback' in window) ? requestIdleCallback(go2, { timeout: 1500 }) : setTimeout(go2, 800); }
  if (!window.__mzFetch) { const F0 = window.fetch.bind(window), C = new Map(); window.__mzFetch = 1;
    const ttl = url => /^\/api\/(alerts|live)(\?|$)/.test(url) ? 15000 : /^\/api\/ratings/.test(url) ? 30000 : /^\/api\/(me|prefs|journal|props|daily|tv|leaderboard|playbook|tools|calendar|recaps)(\?|$)/.test(url) ? 1 / 0 : 0;
    const get = (u, o, url) => { const p = F0(u, o).then(r => { if (!r.ok) C.delete(url); return r; }, e => { C.delete(url); throw e; }); C.set(url, { t: Date.now(), p }); return p; };
    window.fetch = (u, o) => { const url = typeof u === 'string' ? u : u && u.url || '', m = (o && o.method || (u && u.method) || 'GET').toUpperCase();
      if (!/^\/api\//.test(url)) return F0(u, o);
      if (m !== 'GET') { const b = (url.match(/^\/api\/([a-z-]+)/) || [])[1], g = /^(journal|props)$/.test(b) ? /^\/api\/(journal|props)(\?|$)/ : new RegExp('^/api/' + b + '(\\?|$)'); [...C.keys()].forEach(k => { if (g.test(k)) C.delete(k); }); return F0(u, o); } /* a save only drops the copy it changes */
      const T = ttl(url); if (!T) return F0(u, o); /* chat etc. always fresh */
      const c = C.get(url); if (c && Date.now() - c.t < T) return c.p.then(r => r.clone());
      if (c && T === 1 / 0) { if (Date.now() - c.t > 60000) get(u, o, url).catch(() => {}); return c.p.then(r => r.clone()); } /* account data: show the copy at once, refresh it quietly */
      return get(u, o, url).then(r => r.clone()); }; }
  // the new page stays invisible (tabs still showing) until it has drawn, so you never see a half-empty page
  // returns a promise that settles once the new page has drawn (no DOM changes for 50ms, or 600ms at most)
  function hold(vt) { const b = document.body; b.classList.add('mz-swap'); let q = 0, done = false, res; const pr = new Promise(r => res = r); const end = () => { if (done) return; done = true; mo.disconnect(); clearTimeout(q); clearTimeout(cap); b.classList.remove('mz-swap'); if (b.__mzMin) { b.__mzMin.style.minHeight = ''; b.__mzMin = null; } dispatchEvent(new Event('mtab')); if (!vt) { b.classList.add('mz-in'); setTimeout(() => b.classList.remove('mz-in'), 260); } res(); };
    const mo = new MutationObserver(() => { clearTimeout(q); q = setTimeout(end, 50); }); document.querySelectorAll('body>section.sec').forEach(x => mo.observe(x, { childList: true, subtree: true })); q = setTimeout(end, 120); const cap = setTimeout(end, 600); return pr; }
  async function soft(url) {
    if (++n > 12 && !window.__vc?.inVoice) throw 0; /* a full load now and then keeps things fresh */
    const d = new DOMParser().parseFromString(await page(url), 'text/html'), nb = d.body;
    if (!document.querySelectorAll('body > section.sec').length || !nb.querySelectorAll(':scope > section.sec').length || !nb.querySelector('nav.subnav')) throw 0;
    // SEAMLESS (J 12:36am ET 17 Dec "when i click a tab its not seamless"): with View Transitions the old page stays on screen, frozen,
    // until the new one has fully drawn, then the two cross-fade. No blank moment, no half-drawn page, no jumps.
    const vt = !!document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const swap = () => {
      const oldS = [...document.querySelectorAll('body > section.sec')], newS = [...nb.querySelectorAll(':scope > section.sec')];
      (window.__mzIv || []).forEach(id => clearInterval(id)); window.__mzIv = [];
      document.querySelectorAll('.jr-ppop,.jr-eqtip,.tour-ov,.tour-tip').forEach(x => x.remove());
      const keep = document.querySelector('.sn-wrap'); /* the tab bar itself (with the bull) is kept and moved into the new page, never redrawn */
      const oh = oldS.reduce((t, x) => t + x.offsetHeight, 0), at = oldS[0]; newS.forEach(x => { const y = document.importNode(x, true), ns = y.querySelector('nav.subnav'); if (ns && keep) ns.replaceWith(keep); at.before(y); }); oldS.forEach(x => x.remove());
      document.body.dataset.page = nb.dataset.page || ''; document.body.classList.remove('hxfull', 'hxwin'); document.title = d.title;
      if (location.href !== url) history.pushState({ mz: 1 }, '', url); scrollTo(0, 0);
      { const f = document.querySelector('body > section.sec:last-of-type'); if (f) { f.style.minHeight = Math.max(0, oh - [...document.querySelectorAll('body > section.sec')].slice(0, -1).reduce((t, x) => t + x.offsetHeight, 0)) + 'px'; document.body.__mzMin = f; } } /* page keeps its height while the new one draws: no footer jump */
      go(); const p = hold(vt);
      [...nb.querySelectorAll(':scope > script[src]')].filter(x => !x.defer && /holiday-bull|members\.js/.test(x.src)).forEach(x => { const e = document.createElement('script'); e.src = x.getAttribute('src'); document.body.append(e); });
      return p;
    };
    if (vt) { const t = document.startViewTransition(swap); t.finished.catch(() => {}); t.ready.catch(() => {}); await t.updateCallbackDone; } else await swap();
  }
  if (!window.__mzPop) { window.__mzPop = 1; addEventListener('popstate', () => location.reload()); }
  window.__mzGo = go; document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
})();
// TradingView credit (their terms: widgets keep a visible TradingView attribution, min 13px) (J 3:59pm ET 16 Dec "can I get sued")
(function () {
  const A = '<a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">Charts and market data by TradingView</a>';
  const run = () => {
    document.querySelectorAll('.tradingview-widget-container').forEach(c => { if (c.closest('.tkr') || !c.querySelector('iframe')) return;
      // #1DASHBOARD: ONE credit, centred under the quote strip at the bottom of the dash (J 9:26pm ET 16 Dec)
      const hx = c.closest('.hx'); if (hx) { hx.querySelectorAll('.tv-cr:not(.tv-dash)').forEach(x => x.remove()); if (!hx.querySelector('.tv-dash')) { const d = document.createElement('div'); d.className = 'tradingview-widget-copyright tv-cr tv-dash'; d.innerHTML = A; const q = hx.querySelector('.hx-qb'); q ? q.after(d) : hx.append(d); } return; } const box = c.closest('.hmc,.hx-ga,[class*=card],.pt-blk') || c; if (box.querySelector('.tv-cr')) return; const d = document.createElement('div'); d.className = 'tradingview-widget-copyright tv-cr'; d.innerHTML = A; box.append(d); /* one credit per box */ });
    const lg = document.querySelector('footer .legal, .legal'); if (lg && !lg.querySelector('.tv-lg')) lg.insertAdjacentHTML('beforeend', ' <span class="tv-lg">The ticker and market widgets are provided by TradingView: ' + A + '.</span>');
  };
  const go = () => { run(); new MutationObserver(() => { clearTimeout(go.t); go.t = setTimeout(run, 400); }).observe(document.body, { childList: true, subtree: true }); };
  document.body ? go() : addEventListener('DOMContentLoaded', go);
})();
// FLOATING MENUS (J 8:55pm ET 16 Dec "EVERY toggle should be able to overlay on top of anything, not be cut off by boxes"):
// an open drop-down (a <details> whose panel is position:absolute) or a card pop-over (.pt-apan, .pt-bpan) is pinned with
// position:fixed to where it would sit, so no scrolling box or overflow:hidden parent can clip it. Re-placed on scroll / resize.
(function () {
  if (window.__floatMenus) return; window.__floatMenus = 1;
  const POP = '.pt-ac2>.pt-apan, .pt-bulk2>.pt-bpan', SKIP = '.jr-fd, .sn-dd, .jr-cxd, .pt-more, .pt-more2, .jr-sec, .jr-man, .pt-rep, .jr-pad, [data-nofloat]';
  const live = new Set();
  const panelOf = d => [...d.children].find(c => c.tagName !== 'SUMMARY');
  const unfix = p => { p.classList.remove('flt'); ['position', 'top', 'left', 'right', 'bottom', 'width', 'maxHeight', 'zIndex'].forEach(k => p.style[k] = ''); live.delete(p); };
  const place = p => {
    if (!p.isConnected) return unfix(p);
    const a = p.__anc; if (!a || !a.isConnected) return unfix(p);
    const r = a.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, w = p.offsetWidth, h = p.offsetHeight;
    let top = p.__card ? r.top + 32 : r.bottom + 4, left = p.__card ? r.left - 1 : (p.__right ? r.right - w : r.left);
    if (p.__card) p.style.width = Math.max(r.width + 2, 230) + 'px';
    if (left + w > vw - 8) left = vw - 8 - w; if (left < 8) left = 8;
    if (top + h > vh - 8 && r.top - h - 4 > 8 && !p.__card) top = r.top - h - 4;
    if (top + h > vh - 8) top = Math.max(8, vh - 8 - h);
    p.style.top = Math.round(top) + 'px'; p.style.left = Math.round(left) + 'px'; p.style.right = 'auto'; p.style.bottom = 'auto';
    p.style.maxHeight = Math.max(160, vh - Math.max(8, top) - 8) + 'px';
  };
  const fix = (p, anc, card) => {
    if (live.has(p)) return place(p);
    const cs = getComputedStyle(p); p.__right = cs.right !== 'auto' && cs.left === 'auto' || parseFloat(cs.right) <= 0 && cs.left === 'auto';
    p.__anc = anc; p.__card = card; p.classList.add('flt'); p.style.position = 'fixed'; p.style.zIndex = '9000'; live.add(p); place(p);
  };
  document.addEventListener('toggle', e => {
    const d = e.target; if (!(d instanceof HTMLDetailsElement) || d.matches(SKIP)) return; const p = panelOf(d); if (!p) return;
    if (!d.open) { if (live.has(p)) unfix(p); return; }
    if (getComputedStyle(p).position !== 'absolute') return;
    fix(p, d.querySelector(':scope>summary') || d, false);
  }, true);
  const scan = () => document.querySelectorAll(POP).forEach(p => fix(p, p.parentElement, true));
  new MutationObserver(() => { scan(); live.forEach(p => { if (!p.isConnected) live.delete(p); }); }).observe(document.documentElement, { childList: true, subtree: true });
  const re = () => live.forEach(place); addEventListener('scroll', re, true); addEventListener('resize', re);
})();

// SITE-WIDE SOFT PAGE CHANGE (J 4:50pm ET 17 Dec "have the tickers on top not refresh every time a new tab is clicked"):
// any link to another page of the site swaps only the page under the header; the ticker and the top menu stay put and never reload.
// Member Zone tabs keep their own switch (above). Anything odd = a normal page load.
(function () {
  if (window.__siteSoft || !window.fetch || !history.pushState || !window.DOMParser) return; window.__siteSoft = 1;
  const KEEP = el => el.matches('header.top, .tkr, script, .vcdock, [data-voice-persist]');
  // the kept header's links are written relative to the first page ("pricing/"): pin them to full addresses so they still work after a swap
  const pin = () => { document.querySelectorAll('head link[href]').forEach(l => l.setAttribute('href', l.href)); document.querySelectorAll('header.top a[href], header.top img[src]').forEach(x => { if (x.tagName === 'A') { const h = x.getAttribute('href'); if (h != null && !/^(#|[a-z]+:)/i.test(h)) x.setAttribute('href', x.href); } else x.setAttribute('src', x.src); }); };
  const mark = () => { pin(); [...document.body.children].forEach(x => { if (!KEEP(x)) x.dataset.pgn = '1'; }); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', mark) : mark();
  const SKIP = /^\/(api|auth|admin|studio|members\/charting|checkout|control|email-designs|pricing-designs|zone-layouts)(\/|$)/;
  const ok = a => !SKIP.test(location.pathname) && a && a.href && a.origin === location.origin && !a.target && !a.hasAttribute('download') && !a.dataset.full && !SKIP.test(a.pathname)
    && !/\.[a-z0-9]{2,5}$/i.test(a.pathname) && !(a.pathname === location.pathname && a.search === location.search);
  let busy = 0, count = 0;
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!ok(a) || a.closest('nav.subnav, .sn-dd')) return;
    if (!document.querySelector('header.top .menu') || busy) return;
    pin(); e.preventDefault(); go(a.href).catch(() => { location.href = a.href; });
  });
  const run = (old, into) => new Promise(res => { const n = document.createElement('script'); [...old.attributes].forEach(at => n.setAttribute(at.name, at.value));
    if (old.src) { n.async = false; n.onload = n.onerror = () => res(); } n.textContent = old.textContent; into.append(n); if (!old.src) res(); });
  async function go(url) {
    if (++count > 25 && !window.__vc?.inVoice) throw 0; busy = 1;
    try {
      const r = await fetch(url, { credentials: 'same-origin' }); if (!r.ok || r.redirected || !/html/.test(r.headers.get('content-type') || '')) throw 0;
      const d = new DOMParser().parseFromString(await r.text(), 'text/html');
      if (!d.querySelector('header.top .menu') || d.querySelector('meta[http-equiv="refresh"]')) throw 0;
      // the new page's own style sheets / <style> blocks (e.g. cio.css): load the missing ones first, so nothing draws unstyled
      const want = [...d.head.querySelectorAll('link[rel="stylesheet"]')].map(l => new URL(l.getAttribute('href'), url).href);
      const have = [...document.head.querySelectorAll('link[rel="stylesheet"]')]; const hv = have.map(l => l.href);
      await Promise.all(want.filter(h => !hv.includes(h)).map(h => new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.dataset.pgs = '1'; l.onload = l.onerror = res; document.head.append(l); })));
      const swap = async () => {
        history.pushState({ site: 1 }, '', url);
        document.title = d.title;
        have.forEach((l, i) => { if (!want.includes(hv[i])) l.remove(); }); document.querySelectorAll('head link[data-pgs]').forEach(l => { if (!want.includes(l.href)) l.remove(); });
        document.querySelectorAll('head style[data-pgs]').forEach(x => x.remove()); [...d.head.querySelectorAll('style')].forEach(x => { const y = document.createElement('style'); y.textContent = x.textContent; y.dataset.pgs = '1'; document.head.append(y); });
        const who = ['who-ok', 'mn-h'].filter(c => document.documentElement.classList.contains(c));
        document.documentElement.className = d.documentElement.className; who.forEach(c => document.documentElement.classList.add(c));
        document.body.className = d.body.className; Object.keys(document.body.dataset).forEach(k => delete document.body.dataset[k]); Object.assign(document.body.dataset, d.body.dataset);
        (window.__mzIv || []).forEach(id => clearInterval(id)); window.__mzIv = [];
        document.querySelectorAll('[data-pgn], .lvfloat, .tour-ov, .tour-tip, .jr-ppop, .jr-eqtip, .mzg-cw').forEach(x => x.remove()); window.__mzFL = null;
        const hd = document.querySelector('header.top'); let at = hd;
        const scripts = [];
        [...d.body.children].forEach(x => { if (x.matches('header.top, .tkr')) return; if (x.tagName === 'SCRIPT') { scripts.push(x); return; }
          const y = document.importNode(x, true); y.dataset.pgn = '1'; y.querySelectorAll('script').forEach(sc => { scripts.push(sc); sc.remove(); }); at.after(y); at = y; }); /* scripts inside a section (the home launch countdown) run too: they didn't on a click-through (J 7:04am ET 19 Dec) */
        // the menu: highlight the page you're on (same link the new page marks)
        { const on = d.querySelector('header.top .menu a.on'); const op = on ? new URL(on.getAttribute('href'), url).pathname : '';
          document.querySelectorAll('header.top .menu a').forEach(a => { if (a.closest('.medrop') || a.classList.contains('login') || a.classList.contains('btn')) return; let pth = ''; try { pth = new URL(a.href).pathname; } catch { /* skip */ }
            const mz = a.matches('[data-mem], .mewrap.mz:not(.cio) > a'); a.classList.toggle('on', !!op && (op.startsWith('/members/') ? mz : pth === op)); }); }

        scrollTo(0, 0);
        const box = document.createElement('div'); box.hidden = true; box.dataset.pgn = '1'; document.body.append(box);
        for (const sc of scripts) { if (/\/assets\/nav\.js/.test(sc.getAttribute('src') || '')) continue; await run(sc, box); }
        (window.__pgInit || []).forEach(f => { try { f(); } catch { /* one bit failing never blocks the page */ } });
        if (window.__mzGo && document.querySelector('nav.subnav')) window.__mzGo();
        dispatchEvent(new Event('sitepage'));
      };
      const vt = !!document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (vt) { const t = document.startViewTransition(swap); t.finished.catch(() => {}); t.ready.catch(() => {}); await t.updateCallbackDone; } else await swap();
    } finally { busy = 0; }
  }
  addEventListener('popstate', e => { if (e.state && e.state.site) location.reload(); });
})();

// Shared public navigation. Keep account controls and member dropdowns independent.
(() => {
  const menu = document.querySelector('header.top .menu');
  if (!menu || document.getElementById('public-nav-theme')) return;
  const join = menu.querySelector('a.btn.sm[href$="/waitlist/"]');
  if (join && join.textContent.trim() === 'Join') {
    join.classList.add('nav-wait');
    join.textContent = 'Join waitlist';
  }
  const style = document.createElement('style');
  style.id = 'public-nav-theme';
  style.textContent = `
header.top .menu a.nav-wait{white-space:nowrap;background:linear-gradient(110deg,#64ff28,#2fe6c8);color:#041509;box-shadow:0 0 22px #39ff1429,inset 0 1px #ffffff66;font-weight:800;padding-inline:22px}
header.top .menu a.nav-wait:hover{box-shadow:0 0 28px #39ff1452}
header.top .menu :is(a.on,.cio>a.on):not(.btn,.login,.medrop a){color:#86ff61;text-shadow:0 0 14px #39ff1466}
@media(min-width:861px){
 header.top .menu :is(a.nav-main,.cio>a)::after{display:block!important;content:'';position:absolute;inset:auto 0 -8px;width:100%;height:2px;background:linear-gradient(90deg,#39ff14,#2fe6c8);border-radius:3px;filter:none;opacity:0;transform:scaleX(0);transform-origin:left;box-shadow:0 0 9px #39ff1466;transition:transform .22s ease,opacity .18s;pointer-events:none}
 header.top .menu :is(a.nav-main,.cio>a):is(:hover,:focus-visible,.on)::after{opacity:1;transform:scaleX(1)}
}
@media(min-width:861px) and (max-width:1050px){header.top .menu{gap:15px}header.top .menu a.nav-wait{padding-inline:14px}}
@media(max-width:860px){
 header.top .menu :is(a.nav-main,.cio>a).on{background:linear-gradient(90deg,#39ff1419,transparent);box-shadow:inset 3px 0 #6bff45;padding-left:14px}
 header.top #m:checked ~ .menu{background:linear-gradient(145deg,#101712,#070a09 70%)!important;animation:navReveal .26s cubic-bezier(.2,.75,.25,1)}
 @keyframes navReveal{from{opacity:0;translate:0 -10px}to{opacity:1;translate:0 0}}
}
@media(prefers-reduced-motion:reduce){header.top #m:checked ~ .menu{animation:none}header.top .menu :is(a.nav-main,.cio>a)::after{transition:none}}
`;
  menu.querySelectorAll(':scope > a:not(.btn,.login,[data-mem],.locked)').forEach(a => a.classList.add('nav-main'));
  document.head.append(style);
})();

// A reload replaces the document. Only import the room for an active, same-tab handoff.
(() => {
  function resumeRoom(fromCache = false) {
    try {
      const key = 'oneind.room.handoff';
      const saved = sessionStorage.getItem(key);
      if (!saved) return;
      sessionStorage.removeItem(key);
      if (!matchMedia('(min-width: 768px)').matches || /^\/(auth|api|studio|checkout|logout|account)(\/|$)/.test(location.pathname)) return;
      const handoff = JSON.parse(saved);
      if (performance.getEntriesByType('navigation')[0]?.type !== 'reload' && !document.referrer.startsWith(location.origin + '/') && fromCache !== true) return;
      import('/assets/voice.js?v=19').then(room => room.restoreVoice?.(handoff)).catch(() => {});
    } catch { /* Storage may be disabled. */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resumeRoom, {once:true});
  else resumeRoom();
  addEventListener('pageshow', e => { if (e.persisted) resumeRoom(true); });
})();

// Compact phone navigation. Keep the original account and membership controls.
(() => {
  const nav = document.querySelector('header.top .menu');
  const check = document.querySelector('header.top #m');
  if (!nav || !check || nav.dataset.compact) return;
  nav.dataset.compact = '1';
  const mobile = matchMedia('(max-width:860px)');
  const css = document.createElement('style');
  const root = 'header.top #m:is(:checked,.folding) ~ .menu[data-compact]';
  const trigger = check.parentElement.querySelector('label.burger[for="m"]');
  if (!trigger) return;
  let folding;
  function alignCorner(){
    const box = trigger.getBoundingClientRect();
    const header = check.parentElement.getBoundingClientRect();
    const right = Math.max(6,header.right-box.right-4);
    const top = Math.max(0,box.top-header.top-4);
    nav.style.setProperty('--corner-right',right+'px');
    nav.style.setProperty('--corner-top',top+'px');
    nav.style.setProperty('--corner-limit',Math.max(80,window.innerHeight-header.top-top-12)+'px');
  }
  function finishFold(){
    clearTimeout(folding);
    check.classList.remove('folding');
    if(!check.checked)reset();
  }
  css.textContent = `@media(max-width:860px){
    ${root}{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px!important;position:absolute!important;inset:var(--corner-top,6px) var(--corner-right,10px) auto auto!important;margin:0!important;width:min(328px,calc(100% - var(--corner-right,10px) - 10px))!important;max-height:var(--corner-limit,80dvh);z-index:80;background:#0a110e!important;transform-origin:calc(100% - 26px) 26px;animation:cornerOpen .22s cubic-bezier(.2,.8,.2,1) both!important;overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:10px!important;border:1px solid #77988988;border-radius:19px;box-shadow:0 18px 54px #000b;backdrop-filter:blur(18px)}
    ${root}::before{content:"NAVIGATION";grid-column:1/-1;position:sticky;top:-10px;z-index:4;display:flex;align-items:center;width:auto;height:52px;background:#0a110e;margin:-10px -10px 0;padding-left:16px;color:#afffcf;font:bold 10px/1.4 sans-serif;letter-spacing:2px}
    header.top #m~.burger{position:relative;z-index:81;box-sizing:border-box;flex:0 0 44px;width:44px;height:44px;align-items:center;justify-content:center;margin:-10px;border-radius:50%;transition:background .18s}
    header.top #m~.burger i{transition:transform .2s,opacity .15s}
    header.top #m:checked~.burger{background:#23312b}
    header.top #m:checked~.burger:after{display:none}
    header.top #m:checked~.burger i:first-child{transform:translateY(7px) rotate(45deg)}
    header.top #m:checked~.burger i:nth-child(2){opacity:0}
    header.top #m:checked~.burger i:last-child{transform:translateY(-7px) rotate(-45deg)}
    header.top #m.folding~.menu[data-compact]{animation:cornerClose .16s ease-in both!important;pointer-events:none}
    @keyframes cornerOpen{from{opacity:0;transform:scale(.12)}to{opacity:1;transform:scale(1)}}
    @keyframes cornerClose{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.12)}}
    @media(prefers-reduced-motion:reduce){
      ${root},header.top #m.folding~.menu[data-compact]{animation:none!important}
      header.top #m~.burger,header.top #m~.burger i{transition:none}
    }
    ${root}>.mewrap{display:contents!important}
    ${root}>a,${root}>.mewrap>a{display:flex!important;align-items:center;justify-content:center;gap:6px;width:100%!important;margin:0!important;min-width:0;min-height:46px;box-sizing:border-box;padding:6px!important;font:700 14px/1.25 Inter,sans-serif!important;border:1px solid #ffffff30!important;border-radius:12px;background:linear-gradient(145deg,#252a2b,#111516);overflow-wrap:anywhere}
    ${root}>a[hidden]{display:none!important}
    ${root}>.mewrap:not(.cio)>a,${root}>a[data-mem],${root}>.mewrap>.medrop{grid-column:1/-1}
    ${root}>.mewrap>.medrop{position:static!important;width:100%;padding:0;display:none!important}
    ${root}>.mewrap.open>.medrop{display:block!important;visibility:visible;opacity:1;transform:none;pointer-events:auto}
    ${root}>.mewrap>.medrop a{min-height:44px;box-sizing:border-box}
    ${root}>.mewrap:is(.cio,.mz)>.mechev{display:none!important}
    ${root}>.mewrap.mz>a:after{content:'⌄';display:inline;position:static;background:none;width:auto;height:auto;opacity:1;transform:none}
    ${root}>.mewrap.open>a:after{content:'⌃'}
    ${root}>.mewrap.open>a,${root}>a.on{background:#19351b!important;border-color:#acfc53!important;color:#bcff73}
    ${root}>.mewrap:not(.mz)>a{grid-column:1;justify-content:start}
    ${root}>.mewrap:not(.mz)>.mechev{margin:auto;width:44px;height:44px}
    ${root}>.btn.sm{background:linear-gradient(110deg,#beff35,#32efbf)!important;color:#061609;border-radius:30px}
    ${root}>.login{border-radius:30px;border-color:#adff5d!important}
    ${root} .compact-icon{width:20px;height:20px;flex:none}
  }
  .compact-icon{display:none}
  @media(max-width:860px){${root} .compact-icon{display:block}}`;
  document.head.append(css);
  const icons = {
    '/':['#69b4ff','M3 10l9-8 9 8v11h-6v-7H9v7H3z'],
    '/what-you-get/':['#baff46','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 6-5 2 3-6z'],
    '/pricing/':['#ffcc63','M3 3h9l10 10-9 9L3 12zM8 8h.1'],
    '/faq/':['#d0a6ff','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1M12 17h.1'],
    member:['#39efd2','M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 22a9 9 0 0 1 18 0z']
  };
  const draw = () => {
    if (!mobile.matches || !check.checked) return;
    nav.querySelectorAll(':scope>a,:scope>.mewrap>a').forEach(a=>{
      const i=icons[a.hasAttribute('data-mem')?'member':a.pathname];
      if(i && !a.querySelector('.compact-icon')) a.insertAdjacentHTML('afterbegin','<svg class="compact-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="'+i[0]+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+i[1]+'"/></svg>');
    });
    const group=nav.querySelector('.mz:not(.cio) .medrop>div');
    if(group && !group.querySelector('[href="/members/welcome/"]')) group.insertAdjacentHTML('afterbegin','<a class="compact-icon-link" href="/members/welcome/">Member Zone home</a>');
  };
  const reset = except => nav.querySelectorAll('.mewrap').forEach(w=>{
    if(w===except)return;
    w.classList.remove('open');
    w.querySelector('.mechev')?.setAttribute('aria-expanded','false');
    w.querySelector(':scope>a')?.removeAttribute('aria-expanded');
  });
  function close(){
    if(!mobile.matches || !check.checked)return;
    check.checked=false;
    check.dispatchEvent(new Event('change',{bubbles:true}));
  }
  check.addEventListener('change',()=>{
    if(!mobile.matches)return;
    trigger.setAttribute('aria-expanded',String(check.checked));
    trigger.setAttribute('aria-label',check.checked?'Close menu':'Open menu');
    if(check.checked){
      finishFold();alignCorner();reset();draw();nav.scrollTop=0;
    }else if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      finishFold();
    }else{
      check.classList.add('folding');
      folding=setTimeout(finishFold,180);
    }
  });
  nav.addEventListener('click',e=>{
    if(!mobile.matches || !check.checked)return;
    const a=e.target.closest('a[href]');
    if(!a)return;
    const w=a.parentElement;
    if(w.matches('.mewrap.mz') && w.querySelector('.mechev') && !e.ctrlKey && !e.metaKey){
      e.preventDefault();reset(w);
      w.querySelector('.mechev').click();
      a.setAttribute('aria-expanded',String(w.classList.contains('open')));
      return;
    }
    close();
  },true);
  document.addEventListener('click',e=>{
    if(!nav.contains(e.target) && !e.target.closest('label[for="m"],#m'))close();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  window.addEventListener('pageshow',close);
  trigger.setAttribute('role','button');
  trigger.tabIndex=0;
  trigger.setAttribute('aria-expanded',String(check.checked));
  trigger.addEventListener('keydown',e=>{
    if(mobile.matches && (e.key==='Enter'||e.key===' ')){e.preventDefault();trigger.click()}
  });
  window.addEventListener('resize',()=>{if(mobile.matches && check.checked)alignCorner()});
  if(mobile.matches && check.checked)alignCorner();
  mobile.addEventListener('change',()=>{
    if(!mobile.matches){
      check.checked=false;finishFold();
      trigger.setAttribute('aria-expanded','false');
      trigger.setAttribute('aria-label','Menu');
      nav.querySelectorAll('.compact-icon,.compact-icon-link').forEach(el=>el.remove());
    }
  });
  draw();
})();
