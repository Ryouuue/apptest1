// Pure logic shared by the browser (window.TempoLogic) and tests/logic.test.js (node).
(function (root) {
  'use strict';
  const TRAITS = ['drive', 'consistency', 'focus', 'calm', 'motivation', 'independence', 'load', 'urgency'];

  // Each option may carry: fx (trait deltas), vak (learning-style vote), set (profile fields).
  const QUESTIONS = [
    { id: 'name', sec: 'You', type: 'text', q: "Hi, I'm Ember. What should I call you?" },
    { id: 'age', sec: 'You', type: 'age', q: 'How old is {n}?' }, // only the AI tutors use it (to explain at the right level); never shown on the leaderboard
    { id: 'mode', sec: 'You', q: 'What is {n} studying for?', o: [
      { e: '🏫', t: 'School', set: { mode: 'School' } },
      { e: '🎓', t: 'University', set: { mode: 'Campus' }, fx: { load: 8 } },
      { e: '📝', t: 'A big exam or certification', set: { mode: 'Exam' }, fx: { urgency: 10, drive: 10 } },
      { e: '🛠️', t: 'Skills for myself', set: { mode: 'Self-taught' }, fx: { independence: 15, motivation: 8 } }] },
    { id: 'goal', sec: 'You', q: "What is {n}'s main goal right now?", o: [
      { e: '📈', t: 'Get better grades', set: { goal: 'better grades' }, fx: { drive: 15 } },
      { e: '🎯', t: 'Pass one important exam', set: { goal: 'passing the big exam' }, fx: { drive: 20, urgency: 8 } },
      { e: '🧠', t: 'Truly understand the material', set: { goal: 'deep understanding' }, fx: { motivation: 15, focus: 8 } },
      { e: '🌱', t: 'Build a steady study habit', set: { goal: 'a steady habit' }, fx: { consistency: 10, drive: 5 } }] },
    { id: 'daily', sec: 'You', q: 'How much time can {n} study on a normal day?', o: [
      { e: '⏱️', t: '15 minutes', set: { daily: 15 }, fx: { load: -5 } },
      { e: '🕧', t: '30 minutes', set: { daily: 30 } },
      { e: '🕐', t: '1 hour', set: { daily: 60 }, fx: { drive: 5 } },
      { e: '🕑', t: '2 hours or more', set: { daily: 120 }, fx: { drive: 10, load: 8 } }] },

    { id: 'chrono', sec: 'Rhythm', q: "When is {n}'s head clearest?", o: [
      { e: '🌅', t: 'Early morning · 05.00–09.00', set: { chrono: 'Morning', hour: 6 }, fx: { consistency: 5 } },
      { e: '☀️', t: 'Midday · 10.00–14.00', set: { chrono: 'Midday', hour: 10 } },
      { e: '🌇', t: 'Afternoon · 15.00–18.00', set: { chrono: 'Afternoon', hour: 16 } },
      { e: '🌙', t: 'Evening · 19.00–24.00', set: { chrono: 'Night', hour: 20 } }] },
    { id: 'start', sec: 'Rhythm', q: 'A task is due in one week. When does {n} start?', o: [
      { e: '⚡', t: 'The same day', fx: { urgency: -20, consistency: 15 } },
      { e: '🗓️', t: 'I plan it and spread it out', fx: { urgency: -10, consistency: 20, calm: 5 } },
      { e: '⏳', t: 'When the pressure builds', fx: { urgency: 20, consistency: -10 } },
      { e: '🌃', t: 'The night before', fx: { urgency: 35, consistency: -20, calm: -10 } }] },
    { id: 'span', sec: 'Rhythm', q: 'How long can {n} focus before drifting?', o: [
      { e: '🐇', t: 'About 10 minutes', set: { pomo: 15 }, fx: { focus: -25 } },
      { e: '🍅', t: 'About 25 minutes', set: { pomo: 25 } },
      { e: '🎧', t: 'About 45 minutes', set: { pomo: 45 }, fx: { focus: 20 } },
      { e: '🤿', t: '90 minutes or more', set: { pomo: 50 }, fx: { focus: 35 } }] },
    { id: 'often', sec: 'Rhythm', q: 'How often does {n} study right now?', o: [
      { e: '📆', t: 'Every day', fx: { consistency: 25 } },
      { e: '🔁', t: 'A few times a week', fx: { consistency: 8 } },
      { e: '🚨', t: 'Only before exams', fx: { consistency: -15, urgency: 15 } },
      { e: '🌫️', t: 'Rarely', fx: { consistency: -25, motivation: -10 } }] },

    { id: 's1', sec: 'Style', q: 'A brand-new topic. What does {n} reach for first?', o: [
      { e: '🎬', t: 'A video, diagram or picture', vak: 'v' },
      { e: '🎙️', t: 'Someone explaining it out loud', vak: 'a' },
      { e: '🧪', t: 'Trying it hands-on right away', vak: 'k' }] },
    { id: 's2', sec: 'Style', q: 'What helps {n} remember things best?', o: [
      { e: '🖍️', t: 'Colour-coded notes and sketches', vak: 'v' },
      { e: '🗣️', t: 'Saying it out loud or teaching a friend', vak: 'a' },
      { e: '✍️', t: 'Writing, building or acting it out', vak: 'k' }] },
    { id: 's3', sec: 'Style', q: 'What sticks most from a class?', o: [
      { e: '📊', t: 'The slides and what was on the board', vak: 'v' },
      { e: '👂', t: "The teacher's voice and stories", vak: 'a' },
      { e: '🔧', t: 'The exercises and experiments', vak: 'k' }] },
    { id: 's4', sec: 'Style', q: '{n} needs to get somewhere new. How?', o: [
      { e: '🗺️', t: 'Look at a map', vak: 'v' },
      { e: '💬', t: 'Ask someone for directions', vak: 'a' },
      { e: '🚶', t: 'Start walking and figure it out', vak: 'k' }] },

    { id: 'sport', sec: 'Life', q: "What is {n}'s favourite way to move?", o: [
      { e: '⚽', t: 'Team sports · football, basketball', vak: 'k', set: { sport: 'team sports' }, fx: { motivation: 5 } },
      { e: '🏃', t: 'Running, gym or swimming', vak: 'k', set: { sport: 'training' }, fx: { consistency: 8 } },
      { e: '🎮', t: 'Esports and gaming', vak: 'v', set: { sport: 'gaming' }, fx: { focus: 5 } },
      { e: '🛋️', t: 'Not really a sports person', set: { sport: 'none' } }] },
    { id: 'hobby', sec: 'Life', q: 'And the favourite hobby?', o: [
      { e: '🎵', t: 'Music · listening or playing', vak: 'a', set: { hobby: 'music' } },
      { e: '🎨', t: 'Drawing, design or photography', vak: 'v', set: { hobby: 'art' } },
      { e: '🧩', t: 'Games, crafts or building things', vak: 'k', set: { hobby: 'making' } },
      { e: '📚', t: 'Reading or writing', set: { hobby: 'reading' }, fx: { focus: 8 } }] },
    { id: 'nerves', sec: 'Life', q: 'The day before a test, {n} feels…', o: [
      { e: '😌', t: 'Calm', fx: { calm: 30 } },
      { e: '🙂', t: 'A bit nervous', fx: { calm: 10 } },
      { e: '😬', t: 'Stressed', fx: { calm: -15 } },
      { e: '😱', t: 'Total panic', fx: { calm: -30, urgency: 5 } }] },
    { id: 'load', sec: 'Life', q: 'How heavy is the workload right now?', o: [
      { e: '🪶', t: 'Light', fx: { load: -25 } },
      { e: '⚖️', t: 'Manageable', fx: { load: -5 } },
      { e: '🏋️', t: 'Heavy', fx: { load: 20 } },
      { e: '🌊', t: 'I am drowning', fx: { load: 35, calm: -10 } }] },
    { id: 'stuck', sec: 'Life', q: 'Stuck on a problem. What happens next?', o: [
      { e: '🧗', t: 'Keep at it alone', fx: { independence: 30 } },
      { e: '🔎', t: 'Search online', fx: { independence: 15 } },
      { e: '🤖', t: 'Ask an AI', fx: { independence: 5 } },
      { e: '🙋', t: 'Ask a friend or teacher', fx: { independence: -20 } }] },
    { id: 'fuel', sec: 'Life', q: 'What keeps {n} going?', o: [
      { e: '🔥', t: 'Streaks and rewards', fx: { motivation: 15 } },
      { e: '📈', t: 'Seeing my progress on a graph', fx: { motivation: 10, drive: 10 } },
      { e: '⏰', t: 'A deadline', fx: { urgency: 15, motivation: -5 } },
      { e: '✨', t: 'Pure curiosity', fx: { motivation: 25, independence: 5 } }] },
  ];

  const ARCH = {
    urgency: ['The Deadline Runner', 'does the best work when the clock is loud. Pressure is fuel; the trick is starting the engine a little earlier.'],
    consistency: ['The Steady Builder', 'shows up again and again. Small bricks, laid daily, build the tallest walls.'],
    focus: ['The Deep Diver', 'can sink into a topic for a long time. Protect those long blocks and the rest follows.'],
    calm: ['The Cool Head', 'stays level when exams get close. That calm is an edge; pair it with a clear plan.'],
    motivation: ['The Spark Chaser', 'runs on curiosity and small wins. Keep the sparks coming with visible progress.'],
    independence: ['The Lone Explorer', 'likes to crack problems solo. Great for depth; just ask for help before an hour is lost.'],
    load: ['The Juggler', 'is carrying a lot at once. Fewer, sharper sessions beat long tired ones.'],
    drive: ['The Goal Hunter', 'has a target and wants it badly. Break it into weekly checkpoints and hunt them one by one.'],
  };
  const STYLE = {
    v: ['Visual', ['Turn each chapter into a mind map on the Big Archive', 'Colour-code sticky notes by topic', 'Ask the tutor for tables and diagrams']],
    a: ['Auditory', ['Read key ideas out loud, then explain them to the tutor', 'Study with low-key instrumental music', 'Say a one-minute summary after every session']],
    k: ['Kinesthetic', ['Start with practice questions before the theory', 'Drag and regroup sticky notes while revising', 'Use short blocks and move during breaks']],
  };

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function scoreSurvey(ans) {
    const traits = Object.fromEntries(TRAITS.map(k => [k, 50])), votes = { v: 0, a: 0, k: 0 };
    const p = { mode: 'School', goal: 'better grades', daily: 30, pomo: 25, chrono: 'Afternoon', hour: 16, sport: 'none', hobby: 'reading' };
    for (const q of QUESTIONS) {
      const o = q.o && q.o[ans[q.id]];
      if (!o) continue;
      for (const k in o.fx || {}) traits[k] += o.fx[k];
      if (o.vak) votes[o.vak]++;
      Object.assign(p, o.set);
    }
    for (const k of TRAITS) traits[k] = clamp(traits[k], 8, 100);
    const total = votes.v + votes.a + votes.k;
    const v = total ? Math.round(votes.v / total * 100) : 34, a = total ? Math.round(votes.a / total * 100) : 33;
    const vak = { v, a, k: 100 - v - a };
    const sk = ['v', 'a', 'k'].reduce((m, k) => (vak[k] > vak[m] ? k : m), 'v');
    const sorted = [...TRAITS].sort((x, y) => traits[y] - traits[x]);
    const top = sorted[0], low = sorted[sorted.length - 1], age = Number.parseInt(ans.age, 10);
    return {
      ...p, name: String(ans.name || '').trim().slice(0, 24) || 'Friend', age: age >= 5 && age <= 100 ? age : null, traits, vak, styleKey: sk, style: STYLE[sk][0], tips: STYLE[sk][1],
      top, low, archetype: ARCH[top][0], blurb: ARCH[top][1],
      tags: [p.mode + ' mode', STYLE[sk][0] + ' type', p.chrono + ' type'],
    };
  }

  function summary(p) {
    return [
      `${p.name} ${p.blurb}`,
      `Learning style: ${p.vak.v}% visual, ${p.vak.a}% auditory, ${p.vak.k}% kinesthetic. ${p.style} input lands best, so Tempo leans on it.`,
      `Strongest signal is ${p.top}; the one to grow is ${p.low}.`,
      `Plan: ${p.pomo}-minute focus blocks, ${p.daily} minutes a day, starting around ${String(p.hour).padStart(2, '0')}.00 when the head is clearest. Goal: ${p.goal}.`,
    ];
  }

  // ----- dates, streaks, levels -----
  const dateKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const weekStart = k => addDays(k, -((parseKey(k).getDay() + 6) % 7)); // Monday

  // A streak survives until the end of today: if today is empty, count from yesterday.
  function streak(days, today) {
    let d = days.has(today) ? today : addDays(today, -1), n = 0;
    while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  // Consecutive weeks with at least `need` study days; the running week counts once it qualifies.
  function weekStreak(days, today, need = 3) {
    const c = {};
    for (const d of days) { const w = weekStart(d); c[w] = (c[w] || 0) + 1; }
    let w = weekStart(today), n = (c[w] || 0) >= need ? 1 : 0;
    for (w = addDays(w, -7); (c[w] || 0) >= need; w = addDays(w, -7)) n++;
    return n;
  }
  function levelOf(xp) {
    const level = Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1, base = 100 * (level - 1) ** 2;
    return { level, into: xp - base, span: 100 * level ** 2 - base };
  }

  const ACH = [
    { id: 'first', e: '🌱', n: 'First spark', d: 'Finish a focus session', ok: s => s.sessions >= 1 },
    { id: 's3', e: '🔥', n: 'Warming up', d: '3-day streak', ok: s => s.streak >= 3 },
    { id: 's7', e: '🌋', n: 'On fire', d: '7-day streak', ok: s => s.streak >= 7 },
    { id: 'w2', e: '🗓️', n: 'Weekly rhythm', d: '2-week streak', ok: s => s.weeks >= 2 },
    { id: 'h1', e: '⏳', n: 'First hour', d: '60 minutes studied', ok: s => s.totalMin >= 60 },
    { id: 'h10', e: '🏔️', n: 'Ten hours', d: '600 minutes studied', ok: s => s.totalMin >= 600 },
    { id: 'quiz', e: '❓', n: 'Quiz taker', d: 'Finish a quiz', ok: s => s.quizzes >= 1 },
    { id: 'perfect', e: '💯', n: 'Flawless', d: 'Perfect quiz score', ok: s => s.perfect },
    { id: 'arch', e: '🗂️', n: 'Archivist', d: '10 sticky notes on the Big Archive', ok: s => s.stickies >= 10 },
    { id: 'writer', e: '📝', n: 'Note maker', d: 'Write 5 notes', ok: s => s.notes >= 5 },
    { id: 'owl', e: '🦉', n: 'Night owl', d: 'Study after 22.00', ok: s => s.night },
    { id: 'lark', e: '🐦', n: 'Early bird', d: 'Study before 08.00', ok: s => s.early },
    { id: 'chap', e: '📖', n: 'Chapter closer', d: 'Finish a course chapter', ok: s => s.chapters >= 1 },
    { id: 'course', e: '🎓', n: 'Graduate', d: 'Finish a whole course', ok: s => s.coursesDone >= 1 },
    { id: 'lvl5', e: '⭐', n: 'Level 5', d: 'Reach level 5', ok: s => s.level >= 5 },
    { id: 'lesson', e: '🧩', n: 'First lesson', d: 'Finish a lesson on the Learn path', ok: s => s.lessons >= 1 },
    { id: 'cards', e: '🃏', n: 'Card shark', d: 'Review 50 flashcards', ok: s => s.reviews >= 50 },
    { id: 'quests', e: '🗝️', n: 'Quest keeper', d: 'Clear all daily quests 3 times', ok: s => s.chests >= 3 },
    { id: 'todo1', e: '✏️', n: 'Crossed off', d: 'Finish your first to-do', ok: s => s.tasksDone >= 1 },
    { id: 'todo25', e: '🗡️', n: 'List slayer', d: 'Finish 25 to-dos', ok: s => s.tasksDone >= 25 },
    { id: 'frog', e: '🐸', n: 'Frog eater', d: 'Finish the frog of the day before noon 3 times', ok: s => s.frogs >= 3 },
    { id: 'guide', e: '🧭', n: 'Tour guide', d: 'Finish every tutorial', ok: s => s.tours },
    // Earned only on Tempo's server (it checks the place itself) and worth more than the usual 5 points: pts (private.medal_pts).
    { id: 'signin', e: '🤝', n: 'Team player', d: 'Sign in with Google and join the leaderboard', pts: 20, ok: s => !!s.signedIn },
    { id: 'top100', e: '🥁', n: 'Top 100', d: 'Reach the top 100 on the worldwide leaderboard', pts: 25, ok: s => s.rank >= 1 && s.rank <= 100 },
    { id: 'top10', e: '🎼', n: 'Top 10', d: 'Reach the top 10 worldwide', pts: 50, ok: s => s.rank >= 1 && s.rank <= 10 },
    { id: 'top3', e: '🏆', n: 'Podium', d: 'Reach the top 3 worldwide', pts: 100, ok: s => s.rank >= 1 && s.rank <= 3 },
    { id: 'top1', e: '👑', n: 'Number one', d: 'Reach first place worldwide', pts: 200, ok: s => s.rank === 1 },
  ];

  // ----- markdown, Obsidian flavour (escape first: note bodies and AI replies are untrusted) -----
  // Code, math, links and the few allowed HTML tags are parked as \u0001n\u0002 placeholders so later passes cannot touch them.
  const SAFE_TAG = /<span style="color:\s*(?:#[0-9a-f]{3,8}|[a-z]{3,20})">|<mark style="background:\s*(?:#[0-9a-f]{3,8}|[a-z]{3,20})">|<\/span>|<\/?mark>|<\/?u>|<br\s*\/?>/gi;
  const footDefs = src => { const d = {}; for (const m of String(src || '').matchAll(/^\[\^([^\]]+)\]:\s*(.*)$/gm)) d[esc(m[1])] = esc(m[2]); return d; };
  const noPh = s => s.replace(/\u0001\d+\u0002/g, ''); // attribute values never carry parked HTML
  function inline(s, ctx) {
    const keep = [], put = h => '\u0001' + (keep.push(h) - 1) + '\u0002';
    s = s.replace(/%%.*?%%/g, '')
      .replace(/`([^`]+)`/g, (_, c) => put(`<code>${esc(c)}</code>`))
      .replace(/\\([\\`*_{}[\]()#+\-.!|~=$%^<>])/g, (_, c) => put(esc(c)))
      .replace(/\$(?=\S)([^$\n]*?\S)\$/g, (_, t) => put(`<span class="math" data-tex="${esc(t)}">${esc(t)}</span>`))
      .replace(SAFE_TAG, t => put(/^<br/i.test(t) ? '<br>' : t));
    s = esc(s)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => put(/^tempo-img:\w+$/.test(src) ? `<img data-img="${src.slice(10)}" alt="${noPh(alt)}">` : /^https?:\/\//.test(src) ? `<img src="${src}" alt="${noPh(alt)}" loading="lazy">` : ''))
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, h) => put(`<a href="${h}" target="_blank" rel="noopener">${t}</a>`))
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, a) => put(`<a class="wl" data-act="wikilink" data-t="${noPh(t).trim()}">${(a || t).trim()}</a>`))
      .replace(/\^\[([^\]]+)\]/g, (_, t) => { ctx.fns.push(noPh(t)); return put(`<sup class="fn" title="${noPh(t)}">${ctx.fns.length}</sup>`); })
      .replace(/\[\^([^\]]+)\]/g, (_, k) => put(`<sup class="fn" title="${ctx.defs[k] || ''}">${k}</sup>`))
      .replace(/\*\*\*(?=\S)(.*?\S)\*\*\*/g, '<b><i>$1</i></b>').replace(/___(?=\S)(.*?\S)___/g, '<b><i>$1</i></b>')
      .replace(/\*\*(?=\S)(.*?\S)\*\*/g, '<b>$1</b>').replace(/__(?=\S)(.*?\S)__/g, '<b>$1</b>')
      .replace(/\*(?=\S)(.*?\S)\*/g, '<i>$1</i>').replace(/(^|[^\w])_(?=\S)(.*?\S)_(?!\w)/g, '$1<i>$2</i>')
      .replace(/~~(?=\S)(.*?\S)~~/g, '<s>$1</s>').replace(/==(?=\S)(.*?\S)==/g, '<mark>$1</mark>')
      .replace(/(^|\s)#([\p{L}\w/-]*\p{L}[\p{L}\w/-]*)/gu, '$1<span class="tag">#$2</span>');
    for (let i = 0; i < 3 && s.includes('\u0001'); i++) s = s.replace(/\u0001(\d+)\u0002/g, (_, k) => keep[k]);
    return s;
  }
  // One line of markdown without the paragraph wrapper: quiz questions, options, flashcards and lesson questions use it,
  // so $math$ reaches KaTeX (window.mdEnhance) instead of showing as code. A cloze blank (_____) stays a blank.
  const mdInline = s => inline(String(s ?? '').replace(/_{3,}/g, ''), { defs: {}, fns: [] }).replace(//g, '<span class="blank">_____</span>');
  // ```chart blocks: "type: bar|line|pie" then "Label: number" lines, drawn as a small SVG.
  function chart(src) {
    let type = 'bar'; const rows = [];
    for (const l of src.split('\n')) {
      const ty = l.match(/^\s*type\s*:\s*(bar|line|pie)\s*$/i), m = l.match(/^\s*([^:]+?)\s*:\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (ty) type = ty[1].toLowerCase(); else if (m && rows.length < 24) rows.push([esc(m[1]), Math.max(0, +m[2])]);
    }
    if (!rows.length) return `<pre class="code"><code>${esc(src)}</code></pre>`;
    const W = 520, H = 230, n = rows.length, max = Math.max(...rows.map(r => r[1])) || 1, f = x => +x.toFixed(1);
    let g = '';
    if (type === 'pie') {
      const tot = rows.reduce((a, r) => a + r[1], 0) || 1; let a0 = -Math.PI / 2;
      rows.forEach(([lb, v], i) => {
        const a1 = a0 + v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, p = a => [f(115 + Math.cos(a) * 95), f(115 + Math.sin(a) * 95)];
        g += v >= tot ? `<circle class="s${i % 6}" cx="115" cy="115" r="95"/>` : `<path class="s${i % 6}" d="M115 115L${p(a0)}A95 95 0 ${big} 1 ${p(a1)}Z"/>`;
        g += `<rect class="s${i % 6}" x="250" y="${18 + i * 24}" width="12" height="12" rx="3"/><text x="270" y="${29 + i * 24}">${lb} · ${Math.round(v / tot * 100)}%</text>`;
        a0 = a1;
      });
    } else {
      const x = i => f(40 + (i + .5) * (W - 50) / n), y = v => f(H - 30 - v / max * (H - 50));
      g += `<path class="ax" d="M40 ${H - 30}H${W - 10}"/>`;
      if (type === 'line') g += `<path class="ln" d="${rows.map((r, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(r[1])).join('')}"/>` + rows.map((r, i) => `<circle class="s0" cx="${x(i)}" cy="${y(r[1])}" r="4.5"/>`).join('');
      else { const bw = f(Math.min(56, (W - 50) / n * .62)); g += rows.map((r, i) => `<rect class="s${i % 6}" x="${f(x(i) - bw / 2)}" y="${y(r[1])}" width="${bw}" height="${f(H - 30 - y(r[1]))}" rx="5" style="--i:${i}"/>`).join(''); }
      g += rows.map((r, i) => `<text x="${x(i)}" y="${H - 12}" text-anchor="middle">${r[0].slice(0, 14)}</text><text class="v" x="${x(i)}" y="${y(r[1]) - 7}" text-anchor="middle">${r[1]}</text>`).join('');
    }
    return `<figure class="chart" role="img" aria-label="${type} chart: ${rows.map(r => r[0] + ' ' + r[1]).join(', ')}"><svg viewBox="0 0 ${W} ${H}">${g}</svg></figure>`;
  }
  // opt.defs: footnote definitions of the whole note; opt.fns: shared inline-footnote list (the caller then prints them).
  // Task checkboxes carry data-line, the line index inside src.
  function md(src, opt = {}) {
    const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n'), own = !opt.fns;
    const ctx = { defs: opt.defs || footDefs(src), fns: opt.fns || [] }, sub = s => md(s, { defs: ctx.defs, fns: ctx.fns, nested: true });
    const lists = [];
    let out = '', para = [], i = 0, m;
    const flush = () => { if (para.length) { out += `<p>${para.map(l => inline(l, ctx)).join('<br>')}</p>`; para = []; } };
    const closeLists = () => { while (lists.length) out += `</${lists.pop().tag}>`; };
    const end = () => { flush(); closeLists(); };
    while (i < lines.length) {
      const line = lines[i], t = line.trim();
      if ((m = line.match(/^\s*(`{3,}|~{3,})\s*([\w+#.-]*)/))) {
        end();
        const fence = m[1], lang = m[2].toLowerCase(), body = [];
        while (++i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i]);
        i++;
        const code = body.join('\n');
        out += lang === 'mermaid' ? `<div class="mermaid-src" data-src="${esc(code)}"><pre class="code"><code>${esc(code)}</code></pre></div>` : lang === 'chart' ? chart(code)
          : `<pre class="code"${lang ? ` data-lang="${esc(lang)}"` : ''}><code${lang ? ` class="language-${esc(lang)}"` : ''}>${esc(code)}</code></pre>`;
        continue;
      }
      if (t.startsWith('$$')) {
        end();
        let tex = t.slice(2);
        if (tex.length >= 2 && tex.endsWith('$$')) tex = tex.slice(0, -2);
        else { const body = [tex]; while (++i < lines.length && !lines[i].trimEnd().endsWith('$$')) body.push(lines[i]); if (i < lines.length) body.push(lines[i].trimEnd().slice(0, -2)); tex = body.join('\n'); }
        i++; tex = tex.trim();
        out += `<div class="math blk" data-tex="${esc(tex)}">${esc(tex)}</div>`; continue;
      }
      if (t.startsWith('%%') && !t.slice(2).includes('%%')) { while (++i < lines.length && !lines[i].includes('%%')); i++; continue; } // hidden comment block
      if (/^([-*_])(\s*\1){2,}$/.test(t)) { end(); out += '<hr>'; i++; continue; }
      if ((m = t.match(/^(#{1,6})\s+(.*)$/))) { end(); out += `<h${m[1].length}>${inline(m[2].replace(/\s+#+$/, ''), ctx)}</h${m[1].length}>`; i++; continue; }
      if (/^\s*>/.test(line)) {
        end();
        const body = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
        const c = body[0].match(/^\[!([\w-]+)\]([+-]?)\s*(.*)$/);
        if (c) {
          const type = c[1].toLowerCase(), head = `<span class="c-ic" aria-hidden="true"></span><span>${inline(c[3] || type[0].toUpperCase() + type.slice(1), ctx)}</span>`, inner = sub(body.slice(1).join('\n'));
          out += c[2] ? `<details class="callout" data-c="${esc(type)}"${c[2] === '+' ? ' open' : ''}><summary class="ct">${head}</summary><div class="cb">${inner}</div></details>`
            : `<div class="callout" data-c="${esc(type)}"><div class="ct">${head}</div>${inner ? `<div class="cb">${inner}</div>` : ''}</div>`;
        } else out += `<blockquote>${sub(body.join('\n'))}</blockquote>`;
        continue;
      }
      if (line.includes('|') && (lines[i + 1] || '').includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])) {
        end();
        const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
        const head = cells(line), al = cells(lines[i + 1]).map(c => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : '')), st = k => (al[k] ? ` style="text-align:${al[k]}"` : '');
        let h = `<div class="tbl"><table><thead><tr>${head.map((c, k) => `<th${st(k)}>${inline(c, ctx)}</th>`).join('')}</tr></thead><tbody>`;
        i += 2;
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) { const r = cells(lines[i++]); h += `<tr>${head.map((_, k) => `<td${st(k)}>${inline(r[k] ?? '', ctx)}</td>`).join('')}</tr>`; }
        out += h + '</tbody></table></div>'; continue;
      }
      if ((m = t.match(/^\[\^([^\]]+)\]:\s*(.*)$/))) { end(); out += `<div class="fndef"><sup>${esc(m[1])}</sup> ${inline(m[2], ctx)}</div>`; i++; continue; }
      if ((m = line.match(/^([ \t]*)([-*+]|\d{1,9}[.)])\s+(.*)$/))) {
        flush();
        const ind = m[1].replace(/\t/g, '    ').length, tag = /\d/.test(m[2]) ? 'ol' : 'ul';
        while (lists.length && lists[lists.length - 1].ind > ind) out += `</${lists.pop().tag}>`;
        if (lists.length && lists[lists.length - 1].ind === ind && lists[lists.length - 1].tag !== tag) out += `</${lists.pop().tag}>`;
        if (!lists.length || lists[lists.length - 1].ind < ind) { lists.push({ ind, tag }); out += tag === 'ol' && parseInt(m[2], 10) !== 1 ? `<ol start="${parseInt(m[2], 10)}">` : `<${tag}>`; }
        const task = m[3].match(/^\[([ xX])\](?:\s+(.*))?$/), on = task && task[1] !== ' ';
        out += task ? `<li class="tk${on ? ' done' : ''}"><input type="checkbox" data-line="${i}"${on ? ' checked' : ''} aria-label="Done">${inline(task[2] || '', ctx)}</li>` : `<li>${inline(m[3], ctx)}</li>`;
        i++; continue;
      }
      if (!t) { end(); i++; continue; }
      if (lists.length && /^\s/.test(line)) { out = out.slice(0, -5) + '<br>' + inline(t, ctx) + '</li>'; i++; continue; } // indented line continues the list item
      closeLists(); para.push(t); i++;
    }
    end();
    if (own && !opt.nested && ctx.fns.length) out += `<section class="fns"><ol>${ctx.fns.map(f => `<li>${f}</li>`).join('')}</ol></section>`;
    return out;
  }
  // A note as editable blocks: runs of non-blank lines, with fenced code, $$ math and %% comments kept whole. s/e are line indexes (e exclusive).
  function blocks(src) {
    const lines = String(src ?? '').split('\n'), out = [];
    let s = -1, fence = null;
    const close = i => { if (s >= 0) { out.push({ s, e: i, t: lines.slice(s, i).join('\n') }); s = -1; } };
    lines.forEach((l, i) => {
      const t = l.trim();
      if (fence) { if (fence === '$$' ? t.endsWith('$$') : fence === '%%' ? t.includes('%%') : t.startsWith(fence)) fence = null; return; }
      if (!t) return close(i);
      if (s < 0) s = i;
      const f = t.match(/^(`{3,}|~{3,})/);
      if (f) fence = f[1];
      else if (t.startsWith('$$') && !(t.length > 3 && t.endsWith('$$'))) fence = '$$';
      else if (t.startsWith('%%') && !t.slice(2).includes('%%')) fence = '%%';
    });
    close(lines.length);
    return out;
  }
  const plain = s => String(s || '').replace(/```[\s\S]*?```|%%[\s\S]*?%%|\[![\w-]+\][+-]?/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[#>*_=~`|$[\]^]/g, '').replace(/\s+/g, ' ').trim();
  const links = body => [...String(body || '').matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map(m => m[1].trim());

  // ----- quizzes -----
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const validQuiz = arr => (Array.isArray(arr) ? arr : []).filter(q => q && typeof q.q === 'string' && Array.isArray(q.o) && q.o.length === 4
    && q.o.every(x => typeof x === 'string') && Number.isInteger(q.a) && q.a >= 0 && q.a < 4);

  // Key facts in notes: **bold terms**, "Term: definition" and "X is Y" lines. Feeds quizzes, flashcards and lessons.
  function facts(notes) {
    const out = new Map();
    for (const nt of notes || []) for (const raw of String(nt.body || '').split(/\n+/)) {
      if (/^\s*(#|\[\^)/.test(raw)) continue; // headings are titles and footnote lines are sources, not facts
      const line = raw.replace(/^(?:[>\-\s]|\d+\.\s|\*\s)+/, '').trim();
      if (line.length < 12) continue;
      const bold = line.match(/\*\*([^*]{2,40})\*\*/);
      const m = bold || line.match(/^([^:]{2,40}):\s+(.{8,})$/) || line.match(/^(?:an?\s+|the\s+)?(.{2,40}?)\s+(?:is|are|means|adalah|merupakan)\s+(.{8,})$/i);
      if (m) { const term = m[1].trim(); if (!out.has(term.toLowerCase())) out.set(term.toLowerCase(), { term, text: line.replace(/\*\*/g, '') }); }
    }
    return [...out.values()];
  }
  const cloze = (f, pool, max = 4) => {
    const o = shuffle([f.term, ...shuffle(pool.filter(x => x.term !== f.term)).slice(0, max - 1).map(x => x.term)]);
    return { q: f.text.replace(f.term, '_____'), o, a: o.indexOf(f.term), why: f.text };
  };
  // Offline quiz: needs four facts so every question has four options.
  function localQuiz(notes, n = 5) {
    const all = facts(notes);
    return all.length < 4 ? [] : shuffle(all).slice(0, n).map(f => cloze(f, all));
  }

  // ----- courses: a chapter is a list of steps, either { read } or { q, o, a, why } -----
  const validSteps = steps => (Array.isArray(steps) ? steps : []).filter(s => s && (typeof s.read === 'string' && s.read.trim()
    || typeof s.q === 'string' && Array.isArray(s.o) && s.o.length >= 2 && s.o.length <= 4 && s.o.every(x => typeof x === 'string') && Number.isInteger(s.a) && s.a >= 0 && s.a < s.o.length));
  // AI output is untrusted: keep only well-formed chapters and steps.
  function validCourse(c) {
    if (!c || typeof c.name !== 'string' || !Array.isArray(c.ch)) return null;
    const ch = c.ch.filter(x => x && typeof x.t === 'string').map(x => ({ t: x.t.slice(0, 80), done: false, steps: validSteps(x.steps) })).filter(x => x.steps.length).slice(0, 12);
    return ch.length ? { name: c.name.slice(0, 60), ch } : null;
  }
  // A note becomes a course: each heading section is a chapter (read it, then answer cloze questions on its facts).
  function courseFromNote(note) {
    const secs = []; let cur = null;
    for (const line of String(note.body || '').split('\n')) {
      const m = line.match(/^#{1,3}\s+(.*)/);
      if (m || !cur) secs.push(cur = { t: m ? m[1].trim() : note.title, lines: [] });
      if (!m) cur.lines.push(line);
    }
    const pool = facts([note]);
    const ch = secs.map(s => {
      const body = s.lines.join('\n').trim(), fs = facts([{ body }]);
      return { t: s.t, done: false, steps: [...(body ? [{ read: `## ${s.t}\n${body}` }] : []), ...(pool.length >= 2 ? fs.map(f => cloze(f, pool)) : [])] };
    }).filter(c => c.steps.length);
    return ch.length ? { name: note.title, ch } : null;
  }

  // Learn from notes with "Summarize with AI": the AI teaches each note's real key points (not its title) as lessons tagged
  // with the note's number n (1-based, in the order picked). AI output is untrusted: unknown notes and broken steps are dropped.
  function aiLessons(out, notes) {
    const ch = Array.isArray(out?.ch) ? out.ch : [];
    return ch.filter(c => c && typeof c.t === 'string' && Number.isInteger(c.n) && notes?.[c.n - 1])
      .map(c => ({ t: c.t.trim().slice(0, 72) || 'Lesson', done: false, src: notes[c.n - 1].id, steps: validSteps(c.steps) }))
      .filter(c => c.steps.length);
  }
  // Flashcards from "Summarize with AI": { q front, a back, n note number or 0 }, trimmed and capped, one card per answer.
  function validCards(arr) {
    const seen = new Set(), out = [];
    for (const c of Array.isArray(arr) ? arr : []) {
      const q = typeof c?.q === 'string' ? c.q.trim().slice(0, 300) : '', a = typeof c?.a === 'string' ? c.a.trim().slice(0, 200) : '';
      if (!q || !a || seen.has(a.toLowerCase())) continue;
      seen.add(a.toLowerCase()); out.push({ q, a, n: Number.isInteger(c.n) && c.n > 0 ? c.n : 0 });
      if (out.length === 40) break;
    }
    return out;
  }
  // Learn, from a Notes topic: the picked notes in the order picked, each cut into lessons at its headings, like an AI course.
  // Short sections join the next one (a lesson is never a one-liner); a lesson asks at most 8 questions, more go to a "part 2".
  // Distractors come from all picked notes. src keeps the note id for the course's + block.
  const LESSON_WORDS = 120, LESSON_QS = 8;
  function lessonsFromNotes(notes) {
    const pool = facts(notes);
    return (notes || []).flatMap(n => {
      const secs = []; let cur = null;
      for (const line of String(n.body || '').split('\n')) {
        const m = line.match(/^#{1,3}\s+(.*)/);
        if (m || !cur) secs.push(cur = { t: m ? m[1].trim() : n.title, lines: [] });
        if (!m) cur.lines.push(line);
      }
      const groups = []; let g = null;
      for (const s of secs) {
        const body = s.lines.join('\n').trim(); if (!body) continue;
        if (!g || g.words >= LESSON_WORDS) groups.push(g = { t: s.t, reads: [], body: '', words: 0 });
        g.reads.push({ read: `## ${s.t}\n${body}` }); g.body += body + '\n'; g.words += plain(body).split(' ').filter(Boolean).length;
      }
      if (groups.length > 1 && groups.at(-1).words < LESSON_WORDS / 2) { const last = groups.pop(), p = groups.at(-1); p.reads.push(...last.reads); p.body += last.body; }
      const own = facts([n]), from = pool.length >= 2 ? pool : own;
      return groups.flatMap(gr => {
        const qs = own.length >= 2 || pool.length >= 2 ? facts([{ body: gr.body }]).map(f => cloze(f, from)) : [];
        const t = String(groups.length > 1 ? gr.t : n.title || 'Untitled').slice(0, 72);
        return Array.from({ length: Math.max(1, Math.ceil(qs.length / LESSON_QS)) }, (_, k) => ({
          t: k ? `${t} · part ${k + 1}` : t, done: false, src: n.id, steps: [...(k ? [] : gr.reads), ...qs.slice(k * LESSON_QS, (k + 1) * LESSON_QS)] }));
      });
    }).filter(c => c.steps.length);
  }

  // ----- flashcards: Leitner boxes. grade 0 = again, 1 = good, 2 = easy -----
  const SRS_DAYS = [0, 1, 3, 7, 16, 35];
  const srs = (card, grade, today) => { const box = grade ? clamp((card.box || 0) + grade, 1, 5) : 0; return { ...card, box, due: addDays(today, SRS_DAYS[box]) }; };

  // ----- mind map: headings and bullets of a note as a tree -----
  function outline(src, title) {
    const root = { t: title, kids: [] }, stack = [{ lvl: 0, n: root }];
    for (const line of String(src || '').split('\n')) {
      let m, lvl;
      if ((m = line.match(/^(#{1,3})\s+(.*)/))) lvl = m[1].length;
      else if ((m = line.match(/^(\s*)[-*]\s+(.*)/))) lvl = 4 + Math.floor(m[1].length / 2);
      else continue;
      const t = m[2].replace(/\*\*|\[\[|\]\]|`/g, '').trim(); if (!t) continue;
      while (stack.length > 1 && stack[stack.length - 1].lvl >= lvl) stack.pop();
      const n = { t, kids: [] }; stack[stack.length - 1].n.kids.push(n); stack.push({ lvl, n });
    }
    return root.kids.length === 1 && root.kids[0].kids.length ? root.kids[0] : root; // a lone H1 is the real root
  }

  // ----- planning -----
  // One focus block per day for the next week, skipping days that already have a study block.
  function planWeek(events, today, hour, pomo, days = 7) {
    const has = new Set(events.filter(e => e.type === 'study').map(e => e.d)), out = [];
    for (let i = 0; i < days; i++) { const d = addDays(today, i); if (!has.has(d)) out.push({ d, time: String(hour).padStart(2, '0') + ':00', title: `${pomo}-min focus block`, type: 'study' }); }
    return out;
  }
  // A streak freeze covers exactly one missed day (yesterday) when the day before it was a study day.
  function applyFreeze(days, frozen, freezes, today) {
    const all = new Set([...days, ...frozen]), y = addDays(today, -1);
    return freezes > 0 && !all.has(today) && !all.has(y) && all.has(addDays(today, -2)) ? { frozen: [...frozen, y], freezes: freezes - 1, used: y } : { frozen, freezes, used: null };
  }
  // iCalendar export, so events can be imported into Google Calendar or Outlook.
  function toICS(events) {
    const t = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tempo//Study//EN', ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${e.id}@tempo`, `DTSTAMP:${e.d.replace(/-/g, '')}T000000Z`,
      `DTSTART:${e.d.replace(/-/g, '')}T${e.time.replace(':', '')}00`, 'DURATION:PT30M', `SUMMARY:${t(e.title)}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  }

  // ----- to-do: nag ladder and anti-cheat -----
  const DAY = 864e5, MIN_AGE = 15 * 60e3;
  // Whole days without progress while tasks wait: 0 calm, 1 reminder, 2-3 warnings, 4 lockdown.
  // The clock starts at the later of the last finished task and the oldest open one, so adding a new task never resets it.
  function nagLevel(tasks, lastDone, now) {
    const open = (tasks || []).filter(t => !t.done);
    if (!open.length) return 0;
    return clamp(Math.floor((now - Math.max(lastDone || 0, Math.min(...open.map(t => t.add)))) / DAY), 0, 4);
  }
  // Milliseconds until a task may be crossed off. Within the session that added it the monotonic clock must agree too,
  // so pushing the PC clock forward does not skip the wait.
  function crossWait(task, now, perfNow, session) {
    return Math.max(0, task.add + MIN_AGE - now, task.ses === session ? task.perf + MIN_AGE - perfNow : 0);
  }
  // AI output is untrusted: keep only short text tasks with an optional valid date.
  const validTasks = arr => (Array.isArray(arr) ? arr : []).filter(x => x && typeof x.t === 'string' && x.t.trim().length >= 2)
    .map(x => ({ t: x.t.trim().slice(0, 140), due: typeof x.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.due) && dateKey(parseKey(x.due)) === x.due ? x.due : '' })).slice(0, 20);
  // Open-Meteo weather codes (WMO) to an icon and a label.
  function wxInfo(code) {
    const c = +code, T = [[0, '☀️', 'Clear'], [2, '⛅', 'Partly cloudy'], [3, '☁️', 'Cloudy'], [48, '🌫️', 'Fog'], [57, '🌦️', 'Drizzle'], [67, '🌧️', 'Rain'], [77, '❄️', 'Snow'], [82, '🌦️', 'Showers'], [86, '🌨️', 'Snow showers'], [99, '⛈️', 'Thunderstorm']];
    const hit = T.find(([max]) => c <= max);
    return hit ? { e: hit[1], t: hit[2] } : { e: '🌡️', t: 'Weather' };
  }

  // ----- test autopsy: where the lost points went. Entries: { total, missed, reasons: { know, misread, time, guess } } -----
  const WHY = ['know', 'misread', 'time', 'guess'];
  function autopsyStats(list) {
    const rows = (Array.isArray(list) ? list : []).filter(a => a && a.total > 0), lost = { know: 0, misread: 0, time: 0, guess: 0 };
    let total = 0, missed = 0;
    for (const a of rows) {
      const m = clamp(+a.missed || 0, 0, a.total); let left = m;
      total += a.total; missed += m;
      for (const k of WHY) { const n = clamp(+a.reasons?.[k] || 0, 0, left); lost[k] += n; left -= n; } // reasons never claim more than was missed
    }
    const of = d => Object.fromEntries(WHY.map(k => [k, d ? lost[k] / d : 0]));
    return { n: rows.length, total, missed, lost, untagged: missed - WHY.reduce((s, k) => s + lost[k], 0), pct: of(total), share: of(missed), top: WHY.filter(k => lost[k]).sort((a, b) => lost[b] - lost[a]) };
  }

  // ----- to-do re-calibrate: spread unfinished dated tasks over the free days from today to end (inclusive) -----
  // free: 7 flags, Monday first. cap: most tasks a day. first: ids that go earliest (the frog), then tasks naming the exam subject.
  // Tasks due after end keep their date; tasks beyond cap x days are parked (no date). No free day in the window means every day counts.
  const NOT_SUBJECT = new Set(['exam', 'exams', 'test', 'final', 'finals', 'midterm', 'quiz', 'paper', 'mock', 'retake', 'part']);
  function recalPlan(tasks, { today, end, free = [1, 1, 1, 1, 1, 1, 1], cap = 3, first = [], subject = '' }) {
    const span = []; for (let d = today; d <= end; d = addDays(d, 1)) span.push(d);
    const days = span.filter(d => free[(parseKey(d).getDay() + 6) % 7]);
    if (!days.length) days.push(...span);
    const words = (String(subject).toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).filter(w => !NOT_SUBJECT.has(w));
    const topic = x => words.some(w => x.t.toLowerCase().includes(w)), rank = x => (first.includes(x.id) ? 0 : topic(x) ? 1 : 2);
    const open = (tasks || []).filter(x => !x.done && x.due), keep = open.filter(x => x.due > end).map(x => x.id);
    const todo = open.filter(x => x.due <= end).sort((a, b) => rank(a) - rank(b) || a.due.localeCompare(b.due) || a.add - b.add);
    const per = Math.max(1, Math.min(cap, Math.ceil(todo.length / days.length))), out = days.map(d => ({ d, ids: [] })), parked = [];
    todo.forEach((x, i) => (out[Math.floor(i / per)]?.ids || parked).push(x.id));
    return { days: out, parked, keep, topic: todo.filter(topic).map(x => x.id) };
  }

  const COURSE = { name: 'Learn how to learn', ch: [
    { t: 'Recall beats re-reading', steps: [
      { read: '## Why re-reading fools you\nReading a page twice feels productive because the page gets **familiar**. Familiar is not the same as known.\n\nThe honest test: close the page and say what was on it. Whatever you cannot say, you do not know yet.' },
      { q: 'Re-reading a chapter mostly builds…', o: ['Familiarity', 'Recall', 'Speed', 'Focus'], a: 0, why: 'It feels like knowing, but it is only recognition.' },
      { read: '## Active recall\nPull the idea **out** of your head instead of pushing it in again. Cover the notes, answer a question, write down what you remember, then check.\n\nEvery pull makes the next one easier.' },
      { q: 'Which one is active recall?', o: ['Highlighting the chapter', 'Answering questions with the book closed', 'Copying notes neatly', 'Listening to the lecture again'], a: 1, why: 'Recall means producing the answer yourself, without looking.' },
      { read: '## The Feynman check\nExplain the idea in plain words, as if to a younger student. The spot where you get stuck, or reach for jargon, is exactly the gap to review.' },
      { q: 'You get stuck while explaining an idea simply. That means…', o: ['You should memorise harder', 'The topic is too hard for you', 'You found the gap to review', 'You need longer sentences'], a: 2, why: 'Getting stuck is the technique working: it shows you what to study next.' }] },
    { t: 'Space it out', steps: [
      { read: '## Forgetting is part of the plan\nMemory fades fast after you learn something. Reviewing **just as it starts to fade** rebuilds it stronger than before.\n\nThat is why three short reviews across a week beat one long night.' },
      { q: 'When is the best moment to review?', o: ['Right after learning, five times in a row', 'Just as the memory starts to fade', 'Only the night before the test', 'Whenever it feels easy'], a: 1, why: 'A little forgetting makes the review effortful, and effort is what strengthens memory.' },
      { read: '## Mix it up\n**Interleaving** means mixing related topics in one session instead of finishing one before the next. It feels harder, and that is the point: your brain has to choose the right method each time.' },
      { q: 'Interleaving feels harder than studying one topic at a time. Is it worth it?', o: ['No, harder means worse', 'Yes, choosing the method is the practice', 'Only for languages', 'Only with a tutor'], a: 1, why: 'Tests mix topics too, so practising the choice pays off.' },
      { read: '## Sleep saves your work\nDuring sleep the brain replays the day and files it into long-term memory. Trading sleep for late study throws away part of what you just learned.' },
      { q: 'What does sleep do for studying?', o: ['Nothing, it is lost time', 'It moves learning into long-term memory', 'It only helps with maths', 'It replaces reviewing'], a: 1, why: 'Consolidation happens while you sleep.' }] },
    { t: 'Protect your focus', steps: [
      { read: '## One block, one task\nAttention switches cost more than they seem. A **focus block** is a short stretch with one task and nothing else: no tabs, no chat, phone out of reach.\n\nStart with a length you can actually finish.' },
      { q: 'What makes a focus block work?', o: ['Doing two subjects at once', 'One task and no interruptions', 'Background videos', 'Checking messages every five minutes'], a: 1, why: 'Every switch leaves part of your attention behind.' },
      { read: '## Breaks are part of the block\nAfter a block, step away properly: stand up, drink water, look far away. A real break refills attention. Scrolling a feed does not.' },
      { q: 'Which break actually restores focus?', o: ['Scrolling a feed', 'Starting a new subject', 'Standing up and moving a little', 'Skipping the break'], a: 2, why: 'Moving and resting your eyes recovers attention; feeds keep spending it.' },
      { read: '## Make starting tiny\nThe hardest minute is the first one. Shrink the start: open the book, set a ten-minute timer, do one question. Momentum takes care of the rest.' },
      { q: 'You do not feel like studying. What is the best first move?', o: ['Wait for motivation', 'Plan a four-hour session', 'Do one tiny, ten-minute start', 'Tidy your whole room first'], a: 2, why: 'Action comes first; motivation usually follows it.' }] }] };

  const STARTER = [
    { q: 'Which habit beats one long cram session?', o: ['Short sessions spread over days', 'Re-reading the night before', 'Highlighting everything', 'Studying only when motivated'], a: 0, why: 'Spaced practice gives memory time to consolidate between sessions.' },
    { q: 'What is the most reliable way to check you know something?', o: ['Feeling familiar with the page', 'Recalling it without looking', 'Reading it twice', 'Copying the notes neatly'], a: 1, why: 'Active recall exposes gaps that re-reading hides.' },
    { q: 'A 25-minute focus block followed by a short break is called…', o: ['Flow state', 'Deep work', 'The Pomodoro technique', 'Interleaving'], a: 2, why: 'Pomodoro uses fixed blocks and breaks to keep attention fresh.' },
    { q: 'Mixing different topics in one session is known as…', o: ['Chunking', 'Interleaving', 'Cramming', 'Mapping'], a: 1, why: 'Interleaving forces the brain to pick the right method each time.' },
    { q: 'Explaining a topic in simple words to find gaps is the…', o: ['Feynman technique', 'Leitner system', 'Cornell method', 'SQ3R method'], a: 0, why: 'If you cannot explain it simply, you have found what to review.' },
    { q: 'What helps memory most after a study session?', o: ['Scrolling social media', 'An energy drink', 'Starting a new subject at once', 'Sleep'], a: 3, why: 'Sleep is when the brain consolidates what it learned.' },
  ];

  // Study to-dos from a note without AI: one per section heading, then bold key terms, else three generic steps.
  function studySteps(body, max = 6) {
    const heads = [...String(body || '').matchAll(/^#{1,3}\s+(.+)$/gm)].map(m => 'Study ' + plain(m[1]));
    const out = [...heads, ...facts([{ body }]).map(f => 'Memorise ' + plain(f.term))].filter(t => t.length > 8);
    return (out.length ? [...new Set(out)] : ['Read the key ideas', 'Explain it in your own words', 'Make 5 flashcards and review them']).slice(0, max);
  }
  // AI-written notes: { title, notes: [{ title, body, kids }] }. Untrusted: keep well-formed parts, two levels, at most 14 notes.
  function validNotes(o) {
    let n = 0;
    const walk = (arr, d) => (Array.isArray(arr) ? arr : []).filter(x => x && typeof x.title === 'string' && x.title.trim() && n++ < 14)
      .map(x => ({ title: x.title.trim().slice(0, 80), body: typeof x.body === 'string' ? x.body.slice(0, 30000) : '', kids: d < 2 ? walk(x.kids || x.children, d + 1) : [] }));
    return o && typeof o === 'object' ? { title: String(o.title || '').trim().slice(0, 80), notes: walk(o.notes, 1) } : { title: '', notes: [] };
  }

  // Sunrise and sunset in minutes after local midnight (tz: minutes east of UTC), from NOAA's short solar formula; null during polar day or night.
  function sunTimes(lat, lon, d, tz) {
    const r = Math.PI / 180, g = 2 * Math.PI / 365 * (Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5) - 1);
    const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const c = Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dec)) - Math.tan(lat * r) * Math.tan(dec);
    if (Math.abs(c) > 1) return null;
    const ha = Math.acos(c) / r, wrap = m => ((Math.round(m) % 1440) + 1440) % 1440;
    return [wrap(720 - 4 * (lon + ha) - eq + tz), wrap(720 - 4 * (lon - ha) - eq + tz)];
  }

  // Some AI models write math as \( \) and \[ \]; the note renderer reads $ and $$. Unclosed delimiters stay as they are.
  const mathDelims = t => String(t).replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`).replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`);
  const api = { TRAITS, sunTimes, QUESTIONS, ACH, STARTER, STYLE, COURSE, mathDelims, esc, clamp, scoreSurvey, summary, dateKey, parseKey, addDays, weekStart, streak, weekStreak, levelOf, md, mdInline, blocks, plain, footDefs, links, shuffle, validQuiz, localQuiz,
    facts, validSteps, validCourse, courseFromNote, lessonsFromNotes, aiLessons, validCards, srs, outline, planWeek, applyFreeze, toICS, nagLevel, crossWait, validTasks, studySteps, validNotes, wxInfo, MIN_AGE, WHY, autopsyStats, recalPlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TempoLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
