// The chat bull, bottom right on every page (J 3:05am ET 15 Dec). Visitors: the public helper. Members: the members coach.
// The server decides which (by the signed-in tier); the page only picks the greeting. Avatars from the robo bull set (generators/chat-bull/robo.js).
(function () {
  if (window.__askbot || /^\/(admin|auth)\//.test(location.pathname)) return; window.__askbot = 1;
  const AV = {"pub": "<svg viewBox=\"0 0 120 120\"><defs><linearGradient id=\"RID\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a948a\"/><stop offset=\"1\" stop-color=\"#2a302a\"/></linearGradient></defs><path d=\"M34 42 L10 20 L22 48Z M86 42 L110 20 L98 48Z\" fill=\"#8a948a\" stroke=\"#222\" stroke-width=\"1.5\"/><path d=\"M60 30 L94 46 V82 L60 102 L26 82 V46Z\" fill=\"url(#RID)\" stroke=\"#1a1f1a\" stroke-width=\"2\"/><rect x=\"32\" y=\"50\" width=\"56\" height=\"14\" rx=\"3\" fill=\"#050805\"/><g class=\"ab-scan\"><rect x=\"56\" y=\"54\" width=\"16\" height=\"6\" fill=\"#39ff14\" opacity=\".25\"/><rect x=\"58\" y=\"51\" width=\"14\" height=\"12\" rx=\"2\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></g><path d=\"M42 74 h36 l-6 20 h-24Z\" fill=\"#1a1f1a\"/><circle cx=\"53\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><circle cx=\"67\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><path d=\"M60 34 v-14\" stroke=\"#8a948a\" stroke-width=\"3\"/><circle cx=\"60\" cy=\"18\" r=\"4.5\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></svg>", "mem": "<svg viewBox=\"0 0 120 120\"><defs><linearGradient id=\"RID\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a948a\"/><stop offset=\"1\" stop-color=\"#2a302a\"/></linearGradient></defs><path d=\"M34 42 L10 20 L22 48Z M86 42 L110 20 L98 48Z\" fill=\"#8a948a\" stroke=\"#222\" stroke-width=\"1.5\"/><path d=\"M60 30 L94 46 V82 L60 102 L26 82 V46Z\" fill=\"url(#RID)\" stroke=\"#1a1f1a\" stroke-width=\"2\"/><rect x=\"32\" y=\"50\" width=\"56\" height=\"14\" rx=\"3\" fill=\"#050805\"/><g class=\"ab-scan\"><rect x=\"56\" y=\"54\" width=\"16\" height=\"6\" fill=\"#39ff14\" opacity=\".25\"/><rect x=\"58\" y=\"51\" width=\"14\" height=\"12\" rx=\"2\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></g><path d=\"M42 74 h36 l-6 20 h-24Z\" fill=\"#1a1f1a\"/><circle cx=\"53\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><circle cx=\"67\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><path d=\"M60 34 v-14\" stroke=\"#8a948a\" stroke-width=\"3\"/><circle cx=\"60\" cy=\"18\" r=\"4.5\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></svg>"};
  const LS = 'oneind_ask_hist', mem0 = /^\/members\//.test(location.pathname) || /^\/account\//.test(location.pathname);
  let mode = sessionStorage.getItem('oneind_ask_mode') || (mem0 ? 'member' : 'public');
  // The signed-in tier, from nav.js's cached /api/me (0 = visitor or no plan). Members get member offers on every page, not
  // just inside the Members zone, and Tier 1 vs ALL-ACCESS get their own (J 7:36pm ET 15 Dec: it asked a Tier 2 member which tier fits).
  const tierNow = () => { try { const c = JSON.parse(sessionStorage.getItem('oneind_me') || 'null'); return (c && c.me && c.me.signedIn && c.me.access && c.me.access.tier) || 0; } catch { return 0; } };
  const syncTier = () => { const n = tierNow(); if (n && mode !== 'member') { mode = 'member'; sessionStorage.setItem('oneind_ask_mode', mode); if (b) b.innerHTML = av(mode, 'abv1'); } return n; };
  const av = (m, id) => (m === 'member' ? AV.mem : AV.pub).replace(/RID/g, id);
  const T = {
    public: { name: 'Robo Bull', sub: 'Ask me anything about #1 Indicators', hi: "Hey! I'm Robo Bull. Ask me about the indicators, the two tiers, or how to join.", chips: ['What do I get?', 'Tier 1 vs ALL-ACCESS?', 'How do I join?', 'Can I cancel anytime?'] },
    member: { name: 'Robo Bull Coach', sub: 'Your #1STRAT and members zone coach', hi: "Hey! I'm your coach. Ask me anything about the #1STRAT strategy, send me a trade screenshot (📎 or paste it) for a review, or ask about your account and the site.", chips: ['What is a Failed Breakdown?', 'How does the buffer work?', 'Where do I put my stop?', '📎 Review my trade', 'When does my plan renew?'] },
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)(\/[a-z0-9\-\/#]+\/?)(?=[\s.,)]|$)/gi, '$1<a href="$2">$2</a>').replace(/\n- /g, '\n• ').replace(/\n/g, '<br>');
  let hist = []; try { hist = JSON.parse(sessionStorage.getItem(LS) || '[]'); } catch { hist = []; }
  const save = () => { try { sessionStorage.setItem(LS, JSON.stringify(hist.slice(-30))); } catch { /* */ } };
  const css = document.createElement('style');
  css.textContent = `
.ab-b{position:fixed;right:18px;bottom:18px;z-index:60;width:64px;height:64px;border-radius:50%;border:0;padding:0;cursor:pointer;background:#071007;box-shadow:0 0 0 2px #39ff14,0 0 22px rgba(57,255,20,.55),0 10px 24px rgba(0,0,0,.6);display:grid;place-items:center;transition:transform .15s}
.ab-b:hover{transform:translateY(-2px) scale(1.04)}.ab-b svg{width:52px;height:52px}
.ab-b .ab-tip{position:absolute;right:74px;bottom:8px;display:flex;align-items:center;gap:10px;width:max-content;max-width:min(290px,calc(100vw - 110px));text-align:left;line-height:1.35!important;background:#0b120b;color:#e8eee8;border:1px solid #39ff1466;border-radius:14px 14px 4px 14px;padding:10px 12px;font:700 13px/1 Inter,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 18px rgba(57,255,20,.18);animation:abtip .4s ease both}.ab-b .ab-tip i{font-style:normal;color:#8a968a;font-size:12px;padding:2px 4px;flex:none}.ab-b .ab-tip i:hover{color:#fff}
@keyframes abtip{from{opacity:0;transform:translateX(8px)}}
.ab-p{position:fixed;right:18px;bottom:94px;z-index:9000;width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 130px));display:flex;flex-direction:column;background:rgba(8,12,8,.97);border:1px solid #39ff1455;border-radius:20px;box-shadow:0 0 30px rgba(57,255,20,.18),0 20px 50px rgba(0,0,0,.7);overflow:hidden;font-family:Inter,system-ui,sans-serif;animation:abin .18s ease both}
@keyframes abin{from{opacity:0;transform:translateY(10px) scale(.98)}}
.ab-h{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #1f2b20;background:linear-gradient(#0d160d,#080c08)}
.ab-h svg{width:44px;height:44px;flex:none}.ab-h b{display:block;color:#fff;font-size:15px}.ab-h small{color:#8a968a;font-size:12px}
.ab-h .ab-x,.ab-h .ab-n{white-space:nowrap;margin-left:auto;background:none;border:1px solid #2a352a;color:#cfd6cf;border-radius:999px;font-size:12px;padding:6px 10px;cursor:pointer}.ab-h .ab-n{margin-left:auto}.ab-h .ab-x{margin-left:6px}
.ab-m{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin}
.ab-m .u,.ab-m .a{max-width:86%;padding:10px 13px;border-radius:16px;font-size:14px;line-height:1.45;color:#e8eee8}
.ab-m .u{align-self:flex-end;background:#39ff14;color:#000;border-bottom-right-radius:5px;font-weight:600}
.ab-m .a{align-self:flex-start;background:#121a12;border:1px solid #1f2b20;border-bottom-left-radius:5px}.ab-m .a a{color:#39ff14}
.ab-m .t i{display:inline-block;width:7px;height:7px;margin:0 2px;border-radius:50%;background:#39ff14;animation:abd 1s infinite}.ab-m .t i:nth-child(2){animation-delay:.15s}.ab-m .t i:nth-child(3){animation-delay:.3s}
@keyframes abd{0%,80%{opacity:.25}40%{opacity:1}}
.ab-c{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}.ab-c button{background:#0d140d;border:1px solid #2a352a;color:#cfd6cf;border-radius:999px;font:600 12px/1 inherit;padding:8px 11px;cursor:pointer}.ab-c button:hover{border-color:#39ff14;color:#fff}
.ab-f{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #1f2b20}
.ab-f textarea{flex:1;resize:none;height:42px;max-height:110px;background:#050705;color:#fff;border:1px solid #2a352a;border-radius:12px;padding:11px 12px;font:14px/1.3 inherit}
.ab-f textarea:focus{outline:none;border-color:#39ff14}
.ab-f button{background:#39ff14;color:#000;border:0;border-radius:12px;font:800 14px inherit;padding:0 16px;cursor:pointer}.ab-f button:disabled{opacity:.5}
.ab-at{display:grid;place-items:center;width:42px;border:1px solid #2a352a;border-radius:12px;cursor:pointer;font-size:18px}.ab-at:hover{border-color:#39ff14}
.ab-pv{padding:8px 14px 0;position:relative}.ab-pv img{max-height:90px;max-width:100%;border-radius:10px;border:1px solid #39ff1466;display:block}.ab-pv button{position:absolute;top:2px;left:8px;width:22px;height:22px;border-radius:50%;border:0;background:#ff3b3b;color:#fff;cursor:pointer;font-size:12px}
.ab-m .u img{display:block;max-width:100%;border-radius:10px;margin-bottom:6px}
.ab-fine{padding:0 14px 8px;color:#6d746d;font-size:10.5px}
body:has(.jbar.on) .ab-b{bottom:84px}body:has(.jbar.on) .ab-p{bottom:160px}
@media(max-width:600px){.ab-b{width:54px;height:54px;right:12px;bottom:12px}.ab-b svg{width:44px;height:44px}.ab-p{right:8px;left:8px;width:auto;bottom:76px;height:calc(100vh - 150px)}}
body:has(.lvfloat.mini:not([hidden])) .ab-b{bottom:276px}body:has(.lvfloat.mini:not([hidden])) .ab-p{bottom:352px}@media(max-width:700px){body:has(.lvfloat.mini:not([hidden])) .ab-b{bottom:calc(min(240px,60vw) * 9 / 16 + 54px)}body:has(.lvfloat.mini:not([hidden])) .ab-p{bottom:calc(min(240px,60vw) * 9 / 16 + 118px)}}body.hxfull .ab-b,body:has(.tour-inv) .ab-b,body:has(.tour-list) .ab-b{display:none}
@keyframes abscan{0%{transform:translateX(-22px)}100%{transform:translateX(14px)}}
.ab-scan{animation:abscan 2.6s ease-in-out infinite alternate}
.ab-quiet .ab-scan{animation:none}
@media(prefers-reduced-motion:reduce){.ab-scan{animation:none}}
@media print{.ab-b,.ab-p{display:none!important}}`;
  document.head.append(css);
  const b = document.createElement('button'); b.className = 'ab-b'; b.type = 'button'; b.setAttribute('aria-label', 'Chat with Robo Bull'); setTimeout(syncTier, 1500);
  b.innerHTML = av(mode, 'abv1');
  document.body.append(b);
  const QUIET = /^\/(checkout|account)\//.test(location.pathname); if (QUIET) document.documentElement.classList.add('ab-quiet');
  // Every so often the bot offers something it can do (J 6:22pm ET 15 Dec): a speech bubble beside it, different each time and
  // matched to the page. Tap it and the chat opens with that question asked, or with the picture picker for a trade review.
  // ✕ on the bubble = no more today. Never while the chat is open, in Dashboard full screen, or on checkout / account pages.
  const NUDGE = {
    t1: [
      ['Took a trade today? Send me the chart and I\'ll review it.', 'pic'], ['Need help setting up #1STRAT on your chart?', 'How do I set up #1STRAT on my chart?'],
      ['Want me to explain how the RADAR alerts work?', 'How do the RADAR alerts work?'], ['Curious what ALL-ACCESS adds to your plan?', 'What does ALL-ACCESS add on top of my Tier 1 plan?'],
      ['Want a quick tour of what\'s open on your plan?', 'Give me a quick tour of what my plan includes on the site.'], ['Want to know when your plan renews?', 'When does my plan renew?']],
    t2: [
      ['Took a trade today? Send me the chart and I\'ll review it.', 'pic'], ['Want help reading the game plan levels?', 'How do I read the game plan levels in the Market Digest?'],
      ['Need help setting up #1STRAT on your chart?', 'How do I set up #1STRAT on my chart?'], ['Want tips for getting more out of the Dashboard?', 'Give me tips for using the Dashboard.'],
      ['Want me to explain how the RADAR alerts work?', 'How do the RADAR alerts work?'], ['Want a trade looked at? Paste a screenshot and I\'ll break it down.', 'pic'],
      ['Want to know when your plan renews?', 'When does my plan renew?']],
    member: [
      ['Took a trade today? Send me the chart and I\'ll review it.', 'pic'], ['Need help setting up #1STRAT on your chart?', 'How do I set up #1STRAT on my chart?'],
      ['Want me to explain how the alerts work?', 'How do the RADAR alerts work?'], ['Want to know when your plan renews?', 'When does my plan renew?'],
      ['Not sure where something is on the site? Ask me.', 'Give me a quick tour of the members zone.'], ['Want a trade looked at? Paste a screenshot and I\'ll break it down.', 'pic']],
    '/members/journal/': [['Want me to review your last trade? Send me the screenshot.', 'pic'], ['Want tips on what to write in your journal?', 'What should I write down for each trade in my journal?']],
    '/members/playbook/': [['Stuck on your rules? Tell me the setup and I\'ll help you word it.', 'Help me write the rules for one of my setups. Ask me what the setup is first.']],
    '/members/tools/': [['Want me to walk you through the position size tool?', 'How do I use the position size tool?']],
    '/members/props/': [['Questions about the prop tracker? I can walk you through it.', 'How do I use the prop tracker?']],
    public: [['Wondering which tier fits you? Ask me.', 'Which tier is right for me?'], ['Want to know what you get inside?', 'What do I get when I join?'],
      ['Questions about cancelling or refunds? I can answer.', 'How do cancelling and refunds work?'], ['Want to know how the indicator access works?', 'How do I get access to the indicators after I join?']],
  };
  const today = new Date().toDateString(); let nudges = +sessionStorage.getItem('oneind_ask_nudges') || 0, tipEl = null;
  const nudge = () => {
    if (p || tipEl || document.hidden || nudges >= 6 || document.body.classList.contains('hxfull') || localStorage.getItem('oneind_ask_quiet') === today) return;
    const tr = syncTier(), list = mode === 'member' ? [...(NUDGE[location.pathname] || []), ...(tr === 1 ? NUDGE.t1 : tr === 2 ? NUDGE.t2 : NUDGE.member)] : NUDGE.public, [text, act] = list[nudges % list.length];
    const t = tipEl = document.createElement('span'); t.className = 'ab-tip'; t.innerHTML = '<span></span><i role="button" aria-label="Stop these for today" title="Stop these for today">✕</i>'; t.firstChild.textContent = text;
    t.addEventListener('click', e => { e.stopPropagation(); t.remove(); tipEl = null;
      if (e.target.tagName === 'I') { localStorage.setItem('oneind_ask_quiet', today); return; }
      if (!p) open(); if (act === 'pic') { if (mode === 'member') p.querySelector('.ab-at input').click(); } else ask(act); });
    b.append(t); sessionStorage.setItem('oneind_ask_nudges', ++nudges); setTimeout(() => { if (tipEl === t) { t.remove(); tipEl = null; } }, 9000);
  };
  if (!QUIET) { setTimeout(nudge, nudges ? 45000 : 5000); setInterval(nudge, 90000); }
  let p = null, busy = false, pic = null;
  const shrink = f => new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; im.onerror = () => res(null); im.src = r.result; }; r.readAsDataURL(f); });
  const setPic = async f => { if (!f || !/^image\//.test(f.type) || mode !== 'member') return; pic = await shrink(f); const v = p && p.querySelector('.ab-pv'); if (v) { v.hidden = !pic; v.innerHTML = pic ? `<img src="${pic}" alt=""><button type="button" aria-label="Remove">✕</button>` : ''; } };
  const draw = () => {
    const tr = syncTier(), t = mode === 'member' && tr === 1 ? { ...T.member, chips: ['How do I set up #1STRAT?', 'What is a Failed Breakdown?', '📎 Review my trade', 'What does ALL-ACCESS add?'] } : T[mode];
    p.querySelector('.ab-h').innerHTML = `${av(mode, 'abv2')}<div><b>${t.name}</b><small>${t.sub}</small></div>${hist.length ? '<button class="ab-n" type="button" title="Start over">New chat</button>' : ''}<button class="ab-x" type="button" aria-label="Close">✕</button>`;
    const m = p.querySelector('.ab-m');
    m.innerHTML = `<div class="a">${fmt(t.hi)}</div>` + hist.map(x => `<div class="${x.r}">${x.pic ? '🖼️ <i>trade screenshot</i><br>' : ''}${x.r === 'a' ? fmt(x.t) : esc(x.t)}</div>`).join('') + (busy ? '<div class="a t"><i></i><i></i><i></i></div>' : '');
    p.querySelector('.ab-at').hidden = mode !== 'member';
    p.querySelector('.ab-c').innerHTML = hist.length ? '' : t.chips.map(c => `<button type="button">${esc(c)}</button>`).join('');
    m.scrollTop = m.scrollHeight;
  };
  const ask = async q => {
    q = q.trim(); if ((!q && !pic) || busy) return; const sendPic = pic; pic = null; const pv = p && p.querySelector('.ab-pv'); if (pv) { pv.hidden = true; pv.innerHTML = ''; }
    const prior = hist.slice(-10);
    hist.push({ r: 'u', t: q || 'Review this trade.', pic: !!sendPic }); busy = true; save(); draw();
    let r; try { r = await (await fetch('/api/ask', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: prior.map(x => ({ r: x.r, t: x.t })), pic: sendPic || undefined }) })).json(); } catch { r = { error: 'net' }; }
    busy = false;
    if (r && r.mode && r.mode !== mode) { mode = r.mode; sessionStorage.setItem('oneind_ask_mode', mode); b.innerHTML = av(mode, 'abv1'); }
    hist.push({ r: 'a', t: r && r.a ? r.a : r && r.error === 'limit' ? "You've asked a lot this hour. Give me a little break and try again soon, or open a ticket in the Discord." : r && r.error === 'piclimit' ? "That's the most trade reviews for today. Send more tomorrow!" : r && r.error === 'big' ? 'That picture is too big. Try a smaller screenshot.' : r && r.error === 'off' ? "I'm not switched on yet. Check back soon!" : "Something went wrong on my end. Try again in a moment." });
    save(); draw();
  };
  const open = () => {
    if (p) { p.remove(); p = null; return; }
    p = document.createElement('div'); p.className = 'ab-p'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Chat');
    p.innerHTML = '<div class="ab-h"></div><div class="ab-m" aria-live="polite"></div><div class="ab-c"></div><div class="ab-pv" hidden></div><form class="ab-f"><label class="ab-at" title="Add a trade screenshot" hidden>📎<input type="file" accept="image/*" hidden></label><textarea rows="1" maxlength="1200" placeholder="Type your question…"></textarea><button>Send</button></form><div class="ab-fine">AI answers for education only. Not financial advice. It can make mistakes.</div>';
    document.body.append(p); draw();
    const ta = p.querySelector('textarea'); ta.focus();
    p.addEventListener('click', e => {
      if (e.target.closest('.ab-x')) { p.remove(); p = null; return; }
      if (e.target.closest('.ab-n')) { hist = []; save(); draw(); return; }
      const c = e.target.closest('.ab-c button'); if (c) { if (c.textContent.startsWith('📎')) p.querySelector('.ab-at input').click(); else ask(c.textContent); }
    });
    p.querySelector('.ab-at input').addEventListener('change', e => { setPic(e.target.files[0]); e.target.value = ''; });
    p.querySelector('.ab-pv').addEventListener('click', e => { if (e.target.closest('button')) { pic = null; const v = p.querySelector('.ab-pv'); v.hidden = true; v.innerHTML = ''; } });
    ta.addEventListener('paste', e => { const f = [...(e.clipboardData || {}).items || []].find(i => i.type && i.type.startsWith('image/')); if (f && mode === 'member') { e.preventDefault(); e.stopPropagation(); setPic(f.getAsFile()); } });
    p.addEventListener('dragover', e => { if (mode === 'member') e.preventDefault(); });
    p.addEventListener('drop', e => { if (mode !== 'member') return; e.preventDefault(); e.stopPropagation(); setPic(e.dataTransfer.files[0]); });
    p.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = ta.value; ta.value = ''; ask(v); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.querySelector('form').requestSubmit(); } });
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(110, ta.scrollHeight) + 'px'; });
  };
  b.addEventListener('click', open);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && p) { p.remove(); p = null; } });
})();
