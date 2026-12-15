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
  journal: () => { const v = [1, -1, 1, 1, 0, -1, 1, 1, 1, -1, 1, 1, 0, 1, 1]; return `<g font-family="system-ui,sans-serif">${v.map((x, i) => `<rect class="wa-di" style="animation-delay:${(i * .18).toFixed(2)}s" x="${22 + (i % 5) * 34}" y="${30 + Math.floor(i / 5) * 40}" width="30" height="34" rx="5" fill="${x > 0 ? '#39ff1433' : x < 0 ? '#ff3b3b33' : '#ffffff08'}" stroke="${x > 0 ? '#39ff14' : x < 0 ? '#ff3b3b' : '#ffffff22'}"/>`).join('')}
    <path class="neo wa-ln" d="M210 190 L235 170 L255 178 L278 150 L300 158 L322 120 L345 128 L378 74"/>${T(212, 52, 'NET', '#93a093', 11)}${T(212, 78, '+$4,056', '#39ff14', 22)}<g class="wa-b2"><rect x="22" y="160" width="58" height="22" rx="11" fill="#00e5ff22" stroke="#00e5ff"/>${T(40, 175, 'A+', '#00e5ff', 11)}<rect x="86" y="160" width="58" height="22" rx="11" fill="#39ff1422" stroke="#39ff14"/>${T(100, 175, 'FBD', '#39ff14', 11)}</g></g>`; },
  props: () => `<g font-family="system-ui,sans-serif">${[40, 70, 55, 95, 80, 120, 140].map((h, i) => `<rect class="wa-dc" style="animation-delay:${(i * .25).toFixed(2)}s" x="${30 + i * 30}" y="${200 - h}" width="18" height="${h}" rx="4" fill="#39ff14" opacity=".85"/><rect class="wa-dc" style="animation-delay:${(i * .25 + .1).toFixed(2)}s" x="${30 + i * 30}" y="${200 - (i % 3 === 0 ? 22 : 10)}" width="18" height="${i % 3 === 0 ? 22 : 10}" rx="4" fill="#ff3b3b"/>`).join('')}
    <g class="wa-bob">${T(255, 70, 'YOU\'RE UP', '#93a093', 11)}${T(255, 100, '+$14,808', '#39ff14', 24)}<rect x="255" y="118" width="120" height="30" rx="8" fill="#ffd60a18" stroke="#ffd60a88"/>${T(265, 138, 'TAX EST. $3,702', '#ffd60a', 11)}</g></g>`,
  resources: () => [['FUTURES 101', '#39ff14', '-22deg', '-40px'], ['#1STRAT', '#00e5ff', '-7deg', '-12px'], ['PSYCHOLOGY', '#ff4fd8', '7deg', '12px'], ['TOOLKIT', '#ffd400', '22deg', '40px']].map(([t, c, r, x]) => `<g class="wa-fan" style="--r:${r};--x:${x}"><rect x="155" y="40" width="90" height="150" rx="10" fill="#0b120c" stroke="${c}" style="filter:drop-shadow(0 0 6px ${c}66)"/><text x="200" y="120" text-anchor="middle" fill="${c}" font-size="11" font-weight="900" font-family="system-ui,sans-serif">${t}</text></g>`).join(''),
};
export function art(key, locked) {
  if (!document.getElementById('wa-css')) { const s = document.createElement('style'); s.id = 'wa-css'; s.textContent = CSS; document.head.append(s); }
  const f = ART[key]; if (!f) return '';
  return `<span class="wa${locked ? ' wa-lk' : ''}"><svg viewBox="0 0 400 231" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${f()}</svg></span>`;
}
