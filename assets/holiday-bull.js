/* Holiday looks for the big Members zone bull. Drawn in hero.jpg's 1200x900 space.
   holidayBull.pick(date) -> key or null; holidayBull.svg(key) -> inner SVG; holidayBull.apply(dbullEl).
   Preview any look with ?holiday=xmas|newyear|valentine|easter|july4|halloween|thanksgiving (or off). */
(function () {
  var n = 0;
  function eyes(c1, c2) {
    c1 = c1 || '#7dff5a'; c2 = c2 || '#39ff14';
    var id = 'hbg' + (++n);
    return '<defs><radialGradient id="' + id + '"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="' + c1 + '" stop-opacity=".9"/><stop offset="1" stop-color="' + c2 + '" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse class="halo" cx="528" cy="472" rx="175" ry="125" fill="url(#' + id + ')"/><ellipse class="halo" cx="672" cy="472" rx="175" ry="125" fill="url(#' + id + ')"/>' +
      '<polygon class="eye" style="--ec:' + c2 + '" points="493.6,446.2 573.4,480.4 512.6,491.8"/><polygon class="eye" style="--ec:' + c2 + '" points="706.4,446.2 626.6,480.4 687.4,491.8"/>';
  }
  // tiny seeded random so every visit draws the same scatter
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function snow() {
    var r = rng(7), o = '';
    for (var i = 0; i < 46; i++) {
      var x = 120 + r() * 960, y = 40 + r() * 820, rad = 3 + r() * 4, d = r() * 6;
      if (x > 380 && x < 820 && y > 250 && y < 760) continue;
      o += '<circle class="fl" cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + rad.toFixed(1) + '" fill="#fff" style="animation-delay:-' + d.toFixed(1) + 's"/>';
    }
    return o;
  }
  function burst(x, y, c, r, delay, rays) {
    var o = '<g class="fw" transform="translate(' + x + ' ' + y + ')" stroke="' + c + '" stroke-width="5" stroke-linecap="round" style="animation-delay:-' + delay + 's">';
    for (var a = 0; a < 360; a += 360 / (rays || 12)) o += '<path d="M0 -' + (r * .28).toFixed(0) + 'L0 -' + r + '" transform="rotate(' + a + ')"/>';
    return o + '</g>';
  }
  function sparkler(x1, y1, x2, y2) {
    var o = '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#b9c0c8" stroke-width="7" stroke-linecap="round"/>';
    o += '<g transform="translate(' + x2 + ' ' + y2 + ')"><circle class="spk" r="20" fill="#fff"/>';
    for (var k = 0; k < 2; k++) {
      o += '<g class="sp' + (k ? ' b' : '') + '" stroke="' + (k ? '#fff' : '#ffd84a') + '" stroke-width="' + (k ? 4 : 6) + '" stroke-linecap="round">';
      for (var a = k * 18; a < 360; a += 36) o += '<path d="M0 -' + (k ? 30 : 22) + 'L0 -' + (k ? 96 : 70) + '" transform="rotate(' + a + ')"/>';
      o += '</g>';
    }
    return o + '</g>';
  }
  function dotBurst(x, y, c, r, delay, c2) {
    var o = '<g class="fw2" transform="translate(' + x + ' ' + y + ')" style="animation-delay:-' + delay + 's">';
    [[.45, 8, 5], [.75, 12, 6], [1, 16, 7]].forEach(function (g, gi) {
      for (var i = 0; i < g[1]; i++) { var a = (i / g[1]) * 6.2832 + gi * .3; o += '<circle cx="' + (Math.cos(a) * r * g[0]).toFixed(0) + '" cy="' + (Math.sin(a) * r * g[0]).toFixed(0) + '" r="' + g[2] + '" fill="' + (gi === 1 && c2 ? c2 : c) + '"/>'; }
    });
    return o + '</g>';
  }
  function rocket(x, y, c, r, delay, c2) {
    return '<path class="tr" d="M' + x + ' ' + (y + 30) + 'L' + x + ' ' + (y + 190) + '" stroke="' + c + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 14" style="animation-delay:-' + delay + 's"/>' + dotBurst(x, y, c, r, delay, c2);
  }
  function willow(x, y, c, r, delay) {
    var o = '<g class="fw gl" transform="translate(' + x + ' ' + y + ')" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round" style="animation-delay:-' + delay + 's;--ec:' + c + '">';
    for (var i = 0; i < 14; i++) { var a = -3.3 + (i / 13) * 3.46, dx = Math.cos(a) * r, dy = Math.sin(a) * r * .7; o += '<path d="M0 0Q' + (dx * .8).toFixed(0) + ' ' + (dy * 1.2).toFixed(0) + ' ' + dx.toFixed(0) + ' ' + (dy + r * .75).toFixed(0) + '"/>'; }
    return o + '</g>';
  }
  function neon(x, y, c, r, delay) {
    var o = '<g class="fw gl" transform="translate(' + x + ' ' + y + ')" stroke-linecap="round" style="animation-delay:-' + delay + 's;--ec:' + c + '">';
    for (var a = 0; a < 360; a += 20) o += '<path d="M0 -' + (r * .2).toFixed(0) + 'L0 -' + r + '" transform="rotate(' + a + ')" stroke="' + c + '" stroke-width="9"/><path d="M0 -' + (r * .2).toFixed(0) + 'L0 -' + r + '" transform="rotate(' + a + ')" stroke="#fff" stroke-width="3"/><circle cx="0" cy="-' + (r + 14) + '" r="6" fill="#fff" transform="rotate(' + (a + 10) + ')"/>';
    return o + '</g>';
  }
  var HEART = 'M0 8C-14-6-32 4-24 20-18 32 0 44 0 44s18-12 24-24C32 4 14-6 0 8z';

  var L = {
    xmas: {
      name: 'Christmas', note: 'Santa hat and falling snow', when: 'Dec 1 to Dec 26',
      svg: function () {
        return eyes() + snow() +
          '<g transform="rotate(-7 600 270)"><path d="M462 272C470 150 590 62 722 92c72 16 112 62 124 124-40-44-84-40-106 56z" fill="#e0202b"/><path d="M722 92c72 16 112 62 124 124-40-44-84-40-106 56 6-70 2-130-18-180z" fill="#a8121c"/><rect x="440" y="246" width="320" height="62" rx="31" fill="#fff"/><rect x="440" y="282" width="320" height="26" rx="13" fill="#dfe7ee"/><circle cx="850" cy="226" r="36" fill="#fff"/><circle cx="858" cy="236" r="22" fill="#dfe7ee"/></g>';
      }
    },
    newyear: {
      name: 'New Year', note: 'Party hat and two sparklers', when: 'Dec 31 to Jan 1',
      svg: function () {
        return eyes('#ffe27a', '#ffd000') +
          '<g transform="rotate(9 600 275)"><path d="M505 280L600 48l95 232z" fill="#ffd000"/><path d="M548 176l104 0 21 52-146 0zM582 92l36 0 17 42-70 0z" fill="#ff4fd8"/><path d="M505 280l190 0-12-28-166 0z" fill="#5ab8ff"/><circle cx="600" cy="44" r="26" fill="#fff"/><path d="M600 44l-30-22M600 44l30-22M600 44l0-36M600 44l-36 4M600 44l36 4" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>' +
          sparkler(330, 800, 235, 500) + sparkler(870, 800, 965, 500);
      }
    },
    valentine: {
      name: "Valentine's Day", note: 'Pulsing pink neon heart eyes', when: 'Feb 14',
      svg: function () {
        var id = 'hbg' + (++n);
        function h(x) { return '<g transform="translate(' + x + ' 436) scale(1.9)"><path class="eye heart" style="--ec:#ff2d87" d="' + HEART + '" fill="#ff8fc0" stroke="#fff" stroke-width="2.5"/></g>'; }
        return '<defs><radialGradient id="' + id + '"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ff7ab5" stop-opacity=".95"/><stop offset="1" stop-color="#ff2d87" stop-opacity="0"/></radialGradient></defs>' +
          '<ellipse class="halo" cx="528" cy="472" rx="190" ry="140" fill="url(#' + id + ')"/><ellipse class="halo" cx="672" cy="472" rx="190" ry="140" fill="url(#' + id + ')"/>' + h(533) + h(667);
      }
    },
    easter: {
      name: 'Easter', note: 'Easter egg on top of his head', when: 'Good Friday to Easter Monday',
      svg: function () {
        return eyes() +
          '<g transform="rotate(-8 600 200)"><clipPath id="hbegg"><path d="M600 96c44 0 74 62 74 110a74 74 0 0 1-148 0c0-48 30-110 74-110z"/></clipPath>' +
          '<g clip-path="url(#hbegg)"><rect x="520" y="90" width="160" height="200" fill="#ffe36e"/><rect x="520" y="140" width="160" height="34" fill="#ff8fc0"/><rect x="520" y="218" width="160" height="30" fill="#7fd6ff"/><path d="M520 196l16-14 16 14 16-14 16 14 16-14 16 14 16-14 16 14 16-14 16 14" fill="none" stroke="#a36bff" stroke-width="9" stroke-linejoin="round"/><circle cx="560" cy="157" r="7" fill="#fff"/><circle cx="600" cy="157" r="7" fill="#fff"/><circle cx="640" cy="157" r="7" fill="#fff"/><path d="M640 110c22 30 30 80 18 150" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="12" stroke-linecap="round"/></g>' +
          '<path d="M600 96c44 0 74 62 74 110a74 74 0 0 1-148 0c0-48 30-110 74-110z" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/></g>' +
          '<path d="M500 286l14-36 12 30 14-40 14 38 14-44 14 44 16-46 14 46 14-44 14 44 14-38 14 40 12-30 14 36z" fill="#3fbf3f" stroke="#1d7a1d" stroke-width="3" stroke-linejoin="round"/>';
      }
    },
    july4: {
      name: '4th of July', note: 'A · Starbursts all around (on now)', when: 'Jul 4',
      svg: function () {
        return eyes() +
          burst(190, 190, '#ff3b47', 95, 0) + burst(1010, 170, '#ffffff', 80, .7) + burst(980, 620, '#4d8dff', 100, 1.3) + burst(200, 650, '#ffffff', 75, 1.9) +
          burst(600, 110, '#ff3b47', 85, 1.1, 14) + burst(380, 110, '#4d8dff', 60, .4, 10) + burst(830, 100, '#ffd84a', 60, 1.6, 10) + burst(110, 420, '#4d8dff', 60, 2.1, 10) + burst(1090, 400, '#ff3b47', 60, .2, 10) + burst(600, 830, '#ffd84a', 55, 1.5, 10);
      }
    },
    halloween: {
      name: 'Halloween', note: 'Ghost sheet, eyes pulsing through the holes, horns poking out', when: 'Oct 25 to Oct 31',
      svg: function () {
        // sheet with cut-outs: two eye holes + a notch each side where the horn pokes through
        var sheet = 'M600 218C556 212 506 220 474 242L462 262L462 338C430 356 372 376 338 420C300 480 290 640 301 832c30 26 56 22 82-6 28 34 58 34 86 2 30 34 60 34 88 0 28 32 56 34 86 2 28 30 58 30 88-4 26 28 56 28 86-4 26 26 52 30 82 6C910 640 900 480 862 420C828 376 770 356 738 338L738 262L726 242C694 220 644 212 600 218z';
        var eyeL = 'M470 474c2-34 30-52 66-50 34 2 58 22 56 52-2 28-30 44-64 42-36-2-60-18-58-44z';
        var eyeR = 'M730 474c-2-34-30-52-66-50-34 2-58 22-56 52 2 28 30 44 64 42 36-2 60-18 58-44z';
        return '<path fill-rule="evenodd" d="' + sheet + eyeL + eyeR + '" fill="#f2f5f7"/>' +
          '<path d="M430 400c-40 100-70 220-66 380M770 400c40 100 70 220 66 380M556 570c-10 90-8 160 0 240M652 600c8 80 6 140-2 210M520 250c30-12 60-16 80-16" fill="none" stroke="#c9d2da" stroke-width="7" stroke-linecap="round"/>' +
          '<path d="' + eyeL + eyeR + '" fill="none" stroke="#9aa6b1" stroke-width="6"/>' +
          eyes('#b6ff9e', '#39ff14');
      }
    },
    thanksgiving: {
      name: 'Thanksgiving', note: 'A turkey perched on his head', when: 'Thanksgiving week',
      svg: function () {
        var f = '', cols = ['#d9531e', '#ff8a1f', '#ffc24a', '#ff8a1f', '#d9531e', '#ff8a1f', '#ffc24a', '#ff8a1f', '#d9531e'];
        for (var i = 0; i < 9; i++) f += '<g transform="rotate(' + (-80 + i * 20) + ' 600 232)"><ellipse cx="600" cy="112" rx="25" ry="82" fill="' + cols[i] + '" stroke="#5a2a0c" stroke-width="4"/><path d="M600 60v120" stroke="#5a2a0c" stroke-width="3" stroke-opacity=".5"/></g>';
        return eyes('#ffc77a', '#ff8a1f') + '<g class="tk">' + f +
          '<ellipse cx="600" cy="226" rx="74" ry="62" fill="#7a4420" stroke="#4a2610" stroke-width="5"/>' +
          '<path d="M556 232c10 22 30 32 44 32s34-10 44-32" fill="none" stroke="#5a2f14" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M582 190c-6-34-2-64 18-64s24 30 18 64z" fill="#8c5228" stroke="#4a2610" stroke-width="5"/>' +
          '<circle cx="590" cy="146" r="6" fill="#111"/><circle cx="610" cy="146" r="6" fill="#111"/><circle cx="592" cy="144" r="2" fill="#fff"/><circle cx="612" cy="144" r="2" fill="#fff"/>' +
          '<path d="M590 158l10 18 10-18z" fill="#ffc24a" stroke="#a36a00" stroke-width="3" stroke-linejoin="round"/>' +
          '<path d="M606 166c10 6 10 24 0 32-6-8-8-22 0-32z" fill="#e0202b"/>' +
          '<path d="M578 284l-10 14M578 284l2 16M578 284l12 12M622 284l-12 12M622 284l-2 16M622 284l10 14" stroke="#ffc24a" stroke-width="5" stroke-linecap="round"/></g>';
      }
    }
  };

  // 4th of July firework styles for J to pick from (preview with ?holiday=july4b etc.)
  var R = '#ff3b47', W = '#ffffff', B = '#4d8dff', G = '#ffd84a';
  L.july4b = { name: 'B · Rockets', note: 'Rockets shoot up, then burst into dots', when: 'Jul 4', variant: 1, svg: function () {
    return eyes() + rocket(190, 210, R, 110, 0, W) + rocket(1010, 190, B, 105, .8, W) + rocket(600, 120, W, 95, 1.5, R) + rocket(330, 110, B, 70, 2.0, W) + rocket(880, 110, R, 70, .4, W) + rocket(130, 520, W, 75, 1.2, B) + rocket(1075, 520, W, 75, 2.2, R); } };
  L.july4c = { name: 'C · Big neon', note: 'A few big glowing bursts behind him', when: 'Jul 4', variant: 1, svg: function () {
    return neon(215, 235, R, 150, 0) + neon(985, 235, B, 150, 1.2) + neon(600, 130, W, 105, .6) + neon(170, 640, B, 90, 1.8) + neon(1030, 640, R, 90, 2.1) + eyes(); } };
  L.july4d = { name: 'D · Gold willows', note: 'Gold willow fireworks that droop down, with red and blue', when: 'Jul 4', variant: 1, svg: function () {
    return willow(210, 190, G, 150, 0) + willow(990, 190, G, 150, 1.1) + willow(600, 90, W, 110, .5) + willow(150, 520, R, 95, 1.7) + willow(1050, 520, B, 95, 2.2) + eyes('#ffe27a', '#ffd000'); } };
  L.july4e = { name: 'E · Grand finale', note: 'Everything at once: rockets, neon and willows', when: 'Jul 4', variant: 1, svg: function () {
    return neon(210, 230, R, 130, 0) + neon(990, 230, B, 130, 1.3) + willow(600, 95, G, 115, .7) + rocket(360, 120, W, 65, 1.9, B) + rocket(850, 120, W, 65, .3, R) + rocket(130, 540, B, 80, 1.0, W) + rocket(1075, 540, R, 80, 2.2, W) + burst(250, 760, W, 55, 1.6, 10) + burst(950, 760, G, 55, .9, 10) + eyes(); } };

  function easter(y) { // Gregorian computus
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }
  function pick(dt) {
    dt = dt || new Date();
    var y = dt.getFullYear(), m = dt.getMonth() + 1, d = dt.getDate(), day = new Date(y, m - 1, d).getTime(), D = 864e5;
    if (m === 12 && d <= 26) return 'xmas';
    if ((m === 12 && d === 31) || (m === 1 && d === 1)) return 'newyear';
    if (m === 2 && d === 14) return 'valentine';
    var e = easter(y).getTime();
    if (day >= e - 2 * D - 36e5 && day <= e + D + 36e5) return 'easter';
    if (m === 7 && d === 4) return 'july4';
    if (m === 10 && d >= 25) return 'halloween';
    if (m === 11) { var first = new Date(y, 10, 1).getDay(), th = 1 + ((11 - first) % 7) + 21; if (d >= th - 3 && d <= th + 1) return 'thanksgiving'; }
    return null;
  }
  var CSS = 'svg.hbv .eye{fill:#fff;transform-box:fill-box;transform-origin:center;filter:drop-shadow(0 0 4px #fff) drop-shadow(0 0 10px var(--ec,#39ff14)) drop-shadow(0 0 22px var(--ec,#39ff14));animation:beye 1.6s ease-in-out infinite}' +
    'svg.hbv .eye.heart{fill:#ff8fc0;animation-name:hbheart}svg.hbv .halo{transform-box:fill-box;transform-origin:center;animation:bhalo 1.6s ease-in-out infinite;mix-blend-mode:screen}' +
    'svg.hbv .fl{animation:hbfall 6s linear infinite}svg.hbv .fw{animation:hbfw 2.4s ease-out infinite}svg.hbv .fw2{animation:hbfw2 2.4s ease-out infinite}svg.hbv .tr{animation:hbtr 2.4s ease-out infinite}svg.hbv .gl{filter:drop-shadow(0 0 10px var(--ec,#fff))}svg.hbv .sp{animation:hbsp .5s steps(2) infinite}svg.hbv .sp.b{animation-duration:.37s;animation-direction:reverse}svg.hbv .spk{filter:drop-shadow(0 0 14px #ffd84a) drop-shadow(0 0 30px #ffb400);animation:hbspk .3s ease-in-out infinite alternate}svg.hbv .tk{animation:hbtk 2.6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}' +
    '@keyframes hbheart{0%,100%{opacity:.55;transform:scale(.8)}45%,55%{opacity:1;transform:scale(1.15)}}@keyframes hbfall{0%{translate:0 -40px;opacity:0}15%{opacity:1}85%{opacity:1}100%{translate:0 60px;opacity:0}}@keyframes hbfw{0%{scale:.15;opacity:0}25%{opacity:1}100%{scale:1.2;opacity:0}}@keyframes hbfw2{0%,34%{scale:.08;opacity:0}44%{opacity:1}100%{scale:1.15;opacity:0}}@keyframes hbtr{0%{translate:0 260px;opacity:0}8%{opacity:1}34%{translate:0 0;opacity:1}42%,100%{translate:0 0;opacity:0}}@keyframes hbsp{0%{rotate:0deg;opacity:1}100%{rotate:18deg;opacity:.55}}@keyframes hbspk{to{scale:1.35}}@keyframes hbtk{0%,100%{rotate:-3deg}50%{rotate:3deg}}' +
    '.dbull.hol{-webkit-mask-image:none;mask-image:none}.dbull.hol img{-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 48%,#000 55%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 48%,#000 55%,transparent 100%)}' +
    '@media(prefers-reduced-motion:reduce){svg.hbv .fl,svg.hbv .fw,svg.hbv .fw2,svg.hbv .tr,svg.hbv .sp,svg.hbv .spk,svg.hbv .tk,svg.hbv .eye,svg.hbv .halo{animation:none}svg.hbv .halo{opacity:0}svg.hbv .fw,svg.hbv .fw2{opacity:.9}svg.hbv .tr{opacity:0}}';
  function css() { if (document.getElementById('hbcss')) return; var s = document.createElement('style'); s.id = 'hbcss'; s.textContent = CSS; document.head.appendChild(s); }
  function svg(key) { return L[key] ? L[key].svg() : ''; }
  function apply(el) {
    if (!el) return;
    var q = (location.search.match(/[?&]holiday=([a-z0-9]+)/) || [])[1];
    var key = q ? (L[q] ? q : null) : pick();
    if (!key) return;
    var s = el.querySelector('svg'); if (!s) return;
    css(); el.classList.add('hol', 'hol-' + key); s.classList.add('hbv'); s.innerHTML = svg(key);
  }
  window.holidayBull = { looks: L, pick: pick, svg: svg, apply: apply, css: css };
})();
