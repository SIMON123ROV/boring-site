// Boring site behaviour for the Webflow pages (loaded by the small registered script in Webflow).
// - episode pages: shot by shot with hard wipes (click, swipe, arrow keys, or on their own)
// - after a ship's jump: the page opens inside lightspeed and drops out into the painting
// - contact: sending the transmission fires the courier's jump
// - Esc goes back to the fleet
(function () {
  var d = document, html = d.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var frame = d.querySelector('.lb-frame');

  /* ---------- lightspeed streaks (2D) ---------- */
  // stars as points around the centre; a jump stretches each into a line pointing away from the centre,
  // a drop-out shortens the lines back to points. Same grammar as the 3D jump on the fleet.
  function streaks(host, mode, dur, done) {
    var c = d.createElement('canvas'), x = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
    c.className = 'ls-canvas'; host.appendChild(c);
    var W, H, S = [], N = 420;
    function size() {var r = host.getBoundingClientRect(); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0)}
    size();
    for (var i = 0; i < N; i++) {var a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), .6) * .95 + .04; S.push({a: a, r: r, b: .35 + Math.random() * .65, w: Math.random() < .12 ? 1.6 : 1})}
    var t0 = performance.now();
    function ease(t) {return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2}
    function frameDraw(now) {
      var t = Math.min(1, (now - t0) / dur), cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
      // stretch: 0 = points, 1 = long lines
      var k = mode === 'in' ? ease(Math.min(1, t / .8)) : 1 - ease(Math.min(1, t / .75));
      var tunnel = mode === 'in' ? Math.max(0, (t - .7) / .3) : Math.max(0, 1 - t / .3);
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
      if (tunnel > 0) { // the grey-blue tunnel glow
        var g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, 'rgba(150,170,205,' + (.55 * tunnel) + ')'); g.addColorStop(.35, 'rgba(70,92,130,' + (.5 * tunnel) + ')'); g.addColorStop(1, 'rgba(8,12,22,' + (.9 * tunnel) + ')');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
      x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (var i = 0; i < S.length; i++) {
        var s = S[i], r0 = s.r * R, len = k * (40 + s.r * R * 1.6), ca = Math.cos(s.a), sa = Math.sin(s.a);
        var r1 = r0 + len;
        x.strokeStyle = 'rgba(' + (210 + 45 * s.b | 0) + ',' + (225 + 30 * s.b | 0) + ',255,' + (.35 + .65 * s.b) + ')';
        x.lineWidth = s.w * (1 + k * .6);
        x.beginPath(); x.moveTo(cx + ca * r0, cy + sa * r0); x.lineTo(cx + ca * r1 + .01, cy + sa * r1); x.stroke();
      }
      if (t < 1) requestAnimationFrame(frameDraw); else done && done(c);
    }
    requestAnimationFrame(frameDraw);
    return c;
  }

  /* ---------- arriving from a jump ---------- */
  var jumped = html.classList.contains('bj');
  if (jumped) {
    try {sessionStorage.removeItem('boring-jump')} catch (e) {}
    var host = frame || d.body;
    if (reduce) {html.classList.remove('bj')} else {
      var ov = d.createElement('div'); ov.className = 'ls-over'; host.appendChild(ov);
      html.classList.remove('bj');
      streaks(ov, 'out', 900, function () {ov.classList.add('gone'); setTimeout(function () {ov.remove()}, 400)});
    }
  }

  /* ---------- episode shots with wipes ---------- */
  var S = frame ? [].slice.call(frame.querySelectorAll('.shot')) : [];
  if (S.length > 1) {
    var i = 0, t;
    var go = function (n) {
      n = Math.max(0, Math.min(S.length - 1, n));
      S.forEach(function (x, j) {x.classList.toggle('is-on', j > 0 && j <= n)});
      i = n; clearTimeout(t);
      if (!reduce && i < S.length - 1) t = setTimeout(function () {go(i + 1)}, 7000);
    };
    frame.addEventListener('click', function (e) {if (e.target.closest('a,input,textarea,button,form')) return; go(e.clientX < innerWidth * .25 ? i - 1 : i + 1)});
    var x0 = null;
    frame.addEventListener('touchstart', function (e) {x0 = e.touches[0].clientX}, {passive: true});
    frame.addEventListener('touchend', function (e) {if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? i + 1 : i - 1); x0 = null});
    d.addEventListener('keydown', function (e) {if (e.key === 'ArrowRight' || e.key === ' ') {e.preventDefault(); go(i + 1)} else if (e.key === 'ArrowLeft') go(i - 1)});
    setTimeout(function () {go(0)}, jumped ? 900 : 0);
  }

  /* ---------- contact: the courier carries the message ---------- */
  var form = d.querySelector('.tx form');
  if (form && frame) {
    form.addEventListener('submit', function () {
      if (!form.checkValidity || form.checkValidity()) {
        var wait = setInterval(function () { // Webflow shows .w-form-done once the message is accepted
          var ok = d.querySelector('.tx .w-form-done'), bad = d.querySelector('.tx .w-form-fail');
          if (bad && getComputedStyle(bad).display !== 'none') {clearInterval(wait); return}
          if (!ok || getComputedStyle(ok).display === 'none') return;
          clearInterval(wait); if (reduce) return;
          var ov = d.createElement('div'); ov.className = 'ls-over is-send'; frame.appendChild(ov);
          streaks(ov, 'in', 1500, function (c) {
            frame.classList.add('is-sent'); setTimeout(function () {c.remove(); streaks(ov, 'out', 900, function () {ov.classList.add('gone'); setTimeout(function () {ov.remove()}, 400)})}, 350);
          });
        }, 120);
        setTimeout(function () {clearInterval(wait)}, 20000);
      }
    });
  }

  /* ---------- Esc: back to the fleet ---------- */
  if (!d.getElementById('boring-stage')) d.addEventListener('keydown', function (e) {
    var a = d.activeElement; if (e.key === 'Escape' && !(a && /INPUT|TEXTAREA/.test(a.tagName))) location.href = '/';
  });
})();
