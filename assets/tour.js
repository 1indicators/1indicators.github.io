// WEBSITE TUTORIAL (J 2:14am ET 15 Dec): a click-through tour that points at each part of the Members zone.
// Starts by itself the first time a member comes in; a checklist of every stop sits in the corner and ticks off as they go.
// Replay any time from the orange "Website tutorial" card on Resources (window.__tour.start()).
// Saved on the account: oneind_tour_done = '1' when finished or skipped, oneind_tour_step = where they left off.
import * as AP from '/assets/acct-prefs.js?v=2';

const OR = '#ffd400';
// [page path, selector(s) (first one on screen wins; none = centred), title, text, section]
const ALL = [
  ['/members/welcome/', '', 'Welcome to the Members zone 👋', 'This quick tour points at everything the site does. It takes about 2 minutes. Click Next to go on, or Skip and come back to it any time from Resources.', 'Start'],
  ['/members/welcome/', '.wl-grid', 'Your apps', 'Every part of the Members zone has a card here. Tap one to open it. This page is where you land after you log in.', 'Start'],
  ['/members/welcome/', '.top .mewrap:not(.mz), .top .login.me', 'Your account', 'Hover or tap your name for your plan, your Discord rank, linking Discord, help and sign out. A red number here means you have a notice.', 'Start'],
  ['/members/', '.subnav', 'The tabs', 'These tabs switch between the pages right away, without reloading. The tour walks through each one now, starting with the #1DASHBOARD.', '#1DASHBOARD'],
  ['/members/', '.hx-q', 'Daily Trading Mindset', 'A new quote every weekday morning, the same one that posts in the Discord.', '#1DASHBOARD'],
  ['/members/', '.hx-chat', 'The Discord, on the site', 'Read every channel you have in the Discord and reply from here. The number on the Dashboard tab counts what you haven\'t read.', '#1DASHBOARD'],
  ['/members/', '.hx-news', 'News and the countdown', 'Live news, or switch to Economic news. Before a big release the bar turns red and says NO NEW TRADES, then tells you to let it settle.', '#1DASHBOARD'],
  ['/members/', '.hx-al', 'Live alerts', 'RADAR alerts land here as they fire. New ones also pop up in the top right on every page.', '#1DASHBOARD'],
  ['/members/', '.hx-lv', 'Live stream', 'When the team goes live, the stream plays right here.', '#1DASHBOARD'],
  ['/members/', '.hx-gp', 'Game plan', 'The plan for the session with the levels on the chart. Hover or tap a level to read its note.', '#1DASHBOARD'],
  ['/members/', '.hxz', 'Make it fit', 'Make the whole dashboard bigger or smaller, or press Fit to get it on one screen.', '#1DASHBOARD'],
  ['/members/digest/', '#mout .dgrid, #mout .lkd, #mout .mpane:not([hidden])', 'Market Digest', 'The full daily plan: levels, charts, the outlook and the week ahead. Customize layout lets you drag the boxes where you want them. (ALL-ACCESS)', 'Market Digest'],
  ['/members/journal/', '.jr-aitop', 'Log a trade with AI', 'Drop a screenshot of your trade here and the AI fills in the trade for you. Draw the green and red Long / Short position box on your chart first and it reads your entry, stop and target from it.', 'Journal'],
  ['/members/journal/', '.jr-pin', 'Or just paste it', 'Copied a screenshot? Click here and press Ctrl+V (Cmd+V on a Mac). You can paste anywhere on the page too.', 'Journal'],
  ['/members/journal/', 'details.jr-man', 'Fill in by hand', 'Anything the AI missed, or a trade without a picture, goes in here. Tick your prop accounts so the Prop tracker counts the trade.', 'Journal'],
  ['/members/journal/', '[data-imp]', 'Import your trades', 'Bring in a trade log from your broker (Tradovate, NinjaTrader, TopstepX and more). Then add the setup to each trade.', 'Journal'],
  ['/members/journal/', '.jr-cal', 'Your month', 'Every day\'s P&L, with the week total on the right. Tap a day to see only its trades.', 'Journal'],
  ['/members/journal/', '.jr-eqp', 'Equity curve', 'Switch the curve between All, Monthly, Weekly and Daily. The numbers under it show your peak, drawdown, best and worst day.', 'Journal'],
  ['/members/journal/', '.jr-list', 'Your trades', 'Tap a trade to see its notes and picture. Tap the 🔒 at the end of a row to unlock it and change any value right there.', 'Journal'],
  ['/members/journal/', '.jr-views', 'Trade history', 'Trade history is every trade in one list you can sort and search, with the chart picture the AI read. Your weekly report card and Game HUD sit further down the Journal page.', 'Journal'],
  ['/members/journal/', '[data-ledit]', 'Your layout', 'Edit layout lets you move and resize every box. It saves on your account.', 'Journal'],
  ['/members/props/', '.pt-hero', 'Prop tracker', 'Are you up or down on prop firms this year? Payouts minus everything you spent on accounts, resets and fees.', 'Prop tracker'],
  ['/members/props/', '.pt-nf2', 'New account', 'Add each account you buy: firm, size, eval or straight to funded, the profit target and drawdown. Add receipts so you have them at tax time.', 'Prop tracker'],
  ['/members/props/', '.pt-board', 'Your accounts', 'Each card fills up from the trades you log in the Journal. When it hits the target, the Funded or Payout button lights up. Edit ▾ on a card has everything else.', 'Prop tracker'],
  ['/members/props/', '.pt-more2', 'Prop statistics', 'By firm, the account timeline, statistics and a summary sheet with a tax estimate. Open any of them here.', 'Prop tracker'],
  ['/members/live/', '#lvout', 'Livestream', 'Morning Breakdown and the other streams, with the chat beside it. Keep watching in a mini player while you use the other tabs. (ALL-ACCESS)', 'Livestream'],
  ['/members/resources/', '.rxc-setup', 'Get set up', 'The Discord quickstart walks you through the Discord step by step. This tutorial lives here too if you want it again.', 'Resources'],
  ['/members/resources/', '.rxc-cvs', 'Courses', 'Futures 101, the #1STRAT course, the Trading Toolkit and the monthly Trading Psychology series. Each has the videos and key points.', 'Resources'],
  ['/members/resources/', '', 'You\'re all set ✅', 'That\'s the whole site. Replay this tour any time from the orange Website tutorial card here on Resources. Good trading.', 'Resources']];
let STEPS = ALL, SECS = [...new Set(STEPS.map(s => s[4]))];
// Tier 1 skips the ALL-ACCESS pages (window.__mLocked from members.js)
const trim = () => { const L = window.__mLocked || []; STEPS = ALL.filter(s => !L.includes(s[0])); SECS = [...new Set(STEPS.map(s => s[4]))]; };

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ui = null, cur = 0, seen = new Set(), tok = 0;
const vis = el => el && el.offsetWidth + el.offsetHeight > 0 && !el.closest('[hidden]');
const find = sel => { for (const s of sel.split(',')) { const e = [...document.querySelectorAll(s.trim())].find(vis); if (e) return e; } return null; };

function build() {
  ui = document.createElement('div'); ui.className = 'tour' + (innerWidth <= 700 ? ' fold' : ''); ui.style.setProperty('--o', OR);
  ui.innerHTML = `<div class="tour-hole" hidden></div><div class="tour-dim" hidden></div>
    <div class="tour-tip" role="dialog" aria-live="polite"><i class="tour-ar"></i><p class="tour-k"></p><h4></h4><p class="tour-d"></p>
      <div class="tour-bt"><button type="button" class="tour-skip" data-t="skip">Skip tour</button><span></span><button type="button" class="tour-b" data-t="back">← Back</button><button type="button" class="tour-n" data-t="next">Next →</button></div></div>
    <div class="tour-list"><button type="button" class="tour-lh" data-t="fold"><b>Website tutorial</b><small></small><i>▾</i></button><div class="tour-bar"><i></i></div><ol></ol></div>`;
  document.body.append(ui);
  ui.addEventListener('click', e => { const b = e.target.closest('[data-t],[data-sec]'); if (!b) return;
    if (b.dataset.sec) return go(STEPS.findIndex(s => s[4] === b.dataset.sec));
    const t = b.dataset.t; if (t === 'next') cur >= STEPS.length - 1 ? finish() : go(cur + 1); else if (t === 'back') go(Math.max(0, cur - 1)); else if (t === 'skip') finish(true); else if (t === 'fold') ui.classList.toggle('fold'); });
  addEventListener('keydown', key); addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
}
const key = e => { if (!ui) return; if (e.key === 'Escape') finish(true); else if (e.key === 'ArrowRight') ui.querySelector('[data-t=next]').click(); else if (e.key === 'ArrowLeft') go(Math.max(0, cur - 1)); };

function list() {
  const ol = ui.querySelector('ol'), done = SECS.filter(s => STEPS.every((x, i) => x[4] !== s || seen.has(i))).length;
  ol.innerHTML = SECS.map(s => { const idx = STEPS.map((x, i) => x[4] === s ? i : -1).filter(i => i >= 0), n = idx.filter(i => seen.has(i)).length, on = STEPS[cur][4] === s, ok = n === idx.length;
    return `<li class="${ok ? 'ok' : ''}${on ? ' on' : ''}"><button type="button" data-sec="${esc(s)}"><span class="tour-ck">${ok ? '✓' : ''}</span>${esc(s)}<small>${n}/${idx.length}</small></button></li>`; }).join('');
  ui.querySelector('.tour-lh small').textContent = `${done} of ${SECS.length} done`;
  ui.querySelector('.tour-bar i').style.width = (seen.size / STEPS.length * 100) + '%';
}

async function go(i) {
  if (i < 0) i = 0; cur = i; seen.add(i); AP.set('oneind_tour_step', String(i)); const my = ++tok, [path, sel, t, d, sec] = STEPS[i];
  if (location.pathname !== path) { if (!(window.__mShow && window.__mShow(path, true))) { location.href = path; return; } scrollTo(0, 0); }
  const tip = ui.querySelector('.tour-tip'); tip.querySelector('.tour-k').textContent = `${sec} · ${i + 1} of ${STEPS.length}`;
  tip.querySelector('h4').textContent = t; tip.querySelector('.tour-d').textContent = d;
  tip.querySelector('[data-t=back]').hidden = i === 0; tip.querySelector('[data-t=next]').textContent = i === STEPS.length - 1 ? 'Finish ✓' : i === 0 ? 'Start the tour →' : 'Next →';
  list(); ui.target = null; place();
  if (!sel) return;
  for (let k = 0; k < 40 && my === tok; k++) { const el = find(sel); if (el) { ui.target = el; const sc = sm => { const r = el.getBoundingClientRect(), ph = innerWidth <= 700, y = scrollY + r.top - (ph || r.height > innerHeight * .6 ? (ph ? 64 : 90) : (innerHeight - r.height) / 2); scrollTo({ left: 0, top: Math.max(0, y), behavior: sm ? 'smooth' : 'auto' }); }; sc(true);
      // pages that load late (journal, prop tracker) can put the scroll back: check again and move to it
      setTimeout(() => { if (my !== tok) return; const r = el.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .7) { sc(false); place(); } }, 900); setTimeout(place, 350); setTimeout(place, 800); place(); return; } await new Promise(r => setTimeout(r, 100)); }
}

function place() {
  if (!ui) return; const hole = ui.querySelector('.tour-hole'), dim = ui.querySelector('.tour-dim'), tip = ui.querySelector('.tour-tip'), ar = tip.querySelector('.tour-ar'), el = ui.target;
  const W = innerWidth, H = innerHeight, phone = W <= 700;
  if (!el || !vis(el)) { hole.hidden = true; dim.hidden = false; tip.className = 'tour-tip mid'; tip.style.left = tip.style.top = ''; return; }
  dim.hidden = true; hole.hidden = false; const r = el.getBoundingClientRect(), p = 8;
  const x = Math.max(4, r.left - p), y = Math.max(4, r.top - p), w = Math.min(W - 8, r.right + p) - x, h = Math.min(Math.max(r.height + 2 * p, 30), H - 8 - Math.max(0, y - 0));
  Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: Math.max(30, Math.min(r.bottom + p, H - 4) - y) + 'px' });
  tip.className = 'tour-tip'; if (phone) { tip.classList.add('ph'); tip.style.left = tip.style.top = ''; return; }
  const tw = tip.offsetWidth, th = tip.offsetHeight, below = Math.min(r.bottom + p, H) + 14, above = y - 14 - th;
  let top, side; if (below + th < H - 8) { top = below; side = 'up'; } else if (above > 8) { top = above; side = 'down'; } else { top = Math.max(8, Math.min(H - th - 8, r.top + 20)); side = r.left > tw + 40 ? 'right' : 'left'; }
  let left = side === 'right' ? x - tw - 16 : side === 'left' ? Math.min(W - tw - 8, x + w + 16) : Math.max(8, Math.min(W - tw - 8, r.left + Math.min(r.width, 260) / 2 - 30));
  if ((side === 'left') && left + tw > W - 8) { left = W - tw - 8; }
  const L = ui.querySelector('.tour-list').getBoundingClientRect(); if (left < L.right + 12 && top + th > L.top - 8 && top < L.bottom) left = Math.min(W - tw - 8, L.right + 14);
  tip.style.left = left + 'px'; tip.style.top = top + 'px'; tip.classList.add('ar-' + side);
  const ax = Math.max(14, Math.min(tw - 28, r.left + Math.min(r.width, 260) / 2 - left)); ar.style.left = side === 'up' || side === 'down' ? ax + 'px' : ''; ar.style.top = side === 'left' || side === 'right' ? Math.max(14, Math.min(th - 28, r.top + 20 - top)) + 'px' : '';
  void h;
}

function finish(skipped) {
  AP.set('oneind_tour_done', '1'); AP.set('oneind_tour_step', null); tok++; demo(false);
  if (!ui) return; removeEventListener('keydown', key); removeEventListener('resize', place); removeEventListener('scroll', place);
  ui.remove(); ui = null;
  if (skipped) { const n = document.createElement('div'); n.className = 'tour-toast'; n.textContent = 'Tour closed. Replay it any time from Resources → Website tutorial.'; document.body.append(n); setTimeout(() => n.remove(), 5000); }
}

const demo = on => { window.__tourDemo = on; dispatchEvent(new Event('tourdemo')); };
export function start(i = 0) { trim(); if (!ui) build(); seen = new Set(); demo(true); go(i); }
window.__tour = { start, get steps() { trim(); return STEPS.length; } };
// first time in with access (J 2:15am ET 15 Dec): a card slides in and ASKS them to take the tour; Skip is right there
function invite() {
  if (document.querySelector('.tour-invw')) return;
  // big, in the middle of the page, over a dark screen: they have to press Start or Skip (J 2:30am ET 15 Dec)
  const w = document.createElement('div'); w.className = 'tour-invw'; w.style.setProperty('--o', OR);
  w.innerHTML = `<div class="tour-inv" role="dialog" aria-modal="true" aria-labelledby="tourh"><div class="tour-ic">${ART}</div><p class="tour-k">WELCOME TO THE MEMBERS ZONE</p><h4 id="tourh">Take the website tutorial</h4><p>A quick click-through that points at everything on the site: the dashboard, the journal with AI, the prop tracker, the stream and the courses. About 2 minutes.</p>
    <div class="tour-bt"><button type="button" class="tour-skip" data-i="skip">Skip</button><span></span><button type="button" class="tour-n" data-i="go">Start the tutorial →</button></div><p class="tour-sm">You can replay it any time from Resources.</p></div>`;
  document.body.append(w); document.documentElement.classList.add('tour-lock'); requestAnimationFrame(() => w.classList.add('in')); w.querySelector('[data-i=go]').focus();
  w.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; w.remove(); document.documentElement.classList.remove('tour-lock'); if (b.dataset.i === 'go') start(+AP.get('oneind_tour_step') || 0); else finish(true); };
}
export const ART = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="10" width="40" height="30" rx="4" class="tz1"/><rect x="12" y="17" width="16" height="9" rx="2" class="tz2"/><path d="M12 31h26M12 35h18" class="tz3"/><circle cx="20" cy="21.5" r="9" class="tz4"/><path d="M38 30l14 6-6 2 5 8-3 2-5-8-4 4z" class="tz5"/></svg>';
AP.pull().then(() => { const q = new URLSearchParams(location.search); if (q.has('tour')) return setTimeout(() => start(0), 1000); if (q.has('tourinvite')) return setTimeout(invite, 900);
  if (AP.get('oneind_tour_done') === '1' || ui || q.has('notour')) return; setTimeout(invite, 1100); });
