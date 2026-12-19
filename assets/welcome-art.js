// Moving pictures for the Welcome page cards (J's picks 1:15pm ET 14 Dec: D1 dashboard, C channels, C livestream, R2 resources).
// Market Digest = G9 game plan chart (J 1:32pm ET 14 Dec).
const CSS = `
.wa{position:relative;display:block;width:100%;aspect-ratio:800/462;border-radius:12px;overflow:hidden;border:1px solid rgba(57,255,20,.45);box-shadow:0 0 22px rgba(57,255,20,.12);
 background:radial-gradient(60% 80% at 50% 50%,rgba(57,255,20,.16),transparent 70%),linear-gradient(rgba(57,255,20,.07) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,rgba(57,255,20,.07) 1px,transparent 1px) 0 0/22px 22px,#020402}
.wa svg{position:absolute;inset:0;width:100%;height:100%}
.wa .neo{fill:none;stroke:#39ff14;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 6px #39ff14)}
.wa .neo2{fill:none;stroke:#39ff14;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.55}
.wa .fillg{fill:#39ff14;filter:drop-shadow(0 0 6px #39ff14)}
.wa .wa-bl{animation:wablink 1.2s infinite}
.wa .wa-t1,.wa .wa-t2,.wa .wa-t3,.wa .wa-t4{opacity:0;transform-box:fill-box;animation:waslide 6s infinite}.wa .wa-t2{animation-delay:.5s}.wa .wa-t3{animation-delay:1s}.wa .wa-t4{animation-delay:1.5s}
.wa .wa-b1,.wa .wa-b2,.wa .wa-b3{opacity:0;animation:wapop 6s infinite}.wa .wa-b2{animation-delay:1.2s}.wa .wa-b3{animation-delay:2.4s}
.wa .wa-eq{transform-box:fill-box;transform-origin:bottom;animation:waeq 1s ease-in-out infinite}
.wa .wa-ln{stroke-dasharray:600;animation:wadraw 3s ease-out infinite alternate}
.wa .wa-bob{animation:wabob 2.4s ease-in-out infinite}
.wa .wa-fan{transform-box:fill-box;transform-origin:bottom center;animation:wafan 5s ease-in-out infinite}
@keyframes wablink{50%{opacity:.25}}
.wa .wa-flip{animation:waflip 4s infinite}.wa .wa-needle{transform-origin:310px 170px;animation:waneedle 4s ease-in-out infinite}
@keyframes waflip{0%,45%{fill:#39ff1433;stroke:#39ff14}50%,95%{fill:#ff3b3b33;stroke:#ff3b3b}}@keyframes waneedle{0%,100%{transform:rotate(-60deg)}50%{transform:rotate(50deg)}}
@keyframes waslide{0%,8%{opacity:0;transform:translateY(14px) scale(.96)}18%,88%{opacity:1;transform:none}100%{opacity:0}}
@keyframes wapop{0%,10%{opacity:0;transform:translateY(8px)}20%,85%{opacity:1;transform:none}100%{opacity:0}}
@keyframes waeq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
@keyframes wadraw{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}
@keyframes wabob{50%{transform:translateY(-6px)}}
@keyframes wafan{0%,15%{transform:rotate(0) translateX(0)}35%,80%{transform:rotate(var(--r)) translateX(var(--x))}100%{transform:rotate(0)}}
.wa-lk svg{filter:blur(3px) brightness(.55)}

.wa .wa-dp{stroke-dasharray:420;stroke-dashoffset:420;animation:wadp 6s ease-out infinite}
@keyframes wadp{0%,8%{stroke-dashoffset:420}45%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:0}}
.wa .wa-di{opacity:0;animation:wadi 6s infinite}@keyframes wadi{0%,6%{opacity:0}16%,90%{opacity:1}100%{opacity:0}}
.wa .wa-dc{transform-box:fill-box;transform-origin:bottom;transform:scaleY(0);animation:wadc 6s infinite}@keyframes wadc{0%,4%{transform:scaleY(0)}12%,92%{transform:scaleY(1)}100%{transform:scaleY(0)}}
.wa .wa-gx{transform-box:fill-box;transform-origin:left;transform:scaleX(0);animation:wagx 6s infinite}@keyframes wagx{0%,6%{transform:scaleX(0)}24%,92%{transform:scaleX(1)}100%{transform:scaleX(0)}}
.wa .wa-ring{stroke-dasharray:251;stroke-dashoffset:251;animation:waring 6s ease-out infinite}@keyframes waring{0%,8%{stroke-dashoffset:251}40%,92%{stroke-dashoffset:40}100%{stroke-dashoffset:251}}
@media (prefers-reduced-motion:reduce){.wa *{animation:none!important;opacity:1!important;stroke-dashoffset:0!important;transform:none!important}}`;
const T = (x, y, t, c, sz) => `<text x="${x}" y="${y}" fill="${c || '#fff'}" font-size="${sz || 12}" font-weight="800" font-family="system-ui,sans-serif">${t}</text>`;
const ART = {
  dashboard: () => `<g class="wa-t1"><rect x="20" y="20" width="170" height="92" rx="10" fill="#0e1a0e" stroke="#39ff14"/>${T(34, 44, '💬 Channels')}<rect x="34" y="56" width="110" height="12" rx="6" fill="#ffffff22"/><rect x="34" y="76" width="140" height="12" rx="6" fill="#ffffff22"/></g>
    <g class="wa-t2"><rect x="206" y="20" width="174" height="92" rx="10" fill="#1a0e0e" stroke="#ff3b3b"/><circle cx="224" cy="42" r="6" fill="#ff3b3b" class="wa-bl"/>${T(236, 47, 'ES ALERT')}${T(222, 86, 'NEW SETUP', '#39ff14', 20)}</g>
    <g class="wa-t3"><rect x="20" y="124" width="170" height="88" rx="10" fill="#0e1a0e" stroke="#39ff14"/><path class="neo" style="stroke-width:2.5" d="M34 196l30-26 24 12 30-40 30 18 26-20"/></g>
    <g class="wa-t4"><rect x="206" y="124" width="174" height="88" rx="10" fill="#0e1a0e" stroke="#39ff14"/><path d="M282 150v36l30-18z" class="fillg"/><rect x="216" y="134" width="40" height="16" rx="4" fill="#ff3b3b"/>${T(222, 146, 'LIVE', '#fff', 10)}</g>`,
  // G9 game plan chart (J's pick 1:32pm ET 14 Dec): candles build, levels light up, 3 possible paths draw out
  digest: () => {
    const G = '#39ff14', R = '#ff3b3b', W = '#e8f5e8', CY = '#00e5ff';
    let p = 60, c = '';
    for (let k = 0; k < 20; k++) { const d = Math.sin(k * 1.3 + 2) * 9 + (k > 12 ? -3 : 2), o = p, cl = p + d, col = cl < o ? G : R, x = 20 + k * 9;
      c += `<g class="wa-dc" style="animation-delay:${k * .06}s"><path d="M${x} ${62 + Math.min(o, cl) - 4}V${62 + Math.max(o, cl) + 4}" stroke="${col}" stroke-width="1"/><rect x="${x - 2.7}" y="${62 + Math.min(o, cl)}" width="5.4" height="${Math.max(2, Math.abs(d))}" fill="${col}"/></g>`; p = cl; }
    return `<rect x="0" y="0" width="400" height="26" fill="#0a140a"/><circle cx="16" cy="13" r="5" fill="${G}"/>${T(28, 17, 'GAME PLAN', '#fff', 11)}<rect x="0" y="26" width="400" height="205" fill="#060b06"/>
    ${[[70, CY, 'A+'], [108, G, 'LONG LINE'], [150, W, 'PIVOT'], [196, R, 'BREAKDOWN']].map(([y, col, t], i) => `<g class="wa-di" style="animation-delay:${.6 + i * .2}s"><path d="M10 ${y}H330" stroke="${col}" stroke-width="1.2" stroke-dasharray="${i === 1 ? '' : '5 4'}" opacity=".8"/><rect x="332" y="${y - 8}" width="62" height="16" rx="3" fill="${col}22" stroke="${col}"/>${T(337, y + 4, t, col, 8)}</g>`).join('')}
    ${c}
    <path class="wa-dp" d="M200 150C230 196 260 190 300 108L326 76" fill="none" stroke="${G}" stroke-width="2"/>
    <path class="wa-dp" style="animation-delay:.6s" d="M200 150C230 140 270 120 326 96" fill="none" stroke="${W}" stroke-width="2"/>
    <path class="wa-dp" style="animation-delay:1.2s" d="M200 150C230 170 270 200 326 214" fill="none" stroke="${R}" stroke-width="2"/>`;
  },
  channels: () => `<g font-family="system-ui,sans-serif" font-size="13"><g class="wa-b1"><rect x="24" y="30" width="200" height="40" rx="14" fill="#0e1a0e" stroke="#39ff14"/><text x="40" y="55" fill="#fff">Long the flush at the line 🔥</text></g><g class="wa-b2"><rect x="150" y="92" width="226" height="40" rx="14" fill="#11161d" stroke="#5865f2"/><text x="166" y="117" fill="#fff">Targets hit. +12 pts</text></g><g class="wa-b3"><rect x="24" y="154" width="170" height="40" rx="14" fill="#0e1a0e" stroke="#39ff14"/><text x="40" y="179" fill="#fff">Who's in for the open?</text></g></g>`,
  live: () => `<rect x="24" y="26" width="64" height="26" rx="6" fill="#ff3b3b"/><text x="36" y="44" fill="#fff" font-size="14" font-weight="900" font-family="system-ui,sans-serif" class="wa-bl">● LIVE</text><g fill="#39ff14" style="filter:drop-shadow(0 0 6px #39ff14)">${[...Array(16)].map((_, i) => `<rect class="wa-eq" x="${70 + i * 17}" y="80" width="10" height="110" rx="4" style="animation-delay:${(i * .13 % 1).toFixed(2)}s"/>`).join('')}</g>`,
  // J 8:24pm ET 14 Dec: "different cards" → journal = report card grade + subjects + discipline ring
  journal: () => `<g font-family="system-ui,sans-serif"><rect x="16" y="24" width="112" height="180" rx="12" fill="#0b120c" stroke="#39ff1455"/>${T(36, 48, 'WEEK GRADE', '#93a093', 9)}
    <g class="wa-di" style="animation-delay:.3s"><text x="72" y="130" text-anchor="middle" fill="#39ff14" font-size="62" font-weight="400" font-family="Anton,Impact,sans-serif" style="filter:drop-shadow(0 0 10px #39ff14aa)">B+</text></g>${T(38, 176, '+$3,218', '#39ff14', 17)}
    ${[['PLAN', 86, '#39ff14', 'A'], ['SETUPS', 72, '#39ff14', 'B'], ['STOPS', 80, '#39ff14', 'A−'], ['NO FOMO', 46, '#ffd60a', 'C']].map(([l, v, c, g], i) => `${T(144, 48 + i * 40, l, '#c9d1c9', 10)}<rect x="144" y="${56 + i * 40}" width="120" height="8" rx="4" fill="#18221a"/><rect class="wa-gx" style="animation-delay:${(.5 + i * .2).toFixed(1)}s" x="144" y="${56 + i * 40}" width="${v * 1.2}" height="8" rx="4" fill="${c}"/>${T(272, 64 + i * 40, g, c, 12)}`).join('')}
    <circle cx="340" cy="112" r="40" fill="none" stroke="#18221a" stroke-width="9"/><circle class="wa-ring" cx="340" cy="112" r="40" fill="none" stroke="#39ff14" stroke-width="9" stroke-linecap="round" transform="rotate(-90 340 112)" style="filter:drop-shadow(0 0 5px #39ff14)"/>
    <text x="340" y="120" text-anchor="middle" fill="#fff" font-size="24" font-weight="900">84</text>${T(309, 172, 'DISCIPLINE', '#93a093', 9)}<g class="wa-bob">${T(305, 205, '🔥 6 DAY STREAK', '#ffd60a', 10)}</g></g>`,
  // prop tracker = break-even race (paid out vs spent, the day you crossed) + firm chips
  props: () => `<g font-family="system-ui,sans-serif">${[['APEX', '+$8.3k', '#ff8a1f'], ['TOPSTEP', '+$4.4k', '#3d8bff'], ['TPT', '−$1.4k', '#ffd60a']].map(([f, v, c], i) => `<g class="wa-di" style="animation-delay:${(.2 + i * .2).toFixed(1)}s"><rect x="${18 + i * 96}" y="18" width="88" height="40" rx="8" fill="#0b120c" stroke="${c}"/>${T(28 + i * 96, 34, f, c, 9)}${T(28 + i * 96, 51, v, v[0] === '+' ? '#39ff14' : '#ff4d5e', 13)}</g>`).join('')}
    <path d="M18 172H390" stroke="#2a382b" stroke-dasharray="4 4"/>
    <path class="wa-dp" d="M18 172 L80 162 L140 152 L200 142 L260 133 L320 124 L385 116" fill="none" stroke="#ff4d5e" stroke-width="3"/>
    <path class="wa-dp" style="animation-delay:.15s;filter:drop-shadow(0 0 5px #39ff14)" d="M18 172 L70 172 L95 158 L130 158 L160 128 L210 112 L250 96 L290 82 L330 70 L385 60" fill="none" stroke="#39ff14" stroke-width="3.5"/>
    <g class="wa-di" style="animation-delay:1.6s"><circle cx="150" cy="172" r="6" fill="#ffd60a"/>${T(160, 194, 'BREAK-EVEN · MAY 22', '#ffd60a', 10)}</g>
    <g class="wa-bob">${T(278, 150, 'YOU\'RE UP', '#93a093', 10)}${T(278, 170, '+$14,808', '#39ff14', 19)}</g>${T(18, 222, '💰 PAID OUT', '#39ff14', 10)}${T(110, 222, 'SPENT', '#ff4d5e', 10)}</g>`,
  // new tabs (J 6:14pm ET 15 Dec)
  // playbook = three setup pages fanned, rules ticking in
  playbook: () => `<g font-family="system-ui,sans-serif">${[['RECLAIM', '#b78cff', 28], ['FLUSH', '#39ff14', 148], ['BREAKOUT', '#22d3ee', 268]].map(([n, c, x], i) => `<g class="wa-di" style="animation-delay:${(.2 + i * .25).toFixed(2)}s"><rect x="${x}" y="26" width="104" height="180" rx="10" fill="#0b120c" stroke="${c}" style="filter:drop-shadow(0 0 5px ${c}66)"/><rect x="${x + 10}" y="36" width="84" height="52" rx="5" fill="#060906" stroke="#1e2a1f"/><path class="wa-dp" style="animation-delay:${(.5 + i * .25).toFixed(2)}s" d="M${x + 16} 78 L${x + 34} 66 L${x + 50} 74 L${x + 66} 52 L${x + 88} 46" fill="none" stroke="${c}" stroke-width="2.5"/>${T(x + 10, 108, n, c, 11)}${[0, 1, 2].map(k => `<g class="wa-di" style="animation-delay:${(1 + i * .25 + k * .3).toFixed(2)}s"><path d="M${x + 12} ${128 + k * 22}l4 4 7-8" fill="none" stroke="${c}" stroke-width="2"/><rect x="${x + 30}" y="${124 + k * 22}" width="${60 - k * 10}" height="6" rx="3" fill="#2a382b"/></g>`).join('')}</g>`).join('')}</g>`,
  // tools = calculator read-out: contracts, risk, R
  tools: () => `<g font-family="system-ui,sans-serif"><rect x="24" y="24" width="352" height="184" rx="14" fill="#0b120c" stroke="#39ff1455"/>${T(44, 52, 'POSITION SIZE', '#93a093', 10)}<g class="wa-bob"><text x="44" y="112" fill="#39ff14" font-size="56" font-weight="900" style="filter:drop-shadow(0 0 8px #39ff14)">4</text>${T(86, 112, 'MES', '#fff', 20)}</g>${T(44, 140, 'RISK $200 · STOP 10 PTS', '#93a093', 10)}
    <rect x="44" y="160" width="312" height="12" rx="6" fill="#18221a"/><rect class="wa-di" x="44" y="160" width="100" height="12" rx="6" fill="#ff4d5e"/><rect class="wa-di" style="animation-delay:.8s" x="148" y="160" width="208" height="12" rx="6" fill="#39ff14"/>
    <g class="wa-di" style="animation-delay:1.2s">${T(44, 194, '1R', '#ff4d5e', 11)}${T(318, 194, '2.1R', '#39ff14', 13)}</g>
    ${[['50K', 0], ['EOD', 1], ['$2,150', 2]].map(([t, i]) => `<g class="wa-di" style="animation-delay:${(.4 + i * .3).toFixed(1)}s"><rect x="${214 + i * 0}" y="${40 + i * 30}" width="142" height="24" rx="6" fill="#060906" stroke="#1e2a1f"/>${T(224, 57 + i * 30, ['ACCOUNT', 'DRAWDOWN', 'ROOM LEFT'][i], '#93a093', 8)}${T(300, 57 + i * 30, t, i === 2 ? '#39ff14' : '#fff', 11)}</g>`).join('')}</g>`,
  // calendar = month grid with event dots lighting up
  calendar: () => `<g font-family="system-ui,sans-serif"><rect x="40" y="20" width="320" height="192" rx="14" fill="#0b120c" stroke="#39ff1455"/>${T(58, 46, 'THIS MONTH', '#fff', 12)}${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => T(66 + i * 42, 66, d, '#93a093', 9)).join('')}
    ${Array.from({ length: 28 }, (_, i) => { const x = 54 + (i % 7) * 42, y = 74 + Math.floor(i / 7) * 32, ev = { 2: '#ff4d4d', 4: '#ffb020', 9: '#b78cff', 11: '#ff4d4d', 16: '#5ad1ff', 18: '#ff4d4d', 23: '#b78cff', 26: '#ff8a1f' }[i], now = i === 10;
      return `<rect x="${x}" y="${y}" width="36" height="26" rx="5" fill="${now ? '#39ff1422' : '#060906'}" stroke="${now ? '#39ff14' : '#1e2a1f'}"/><text x="${x + 5}" y="${y + 11}" fill="${now ? '#39ff14' : '#93a093'}" font-size="8" font-weight="700">${i + 1}</text>${ev ? `<circle class="wa-di" style="animation-delay:${(.3 + (i % 9) * .18).toFixed(2)}s" cx="${x + 27}" cy="${y + 18}" r="4" fill="${ev}"/>` : ''}`; }).join('')}</g>`,
  // recaps = video tiles with a play button
  recaps: () => `<g font-family="system-ui,sans-serif"><rect x="24" y="26" width="226" height="128" rx="12" fill="#0b120c" stroke="#39ff14" style="filter:drop-shadow(0 0 6px #39ff1466)"/><path class="wa-dp" d="M40 128 L80 112 L112 122 L150 84 L190 70 L234 48" fill="none" stroke="#39ff14" stroke-width="3"/><g class="wa-bob"><circle cx="137" cy="90" r="24" fill="#050705" stroke="#39ff14" stroke-width="2"/><path d="M129 78l20 12-20 12z" fill="#39ff14"/></g>${T(24, 178, 'TRADE RECAP', '#39ff14', 11)}${T(24, 198, 'How the levels played today', '#fff', 12)}
    ${[0, 1, 2].map(i => `<g class="wa-di" style="animation-delay:${(.5 + i * .3).toFixed(1)}s"><rect x="${268}" y="${26 + i * 62}" width="108" height="54" rx="8" fill="#0b120c" stroke="#1e2a1f"/><path d="M${314} ${43 + i * 62}l16 10-16 10z" fill="${['#b78cff', '#22d3ee', '#ffd60a'][i]}"/></g>`).join('')}</g>`,
  resources: () => [['FUTURES 101', '#39ff14', '-22deg', '-40px'], ['#1STRAT', '#00e5ff', '-7deg', '-12px'], ['PSYCHOLOGY', '#ff4fd8', '7deg', '12px'], ['TOOLKIT', '#ffd400', '22deg', '40px']].map(([t, c, r, x]) => `<g class="wa-fan" style="--r:${r};--x:${x}"><rect x="155" y="40" width="90" height="150" rx="10" fill="#0b120c" stroke="${c}" style="filter:drop-shadow(0 0 6px ${c}66)"/><text x="200" y="120" text-anchor="middle" fill="${c}" font-size="11" font-weight="900" font-family="system-ui,sans-serif">${t}</text></g>`).join(''),
};
export function art(key, locked) {
  if (!document.getElementById('wa-css')) { const s = document.createElement('style'); s.id = 'wa-css'; s.textContent = CSS; document.head.append(s); }
  const f = ART[key]; if (!f) return '';
  return `<span class="wa${locked ? ' wa-lk' : ''}"><svg viewBox="0 0 400 231" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${f()}</svg></span>`;
}
