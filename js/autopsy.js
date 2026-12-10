// Test autopsy (why points were lost, after in-app quizzes and real exams) and the guilt-free to-do re-calibrate.
// S.autopsy: [{ id, t, name, src: 'quiz'|'exam', ev?, total, missed, reasons: { know, misread, time, guess } }]. S.recal: { last } (cooldown clock).
'use strict';
(() => {
  // reason: [emoji, label, "you lose X% of your points by …"]
  const WHY = { know: ['📚', 'Didn’t know the material', 'not knowing the material yet'], misread: ['👓', 'Misread the question', 'misreading questions'],
    time: ['⏳', 'Ran out of time', 'running out of time'], guess: ['🔄', 'Second-guessed the right answer', 'changing your first answer'] };
  const TIPS = {
    know: ['Close the gaps early', 'Turn each miss into a flashcard the same day, then quiz yourself again two or three days later.'],
    misread: ['Slow down the first read', 'Circle the small words that flip a question (NOT, EXCEPT, best, all) before you look at the options.'],
    time: ['Work in two passes', 'Answer everything you are sure of first, flag the rest, then spend the time left on the flagged ones.'],
    guess: ['Trust your first answer', 'Only switch when you can name a concrete reason, like a word you misread. A feeling is not a reason.'],
  };
  const fmt = k => L.parseKey(k).toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short' });
  const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;
  // Doodle: a test paper under a magnifying glass.
  const doodle = (s = 36) => `<svg class="ap-doodle" width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h19l6 6v24H9z"/><path d="M14 15h11M14 21h8M14 27h4"/><circle class="lens" cx="31" cy="31" r="7"/><path d="M36 36l6 6M28 31l2 2 4-4"/></svg>`;

  function keep(a) {
    const row = { id: uid(), t: Date.now(), ...a };
    S.autopsy = [...S.autopsy.filter(x => !(a.ev && x.ev === a.ev)), row].slice(-120); // one autopsy per calendar exam; the latest wins
    save(); return row;
  }

  // ----- after an in-app quiz: second-guessed misses are counted automatically, the rest can be tagged -----
  window.autopsyQuiz = (set, qs, log, box) => {
    const miss = qs.map((q, i) => ({ q, g: log[i] || {} })).filter(m => m.g.fin !== m.q.a);
    const row = keep({ name: set.title, src: 'quiz', total: qs.length, missed: miss.length, reasons: { know: 0, misread: 0, time: 0, guess: miss.filter(m => m.g.first === m.q.a).length } });
    if (!miss.length || !box) return;
    const n = row.reasons.guess, sec = document.createElement('section');
    sec.className = 'ap-q'; sec.setAttribute('aria-labelledby', 'apQh');
    sec.innerHTML = `<h3 id="apQh">${doodle(28)} A quick look at the misses <small class="muted">tagging is optional</small></h3>
      ${n ? `<p class="ap-gut">🔄 ${plural(n, 'answer')} started out right. Your first instinct had ${n === 1 ? 'it' : 'them'}.</p>` : ''}
      <ol class="ap-list">${miss.map(({ q, g }, i) => `<li style="--i:${i}"><p class="rich">${L.mdInline(q.q)}</p><small class="muted">Answer: <b class="rich">${L.mdInline(q.o[q.a])}</b>${g.fin == null ? '' : ` · you went with <span class="rich">${L.mdInline(q.o[g.fin])}</span>`}</small>
        ${g.first === q.a ? '<span class="ap-first">🔄 Your first pick was right</span>' : '<span class="ap-tags" role="group" aria-label="Why did this one slip?"><button type="button" data-k="know" aria-pressed="false">Didn’t know it</button><button type="button" data-k="misread" aria-pressed="false">Misread it</button></span>'}</li>`).join('')}</ol>`;
    sec.onclick = e => {
      const b = e.target.closest('.ap-tags button'); if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b && on);
      for (const k of ['know', 'misread']) row.reasons[k] = $$(`.ap-tags [data-k=${k}][aria-pressed=true]`, sec).length;
      sfx.tap(); save();
    };
    box.append(sec); window.mdEnhance?.(sec);
  };

  // ----- real exams: score, then fast +/- counters per reason -----
  ACT.autopsyLog = el => {
    const t = today(), past = S.events.filter(e => e.type === 'exam' && e.d <= t).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 30);
    let ev = past.find(e => e.id === el?.dataset?.ev) || null;
    const cnt = { know: 0, misread: 0, time: 0, guess: 0 }, sum = () => L.WHY.reduce((s, k) => s + cnt[k], 0);
    const m = modal(`<div class="ap-head">${doodle(46)}<div><h2>Exam autopsy</h2><p class="muted">One minute, zero judgement. Knowing where the points went makes the next test easier.</p></div></div>
      <form novalidate>${past.length ? `<label class="f" for="apEv">From your calendar</label><select class="inp" id="apEv"><option value="">Not on my calendar</option>${past.map(e => `<option value="${e.id}" ${ev?.id === e.id ? 'selected' : ''}>${esc(e.title)} · ${fmt(e.d)}</option>`).join('')}</select>` : ''}
        <label class="f" for="apName">Exam</label><input class="inp" id="apName" maxlength="60" placeholder="e.g. Biology midterm" value="${esc(ev?.title || '')}" autocomplete="off">
        <div class="ap-score"><div><label class="f" for="apGot">Score</label><input class="inp" id="apGot" type="number" min="0" step="any" inputmode="decimal" placeholder="42"></div><span class="ap-of">out of</span>
          <div><label class="f" for="apTot">Total</label><input class="inp" id="apTot" type="number" min="1" step="any" inputmode="decimal" placeholder="50"></div></div>
        <label class="f">Where did the lost points go?</label><p class="ap-left" id="apLeft" aria-live="polite"></p>
        <div class="ap-ctrs">${L.WHY.map(k => `<div class="ap-ctr" data-k="${k}"><span class="e" aria-hidden="true">${WHY[k][0]}</span><span class="grow" id="apL-${k}">${WHY[k][1]}</span>
          <button type="button" class="icb" data-d="-1" aria-label="One less: ${WHY[k][1]}">${icon('minus', 16)}</button><input class="inp" type="number" min="0" step="1" inputmode="numeric" value="0" aria-labelledby="apL-${k}"><button type="button" class="icb" data-d="1" aria-label="One more: ${WHY[k][1]}">${icon('plus', 16)}</button></div>`).join('')}</div>
        <p class="err" role="alert"></p><div class="foot"><button class="btn ghost" type="button" data-act="closeModal">Not now</button><button class="btn" type="submit">Save autopsy</button></div></form>`, 'ap-modal');
    const num = id => { const v = $(id, m).value.trim(); return v === '' ? NaN : +v; };
    // Points are rounded to whole ones so the counters stay simple.
    const score = () => { const got = num('#apGot'), tot = num('#apTot'); return isFinite(got) && isFinite(tot) && tot >= 1 && got >= 0 && got <= tot ? { tot: Math.round(tot), miss: Math.round(tot) - Math.min(Math.round(got), Math.round(tot)) } : null; };
    const sync = () => {
      const sc = score();
      if (sc) { let over = sum() - sc.miss; for (const k of [...L.WHY].reverse()) { const d = Math.min(Math.max(over, 0), cnt[k]); cnt[k] -= d; over -= d; } } // a lower total trims the counters from the end
      const left = sc ? sc.miss - sum() : 0;
      $$('.ap-ctr', m).forEach(r => {
        const k = r.dataset.k, inp = $('input', r);
        if (inp !== document.activeElement || +inp.value !== cnt[k]) inp.value = cnt[k];
        $('[data-d="1"]', r).setAttribute('aria-disabled', !left); $('[data-d="-1"]', r).setAttribute('aria-disabled', !cnt[k]);
      });
      $('#apLeft', m).textContent = !sc ? 'Add the score first, then sort the lost points.' : !sc.miss ? 'A full score. Nothing to sort, just enjoy it.'
        : left ? `${plural(left, 'lost point')} left to sort. Skip any you are unsure about.` : `All ${plural(sc.miss, 'lost point')} sorted. That is honest work.`;
    };
    $('#apEv', m)?.addEventListener('change', e => { ev = past.find(x => x.id === e.target.value) || null; if (ev) $('#apName', m).value = ev.title; });
    $('#apGot', m).oninput = $('#apTot', m).oninput = sync;
    $('.ap-ctrs', m).onclick = e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const k = b.closest('.ap-ctr').dataset.k, d = +b.dataset.d, sc = score();
      if (d > 0 && (!sc || sum() >= sc.miss) || d < 0 && !cnt[k]) { replay($('#apLeft', m), 'again'); return; }
      cnt[k] += d; sfx.tap(); sync(); replay(b.closest('.ap-ctr'), 'ap-bump'); // own name: 'tick' is the to-do checkbox class and shrank the row to 24px
    };
    $('.ap-ctrs', m).oninput = e => {
      const r = e.target.closest('.ap-ctr'); if (!r) return;
      const k = r.dataset.k, sc = score(); cnt[k] = 0;
      cnt[k] = L.clamp(Math.round(+e.target.value || 0), 0, Math.max(0, (sc?.miss || 0) - sum())); sync();
    };
    $('form', m).onsubmit = e => {
      e.preventDefault();
      const name = $('#apName', m).value.trim(), sc = score(), err = $('.err', m);
      const no = !name ? 'Give the exam a name.' : !sc ? 'Add the score and the total. The score cannot be above the total.' : '';
      if (no) { err.textContent = no; replay(m, 'shake'); return sfx.bad(); }
      keep({ name: name.slice(0, 60), src: 'exam', ...(ev && { ev: ev.id }), total: sc.tot, missed: sc.miss, reasons: { ...cnt } });
      closeModal(); sfx.ok(); refresh();
      toast(sc.miss ? 'Autopsy saved. Every test teaches the next one something.' : 'Saved. A full score, well earned.');
    };
    sync();
  };

  // ----- Progress: "Test-taking blind spots" -----
  window.autopsyCard = () => {
    const list = S.autopsy, st = L.autopsyStats(list), pc = (s, k) => Math.round(s.pct[k] * 100);
    const head = `<h2>${doodle(34)} Test-taking blind spots</h2>`, log = `<button class="btn sm" data-act="autopsyLog">${icon('plus', 15)} Log an exam autopsy</button>`;
    if (!st.missed) return `<section class="card ap-card">${head}<p class="ap-lead muted">${st.n ? `${plural(st.n, 'autopsy', 'autopsies')} logged and not a single point lost. Lovely.` : 'After a test, sort the points you lost into four reasons. Two or three autopsies in, your pattern shows up here with tips that fit it.'}</p><div class="row">${log}</div></section>`;
    const top = st.top[0], old = list.length > 3 ? L.autopsyStats(list.slice(0, -3)) : null, better = top && old?.total && pc(old, top) > pc(st, top);
    const segs = [...L.WHY.filter(k => st.lost[k]).map(k => [k, st.lost[k]]), ...(st.untagged ? [['untagged', st.untagged]] : [])], name = k => (k === 'untagged' ? 'Not sorted yet' : WHY[k][1]);
    return `<section class="card ap-card">${head}<div class="ap-grid"><div class="ap-main">
      <p class="ap-lead">${top ? `You lose <b>${pc(st, top)}%</b> of your points by ${WHY[top][2]}. ${top === 'know' ? 'That is normal, and practice closes it.' : 'That is the easiest kind of point to win back.'}` : `${plural(st.missed, 'lost point')} logged, none sorted yet. Tag a few to see the pattern.`}</p>
      ${better ? `<p class="ap-better">Down from ${pc(old, top)}% before your last 3 autopsies. It is working.</p>` : ''}
      <div class="ap-bar" role="img" aria-label="Lost points by reason: ${segs.map(([k, n]) => `${name(k)} ${Math.round(n / st.missed * 100)}%`).join(', ')}">${segs.map(([k, n], i) => `<i class="ap-${k}" style="flex:${n};--i:${i}" title="${name(k)}: ${n}"></i>`).join('')}</div>
      <ul class="ap-legend">${segs.map(([k, n]) => `<li><i class="ap-${k}" aria-hidden="true"></i><span class="grow">${name(k)}</span><b>${Math.round(n / st.total * 100)}%</b></li>`).join('')}</ul>
      <small class="muted">Share of all points · ${plural(st.n, 'autopsy', 'autopsies')} · ${st.total} points</small></div>
      ${top ? `<ul class="ap-tips" aria-label="Tips">${st.top.slice(0, 2).map(k => `<li><span class="e" aria-hidden="true">${WHY[k][0]}</span><div><b>${TIPS[k][0]}</b><br><small class="muted">${TIPS[k][1]}</small></div></li>`).join('')}</ul>` : ''}</div>
      <div class="row ap-foot">${log}</div></section>`;
  };
  // Calendar agenda: past exams get an Autopsy button (or a check once logged).
  window.autopsyEvBtn = e => (e.type !== 'exam' || e.d > today() ? '' : S.autopsy.some(a => a.ev === e.id) ? `<span class="ap-done" title="Autopsy logged">${icon('check', 14)} Autopsy</span>`
    : `<button class="btn sm ghost ap-evb" data-act="autopsyLog" data-ev="${e.id}" aria-label="Exam autopsy for ${esc(e.title)}">Autopsy</button>`);

  // Once per exam, within two weeks after it: a gentle nudge with a shortcut to the logger.
  function examNudge() {
    if (!S.profile || $('#app')?.hidden !== false) return;
    const t = today(), from = L.addDays(t, -14), e = S.events.find(e => e.type === 'exam' && e.d < t && e.d >= from && !e.apN && !S.autopsy.some(a => a.ev === e.id));
    if (!e) return;
    e.apN = 1; const text = `How did ${e.title} go? A 1-minute autopsy helps next time.`;
    notify(text, '🔎', true); toast('🔎  ' + text, '', ['Autopsy', () => ACT.autopsyLog({ dataset: { ev: e.id } })]);
  }
  setTimeout(examNudge, 5000); setInterval(examNudge, 60000);

  // ----- To-do: "Life happens" re-calibrate -----
  const COOL = 72 * 36e5, CAP = { low: 2, some: 3, full: 5 };
  const ENERGY = [['low', '🪫', 'Low', 'Gentle. Up to 2 tasks a day.'], ['some', '🔋', 'Some', 'Steady. Up to 3 a day.'], ['full', '⚡', 'Full', 'Bring it on. Up to 5 a day.']];
  const until = ms => (ms >= 864e5 ? plural(Math.round(ms / 864e5), 'day') : plural(Math.ceil(ms / 36e5), 'hour'));
  const wait = () => (S.recal?.last || 0) + COOL - Date.now();
  window.recalButton = () => {
    const w = wait();
    if (w > 0) return `<button class="btn sm ghost rc-btn cool" data-act="recal" aria-disabled="true" aria-label="Re-calibrate, available again in ${until(w)}" title="Plans need a chance to work">${icon('sliders', 15)} Re-calibrate in ${until(w)}</button>`;
    const late = S.tasks.some(x => !x.done && x.due && x.due < today());
    return `<button class="btn sm ${late ? 'rc-btn hot' : 'ghost rc-btn'}" data-act="recal" title="Re-plan unfinished tasks around the time you really have">${late ? '<span class="rc-sprout" aria-hidden="true">🌱</span> Life happened? Re-calibrate' : `${icon('sliders', 15)} Re-calibrate`}</button>`;
  };
  ACT.recal = () => {
    if (wait() > 0) return toast(`You can re-calibrate again in ${until(wait())}. Plans need a chance to work.`);
    const t = today(), exam = S.events.filter(e => e.type === 'exam' && e.d > t).sort((a, b) => a.d.localeCompare(b.d))[0], end = exam ? L.addDays(exam.d, -1) : L.addDays(t, 6);
    const n = S.tasks.filter(x => !x.done && x.due && x.due <= end).length;
    if (!n) return toast('Nothing dated to re-plan right now. Your list is already guilt-free.');
    const free = [1, 1, 1, 1, 1, 1, 1], frog = S.todo.frog?.id, find = id => S.tasks.find(x => x.id === id);
    let energy = 'some', plan;
    const body = $('#rcBody', modal('<div id="rcBody"></div>', 'rc-modal'));

    function ask() {
      body.innerHTML = `<div class="rc-head">${ember(58, 0)}<div><h2>Life happens</h2><p class="muted">No red numbers, no catching up on guilt. Tell me what you really have and I will quietly re-plan your ${plural(n, 'unfinished task')} ${exam ? `before <b>${esc(exam.title)}</b> on ${fmt(exam.d)}` : 'over the next 7 days'}.</p></div></div>
        <label class="f">Energy this week</label><div class="pick rc-energy" role="group" aria-label="Energy this week">${ENERGY.map(([v, e, b, d]) => `<button type="button" class="${v === energy ? 'on' : ''}" aria-pressed="${v === energy}" data-e="${v}"><span class="e" aria-hidden="true">${e}</span><b>${b}</b><span>${d}</span></button>`).join('')}</div>
        <label class="f">Free days</label><div class="rc-days" role="group" aria-label="Free days">${DOW.map((d, i) => `<button type="button" aria-pressed="${!!free[i]}" data-i="${i}">${d}</button>`).join('')}</div>
        <p class="err" role="alert"></p><div class="foot"><button class="btn ghost" type="button" data-act="closeModal">Not now</button><button class="btn" type="button" id="rcGo">Preview the plan ${icon('right', 16)}</button></div>`;
      body.onclick = e => {
        const en = e.target.closest('[data-e]'), dy = e.target.closest('.rc-days button');
        if (en) { energy = en.dataset.e; $$('[data-e]', body).forEach(b => { b.classList.toggle('on', b === en); b.setAttribute('aria-pressed', b === en); }); sfx.pick(); }
        if (dy) { free[dy.dataset.i] = free[dy.dataset.i] ? 0 : 1; dy.setAttribute('aria-pressed', !!free[dy.dataset.i]); sfx.tap(); }
        if (e.target.closest('#rcGo')) {
          if (!free.some(Boolean)) { $('.err', body).textContent = 'Pick at least one free day. Even a short one counts.'; return replay($('.rc-days', body), 'shake'); }
          preview();
        }
      };
      $('.rc-energy .on', body).focus();
    }

    function preview() {
      plan = L.recalPlan(S.tasks, { today: t, end, free, cap: CAP[energy], first: frog ? [frog] : [], subject: exam?.title });
      const used = plan.days.filter(d => d.ids.length), rest = plan.days.length - used.length, moved = used.reduce((s, d) => s + d.ids.length, 0);
      const firsts = [used.some(d => d.ids.includes(frog)) && 'the frog', plan.topic.length && 'exam topics'].filter(Boolean).join(' and ');
      const item = id => { const x = find(id); return `<li>${id === frog ? '<span title="Frog of the day">🐸</span> ' : ''}${plan.topic.includes(id) ? '<span class="rc-tp" title="Matches the exam topic">★</span> ' : ''}${esc(x.t)}</li>`; };
      body.innerHTML = `<div class="rc-head">${ember(58, 0)}<div><h2>Your fresh plan</h2><p class="muted">${plural(moved, 'task')} over ${plural(used.length, 'day')}, about ${Math.ceil(moved / (used.length || 1))} a day${exam ? `, all before ${esc(exam.title)}` : ''}. ${firsts ? `${firsts[0].toUpperCase() + firsts.slice(1)} go first.` : 'Earliest deadlines go first.'}</p></div></div>
        <ol class="rc-plan">${used.map((d, i) => `<li style="--i:${i}"><b>${d.d === t ? 'Today' : fmt(d.d)}</b><ul>${d.ids.map(item).join('')}</ul></li>`).join('')}</ol>
        ${rest ? `<p class="rc-note">Then ${plural(rest, 'free day')} with nothing planned. Room to breathe or review.</p>` : ''}
        ${plan.parked.length ? `<details class="rc-park"><summary>${plural(plan.parked.length, 'task')} parked for later</summary><p class="muted">No date, no pressure. ${plan.parked.length === 1 ? 'It waits' : 'They wait'} in Someday until you have room.</p><ul>${plan.parked.map(item).join('')}</ul></details>` : ''}
        ${plan.keep.length ? `<p class="rc-note">${plural(plan.keep.length, 'task')} due after ${fmt(end)} ${plan.keep.length === 1 ? 'keeps its' : 'keep their'} date.</p>` : ''}
        <div class="foot"><button class="btn ghost" type="button" id="rcBack">${icon('left', 16)} Back</button><button class="btn" type="button" id="rcApply">${icon('check', 16)} Apply plan</button></div>`;
      body.onclick = e => { if (e.target.closest('#rcBack')) ask(); else if (e.target.closest('#rcApply')) apply(); };
      $('#rcApply', body).focus();
    }

    function apply() {
      const prev = new Map(), last = S.recal.last;
      const set = (id, d) => { const x = find(id); if (!x) return; prev.set(x, [x.due, x.rang]); x.due = d; delete x.rang; }; // moved tasks ring again on their new day
      plan.days.forEach(d => d.ids.forEach(id => set(id, d.d))); plan.parked.forEach(id => set(id, ''));
      S.recal.last = Date.now(); save(); closeModal(); sfx.ok(); refresh();
      toast('New plan, clean slate. One day at a time, you have got this.', '', ['Undo', () => {
        for (const [x, [d, r]] of prev) { x.due = d; if (r) x.rang = r; }
        S.recal.last = last; save(); refresh();
      }]);
    }
    ask();
  };
})();
