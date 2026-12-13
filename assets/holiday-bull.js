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
      name: '4th of July', note: 'Real fireworks: rockets shoot up from the bottom and explode at the top', when: 'Jul 4', fx: 'fireworks',
      svg: function () {
        var still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
        return eyes() + (still ? burst(190, 190, '#ff3b47', 95, 0) + burst(1010, 170, '#ffffff', 80, .7) + burst(600, 110, '#4d8dff', 85, 1.1, 14) : '');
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


  // Real fireworks on a canvas over the bull: rockets rise from the bottom, burst near the top, sparks fall and fade.
  function fireworks(wrap) {
    if (!wrap || wrap.querySelector('canvas.hbc') || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
    var c = document.createElement('canvas'); c.className = 'hbc'; wrap.appendChild(c);
    var g = c.getContext('2d'), W = 1200, H = 900, rockets = [], sparks = [], last = 0, next = 0, COL = ['#ff3b47', '#ffffff', '#4d8dff', '#ffd84a', '#ff3b47', '#4d8dff'];
    function size() { var r = wrap.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.width * .75 * d)); }
    size(); window.addEventListener('resize', size);
    function launch() {
      var x = Math.random() < .5 ? 70 + Math.random() * 340 : 790 + Math.random() * 340, ty = 80 + Math.random() * 240; // sides only, never across his face
      rockets.push({ x: x, y: H + 10, vx: (Math.random() - .5) * 90, vy: -(620 + Math.random() * 160), ty: ty, col: COL[(Math.random() * COL.length) | 0] });
    }
    function boom(r) {
      var n = 56 + ((Math.random() * 30) | 0), sp = 320 + Math.random() * 220, two = Math.random() < .45 ? COL[(Math.random() * COL.length) | 0] : r.col, ring = Math.random() < .3;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * 6.2832 + Math.random() * .1, v = ring ? sp : sp * (.35 + Math.random() * .65);
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.1 + Math.random() * .7, col: i % 2 ? r.col : two, w: 3.2 + Math.random() * 2.4 });
      }
      for (var k = 0; k < 14; k++) sparks.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 90, vy: (Math.random() - .5) * 90, life: 0, max: .5, col: '#ffffff', w: 3.5 });
    }
    function frame(t) {
      if (!c.isConnected) { window.removeEventListener('resize', size); return; }
      requestAnimationFrame(frame);
      var dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
      var k = c.width / W; g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'lighter'; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'round';
      if (t > next) { launch(); if (Math.random() < .3) launch(); next = t + 420 + Math.random() * 700; }
      for (var i = rockets.length - 1; i >= 0; i--) {
        var r = rockets[i], ox = r.x, oy = r.y; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 150 * dt;
        g.strokeStyle = '#ffe9b0'; g.lineWidth = 4; g.beginPath(); g.moveTo(ox, oy); g.lineTo(r.x, r.y); g.stroke();
        if (Math.random() < .6) sparks.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 40, vy: 60 + Math.random() * 60, life: 0, max: .35, col: '#ffb84a', w: 2 });
        if (r.y <= r.ty || r.vy > -60) { boom(r); rockets.splice(i, 1); }
      }
      for (var j = sparks.length - 1; j >= 0; j--) {
        var s = sparks[j]; s.life += dt; if (s.life >= s.max) { sparks.splice(j, 1); continue; }
        var px = s.x, py = s.y, drag = Math.pow(.2, dt); s.vx *= drag; s.vy = s.vy * drag + 190 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        var al = 1 - s.life / s.max; g.globalAlpha = al < .25 && Math.random() < .35 ? 0 : al; g.strokeStyle = s.col; g.lineWidth = s.w;
        g.beginPath(); g.moveTo(px, py); g.lineTo(s.x, s.y); g.stroke();
      }
      g.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }
  function mount(wrap, key) { if (L[key] && L[key].fx === 'fireworks') fireworks(wrap); }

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
    'canvas.hbc{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.dbull.hol{-webkit-mask-image:none;mask-image:none}.dbull.hol img{-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 48%,#000 55%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 48%,#000 55%,transparent 100%)}' +
    '@media(prefers-reduced-motion:reduce){svg.hbv .fl,svg.hbv .fw,svg.hbv .fw2,svg.hbv .tr,svg.hbv .sp,svg.hbv .spk,svg.hbv .tk,svg.hbv .eye,svg.hbv .halo{animation:none}svg.hbv .halo{opacity:0}svg.hbv .fw,svg.hbv .fw2{opacity:.9}svg.hbv .tr{opacity:0}}';
  function css() { if (document.getElementById('hbcss')) return; var s = document.createElement('style'); s.id = 'hbcss'; s.textContent = CSS; document.head.appendChild(s); }
  function svg(key) { return L[key] ? L[key].svg() : ''; }
  function apply(el) {
    if (!el) return;
    var q = (location.search.match(/[?&]holiday=([a-z0-9]+)/) || [])[1];
    var key = q ? (L[q] ? q : null) : pick();
    if (!key) return;
    var s = el.querySelector('svg'); if (!s) return;
    css(); el.classList.add('hol', 'hol-' + key); s.classList.add('hbv'); s.innerHTML = svg(key); mount(el, key);
  }
  window.holidayBull = { looks: L, pick: pick, svg: svg, apply: apply, css: css, mount: mount };
})();
