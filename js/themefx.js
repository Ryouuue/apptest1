// Ambient effects for the shop UI themes: one fixed canvas behind #app (under modals), started for <html data-ui> and torn down
// completely on every switch. Skipped under reduced motion; ~30 fps, paused while the window is hidden or a modal is open
// (a modal's blurred backdrop would re-blur the whole window for every frame drawn underneath it), DPR capped at 2.
// Colours come from the theme sheet: --fx (space-separated hex list) and --fxa (overall alpha), so colour sets repaint them.
'use strict';
(() => {
  const root = document.documentElement;
  const css = k => getComputedStyle(root).getPropertyValue(k).trim();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.random() * a.length | 0];

  // A full-window canvas at z-index -1: above the body background, below #app's panels and every overlay.
  function stage(draw, fps = 30, dpr = 2) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), st = { W: 0, H: 0 }, gap = 1000 / fps - 1;
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
    document.body.prepend(cv);
    let raf = 0, last = 0;
    const size = () => { const d = Math.min(dpr, devicePixelRatio || 1); st.W = innerWidth; st.H = innerHeight; cv.width = st.W * d; cv.height = st.H * d; g.setTransform(d, 0, 0, d, 0, 0); };
    const loop = t => {
      raf = requestAnimationFrame(loop);
      if (t - last < gap || document.querySelector('#layer .scrim')) return; // slow ambient motion needs few frames; nothing behind a modal
      const dt = Math.min(100, t - last) / 1000; last = t;
      g.clearRect(0, 0, st.W, st.H); draw(g, st.W, st.H, dt, t);
    };
    const vis = () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    size(); addEventListener('resize', size); document.addEventListener('visibilitychange', vis); vis();
    st.stop = () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis); cv.remove(); };
    return st;
  }
  const colours = () => css('--fx').split(/\s+/).filter(Boolean);

  // Graphite: glossy orbs drift behind the panels (a little parallax against the pointer), and cards tilt toward it.
  function graphite() {
    const cs = colours(), a = +css('--fxa') || .3, p = { x: .5, y: .5 };
    const orbs = Array.from({ length: 5 }, (_, i) => ({ r: rand(46, 120), c: cs[i % cs.length], ox: rand(.1, .9), oy: rand(.15, .9), ax: rand(.04, .09), ay: rand(.04, .08), s: rand(.00006, .00012), ph: rand(0, 6.3), z: rand(.4, 1) }));
    const st = stage((g, W, H, dt, t) => {
      g.globalAlpha = a;
      for (const o of orbs) {
        const x = (o.ox + Math.sin(t * o.s + o.ph) * o.ax) * W - (p.x - .5) * 40 * o.z, y = (o.oy + Math.cos(t * o.s * 1.3 + o.ph) * o.ay) * H - (p.y - .5) * 30 * o.z;
        const gr = g.createRadialGradient(x - o.r * .35, y - o.r * .4, o.r * .05, x, y, o.r);
        gr.addColorStop(0, '#fff'); gr.addColorStop(.35, o.c); gr.addColorStop(1, 'rgba(0,0,0,.35)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, o.r, 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
    });
    // Magnetic tilt: the card under the pointer leans toward it; CSS (.fx-tilt in graphite.css) draws the sheen at --mx/--my.
    const SEL = '.stat,.card,.nf-card,.deck,.gcard,.shp-card,.ach,.medal,.lk-slot';
    let el = null, ev = null, raf = 0;
    const reset = () => { if (!el) return; el.classList.remove('fx-tilt'); for (const k of ['--rx', '--ry', '--mx', '--my']) el.style.removeProperty(k); el = null; };
    const apply = () => {
      raf = 0; p.x = ev.clientX / innerWidth; p.y = ev.clientY / innerHeight;
      const t = ev.target.closest?.(SEL), ok = t && t.closest('#app') && t.offsetWidth < 560; // big panels full of inputs stay still
      if (t !== el) { reset(); if (!ok) return; el = t; el.classList.add('fx-tilt'); }
      if (!el) return;
      const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height, k = 7 * Math.min(1, 240 / Math.max(r.width, r.height));
      el.style.setProperty('--rx', ((.5 - y) * k).toFixed(2) + 'deg'); el.style.setProperty('--ry', ((x - .5) * k).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    };
    const move = e => { ev = e; raf ||= requestAnimationFrame(apply); };
    document.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerleave', reset); addEventListener('blur', reset);
    return () => { st.stop(); cancelAnimationFrame(raf); reset(); document.removeEventListener('pointermove', move); root.removeEventListener('pointerleave', reset); removeEventListener('blur', reset); };
  }

  // Summit: a soft moon whose outline slowly morphs while it drifts lazily around its own patch of sky (top right).
  // It used to chase the pointer across every page; redrawing a large glowing disc that often cost slower PCs real frames.
  function summit() {
    const [c0, c1, c2] = colours(), a = +css('--fxa') || .85;
    const st = stage((g, W, H, dt, t) => {
      const mx = W * (.74 + .035 * Math.sin(t * .00011)), my = H * (.3 + .03 * Math.sin(t * .00017 + 1.3));
      const R = Math.min(W, H) * .2, halo = g.createRadialGradient(mx, my, R * .6, mx, my, R * 2.6);
      halo.addColorStop(0, c1 + '55'); halo.addColorStop(1, c1 + '00');
      g.globalAlpha = a; g.fillStyle = halo; g.fillRect(mx - R * 2.6, my - R * 2.6, R * 5.2, R * 5.2);
      g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const th = i / 48 * 6.283, r = R * (1 + .06 * Math.sin(3 * th + t * .0004) + .04 * Math.sin(5 * th - t * .00055) + .03 * Math.sin(2 * th + t * .0003));
        g[i ? 'lineTo' : 'moveTo'](mx + Math.cos(th) * r, my + Math.sin(th) * r);
      }
      const body = g.createRadialGradient(mx - R * .35, my - R * .4, R * .1, mx, my, R * 1.1);
      body.addColorStop(0, c0); body.addColorStop(.55, c1); body.addColorStop(1, c2);
      g.fillStyle = body; g.globalAlpha = a * .9; g.fill(); g.globalAlpha = 1;
    }, 15, 1); // a soft glow needs neither 30 fps nor retina pixels
    return st.stop;
  }

  // Lime: colour bubbles float up behind the panels; a real click on empty background pops the nearest one.
  function lime() {
    const cs = colours(), a = +css('--fxa') || .85, bits = [];
    const spawn = (W, H, b = {}) => Object.assign(b, { x: rand(0, W), y: H + rand(20, H * .6), r: rand(9, 30), v: rand(14, 34), ph: rand(0, 6.3), c: pick(cs) });
    let bubbles = [];
    const st = stage((g, W, H, dt, t) => {
      if (!bubbles.length) bubbles = Array.from({ length: Math.min(14, Math.round(W / 110)) }, () => spawn(W, H));
      for (const b of bubbles) {
        b.y -= b.v * dt; b.x += Math.sin(t * .0008 + b.ph) * 10 * dt;
        if (b.y < -b.r * 2) spawn(W, H, b);
        g.globalAlpha = a * .28; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fill();
        g.globalAlpha = a * .75; g.strokeStyle = b.c; g.lineWidth = 1.5; g.stroke();
        g.globalAlpha = a * .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x - b.r * .38, b.y - b.r * .38, b.r * .16, 0, 6.283); g.fill();
      }
      for (let i = bits.length; i--;) {
        const p = bits[i]; p.life -= dt;
        if (p.life <= 0) { bits.splice(i, 1); continue; }
        const k = p.life / p.max;
        g.globalAlpha = a * k; g.fillStyle = g.strokeStyle = p.c;
        if (p.ring) { g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r * (1.7 - k * .7), 0, 6.283); g.stroke(); }
        else { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; g.beginPath(); g.arc(p.x, p.y, 2.2 * k + .6, 0, 6.283); g.fill(); }
      }
      g.globalAlpha = 1;
    });
    // Empty background only: no control under the pointer and nothing painted between it and #app (cards, rail, overlays all are).
    const BUSY = 'button,a,input,textarea,select,label,summary,[contenteditable],[tabindex]:not(#page),[data-act]';
    const empty = el => {
      if (!el.closest('#app') || el.closest(BUSY)) return false;
      for (; el.id !== 'app'; el = el.parentElement) { const s = getComputedStyle(el); if (s.backgroundImage !== 'none' || s.backgroundColor !== 'rgba(0, 0, 0, 0)') return false; }
      return true;
    };
    const click = e => {
      if (!e.isTrusted || e.button !== 0 || e.defaultPrevented || !bubbles.length || !empty(e.target)) return;
      let best = null, d = Infinity;
      for (const b of bubbles) { const q = Math.hypot(b.x - e.clientX, b.y - e.clientY); if (q < d && b.y < st.H + b.r) { d = q; best = b; } }
      if (!best) return;
      bits.push({ x: best.x, y: best.y, r: best.r, c: best.c, ring: 1, life: .35, max: .35 });
      for (let i = 0; i < 10; i++) { const an = i / 10 * 6.283 + rand(0, .5), sp = rand(90, 170); bits.push({ x: best.x, y: best.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, c: best.c, life: .5, max: .5 }); }
      spawn(st.W, st.H, best); sfx.pick();
    };
    document.addEventListener('click', click);
    return () => { st.stop(); document.removeEventListener('click', click); };
  }

  const FX = { graphite, summit, lime }; // Ember Glide has no sparks: its motion is all CSS
  let stop = null;
  const start = () => {
    stop?.(); stop = null;
    const f = FX[root.dataset.ui];
    if (f && !reduced()) stop = f();
  };
  // data-theme too: a colour set change re-reads --fx.
  new MutationObserver(start).observe(root, { attributes: true, attributeFilter: ['data-ui', 'data-theme'] });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', start);
  start();
})();
