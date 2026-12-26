// The chat bull, bottom right on every page (J 3:05am ET 15 Dec). Visitors: the public helper. Members: the members coach.
// The server decides which (by the signed-in tier); the page only picks the greeting. Avatars from the robo bull set (generators/chat-bull/robo.js).
(function () {
  if (window.__askbot || /^\/(admin|auth)\//.test(location.pathname)) return; window.__askbot = 1;
  const AV = {"pub": "<svg viewBox=\"0 0 120 120\"><defs><linearGradient id=\"RID\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a948a\"/><stop offset=\"1\" stop-color=\"#2a302a\"/></linearGradient></defs><path d=\"M34 42 L10 20 L22 48Z M86 42 L110 20 L98 48Z\" fill=\"#8a948a\" stroke=\"#222\" stroke-width=\"1.5\"/><path d=\"M60 30 L94 46 V82 L60 102 L26 82 V46Z\" fill=\"url(#RID)\" stroke=\"#1a1f1a\" stroke-width=\"2\"/><rect x=\"32\" y=\"50\" width=\"56\" height=\"14\" rx=\"3\" fill=\"#050805\"/><g class=\"ab-scan\"><rect x=\"56\" y=\"54\" width=\"16\" height=\"6\" fill=\"#39ff14\" opacity=\".25\"/><rect x=\"58\" y=\"51\" width=\"14\" height=\"12\" rx=\"2\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></g><path d=\"M42 74 h36 l-6 20 h-24Z\" fill=\"#1a1f1a\"/><circle cx=\"53\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><circle cx=\"67\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><path d=\"M60 34 v-14\" stroke=\"#8a948a\" stroke-width=\"3\"/><circle cx=\"60\" cy=\"18\" r=\"4.5\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></svg>", "mem": "<svg viewBox=\"0 0 120 120\"><defs><linearGradient id=\"RID\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a948a\"/><stop offset=\"1\" stop-color=\"#2a302a\"/></linearGradient></defs><path d=\"M34 42 L10 20 L22 48Z M86 42 L110 20 L98 48Z\" fill=\"#8a948a\" stroke=\"#222\" stroke-width=\"1.5\"/><path d=\"M60 30 L94 46 V82 L60 102 L26 82 V46Z\" fill=\"url(#RID)\" stroke=\"#1a1f1a\" stroke-width=\"2\"/><rect x=\"32\" y=\"50\" width=\"56\" height=\"14\" rx=\"3\" fill=\"#050805\"/><g class=\"ab-scan\"><rect x=\"56\" y=\"54\" width=\"16\" height=\"6\" fill=\"#39ff14\" opacity=\".25\"/><rect x=\"58\" y=\"51\" width=\"14\" height=\"12\" rx=\"2\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></g><path d=\"M42 74 h36 l-6 20 h-24Z\" fill=\"#1a1f1a\"/><circle cx=\"53\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><circle cx=\"67\" cy=\"82\" r=\"2.5\" fill=\"#000\"/><path d=\"M60 34 v-14\" stroke=\"#8a948a\" stroke-width=\"3\"/><circle cx=\"60\" cy=\"18\" r=\"4.5\" fill=\"#39ff14\" style=\"filter:drop-shadow(0 0 4px #39ff14)\"/></svg>"};
  const LS = 'oneind_ask_hist', mem0 = /^\/members\//.test(location.pathname) || /^\/account\//.test(location.pathname);
  let mode = sessionStorage.getItem('oneind_ask_mode') || (mem0 ? 'member' : 'public');
  // The signed-in tier, from nav.js's cached /api/me (0 = visitor or no plan). Members get member offers on every page, not
  // just inside the Member Zone, and Tier 1 vs ALL-ACCESS get their own (J 7:36pm ET 15 Dec: it asked a Tier 2 member which tier fits).
  const tierNow = () => { try { const c = JSON.parse(sessionStorage.getItem('oneind_me') || 'null'); return (c && c.me && c.me.signedIn && c.me.access && c.me.access.tier) || 0; } catch { return 0; } };
  const syncTier = () => { const n = tierNow(); if (n && mode !== 'member') { mode = 'member'; sessionStorage.setItem('oneind_ask_mode', mode); if (b) b.innerHTML = av(mode, 'abv1'); } return n; };
  const av = (m, id) => (m === 'member' ? AV.mem : AV.pub).replace(/RID/g, id);
  const T = {
    public: { name: 'Robo Bull', sub: 'Ask me anything about #1 Indicators', hi: "Hey! I'm Robo Bull. Ask me about the indicators, the two tiers, or how to join.", chips: ['What do I get?', 'Tier 1 vs ALL-ACCESS?', 'How do I join?', 'Can I cancel anytime?'] },
    member: { name: 'Robo Bull Coach', sub: 'Your #1STRAT and Member Zone coach', hi: "Hey! I'm your coach. Ask me anything about the #1STRAT strategy, send me a trade screenshot (📎 or paste it) for a review, tell me to log a trade to your journal, or ask about your account and the site.", chips: ['📝 Log a trade', '📎 Review my trade', 'What is a Failed Breakdown?', 'How does the buffer work?', 'When does my plan renew?'] },
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)(\/[a-z0-9\-\/#]+\/?)(?=[\s.,)]|$)/gi, '$1<a href="$2">$2</a>').replace(/\n- /g, '\n• ').replace(/\n/g, '<br>');
  let hist = []; try { hist = JSON.parse(sessionStorage.getItem(LS) || '[]'); } catch { hist = []; }
  const save = () => { const h = hist.slice(-30), keep = new Set(h.filter(x => x.th).slice(-6)); /* only the last 6 previews are kept */
    try { sessionStorage.setItem(LS, JSON.stringify(h.map(x => x.th && !keep.has(x) ? { ...x, th: undefined } : x))); } catch { try { sessionStorage.setItem(LS, JSON.stringify(h.map(x => ({ ...x, th: undefined })))); } catch { /* */ } } };
  // small copy of a sent screenshot, shown in the member's own chat bubble (J 8:00pm ET 16 Dec)
  const thumb = src => new Promise(res => { const im = new Image(); im.onload = () => { const k = Math.min(1, 520 / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .72)); }; im.onerror = () => res(null); im.src = src; });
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
.ab-m .u img{display:block;max-width:100%;border-radius:10px;margin-bottom:6px}.ab-m .u img.ab-th{width:100%;max-height:260px;object-fit:contain;background:#000;border:1px solid #0006;cursor:zoom-in}
.ab-zoom{position:fixed;inset:0;z-index:9100;background:rgba(0,0,0,.85);display:grid;place-items:center;cursor:zoom-out}.ab-zoom img{max-width:94vw;max-height:92vh;border-radius:10px;border:1px solid #39ff1455}
.ab-c button.go{background:#39ff14;color:#041004;border-color:#39ff14;font-weight:800}.ab-st{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}.ab-st i{font:600 11px/1 Inter,system-ui,sans-serif;font-style:normal;padding:4px 8px;border-radius:999px;border:1px solid #2a352a;color:#cfd6cf;background:#0b120b;white-space:nowrap}
.ab-st .ab-on{display:inline-flex;align-items:center;gap:5px;color:#39ff14;border-color:#39ff1444}.ab-st .ab-on::before{content:"";width:6px;height:6px;border-radius:50%;background:#39ff14;box-shadow:0 0 6px #39ff14;animation:abd 1.6s infinite}
.ab-st .ab-lgp{color:#041004;background:linear-gradient(90deg,#39ff14,#2de2c0);border-color:transparent;font-weight:800}.ab-st .ab-tg{background:linear-gradient(90deg,#39ff1422,#2de2c022)}
.ab-fine{padding:0 14px 8px;color:#6d746d;font-size:10.5px}
.ab-p{max-height:calc(100vh - 40px)}.ab-p.ab-rs{user-select:none}
.ab-grip{position:absolute;top:0;left:40px;right:40px;height:12px;cursor:ns-resize;z-index:2;touch-action:none;display:grid;place-items:center}.ab-grip i{width:42px;height:4px;border-radius:9px;background:#39ff1455;margin-top:3px}.ab-grip:hover i,.ab-rs .ab-grip i{background:#39ff14}
.ab-cnr{position:absolute;top:0;left:0;width:22px;height:22px;cursor:nwse-resize;z-index:3;touch-action:none}.ab-cnr::before{content:"";position:absolute;top:6px;left:6px;width:8px;height:8px;border-top:2px solid #39ff1466;border-left:2px solid #39ff1466;border-top-left-radius:4px}.ab-cnr:hover::before{border-color:#39ff14}
.ab-p{position:fixed}.ab-h{padding-top:16px}
.ab-c{max-height:55%;overflow:auto}.ab-qs{flex-basis:100%;display:flex;flex-direction:column;gap:5px;padding:7px 8px;border:1px solid #39ff1433;border-radius:12px;background:#0a120a}
.ab-q{display:flex;align-items:center;gap:6px}.ab-q>span{flex:0 0 84px;color:#8a968a;font-size:11.5px;line-height:1.2}.ab-q>div{display:flex;flex-wrap:wrap;gap:4px}
.ab-c .ab-qs button{padding:5px 9px;font-size:12px}.ab-c .ab-q button.on{background:#39ff14;color:#041004;border-color:#39ff14}
.ab-qn{flex-wrap:wrap;gap:6px}.ab-qn label{display:flex;flex-direction:column;gap:2px;flex:1 1 70px;min-width:70px}.ab-qn label span{color:#8a968a;font-size:11px}
html body .ab-qn input{width:100%;height:28px;min-height:0;background:#050705;color:#fff;border:1px solid #2a352a;border-radius:8px;padding:3px 7px;font-size:12.5px;box-sizing:border-box}.ab-qn input:focus{outline:none;border-color:#39ff14}.ab-qs [data-qsend]{align-self:flex-end}
.ab-c .ab-qs [data-qplus]{min-width:28px;font-weight:800}.ab-c .ab-qs [data-qplus].on{background:#39ff14;border-color:#39ff14;color:#041004}
html body .ab-qs .ab-qx,html body .ab-ptr input{width:76px;height:26px;min-height:0;background:#050705;color:#fff;border:1px solid #39ff1466;border-radius:8px;padding:2px 7px;font-size:12.5px;box-sizing:border-box}
.ab-q{flex-wrap:wrap}.ab-pt{flex-basis:100%;display:flex;flex-direction:column;gap:4px;padding:4px 0 2px 90px}.ab-ptr{display:flex;align-items:center;gap:5px}.ab-ptr b{color:#8a968a;font-size:12px}html body .ab-ptr input:last-child{width:96px}.ab-c .ab-pt [data-ptadd]{align-self:flex-start;padding:4px 9px;font-size:11.5px}
.ab-pa{margin-bottom:2px}.ab-pa1{flex-basis:100%;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ab-pa1 small{color:#9fb09f;font-size:11px}.ab-c .ab-pa1 button{border-style:dashed;border-color:#39ff1466;color:#eaffea}.ab-pa .ab-q>span{flex-basis:100%}.ab-paa{display:flex;align-items:center;gap:6px;color:#9fb09f;font-size:11.5px;cursor:pointer}.ab-paa input{accent-color:#39ff14}
/* missing-items form v2 (J 8:17pm ET 16 Dec "make this better"): label above its buttons, prices in 3 even boxes, full-width Send */
.ab-c .ab-qs{box-sizing:border-box;width:100%;gap:9px;padding:10px;border-radius:14px;background:linear-gradient(180deg,#0c160c,#080d08)}
.ab-qs .ab-q{display:block}.ab-qs .ab-q>span{display:block;margin:0 0 4px;color:#7fd67f;font:700 10px/1 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
.ab-qs .ab-q>div{display:flex;flex-wrap:wrap;gap:4px}.ab-c .ab-qs .ab-q button{padding:6px 10px;font-size:12px;border-radius:999px;outline:none}.ab-c .ab-qs .ab-q button:focus-visible{box-shadow:0 0 0 2px #39ff1466}
.ab-c .ab-qs .ab-q button.on{background:#39ff14;color:#041004;border-color:#39ff14;font-weight:800}
.ab-qs .ab-qn{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ab-qs .ab-qn label{min-width:0}.ab-qs .ab-qn label span{display:block;margin-bottom:4px;color:#7fd67f;font:700 10px/1 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
html body .ab-qs .ab-qn input{width:100%;height:32px;font-size:13px;font-variant-numeric:tabular-nums}
.ab-qs .ab-pt{padding:6px 0 0}.ab-c .ab-qs [data-qsend]{align-self:stretch;width:100%;display:flex;justify-content:center;align-items:center;gap:8px;padding:10px;font-size:13px;border-radius:10px}.ab-qs [data-qsend] b{font-size:11px;opacity:.65}
.ab-c button.ab-o{border-color:#39ff1466;color:#eaffea;background:#0f1f0f}.ab-c button.ab-o:hover{background:#39ff14;color:#041004}.ab-c button.ab-sx{color:#8a968a;border-color:#2a352a}
body:has(.jbar.on) .ab-b{bottom:84px}body:has(.jbar.on) .ab-p{bottom:160px}
@media(max-width:600px){.ab-b{width:54px;height:54px;right:12px;bottom:12px}.ab-b svg{width:44px;height:44px}.ab-p{right:8px;left:8px;width:auto;bottom:76px;height:calc(100vh - 150px)}}
body:has(.lvfloat.mini:not([hidden])) .ab-b{bottom:276px}body:has(.lvfloat.mini:not([hidden])) .ab-p{bottom:352px}@media(max-width:700px){body:has(.lvfloat.mini:not([hidden])) .ab-b{bottom:calc(min(240px,60vw) * 9 / 16 + 54px)}body:has(.lvfloat.mini:not([hidden])) .ab-p{bottom:calc(min(240px,60vw) * 9 / 16 + 118px)}}body.hxfull .ab-b,body:has(.tour-inv) .ab-b,body:has(.tour-list) .ab-b{display:none}
@keyframes abscan{0%{transform:translateX(-22px)}100%{transform:translateX(14px)}}
.ab-scan{animation:abscan 2.6s ease-in-out infinite alternate}
.ab-quiet .ab-scan{animation:none}
@media(prefers-reduced-motion:reduce){.ab-scan{animation:none}}
@media print{.ab-b,.ab-p{display:none!important}}
/* compact form (J 8:20pm ET 16 Dec "it's so big"): label beside its toggle on one line, small boxes, chip-size Send */
.ab-m .ab-qs{display:flex;flex-direction:column;gap:6px;padding:9px 10px;border:1px solid #39ff1433;border-radius:14px;background:#060807e6;align-self:stretch}
.ab-p .ab-m .ab-qs .ab-q{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ab-p .ab-m .ab-qs .ab-q>span{flex:0 0 66px;margin:0}
.ab-p .ab-m .ab-qs .ab-q>div{display:inline-flex;flex-wrap:wrap;gap:0;padding:2px;border:1px solid #39ff1440;border-radius:999px;background:#060a07;max-width:calc(100% - 74px)}
.ab-p .ab-m .ab-qs .ab-q>div>button{border:0;background:none;border-radius:999px;padding:4px 9px;font:700 11px/1.1 Inter,system-ui,sans-serif;color:#b8c4b8;cursor:pointer}.ab-p .ab-m .ab-qs .ab-q>div>button:hover{color:#fff}
.ab-p .ab-m .ab-qs .ab-q>div>button.on{background:linear-gradient(135deg,#39ff14,#2de0a6);color:#041004;box-shadow:0 0 8px #39ff1455}
.ab-p .ab-m .ab-qs .ab-qn{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ab-p .ab-m .ab-qs .ab-qn label{display:flex;flex-direction:row;align-items:center;gap:5px;min-width:0}.ab-p .ab-m .ab-qs .ab-qn label span{margin:0;flex:none}
html body .ab-p .ab-m .ab-qs .ab-qn input{height:26px;padding:2px 6px;font-size:12px;border-radius:8px;min-width:0}
.ab-p .ab-m .ab-qs .ab-pt{padding:2px 0 0 74px}
.ab-p .ab-m .ab-qs [data-qsend]{align-self:flex-end;width:auto;padding:6px 14px;font:800 12px/1 Inter,system-ui,sans-serif;border:0;border-radius:999px;background:linear-gradient(135deg,#39ff14,#2de0a6);color:#041004;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
.ab-p .ab-m .ab-qs .ab-q>span,.ab-p .ab-m .ab-qs .ab-qn label span{color:#8fa68f;font:700 9.5px/1 Inter,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase}
.ab-p .ab-m .ab-qs .ab-qpt{display:flex;flex-direction:column;align-items:flex-start;gap:5px}.ab-p .ab-m .ab-qs .ab-qpt .ab-pt{padding:0}
.ab-p .ab-m .ab-qs [data-ptopen],.ab-p .ab-m .ab-qs [data-ptadd]{background:none;border:1px dashed #39ff1466;color:#cfe9cf;border-radius:999px;padding:4px 10px;font:700 11px/1 Inter,system-ui,sans-serif;cursor:pointer}.ab-p .ab-m .ab-qs [data-ptopen].on{border-style:solid;color:#39ff14}
.ab-p .ab-m .ab-qs .ab-qn label input{flex:1}.ab-p .ab-m .ab-qs .ab-qn{gap:5px}.ab-p .ab-m .ab-qs .ab-qn label{gap:3px}.ab-p .ab-m .ab-qs .ab-qn label span{font-size:8.5px;letter-spacing:.06em}
html body .ab-p .ab-m .ab-qs .ab-qn input{padding:2px 4px;font-size:11.5px}.ab-p .ab-m .ab-qs input[type=number]{-moz-appearance:textfield;appearance:textfield}.ab-p .ab-m .ab-qs input::-webkit-outer-spin-button,.ab-p .ab-m .ab-qs input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
html body .ab-p .ab-m .ab-ptr input{width:74px;height:26px;padding:2px 6px;font-size:12px}html body .ab-p .ab-m .ab-ptr input:last-child{width:92px}.ab-p .ab-m .ab-qs .ab-qpt .ab-pt{align-items:flex-start}.ab-p .ab-m .ab-qs [data-ptadd]{width:auto;align-self:flex-start}
/* THEME PASS (J 8:19pm ET 16 Dec "make it look modern with the theme"): site look = thin outline dark cards, green→teal gradient for anything active, answers as the site's small toggle capsules */
.ab-p{background:#060807f2;border:1px solid #39ff1440;box-shadow:0 24px 60px rgba(0,0,0,.75),0 0 0 1px #000;backdrop-filter:blur(10px)}
.ab-p .ab-h{background:transparent;border-bottom:1px solid #1a241b}
.ab-p .ab-m .a{background:#0b110c;border:1px solid #1d2a1e;color:#e6ece6}
.ab-p .ab-m .u{background:linear-gradient(135deg,#39ff14,#2de0a6);color:#041004;font-weight:600;box-shadow:0 4px 18px #39ff1426}
.ab-p .ab-f textarea{background:#030504;border:1px solid #1f2b20;border-radius:999px;padding:11px 16px}.ab-p .ab-f textarea:focus{border-color:#39ff1499;box-shadow:0 0 0 3px #39ff1418}
.ab-p .ab-f button{background:linear-gradient(135deg,#39ff14,#2de0a6);border-radius:999px;font-weight:800;color:#041004;box-shadow:0 0 14px #39ff1440}
.ab-p .ab-at{border-radius:999px;border-color:#1f2b20}
.ab-p .ab-c button{background:transparent;border:1px solid #2a352a;color:#cfd6cf;font-weight:600}.ab-p .ab-c button:hover{border-color:#39ff1499;color:#fff}
.ab-p .ab-c button.go{background:linear-gradient(135deg,#39ff14,#2de0a6);border-color:transparent;color:#041004;font-weight:800;box-shadow:0 0 14px #39ff1440}
.ab-p .ab-c .ab-qs{background:#060807e6;border:1px solid #39ff1433;border-radius:16px;padding:12px;gap:10px}
.ab-p .ab-qs .ab-q>span,.ab-p .ab-qs .ab-qn label span{color:#8fa68f;font-weight:700;letter-spacing:.1em}
.ab-p .ab-qs .ab-q>div{display:inline-flex;flex-wrap:wrap;gap:0;padding:3px;border:1px solid #39ff1440;border-radius:999px;background:#060a07;box-shadow:inset 0 0 10px #000a;max-width:100%}
.ab-p .ab-c .ab-qs .ab-q>div>button{border:0;background:none;border-radius:999px;padding:5px 11px;font:700 11px/1.1 Inter,system-ui,sans-serif;color:#b8c4b8;box-shadow:none}
.ab-p .ab-c .ab-qs .ab-q>div>button:hover{color:#fff}
.ab-p .ab-c .ab-qs .ab-q>div>button.on{background:linear-gradient(135deg,#39ff14,#2de0a6);color:#041004;box-shadow:0 0 10px #39ff1455}
.ab-p .ab-qs .ab-q>div>.ab-qx{margin-left:4px;height:24px;border-radius:999px}
html body .ab-p .ab-qs .ab-qn input,html body .ab-p .ab-ptr input{background:#030504;border:1px solid #1f2b20;border-radius:10px}html body .ab-p .ab-qs input:focus{border-color:#39ff1499;box-shadow:0 0 0 3px #39ff1418;outline:none}
.ab-p .ab-c .ab-qs [data-qsend]{border-radius:999px}
.ab-p .ab-c .ab-pa1 button{border-style:dashed}`;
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
      ['Not sure where something is on the site? Ask me.', 'Give me a quick tour of the Member Zone.'], ['Want a trade looked at? Paste a screenshot and I\'ll break it down.', 'pic']],
    '/members/journal/': [['Took a trade? Send me the screenshot and I\'ll log it for you.', 'log'], ['Want me to review your last trade? Send me the screenshot.', 'pic'], ['Want tips on what to write in your journal?', 'What should I write down for each trade in my journal?']],
    '/members/tools/': [['Want me to walk you through the Trading Plan?', 'How do I use the Trading Plan?']],
    '/members/props/': [['Questions about the prop tracker? I can walk you through it.', 'How do I use the prop tracker?']],
    public: [['Not sure which tier? Ask me.', 'Which tier is right for me?'], ['Want to know what you get inside?', 'What do I get when I join?'],
      ['Questions about cancelling or refunds? I can answer.', 'How do cancelling and refunds work?'], ['Want to know how the indicator access works?', 'How do I get access to the indicators after I join?']],
  };
  const today = new Date().toDateString(); let nudges = +sessionStorage.getItem('oneind_ask_nudges') || 0, tipEl = null;
  const nudge = () => {
    if (p || tipEl || document.hidden || nudges >= 6 || document.body.classList.contains('hxfull') || localStorage.getItem('oneind_ask_quiet') === today) return;
    const tr = syncTier(), list = mode === 'member' ? [...(NUDGE[location.pathname] || []), ...(tr === 1 ? NUDGE.t1 : tr === 2 ? NUDGE.t2 : NUDGE.member)] : NUDGE.public, [text, act] = list[nudges % list.length];
    const t = tipEl = document.createElement('span'); t.className = 'ab-tip'; t.innerHTML = '<span></span><i role="button" aria-label="Stop these for today" title="Stop these for today">✕</i>'; t.firstChild.textContent = text;
    t.addEventListener('click', e => { e.stopPropagation(); t.remove(); tipEl = null;
      if (e.target.tagName === 'I') { localStorage.setItem('oneind_ask_quiet', today); return; }
      if (!p) open(); if (act === 'log') startLog(); else if (act === 'pic') { if (mode === 'member') p.querySelector('.ab-at input').click(); } else ask(act); });
    b.append(t); sessionStorage.setItem('oneind_ask_nudges', ++nudges); setTimeout(() => { if (tipEl === t) { t.remove(); tipEl = null; } }, 9000);
  };
  if (!QUIET) { setTimeout(nudge, nudges ? 45000 : 5000); setInterval(nudge, 90000); }
  let p = null, busy = false, pic = null;
  // LOGGING A TRADE BY CHAT (J 5:40am ET 16 Dec): Robo Bull reads the screenshot or the typed trade, asks for what is missing and
  // saves it to the journal. lg = the draft while a log is going on (kept for this tab); lgPic = the picture that goes on the trade.
  const LG = 'oneind_ask_log'; let lg = null, lgPic = null, lastPic = null; try { lg = JSON.parse(sessionStorage.getItem(LG) || 'null'); } catch { lg = null; }
  // the pictures are kept for the tab too, so a refresh in the middle of a log doesn't drop the chart off the trade (J 8:30pm ET 16 Dec)
  try { lgPic = lg ? sessionStorage.getItem(LG + '_pic') || null : null; lastPic = sessionStorage.getItem(LG + '_last') || null; } catch { /* */ }
  const keepPic = (k, v) => { try { if (v) sessionStorage.setItem(LG + k, v); else sessionStorage.removeItem(LG + k); } catch { try { sessionStorage.removeItem(LG + k); } catch { /* */ } } };
  const saveLg = () => { try { if (lg) sessionStorage.setItem(LG, JSON.stringify(lg)); else sessionStorage.removeItem(LG); } catch { /* */ } keepPic('_pic', lg ? lgPic : null); };
  const PVT = { ES: 50, MES: 5, NQ: 20, MNQ: 2, YM: 5, MYM: 0.5, RTY: 50, M2K: 5, GC: 100, MGC: 10, CL: 1000, MCL: 100, SI: 5000, ZB: 1000, BTC: 5, MBT: 0.1 };
  const LOGRE = /\b(log|journal|record)\b[^.?!]{0,40}\b(trade|it|this|that|one)\b/i, NOTLOG = /^\s*(how|what|why|where|when|should|do i|is)\b/i;
  // the journal keeps pictures under ~400 KB: make a copy that fits
  const fit = src => new Promise(res => { const im = new Image(); im.onload = () => { let k = Math.min(1, 1400 / Math.max(im.width, im.height)), q = .8, out = null;
    for (let i = 0; i < 7; i++) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); if (out.length <= 380000) break; k *= .8; q = Math.max(.5, q - .07); }
    res(out && out.length <= 380000 ? out : null); }; im.onerror = () => res(null); im.src = src; });
  const saveTrade = async d => {
    let at = Date.now(); if (d.date) { const x = new Date(d.date + 'T' + (d.time || new Date().toTimeString().slice(0, 5))); if (!isNaN(x)) at = x.getTime(); }
    let fee = 0; try { fee = +localStorage.getItem('oneind_jr_fee') || 0; } catch { /* */ }
    const trade = { sym: d.sym, at, side: d.side, entry: d.entry, exit: d.exit, qty: d.qty, exits: Array.isArray(d.exits) && d.exits.length > 1 ? d.exits : undefined, stop: d.stop == null ? undefined : d.stop, fees: fee * d.qty, setup: d.setup || '', plan: d.plan === 'yes' ? true : d.plan === 'no' ? false : null, notes: d.notes || '', ai: 'Logged with Robo Bull' };
    try { const au = lg && lg.pa ? lg.pa : JSON.parse(localStorage.getItem('oneind_jr_autopa') || '{}'); const ids = Object.keys(au || {}).filter(id => +id > 0); if (ids.length) { trade.pa = ids.map(Number); trade.pm = Object.fromEntries(ids.filter(id => +au[id] !== 1).map(id => [id, +au[id]])); } } catch { /* no auto props */ } /* the journal's 👥 Auto accounts go on Robo Bull trades too (J 6:47pm ET 16 Dec) */
    const picFit = lgPic ? await fit(lgPic) : null;
    let r; try { r = await (await fetch('/api/journal', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'add', trade, pic: picFit || undefined }) })).json(); } catch { r = null; }
    if (!r || !r.ok) return { err: r && r.error === 'full' ? 'your journal is full (3,000 trades)' : r && r.error === 'members' ? 'the journal is for members' : r && r.error === 'trade' ? 'one of the numbers did not pass the journal\'s checks' : 'the journal did not answer' };
    try { if (PVT[d.sym]) localStorage.setItem('oneind_jr_sym', d.sym); } catch { /* */ }
    const pts = (d.side === 'S' ? d.entry - d.exit : d.exit - d.entry), pv = PVT[d.sym], usd = pv ? pts * pv * d.qty - fee * d.qty : null;
    try { dispatchEvent(new CustomEvent('jr-logged', { detail: { id: r.id, at } })); } catch { /* */ }
    return { line: `${d.sym} ${d.side === 'S' ? 'short' : 'long'} · ${pts >= 0 ? '+' : ''}${Math.round(pts * 100) / 100} pts${usd == null ? '' : ' · ' + (usd >= 0 ? '+$' : '-$') + Math.abs(Math.round(usd * 100) / 100).toLocaleString('en-US')}${picFit ? ' · chart attached' : ''}` };
  };
  // Opens the chat ready to log. With a picture file (dropped in the journal) it is sent straight away.
  const startLog = async file => {
    syncTier(); if (!p) open();
    if (mode !== 'member') { hist.push({ r: 'a', t: 'Logging trades is for members. See /pricing/ to join.' }); save(); draw(); return; }
    if (!lg) { lg = { draft: null }; const la = hist.length && hist[hist.length - 1], lu = [...hist].reverse().find(x => x.r === 'u'); lgPic = lu && lu.pic && la && (la === lu || la.rev || la.r === 'a') ? lastPic : null; saveLg(); } /* a chart sent just before tapping Log a trade goes on the trade */
    if (file) { await setPic(file); if (pic) return ask(''); }
    if (!hist.length || hist[hist.length - 1].t !== LOGHI) { hist.push({ r: 'a', t: LOGHI }); save(); }
    draw(); const ta = p.querySelector('textarea'); if (ta) ta.focus();
  };
  const LOGHI = "Let's log a trade. Send me a screenshot of it (📎, paste it or drop it here), or just type it: ticker, long or short, entry, exit and contracts.\n\nTip: I read your trade off the green and red P&L box on your chart. Keep the execution labels and the price axis showing and I'm faster and more accurate.";
  window.__askLog = startLog;
  const shrink = f => new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; im.onerror = () => res(null); im.src = r.result; }; r.readAsDataURL(f); });
  const setPic = async f => { if (!f || !/^image\//.test(f.type) || mode !== 'member') return; pic = await shrink(f); const v = p && p.querySelector('.ab-pv'); if (v) { v.hidden = !pic; v.innerHTML = pic ? `<img src="${pic}" alt=""><button type="button" aria-label="Remove">✕</button>` : ''; } };
  // everything Robo Bull still needs, as one small form: tap answers and boxes, one Send (J 7:53pm ET 16 Dec "a response of all the things it missed")
  const qForm = qs0 => { const qs = qs0.map(q => ({ ...q, o: (q.o || []).filter(o => !/^skip$/i.test(o)) })), isN = q => !(q.o && q.o.length) && q.k !== 'partials', num = qs.map((q, i) => [q, i]).filter(([q]) => isN(q)), tap = qs.map((q, i) => [q, i]).filter(([q]) => !isN(q) && q.k !== 'partials'), pq = qs.findIndex(q => q.k === 'partials'); /* no Skip buttons, partials = "+ Partials" (J 8:26pm ET 16 Dec) */
    return `<div class="ab-qs">${tap.map(([q, i]) => `<div class="ab-q" data-qi="${i}" data-qk="${q.k}"><span>${esc(QL[q.k] || q.l)}</span><div>${q.o.map(o => `<button type="button" data-qv="${esc(o)}">${esc(o)}</button>`).join('')}${q.k === 'qty' ? '<button type="button" data-qplus title="Another number">+</button><input type="number" min="1" step="1" inputmode="numeric" class="ab-qx" placeholder="#" hidden>' : ''}</div></div>`).join('')}${num.length ? `<div class="ab-q ab-qn">${num.map(([q, i]) => `<label data-qi="${i}"><span>${esc(QL[q.k] || q.l)}</span><input type="number" step="any" inputmode="decimal" placeholder="${q.k === 'qty' ? '#' : 'price'}" value="${q.v == null ? '' : q.v}"></label>`).join('')}</div>` : ''}${pq >= 0 ? `<div class="ab-qpt" data-qp="${pq}"><button type="button" data-ptopen>+ Partials</button><div class="ab-pt" hidden>${ptRow()}${ptRow()}<button type="button" data-ptadd>+ exit</button></div></div>` : ''}<button type="button" class="go" data-qsend>Send answers <b data-qn>0 / ${qs.length - (pq >= 0 ? 1 : 0)}</b></button></div>`; };
  const QL = { contract: 'Ticker', side: 'Side', qty: 'Contracts', partials: 'Partials', entry: 'Entry', exit: 'Exit', stop: 'Stop', first: 'Hit first', setup: 'Setup', plan: 'Plan', pick: 'Which trade' };
  const qCount = () => { const n = [...p.querySelectorAll('.ab-qs [data-qi]')].filter(row => row.querySelector('[data-qv].on') || [...row.querySelectorAll('input')].some(x => x.value.trim())).length, el = p.querySelector('[data-qn]'); if (el) el.textContent = n + ' / ' + p.querySelectorAll('.ab-qs [data-qi]').length; };
  const ptRow = () => '<div class="ab-ptr"><input type="number" min="0" step="any" placeholder="contracts"><b>@</b><input type="number" step="any" placeholder="exit price"></div>';
  const qSend = () => { const qs = (lg && lg.qs) || [], parts = [];
    p.querySelectorAll('.ab-qs [data-qi]').forEach(row => { const q = qs[+row.dataset.qi]; if (!q) return; const on = row.querySelector('[data-qv].on'), x = row.querySelector('.ab-qx:not([hidden])'), inp = row.querySelector('input:not(.ab-qx):not(.ab-ptr input)');
      if (q.k === 'partials') return;
      if (false) { const ex = [...row.querySelectorAll('.ab-ptr')].map(rw => { const [a, b] = rw.querySelectorAll('input'); return a.value.trim() && b.value.trim() ? a.value.trim() + ' @ ' + b.value.trim() : ''; }).filter(Boolean);
        parts.push('Partials: ' + (ex.length ? ex.join(', ') : 'yes (I will give the exits)')); return; }
      const v = x && x.value.trim() ? x.value.trim() : on ? on.dataset.qv : inp ? inp.value.trim() : ''; if (v) parts.push((QL[q.k] || q.l) + ': ' + v); });
    { const pp = p.querySelector('.ab-qs [data-qp]'); if (pp) { const pt = pp.querySelector('.ab-pt'), ex = pt.hidden ? [] : [...pt.querySelectorAll('.ab-ptr')].map(rw => { const [a, b] = rw.querySelectorAll('input'); return a.value.trim() && b.value.trim() ? a.value.trim() + ' @ ' + b.value.trim() : ''; }).filter(Boolean);
      parts.push('Partials: ' + (ex.length ? ex.join(', ') : 'no partials')); } }
    if (!parts.length) return; lg.qs = []; ask(parts.join('\n')); };
  let anl = null;
  // PROP ACCOUNTS on the trade (J 8:06pm ET 16 Dec "it needs to ask me if I need to add any prop accts"): shown with the Log it step,
  // ticked from the journal's 👥 Auto accounts; "Always" saves the pick as the Auto list (same setting as Trade Journal > Trades box > 👥 Auto).
  let PA = null; const autoGet = () => { try { const v = JSON.parse(localStorage.getItem('oneind_jr_autopa') || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  const loadPA = async () => { if (PA) return; PA = []; try { const [P, r] = await Promise.all([import('/assets/propcore.js?v=4'), fetch('/api/props', { credentials: 'same-origin' }).then(x => x.json())]);
    PA = r && r.entries ? P.accounts(r.entries).filter(a => a.id != null && !a.end) : []; } catch { PA = []; } if (p && lg && lg.confirm) draw(); };
  const paRow = () => { if (!PA) { loadPA(); return ''; } if (!PA.length) return '';
    if (!lg.pa) { const au = autoGet(); lg.pa = Object.fromEntries(PA.filter(a => au[a.id]).map(a => [a.id, +au[a.id] || 1])); saveLg(); }
    const nm = a => String(a.name).toLowerCase().includes(String(a.firm).toLowerCase()) ? a.name : a.firm + ' ' + a.name, on = PA.filter(a => lg.pa[a.id]);
    if (!lg.paOpen) return `<div class="ab-pa1"><button type="button" data-paopen>👥 ${on.length ? 'Props: ' + esc(on.map(nm).join(', ')) : 'Add prop accounts'}</button>${on.length ? '<small>from your Auto setting · tap to change</small>' : ''}</div>`; /* J 8:14pm: one button, defaults to the Auto setting */
    return `<div class="ab-qs ab-pa"><div class="ab-q"><span>Prop accounts on this trade</span><div>${PA.map(a => `<button type="button" data-pa="${a.id}" class="${lg.pa[a.id] ? 'on' : ''}">${esc(nm(a))}</button>`).join('')}<button type="button" data-pa="none" class="${Object.keys(lg.pa).length ? '' : 'on'}">None</button></div></div><label class="ab-paa"><input type="checkbox" data-paauto> Make these my Auto accounts for new trades</label></div>`; };
  const draw = () => {
    const tr = syncTier(), t = mode === 'member' && tr === 1 ? { ...T.member, chips: ['📝 Log a trade', '📎 Review my trade', 'How do I set up #1STRAT?', 'What does ALL-ACCESS add?'] } : T[mode];
    p.querySelector('.ab-h').innerHTML = `${av(mode, 'abv2')}<div><b>${t.name}</b><span class="ab-st"><i class="ab-on">Online</i>${lg ? '<i class="ab-lgp">📝 Logging</i>' : mode === 'member' ? '<i class="ab-tg">#1STRAT coach</i>' : ''}</span></div>${hist.length ? '<button class="ab-n" type="button" title="Start over">New chat</button>' : ''}<button class="ab-x" type="button" aria-label="Close">✕</button>`;
    const m = p.querySelector('.ab-m');
    m.innerHTML = `<div class="a">${fmt(t.hi)}</div>` + hist.map(x => `<div class="${x.r}">${x.pic ? (x.th ? `<img src="${x.th}" alt="Trade screenshot" class="ab-th">` : '🖼️ <i>trade screenshot</i><br>') : ''}${x.r === 'a' ? fmt(x.t) : esc(x.t)}</div>`).join('') + (busy ? '<div class="a t"><i></i><i></i><i></i></div>' : '') + (!busy && lg && !lg.confirm && hist.length && hist[hist.length - 1].r === 'a' && lg.qs && lg.qs.length ? qForm(lg.qs) : ''); /* the form sits in the chat and scrolls with it (J 8:20pm "it's so big") */
    p.querySelector('.ab-at').hidden = mode !== 'member';
    const lastA = hist.length && hist[hist.length - 1].r === 'a' ? hist[hist.length - 1] : null;
    p.querySelector('.ab-c').innerHTML = busy ? '' : lg ? (lg.confirm ? paRow() + '<button type="button" data-say="Yes, log it" class="go">✓ Log it</button>' : '') + '' + '<button type="button" data-logx class="ab-sx">✕ Stop logging</button>' : lastA && lastA.an && anl && mode === 'member' ? '<button type="button" class="go" data-anl>🔍 Yes, analyze it</button><button type="button" data-annot>No thanks</button><button type="button" class="ab-o">📝 Log another trade</button>' : lastA && lastA.rev && mode === 'member' ? '<button type="button" data-logit>📝 Log this trade to my journal</button>' : hist.length ? (mode === 'member' ? '<button type="button" class="ab-o">📝 Log a trade</button>' : '') : t.chips.map(c => `<button type="button">${esc(c)}</button>`).join('');
    p.classList.toggle('ab-lg', !!lg); p.querySelector('textarea').placeholder = lg ? 'Type or answer…' : 'Type your question…';
    m.scrollTop = m.scrollHeight; if (p.querySelector('[data-qn]')) qCount();
  };
  const ask = async q => {
    q = q.trim(); if ((!q && !pic) || busy) return; const sendPic = pic; pic = null;
    if (!lg && mode === 'member' && LOGRE.test(q) && !NOTLOG.test(q)) { lg = { draft: null }; { const pa = hist.length && hist[hist.length - 1]; lgPic = sendPic || (pa && pa.rev ? lastPic : null); } saveLg(); }
    const logging = !!lg && mode === 'member'; if (sendPic) { lastPic = sendPic; keepPic('_last', sendPic); if (logging) { lgPic = sendPic; saveLg(); } } const pv = p && p.querySelector('.ab-pv'); if (pv) { pv.hidden = true; pv.innerHTML = ''; }
    const prior = hist.slice(-10);
    hist.push({ r: 'u', t: q || (logging ? 'Log this trade.' : 'Review this trade.'), pic: !!sendPic, th: sendPic ? await thumb(sendPic) : undefined }); busy = true; save(); draw();
    let r; try { r = await (await fetch('/api/ask', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: prior.map(x => ({ r: x.r, t: x.t })), pic: sendPic || undefined, ...(logging ? { log: true, draft: lg.draft, last: (() => { try { return localStorage.getItem('oneind_jr_sym') || ''; } catch { return ''; } })(), today: (d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10))(new Date()) } : {}) }) })).json(); } catch { r = { error: 'net' }; }
    let extra = '';
    if (logging && r && r.log) {
      if (r.log.action === 'save' && r.log.trade) { const sv = await saveTrade(r.log.trade);
        if (sv.err) { lg.draft = r.log.trade; lg.confirm = true; r.a = "I couldn't save it: " + sv.err + '. Say "log it" to try again.'; }
        else { anl = { pic: lgPic, line: sv.line }; lg = null; lgPic = null; r.a = '✅ **Logged.** ' + sv.line + '\nWant me to analyze it for you?'; r.an = 1; } }
      else if (r.log.action === 'cancel') { lg = null; lgPic = null; }
      else { lg.draft = r.log.trade; lg.confirm = r.log.action === 'confirm'; lg.qs = Array.isArray(r.log.qs) ? r.log.qs.slice(0, 9) : []; }
      saveLg();
    }
    busy = false;
    if (r && r.mode && r.mode !== mode) { mode = r.mode; sessionStorage.setItem('oneind_ask_mode', mode); b.innerHTML = av(mode, 'abv1'); }
    hist.push({ r: 'a', t: r && r.a ? r.a : r && r.error === 'limit' ? "You've asked a lot this hour. Give me a little break and try again soon, or open a ticket in the Discord." : r && r.error === 'piclimit' ? "That's the most trade reviews for today. Send more tomorrow!" : r && r.error === 'big' ? 'That picture is too big. Try a smaller screenshot.' : r && r.error === 'off' ? "I'm not switched on yet. Check back soon!" : "Something went wrong on my end. Try again in a moment." });
    if (!logging && sendPic && r && r.a) hist[hist.length - 1].rev = 1; // a trade review: offer to log it
    if (r && r.an) hist[hist.length - 1].an = 1; // just logged: offer the review (J 7:53pm ET 16 Dec "after you officially log it then it'll ask if you want him to analyze it")
    save(); draw();
  };
  // drag the bar on top (taller) or the top-left corner (taller and wider) to give the chat more room (J 7:48pm ET 16 Dec); saved per browser
  if (!window.__abSzR) { window.__abSzR = 1; addEventListener('resize', () => { try { window.__abSz && window.__abSz(); } catch { } }); }
  const SZK = 'oneind_ask_sz', sz = window.__abSz = () => { try { const v = JSON.parse(localStorage.getItem(SZK) || 'null'); if (!p) return; const top = innerHeight - (parseFloat(getComputedStyle(p).bottom) || 0) - 12; /* never past the top of the window (J 9:19pm ET 16 Dec) */ p.style.maxHeight = Math.max(320, top) + 'px'; p.style.height = v && v.h ? Math.min(v.h, top) + 'px' : ''; p.style.width = v && v.w && innerWidth > 600 ? Math.min(v.w, innerWidth - 24) + 'px' : ''; } catch { } };
  const grip = () => {
    [['.ab-grip', 0], ['.ab-cnr', 1]].forEach(([k, wide]) => { const g = p.querySelector(k);
      g.addEventListener('dblclick', () => { localStorage.removeItem(SZK); sz(); });
      g.addEventListener('pointerdown', e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const r0 = { bottom: p.getBoundingClientRect().bottom, right: p.getBoundingClientRect().right, height: p.offsetHeight, width: p.offsetWidth }, y0 = e.clientY, x0 = e.clientX; p.classList.add('ab-rs');
        const mv = ev => { const h = Math.max(320, Math.min(r0.bottom - 12, r0.height + y0 - ev.clientY)); p.style.height = h + 'px';
          if (wide && innerWidth > 600) p.style.width = Math.max(320, Math.min(r0.right - 12, r0.width + x0 - ev.clientX)) + 'px';
          const m = p.querySelector('.ab-m'); m.scrollTop = m.scrollHeight; };
        const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); p.classList.remove('ab-rs');
          try { localStorage.setItem(SZK, JSON.stringify({ h: p.offsetHeight, w: p.style.width ? p.offsetWidth : 0 })); } catch { } };
        g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); }); });
  };
  const open = () => {
    if (p) { p.remove(); p = null; return; }
    p = document.createElement('div'); p.className = 'ab-p'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Chat');
    p.innerHTML = '<div class="ab-grip" title="Drag to make the chat bigger · double-click to reset"><i></i></div><div class="ab-cnr" title="Drag to resize · double-click to reset"></div><div class="ab-h"></div><div class="ab-m" aria-live="polite"></div><div class="ab-c"></div><div class="ab-pv" hidden></div><form class="ab-f"><label class="ab-at" title="Add a trade screenshot" hidden>📎<input type="file" accept="image/*" hidden></label><textarea rows="1" maxlength="1200" placeholder="Type your question…"></textarea><button>Send</button></form><div class="ab-fine">AI answers for education only. Not financial advice. It can make mistakes.</div>';
    document.body.append(p); sz(); draw(); grip();
    const ta = p.querySelector('textarea'); ta.focus();
    p.addEventListener('click', e => {
      if (e.target.closest('.ab-x')) { p.remove(); p = null; return; }
      { const th = e.target.closest('img.ab-th'); if (th) { const z = document.createElement('div'); z.className = 'ab-zoom'; z.innerHTML = `<img src="${th.src}" alt="">`; z.onclick = () => z.remove(); document.body.append(z); return; } }
      if (e.target.closest('.ab-n')) { hist = []; lg = null; lgPic = null; saveLg(); save(); draw(); return; }
      if (e.target.closest('[data-logx]')) { lg = null; lgPic = null; saveLg(); hist.push({ r: 'a', t: 'Okay, stopped. Nothing was logged.' }); save(); draw(); return; }
      if (e.target.closest('[data-logit]')) { lg = { draft: null }; lgPic = lastPic; saveLg(); ask('Log that trade to my journal.'); return; }
      { const sy = e.target.closest('[data-say]'); if (sy) { ask(sy.dataset.say); return; } }
      { const qv = e.target.closest('[data-qv]'); if (qv) { const row = qv.closest('.ab-q'); row.querySelectorAll('[data-qv]').forEach(x => x.classList.toggle('on', x === qv));
        const pt = row.querySelector('.ab-pt'); if (pt) pt.hidden = !/took/i.test(qv.dataset.qv);
        const qx = row.querySelector('.ab-qx'); if (qx) { qx.hidden = true; qx.value = ''; row.querySelector('[data-qplus]').classList.remove('on'); }
        qCount(); if (p.querySelectorAll('.ab-qs [data-qi]').length === 1 && !pt) qSend(); return; } }
      if (e.target.closest('[data-qplus]')) { const bt = e.target.closest('[data-qplus]'), row = bt.closest('.ab-q'), qx = row.querySelector('.ab-qx'); row.querySelectorAll('[data-qv]').forEach(x => x.classList.remove('on')); bt.classList.add('on'); qx.hidden = false; qx.focus(); return; }
      if (e.target.closest('[data-ptopen]')) { const b = e.target.closest('[data-ptopen]'), pt = b.parentNode.querySelector('.ab-pt'); pt.hidden = !pt.hidden; b.textContent = pt.hidden ? '+ Partials' : '− Partials'; b.classList.toggle('on', !pt.hidden); if (!pt.hidden) pt.querySelector('input').focus(); return; }
      if (e.target.closest('[data-ptadd]')) { const bt = e.target.closest('[data-ptadd]'); if (bt.parentNode.querySelectorAll('.ab-ptr').length < 8) bt.insertAdjacentHTML('beforebegin', ptRow()); return; }
      if (e.target.closest('[data-qsend]')) { qSend(); return; }
      if (e.target.closest('[data-paopen]') && lg) { lg.paOpen = true; draw(); return; }
      { const b = e.target.closest('[data-pa]'); if (b && lg) { const id = b.dataset.pa; if (id === 'none') lg.pa = {}; else if (lg.pa[id]) delete lg.pa[id]; else lg.pa[id] = 1; saveLg(); draw(); return; } }
      if (e.target.closest('[data-anl]')) { const a = anl; anl = null; pic = a.pic || null; ask('Analyze this trade I just logged: ' + a.line.replace(/\*\*/g, '')); return; }
      if (e.target.closest('[data-annot]')) { anl = null; draw(); return; }
      const c = e.target.closest('.ab-c button'); if (c) { if (c.textContent.startsWith('📝')) startLog(); else if (c.textContent.startsWith('📎')) p.querySelector('.ab-at input').click(); else ask(c.textContent); }
    });
    p.querySelector('.ab-at input').addEventListener('change', e => { setPic(e.target.files[0]); e.target.value = ''; });
    p.addEventListener('input', e => { if (e.target.closest('.ab-qs')) qCount(); });
    p.addEventListener('change', e => { if (!e.target.matches('[data-paauto]') || !e.target.checked || !lg) return; const v = JSON.stringify(lg.pa || {});
      import('/assets/acct-prefs.js?v=2').then(A => A.set('oneind_jr_autopa', v)).catch(() => { try { localStorage.setItem('oneind_jr_autopa', v); } catch { } }); });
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
