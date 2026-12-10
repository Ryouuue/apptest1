// Break-room arcade: the two shop games (pairs and typing sprint). Logic is in games.js; these are the views.
// They share break.js's globals (game, gTick, paint, head, LEVEL, G); break.js dispatches here through ARCADE.
// No points or XP on purpose: they could be farmed. Bests live in S.arcade.
'use strict';
// Stores v as the best for game g at level l when it beats the old one (lower: fewer is better). True on a new best.
function arcBest(g, l, v, lower) {
  const o = ((S.arcade ||= {})[g] ||= {});
  if (o[l] != null && (lower ? v >= o[l] : v <= o[l])) return false;
  o[l] = v; save(); return true;
}
const arcBestTxt = (g, l, unit) => (S.arcade?.[g]?.[l] != null ? ` · best ${S.arcade[g][l]}${unit}` : '');
const secs = (a, b) => Math.round(((b || Date.now()) - a) / 1000);

// ----- pairs -----
const prTime = () => { const p = game, el = $('#prT'); if (el) el.textContent = p.t0 ? secs(p.t0, p.t1) : 0; };
// Cards are updated in place (not repainted) so the CSS flip can animate.
function prSync(msg) {
  const p = game; if (!$('.pairs')) return; // the miss timer can fire after the player left the page
  $$('.pr').forEach((b, i) => {
    const up = p.done[i] || p.pick.includes(i);
    b.classList.toggle('up', up); b.classList.toggle('done', p.done[i]); b.setAttribute('aria-disabled', p.done[i]);
    b.setAttribute('aria-label', `Card ${i + 1}, ${up ? p.deck[i] : 'face down'}${p.done[i] ? ', matched' : ''}`);
  });
  $('#prF').textContent = p.flips; $('#prB').textContent = S.arcade?.pairs?.[p.level] ?? '–'; prTime();
  if (msg != null) $('#prS').textContent = msg;
}
function prClick(i) {
  const p = game; if (p.over) return;
  const r = G.prFlip(p, i); if (!r) return;
  if (!p.t0) { p.t0 = Date.now(); clearInterval(gTick); gTick = setInterval(prTime, 1000); }
  const all = p.deck.length / 2;
  let msg = r === 'match' ? `Match. ${p.done.filter(Boolean).length / 2} of ${all} pairs found.` : r === 'miss' ? 'No match.' : '';
  if (r === 'miss') { const pk = p.pick; setTimeout(() => { if (game === p && p.pick === pk) { p.pick = []; prSync(); } }, 900); }
  if (G.prWon(p)) {
    p.over = true; p.t1 = Date.now(); clearInterval(gTick);
    msg = `All ${all} pairs in ${p.flips} flips and ${secs(p.t0, p.t1)} s.`;
    arcBest('pairs', p.level, p.flips, true) ? celebrate('🃏', 'New best', `${LEVEL[p.level]}: ${p.flips} flips`) : sfx.win();
  } else (r === 'match' ? sfx.ok : r === 'miss' ? sfx.hmm : sfx.tap)();
  prSync(msg);
}
function prView(root) {
  const p = game, [rows, cols] = G.PAIRS[p.level];
  root.innerHTML = head('Pairs', LEVEL[p.level]) + `<div class="ms-top card"><span>🔄 <b class="mono" id="prF"></b> flips</span><span>⏱️ <b class="mono" id="prT"></b> s</span><span>🏆 Best <b class="mono" id="prB"></b></span>
    <span class="g-status" role="status" id="prS">${p.over ? `All ${p.deck.length / 2} pairs in ${p.flips} flips.` : 'Find every pair. Fewer flips is better.'}</span>
    <button class="btn sm right" data-act="gameStart" data-g="pairs" data-l="${p.level}">New game</button></div>
    <div class="pairs" style="--cols:${cols};--rows:${rows}" role="group" aria-label="${rows * cols} cards in ${rows} rows">${p.deck.map((f, i) => `<button class="pr" data-i="${i}"><span class="pr-in" aria-hidden="true"><span class="pr-b"></span><span class="pr-f">${f}</span></span></button>`).join('')}</div>`;
  $('.pairs', root).onclick = e => { const b = e.target.closest('.pr'); if (b) prClick(+b.dataset.i); };
  prSync();
  if (p.t0 && !p.over) gTick = setInterval(prTime, 1000);
}

// ----- typing sprint -----
const tyWord = (w, t = '') => { const a = [...t]; return [...w].map((ch, i) => `<i class="${i < a.length ? (a[i] === ch ? 'ok' : 'bad') : ''}">${esc(ch)}</i>`).join('') + a.slice([...w].length).map(ch => `<i class="x">${esc(ch)}</i>`).join(''); };
function tyMark() {
  const t = game, i = t.typed.length, box = $('.ty-words'), el = box?.children[i]; if (!el) return;
  el.className = 'ty-w cur'; el.innerHTML = tyWord(t.words[i], t.cur);
  const now = $('#tyNow'); if (now.textContent !== t.words[i]) now.textContent = t.words[i];
  box.scrollTo({ top: Math.max(0, el.offsetTop - el.offsetHeight), behavior: reduced() ? 'auto' : 'smooth' }); // keep one finished line in view above the current one
}
function tyTick() {
  const t = game, el = $('#tyT'); if (!el) return;
  const ms = t.t0 ? Date.now() - t.t0 : 0, left = +t.level * 1000 - ms;
  if (left <= 0) return tyEnd();
  const r = G.typeStats(t.words, t.typed, ms);
  el.textContent = Math.ceil(left / 1000); $('#tyW').textContent = r.wpm; $('#tyA').textContent = r.acc;
}
function tyEnd() {
  const t = game, typed = t.cur && t.cur === t.words[t.typed.length] ? [...t.typed, t.cur] : t.typed; // a last word typed in full counts without its space
  clearInterval(gTick); t.over = true; t.res = G.typeStats(t.words, typed, Math.min(Date.now() - t.t0, +t.level * 1000));
  if (t.res.wpm && arcBest('type', t.level, t.res.wpm)) celebrate('⌨️', 'New best', `${t.res.wpm} wpm at ${t.res.acc}% accuracy`); else sfx.ok();
  paint();
}
function tyInput(inp) {
  const t = game; if (t.over) return;
  if (!t.t0) { t.t0 = Date.now(); clearInterval(gTick); gTick = setInterval(tyTick, 250); }
  const parts = inp.value.split(' ');
  if (parts.length > 1) { // each space commits the word before it (also handles pasted text)
    for (const w of parts.slice(0, -1)) if (w && t.typed.length < t.words.length) {
      const i = t.typed.length, el = $('.ty-words').children[i];
      t.typed.push(w); el.className = 'ty-w done' + (w === t.words[i] ? '' : ' wrong'); el.innerHTML = tyWord(t.words[i], w);
    }
    inp.value = parts[parts.length - 1];
  }
  t.cur = inp.value;
  if (t.typed.length >= t.words.length) return tyEnd();
  tyMark();
}
function tyView(root) {
  const t = game, dur = +t.level, best = S.arcade?.type?.[t.level], other = dur === 60 ? 30 : 60;
  if (t.t0 && !t.over && Date.now() - t.t0 >= dur * 1000) return tyEnd(); // the clock ran out while the page was away
  if (t.over) {
    const r = t.res;
    root.innerHTML = head('Typing Sprint', `${dur} s`) + `<div class="card ty ty-res"><p class="g-status" role="status">Time. ${r.wpm} words per minute at ${r.acc}% accuracy.</p>
      <div class="ty-big"><b class="mono">${r.wpm}</b><span>wpm</span></div><p class="muted">${r.acc}% accuracy · ${r.right} right, ${r.wrong} wrong · best ${best ?? r.wpm} wpm</p>
      <div class="row"><button class="btn" data-act="gameStart" data-g="type" data-l="${dur}">Run again</button><button class="btn ghost" data-act="gameStart" data-g="type" data-l="${other}">Try ${other} s</button></div></div>`;
    return void $('.ty-res .btn', root).focus();
  }
  const src = t.own >= 20 ? `${t.own} words from your flashcards.` : t.own ? `${t.own} flashcard words plus study vocabulary.` : 'Study vocabulary. Make flashcards to type your own terms.';
  root.innerHTML = head('Typing Sprint', `${dur} s`) + `<div class="ms-top card"><span>⏱️ <b class="mono" id="tyT">${dur}</b> s</span><span>⚡ <b class="mono" id="tyW">0</b> wpm</span><span>🎯 <b class="mono" id="tyA">100</b>%</span><span>🏆 Best <b class="mono">${best ?? '–'}</b> wpm</span>
    <button class="btn sm right" data-act="gameStart" data-g="type" data-l="${dur}">Restart</button></div>
    <div class="card ty"><p class="muted">${src} The clock starts with your first letter; Space moves on.</p>
      <div class="ty-words" aria-hidden="true">${t.words.map((w, i) => `<span class="ty-w${i < t.typed.length ? ' done' + (t.typed[i] === w ? '' : ' wrong') : ''}">${tyWord(w, t.typed[i])}</span>`).join('')}</div>
      <input class="inp ty-in" value="${esc(t.cur)}" aria-label="Type the word read out, then press Space" aria-describedby="tyNow" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
      <p class="sr" id="tyNow" aria-live="polite"></p></div>`;
  const inp = $('.ty-in', root);
  inp.oninput = () => tyInput(inp);
  tyMark(); tyTick(); inp.focus();
  if (t.t0) gTick = setInterval(tyTick, 250);
}

// break.js reads this for the room's cards (lv: [level, label, detail]), ACT.gameStart and the page dispatch.
const ARCADE = {
  pairs: { id: 'game-pairs', name: 'Pairs', art: '🃏', d: 'Flip two cards at a time and remember where everything is.', view: prView,
    lv: () => Object.entries(G.PAIRS).map(([l, [r, c]]) => [l, LEVEL[l], `${r * c} cards${arcBestTxt('pairs', l, ' flips')}`]),
    start: l => ({ kind: 'pairs', level: l, ...G.prNew(...G.PAIRS[l]), t0: 0, t1: 0, over: false }) },
  type: { id: 'game-type', name: 'Typing Sprint', art: '⌨️', d: 'Type your own flashcard words against the clock.', view: tyView,
    lv: () => ['30', '60'].map(l => [l, `${l} seconds`, `${l === '30' ? 'Quick dash' : 'Full sprint'}${arcBestTxt('type', l, ' wpm')}`]),
    start: l => { const { pool, own } = G.typePool(S.cards.map(c => c.q), S.settings.lang); return { kind: 'type', level: l, words: G.typeWords(pool), own, typed: [], cur: '', t0: 0, over: false, res: null }; } },
};
