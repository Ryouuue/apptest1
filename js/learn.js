// Learn: courses as a winding path of lessons. A lesson is played step by step (read, then answer); missed questions come back.
'use strict';
(() => {
  let sel = null, ls = null; // selected course id, running lesson
  const OFF = [0, 16, 24, 16, 0, -16, -24, -16], ROW = 124; // horizontal sway of the path in %, row height in px
  const course = () => S.courses.find(c => c.id === sel) || S.courses[0];
  const curIdx = c => { const i = c.ch.findIndex(x => !x.done); return i < 0 ? c.ch.length : i; };
  const any = a => a[Math.floor(Math.random() * a.length)];

  // The course shelf: a rounded side panel of pill-shaped courses (cover, name, progress ring), scrolling when there are many.
  let cq = '';
  const pct = c => (c.ch.length ? Math.round(c.ch.filter(x => x.done).length / c.ch.length * 100) : 0);
  const pill = (x, on, i) => `<button class="co-pill ${on ? 'on' : ''}" style="--i:${i}" data-act="courseSel" data-c="${x.id}" ${on ? 'aria-current="true"' : ''} title="${esc(x.name)}">
    <span class="co-cov">${coverArt({ id: x.id + x.name, title: x.name, cover: x.cover })}</span><span class="grow"><b>${esc(x.name)}</b><small class="muted">${x.ch.filter(y => y.done).length} of ${x.ch.length} lessons</small></span>
    <span class="co-ring" style="--p:${pct(x)}" aria-label="${pct(x)}% done">${pct(x) === 100 ? '🏆' : pct(x) + '%'}</span></button>`;
  const shelf = c => {
    const f = cq.toLowerCase(), list = S.courses.filter(x => !f || x.name.toLowerCase().includes(f));
    return `<aside class="co-side" aria-label="Your courses"><div class="co-h"><b>Courses</b><small class="muted">${S.courses.length}</small>
      <button class="icb sm right" data-act="courseNew" title="New course" aria-label="New course">${icon('plus', 18)}</button></div>
      ${S.courses.length > 4 ? `<label class="sr" for="coQ">Find a course</label><input class="inp co-q" id="coQ" placeholder="Find a course" value="${esc(cq)}" autocomplete="off">` : ''}
      <nav class="co-list" aria-label="Courses">${list.map((x, i) => pill(x, x === c, i)).join('') || '<p class="muted co-none">No course matches.</p>'}
      <button class="co-pill add" data-act="courseNew"><span class="co-cov">${icon('plus', 20)}</span><span class="grow"><b>New course</b><small class="muted">From a note, with AI, or a checklist</small></span></button></nav></aside>`;
  };
  const wire = root => { const qi = $('#coQ', root); if (qi) qi.oninput = () => { cq = qi.value; const at = qi.selectionStart; go('learn'); const n = $('#coQ'); n?.focus(); n?.setSelectionRange(at, at); }; $('.co-pill.on', root)?.scrollIntoView({ block: 'nearest' }); hydrate(root); };

  PAGES.learn = {
    render(root) {
      const c = course();
      if (!c) { root.innerHTML = `<div class="ph"><h1>Learn</h1></div><div class="learn">${shelf(null)}<div class="co-main"><div class="card empty" style="display:grid;justify-items:center;gap:12px;padding:50px">${ember(84)}<h2>No courses yet</h2><p>Turn a note into lessons, or let the tutor write a course.</p><button class="btn" data-act="courseNew">${icon('plus', 18)} New course</button></div></div></div>`; return wire(root); }
      sel = c.id;
      // n lessons plus the + node at the end, on one winding line (the stretch to the + is dashed: it is the next lesson to add)
      const n = c.ch.length, at = curIdx(c), done = c.ch.filter(x => x.done).length, pts = Array.from({ length: n + 1 }, (_, i) => [50 + OFF[i % 8], 62 + i * ROW]);
      const seg = i => `C${pts[i - 1][0]} ${pts[i - 1][1] + ROW / 2} ${pts[i][0]} ${pts[i][1] - ROW / 2} ${pts[i][0]} ${pts[i][1]}`;
      const d = pts.slice(0, n).map(([x, y], i) => (i ? seg(i) : `M${x} ${y}`)).join(' '), dn = n ? `M${pts[n - 1][0]} ${pts[n - 1][1]} ${seg(n)}` : '', [ax, ay] = pts[n];
      root.innerHTML = `<div class="ph"><h1>Learn</h1><button class="btn right" data-act="courseNew">${icon('plus', 18)} New course</button></div>
        <div class="learn">${shelf(c)}<div class="co-main">
        <section class="unit"><div class="grow" style="min-width:200px"><small class="mono">COURSE · ${done} OF ${n} LESSONS</small><h2>${esc(c.name)}</h2>
          <div class="pbar" style="margin-top:8px"><div><b style="width:${done / n * 100}%"></b></div><span>${Math.round(done / n * 100)}%</span></div></div>
          ${at < n ? `<button class="btn big" data-act="lessonGo" data-i="${at}">${done ? 'Continue' : 'Start'} ${icon('right')}</button>` : '<span style="font-size:40px" title="Course complete">🏆</span>'}
          <button class="icb" style="color:inherit" data-act="courseDel" data-c="${c.id}" aria-label="Delete course ${esc(c.name)}">${icon('trash', 18)}</button></section>
        <div class="path" style="height:${(n + 1) * ROW + 40}px"><svg viewBox="0 0 100 ${(n + 1) * ROW + 40}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/><path class="pnext" d="${dn}"/></svg>
        ${c.ch.map((x, i) => {
          const [px, py] = pts[i], steps = x.steps?.length, st = x.done ? 'done' : i === at ? 'cur' : steps ? 'lock' : '', left = OFF[i % 8] > 0;
          return `${i === at ? `<span class="pstart" style="left:${px}%;top:${py}px" aria-hidden="true">START</span>` : ''}
            <button class="pnode ${st}" style="left:${px}%;top:${py}px;--i:${i}" data-act="lessonGo" data-i="${i}" aria-label="Lesson ${i + 1}: ${esc(x.t)}, ${x.done ? 'done' : st === 'lock' ? 'locked' : 'ready'}">${x.done ? icon('check', 28, 3) : st === 'lock' ? icon('lock', 24) : i + 1}</button>
            <div class="plabel ${left ? 'l' : ''}" style="top:${py}px;${left ? `right:calc(${100 - px}% + 52px)` : `left:calc(${px}% + 52px)`}">${esc(x.t)}<small>${steps ? steps + ' steps' : 'checklist'}${x.best != null ? ' · best ' + x.best + '%' : ''}</small></div>`;
        }).join('')}
          <button class="pnode add" style="left:${ax}%;top:${ay}px;--i:${n}" data-act="lessonAdd" aria-label="Add lessons from your notes">${icon('plus', 26, 2.6)}</button>
          <div class="plabel ${OFF[n % 8] > 0 ? 'l' : ''}" style="top:${ay}px;${OFF[n % 8] > 0 ? `right:calc(${100 - ax}% + 52px)` : `left:calc(${ax}% + 52px)`}">Add a lesson<small>from your notes</small></div></div></div></div>`;
      wire(root);
      // Follow progress: a newly opened (or grown) course scrolls to the current lesson, or to the + when all are done.
      if (jump || seen !== c.id) { seen = c.id; jump = false; const t = $('.pnode.cur', root) || $('.pnode.add', root); requestAnimationFrame(() => t?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' })); }
    },
  };
  let seen = null, jump = false;
  ACT.courseSel = el => { sel = el.dataset.c; go('learn'); };
  ACT.courseDel = el => {
    const i = S.courses.findIndex(c => c.id === el.dataset.c), [gone] = S.courses.splice(i, 1);
    sel = null; save(); sfx.trash(); go('learn');
    toast('Course deleted.', '', ['Undo', () => { S.courses.splice(i, 0, gone); sel = gone.id; save(); if (cur === 'learn') go('learn'); }]);
  };
  ACT.lessonGo = el => {
    const c = course(), i = +el.dataset.i, ch = c.ch[i];
    if (!ch.steps?.length) { // checklist chapter: just tick it
      ch.done = !ch.done; save(); ch.done ? sfx.ok() : sfx.tap();
      if (ch.done && !ch.xp) { ch.xp = true; addXp(15); }
      checkAch(); return go('learn');
    }
    if (i > curIdx(c)) { replay(el, 'shake'); sfx.bad(); return toast('Finish the lesson before this one first.'); }
    startLesson(c, i);
  };

  // ----- lesson player -----
  function startLesson(c, i) {
    const ch = c.ch[i], el = document.createElement('div');
    el.className = 'lesson'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Lesson: ' + ch.t);
    document.body.append(el);
    ls = { c, ch, el, queue: ch.steps.map(s => ({ ...s })), total: ch.steps.length, n: 0, pick: null, checked: false, right: 0, t0: Date.now(), prev: document.activeElement };
    step();
  }
  function step() {
    const s = ls.queue[0], isQ = !!s.q, ok = ls.pick === s.a;
    ls.el.innerHTML = `<div class="l-top"><button class="icb" data-act="lessonQuit" aria-label="Leave lesson">${icon('x')}</button>
      <div class="lbar" role="progressbar" aria-label="Lesson progress" aria-valuemin="0" aria-valuemax="${ls.total}" aria-valuenow="${ls.n}"><b style="width:${ls.n / ls.total * 100}%"></b></div><span class="mono muted">${Math.min(ls.n + 1, ls.total)} / ${ls.total}</span>
      <button class="btn sm ghost lostb" data-act="lost" data-src="learn" data-c="${ls.c.id}" data-i="${ls.c.ch.indexOf(ls.ch)}" data-n="${Math.min(ls.n + 1, ls.total)}" title="Drop a quiet marker on this step and keep going">${icon('lost', 16)} I'm lost</button></div>
      <div class="l-body"><div class="l-card ${ls.checked ? 'still' : ''}">${isQ ? `<small class="mono muted">${s.again ? 'ONE MORE TRY' : 'CHECK YOURSELF'}</small><h2 id="lq" class="rich">${L.mdInline(s.q)}</h2><div role="radiogroup" aria-labelledby="lq">${s.o.map((o, k) =>
        `<button class="qo ${ls.checked ? (k === s.a ? 'ok' : k === ls.pick ? 'no' : '') : k === ls.pick ? 'on' : ''}" role="radio" aria-checked="${k === ls.pick}" data-act="lessonPick" data-i="${k}" style="--i:${k}" ${ls.checked ? 'disabled' : ''}><span class="key">${k + 1}</span><span class="rich">${L.mdInline(o)}</span></button>`).join('')}</div>`
      : `<div class="mdv">${L.md(s.read)}</div>`}</div></div>
      <div class="l-foot ${ls.checked ? (ok ? 'ok' : 'no') : ''}">${ls.checked ? `<div class="fb rich" role="status"><b>${ok ? any(['Nice.', 'Exactly.', 'You got it.']) : 'Not quite.'}</b>${L.mdInline(ok ? s.why || '' : `Answer: ${s.o[s.a]}. ${s.why || ''}`)}</div>`
      : `<span class="grow muted mono">${isQ ? `Keys 1–${s.o.length} · Enter to check` : 'Enter to continue'}</span>`}
      <button class="btn big ${ls.checked && ok ? 'good' : ''}" id="lgo" data-act="lessonNext" ${isQ && ls.pick == null ? 'disabled' : ''}>${!isQ || ls.checked ? 'Continue' : 'Check'} ${icon('right')}</button></div>`;
    hydrate(ls.el); window.mdEnhance?.(ls.el); // math, code and diagrams in lessons render instead of showing as code
    ($('#lgo:not(:disabled)', ls.el) || $('.qo', ls.el)).focus();
  }
  ACT.lessonPick = el => {
    if (ls.checked) return;
    ls.pick = +el.dataset.i; sfx.pick();
    $$('.qo', ls.el).forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); });
    $('#lgo', ls.el).disabled = false;
  };
  ACT.lessonNext = () => {
    if (!ls || ls.done) return;
    const s = ls.queue[0];
    if (s.q && !ls.checked) {
      if (ls.pick == null) return;
      ls.checked = true;
      if (ls.pick === s.a) { if (!s.again) ls.right++; sfx.ok(); } else sfx.bad();
      return step();
    }
    ls.queue.shift();
    if (s.q && ls.pick !== s.a && (s.again || 0) < 2) ls.queue.push({ ...s, again: (s.again || 0) + 1 }); // a missed question comes back at the end
    else ls.n++;
    ls.pick = null; ls.checked = false;
    ls.queue.length ? step() : finish();
  };
  function finish() {
    const { c, ch } = ls, qn = ch.steps.filter(s => s.q).length, acc = qn ? Math.round(ls.right / qn * 100) : 100, stars = acc >= 90 ? 3 : acc >= 60 ? 2 : 1;
    const first = !ch.done, mins = Math.max(1, Math.round((Date.now() - ls.t0) / 60000)), xp = first ? 20 + ls.right * 2 : 5;
    ls.done = true; ls.courseDone = first && c.ch.every(x => x === ch || x.done);
    ch.done = true; ch.best = Math.max(ch.best || 0, acc);
    S.lessons.push({ d: today(), t: Date.now(), c: c.name, ch: ch.t }); dayState().lessons++;
    ls.el.innerHTML = `<div class="l-body"><div class="l-card" style="text-align:center"><div class="stars" role="img" aria-label="${stars} of 3 stars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}" style="--i:${i}">⭐</span>`).join('')}</div>
      <h1 style="margin:14px 0 6px">Lesson <span class="hl">complete</span></h1><p class="muted">${esc(ch.t)}</p>
      <div class="stats" style="grid-template-columns:repeat(3,1fr);margin:26px 0;text-align:left"><div class="stat"><small>Accuracy</small><div class="big">${acc}%</div></div><div class="stat"><small>Earned</small><div class="big">+${xp + mins * 2} <small>XP</small></div></div><div class="stat"><small>Time</small><div class="big">${mins} <small>min</small></div></div></div>
      <button class="btn big" id="lgo" data-act="lessonClose">Continue ${icon('right')}</button></div></div>`;
    $('#lgo', ls.el).focus(); sfx.win(); confetti(); addXp(xp); logSession(mins, 'Lesson');
  }
  ACT.lessonClose = () => {
    if (!ls) return;
    const { c, courseDone, prev } = ls;
    ls.el.remove(); ls = null; prev?.focus?.();
    if (cur === 'learn') go('learn');
    if (courseDone) { celebrate('🎓', c.name, 'Course complete'); notify('Course complete: ' + c.name, '🎓', true); checkAch(); }
  };
  ACT.lessonQuit = () => {
    if (!ls) return;
    if (ls.done) return ACT.lessonClose();
    const m = modal(`<h2>Leave this lesson?</h2><p class="muted">Progress inside the lesson is not saved. Finished lessons stay finished.</p>
      <div class="foot"><button class="btn" data-act="closeModal" autofocus>Keep learning</button><button class="btn ghost" id="l-leave">Leave</button></div>`);
    $('#l-leave', m).onclick = () => { closeModal(); ACT.lessonClose(); };
  };
  addEventListener('keydown', e => {
    if (!ls || $('.scrim:not(.out)')) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); return ACT.lessonQuit(); }
    if (e.key === 'Enter') { e.preventDefault(); return ls.done ? ACT.lessonClose() : ACT.lessonNext(); }
    const s = ls.queue[0];
    if (!ls.done && s.q && !ls.checked && e.key >= '1' && e.key <= String(s.o.length)) $$('.qo', ls.el)[e.key - 1].click();
  });

  // ----- picking notes: a Notes topic first, then the notes (sub-topics) inside it, in their tree order. Learn and Quiz use it. -----
  const tKids = (tid, pid = null) => S.notes.filter(n => n.topic === tid && (S.notes.some(x => x.id === n.parent) ? n.parent : null) === pid).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  const tTree = (tid, pid = null, d = 0) => tKids(tid, pid).flatMap(n => [{ n, d }, ...tTree(tid, n.id, d + 1)]);
  const ROLE = (i, k) => (k >= 3 && i === k - 1 ? ['sum', 'Summary'] : i < 2 && k >= 3 ? ['con', 'Concept'] : ['mat', 'Material']);
  // o: { title, sub, cta, head (html above, e.g. tabs), wire(m), topic (start inside it), all (pre-tick every note), name (ask for a name),
  //      extra (html under the list), tip (html beside the list), ai (shows the "Summarize with AI" switch with this line under it;
  //      ctaAi: the button text while it is on), done({ notes, name, tp, m, ai }) -> may throw an Error with a message to show }
  function notePicker(o) {
    let tp = S.topics.find(t => t.id === o.topic) || null, ai = false;
    const cta = () => (ai && o.ctaAi) || o.cta;
    const aiSwitch = () => (o.ai ? `<button type="button" class="np-ai ${ai ? 'on' : ''}" data-np="ai" role="switch" aria-checked="${ai}"><span class="np-ai-i">${icon('spark', 18)}</span><span class="grow"><b>Summarize with AI</b><small>${o.ai}</small></span><span class="np-sw" aria-hidden="true"><i></i></span></button>` : '');
    const paint = () => {
      const rows = tp ? tTree(tp.id) : [];
      const topics = S.topics.map((t, i) => { const k = S.notes.filter(n => n.topic === t.id).length;
        return `<button class="np-topic" data-np="tp" data-id="${t.id}" style="--i:${i}" ${k ? '' : 'disabled'}><span class="np-cov">${coverArt(t)}</span><b>${esc(t.title)}</b><small class="muted">${k ? `${k} note${k === 1 ? '' : 's'}` : 'No notes yet'}</small></button>`; }).join('');
      const m = modal(`${o.head || ''}<h2>${o.title}</h2>${!tp ? `<p class="muted np-sub">${o.sub}</p>${topics ? `<div class="np-topics">${topics}</div>` : `<div class="empty">${ember(56)}<br>No Notes topics yet. Write some notes first.<br><button class="btn sm" style="margin-top:12px" data-act="go" data-p="notes">Open Notes</button></div>`}`
        : `<div class="np-body ${o.tip ? 'has-tip' : ''}"><div class="np-main"><div class="np-top"><button type="button" class="btn sm ghost" data-np="back">${icon('left', 15)} Topics</button><b class="grow">${esc(tp.title)}</b><button type="button" class="linkb" data-np="all">Select all</button></div>
          <ul class="np-list" aria-label="Notes in ${esc(tp.title)}">${rows.map(({ n, d }, i) => `<li style="--d:${d};--i:${i}"><label class="np-row"><input type="checkbox" value="${n.id}" ${o.all ? 'checked' : ''}><span class="np-t">${esc(n.title || 'Untitled')}<small class="muted">${L.plain(n.body).split(' ').filter(Boolean).length} words · ${L.facts([n]).length} key points</small></span><span class="np-role"></span></label></li>`).join('') || '<li class="muted">This topic has no notes yet.</li>'}</ul>
          ${o.tip ? '' : aiSwitch()}${o.name ? `<label class="f" for="np-name">Name</label><input class="inp" id="np-name" maxlength="60" value="${esc(tp.title)}">` : ''}${o.extra || ''}
          <p class="err" role="alert"></p><div class="foot"><button type="button" class="btn" data-np="go">${cta()}</button></div></div>${o.tip ? `<aside class="np-tip">${aiSwitch()}${o.tip}</aside>` : ''}</div>`}`, 'np-modal' + (tp && o.tip ? ' np-wide' : ''));
      o.wire?.(m);
      const boxes = () => $$('.np-list input', m), err = t => { $('.err', m).textContent = t; replay(m, 'shake'); sfx.bad(); };
      // Each ticked note shows the part it plays in the path: the first two explain the concept, the last sums up, the rest is the material.
      const roles = () => { const on = boxes().filter(b => b.checked); boxes().forEach(b => { const i = on.indexOf(b), r = b.closest('label').querySelector('.np-role'); if (i < 0) { r.innerHTML = ''; return; } const [c, t] = ROLE(i, on.length); r.innerHTML = `<span class="np-k ${c}">${i + 1} · ${t}</span>`; }); };
      m.onchange = roles; roles();
      m.onclick = async e => {
        const b = e.target.closest('[data-np]'); if (!b) return;
        const k = b.dataset.np;
        if (k === 'tp') { tp = S.topics.find(t => t.id === b.dataset.id); sfx.pick(); return paint(); }
        if (k === 'back') { tp = null; sfx.tap(); return paint(); }
        if (k === 'ai') { ai = !ai; b.classList.toggle('on', ai); b.setAttribute('aria-checked', ai); $('[data-np="go"]', m).textContent = cta(); return sfx.pick(); }
        if (k === 'all') { const all = boxes().every(x => x.checked); boxes().forEach(x => (x.checked = !all)); b.textContent = all ? 'Select all' : 'Clear'; return roles(); }
        if (k !== 'go') return;
        const ids = boxes().filter(x => x.checked).map(x => x.value), notes = ids.map(id => S.notes.find(n => n.id === id)).filter(Boolean), name = $('#np-name', m)?.value.trim();
        if (!notes.length) return err('Tick at least one note.');
        if (o.name && !name) return err('Give it a name.');
        b.disabled = true;
        if (ai && !aiReady()) return err('Sign in with Google first (Settings › Account), or turn off Summarize with AI.');
        try { await o.done({ notes, name, tp, m, ai }); }
        catch (x) { if (m.isConnected) { err(x.message); b.disabled = false; b.textContent = cta(); } }
      };
    };
    paint();
  }
  window.notePicker = notePicker;
  // "Summarize with AI": the notes go to the server as reference data; lessons come back tagged with the note they teach.
  const AI_LESSONS = 'Tempo AI finds the real key points, so lessons and questions test what matters, not the titles.';
  async function aiLessonsFrom(notes, m) {
    $('[data-np="go"]', m).textContent = 'Tempo AI is reading your notes…';
    const k = notes.length, data = notes.map((n, i) => `### Note ${i + 1}${k >= 3 ? ` (${ROLE(i, k)[1].toLowerCase()})` : ''}: ${n.title || 'Untitled'}\n${n.body}`).join('\n\n').slice(0, 15000);
    let ch = [];
    try {
      const out = await askAI([{ role: 'user', content: `Turn my ${k} study note${k === 1 ? '' : 's'} (in the reference material, in the order I picked them) into short lessons.${k >= 3 ? ' The first two notes explain the concept, the middle ones are the material, the last one is my summary.' : ''} For every note write 1 to 3 lessons that teach its key points: the definitions, causes, steps, formulas, numbers and comparisons a teacher would test. Never ask about a note's title, its headings or anything obvious. Every lesson starts with a read step and then alternates teaching and testing: {"read": 50 to 110 words of markdown teaching one key point} then {"q": a question on that point, "o": [4 options], "a": index 0-3 of the correct option, "why": one sentence}. Use only facts from the notes, keep math in $...$ and write in the notes' language.\nReply with ONLY a JSON object: {"ch": [{"n": note number, "t": lesson title, "steps": [...]}]}, in note order.` }],
        `You turn a student's own notes into accurate mini-lessons for a ${S.profile.style.toLowerCase()} learner. Output valid JSON only, no prose and no code fences.`, { feature: 'course', context: data });
      ch = L.aiLessons(JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] || 'null'), notes);
    } catch (x) { if (!(x instanceof SyntaxError)) throw x; } // a reply that is not JSON falls through to the message below
    if (!ch.length) throw new Error('The AI reply was not usable lessons. Try again, or turn off Summarize with AI.');
    return ch;
  }
  const TIP = `<span class="np-tip-i" aria-hidden="true">💡</span><h3>Build a good path</h3><ol class="np-steps">
    <li><b>Lessons 1 and 2: understand the concept.</b><span>The big idea and the key words, before any details.</span></li>
    <li><b>The middle: your material.</b><span>The main topic you are studying, one note per lesson.</span></li>
    <li><b>The last: your summary.</b><span>A note that sums it all up in your own words, to lock it in.</span></li></ol>
    <p class="muted">Tick the notes in that order. Add more any time with the + at the end of the path.</p>`;
  // The + at the end of a path: more lessons from notes (the course's own topic first).
  ACT.lessonAdd = () => {
    const c = course(); if (!c) return;
    notePicker({ title: 'Add lessons', sub: 'Pick a Notes topic, then the notes to add to the end of this path.', cta: 'Add to the path', ctaAi: 'Add with AI', topic: c.topic, tip: TIP, ai: AI_LESSONS,
      done: async ({ notes, tp, m, ai }) => {
        const ch = ai ? await aiLessonsFrom(notes, m) : L.lessonsFromNotes(notes);
        if (!ch.length) throw new Error('Those notes have no text to learn from yet.');
        c.ch.push(...ch); c.topic ||= tp.id; save(); closeModal(); sfx.ok(); jump = true; go('learn');
        toast(`${ch.length} lesson${ch.length === 1 ? '' : 's'} added.`);
      } });
  };

  // ----- new course: from a Notes topic (offline), written by the AI tutor, or a plain checklist -----
  ACT.courseNew = (el, e, tab = S.notes.length ? 'note' : 'list') => {
    const head = `<div class="seg" role="tablist" style="margin-bottom:12px">${[['note', 'From notes'], ['ai', 'With AI'], ['list', 'Checklist']].map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>`;
    const tabs = m => $$('.seg [data-t]', m).forEach(b => (b.onclick = () => ACT.courseNew(null, null, b.dataset.t)));
    const add = c => { const id = uid(); S.courses.push({ id, ...c }); sel = id; jump = true; save(); closeModal(); sfx.ok(); go('learn'); };
    if (tab === 'note') return notePicker({ head, wire: tabs, title: 'New course from notes', sub: 'Pick a Notes topic. You choose which of its notes become lessons, in order.', cta: 'Create course', ctaAi: 'Create course with AI', name: true, tip: TIP, ai: AI_LESSONS,
      done: async ({ notes, name, tp, m, ai }) => {
        const ch = ai ? await aiLessonsFrom(notes, m) : L.lessonsFromNotes(notes);
        if (!ch.length) throw new Error('Those notes have no text to learn from yet.');
        add({ name: name.slice(0, 60), topic: tp.id, ch });
      } });
    const body = {
      ai: `<label class="f" for="co-topic">Topic</label><input class="inp" id="co-topic" name="topic" maxlength="120" placeholder="e.g. Consumer behaviour in economics">
        <p class="muted" style="margin-top:10px">Ember writes four short lessons with questions. Needs the AI tutor to be connected.</p>`,
      list: `<label class="f" for="co-n">Course name</label><input class="inp" id="co-n" name="name" maxlength="50" placeholder="e.g. Biology, semester 1">
        <label class="f" for="co-c">Chapters</label><textarea class="inp" id="co-c" name="ch" placeholder="One per line, or separated by commas. Or just a number, like 8."></textarea>`,
    };
    const m = modal(`${head}<h2>New course</h2><form novalidate>${body[tab]}<p class="err" role="alert"></p><div class="foot"><button class="btn" type="submit">Create course</button></div></form>`);
    tabs(m);
    const fail = msg => { $('.err', m).textContent = msg; replay(m, 'shake'); sfx.bad(); };
    $('form', m).onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target, btn = $('.btn', f);
      if (tab === 'list') {
        const name = f.name.value.trim(), raw = f.ch.value.trim();
        // Liberal input: a bare number means "that many chapters"; otherwise split on lines, commas or semicolons.
        const ch = (/^\d{1,2}$/.test(raw) ? Array.from({ length: L.clamp(+raw, 1, 40) }, (_, i) => 'Chapter ' + (i + 1)) : raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)).slice(0, 40);
        return name && ch.length ? add({ name, ch: ch.map(t => ({ t, done: false })) }) : fail('Add a name and at least one chapter.');
      }
      const topic = f.topic.value.trim();
      if (!topic) return fail('Type a topic first.');
      btn.disabled = true; btn.textContent = 'Writing lessons…';
      try {
        const out = await askAI([{ role: 'user', content: `Create a short course about: ${topic}\nReply with ONLY a JSON object: {"name": course title, "ch": [4 chapters, each {"t": chapter title, "steps": [6 steps that alternate teaching and testing: {"read": 60 to 100 words of markdown teaching one idea} followed by {"q": a question about it, "o": [4 options], "a": index 0-3 of the correct option, "why": one sentence}]}]}` }],
          `You write clear, accurate mini-courses for a ${S.profile.style.toLowerCase()} learner. Output valid JSON only, no prose and no code fences.`, { feature: 'course' });
        const c = L.validCourse(JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] || 'null'));
        if (!c) throw new SyntaxError();
        if (m.isConnected) add(c);
      } catch (err) { btn.disabled = false; btn.textContent = 'Create course'; fail(err instanceof SyntaxError ? 'The AI reply was not a usable course. Try again.' : err.message); }
    };
  };
})();
