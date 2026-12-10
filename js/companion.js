// Desk buddy brain. In Electron it lives in its own small window and moves that window along the taskbar of whichever
// screen it is on; with ?demo=1 (the shop preview) it walks a stage inside the page instead. World coordinates are the
// buddy's feet: x = centre, y = bottom. It idles, walks, chats, naps when the PC is idle, can be patted, carried and
// thrown (tumbling, bouncing, landing), and reacts to the study state the Tempo window sends.
'use strict';
(() => {
  const Q = new URLSearchParams(location.search), B = Q.has('demo') ? null : window.tempoBuddy || null, demo = !B;
  // A desk buddy is motion the user bought: it moves even when Windows asks apps to cut animation (tuned Windows builds switch that on for everything).
  const still = false;
  const D = B?.root || document; // Pocket Ember (Android) runs in a shadow root inside the Tempo page
  const bud = D.getElementById('bud'), spr = D.getElementById('spr'), say = D.getElementById('say');
  const BW = 240, BH = 250, G = 2600; // window size (must match main.js) and gravity in px/s²
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  if (demo) document.body.classList.add('demo');

  // ----- looks -----
  const EMBER = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#f9480a"/></linearGradient></defs>
    <path d="M32 4c4 10 18 16 18 34a18 18 0 0 1-36 0c0-8 4-12 7-16 1 5 3 7 5 7 0-9 2-16 6-25z" fill="url(#eg)"/><path d="M32 26c2 6 10 9 10 17a10 10 0 0 1-20 0c0-7 7-10 10-17z" fill="#ffe08a" opacity=".5"/>
    <g class="eyes"><circle cx="25" cy="39" r="5.5" fill="#fff"/><circle cx="39" cy="39" r="5.5" fill="#fff"/><circle cx="26" cy="39" r="2.7" fill="#1b1330"/><circle cx="40" cy="39" r="2.7" fill="#1b1330"/></g>
    <path class="shut" d="M20 40q5 3.5 10 0M34 40q5 3.5 10 0" stroke="#1b1330" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M28 48q4 3 8 0" stroke="#1b1330" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
  const SKINS = {
    pink: { w: 78, h: 112, html: ['idle', 'step', 'fallL', 'fallR'].map(f => `<img class="f-${f}" src="assets/buddy/${f.replace('L', '-l').replace('R', '-r')}.png" alt="">`).join(''), speed: 44 },
    ember: { w: 74, h: 78, html: EMBER, speed: 70 },
    // Cut out of the dance GIF frame by frame (tools/jiren_cut.py): the dance loops while idle, a still wobbles as he walks,
    // the yelling frame is held, thrown and knocked flat (left or right).
    jiren: { w: 132, h: 158, html: '<img class="f-idle" src="assets/buddy/jiren/dance.webp" alt=""><img class="f-step" src="assets/buddy/jiren/stand.webp" alt=""><img class="f-fallL" src="assets/buddy/jiren/yell.webp" alt=""><img class="f-fallR" src="assets/buddy/jiren/yell.webp" alt=""><i class="aura"></i>', speed: 38 },
  };
  const LINES = {
    pink: {
      gen: ['You’re doing great!', 'Drink some water, okay? 💧', 'Sit up straight~ ✨', 'Tiny steps still count.', 'Hmm hmm hmm~ ♪', 'I’ll guard your taskbar.', 'Blink! Rest your eyes a sec.', 'Did you eat yet?', 'One more page? I believe in you!', 'Wheee~', 'Stretch your fingers!', '*yawn*… I’m awake, I’m awake!', 'Your notes look so smart.', 'I’m cheering for you. Quietly.', 'Don’t forget to breathe~', 'Is it snack o’clock?'],
      morning: ['Good morning! ☀️', 'Morning brain is the best brain.'], night: ['It’s late… sleep soon, okay? 🌙', 'Night owl mode 🦉'],
      friend: ['{n}, you’re my favourite human.', 'I saved you a spot on the taskbar.', 'Headpats recharge me 100%.'], best: ['Best friends forever? Forever.', 'I made you a tiny invisible cookie 🍪'],
      pat: ['Hehe~ 💗', 'Again! Again!', '*happy noises*', 'That tickles!', 'Yay, headpats!'], held: ['Waaah! Put me down!', 'Wheee~!', 'So high!!', 'Careful careful!'],
      land: ['Oof!', 'I’m okay! I’m okay!', 'Again?!', 'Owie…', '10/10 landing!'], dizzy: ['@_@ so dizzy…'], wake: ['Oh! You’re back! 👋', 'I wasn’t sleeping! …okay I was.'],
    },
    ember: {
      gen: ['Finished a task yet? 🔥', 'I’m watching your to-do list.', 'Hot tip: hardest task first.', 'Five minutes. Just start.', 'Don’t make me angry. I get hot.', 'Sizzle sizzle.', 'Water? Not for me. For you.', 'Focus like a flame.'],
      morning: ['Rise and burn. ☀️'], night: ['Even flames sleep. Go to bed. 🌙'],
      friend: ['Fine, {n}. You’re alright.', 'I’d burn for you. Figuratively.'], best: ['Warmest regards, forever.'],
      pat: ['Hey! I’m hot!', '…okay that was nice.', 'Hmph. Again.'], held: ['PUT ME DOWN!', 'I’m a flame, not a ball!'],
      land: ['Hmph.', 'Sizzle…', 'Rude.'], dizzy: ['Stop. Spinning.'], wake: ['I was NOT asleep.'],
    },
    jiren: {
      gen: ['Strength is built one rep at a time. So is knowledge.', 'Focus. Nothing else matters right now.', 'Discipline beats motivation.', 'Another page. Then another.', 'Your posture is weak. Sit up.',
        'I trained in silence. Study in silence.', 'Water. Now.', 'Somewhere, your rival is still studying.', 'Power comes from showing up every day.', 'Hmph. Your desktop is cluttered. Like your mind.'],
      morning: ['Morning training begins.', 'Rise. The work waits for no one.'], night: ['Even the strongest rest. Sleep.', 'Night training? Respectable. Keep it short.'],
      friend: ['{n}. You have earned my respect.', 'You train well, {n}.'], best: ['We are a team now. Tell no one.', 'I would fight a god for your grades.'],
      pat: ['…Acceptable.', 'Hmph.', '…Again.', 'I felt that. Barely.'], held: ['RELEASE ME.', 'You cannot contain this power!', 'Put. Me. Down.'],
      land: ['Crater acquired.', 'Not even a scratch.', 'That was a warm-up.'], dizzy: ['…The room spins. Stop.'], wake: ['I was meditating. Not sleeping.'],
    },
  };
  // What each look says when the study state changes: [focus block done, task done, focus starts, break starts].
  const EVENTS = { pink: ['Focus block done! You did it! 🎉', 'Crossed off! ✨ So proud of you.', 'Focus time. I’ll be super quiet 🤫', 'Break! Stretch with me~'],
    ember: ['Block done. Not bad. 🔥', 'One less task. Good.', 'Focus time. Don’t make me angry.', 'Break. Earned it.'],
    jiren: ['Training complete. Power rising.', 'One opponent down.', 'Focus. I will stand guard.', 'Rest is part of training.'] };

  // ----- state -----
  let skin = 'pink', name = '', areas = [], walkOn = true, quiet = false, prev = null;
  let x = 300, y = 200, vx = 0, vy = 0, mode = 'air', modeT = 0, next = 2, dir = -1, target = 0, frameT = 0, talkAt = 0, sayT = 0;
  let love = 0; try { love = JSON.parse(localStorage.getItem('tempo:buddy') || '{}').love || 0; } catch { /* fresh buddy */ }
  const keepLove = () => { try { localStorage.setItem('tempo:buddy', JSON.stringify({ love })); } catch { /* storage full: forget it */ } };
  const L = k => LINES[skin][k];
  const area = () => {
    if (demo) return { x: 0, y: 0, width: innerWidth, height: innerHeight - 18 };
    return areas.find(a => x >= a.x && x < a.x + a.width) || areas.reduce((b, a) => (Math.abs(a.x + a.width / 2 - x) < Math.abs(b.x + b.width / 2 - x) ? a : b), areas[0] || { x: 0, y: 0, width: 1280, height: 720 });
  };
  const S = () => SKINS[skin];
  function setSkin(s) {
    skin = SKINS[s] ? s : 'pink';
    spr.innerHTML = S().html; bud.classList.toggle('ember', skin === 'ember'); bud.classList.toggle('jiren', skin === 'jiren');
    bud.style.width = S().w + 'px'; bud.style.height = S().h + 'px';
    if (B) bud.style.transform = `translate(${(BW - S().w) / 2}px,${BH - S().h}px)`; // feet at the window's bottom centre; the window moves
  }
  function setMode(m) {
    mode = m; modeT = 0;
    bud.classList.remove('idle', 'walk', 'held', 'sleep', 'down');
    if (['idle', 'walk', 'held', 'sleep', 'down'].includes(m)) bud.classList.add(m);
    if (m === 'idle') next = rnd(2, quiet ? 9 : 5);
    frame(m === 'sleep' || m === 'down' ? (dir < 0 ? 'fallL' : 'fallR') : 'idle');
  }
  const frame = f => { if (skin !== 'ember') spr.dataset.f = f; };
  const flash = cls => { bud.classList.remove(cls); void bud.offsetWidth; bud.classList.add(cls); setTimeout(() => bud.classList.remove(cls), 1500); };
  function talk(text, ms = 4200) {
    if (!text) return;
    say.textContent = text.replace('{n}', name || 'friend'); say.classList.add('on');
    clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove('on'), ms);
  }
  function fx(glyph, n = 4, cls = '') {
    if (still) return;
    for (let i = 0; i < n; i++) setTimeout(() => {
      const f = document.createElement('span');
      f.className = 'fx ' + cls; f.textContent = glyph; f.style.setProperty('--x', rnd(-26, 26).toFixed(0) + 'px');
      bud.append(f); setTimeout(() => f.remove(), 2500);
    }, i * 140);
  }
  // Passive chatter: time of day, what is due, friendship lines once it likes you enough.
  function chatter() {
    const h = new Date().getHours(), st = prev || {}, pool = [...L('gen')];
    if (h >= 5 && h < 11) pool.push(...L('morning')); if (h >= 22 || h < 4) pool.push(...L('night'), ...L('night'));
    if (love >= 10) pool.push(...L('friend')); if (love >= 40) pool.push(...L('best'));
    if (st.late) pool.push(`Psst… ${st.late} overdue task${st.late === 1 ? '' : 's'}.`);
    if (st.today) pool.push(`${st.today} thing${st.today === 1 ? '' : 's'} due today. We can do it!`);
    if (st.streak > 1) pool.push(`Day ${st.streak} streak! 🔥 Keep it going.`);
    talk(pick(pool));
  }

  // ----- the study state from the Tempo window -----
  function onState(s) {
    const p = prev; prev = s; name = s.name || name;
    quiet = !!(s.run && s.mode === 'focus');
    if (!p) return talk(name ? `Hi ${name}! 💗` : 'Hi hi!');
    if (s.sessions > p.sessions) { cheer(); talk(EVENTS[skin][0]); return; }
    if (s.done > p.done) { cheer(); talk(EVENTS[skin][1]); return; }
    if (s.run && !p.run) talk(EVENTS[skin][s.mode === 'focus' ? 2 : 3]);
    if (s.lock && !p.lock) talk('Ember locked the break room… one task and it opens!');
  }
  function cheer() { if (mode === 'sleep') setMode('idle'); flash('cheer'); fx(skin === 'jiren' ? '✦' : '✨', 5, skin === 'jiren' ? 'ki' : ''); }
  // Jiren hits the ground hard: a ring of force and a little debris.
  function shock() {
    if (still) return;
    const r = document.createElement('i'); r.className = 'shock'; bud.append(r); setTimeout(() => r.remove(), 700);
    fx('•', 5, 'rock');
  }

  // ----- placing: move the window (desktop) or the sprite (stage) -----
  let lastX = NaN, lastY = NaN;
  function place() {
    if (B) { const wx = Math.round(x - BW / 2), wy = Math.round(y - BH); if (wx !== lastX || wy !== lastY) { lastX = wx; lastY = wy; B.move(wx, wy); } }
    else bud.style.transform = `translate(${(x - S().w / 2).toFixed(1)}px,${(y - S().h).toFixed(1)}px)`;
  }

  // ----- pointer: pat, carry, throw -----
  let grab = null, hist = [], pats = [];
  const pt = e => (B ? [e.screenX, e.screenY] : [e.clientX, e.clientY]);
  bud.addEventListener('pointerenter', () => B?.mouse(true));
  bud.addEventListener('pointerleave', () => { if (!grab) B?.mouse(false); });
  bud.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    bud.setPointerCapture(e.pointerId);
    const [px, py] = pt(e);
    grab = { ox: px - x, oy: py - y, sx: px, sy: py, t: performance.now(), moved: false, was: mode }; hist = [[px, py, performance.now()]];
  });
  bud.addEventListener('pointermove', e => {
    if (!grab) return;
    const [px, py] = pt(e), now = performance.now();
    if (!grab.moved && Math.hypot(px - grab.sx, py - grab.sy) > 5) { grab.moved = true; setMode('held'); bud.classList.add('held'); talk(pick(L('held')), 2200); }
    if (!grab.moved) return;
    x = px - grab.ox; y = py - grab.oy; hist.push([px, py, now]); while (hist.length > 2 && now - hist[0][2] > 90) hist.shift();
    const lean = Math.max(-35, Math.min(35, (hist.at(-1)[0] - hist[0][0]) * .6));
    spr.style.transform = still ? '' : `rotate(${lean.toFixed(1)}deg)`; place();
  });
  const release = e => {
    if (!grab) return;
    const g = grab; grab = null; bud.classList.remove('held');
    if (!g.moved) return patted();
    const a = hist[0], b = hist.at(-1), dt = Math.max(16, b[2] - a[2]) / 1000, cap = 2400;
    vx = Math.max(-cap, Math.min(cap, (b[0] - a[0]) / dt)); vy = Math.max(-cap, Math.min(cap, (b[1] - a[1]) / dt));
    setMode('air'); frame(vx < 0 ? 'fallL' : 'fallR');
    if (e && !bud.matches(':hover')) B?.mouse(false);
  };
  bud.addEventListener('pointerup', release);
  bud.addEventListener('pointercancel', release);
  function patted() {
    const now = Date.now(); pats = pats.filter(t => now - t < 2500); pats.push(now);
    if (mode === 'sleep') { setMode('idle'); talk(pick(L('wake'))); return; }
    love++; keepLove(); flash('pat'); fx(skin === 'ember' ? '🔥' : skin === 'jiren' ? '✦' : '💗', 3, skin === 'jiren' ? 'ki' : '');
    talk(pats.length >= 6 ? pick(L('dizzy')) : love === 10 ? 'We’re friends now! 💞' : love === 40 ? 'Best friends!! 💖' : pick(L('pat')), 2400);
  }
  bud.addEventListener('dblclick', () => B?.openApp());
  bud.addEventListener('contextmenu', e => { e.preventDefault(); B?.menu(walkOn); });

  // ----- the loop -----
  let last = performance.now();
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000), a = area(), floor = a.y + a.height, lo = a.x + 36, hi = a.x + a.width - 36;
    last = now; modeT += dt;
    if (mode === 'air') {
      vy += G * dt; vx *= 1 - .25 * dt; x += vx * dt; y += vy * dt;
      if (x < lo || x > hi) { x = Math.max(lo, Math.min(hi, x)); vx = -vx * .5; }
      if (y - S().h < a.y) { y = a.y + S().h; vy = Math.abs(vy) * .3; }
      if (!still) spr.style.transform = `rotate(${(modeT * vx * .5).toFixed(1)}deg)`;
      if (y >= floor) {
        y = floor; spr.style.transform = '';
        if (vy > 700) { vy = -vy * .38; vx *= .7; flash('land'); }
        else { vx = vy = 0; dir = Math.sign(x - (lo + hi) / 2) || 1; setMode('down'); flash('land'); talk(pick(L('land')), 2200); if (skin === 'jiren') shock(); }
      }
    } else if (mode === 'down') { if (modeT > 1.4) { setMode('idle'); flash('pat'); } }
    else if (mode === 'walk') {
      const step = S().speed * dt * dir; x += step;
      if ((dir > 0 && x >= target) || (dir < 0 && x <= target) || x <= lo || x >= hi) { x = Math.max(lo, Math.min(hi, x)); setMode('idle'); }
      if (skin === 'jiren') frame('step'); // one still that wobbles side to side (CSS), instead of two alternating steps
      else { frameT += dt; if (frameT > .24) { frameT = 0; frame(spr.dataset.f === 'step' ? 'idle' : 'step'); } }
      bud.classList.toggle('flip', dir > 0);
    } else if (mode === 'idle') {
      y = floor; x = Math.max(lo, Math.min(hi, x));
      if (modeT > next) {
        const r = Math.random();
        if (walkOn && !still && r < (quiet ? .15 : .55)) { dir = Math.random() < .5 ? -1 : 1; target = Math.max(lo, Math.min(hi, x + dir * rnd(60, 360))); setMode('walk'); }
        else if (r < .75) { dir = -dir; bud.classList.toggle('flip', dir > 0); setMode('idle'); }
        else setMode('idle');
      }
    } else if (mode === 'sleep') { y = floor; if (modeT % 2.4 < dt) fx('z', 1, 'zz'); }
    if (mode !== 'held' && mode !== 'air' && now / 1000 > talkAt) {
      talkAt = now / 1000 + (demo ? rnd(6, 10) : quiet ? rnd(420, 600) : rnd(50, 130));
      if (mode !== 'sleep' && !(quiet && Math.random() < .7)) chatter();
    }
    place(); requestAnimationFrame(tick);
  }

  // ----- start: fall in from above, then live -----
  function start(cfg, list, idle) {
    setSkin(cfg?.skin || Q.get('skin') || 'pink'); name = cfg?.name || '';
    areas = list || []; const a = area();
    x = a.x + a.width - (demo ? a.width * .3 : 180); y = a.y + (demo ? 40 : a.height * .35); vx = demo ? -260 : -320; vy = 0;
    setMode('air'); talk('Wheee~!', 1800); talkAt = performance.now() / 1000 + (demo ? 3 : 20);
    if (idle > 300) setTimeout(() => setMode('sleep'), 3000);
    place(); requestAnimationFrame(t => { last = t; tick(t); });
  }
  if (B) {
    B.on('buddy:cfg', c => { setSkin(c.skin); name = c.name || name; });
    B.on('buddy:areas', l => { areas = l; });
    B.on('buddy:state', onState);
    B.on('buddy:idle', s => {
      if (s > 300 && (mode === 'idle' || mode === 'walk')) { setMode('sleep'); talk('Zzz…', 2000); } // away for 5 minutes: nap
      else if (s < 20 && mode === 'sleep' && modeT > 20) { setMode('idle'); talk(pick(L('wake'))); }
    });
    B.on('buddy:cmd', c => {
      if (c === 'walk' || c === 'stay') { walkOn = c === 'walk'; talk(walkOn ? 'Walkies! 🐾' : 'Okay, I’ll stay right here.'); if (!walkOn && mode === 'walk') setMode('idle'); }
      if (c === 'nap') { setMode('sleep'); talk('Nap time… zzz', 2000); }
    });
    B.hello().then(h => start(h?.cfg, h?.areas, h?.idle || 0), () => start(null, [], 0));
  } else start(null, [], 0);
})();
