// Members area: Dashboard, Course, Member bank. Needs an account with Tier 1 or Tier 2
// (website plan, access given by the admin, or a tier role in Discord).
(async () => {
  const PAGE = document.body.dataset.page, out = document.getElementById('mout'), q = new URLSearchParams(location.search);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = c => '$' + (c / 100).toFixed(2);
  const GUILD = 'https://discord.com/channels/1503855753465696336';
  const errors = {
    format: 'Codes are 3 to 15 letters or numbers, no spaces.',
    taken: 'That code is taken. Try another one.',
    have: 'You already have a code.',
    members: 'Only members can make a code.',
    fail: 'We couldn\'t make your code just now. Try again in a minute.',
  };
  let me;
  try { me = await (await fetch('/api/me', { credentials: 'same-origin' })).json(); } catch { out.innerHTML = '<p class="note">Couldn\'t load. Refresh to try again.</p>'; return; }
  if (!me.signedIn) { location.href = '/account/?mode=signin&next=' + encodeURIComponent(location.pathname); return; }
  const u = me.user, A = me.access || { tier: 0 }, p = me.plan;
  const names = { 1: 'TIER 1 · INDICATORS', 2: 'TIER 2 · ALL-ACCESS' };
  document.getElementById('mhello').textContent = u.firstName ? 'Welcome back, ' + u.firstName : 'Welcome back';
  if (!A.tier) {
    out.innerHTML = `<div class="mcard" style="max-width:640px"><h3>🔒 The members area is for members</h3>
      <p class="note">Join Tier 1 or Tier 2 to unlock the courses, your dashboard and the member bank.</p>
      <div class="ctas"><a class="btn" href="/pricing/">See the tiers</a></div>
      <p class="note" style="margin-top:14px">Already a member through Whop or the Discord Server Shop? ${u.discord ? 'Your Discord role wasn\'t found. Open a ticket in Discord and we\'ll sort it out.' : '<a href="/account/">Link your Discord on your account page</a> and you\'re in.'}</p></div>`;
    return;
  }

  const dash = () => {
    const src = A.source === 'website' ? (p.cancelAtPeriodEnd ? 'Cancelled. Access ends ' : 'Renews ') + new Date(p.renews * 1000).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
      : A.source === 'admin' ? 'Access given by #1 Indicators' : 'Membership through Discord or Whop';
    const start = A.tier === 2 ? GUILD + '/1579657754786795581' : GUILD + '/1581222653656698881';
    const rf = me.referral, B = rf && rf.bank;
    return `<div class="mgrid">
      <div class="mcard"><small class="note">YOUR PLAN</small><span class="big tname t${A.tier}c">${names[A.tier]}</span><p class="note">${esc(src)}</p>
        ${A.source === 'website' ? '<a class="btn ghost sm" href="/api/portal">Manage plan</a>' : A.tier === 1 ? '<a class="btn ghost sm" href="/pricing/">Upgrade to ALL-ACCESS</a>' : ''}</div>
      <div class="mcard"><small class="note">DISCORD</small>${u.discord ? `<span class="big">@${esc(u.discord.username)}</span><p class="note">Linked. Your role and channels are on.</p><a class="btn discord sm" href="${GUILD}" target="_blank" rel="noopener">Open Discord</a>`
        : `<span class="big">Not linked</span><p class="note">Link it to get your role and member channels.</p><a class="btn discord sm" href="/auth/discord">Link Discord</a>`}</div>
      <div class="mcard"><small class="note">MEMBER BANK</small>${B ? `<span class="big">${money(Math.max(0, B.available))}</span><p class="note">ready · ${money(B.onHold)} on hold</p>`
        : `<span class="big">Earn with a code</span><p class="note">Make your own code and earn on every member it brings in.</p>`}<a class="btn ghost sm" href="/members/bank/">Open member bank</a></div>
    </div>
    <h3 style="margin-top:34px">Start here</h3>
    <div class="mgrid">
      <div class="mcard"><h3>🏁 Get started</h3><p class="note">The step-by-step setup for your tier, in Discord.</p><a class="btn sm" href="${start}" target="_blank" rel="noopener">Open get-started</a></div>
      <div class="mcard"><h3>🎓 Courses</h3><p class="note">Futures 101, the #1STRAT Strategy Course, the Trading Toolkit and Monthly Trading Psychology.</p><a class="btn sm" href="/members/course/">Go to courses</a></div>
      <div class="mcard"><h3>📈 Your indicators</h3><p class="note">They're switched on for the TradingView username you gave at checkout, within 24 hours. Find them under Invite-only scripts in TradingView.</p><a class="btn ghost sm" href="https://www.tradingview.com/chart/" target="_blank" rel="noopener">Open TradingView</a></div>
      <div class="mcard"><h3>🛟 Need help?</h3><p class="note">Open a ticket in the Discord support channel and the team will sort it out.</p><a class="btn ghost sm" href="${GUILD}" target="_blank" rel="noopener">Open Discord</a></div>
    </div>`;
  };

  const FORUM = GUILD + '/1572068832175063110';
  const COURSES = [
    ['📘', 'Futures 101', 'Start here if futures are new to you.'],
    ['🎯', '#1STRAT Strategy Course', 'How to trade with #1STRAT, step by step.'],
    ['🧰', 'Trading Toolkit', 'The tools and setups to use alongside the indicators.'],
    ['🧠', 'Monthly Trading Psychology', 'A new mindset session every month.'],
  ];
  const course = () => `<p class="note" style="max-width:720px">Every course is included with your membership. The lessons live in the Discord member-resources forum for now; they're moving onto this page next.</p>
    <div class="mgrid">${COURSES.map(([i, t, d]) => `<div class="mcard course"><span class="tag2">INCLUDED</span><h3>${i} ${esc(t)}</h3><p class="note">${esc(d)}</p>
      <a class="btn sm" href="${FORUM}" target="_blank" rel="noopener">Open in Discord</a></div>`).join('')}</div>`;

  const bankPage = () => {
  let earn = '';
    const rf = me.referral;
    if (!rf) return '<p class="note">Your member bank opens once you have a membership.</p>';
    {
      const money = c => '$' + (c / 100).toFixed(2);
      const R = rf.rates, rerr = q.get('referror') && errors[q.get('referror')] ? `<p class="err">${errors[q.get('referror')]}</p>` : '';
      const how = `Friends who use your code get ${R.off}% off their first month. You earn ${R.first}% of their first payment, then ${R.later}% of every month they stay. Use it on your membership or withdraw it.`;
      if (!rf.code) {
        earn = `<div class="earn" id="earn"><h3>🎟️ Earn with your own code</h3><p class="note" style="margin:0">${how}</p>
          <form method="post" action="/api/referral"><input name="code" required minlength="3" maxlength="15" pattern="[A-Za-z0-9]{3,15}" placeholder="YOURNAME20" aria-label="Your code"><button class="btn" type="submit">Make my code</button></form>
          ${rerr}<p class="note">3 to 15 letters or numbers. It can't be changed later.</p></div>`;
      } else {
        const c = rf.code, B = rf.bank, link = location.origin + '/pricing/?code=' + encodeURIComponent(c.code);
        const day = t => new Date(t * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const up = B.upcoming.length ? `<ul class="blist">${B.upcoming.map(x => `<li><span>${money(x.amount)}</span><small>ready ${day(x.at)}</small></li>`).join('')}</ul>` : '<p class="note" style="margin:0">Nothing on hold right now.</p>';
        const hist = B.history.map(x => `<li><span>${x.kind === 'earned' ? '+' : '−'}${money(x.amount)}</span><small>${day(x.at)} · ${x.kind === 'earned' ? `${x.rate}% of a ${esc(x.code)} payment (${x.status === 'cleared' ? 'cleared' : 'on hold until ' + day(x.available_at)})` : x.kind === 'credit' ? 'used on your membership' : x.status === 'paid' ? 'withdrawn' : 'withdrawal requested'}</small></li>`).join('');
        earn = `<div class="earn" id="earn"><h3>🏦 Member bank</h3>
          <div class="code"><b>${esc(c.code)}</b><button type="button" class="btn ghost sm" data-copy="${esc(link)}">Copy share link</button><small class="note" style="margin:0">${c.referred} ${c.referred === 1 ? 'person' : 'people'} joined with your code</small></div>
          ${c.active ? '' : '<p class="err" style="margin:0 0 8px">Your code is switched off. It works again when your membership is active.</p>'}
          ${c.demo ? '<p class="note" style="margin:0 0 8px">Sample data for preview. These numbers are not real.</p>' : ''}
          <div class="nums bank"><div class="ready"><small>Ready to use</small><b>${money(Math.max(0, B.available))}</b></div><div><small>On hold (${R.holdDays} days)</small><b>${money(B.onHold)}</b></div>
            <div><small>Earned all time</small><b>${money(B.earned)}</b></div><div><small>Used or withdrawn</small><b>${money(B.usedOnBill + B.withdrawn)}</b></div></div>
          ${B.requested ? `<p class="note" style="margin:0 0 8px">⏳ ${money(B.requested)} withdrawal on its way.</p>` : ''}
          ${B.available < 0 ? `<p class="note" style="margin:0 0 8px">A refunded payment took back ${money(-B.available)}. Your next earnings cover it first.</p>` : ''}
          <div class="bacts">
            <button type="button" class="btn" id="bcredit" ${B.available > 0 && p && p.tier ? '' : 'disabled'}>Use on my membership</button>
            <button type="button" class="btn ghost" id="bwd" ${B.available >= B.minWithdraw ? '' : 'disabled'}>Withdraw</button>
          </div>
          <form id="wdform" class="wd" hidden><label for="wm">Where should we send it?</label><input id="wm" maxlength="120" placeholder="PayPal: you@email.com  or  Cash App: $you" required><button class="btn" type="submit">Request ${money(Math.max(0, B.available))}</button></form>
          <p id="bmsg" class="note" hidden></p>
          <h4>Clearing soon</h4>${up}
          ${hist ? `<h4>History</h4><ul class="blist">${hist}</ul>` : ''}
          <p class="note" style="margin-top:12px">${how} Money stays on hold for ${R.holdDays} days after each payment in case of a refund, then it's ready to use on your membership or withdraw ($10 minimum).</p>
          <p class="note">When you post your code, say that you earn from it (for example "#ad" or "I get a cut if you join").</p></div>`;
      }
    }
    return earn;
  
  };

  if (PAGE === 'dash') out.innerHTML = dash();
  if (PAGE === 'course') out.innerHTML = course();
  if (PAGE === 'bank') {
    if (q.get('refmade')) { const m = document.getElementById('mmsg'); m.textContent = '🎟️ Your code is live. Share it and you earn on every payment it brings in.'; m.hidden = false; }
    out.innerHTML = `<div class="members">${bankPage()}</div>`;
  out.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied ✓'; } catch { prompt('Copy your link:', b.dataset.copy); }
    });
    const bmsg = document.getElementById('bmsg');
    const bank = async (body, btn) => {
      btn.disabled = true;
      let res;
      try { res = await (await fetch('/api/bank', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); }
      catch { res = { error: 'Network error. Try again.' }; }
      bmsg.textContent = res.ok ? '✅ ' + res.message : '⚠️ ' + res.error; bmsg.hidden = false;
      if (res.ok) setTimeout(() => location.reload(), 2000); else btn.disabled = false;
    };
    const bc = document.getElementById('bcredit'), bw = document.getElementById('bwd'), wf = document.getElementById('wdform');
    if (bc) bc.onclick = () => bank({ action: 'credit' }, bc);
    if (bw) bw.onclick = () => { wf.hidden = false; wf.querySelector('input').focus(); };
    if (wf) wf.onsubmit = e => { e.preventDefault(); bank({ action: 'withdraw', method: wf.querySelector('input').value }, wf.querySelector('button')); };
  
  }
})();
