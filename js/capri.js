// Capri, the in-app companion (shop item "mate-capri"). She lives only inside the Tempo window: a layer over the app,
// drawn from her own sprite sheets (assets/capri, built by tools/build_capri_assets.py). She idles, blinks, walks the
// player bar, dances when music plays, perches on the bar during focus (or pulls up her chair), lies down when bored,
// sleeps when you are away, and can be poked, patted, carried and thrown. She talks through her own bubble; her mind
// (capri-mind.js) is offline and sealed: it sees only the app's own data and acts only through the app's own functions.
// No network, no desktop bridge, no files.
'use strict';
(() => {
  const BASE = 'assets/capri/';
  // From assets/capri/capri.json: [frame w, frame h, frames, grid columns, fps, anchor x, anchor y] in sheet pixels.
  // The anchor is where her feet (or her seat) touch.
  const SH = {
    idle: [70, 230, 60, 58, 20, 36.6, 218.4], idle_blink: [70, 230, 8, 8, 20, 36.6, 218.4], idle_mouth: [70, 230, 5, 5, 14, 36.6, 218.4],
    walk: [144, 230, 12, 12, 14, 85.2, 218.4], dance: [144, 230, 16, 16, 12, 85.2, 218.4], arrive: [144, 230, 14, 14, 18, 85.2, 218.4],
    leave: [144, 230, 12, 12, 18, 85.2, 218.4], dangle: [144, 230, 24, 24, 16, 85.2, 180], grin: [144, 230, 16, 16, 14, 85.2, 218.4],
    glitch: [144, 230, 10, 10, 18, 85.2, 218.4], sleep: [144, 230, 16, 16, 8, 85.2, 214.8], wake: [144, 230, 13, 13, 15, 85.2, 218.4],
    click: [86, 86, 20, 20, 30, 43.2, 43.2],
    perch: [118, 230, 60, 34, 20, 54.6, 157.2], perch_blink: [118, 230, 8, 8, 20, 54.6, 157.2], perch_talk: [118, 230, 60, 34, 20, 54.6, 157.2],
    perch_music: [118, 230, 60, 34, 20, 54.6, 157.2], perch_arrive: [173, 230, 14, 14, 18, 82.2, 157.2], perch_leave: [173, 230, 12, 12, 18, 82.2, 157.2],
    perch_glitch: [173, 230, 10, 10, 18, 82.2, 157.2],
    laydown: [223, 150, 60, 18, 20, 125.4, 146.4], laydown_blink: [223, 150, 8, 8, 20, 125.4, 146.4], laydown_talk: [223, 150, 60, 18, 20, 125.4, 146.4],
    laydown_sleep: [223, 150, 60, 18, 12, 125.4, 146.4], laydown_glitch: [264, 150, 10, 10, 18, 145.8, 146.4], laydown_leave: [264, 150, 12, 12, 18, 145.8, 146.4],
  };
  const FX = { 'intro-peek': 1460, 'intro-up-close': 1750, heart: 3465, 'chair-in': 1188, 'chair-out': 1122, closeup: 3564 };
  const CHAIR = [182, 225]; // chair emote frame, in its own pixels
  // Where she can be grabbed, relative to her feet (or seat), in sheet pixels: [left, top, width, height].
  const HIT = { stand: [-30, -205, 60, 205], perch: [-48, -135, 100, 190], lay: [-118, -120, 210, 120], held: [-36, -170, 72, 200], chair: [-55, -150, 110, 150] };
  const TINTS = [['night', 'Night City', '#ff1f5a', '#00e88a'], ['bubblegum', 'Bubblegum', '#ff7ac6', '#7df9ff'], ['cyan', 'Cyber Cyan', '#00d8ff', '#ff2bd6'], ['royal', 'Royal', '#8a2be2', '#ffd54a'], ['toxic', 'Toxic', '#7cff00', '#ff2e63']];
  const STICKERS = ['star', 'heart', 'sparkles', 'ribbon', 'strawberry', 'blossom', 'moon', 'mushroom', 'bomb'];
  // She is motion the user chose, so her own "Calm motion" switch rules her, not Windows' reduce-animation flag
  // (tuned Windows builds turn that on for every app).
  const G = 2600, still = () => !!S.capri?.calm;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const M = window.CapriMind;

  // ----- her saved state (inside the user's Tempo data, nowhere else) -----
  const D = () => {
    const c = (S.capri ||= {});
    c.mem ||= []; c.diary ||= {}; c.stickers ||= {}; c.lang ||= 'auto'; c.tint ||= 'night'; c.check ||= 'sometimes'; c.study ||= 'perch';
    if (c.voice == null) c.voice = true; if (c.intro == null) c.intro = true; if (c.dance == null) c.dance = true;
    c.pats ||= 0; c.checks ||= 0; c.mood ??= 70;
    const t = today(); if (c.day?.d !== t) c.day = { d: t, quiz: 0, ok: 0, pats: 0 };
    return c;
  };
  const lang = () => (D().lang === 'auto' ? D().lastLang || 'en' : D().lang);
  const ln = (k, v = {}) => M.line(k, lang(), { n: D().nick || S.profile?.name || 'choom', ...v });
  const write = (k, v) => { // her diary: at most 14 lines a day, 45 days kept
    const d = D(), t = today(), day = (d.diary[t] ||= []);
    if (day.length < 14) day.push(ln(k, v));
    const ks = Object.keys(d.diary).sort(); while (ks.length > 45) delete d.diary[ks.shift()];
    save();
  };

  // ----- DOM -----
  let root = null, me, spr, over, hit, say, tail, pill, chairEl = null;
  let SC = .8, x = 0, y = 0, vx = 0, vy = 0, dir = -1, free = false, mode = 'off', modeT = 0, next = 3, target = 0, pose = 'stand', anim = null, ov = null, talking = 0, asleep = false;
  let raf = 0, last = 0, lastInput = Date.now(), talkUntil = 0, chatAt = 0, pending = null, typer = 0, inputOpen = false;
  const on = () => !!root;
  const scale = () => (innerHeight < 720 ? .66 : innerHeight > 1000 ? .9 : .8);
  // Where she stands: the player bar when it sits low in the window, else a bottom dock (Sticker Pop puts the player up top
  // and the navigation in a dock), else the window floor. Fixed elements have no offsetParent, so boxes are measured instead.
  const box = el => { const r = el?.getBoundingClientRect(); return r && r.width && r.height ? r : null; };
  function ground() {
    const pl = box($('#player')), dock = box($('#side'));
    if (pl && pl.top > innerHeight / 2) return [pl.top + 2, pl.left + 40, pl.right - 40];
    if (dock && dock.top > innerHeight / 2 && dock.width < innerWidth * .9) return [dock.top + 2, dock.left + 40, dock.right - 40];
    return [innerHeight - 8, Math.max(40, ($('#page')?.getBoundingClientRect().left || 0) + 50), innerWidth - 50];
  }
  const floorY = () => ground()[0];
  const bounds = () => ground().slice(1);
  // Her perch: the top edge of the player bar, in the gap between the music controls and the timer.
  function perchSpot() {
    const p = $('#player'), c = $('#player .ctl'), t = $('#player .tmr');
    const pr = box(p); if (!pr || !c || !t || pr.top < 150 * SC) return null; // a player bar at the top leaves no room to sit on it
    const a = c.getBoundingClientRect(), b = t.getBoundingClientRect();
    return [Math.round((a.right + b.left) / 2 + 24), pr.top + 4]; // a little right of centre: her hair would cover the next button
  }

  function mount() {
    if (root) return;
    SC = scale();
    root = document.createElement('div'); root.id = 'capri';
    root.innerHTML = `<div class="cp-me" data-tint="${D().tint}"><div class="cp-spr"></div><div class="cp-over"></div>
      <div class="cp-hit" tabindex="0" role="button" aria-label="Capri. Enter to talk, Shift F10 for her menu. Drag to carry her."></div></div>
      <div class="cp-say" role="log" aria-live="polite"><i class="cp-frame"></i><div class="you"></div><div class="her"></div></div><i class="cp-tail"></i>
      <button class="cp-pill" type="button" aria-label="Type to Capri"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg><span>${lang() === 'id' ? 'KETIK' : 'TYPE'}</span></button>`;
    document.body.append(root);
    [me, spr, over, hit, say, tail, pill] = ['.cp-me', '.cp-spr', '.cp-over', '.cp-hit', '.cp-say', '.cp-tail', '.cp-pill'].map(s => $(s, root));
    bindPointer();
    pill.onclick = () => openInput();
    say.addEventListener('pointerenter', () => (talkUntil = Infinity));
    say.addEventListener('pointerleave', () => { if (!inputOpen) talkUntil = performance.now() + 2500; });
    const [lo, hi] = bounds(); x = clamp(innerWidth - 150, lo, hi); y = floorY(); dir = -1;
    me.style.visibility = 'hidden';
    last = performance.now(); raf = requestAnimationFrame(tick);
  }
  function unmount() {
    cancelAnimationFrame(raf); raf = 0; clearInterval(typer); root?.remove(); root = null; mode = 'off'; chairEl = null; pending = null; inputOpen = false;
    $$('.cp-scene,.cp-click').forEach(e => e.remove());
  }

  // ----- sprite engine: one sheet animation plus an optional overlay (her mouth) -----
  function play(name, loop = true, end) { anim = { name, t0: performance.now(), loop, end }; paint(name); }
  function paint(name, el = spr) {
    const [w, h, n, cols, , ax, ay] = SH[name], rows = Math.ceil(n / cols);
    el.style.width = w * SC + 'px'; el.style.height = h * SC + 'px'; el.style.left = -ax * SC + 'px'; el.style.top = -ay * SC + 'px';
    el.style.transformOrigin = `${ax * SC}px 50%`;
    el.style.backgroundImage = `url(${BASE}sprites/${name}.webp)`; el.style.backgroundSize = `${cols * w * SC}px ${rows * h * SC}px`;
  }
  function frame(el, name, i) { const [w, h, , cols] = SH[name]; el.style.backgroundPosition = `${-(i % cols) * w * SC}px ${-Math.floor(i / cols) * h * SC}px`; }
  function drawAnim(now) {
    if (!anim) return;
    const a = anim, [, , n, , fps] = SH[a.name];
    let f = Math.floor((now - a.t0) * fps / 1000);
    if (!a.loop && f >= n) { f = n - 1; const e = a.end; a.end = null; if (e) { e(); if (anim !== a) return drawAnim(now); } }
    frame(spr, a.name, still() && a.loop ? 0 : f % n);
    // the mouth moves while she talks standing; perch and lying have their own talking sheets
    const mouth = talking > now && a.name === 'idle';
    over.style.display = mouth ? '' : 'none';
    if (mouth) { if (ov !== 'idle_mouth') { paint('idle_mouth', over); ov = 'idle_mouth'; } frame(over, 'idle_mouth', Math.floor(now / 70) % 5); }
  }
  const music = () => (spState.connected ? spState.playing : typeof useSys === 'function' && useSys() ? sysMedia.playing : noise.on);
  const base = () => (pose === 'perch' ? (talking > performance.now() ? 'perch_talk' : music() ? 'perch_music' : 'perch')
    : pose === 'lay' ? (asleep ? 'laydown_sleep' : talking > performance.now() ? 'laydown_talk' : 'laydown') : asleep ? 'sleep' : 'idle');

  // ----- modes -----
  function setMode(m, opt = {}) {
    mode = m; modeT = 0; me.classList.toggle('held', m === 'held');
    if (m === 'idle') { if (opt.pose) pose = opt.pose; if (pose === 'held' || pose === 'chair') pose = 'stand'; next = rnd(3, 8); play(base()); }
    if (m === 'walk') { pose = 'stand'; play('walk'); }
    if (m === 'dance') { pose = 'stand'; asleep = false; free = !!opt.free; next = rnd(9, 16); play('dance'); }
    if (m === 'held' || m === 'air') { pose = 'held'; asleep = false; if (anim?.name !== 'dangle') play('dangle'); }
    hitbox();
    if (m === 'idle' && danceQ) setTimeout(danceNow); // a dance asked for mid-animation (after this idle's own follow-up runs)
  }
  const once = (name, then) => { mode = 'busy'; modeT = 0; play(name, false, then); hitbox(); };
  function hitbox() {
    if (!hit) return;
    const [l, t, w, h] = HIT[pose] || HIT.stand;
    Object.assign(hit.style, { left: l * SC + 'px', top: t * SC + 'px', width: w * SC + 'px', height: h * SC + 'px' });
  }
  function arrive(px, py, p = 'stand', then) {
    x = px; y = py; pose = p; asleep = false; me.style.visibility = ''; tilt = tiltTo = 0; place();
    once(p === 'perch' ? 'perch_arrive' : 'arrive', () => { setMode('idle', { pose: p }); then?.(); });
  }
  // Glitch out from wherever she is (lying, sitting or standing), then do something.
  function vanish(then) {
    if (chairEl) return chairOut(then);
    once(pose === 'perch' ? 'perch_leave' : pose === 'lay' ? 'laydown_leave' : 'leave', () => { me.style.visibility = 'hidden'; then?.(); });
  }
  function blink() {
    const b = { stand: 'idle_blink', perch: 'perch_blink', lay: 'laydown_blink' }[pose];
    if (b && !asleep && talking < performance.now()) once(b, () => setMode('idle'));
  }

  // ----- the loop -----
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (mode !== 'air' && document.querySelector('#layer .scrim')) return; // she holds still behind a modal: its blurred backdrop would redo the blur every frame she moves
    modeT += dt;
    const [fl, lo, hi] = ground();
    if (mode === 'air') {
      vy += G * dt; vx *= 1 - .3 * dt; x += vx * dt; y += vy * dt;
      tiltTo = still() ? 0 : clamp(vx * .02, -40, 40); pivot = 100 * SC; // tumbles around her middle
      if (x < lo || x > hi) { x = clamp(x, lo, hi); vx = -vx * .45; }
      if (y < 40) { y = 40; vy = Math.abs(vy) * .3; }
      if (y > fl) { const hard = vy > 1500 || Math.abs(vx) > 900; y = fl; vx = vy = 0; landed(hard); }
    } else if (mode === 'walk') {
      x += dir * 62 * SC * dt;
      if ((dir > 0 && x >= target) || (dir < 0 && x <= target) || x <= lo || x >= hi) { x = clamp(x, lo, hi); setMode('idle'); }
    } else if (mode !== 'held') {
      if (pose === 'perch') { const p = perchSpot(); if (p) [x, y] = p; else if (mode === 'idle') { setMode('idle', { pose: 'stand' }); y = fl; } }
      else if (!chairEl) y = fl;
      if (pose !== 'perch' && !chairEl) x = clamp(x, lo, hi);
      if (mode === 'idle' || mode === 'dance') think();
    }
    if (mode === 'idle' && anim?.loop && anim.name !== base()) play(base());
    if (mode === 'held' || mode === 'air' || tilt) { // the tilt eases toward its target; held, it settles back to hanging straight once the pointer stops
      if (mode === 'held') tiltTo *= Math.pow(.004, dt);
      if (mode !== 'held' && mode !== 'air') tiltTo = 0;
      tilt += (tiltTo - tilt) * Math.min(1, dt * 12);
      if (Math.abs(tilt) < .05 && Math.abs(tiltTo) < .05) tilt = tiltTo = 0;
    }
    drawAnim(now); place(); bubble(now);
  }
  // What she does next when nothing is happening.
  function think() {
    const away = (Date.now() - lastInput) / 1000;
    if (mode === 'dance' && (modeT > next || (!music() && !free))) return setMode('idle'); // asked to dance: she finishes it even with no music
    if (modeT < next || pending || inputOpen || chairEl || mode !== 'idle') return;
    next = rnd(4, 9); modeT = 0;
    if (!asleep && away > 300 && pose !== 'perch') { asleep = true; talk(ln('sleepy'), 3000); return play(base()); }
    if (asleep) return;
    if (pose === 'perch') return Math.random() < .5 && blink();
    if (pose === 'lay') { if (away < 60 && Math.random() < .35) vanish(() => arrive(x, floorY())); else blink(); return; }
    const r = Math.random();
    if (music() && D().dance && r < .55) { setMode('dance'); if (Math.random() < .3) talk(ln('musicOn'), 2500); return; }
    if (!still() && r < .4) { const [lo, hi] = bounds(); dir = Math.random() < .5 ? -1 : 1; target = clamp(x + dir * rnd(80, 360), lo, hi); me.classList.toggle('flip', dir > 0); return setMode('walk'); }
    if (r < .5) return once('grin', () => setMode('idle'));
    if (r < .57 && away > 90) { pose = 'lay'; return once('laydown_glitch', () => setMode('idle', { pose: 'lay' })); }
    if (r < .63) return once('glitch', () => setMode('idle'));
    if (r < .78) { dir = -dir; me.classList.toggle('flip', dir > 0); }
    blink();
  }
  // Her tilt lives inside the same transform as her position, turning around a pivot above her feet (her hair while carried).
  // (The separate CSS rotate property spun her around the window's corner, flinging her off the pointer.)
  let lx = NaN, ly = NaN, lt = NaN, tilt = 0, tiltTo = 0, pivot = 0;
  function place() {
    if (x === lx && y === ly && tilt === lt) return; lx = x; ly = y; lt = tilt;
    me.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (tilt ? ` translateY(${(-pivot).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) translateY(${pivot.toFixed(1)}px)` : '');
    if (chairEl) chairEl.style.transform = `translate(${(x - CHAIR[0] * SC * .39).toFixed(1)}px,${(y - CHAIR[1] * SC * .78).toFixed(1)}px)`;
  }
  function landed(hard) {
    tilt = tiltTo = 0; asleep = false;
    once('glitch', () => setMode('idle', { pose: 'stand' }));
    clickFx(x, y - 10); talk(ln(hard ? 'tossed' : 'land'), 2600); D().mood = clamp(D().mood - (hard ? 4 : 1), 0, 100);
  }

  // ----- talking -----
  // Her line types itself out (with her mouth moving), then stays a while; "you" is the user's line above it.
  function talk(text, ms, you = '') {
    if (!on() || !text) return;
    const yo = $('.you', say), her = $('.her', say);
    yo.textContent = you ? `> ${lang() === 'id' ? 'kamu' : 'you'}: ${you}` : ''; yo.hidden = !you;
    her.innerHTML = '<b>CAPRI: </b><span></span><i class="caret" aria-hidden="true"></i>';
    const span = her.querySelector('span'), per = still() ? 0 : 18, total = text.length * per;
    clearInterval(typer); say.classList.add('on');
    if (!per) span.textContent = text;
    else { let i = 0; typer = setInterval(() => { i = Math.min(text.length, i + 2); span.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typer); }, per * 2); }
    talking = performance.now() + Math.min(4000, total + 200);
    talkUntil = inputOpen ? Infinity : performance.now() + total + (ms || 2600 + text.length * 45);
    say.setAttribute('aria-label', 'Capri says: ' + text);
  }
  function bubble(now) {
    const h = (pose === 'lay' ? 120 : pose === 'perch' ? 140 : 205) * SC;
    const px = pose === 'lay' ? 100 : pose === 'perch' ? 52 : 24, py = pose === 'lay' ? .45 : .55;
    pill.style.transform = `translate(${(x + px * SC).toFixed(1)}px,${(y - h * py).toFixed(1)}px)`;
    if (!say.classList.contains('on')) return;
    if (now > talkUntil && !inputOpen) { say.classList.remove('on'); return; }
    const bw = say.offsetWidth, bh = say.offsetHeight, bx = clamp(x - bw / 2, 8, innerWidth - bw - 8), by = Math.max(8, y - h - bh - 18);
    say.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
    tail.style.transform = `translate(${clamp(x - 7, bx + 14, bx + bw - 28).toFixed(1)}px,${(by + bh - 8).toFixed(1)}px) rotate(45deg)`;
  }
  function openInput() {
    if (!on()) return;
    inputOpen = true; talkUntil = Infinity;
    if (!say.classList.contains('on')) talk(pending ? pending.q : M.line('hey', lang()), 0);
    let f = $('form', say);
    if (!f) {
      const id = lang() === 'id';
      f = document.createElement('form');
      f.innerHTML = `<label class="sr" for="cpIn">${id ? 'Ketik ke Capri' : 'Type to Capri'}</label><input id="cpIn" maxlength="200" autocomplete="off" placeholder="${id ? 'tugas apa · fokus 25 · kuis aku' : 'what’s due · focus 25 · quiz me'}"><button type="submit">${id ? 'Kirim' : 'Send'}</button>`;
      say.append(f);
      const inp = $('input', f);
      f.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ''; ask(v); };
      inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { closeInput(); hit.focus(); } }; // app shortcuts stay out of her box
      inp.addEventListener('blur', () => setTimeout(() => { if (inputOpen && !say.contains(document.activeElement)) closeInput(); }, 200));
    }
    $('input', f).focus();
  }
  function closeInput() { inputOpen = false; $('form', say)?.remove(); talkUntil = performance.now() + 2500; }

  // ----- her mind: the app's own data in, words and one in-app action out -----
  function ctx() {
    const t = S.timer || {}, st = stats();
    return { lang: D().lang, lastLang: D().lastLang, name: S.profile?.name, nick: D().nick, today: today(), mood: D().mood, checks: D().checks, pomo: S.profile?.pomo,
      tasks: S.tasks.map(x => ({ t: x.t, due: x.due, done: x.done })), cards: S.cards.map(c => ({ id: c.id, q: c.q, a: c.a, due: c.due })),
      notes: S.notes.map(n => ({ title: n.title, body: n.body })), mem: D().mem, timer: { running: !!t.running, mode: t.mode, left: t.running ? timerLeft() : t.left },
      streak: st.streak, todayMin: st.todayMin, goal: S.profile?.daily, level: L.levelOf(S.xp).level, pts: S.pts, pending, jobs: jobs().map(j => ({ en: j.en, id: j.id_, done: j.done })) };
  }
  // ----- her AI brain: Tempo AI on Tempo's server (her persona and rules live there too) -----
  // Only small talk and questions her local mind can't answer go out; commands and app actions always run locally,
  // and the AI only ever produces words (it cannot act on the app or the PC).
  const CHATTY = new Set(['what', 'hey', 'morning', 'day', 'evening', 'late', 'ok', 'low', 'who', 'names', 'joke', 'love', 'tired', 'motivate', 'thanks', 'bye', 'yes', 'rude', 'notFound']);
  const aiOn = () => D().brain !== 'local' && typeof aiReady === 'function' && aiReady();
  // What she knows right now, sent as data; her persona and rules are on the server.
  function aiFacts() {
    const st = stats(), td = today(), open = S.tasks.filter(x => !x.done), d = D(), t = S.timer || {};
    return `What you know right now (from Tempo):
- ${new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
- The user: ${d.nick || S.profile?.name || 'unknown'}, a ${S.profile?.style || ''} learner.
- Open to-dos: ${open.length} (${open.filter(x => x.due && x.due < td).length} overdue, ${open.filter(x => x.due === td).length} due today)${open.length ? ': ' + open.slice(0, 5).map(x => x.t).join('; ') : ''}
- Studied ${st.todayMin} of ${S.profile?.daily || 30} minutes today; ${st.streak}-day streak.
- Focus timer: ${t.running ? (t.mode === 'break' ? 'on a break' : 'running') : 'stopped'}. Page open: ${pageName(cur)}.${d.mem.length ? `\n- They asked you to remember: ${d.mem.slice(-8).map(m => m.t).join('; ')}` : ''}`;
  }
  async function aiChat(text, lg) {
    const d = D(), msgs = [...(d.chat ||= []).slice(-12), { role: 'user', content: text }];
    try {
      const r = await Promise.race([aiTalk(msgs, { kind: 'capri', instruction: `Reply in ${lg === 'id' ? 'casual Indonesian (aku/kamu)' : 'English'}.`, context: aiFacts() }), wait(25000).then(() => { throw new Error('timeout'); })]);
      const t = String(r.replies.at(-1).text || '').replace(/[*_#`>]/g, '').replace(/^\s*capri\s*:\s*/i, '').replace(/\s+/g, ' ').trim().slice(0, 420);
      if (!t) return '';
      d.chat.push({ role: 'user', content: text.slice(0, 500) }, { role: 'assistant', content: t }); d.chat = d.chat.slice(-16); save();
      return t;
    } catch { return ''; } // her local line answers instead
  }
  async function ask(text) {
    lastInput = Date.now();
    if (asleep) { asleep = false; if (pose === 'stand' && mode === 'idle') once('wake', () => setMode('idle')); }
    const r = M.reply(text, ctx());
    D().lastLang = r.lang; pending = r.pending || null;
    let extra = '';
    try { act(r.act); } catch (e) { extra = ' ' + M.line('addBad', r.lang, { err: e.message }); }
    if (!r.act && !r.pending && (CHATTY.has(r.key) || D().smart) && aiOn() && navigator.onLine) {
      talk('…', 0, text); // thinking
      const out = await aiChat(text, r.lang);
      if (on()) talk(out || r.text, 0, text);
    } else talk(r.text + extra, 0, text);
    if (mode === 'idle') {
      if (r.face === 'grin' && pose === 'stand') once('grin', () => setMode('idle'));
      else if (r.face === 'glitch') once(pose === 'perch' ? 'perch_glitch' : pose === 'lay' ? 'laydown_glitch' : 'glitch', () => setMode('idle'));
      else if (r.face === 'dance' && pose === 'stand') setMode('dance');
    }
    $('span', pill).textContent = lang() === 'id' ? 'KETIK' : 'TYPE';
    save();
  }
  // Asked to dance: lying down or perched, she glitches to the floor first.
  // Mid-animation (blink, grin, glitch, lying down) the request waits for her next idle instead of being dropped.
  let danceQ = false;
  function danceNow() {
    danceQ = false;
    if (mode === 'busy') { danceQ = true; return; }
    if (mode === 'held' || mode === 'air' || chairEl) return;
    if (pose === 'stand') return setMode('dance', { free: true });
    vanish(() => { const [lo, hi] = bounds(); arrive(clamp(x, lo, hi), floorY(), 'stand', () => setMode('dance', { free: true })); });
  }
  // In-app actions only: the same functions the app's own buttons call.
  function act(a) {
    if (!a) return;
    const d = D();
    switch (a.k) {
      case 'addTask': window.addTask(a.t, a.due ? L.addDays(today(), +a.due) : ''); refresh(); return;
      case 'addCard': {
        let deck = S.decks.find(x => x.name === 'From Capri');
        if (!deck) { deck = { id: uid(), name: 'From Capri', upd: Date.now() }; S.decks.push(deck); }
        S.cards.push({ id: uid(), q: a.q.slice(0, 300), a: a.a.slice(0, 300), box: 0, due: today(), deck: deck.id }); deck.upd = Date.now(); save(); return;
      }
      case 'review': d.day.quiz++; if (a.ok) d.day.ok++; S.reviews++; dayState().reviews++; checkAch(); if (d.day.quiz % 3 === 0) write('dQuiz', { ok: d.day.ok }); checkJobs(); return;
      case 'focus': Object.assign(S.timer, { mode: 'focus', total: a.min * 60, left: a.min * 60, running: false }); ACT.tToggle(); return;
      case 'stop': if (S.timer?.running) ACT.tToggle(); return;
      case 'go': setTimeout(() => { const b = $(`#side .nav[data-p="${a.p}"]`); if (b) { const r = b.getBoundingClientRect(); clickFx(r.left + r.width / 2, r.top + r.height / 2); } go(a.p); }, 450); return;
      case 'remember': d.mem.push({ t: a.t.slice(0, 200), at: Date.now() }); if (d.mem.length > 60) d.mem.shift(); return;
      case 'forget': d.mem = a.all ? [] : d.mem.filter(m => m.t !== a.t); return;
      case 'nick': d.nick = a.v; return;
      case 'lang': d.lang = a.v; if (a.v !== 'auto') d.lastLang = a.v; return;
      case 'colour': d.tint = a.v; me.dataset.tint = a.v; return;
      case 'modcheck': d.checks++; return;
      case 'intro': setTimeout(() => intro(a.v), 700); return;
      case 'music': if (!music()) ACT.mPlay(); setTimeout(() => { if (pose === 'stand' && mode === 'idle') setMode('dance'); }, 300); return;
      case 'dance': danceNow(); return;
      case 'sleep': asleep = true; if (pose === 'stand' && mode !== 'held' && !chairEl) { pose = 'lay'; once('laydown_glitch', () => setMode('idle', { pose: 'lay' })); } return;
      case 'wake': asleep = false; if (pose === 'stand' && mode === 'idle') once('wake', () => setMode('idle')); return;
      case 'desk': setTimeout(() => desk(a.tab), 500); return;
      case 'heart': d.mood = clamp(d.mood + 3, 0, 100); hearts(); return;
    }
  }

  // ----- pointer: poke, pat, carry, throw; right-click menu; keyboard -----
  function bindPointer() {
    let grab = null, hist = [], stroke = 0, lastMove = 0;
    hit.addEventListener('pointerenter', () => root.classList.add('hover'));
    root.addEventListener('pointerleave', e => { if (!root.contains(e.relatedTarget)) root.classList.remove('hover'); }, true);
    hit.addEventListener('pointerleave', e => { if (e.relatedTarget !== pill && !pill.contains(e.relatedTarget)) setTimeout(() => { if (!pill.matches(':hover') && !hit.matches(':hover')) root?.classList.remove('hover'); }, 900); });
    pill.addEventListener('pointerleave', () => setTimeout(() => { if (root && !pill.matches(':hover') && !hit.matches(':hover')) root.classList.remove('hover'); }, 400));
    hit.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      hit.setPointerCapture(e.pointerId);
      grab = { sx: e.clientX, sy: e.clientY, moved: false }; hist = [[e.clientX, e.clientY, performance.now()]];
    });
    hit.addEventListener('pointermove', e => {
      const now = performance.now();
      if (!grab) { // a slow stroke over her head is a headpat
        const r = hit.getBoundingClientRect();
        if (e.clientY < r.top + r.height * .35) { stroke += Math.min(80, now - (lastMove || now)); if (stroke > 650) { stroke = 0; patted(); } }
        lastMove = now; return;
      }
      if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 6) {
        grab.moved = true; if (chairEl) { chairEl.remove(); chairEl = null; me.style.visibility = ''; }
        asleep = false; setMode('held'); talk(ln('held'), 2000);
      }
      if (!grab.moved) return;
      if (!e.buttons) return up(e); // the release happened somewhere we did not hear it
      // she hangs from your pointer by her hair: feet well below it, swinging around that grip
      pivot = (SH.dangle[6] - 30) * SC; x = e.clientX; y = e.clientY + pivot; hist.push([e.clientX, e.clientY, now]); while (hist.length > 2 && now - hist[0][2] > 90) hist.shift();
      tiltTo = still() ? 0 : clamp((hist.at(-1)[0] - hist[0][0]) * .35, -30, 30);
    });
    const up = e => {
      if (!grab) return;
      const g = grab; grab = null;
      if (!g.moved) return poked(e);
      const a = hist[0], b = hist.at(-1), dt = Math.max(16, b[2] - a[2]) / 1000;
      vx = clamp((b[0] - a[0]) / dt, -2600, 2600); vy = clamp((b[1] - a[1]) / dt, -2600, 2600);
      setMode('air');
    };
    hit.addEventListener('pointerup', up); hit.addEventListener('pointercancel', up); hit.addEventListener('lostpointercapture', up);
    hit.addEventListener('dblclick', () => openInput());
    hit.addEventListener('contextmenu', e => { e.preventDefault(); menu(); });
    hit.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openInput(); }
      else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); menu(); }
    });
  }
  function poked(e) {
    lastInput = Date.now(); clickFx(e.clientX, e.clientY); sfx.tap();
    if (asleep) { asleep = false; talk(ln('wakeUp'), 2400); if (pose === 'stand' && mode === 'idle') once('wake', () => setMode('idle')); return; }
    if (pose === 'stand' && mode === 'idle') once('grin', () => setMode('idle'));
    talk(ln('poke'), 1800);
  }
  function patted() {
    const d = D(); d.pats++; d.day.pats++; d.mood = clamp(d.mood + 3, 0, 100); lastInput = Date.now();
    hearts();
    if (d.pats % 25 === 0) { talk(ln('patMany', { c: d.pats }), 2600); heart(); }
    else talk(ln('pat'), 1600);
    if (d.day.pats === 10) write('dPats', { c: 10 });
    if (pose === 'stand' && mode === 'idle') once('grin', () => setMode('idle'));
    save(); checkJobs();
  }
  function menu() {
    const id = lang() === 'id', items = [['talk', id ? 'Ngobrol' : 'Talk'], ['desk', id ? 'Mejaku' : 'Her desk'], ['main', 'Mainframe'], ['dance', id ? 'Menari' : 'Dance'],
      [asleep ? 'wake' : 'nap', asleep ? (id ? 'Bangun' : 'Wake up') : (id ? 'Pergi tidur' : 'Go to sleep')], ['here', id ? 'Bawa ke sini' : 'Bring here'], ['hide', id ? 'Sembunyikan Capri' : 'Hide Capri']];
    const p = popover(hit, `<div class="menu" role="menu">${items.map(([k, n]) => `<button role="menuitem" data-k="${k}">${n}</button>`).join('')}</div>`);
    if (!p) return;
    p.style.zIndex = 60; $('button', p).focus();
    p.onclick = e => {
      const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; p.remove();
      if (k === 'talk') openInput(); else if (k === 'desk') desk('jobs'); else if (k === 'main') desk('mainframe');
      else if (k === 'dance') act({ k: 'dance' }); else if (k === 'nap') act({ k: 'sleep' }); else if (k === 'wake') act({ k: 'wake' });
      else if (k === 'here') bringHere(); else if (k === 'hide') hide();
    };
  }
  function bringHere() { vanish(() => { const [lo, hi] = bounds(); arrive(clamp(innerWidth / 2, lo, hi), floorY()); }); }
  function hide() { vanish(() => { S.look.mate = ''; save(); unmount(); toast(lang() === 'id' ? 'Capri bersembunyi. Panggil lagi dari loker profil atau toko.' : 'Capri is hidden. Bring her back from your profile locker or the shop.'); }); }
  addEventListener('pointerdown', () => (lastInput = Date.now()), true);
  addEventListener('keydown', () => (lastInput = Date.now()), true);
  addEventListener('resize', () => { if (!on()) return; const s = scale(); if (s !== SC) { SC = s; if (anim) paint(anim.name); ov = null; hitbox(); lx = NaN; } });

  // ----- effects -----
  function clickFx(cx, cy) {
    if (still() || !on()) return;
    const el = document.createElement('i'), [w, h, n, cols, fps] = SH.click, s = .9;
    el.className = 'cp-click cp-fx'; el.dataset.tint = D().tint;
    Object.assign(el.style, { left: cx - w * s / 2 + 'px', top: cy - h * s / 2 + 'px', width: w * s + 'px', height: h * s + 'px', backgroundImage: `url(${BASE}sprites/click.webp)`, backgroundSize: `${cols * w * s}px ${h * s}px` });
    document.body.append(el);
    let i = 0; const t = setInterval(() => { if (i >= n) { clearInterval(t); return el.remove(); } el.style.backgroundPosition = `${-i * w * s}px 0`; i++; }, 1000 / fps);
  }
  function hearts() {
    if (still()) return;
    for (let i = 0; i < 3; i++) setTimeout(() => {
      if (!on()) return;
      const h = document.createElement('img'); h.src = BASE + 'desk/sticker-heart.webp'; h.alt = ''; h.className = 'cp-fx';
      Object.assign(h.style, { left: x - 11 + rnd(-20, 20) + 'px', top: y - 200 * SC + 'px', width: '22px' });
      root.append(h);
      h.animate([{ transform: 'translateY(0) scale(.4)', opacity: 0 }, { transform: 'translateY(-14px) scale(1)', opacity: 1, offset: .25 }, { transform: `translate(${rnd(-24, 24)}px,-70px) scale(.9)`, opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => h.remove();
    }, i * 140);
  }
  // Full-window moments. A fresh query string restarts the animated picture from its first frame.
  function scene(name, cls = '', ms = FX[name]) {
    if (still()) return Promise.resolve();
    return new Promise(res => {
      const s = document.createElement('div'); s.className = 'cp-scene ' + cls; s.dataset.tint = D().tint; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = `<img alt="" src="${BASE}fx/${name}.webp?${Date.now()}">`; document.body.append(s);
      setTimeout(() => { s.classList.add('fade'); setTimeout(() => { s.remove(); res(); }, 450); }, ms);
    });
  }
  const heart = () => scene('heart', 'heart', FX.heart - 300);
  function intro(which) {
    const pick = which || (Math.random() < .5 ? 'peek' : 'up-close');
    if (on()) me.style.visibility = 'hidden';
    return scene('intro-' + pick, '', FX['intro-' + pick] + 150).then(() => { if (!on()) return; const [lo, hi] = bounds(); arrive(clamp(x || innerWidth - 150, lo, hi), floorY()); });
  }
  // Study with me: she pulls up her chair next to the timer (its own animated pictures).
  function chairIn() {
    if (chairEl || !on()) return;
    const p = perchSpot(); if (p) { x = p[0]; y = p[1] + 2; }
    me.style.visibility = 'hidden'; pose = 'chair'; mode = 'chair'; hitbox();
    chairEl = document.createElement('img'); chairEl.className = 'cp-fx'; chairEl.alt = ''; chairEl.dataset.tint = D().tint;
    Object.assign(chairEl.style, { left: 0, top: 0, width: CHAIR[0] * SC * .78 + 'px' });
    chairEl.src = `${BASE}fx/chair-in.webp?${Date.now()}`; root.append(chairEl); lx = NaN; place();
    setTimeout(() => { if (chairEl) chairEl.src = `${BASE}fx/chair-sit.webp`; }, FX['chair-in']);
  }
  function chairOut(then) {
    if (!chairEl) return then?.();
    const el = chairEl; chairEl = null; mode = 'busy'; el.src = `${BASE}fx/chair-out.webp?${Date.now()}`;
    setTimeout(() => { el.remove(); pose = 'stand'; (then || (() => arrive(x, floorY())))(); }, FX['chair-out']);
  }

  // ----- the study day: jobs, stickers, diary, and reacting to what happens in Tempo -----
  const tasksToday = () => S.tasks.filter(x => x.done && L.dateKey(new Date(x.done)) === today()).length;
  const sesToday = () => S.sessions.filter(s => s.d === today()).length;
  const POOL = [
    ['jFocus', 1, sesToday], ['jFocus', 2, sesToday], ['jTasks', 1, tasksToday], ['jTasks', 3, tasksToday], ['jQuiz', 3, () => D().day.quiz], ['jCards', 5, () => dayState().reviews],
    ['jNote', 1, () => (S.notes.some(n => n.upd && L.dateKey(new Date(n.upd)) === today()) ? 1 : 0)], ['jMin', 25, () => stats().todayMin], ['jMin', 45, () => stats().todayMin], ['jPats', 5, () => D().day.pats],
  ];
  function jobs() {
    const d = D(), t = today();
    if (d.jobs?.d !== t) { // three different kinds, picked from the date so the day's list stays put
      let h = [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const kinds = new Set(), list = [];
      while (list.length < 3) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const i = (h >>> 8) % POOL.length; if (kinds.has(POOL[i][0])) continue; kinds.add(POOL[i][0]); list.push(i); }
      d.jobs = { d: t, list, done: {}, paid: false };
    }
    return d.jobs.list.map(i => { const [k, c, f] = POOL[i], v = Math.min(c, f()); return { i, k, c, v, done: !!d.jobs.done[i] || v >= c, en: M.line(k, 'en', { c }), id_: M.line(k, 'id', { c }), label: ln(k, { c }) }; });
  }
  function checkJobs() {
    if (!S.profile || worn('mate') !== 'mate-capri') return;
    const d = D(), js = jobs();
    for (const j of js) if (j.v >= j.c && !d.jobs.done[j.i]) {
      d.jobs.done[j.i] = true;
      const s = STICKERS.find(n => !d.stickers[n]) || STICKERS[Math.floor(Math.random() * STICKERS.length)];
      d.stickers[s] = (d.stickers[s] || 0) + 1;
      if (on()) talk(ln('jobDone', { j: j.label }), 3200);
      toast(`${lang() === 'id' ? 'Capri memberimu stiker' : 'Capri gave you a sticker'}: ${s}`, '', [lang() === 'id' ? 'Lihat' : 'See', () => desk('stickers')]);
    }
    if (!d.jobs.paid && js.every(j => d.jobs.done[j.i])) {
      d.jobs.paid = true; award(5, 'Capri’s jobs', null, { k: 'jobs' }); write('dJobs');
      if (on()) { setTimeout(() => talk(ln('allJobs'), 3200), 3400); heart(); }
    }
    save();
  }
  // Watch the app's own state (no hooks into other files): focus starts and ends, tasks crossed off, music, breaks.
  let prev = null;
  function watch() {
    if (!S.profile || $('#app').hidden || !on()) { prev = null; return; }
    const t = S.timer || {}, st = { ses: S.sessions.length, done: S.todo.doneCount, run: !!t.running, mode: t.mode, music: music(), open: S.tasks.filter(x => !x.done && x.due === today()).length };
    const p = prev; prev = st;
    if (!p) return;
    checkJobs();
    const focusing = st.run && st.mode === 'focus', was = p.run && p.mode === 'focus';
    if (focusing && !was) startStudy();
    if (st.ses > p.ses) { const m = S.sessions.at(-1)?.m || 0; endStudy(); setTimeout(() => talk(ln('focusEnd', { m }), 3400), 1400); write('dFocus', { m }); D().mood = clamp(D().mood + 6, 0, 100); }
    else if (!focusing && was) endStudy();
    if (st.run && st.mode === 'break' && !(p.run && p.mode === 'break')) setTimeout(() => talk(ln('breakStart'), 3000), 4800);
    if (st.done > p.done) {
      const x0 = S.tasks.filter(x => x.done).sort((a, b) => b.done - a.done)[0];
      if (x0) { talk(ln('taskDone', { t: x0.t }), 2800); write('dTask', { t: x0.t }); }
      D().mood = clamp(D().mood + 5, 0, 100);
      if (pose === 'stand' && mode === 'idle') once('grin', () => setMode('idle'));
      if (p.open > 0 && st.open === 0) setTimeout(() => { talk(ln('allTasks'), 3000); heart(); }, 2200);
    }
    if (st.music && !p.music && pose === 'stand' && D().dance && mode === 'idle') setMode('dance');
  }
  function startStudy() {
    talk(ln('focusStart'), 2600);
    // no bar to perch on (Sticker Pop's player sits up top): she brings her chair instead
    if (D().study === 'chair' || !perchSpot()) return vanish(() => { chairIn(); if (Math.random() < .5) scene('closeup', 'close'); });
    const p = perchSpot(); if (p && mode !== 'held' && mode !== 'air') vanish(() => { const q = perchSpot() || p; arrive(q[0], q[1], 'perch'); });
  }
  function endStudy() {
    if (chairEl) return chairOut();
    if (pose === 'perch') vanish(() => { const [lo, hi] = bounds(); arrive(clamp(x + 140, lo, hi), floorY()); });
  }
  // Check in on me: she says something on her own now and then (quiet while you focus).
  function chatter() {
    if (!on() || inputOpen || mode === 'held' || mode === 'air' || asleep || pending) return;
    const st = stats(), td = today(), open = S.tasks.filter(x => !x.done), late = open.filter(x => x.due && x.due < td).length, due = open.filter(x => x.due === td).length;
    const cards = S.cards.filter(c => c.due <= td).length, h = new Date().getHours(), pool = [() => ln('chat'), () => ln('chat')];
    if (late) pool.push(() => ln('lateNag', { c: late }));
    if (due) pool.push(() => ln('dueNag', { c: due }));
    if (cards >= 3) pool.push(() => ln('cardsDue', { c: cards }));
    if (st.streak > 1) pool.push(() => ln('streakL', { c: st.streak }));
    if (h < 4) pool.push(() => ln('night'), () => ln('night'));
    const open3 = jobs().filter(j => !j.done);
    if (open3.length) pool.push(() => ln('jobs', { list: open3.map(j => j.label).join('; ') }));
    talk(pool[Math.floor(Math.random() * pool.length)](), 4200);
  }
  const GAP = { often: [180, 360], sometimes: [480, 900], rarely: [1200, 2400] };
  setInterval(() => {
    watch();
    if (!on()) return;
    if (Date.now() - lastInput > 600000) D().mood = clamp(D().mood - .02, 0, 100);
    const g = GAP[D().check], quiet = S.timer?.running && S.timer.mode === 'focus';
    if (!g || quiet) return;
    const now = Date.now(); if (!chatAt) chatAt = now + rnd(g[0], g[1]) * 1000;
    if (now > chatAt) { chatAt = now + rnd(g[0], g[1]) * 1000; chatter(); }
  }, 1500);

  // ----- hello: intro, arrival, a greeting (and her voice, if on) -----
  function hello(first) {
    const d = D(), away = d.seen ? (Date.now() - d.seen) / 864e5 : 0, h = new Date().getHours();
    let key = 'back', voice = '';
    if (!d.met) { d.met = Date.now(); key = 'first'; write('dMet'); }
    else if (away >= 2) { key = 'miss'; voice = 'miss'; }
    if (!voice && h >= 5 && h < 11) voice = 'morning'; else if (!voice && (h >= 22 || h < 4)) voice = 'late';
    d.seen = Date.now(); save();
    const greet = () => {
      talk(ln(key, { d: Math.floor(away) }), key === 'first' ? 7000 : 3200);
      if (d.voice && voice && first) { const a = new Audio(`${BASE}voice/hello-${voice}.wav`); a.volume = .8; a.play().catch(() => {}); }
    };
    if (first && d.intro && !still()) intro().then(() => setTimeout(greet, 900));
    else { const [lo, hi] = bounds(); arrive(clamp(innerWidth - 150, lo, hi), floorY(), 'stand', () => setTimeout(greet, 200)); }
  }
  setInterval(() => { if (on()) { D().seen = Date.now(); save(); } }, 60000);

  // Called after equipping or removing her (shop, profile, dev panel) and at start-up.
  let booted = false;
  window.capriApply = () => {
    const want = !!(!ANDROID && S.profile && worn('mate') === 'mate-capri' && !$('#app').hidden); // Android ships with Pocket Ember as its only companion
    if (!want) { if (on()) unmount(); return; }
    if (on()) { me.dataset.tint = D().tint; return; }
    mount(); prev = null; hello(!booted); booted = true;
  };

  // ----- her desk: jobs, diary, her notes about you, stickers, your files, and the Mainframe -----
  const TABS = [['jobs', 'desk/app-jobs', 'Jobs', 'Misi'], ['diary', 'desk/app-diary', 'Diary', 'Diari'], ['notes', 'desk/app-notes', 'Memory', 'Ingatan'], ['stickers', 'desk/app-stickers', 'Stickers', 'Stiker'], ['files', 'desk/app-files', 'Files', 'File'], ['mainframe', 'chip', 'Mainframe', 'Mainframe']];
  function desk(tab = 'jobs') {
    const id = lang() === 'id', title = k => (k === 'mainframe' ? 'MAINFRAME' : id ? 'MEJA CAPRI' : 'CAPRI’S DESK');
    const m = modal(`<div class="cp-dh"><img src="${BASE}face.webp" alt=""><div><h2>${title(tab)}</h2><small>${D().brain === 'local' ? (id ? 'lokal · tersegel di dalam Tempo' : 'local · sealed inside Tempo') : (id ? 'Tempo AI · tanpa akses PC' : 'Tempo AI · no PC access')}</small></div></div>
      <div class="cp-tabs" role="tablist" aria-label="${id ? 'Meja Capri' : 'Capri’s desk'}">${TABS.map(([k, ic, en, idn]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}"><img src="${BASE}${ic}.webp" alt="">${id ? idn : en}</button>`).join('')}</div>
      <div class="cp-body" role="tabpanel"></div><i class="cp-frame" aria-hidden="true"></i>`, 'cp-desk');
    const body = $('.cp-body', m), tabs = $$('.cp-tabs button', m);
    const show = k => { tabs.forEach(b => { b.setAttribute('aria-selected', b.dataset.t === k); b.tabIndex = b.dataset.t === k ? 0 : -1; }); $('h2', m).textContent = title(k); body.innerHTML = PANES[k](); body.dataset.t = k; body.scrollTop = 0; };
    $('.cp-tabs', m).onclick = e => { const b = e.target.closest('[data-t]'); if (b) { sfx.tap(); show(b.dataset.t); } };
    $('.cp-tabs', m).onkeydown = e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const i = tabs.indexOf(document.activeElement); if (i < 0) return; const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]; n.focus(); show(n.dataset.t); };
    body.onclick = e => { const b = e.target.closest('[data-cp]'); if (b) deskAct(b, show, body.dataset.t); };
    show(tab);
  }
  const sec = (h, inner) => `<section class="cp-sec"><h3>${h} &gt;</h3>${inner}</section>`;
  const PANES = {
    jobs() {
      const id = lang() === 'id', js = jobs(), n = js.filter(j => j.done).length;
      return sec(id ? 'MISI HARI INI' : 'TODAY’S JOBS', `<p>${id ? 'Tiga misi kecil tiap hari. Tiap misi memberi stiker; ketiganya memberi 5 poin.' : 'Three small jobs a day. Each one earns a sticker; all three earn 5 points.'}</p>
        <div class="cp-jobs">${js.map(j => `<div class="cp-job ${j.done ? 'done' : ''}"><img src="${BASE}desk/${j.done ? 'sticker-star' : 'app-jobs'}.webp" alt=""><span>${esc(j.label)}<br><small>${j.v} / ${j.c}</small></span><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${j.c}" aria-valuenow="${j.v}" aria-label="${esc(j.label)}"><i style="width:${j.v / j.c * 100}%"></i></div></div>`).join('')}</div>
        <p class="cp-note">${n} / 3 ${id ? 'selesai' : 'done'}${D().jobs?.paid ? (id ? ' · 5 poin sudah dibayar' : ' · 5 points paid') : ''}</p>`);
    },
    diary() {
      const id = lang() === 'id', days = Object.entries(D().diary).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 14);
      return sec(id ? 'DIARI' : 'DIARY', days.length ? `<div class="cp-diary">${days.map(([k, ls]) => `<div class="cp-day"><h4>${L.parseKey(k).toLocaleDateString(id ? 'id-ID' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>${ls.map(l => `<p>${esc(l)}</p>`).join('')}</div>`).join('')}</div>`
        : `<p class="cp-empty">${id ? 'Belum ada. Aku menulis setelah kamu belajar.' : 'Empty. I write after you study.'}</p>`);
    },
    notes() {
      const id = lang() === 'id', mem = D().mem;
      return sec(id ? 'YANG AKU INGAT' : 'WHAT I REMEMBER', `<p>${id ? 'Bilang “ingat …” saat ngobrol. Semua tersimpan di Tempo, tidak ke mana-mana.' : 'Say “remember …” when we talk. It stays inside Tempo, nowhere else.'}</p>
        ${mem.length ? `<ul class="cp-mem">${mem.slice().reverse().map(x => `<li><span>${esc(x.t)}</span><small>${x.at ? ago(x.at) : ''}</small><button data-cp="forget" data-v="${esc(x.t)}" aria-label="${id ? 'Lupakan' : 'Forget'}: ${esc(x.t)}">×</button></li>`).join('')}</ul>` : `<p class="cp-empty">${id ? 'Kosong.' : 'Nothing yet.'}</p>`}`)
        + sec(id ? 'TENTANG KAMU' : 'ABOUT YOU', `<p class="cp-big">${esc(D().nick || S.profile?.name || '')}</p><p>${id ? 'Usapan kepala' : 'Headpats'}: ${D().pats} · ${id ? 'suasana hati' : 'mood'}: ${Math.round(D().mood)}%</p>`);
    },
    stickers() {
      const id = lang() === 'id', st = D().stickers, n = STICKERS.filter(s => st[s]).length;
      return sec(id ? 'STIKER' : 'STICKERS', `<p>${id ? `Dari misi harianku. ${n} dari ${STICKERS.length} terkumpul.` : `From my daily jobs. ${n} of ${STICKERS.length} collected.`}</p>
        <div class="cp-stk">${STICKERS.map(s => `<div class="${st[s] ? '' : 'lock'}"><img src="${BASE}desk/sticker-${s}.webp" alt="">${st[s] ? `${s}${st[s] > 1 ? ' ×' + st[s] : ''}` : '?'}</div>`).join('')}</div>`);
    },
    files() {
      const id = lang() === 'id', rec = [...S.notes.map(n => ['note', n.title, n.upd, n.id]), ...S.boards.map(b => ['board', b.title, b.upd, b.id])].sort((a, b) => (b[2] || 0) - (a[2] || 0)).slice(0, 10);
      return sec(id ? 'FILE TERBARU' : 'RECENT FILES', `<p>${id ? 'Catatan dan papan arsipmu, langsung dari Tempo.' : 'Your notes and archive boards, straight from Tempo.'}</p>
        ${rec.length ? `<div class="cp-files">${rec.map(([k, t, u, i]) => `<button data-cp="open" data-k="${k}" data-v="${i}">${icon(k === 'note' ? 'note' : 'board', 16)} ${esc(t)}<small>${u ? ago(u) : ''}</small></button>`).join('')}</div>` : `<p class="cp-empty">${id ? 'Belum ada file.' : 'No files yet.'}</p>`}`);
    },
    mainframe() {
      const d = D(), id = lang() === 'id', r = (k, v, b, s) => `<button role="radio" aria-checked="${d[k] === v}" data-cp="set" data-k="${k}" data-v="${v}"><b>${b}</b>${s}</button>`;
      const ai = d.brain !== 'local', ready = aiOn();
      return sec(id ? 'OTAK' : 'BRAIN', `<div class="cp-radio" role="radiogroup" aria-label="${id ? 'Otak' : 'Brain'}"><button role="radio" aria-checked="${ai}" data-cp="set" data-k="brain" data-v="ai"><b>TEMPO AI</b>${id ? 'Di server Tempo, tanpa akses PC' : 'On Tempo’s server, no PC access'}</button><button role="radio" aria-checked="${!ai}" data-cp="set" data-k="brain" data-v="local"><b>${id ? 'LOKAL SAJA' : 'LOCAL ONLY'}</b>${id ? 'Tersegel, tanpa internet' : 'Sealed, no internet'}</button></div>
          ${ai ? (ready ? `<p class="cp-ok" style="margin-top:10px">${id ? 'Tersambung' : 'Connected'}: Tempo AI</p>` : `<p style="margin-top:10px">${id ? 'Belum tersambung. Masuk dengan Google, lalu dia bisa ngobrol lebih banyak.' : 'Not connected yet. Sign in with Google and she gets chattier.'}</p><button class="cp-btn" data-cp="tutor">${id ? 'Buka AI Tutor' : 'Open AI Tutor'}</button>`) : ''}
          <p style="margin-top:10px">${ai ? (id ? 'Obrolan santai dan pertanyaan yang tidak dia tahu dikirim ke Tempo AI (di server Tempo). Perintah seperti tugas, fokus dan kuis tetap berjalan lokal. Dia tetap tidak punya akses ke PC atau file-mu.' : 'Small talk and questions she can’t answer go to Tempo AI (on Tempo’s server). Commands like tasks, focus and quizzes still run locally. She still has no access to your PC or files.')
            : (id ? 'Dia hanya tahu yang ada di Tempo: tugas, kartu, catatan, timer, dan yang kamu suruh ingat. Tidak ada yang dikirim ke mana pun.' : 'She knows only what is in Tempo: tasks, cards, notes, the timer, and what you ask her to remember. Nothing is sent anywhere.')}</p>
          <div class="cp-radio" role="radiogroup" aria-label="${id ? 'Aku akan bicara dalam' : 'I’ll talk in'}">${r('lang', 'auto', id ? 'OTOMATIS' : 'AUTO', id ? 'ikuti ucapan saya' : 'match what I say')}${r('lang', 'en', 'ENGLISH', id ? 'Inggris' : '')}${r('lang', 'id', 'INDONESIA', id ? '' : 'Bahasa Indonesia')}</div>`)
        + sec(id ? 'SUARA' : 'VOICE', `<div class="cp-radio" role="radiogroup" aria-label="${id ? 'Suara' : 'Voice'}"><button role="radio" aria-checked="${!d.voice}" data-cp="voice" data-v="0"><b>${id ? 'MATI' : 'OFF'}</b>${id ? 'Diam · teks saja' : 'Silent · text only'}</button><button role="radio" aria-checked="${!!d.voice}" data-cp="voice" data-v="1"><b>${id ? 'SUARANYA' : 'HER VOICE'}</b>${id ? 'Menyapa saat Tempo dibuka' : 'Says hello when Tempo opens'}</button></div>`)
        + sec('CAPRI', `<p>${id ? 'Set warna' : 'Colour set'}</p><div class="cp-sw">${TINTS.map(([k, n, a, b]) => `<button data-cp="set" data-k="tint" data-v="${k}" aria-pressed="${d.tint === k}" style="--a:${a};--b:${b}"><i></i>${n}</button>`).join('')}</div>
          <p style="margin-top:16px">${id ? 'Cek keadaanku · seberapa sering dia mampir untuk menyapa' : 'Check in on me · how often she pops in to say hi'}</p><div class="cp-row">${[['often', 'Often', 'Sering'], ['sometimes', 'Sometimes', 'Kadang-kadang'], ['rarely', 'Rarely', 'Jarang'], ['never', 'Never', 'Tidak pernah']].map(([k, en, idn]) => `<button class="cp-btn ${d.check === k ? 'on' : ''}" aria-pressed="${d.check === k}" data-cp="set" data-k="check" data-v="${k}">${id ? idn : en}</button>`).join('')}</div>
          <p style="margin-top:16px">${id ? 'Belajar bareng · saat timer fokus jalan' : 'Study with me · while the focus timer runs'}</p><div class="cp-row"><button class="cp-btn ${d.study === 'perch' ? 'on' : ''}" aria-pressed="${d.study === 'perch'}" data-cp="set" data-k="study" data-v="perch">${id ? 'Duduk di atas timer' : 'Perch on the timer'}</button><button class="cp-btn ${d.study === 'chair' ? 'on' : ''}" aria-pressed="${d.study === 'chair'}" data-cp="set" data-k="study" data-v="chair">${id ? 'Bawa kursinya' : 'Pull up her chair'}</button></div>
          <div class="cp-row" style="margin-top:16px"><button class="cp-btn ${d.intro ? 'on' : ''}" aria-pressed="${!!d.intro}" data-cp="tog" data-k="intro">${id ? 'Glitch saat startup' : 'Glitch in at startup'}</button><button class="cp-btn ${d.dance ? 'on' : ''}" aria-pressed="${!!d.dance}" data-cp="tog" data-k="dance">${id ? 'Menari mengikuti musik' : 'Dance to music'}</button><button class="cp-btn ${d.calm ? 'on' : ''}" aria-pressed="${!!d.calm}" data-cp="tog" data-k="calm">${id ? 'Gerak tenang' : 'Calm motion'}</button></div>
          <div class="cp-row" style="margin-top:16px"><button class="cp-btn" data-cp="here">${id ? 'Bawa ke sini' : 'Bring here'}</button><button class="cp-btn" data-cp="intro">${id ? 'Putar intro' : 'Play an intro'}</button><button class="cp-btn red" data-cp="hide">${id ? 'Sembunyikan Capri' : 'Hide Capri'}</button></div>
          <p class="cp-note">${id ? 'Panggil dia Capri, Big Z, Capricorn, atau Nova.' : 'She answers to Capri, Big Z, Capricorn or Nova.'}</p>`);
    },
  };
  function deskAct(b, show, tab) {
    const d = D(), k = b.dataset.k, v = b.dataset.v, cp = b.dataset.cp;
    switch (cp) {
      case 'set': d[k] = v; if (k === 'lang' && v !== 'auto') d.lastLang = v; if (k === 'tint' && on()) me.dataset.tint = v; break;
      case 'tog': d[k] = !d[k]; break;
      case 'tutor': closeModal(); return go('tutor');
      case 'voice': d.voice = v === '1'; if (d.voice) new Audio(`${BASE}voice/hello-morning.wav`).play().catch(() => {}); break;
      case 'forget': d.mem = d.mem.filter(m => m.t !== v); break;
      case 'open': closeModal(); return k === 'note' ? ACT.noteOpen?.({ dataset: { id: v } }) : window.openBoard(v);
      case 'here': closeModal(); return on() ? bringHere() : null;
      case 'intro': closeModal(); return intro();
      case 'hide': closeModal(); return on() ? hide() : null;
    }
    sfx.pick(); save(); show(tab);
    $$('.cp-body [data-cp]').find(n => n.dataset.cp === cp && n.dataset.v === v && (n.dataset.k || '') === (k || ''))?.focus();
  }

  window.capriDesk = desk;
  // Dev panel and testing hooks.
  window.capriDev = { intro, heart, closeup: () => scene('closeup', 'close'), chair: () => (chairEl ? chairOut() : chairIn()), say: t => ask(t), talk: (k, v) => talk(ln(k, v), 4000),
    state: () => ({ mode, pose, x, y, anim: anim?.name, asleep, on: on() }), perch: startStudy, unperch: endStudy, jobs, voice: k => new Audio(`${BASE}voice/hello-${k}.wav`).play().catch(() => {}),
    nap: () => act({ k: 'sleep' }), lay: () => { pose = 'lay'; once('laydown_glitch', () => setMode('idle', { pose: 'lay' })); }, dance: danceNow, toss: () => { vx = rnd(-1800, 1800); vy = -1400; setMode('air'); } };
})();
