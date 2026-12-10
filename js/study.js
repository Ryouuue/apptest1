// Study helpers for tired and stuck moments:
// A) "Where was I?": a one-line note left when the window closes, shown first on the next launch.
// B) Low battery mode: a calm full-screen overlay with three one-tap micro-wins (match 5 terms, one picture, a 60-second recap).
// C) The Confusion queue: "I'm lost" drops a silent marker in a note, a lesson or the Big Archive; the queue page brings you back.
'use strict';
(() => {
  const T0 = Date.now(), desk = window.tempoApp?.win, plain = L.plain;
  const typing = '<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>';
  const empty = (title, line) => `<div class="lb-empty">${ember(72)}<h3>${title}</h3><p class="muted">${line}</p></div>`;

  // ---------- A) where was I? ----------
  // Only worth asking when something happened this session: open a few minutes, a note edited, or a session logged.
  const worked = () => Date.now() - T0 > 3 * 60e3 || S.notes.some(n => n.upd > T0) || S.sessions.some(s => s.t > T0);
  const bye = () => { saveNow(); desk.close(); };
  function handoffAsk(closing) {
    const m = modal(`<div class="ho">${ember(54, 0)}<h2>Where were you?</h2><p class="muted">Leave yourself a one-line note for next time.</p>
      <label class="sr" for="hoIn">Note for next time</label><input class="inp" id="hoIn" maxlength="160" autocomplete="off" placeholder="e.g. Halfway through enzymes, stuck on lock and key" value="${esc(S.handoff?.text || '')}" autofocus>
      <div class="foot"><button type="button" class="btn ghost" data-k="skip">${closing ? 'Just close' : 'Cancel'}</button><button type="button" class="btn" data-k="save">${closing ? 'Save &amp; close' : 'Save'}</button></div>
      ${closing ? '<button type="button" class="ho-link" data-k="never">Don’t ask me again</button>' : S.settings.handoffAsk === false ? '<button type="button" class="ho-link" data-k="ask">Ask me again when I close Tempo</button>' : ''}</div>`, 'ho-ask' + (closing ? ' closing' : ''));
    const inp = $('#hoIn', m);
    const done = (k, el) => {
      if (k === 'ask') { S.settings.handoffAsk = true; save(); el.remove(); return toast('I’ll ask when you close Tempo.'); }
      if (k === 'never') S.settings.handoffAsk = false;
      const text = inp.value.trim();
      if (k === 'save') { const h = window.noteHere?.(); S.handoff = text ? { text, t: Date.now(), page: cur, note: h?.n.id || null, line: h?.line || 0 } : null; }
      save();
      if (closing) return bye();
      closeModal(); if (k === 'save' && text) { sfx.ok(); toast('Saved. You’ll see it when you next open Tempo.'); }
    };
    m.onclick = e => { const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k, b); };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done('save'); } };
  }
  ACT.handoffNew = () => handoffAsk(false);
  // The desktop shell asks before the window closes (electron/main.js); without an answer in 1.5 s it closes anyway.
  desk?.onClosing?.(() => {
    try {
      const open = $('.scrim:not(.out) .ho-ask.closing');
      if (open) return $('[data-k="save"]', open).click(); // closed again while asking: keep what was typed and go
      if (S.settings.handoffAsk === false || !S.profile || $('#app').hidden || !worked()) return bye();
      handoffAsk(true);
    } catch { bye(); }
  });
  // Next launch (enterApp): the note comes first. Returns true when shown, so the daily check-in waits.
  window.handoffShow = () => {
    const h = S.handoff; if (!h?.text) return false;
    const note = h.note && S.notes.find(n => n.id === h.note), place = note ? '“' + note.title + '”' : PAGES[h.page] && h.page !== 'home' ? pageName(h.page) : '';
    const m = modal(`<div class="ho ho-back">${ember(64, 0)}<small class="mono muted">LAST TIME YOU SAID</small><blockquote class="ho-q">“${esc(h.text)}”</blockquote>
      <p class="muted">${ago(h.t)}${place ? ' · on ' + esc(place) : ''}</p>
      <div class="foot"><button type="button" class="btn ghost" data-k="ok">Got it</button>${place ? `<button type="button" class="btn" data-k="go" autofocus>Take me there ${icon('right', 18)}</button>` : ''}</div></div>`, 'ho-card');
    m.onclick = e => {
      const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
      S.handoff = null; save(); closeModal(); sfx.ok();
      if (k === 'ok') return checkIn();
      note ? window.noteToLine(note.id, h.line) : go(h.page);
    };
    return true;
  };

  // ---------- B) low battery mode ----------
  let lb = null; // { el, prev, t: timer, won: micro-wins finished this time }
  const WINS = [['match', 'cards', 'Match 5 terms', 'Tap a term, then its meaning'], ['pic', 'image', 'One picture', 'Look at one thing you saved'], ['recap', 'note', '60-second recap', 'What you touched yesterday']];
  ACT.lowBattery = () => {
    if (lb) return;
    const el = document.createElement('div');
    el.className = 'lowbat'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lbT');
    document.body.append(el); $('#app').inert = true;
    lb = { el, prev: document.activeElement, t: 0, won: new Set() };
    sfx.whoosh(); ACT.lbHome();
  };
  ACT.lbClose = () => {
    if (!lb) return;
    clearInterval(lb.t); lb.el.remove(); $('#app').inert = false; lb.prev?.focus?.(); lb = null;
  };
  ACT.lbHome = () => {
    clearInterval(lb.t);
    lb.el.innerHTML = `<div class="lb-top"><span class="lb-e">${ember(44)}</span><div class="grow"><h2 id="lbT">Low battery mode</h2><p class="muted">Five minutes, zero brainpower. Pick one tiny thing.</p></div>
      <button class="icb" data-act="lbClose" aria-label="Leave low battery mode" title="Leave (Esc)">${icon('x')}</button></div>
      <div class="lb-picks">${WINS.map(([k, ic, t, d], i) => `<button class="lb-pick ${lb.won.has(k) ? 'won' : ''}" data-act="lbGo" data-k="${k}" style="--i:${i}"><span class="lb-ic">${icon(lb.won.has(k) ? 'check' : ic, 26)}</span><b>${t}</b><small class="muted">${lb.won.has(k) ? 'Done. Again?' : d}</small></button>`).join('')}</div>
      <p class="lb-foot muted">Esc to leave. Nothing here counts against you.</p>`;
    $('.lb-pick', lb.el).focus();
  };
  const stage = title => {
    clearInterval(lb.t);
    lb.el.innerHTML = `<div class="lb-top"><button class="icb" data-act="lbHome" aria-label="Back to the three picks" title="Back">${icon('left')}</button><h2 id="lbT" class="grow">${title}</h2>
      <button class="icb" data-act="lbClose" aria-label="Leave low battery mode" title="Leave (Esc)">${icon('x')}</button></div><div class="lb-stage"></div>`;
    return $('.lb-stage', lb.el);
  };
  // A finished micro-win: 2 XP, a little burst, and a way to the next one.
  function lbWin(k, from, line) {
    if (!lb) return;
    lb.won.add(k); addXp(2); sfx.ok(); floatText(from, '+2 XP');
    const r = from?.getBoundingClientRect(); confetti(r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top : innerHeight / 2, 16);
    $('.lb-stage', lb.el)?.insertAdjacentHTML('beforeend', `<div class="lb-done" role="status"><b>${line}</b><button class="btn sm" data-act="lbHome">Pick another</button><button class="btn sm ghost" data-act="lbClose">I’m done</button></div>`);
  }
  ACT.lbGo = el => ({ match: lbMatch, pic: lbPic, recap: lbRecap })[el.dataset.k]();

  // Match 5 terms: flashcards first, then key terms from notes (**bold** definitions), then a heading and the line under it.
  function pairs() {
    const seen = new Set(), out = [];
    const add = (a, q) => { a = plain(a).slice(0, 40); q = plain(q).slice(0, 110); const k = a.toLowerCase(); if (a && q && !seen.has(k) && q.toLowerCase() !== k) { seen.add(k); out.push({ a, q }); } };
    L.shuffle(S.cards).forEach(c => add(c.a, c.q));
    if (out.length < 5) L.shuffle(L.facts(S.notes)).forEach(f => add(f.term, f.text.replace(f.term, '_____')));
    if (out.length < 5) for (const n of L.shuffle(S.notes)) for (const m of String(n.body || '').matchAll(/^#{1,3}\s+(.+)\n+(?!#)(.+)/gm)) add(m[1], m[2]);
    return out.slice(0, 5);
  }
  function lbMatch() {
    const ps = pairs(), st = stage('Match 5 terms');
    if (ps.length < 2) { st.innerHTML = empty('Not enough terms yet', 'Bold a key term in a note, like “**osmosis** is …”, or make a few flashcards. Then come back.'); return; }
    const b = (s, x) => `<button class="lb-m" data-s="${s}" data-i="${x.i}" aria-pressed="false">${esc(x.t)}</button>`;
    st.innerHTML = `<p class="muted lb-hint" aria-live="polite">Tap a term, then the line it belongs to.</p>
      <div class="lb-match"><div class="lb-col" role="group" aria-label="Terms">${L.shuffle(ps.map((p, i) => ({ i, t: p.a }))).map(x => b('a', x)).join('')}</div>
      <div class="lb-col" role="group" aria-label="Meanings">${L.shuffle(ps.map((p, i) => ({ i, t: p.q }))).map(x => b('q', x)).join('')}</div></div>`;
    let pick = null, left = ps.length;
    const hint = t => { $('.lb-hint', st).textContent = t; };
    st.onclick = e => {
      const t = e.target.closest('.lb-m'); if (!t || t.disabled) return;
      if (pick === t) { t.setAttribute('aria-pressed', 'false'); pick = null; return; }
      if (!pick || pick.dataset.s === t.dataset.s) { pick?.setAttribute('aria-pressed', 'false'); pick = t; t.setAttribute('aria-pressed', 'true'); return sfx.pick(); }
      const pair = [pick, t]; pick = null;
      pair.forEach(x => x.setAttribute('aria-pressed', 'false'));
      if (pair[0].dataset.i !== t.dataset.i) { pair.forEach(x => replay(x, 'shake')); sfx.hmm(); return hint('Not those two. Try another.'); }
      pair.forEach(x => { x.disabled = true; x.classList.add('ok'); }); sfx.drop(); left--;
      hint(left ? `${left} to go.` : 'All matched.');
      if (!left) lbWin('match', t, 'Five for five. Nice.');
    };
  }

  // One picture: any picture in a note (tempo-img ids) or on a Big Archive board.
  function pics() {
    const out = [];
    for (const n of S.notes) for (const m of String(n.body || '').matchAll(/tempo-img:(\w+)/g)) out.push({ id: m[1], from: n.title, kind: 'Note' });
    for (const b of S.boards) for (const m of b.images || []) out.push({ id: m.id, from: b.title, kind: 'Big Archive' });
    return out;
  }
  function lbPic(el) {
    const all = pics(), st = stage('One picture');
    if (!all.length) { st.innerHTML = empty('No pictures yet', 'Drop a picture into a note or onto a Big Archive board and it will turn up here.'); return; }
    const skip = el?.dataset?.skip, p = L.shuffle(all.filter(x => x.id !== skip))[0] || all[0];
    st.innerHTML = `<figure class="lb-pic"><img alt="Picture from ${esc(p.kind)}: ${esc(p.from)}"><figcaption><b>${esc(p.from)}</b><small class="muted">${p.kind}</small></figcaption></figure>
      <div class="row lb-acts">${all.length > 1 ? `<button class="btn ghost" data-act="lbPic" data-skip="${p.id}">${icon('redo', 16)} Another</button>` : ''}<button class="btn" data-act="lbPicDone">${icon('check', 16)} Looked at it</button></div>`;
    const img = $('img', st), gone = () => { img.replaceWith(Object.assign(document.createElement('p'), { className: 'muted lb-gone', textContent: 'This picture went missing. Try another.' })); };
    imgURL(p.id).then(u => (u ? (img.src = u) : gone())).catch(gone);
  }
  ACT.lbPic = lbPic;
  ACT.lbPicDone = el => { el.remove(); lbWin('pic', $('.lb-pic', lb.el), 'Seen. That counts.'); };

  // 60-second recap: notes edited yesterday, else the latest ones; a soft bar fills over a minute.
  function recapNotes() {
    const y = L.addDays(today(), -1), ys = S.notes.filter(n => L.dateKey(new Date(n.upd)) === y);
    return { list: (ys.length ? ys : [...S.notes].sort((a, b) => b.upd - a.upd)).slice(0, 5), yest: ys.length > 0 };
  }
  const gist = body => { const hs = [...String(body || '').matchAll(/^#{1,3}\s+(.+)$/gm)].map(m => plain(m[1])).filter(Boolean).slice(0, 4); return hs.length ? hs.join(' · ') : plain(body).slice(0, 160) || 'Empty so far.'; };
  function lbRecap() {
    const { list, yest } = recapNotes(), st = stage('60-second recap');
    if (!list.length) { st.innerHTML = empty('Nothing to recap yet', 'Write a note today, and tomorrow this shows you what you touched.'); return; }
    st.innerHTML = `<p class="muted">${yest ? 'What you worked on yesterday.' : 'Nothing edited yesterday, so here are your latest notes.'} Just read. No pressure.</p>
      <div class="lb-time" role="progressbar" aria-label="Recap time" aria-valuemin="0" aria-valuemax="60" aria-valuenow="0"><b></b></div>
      <ul class="lb-recap">${list.map((n, i) => `<li style="--i:${i}"><b>${esc(n.title)}</b><span class="muted">${esc(gist(n.body))}</span></li>`).join('')}</ul>
      <div class="lb-ai" aria-live="polite"></div>
      ${aiReady() ? `<div class="row lb-acts"><button class="btn ghost" data-act="lbAi">${icon('spark', 16)} Summarise with AI</button></div>` : ''}`;
    const bar = $('.lb-time', st); let s = 0;
    lb.t = setInterval(() => {
      s++; bar.setAttribute('aria-valuenow', s); $('b', bar).style.width = s / 60 * 100 + '%';
      if (s >= 60) { clearInterval(lb.t); lbWin('recap', bar, 'One minute of review. Done.'); }
    }, 1000);
  }
  ACT.lbAi = async el => {
    const box = $('.lb-ai', lb.el), { list } = recapNotes();
    el.disabled = true; box.innerHTML = typing;
    try {
      const out = await askAI([{ role: 'user', content: `Recap these notes in exactly 5 short bullet points ("- "), plain words, most important first.\n\n${list.map(n => `# ${n.title}\n${String(n.body || '').slice(0, 3000)}`).join('\n\n')}` }],
        'You write short, calm study recaps for a tired student. Five bullets, no intro, no outro.', { feature: 'recap' });
      if (box.isConnected) { box.innerHTML = `<div class="mdv">${L.md(out)}</div>`; el.remove(); }
    } catch (e) { if (box.isConnected) { box.innerHTML = ''; el.disabled = false; } toast(e.message, 'bad'); }
  };

  // Esc: "just close" while the closing question is up; leaves low battery mode. The page under the overlay keeps its keys.
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && desk && $('.scrim:not(.out) .ho-ask.closing')) { e.preventDefault(); e.stopImmediatePropagation(); return bye(); }
    if (!lb || $('.scrim:not(.out)')) return;
    if (e.key === 'Escape') { e.preventDefault(); ACT.lbClose(); }
    if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) e.stopImmediatePropagation();
  }, true);

  // ---------- C) the Confusion queue ----------
  // Where each "I'm lost" button is: a note line (notes.js noteHere), a lesson step (data on the button), a board view.
  const SPOT = {
    note() {
      const h = window.noteHere?.(); if (!h) return null;
      const lines = h.n.body.split('\n'); let k = Math.min(h.line, Math.max(0, lines.length - 1));
      while (k < lines.length - 1 && !lines[k].trim()) k++; // a blank line: the next one with text
      const head = lines.slice(0, k + 1).reverse().find(l => /^#{1,6}\s/.test(l));
      return { ref: { note: h.n.id, line: k, text: lines[k].trim(), head: head ? plain(head).slice(0, 60) : '', title: h.n.title },
        excerpt: plain(lines.slice(k, k + 6).join('\n')).slice(0, 140) || h.n.title };
    },
    learn(el) {
      const c = S.courses.find(x => x.id === el.dataset.c), i = +el.dataset.i, ch = c?.ch[i]; if (!ch) return null;
      const box = el.closest('.lesson'), txt = box && ($('#lq', box) || $('.l-card .mdv', box));
      return { ref: { c: c.id, i, step: +el.dataset.n, course: c.name, lesson: ch.t }, excerpt: (txt?.innerText || ch.t).replace(/\s+/g, ' ').trim().slice(0, 140) };
    },
    board(el) {
      const b = S.boards.find(x => x.id === el.dataset.id), wrap = el.closest('.board'); if (!b || !wrap) return null;
      const v = b.view, cx = (wrap.clientWidth / 2 - v.x) / v.z, cy = (wrap.clientHeight / 2 - v.y) / v.z;
      const d = s => Math.hypot(s.x + (s.w || 190) / 2 - cx, s.y + (s.h || 90) / 2 - cy);
      const near = b.stickies.filter(s => String(s.t || '').trim()).sort((p, q) => d(p) - d(q))[0];
      return { ref: { board: b.id, view: { x: v.x, y: v.y, z: v.z }, title: b.title }, excerpt: near ? plain(near.t).slice(0, 140) : `A spot on “${b.title}”` };
    },
  };
  // Pressing "I'm lost" never moves focus or the caret; the click still runs.
  document.addEventListener('pointerdown', e => { if (e.target.closest('[data-act="lost"]')) e.preventDefault(); });
  ACT.lost = el => {
    const spot = SPOT[el.dataset.src]?.(el);
    if (!spot) return toast('Could not tell where you are. Try again in a moment.');
    S.lost.push({ id: uid(), t: Date.now(), src: el.dataset.src, ref: spot.ref, excerpt: spot.excerpt, done: false }); save();
    replay(el, 'lost-ping'); sfx.pick(); chrome();
    toast('Marked. It’s waiting in Lost & found.');
  };

  const SRC = { note: ['note', 'Notes'], learn: ['learn', 'Learn'], board: ['board', 'Big Archive'] };
  const where = x => { const r = x.ref || {}; return x.src === 'note' ? (r.title || 'A note') + (r.head ? ' › ' + r.head : '') : x.src === 'learn' ? `${r.course} › ${r.lesson} · step ${r.step}` : r.title || 'A board'; };
  const dayName = k => (k === today() ? 'Today' : k === L.addDays(today(), -1) ? 'Yesterday' : L.parseKey(k).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }));
  const item = (x, ready, i) => `<article class="card lq-item ${x.done ? 'done' : ''}" style="--i:${i}">
    <div class="lq-src"><span class="lq-ic">${icon(SRC[x.src]?.[0] || 'lost', 15)}</span><b>${SRC[x.src]?.[1] || 'Marker'}</b><span class="muted lq-w">${esc(where(x))}</span>
      <small class="muted right mono">${new Date(x.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>
    <blockquote class="lq-x">${esc(x.excerpt)}</blockquote>
    <div class="lq-ai" id="lqa-${x.id}" aria-live="polite">${x.ai ? `<div class="mdv">${L.md(x.ai)}</div>` : ''}</div>
    <div class="row lq-acts"><button class="btn sm ghost" data-act="lostGo" data-id="${x.id}">${icon('arrow', 15)} Revisit</button>
      ${x.done ? '' : `<button class="btn sm ghost" data-act="lostAi" data-id="${x.id}" ${ready ? '' : 'disabled aria-describedby="lqHint"'}>${icon('spark', 15)} ${x.ai ? 'Simplify again' : 'Simplify'}</button>`}
      <button class="btn sm right" data-act="lostDone" data-id="${x.id}">${x.done ? icon('undo', 15) + ' Reopen' : icon('check', 15) + ' Got it'}</button></div></article>`;
  let tab = 'open';
  PAGES.lost = {
    render(root) {
      const open = S.lost.filter(x => !x.done), list = S.lost.filter(x => !x.done === (tab === 'open')).sort((a, b) => b.t - a.t), ready = aiReady(), days = new Map();
      for (const x of list) { const k = L.dateKey(new Date(x.t)); days.set(k, [...(days.get(k) || []), x]); }
      let n = 0;
      root.innerHTML = `<div class="ph"><h1>Lost &amp; found <small class="muted" style="font-size:.5em;font-weight:600;letter-spacing:0">confusion queue</small></h1><div class="seg right" role="tablist" aria-label="Markers">${[['open', 'Open', open.length], ['done', 'Cleared', S.lost.length - open.length]].map(([k, l, c]) =>
        `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="lostTab" data-t="${k}">${l} <small class="mono">${c}</small></button>`).join('')}</div></div>
        <p class="muted lq-sub" id="lqHint">Every “I’m lost” tap lands here, so you can keep going and come back with fresh eyes.${ready ? '' : ' Simplify needs the AI tutor: <button class="ho-link" data-act="go" data-p="tutor">set it up</button>.'}</p>
        ${list.length ? [...days].map(([d, xs]) => `<section class="lq-day" aria-label="${esc(dayName(d))}"><h2 class="lq-dh">${esc(dayName(d))}</h2>${xs.map(x => item(x, ready, n++)).join('')}</section>`).join('')
        : `<div class="card empty lq-empty">${ember(84)}<h2>${tab === 'open' ? 'All clear' : 'Nothing cleared yet'}</h2><p>${tab === 'open' ? 'Tap “I’m lost” in a note, a lesson or the Big Archive. It drops a quiet marker here while you keep going.' : 'Markers you sort out with “Got it” rest here.'}</p></div>`}`;
    },
  };
  const paint = () => { if (cur === 'lost') { const pg = $('#page'), y = pg.scrollTop; PAGES.lost.render(pg); pg.scrollTop = y; } chrome(); };
  const mark = el => S.lost.find(x => x.id === el.dataset.id);
  ACT.lostTab = el => { tab = el.dataset.t; go('lost'); };
  ACT.lostGo = el => {
    const x = mark(el); if (!x) return;
    const r = x.ref || {};
    if (x.src === 'note') {
      const n = S.notes.find(m => m.id === r.note); if (!n) return toast('That note no longer exists.');
      const ls = n.body.split('\n'), k = r.text && ls[r.line]?.trim() !== r.text ? ls.findIndex(l => l.trim() === r.text) : -1; // the line moved: find it by its text
      return window.noteToLine(n.id, k >= 0 ? k : r.line);
    }
    if (x.src === 'learn') {
      const c = S.courses.find(m => m.id === r.c); if (!c?.ch[r.i]) return toast('That lesson is gone.');
      ACT.courseSel({ dataset: { c: c.id } });
      const b = document.createElement('i'); b.dataset.i = r.i; ACT.lessonGo(b);
      return toast(`You marked step ${r.step}.`);
    }
    const b = S.boards.find(m => m.id === r.board); if (!b) return toast('That board is gone.');
    Object.assign(b.view, r.view); save(); window.openBoard(b.id);
  };
  ACT.lostAi = async el => {
    const x = mark(el), box = x && $('#lqa-' + x.id); if (!box || !aiReady()) return;
    el.disabled = true; box.innerHTML = typing;
    try {
      x.ai = await askAI([{ role: 'user', content: `I got lost at this part (${where(x)}):\n"""${x.excerpt}"""\n\nExplain ONLY this part in plain words: 3 to 5 short sentences and one everyday example. Do not bring in other topics.` }],
        'Be a patient tutor helping a stuck student. Plain words, short sentences; explain any term you have to use.', { feature: 'lost' });
      save(); if (box.isConnected) box.innerHTML = `<div class="mdv">${L.md(x.ai)}</div>`;
    } catch (e) { if (box.isConnected) box.innerHTML = ''; toast(e.message, 'bad'); }
    el.disabled = false;
  };
  ACT.lostDone = el => {
    const x = mark(el); if (!x) return;
    x.done = !x.done; x.doneT = Date.now(); save(); x.done ? sfx.ok() : sfx.tap();
    el.closest('.lq-item')?.classList.add('out'); setTimeout(paint, reduced() ? 0 : 220);
    if (x.done) toast('Cleared. One less foggy patch.', '', ['Undo', () => { x.done = false; save(); paint(); }]);
  };
})();
