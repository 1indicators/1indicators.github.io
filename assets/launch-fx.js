// Fireworks on each side of the home Website Launch countdown (same look as the holiday bull fireworks).
(function () {
  var sec = document.getElementById('launch');
  if (!sec || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
  var c = document.createElement('canvas'); c.className = 'ln-fx'; c.setAttribute('aria-hidden', 'true'); sec.insertBefore(c, sec.firstChild);
  var g = c.getContext('2d'), W = 0, H = 0, d = 1, rockets = [], sparks = [], last = 0, next = 0, on = false,
    COL = ['#39ff14', '#2ee6a6', '#5fd8ff', '#ffffff', '#ffd84a', '#39ff14'];
  function size() { var r = sec.getBoundingClientRect(); d = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; c.width = Math.max(1, Math.round(W * d)); c.height = Math.max(1, Math.round(H * d)); }
  size(); window.addEventListener('resize', size);
  function zone() { // free space either side of the text
    var half = Math.min(W / 2, W < 700 ? W * .3 : 380), side = Math.random() < .5, lo = side ? 18 : W / 2 + half, hi = side ? W / 2 - half : W - 18;
    if (hi - lo < 30) { lo = side ? 10 : W - 70; hi = lo + 60; }
    return lo + Math.random() * (hi - lo);
  }
  function launch() {
    var s = Math.min(1, H / 520);
    rockets.push({ x: zone(), y: H + 10, vx: (Math.random() - .5) * 30, vy: -(H * 1.25 + Math.random() * H * .3), ty: H * (.12 + Math.random() * .3), col: COL[(Math.random() * COL.length) | 0], s: s });
  }
  function boom(r) {
    var small = W < 700 ? .55 : 1, n = 46 + ((Math.random() * 26) | 0), sp = (220 + Math.random() * 160) * small, two = Math.random() < .45 ? COL[(Math.random() * COL.length) | 0] : r.col, ring = Math.random() < .3;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * 6.2832 + Math.random() * .1, v = ring ? sp : sp * (.35 + Math.random() * .65);
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1 + Math.random() * .6, col: i % 2 ? r.col : two, w: (2.4 + Math.random() * 1.8) * (small < 1 ? .8 : 1) });
    }
    for (var k = 0; k < 12; k++) sparks.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 80, vy: (Math.random() - .5) * 80, life: 0, max: .45, col: '#ffffff', w: 3 });
  }
  function frame(t) {
    if (!on) return;
    requestAnimationFrame(frame);
    var dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter'; g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = 'round';
    if (t > next) { launch(); if (Math.random() < .35) launch(); next = t + 450 + Math.random() * 650; }
    for (var i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i], ox = r.x, oy = r.y; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 150 * dt;
      g.strokeStyle = '#ffe9b0'; g.lineWidth = 3; g.beginPath(); g.moveTo(ox, oy); g.lineTo(r.x, r.y); g.stroke();
      if (Math.random() < .6) sparks.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 30, vy: 50 + Math.random() * 50, life: 0, max: .3, col: '#ffb84a', w: 1.6 });
      if (r.y <= r.ty || r.vy > -60) { boom(r); rockets.splice(i, 1); }
    }
    for (var j = sparks.length - 1; j >= 0; j--) {
      var s = sparks[j]; s.life += dt; if (s.life >= s.max) { sparks.splice(j, 1); continue; }
      var px = s.x, py = s.y, drag = Math.pow(.2, dt); s.vx *= drag; s.vy = s.vy * drag + 170 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      var al = 1 - s.life / s.max; g.globalAlpha = al < .25 && Math.random() < .35 ? 0 : al; g.strokeStyle = s.col; g.lineWidth = s.w;
      g.beginPath(); g.moveTo(px, py); g.lineTo(s.x, s.y); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function start() { if (on) return; on = true; size(); last = performance.now(); requestAnimationFrame(frame); }
  function stop() { on = false; }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { e[0].isIntersecting && !document.hidden ? start() : stop(); }).observe(sec); else start();
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else { var r = sec.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) start(); } });
})();
