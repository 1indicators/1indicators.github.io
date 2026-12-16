// Home trades (J 2:46am ET 16 Dec): the Real trades strip swipes by finger (and still drifts on its own),
// tap any trade or A+ card to see the chart big, swipe or use the arrows to go through them.
(function () {
  // ---------- lightbox
  var lb, img, cap, set = [], at = 0;
  function build() {
    lb = document.createElement('div'); lb.className = 'tlb'; lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Trade chart');
    lb.innerHTML = '<button type="button" class="tlb-x" aria-label="Close">×</button><button type="button" class="tlb-n tlb-p" aria-label="Previous">‹</button><figure><img alt=""><figcaption></figcaption></figure><button type="button" class="tlb-n tlb-f" aria-label="Next">›</button>';
    document.body.appendChild(lb); img = lb.querySelector('img'); cap = lb.querySelector('figcaption');
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.closest('.tlb-x')) shut(); else if (e.target.closest('.tlb-p')) show(at - 1); else if (e.target.closest('.tlb-f')) show(at + 1); });
    document.addEventListener('keydown', function (e) { if (lb.hidden) return; if (e.key === 'Escape') shut(); if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    var x0 = null, y0 = 0;
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(at + (dx < 0 ? 1 : -1)); else if (dy > 90) shut(); }, { passive: true });
  }
  function show(n) { at = (n + set.length) % set.length; var f = set[at]; img.src = f.src; img.alt = f.alt; cap.innerHTML = f.cap + (set.length > 1 ? '<small>' + (at + 1) + ' / ' + set.length + '</small>' : ''); lb.classList.toggle('one', set.length < 2); }
  function open(figs, n) { if (!lb) build(); set = figs.map(function (f) { var i = f.querySelector('img'), c = f.querySelector('figcaption'); return { src: i.currentSrc || i.src, alt: i.alt, cap: c ? c.innerHTML : '' }; });
    show(n); lb.hidden = false; document.documentElement.classList.add('tlb-on'); lb.querySelector('.tlb-x').focus(); }
  function shut() { lb.hidden = true; document.documentElement.classList.remove('tlb-on'); }
  window.tradeLightbox = open;

  // ---------- Real trades strip: native sideways scroll (finger swipe) + a slow drift that loops
  var row = document.querySelector('.wins-mq'), track = row && row.querySelector('.wq-t');
  if (row && track) {
    row.classList.add('wq-js');
    var real = [].slice.call(track.querySelectorAll('.wn:not([aria-hidden])')), all = [].slice.call(track.querySelectorAll('.wn'));
    var hold = 0, still = matchMedia('(prefers-reduced-motion: reduce)').matches, seen = true, acc = 0, last = 0;
    var pause = function (ms) { hold = Date.now() + ms; };
    ['touchstart', 'touchmove', 'wheel', 'pointerdown'].forEach(function (ev) { row.addEventListener(ev, function () { pause(3500); }, { passive: true }); });
    row.addEventListener('mouseenter', function () { pause(1e9); }); row.addEventListener('mouseleave', function () { pause(300); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(row);
    var half = function () { return track.scrollWidth / 2 + 8; };
    var wrap = function () { var h = half(); if (row.scrollLeft >= h) row.scrollLeft -= h; else if (row.scrollLeft <= 0 && Date.now() < hold) row.scrollLeft += h; };
    row.addEventListener('scroll', wrap, { passive: true });
    var tick = function (t) { var dt = Math.min(50, t - (last || t)); last = t;
      if (!still && seen && !document.hidden && Date.now() > hold && (!lb || lb.hidden)) { acc += dt * 0.03; var px = Math.floor(acc); if (px) { acc -= px; row.scrollLeft += px; } }
      requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    all.forEach(function (f, k) { f.addEventListener('click', function () { open(real, k % real.length); }); });
  }

  // ---------- A+ deck: swipe to go through, tap the front card to enlarge (index.html's own script exposes aplusGo)
  var deck = document.querySelector('#aplus .apc-deck');
  if (deck) {
    var figs = [].slice.call(deck.querySelectorAll('figure')), sx = null, sy = 0, moved = false;
    deck.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; }, { passive: true });
    deck.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) && window.aplusGo) { moved = true; window.aplusGo(dx < 0 ? 1 : -1, true); } }, { passive: true });
    figs.forEach(function (f, k) { f.onclick = function () { if (moved) { moved = false; return; } if (window.aplusAt && window.aplusAt() !== k) window.aplusGo(k); else open(figs, k); }; });
  }
})();
