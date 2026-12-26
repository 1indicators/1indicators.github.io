// /waitlist/ (J 8:41-8:42pm ET 15 Dec): save a card to join, we accept people by hand, charged only on acceptance.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PLAN = { 1: ['INDICATORS', '$49.99'], 2: ['ALL-ACCESS', '$89.99'] };
const go = t => '/account/?mode=signup&tier=' + t + '&next=' + encodeURIComponent('/checkout/?tier=' + t);
function entry(el,d){
 const q=new URLSearchParams(location.search);
 let tier=q.get('tier')==='1'?0:q.get('tier')==='2'?1:d.tier===1?0:1;
 const plans=['Indicators','All-Access'],prices=[PLAN[1][1],PLAN[2][1]];
 const login='<a class="mi-action" href="/auth/discord?next=/members/">Continue with Discord →</a>';
 const help='<a class="mi-link" href="/faq/#contact">Contact support</a>';
 const focusTitle=()=>{const h=el.querySelector('h1');h.tabIndex=-1;h.focus({preventScroll:true})};
 function welcome(){
 el.innerHTML='<div class="mi"><h1>Welcome to <em>#1 Indicators.</em></h1><p>Already a member? Use the Discord account connected to your membership.</p><article><small>Existing members</small><h2>Go straight to the Member Zone.</h2><p>We’ll check your membership automatically. No waitlist or second payment for active members.</p>'+login+'<a class="mi-link" href="/account/?mode=signin&next=/waitlist/">Sign in with your website account</a></article><article><small>New here?</small><p>Choose a plan and join the waitlist on 1indicators.com. Public launch is January 1, 2027.</p><button class="mi-option" type="button">View plans →</button></article></div>';
 el.querySelector('button').onclick=()=>{choose();focusTitle()};
 }
 function choose(){
 const cards=plans.map((p,i)=>'<button class="mi-card" type="button" data-tier="'+i+'" aria-pressed="'+(tier===i)+'"><div class="line"><small>'+p+'</small><b class="circle">'+(tier===i?'✓':'')+'</b></div><div class="price">'+prices[i]+'<span> / month</span></div><ul>'+(i?'<li>Everything in Indicators</li><li>Daily ES levels & audio rundown</li><li>Livestreams & member chat</li><li>Prop firm tracker & dashboard</li>':'<li>#1STRAT & Companion</li><li>RADAR alerts on 5 markets</li><li>Trading courses</li><li>Trade Journal</li>')+'</ul></button>').join('');
 
 const id=tier+1, dest=d.signedIn?'/checkout/?tier='+id:go(id);
 const note=d.signedIn?(d.discordLinked?'<p>Already paying? We couldn’t confirm an active membership. Check your linked account before joining again.</p>'+help:'<p>Already a Discord member? Check your existing access before joining.</p>'+login):'<button type="button" class="mi-link" id="mi-back">← Existing member? Sign in</button>';
 el.innerHTML='<div class="mi"><div class="mi-steps"><b>1 Plan</b><span>2 Account</span><span>3 Card</span><span>4 Waitlist</span></div><h1>Choose <em>your plan.</em></h1><p>We review new members by hand. Your first charge happens only when we accept you.</p>'+(d.status==='card'?'<p>Your card hasn’t been saved yet. Finish signup to join the list.</p>':'')+'<div class="mi-grid">'+cards+'</div><details><summary>Order summary · '+plans[tier]+' <strong>$0 today</strong></summary><p>Stripe saves your card. Billing starts at '+prices[tier]+' per month when you’re accepted and renews monthly until canceled. We’ll notify you by email and on Discord if linked.</p></details><a class="mi-action" href="'+dest+'">Continue with '+plans[tier]+' →</a>'+note+'</div>';
 el.querySelectorAll('[data-tier]').forEach(b=>b.onclick=()=>{tier=Number(b.dataset.tier);const open=el.querySelector('details').open;choose();el.querySelector('details').open=open;el.querySelector('[aria-pressed=true]').focus({preventScroll:true})});
 const back=el.querySelector('#mi-back');if(back)back.onclick=()=>{welcome();focusTitle()};
 }
 if(d.signedIn||['1','2'].includes(q.get('tier')))choose();else welcome();
}

export async function mount(el) {
  const sid = new URLSearchParams(location.search).get('sid');
  let d;
  try { d = await (await fetch('/api/waitlist' + (sid ? '?sid=' + encodeURIComponent(sid) : ''), { credentials: 'same-origin' })).json(); }
  catch { el.innerHTML = '<p class="note">Could not load. Refresh to try again.</p>'; return; }
  if (!d || typeof d.signedIn !== 'boolean') { el.textContent='Unable to check membership. Please refresh.'; return; }
  if (sid) history.replaceState(null, '', '/waitlist/');
  const card = h => { el.innerHTML = `<div class="wl-card">${h}</div>`; };
  // waitlist switched OFF in admin (J 1:05pm ET 16 Dec "when we go off waitlist then that page will be bypassed"): Join skips straight past this page
  // Existing members (Discord Server Shop / Whop / staff / website): skip the waitlist entirely
  if (d.member && d.member.tier) { location.replace('/members/'); return; }
  if (!d.on && !['wait', 'ok'].includes(d.status)) { const t = +new URLSearchParams(location.search).get('tier'); location.replace(t === 1 || t === 2 ? '/checkout/?tier=' + t : '/pricing/'); return; }
  if (!d.signedIn) return entry(el,d);
  if (d.status === 'ok') return card(`<h2>You're in. 🎉</h2><p>You were accepted and your membership has started.</p><div class="wl-join"><a class="btn" href="/members/">Go to the Member Zone</a><a class="btn ghost" href="/account/">My account</a></div>`);
  if (d.status === 'no') return card(`<h2>Not this round.</h2><p>We couldn't take you in this time. Your saved card was removed and you were not charged. Questions? Open a ticket in our Discord.</p>`);
  if (d.status !== 'wait') return entry(el,d);
  const [pn, pp] = PLAN[d.tier === 1 ? 1 : 2];
  card(`<p class="kicker">✓ STEP 4 · PENDING MANUAL REVIEW</p><h2>You're on the <span class="wl-n">waitlist.</span></h2>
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
