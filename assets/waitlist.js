// /waitlist/ (J 8:41-8:42pm ET 15 Dec): save a card to join, we accept people by hand, charged only on acceptance.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PLAN = { 1: ['INDICATORS', '$49.99'], 2: ['ALL-ACCESS', '$89.99'] };
const HOW = `<ol class="wl-how"><li><b>Create your account.</b></li><li><b>Pick a tier and save your card.</b> Nothing is charged.</li><li><b>We go through the list by hand</b> and let people in a few at a time.</li><li><b>When you're accepted</b> your card is charged and your membership starts. We tell you on Discord and by email.</li></ol>`;
// Join the waitlist = create an account first, then save the card (J 12:59pm ET 16 Dec; Discord optional, J 1:02pm)
const go = t => '/account/?mode=signup&tier=' + t + '&next=' + encodeURIComponent('/checkout/?tier=' + t);
const JOIN = `<div class="wl-join"><a class="btn" href="${go(2)}">Join the waitlist · ALL-ACCESS</a><a class="btn ghost" href="${go(1)}">Join the waitlist · INDICATORS</a></div>`;
const JOIN_IN = `<div class="wl-join"><a class="btn" href="/checkout/?tier=2">Join the waitlist · ALL-ACCESS</a><a class="btn ghost" href="/checkout/?tier=1">Join the waitlist · INDICATORS</a></div>`;

export async function mount(el) {
  const sid = new URLSearchParams(location.search).get('sid');
  let d;
  try { d = await (await fetch('/api/waitlist' + (sid ? '?sid=' + encodeURIComponent(sid) : ''), { credentials: 'same-origin' })).json(); }
  catch { el.innerHTML = '<p class="note">Could not load. Refresh to try again.</p>'; return; }
  if (sid) history.replaceState(null, '', '/waitlist/');
  const card = h => { el.innerHTML = `<div class="wl-card">${h}</div>`; };
  // waitlist switched OFF in admin (J 1:05pm ET 16 Dec "when we go off waitlist then that page will be bypassed"): Join skips straight past this page
  // Existing members (Discord Server Shop / Whop / staff / website): skip the waitlist entirely
  if (d.member && d.member.tier && d.status !== 'wait') {
    const nm = d.member.tier === 2 ? 'ALL-ACCESS' : 'INDICATORS', mg = d.member.manage;
    return card(`<p class="kicker">ALREADY A MEMBER</p><h2>You're already in. 🎉</h2><p>You have <b>${nm}</b>${d.member.source === 'discord' ? ' through your Discord membership' : ''}, so there's no waitlist for you and <b>nothing to pay here</b>. Everything is open in the Member Zone.</p><div class="wl-join"><a class="btn" href="/members/">Go to the Member Zone</a>${mg ? `<a class="btn ghost" target="_blank" rel="noopener" href="${mg.url}">${mg.label}</a>` : '<a class="btn ghost" href="/account/">My account</a>'}</div>`);
  }
  if (!d.on && !['wait', 'ok'].includes(d.status)) { const t = +new URLSearchParams(location.search).get('tier'); location.replace(t === 1 || t === 2 ? '/checkout/?tier=' + t : '/pricing/'); return; }
  if (!d.signedIn) return card(`<h2>Get on the list.</h2><p>The #1INDICATORS website opens to everyone on <b>January 1st, 2027</b>. Until then we let people in by hand from the waitlist.</p>${HOW}${JOIN}<div class="wl-dm"><b>Already a member in our Discord?</b> You don't need the waitlist and there's nothing to pay. Sign in with Discord and your tier comes with you.<a class="btn discord sm" href="/auth/discord?next=/members/">Continue with Discord</a></div><p class="note">Already joined? <a href="/account/?next=/waitlist/">Log in</a> to check where you stand.</p>`);
  if (d.status === 'ok') return card(`<h2>You're in. 🎉</h2><p>You were accepted and your membership has started.</p><div class="wl-join"><a class="btn" href="/members/">Go to the Member Zone</a><a class="btn ghost" href="/account/">My account</a></div>`);
  if (d.status === 'no') return card(`<h2>Not this round.</h2><p>We couldn't take you in this time. Your saved card was removed and you were not charged. Questions? Open a ticket in our Discord.</p>`);
  if (d.status !== 'wait') return card(`<h2>Almost on the list.</h2><p>${d.status === 'card' ? "You started joining but your card wasn't saved yet, so you're not on the list." : "You're not on the waitlist yet."} Pick a tier to save your card. You're <b>not charged</b> until we accept you.</p>${HOW}${JOIN_IN}${d.discordLinked ? '' : `<div class="wl-dm"><b>Already a member in our Discord?</b> Link your Discord instead. Your tier comes with you and there's nothing to pay.<a class="btn discord sm" href="/auth/discord?next=/waitlist/">Link Discord</a></div>`}`);
  const [pn, pp] = PLAN[d.tier === 1 ? 1 : 2];
  card(`<p class="kicker">YOU'RE ON THE LIST</p><h2>You're on the <span class="wl-n">waitlist.</span></h2>
    <p>Plan: <b>${pn}</b>. Your card is saved and <b>has not been charged</b>. When we accept you it's charged ${pp}/month and your membership starts. We'll tell you on Discord and by email.</p>
    <form class="wl-f"><label>TradingView username <small>(so we can switch on your indicators the moment you're in)</small><input name="tv" maxlength="40" value="${esc(d.tv)}" placeholder="Your TradingView username" required></label>
      <label>How did you hear about us? <small>(optional)</small><input name="heard" maxlength="120" value="${esc(d.heard)}" placeholder="YouTube, TikTok, a friend…"></label>
      <div class="wl-fr"><button class="btn sm">Save</button><small class="wl-ok"></small></div></form>
    <p class="note">Want the other tier? <a href="/checkout/?tier=${d.tier === 1 ? 2 : 1}">Switch to ${PLAN[d.tier === 1 ? 2 : 1][0]}</a>. Link your Discord on your <a href="/account/">account</a> so your role lands the moment you're in.</p>`);
  const f = el.querySelector('.wl-f');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const ok = f.querySelector('.wl-ok'); ok.textContent = 'Saving…';
    try {
      const r = await (await fetch('/api/waitlist', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tv: f.tv.value, heard: f.heard.value }) })).json();
      ok.textContent = r.ok ? 'Saved ✓' : (r.error || 'Try again');
    } catch { ok.textContent = 'Network error. Try again.'; }
  });
}
