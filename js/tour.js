// Tutorials: a short guided tour of each tab, the first time it opens. The page is blurred except the thing being explained
// (a ring marks it) and a card on the opposite side explains it; the card slides across when the spotlight changes side.
// Skip ends one tour, "Don't show tutorials" turns them all off; Settings > Tutorials replays any of them. Finishing every
// tour pays 100 points and the Tour guide medal once (through the server when signed in: the 'tutorial' event).
// S.tour: { seen: { page: t }, done: { page: t }, off, auto, rewarded }
'use strict';
(() => {
  // [selector (or list, first visible wins; null = no spotlight), title, text]
  const T = {
    home: ['Home', [[null, 'Welcome to Tempo', 'Home is your study desk: what is next, today’s numbers and quick ways in. This short tour shows what is where.'],
      ['.home-main', 'Your day at a glance', 'Next up, today’s goal and your daily quests. Clear all three quests for XP and a streak freeze.'],
      ['#top .tagc', 'Streak and level', 'The flame is your daily streak (the ice cubes are freezes that cover a missed day). LV is your level from XP.'],
      ['#ptsChip', 'Points', 'Points come from finished to-dos and medals. Spend them in the Shop. Signed in, Tempo’s server keeps them safe.'],
      ['[data-act="capture"]', 'Quick capture', 'Press C anywhere to jot a thought, task or note without leaving what you are doing. Ctrl K jumps to anything.']]],
    todo: ['To-do', [[null, 'To-do', 'Your tasks, with Ember keeping you honest. Each finished task pays a point (up to 20 a day).'],
      [['.t-in', '.todo-main .inp', '.todo-main'], 'Add a task', 'Type a task and press Enter. Add a date or time to get a reminder.'],
      [['.tlist', '.todo-main'], 'Cross it off', 'Click a task to finish it. Pick one as the frog of the day: eat it before noon for 3 points.'],
      [['.todo-side', '.t-ember'], 'Ember', 'Leave the list alone for days and Ember gets grumpy, then locks the break room until you finish something.']]],
    learn: ['Learn', [[null, 'Learn', 'Courses are winding paths of short lessons: read a little, answer a little. Missed questions come back.'],
      ['.co-side', 'Your courses', 'Every course lives here. Make one from your notes, with AI, or as a simple checklist.'],
      [['.pnode.cur', '.path'], 'The path', 'Lessons unlock in order. Press Start or Continue to play the next one.'],
      ['.pnode.add', 'Add lessons', 'The + at the end adds more lessons from your notes, joined right onto the path.']]],
    board: ['Big Archive', [[null, 'The Big Archive', 'An endless board for mind maps, sticky notes, pictures and arrows. Make one board per subject.'],
      [['.nf-plus', '.nf-add', '.nfront'], 'New board', 'Start a board here. Inside, draw, drop sticky notes, paste pictures and connect them with arrows.'],
      [['.nf-grid', '.nfront'], 'Your boards', 'Open any board to keep building it. Everything saves on its own.']]],
    calendar: ['Calendar', [[null, 'Calendar', 'Classes, exams and plans in one place, with reminders when they start.'],
      [['.cal-g', '.cal'], 'Your month', 'Click a day to add an event. Exams get a countdown and an autopsy afterwards.'],
      [['#page .ph .btn', '#page .ph'], 'Plan ahead', 'Add events and let Tempo plan your study week around them.']]],
    notes: ['Notes', [[null, 'Notes', 'Topics hold your notes. Write in plain words; Tempo turns them into flashcards, quizzes and lessons.'],
      [['.nf-plus', '.nf-add', '.nfront'], 'Make a topic', 'One topic per subject or chapter. Inside it, notes can have sub-notes.'],
      [['.nf-grid', '.nfront'], 'Your topics', 'Open a topic to write. The page flows like a document; the Block button adds code, math, diagrams and tables.'],
      [['.nf-ask', '.nfront'], 'Key points', 'Write **bold** key terms or “Term: definition” lines: they become questions and flashcards automatically.']]],
    lost: ['Lost & found', [[null, 'Lost & found', 'Every “I’m lost” marker you drop while studying lands here, so confusion never gets forgotten.'],
      [['#page .card', '#page .ph'], 'Clear them up', 'Open a marker to jump back to the exact spot, then mark it solved once it clicks.']]],
    cards: ['Flashcards', [[null, 'Flashcards', 'Spaced repetition: cards you know come back later, cards you miss come back soon.'],
      [['.dk-stack', '#page .ph'], 'Decks', 'Cards live in decks. Bold terms in your notes become cards with one click.'],
      [['#page .ph .btn', '#page .ph'], 'Review', 'Say the answer, flip with Space, then grade yourself. A few minutes a day is enough.']]],
    quiz: ['Quiz', [[null, 'Quiz', 'Make a quiz on anything and retake it whenever you like. Every quiz is saved.'],
      ['.q-src', 'Three ways in', 'Ask the AI about any topic, build one from a Notes topic, or warm up with study skills.'],
      ['.q-lib', 'Your quizzes', 'Saved quizzes, grouped by topic, with your best score. Wrong answers get a quick autopsy.']]],
    tutor: ['AI Tutor', [[null, 'AI Tutor', 'Ask questions, get explanations, or have it quiz you. It can read the note you are on.'],
      [['#page textarea', '#page .chat', '#page .card'], 'Ask anything', 'Type a question or paste a picture. Tempo answers; Professor and Specialist step in for harder topics on the Pro and Scholar plans. Needs a Google sign-in.']]],
    progress: ['Progress', [[null, 'Progress', 'Your streaks, level, medals, recent sessions and the weekly recap.'],
      [['#page .stats', '#page .card'], 'Your numbers', 'Day streak, week streak, focus minutes and more. They count up as you study.'],
      [['.ap-card', '#page .card:last-child'], 'Exam autopsy', 'Log a real exam to see why points were lost, with tips for next time.']]],
    leaderboard: ['Leaderboard', [[null, 'Leaderboard', 'Everyone signed in with Google, ranked by points earned. Focus time breaks ties.'],
      [['.ldb-scope'], 'Which board', 'Regional and national boards use the country and region you pick. International is everyone.'],
      [['.ldb-right', '.ldb-gate'], 'You and your titles', 'Your place, the gap to the next player, and the rank titles: Maestro, Virtuoso, Soloist, First Chair, In Rhythm.'],
      [['.ldb-left'], 'This month', 'How many players joined, the week’s rising stars and everyone’s focus time together.']]],
    music: ['Music', [[null, 'Music', 'Focus sounds that work offline, and Spotify when you connect it.'],
      [['.mu-grid', '#page .card'], 'Pick a sound', 'Rain, brown noise, café and more. The player bar keeps it going on every tab.']]],
    break: ['Break room', [[null, 'Break room', 'Short games and a quiet clock for real breaks. More games come from the Shop.'],
      [['.gcard', '#page .card'], 'Play a little', 'Keep breaks short. If Ember locks this room, finish a to-do to open it again.']]],
    shop: ['Shop', [[null, 'Shop', 'Spend points on UI themes, games, cursors, desk buddies, avatars and frames.'],
      [['.shp-wallet'], 'Your wallet', 'Your points and where they came from. Signed in, buying is checked by Tempo’s server.'],
      [['.shp-all'], 'Browse everything', 'Search, filter what you can afford, and preview anything before you buy.']]],
    profile: ['Profile', [[null, 'Your profile', 'Your level, medals, records, study clock and the locker for your cosmetics.'],
      [['.pf-ava'], 'Your picture', 'Hover your picture and press + to upload a photo, use your Google picture or a shop avatar.'],
      [['.medals'], 'Medals', 'Win them by studying. Any medal can become the title shown under your name.'],
      [['.pf-locker'], 'Locker', 'Wear what you bought: banner, avatar, frame, background, cursor and companions.']]],
    settings: ['Settings', [[null, 'Settings', 'Themes, your account, the AI tutor, notes and music, and your data.'],
      [['.set .card'], 'Look and feel', 'UI themes change the whole app. Colour themes repaint any of them.'],
      [['.tour-card'], 'Tutorials', 'Replay any tutorial here. Finish them all for 100 points and the Tour guide medal.'],
      [['.fb-card'], 'Feedback', 'Found a bug or have an idea? Send it straight to Tempo’s developer.']]],
  };
  window.TOURS = T;
  const st = () => (S.tour ||= { seen: {}, done: {}, off: false, rewarded: false });
  let run = null; // { id, i, dim, ring, card }

  const visible = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const find = sel => [].concat(sel || []).map(s => $(s)).find(visible) || null;

  function start(id, manual) {
    if (!T[id] || !S.profile || $('.lesson,.zen') || (!manual && $('.scrim:not(.out),.pop'))) return; // never over an open window
    end(false);
    const dim = document.createElement('div'), ring = document.createElement('div'), card = document.createElement('section');
    dim.className = 'tr-dim'; ring.className = 'tr-ring'; card.className = 'tr-card';
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', T[id][0] + ' tutorial');
    dim.onclick = () => replay(card, 'shake'); // the page waits until the tour moves on
    document.body.append(dim, ring, card);
    run = { id, i: 0, dim, ring, card, prev: document.activeElement };
    st().seen[id] = Date.now(); save();
    show();
  }
  function show() {
    const [title, steps] = T[run.id], [sel, h, p] = steps[run.i], el = find(sel), last = run.i === steps.length - 1;
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    run.el = el;
    run.card.innerHTML = `<div class="tr-head"><span class="tr-e" aria-hidden="true">${ember(30, 0)}</span><small class="mono">${esc(title)} · ${run.i + 1} of ${steps.length}</small>
        <button class="linkb tr-skip" data-tr="skip">Skip</button></div>
      <div class="tr-body" aria-live="polite"><h3>${esc(h)}</h3><p>${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p></div>
      <div class="tr-dots" aria-hidden="true">${steps.map((_, k) => `<i class="${k === run.i ? 'on' : k < run.i ? 'past' : ''}"></i>`).join('')}</div>
      <div class="tr-foot"><button class="linkb tr-off" data-tr="off">Don’t show tutorials</button><span class="grow"></span>
        ${run.i ? '<button class="btn sm ghost" data-tr="back">Back</button>' : ''}<button class="btn sm" data-tr="next">${last ? 'Done' : 'Next'}</button></div>`;
    run.card.onclick = e => { const k = e.target.closest('[data-tr]')?.dataset.tr; if (k) act(k); };
    replay(run.card.querySelector('.tr-body'), 'tr-in');
    requestAnimationFrame(place);
    $('[data-tr="next"]', run.card).focus({ preventScroll: true });
  }
  // The blur covers everything but a rounded hole around the target (an even-odd clip path), so it can be seen and clicked.
  function place() {
    if (!run) return;
    const W = innerWidth, H = innerHeight, el = run.el && run.el.isConnected ? run.el : null, r = el?.getBoundingClientRect();
    if (r) {
      const pad = 8, x = Math.max(2, r.left - pad), y = Math.max(2, r.top - pad), w = Math.min(W - 4, r.width + pad * 2), h = Math.min(H - 4, r.height + pad * 2), k = Math.min(14, w / 2, h / 2);
      run.dim.style.clipPath = `path(evenodd, 'M0 0H${W}V${H}H0Z M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z')`;
      Object.assign(run.ring.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      run.ring.hidden = false;
      run.card.dataset.side = r.left + r.width / 2 > W / 2 ? 'left' : 'right'; // the card sits on the side away from the target
    } else {
      run.dim.style.clipPath = 'none'; run.ring.hidden = true; run.card.dataset.side = 'mid';
    }
  }
  function act(k) {
    if (!run) return;
    const n = T[run.id][1].length;
    if (k === 'next') { if (run.i < n - 1) { run.i++; sfx.tap(); return show(); } return end(true); }
    if (k === 'back') { run.i = Math.max(0, run.i - 1); sfx.tap(); return show(); }
    if (k === 'skip') return end(false);
    if (k === 'off') { st().off = true; save(); end(false); toast('Tutorials are off. Turn them back on in Settings › Tutorials.'); }
  }
  function end(done) {
    if (!run) return;
    const { id, dim, ring, card, prev } = run; run = null;
    card.classList.add('out'); dim.classList.add('out'); ring.remove();
    setTimeout(() => { card.remove(); dim.remove(); }, 260);
    prev?.focus?.({ preventScroll: true });
    if (!done) return;
    st().done[id] = Date.now(); save(); sfx.ok();
    const left = Object.keys(T).filter(k => !st().done[k]).length;
    if (!left && !st().rewarded) {
      st().rewarded = true;
      award(100, 'Finished every tutorial', null, { k: 'tutorial' }); // the server pays it once ('tutorial' event); the medal follows in checkAch
      celebrate('🧭', 'Tour complete', '+100 points and the Tour guide medal'); checkAch(); chrome();
    } else toast(left ? `Tutorial done. ${left} more to find${st().rewarded ? '' : ', then 100 points and a medal'}.` : 'Tutorial done.');
    if (cur === 'settings') go('settings');
  }
  addEventListener('keydown', e => {
    if (!run) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(false); }
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest('button'))) { e.preventDefault(); act('next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); act('back'); }
  }, true);
  addEventListener('resize', () => requestAnimationFrame(place));
  document.addEventListener('scroll', () => requestAnimationFrame(place), true);

  // First visit of a tab: its tour, once (core.js go() calls this). Accounts that were busy before tutorials existed get a hint instead.
  window.tourAuto = id => {
    if (run) end(false);
    const s = st();
    if (s.auto == null) { s.auto = S.sessions.length < 3; save(); if (!s.auto) setTimeout(() => toast('New: a tutorial for every tab. Settings › Tutorials. Finish them all for 100 points.'), 1500); }
    if (!s.auto || s.off || s.seen[id] || !T[id]) return;
    setTimeout(() => { if (cur === id && !run && !$('.scrim:not(.out)') && !$('#app').hidden) start(id); }, 700);
  };
  ACT.tourPlay = el => { const id = el.dataset.p; if (!T[id]) return; closeModal(); go(id); setTimeout(() => start(id, true), 500); };
  ACT.tourAuto = el => { const s = st(); s.off = !s.off; if (!s.off) s.auto = true; save(); el.setAttribute('aria-checked', !s.off); sfx.tap(); };
  // Settings card: every tutorial by section, its state, and a progress bar toward the reward.
  window.tourCard = () => {
    const s = st(), ids = Object.keys(T), n = ids.filter(k => s.done[k]).length;
    const groups = shownNav().map(([h, items]) => [h, items.filter(([id]) => T[id])]).filter(([, xs]) => xs.length);
    return `<section class="card tour-card" style="grid-column:1/-1"><h2>Tutorials <span class="chip right">${n} / ${ids.length}</span></h2>
      <p class="muted">A short tour of every tab. Finish them all for 100 points and the Tour guide medal${s.rewarded ? ' (earned 🧭)' : ''}.</p>
      <div class="pbar" style="margin:12px 0 14px"><div><b style="width:${n / ids.length * 100}%"></b></div><span>${Math.round(n / ids.length * 100)}%</span></div>
      <div class="tour-groups">${groups.map(([h, xs]) => `<div><h3>${h}</h3><div class="tour-list">${xs.map(([id, label, ic], i) => `<button class="tour-it ${s.done[id] ? 'done' : ''}" style="--i:${i}" data-act="tourPlay" data-p="${id}">
        ${icon(ic, 17)}<span class="grow">${label}</span><small>${s.done[id] ? '✓ Done' : s.seen[id] ? 'Skipped' : 'New'}</small></button>`).join('')}</div></div>`).join('')}</div>
      <div class="row" style="margin-top:14px"><span class="grow"><b>Show tutorials on new tabs</b><br><small class="muted">Each tab’s tour opens the first time you visit it</small></span>
        <button class="tgl" role="switch" aria-label="Show tutorials on new tabs" aria-checked="${!s.off && s.auto !== false}" data-act="tourAuto"></button></div></section>`;
  };
})();
