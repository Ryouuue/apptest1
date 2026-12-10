// Run: node tests/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');

// survey: night-before + deadline fuel => Deadline Runner; style votes => VAK split summing to 100
const idx = (id, text) => L.QUESTIONS.find(q => q.id === id).o.findIndex(o => o.t.startsWith(text));
const p = L.scoreSurvey({ name: ' Ryo ', mode: 0, start: idx('start', 'The night before'), fuel: idx('fuel', 'A deadline'), chrono: 3, s1: 0, s2: 0, s3: 1, s4: 2 });
assert.equal(p.name, 'Ryo');
assert.equal(p.archetype, 'The Deadline Runner');
assert.equal(p.style, 'Visual');
assert.equal(p.vak.v + p.vak.a + p.vak.k, 100);
assert.deepEqual(p.tags, ['School mode', 'Visual type', 'Night type']);
assert.ok(Object.values(p.traits).every(v => v >= 8 && v <= 100));
assert.equal(L.scoreSurvey({}).name, 'Friend'); // empty survey still yields a usable profile
// AI math written as \( \) and \[ \] becomes the $ and $$ the renderer knows
assert.equal(L.mathDelims('so \\(u = x\\) and \\[ \\int x\\,dx \\] done'), 'so $u = x$ and \n$$\n\\int x\\,dx\n$$\n done');
assert.equal(L.mathDelims('plain $x^2$ text'), 'plain $x^2$ text');
assert.equal(L.mathDelims('price \\(not closed'), 'price \\(not closed');
// age: asked right after the name, kept as a whole number the AI tutors use; anything impossible is dropped
assert.equal(L.QUESTIONS[1].id, 'age');
assert.equal(L.QUESTIONS[1].type, 'age');
assert.equal(L.scoreSurvey({ name: 'A', age: 16 }).age, 16);
assert.equal(L.scoreSurvey({ name: 'A', age: '13' }).age, 13);
assert.equal(L.scoreSurvey({ name: 'A', age: 300 }).age, null);
assert.equal(L.scoreSurvey({}).age, null);
assert.equal(L.summary(p).length, 4);

// streaks
const days = new Set(['2026-11-13', '2026-11-14', '2026-11-15']);
assert.equal(L.streak(days, '2026-11-15'), 3);
assert.equal(L.streak(days, '2026-11-16'), 3, 'alive until today ends');
assert.equal(L.streak(days, '2026-11-17'), 0, 'broken after a missed day');
assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
assert.equal(L.weekStart('2026-11-15'), '2026-11-09'); // Sunday belongs to the week starting Monday
const wk = new Set(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-16']);
assert.equal(L.weekStreak(wk, '2026-11-16'), 2, 'running week not yet qualified does not break it');
wk.add('2026-11-17'); wk.add('2026-11-18');
assert.equal(L.weekStreak(wk, '2026-11-18'), 3);

// levels
assert.deepEqual(L.levelOf(0), { level: 1, into: 0, span: 100 });
assert.equal(L.levelOf(100).level, 2);
assert.equal(L.levelOf(399).level, 2);
assert.equal(L.levelOf(400).level, 3);

// markdown escapes untrusted input, including inside wikilink attributes
const html = L.md('# Hi <script>alert(1)</script>\n- **bold** [[A"><img src=x onerror=1>]]\n```\n<b>raw</b>\n```');
assert.ok(!/<script|<img/.test(html));
assert.ok(html.includes('<h1>') && html.includes('<li><b>bold</b>') && html.includes('&lt;b&gt;raw'));
assert.deepEqual(L.links('see [[One]] and [[ Two ]] and [[Three|alias]]'), ['One', 'Two', 'Three']);

// Obsidian-flavoured markdown
const ob = s => L.md(s);
assert.ok(ob('###### Six').includes('<h6>Six</h6>'));
assert.ok(ob('a\n\n---\n\nb').includes('<hr>'));
assert.ok(ob('> [!tip] Remember\n> body').includes('class="callout" data-c="tip"'));
assert.ok(ob('> [!warning]- Folded\n> x').includes('<details class="callout"'));
assert.ok(!ob('hi %%secret%% there').includes('secret') && !ob('%%\nhidden\n%%').includes('hidden'));
assert.ok(ob('\\*not italic\\*').includes('*not italic*') && !ob('\\*x\\*').includes('<i>'));
assert.ok(ob('***both***').includes('<b><i>both</i></b>'));
assert.ok(ob('~~gone~~').includes('<s>gone</s>') && ob('==mark==').includes('<mark>mark</mark>') && ob('`c*o*de`').includes('<code>c*o*de</code>'));
assert.ok(ob('__b__ _i_').includes('<b>b</b> <i>i</i>'));
assert.ok(ob('- [ ] todo\n- [x] done').includes('data-line="1" checked'));
assert.ok(ob('1) one\n2) two').startsWith('<ol>'));
assert.ok(ob('- a\n    - b').includes('<ul><li>a</li><ul><li>b</li></ul></ul>'));
assert.ok(ob('```python\nx = 1\n```').includes('class="language-python"'));
assert.ok(ob('```mermaid\ngraph TD; A-->B\n```').includes('mermaid-src'));
assert.ok(ob('| A | B |\n| --- | :-: |\n| 1 | 2 |').includes('<td style="text-align:center">2</td>'));
assert.ok(ob('Energy $E=mc^2$ ok').includes('data-tex="E=mc^2"') && ob('$$\nx^2\n$$').includes('class="math blk"'));
assert.ok(!ob('costs $5 and $10').includes('math'));
assert.ok(ob('Fact[^1]\n\n[^1]: Source').includes('title="Source"'));
assert.ok(ob('Inline^[a note] here').includes('<section class="fns">'));
assert.ok(ob('<span style="color:#e11d48">red</span>').includes('<span style="color:#e11d48">red</span>'));
assert.ok(!/<span[^>]*onerror|<script/.test(ob('<span style="color:red" onerror=x>x</span><script>1</script>')));
assert.ok(!/href="javascript|src="javascript/.test(ob('[x](javascript:alert(1)) ![y](javascript:1)')));
assert.ok(ob('![p](tempo-img:abc123)').includes('data-img="abc123"'));
assert.ok(ob('```chart\ntype: pie\nA: 3\nB: 1\n```').includes('class="chart"'));
assert.ok(ob('see [[Note|that one]]').includes('data-t="Note">that one</a>'));
assert.ok(ob('#biology and &#39;').includes('<span class="tag">#biology</span>'));
assert.deepEqual(L.blocks('a\nb\n\n```\nx\n\ny\n```\n\nc').map(b => [b.s, b.e]), [[0, 2], [3, 8], [9, 10]]);
assert.equal(L.blocks('$$\na\n\nb\n$$').length, 1);
assert.equal(L.plain('## Hi **there** [[x]]'), 'Hi there x');
assert.deepEqual(L.studySteps('## Ions\n**Cation** is a positive ion here'), ['Study Ions', 'Memorise Cation']);
assert.equal(L.studySteps('').length, 3);
assert.equal(L.validNotes({ title: 'T', notes: [{ title: 'a', body: 'x', kids: [{ title: 'b' }, 5] }, { nope: 1 }] }).notes[0].kids.length, 1);
assert.deepEqual(L.validNotes(null).notes, []);

// quizzes
const notes = [{ body: '**Mitochondria** make most of the cell energy\nOsmosis: movement of water across a membrane\nA ribosome is the place where proteins are built\n- **Nucleus** stores the genetic material' }];
const quiz = L.localQuiz(notes, 4);
assert.equal(quiz.length, 4);
assert.equal(L.validQuiz(quiz).length, 4);
for (const q of quiz) { assert.ok(q.q.includes('_____'), q.q); assert.equal(new Set(q.o).size, 4); }
assert.deepEqual(L.localQuiz([{ body: 'too short' }]), []);
assert.equal(L.validQuiz([{ q: 'x', o: ['a', 'b'], a: 0 }, { q: 'y', o: ['a', 'b', 'c', 'd'], a: 9 }, null]).length, 0);
assert.equal(L.validQuiz(L.STARTER).length, L.STARTER.length);

// courses: the built-in one is valid; a note becomes chapters; AI junk is dropped
assert.equal(L.validCourse(L.COURSE).ch.length, 3);
assert.ok(L.COURSE.ch.every(c => L.validSteps(c.steps).length === c.steps.length));
const course = L.courseFromNote({ title: 'Cells', body: '# Energy\n**Mitochondria** make most of the cell energy\n**ATP** is the energy currency of the cell\n# Control\n**Nucleus** stores the genetic material' });
assert.deepEqual(course.ch.map(c => c.t), ['Energy', 'Control']);
assert.ok(course.ch[0].steps[0].read.startsWith('## Energy'));
assert.equal(course.ch[0].steps.length, 3, 'one read step plus one question per fact');
assert.ok(course.ch[0].steps.slice(1).every(s => s.o.length === 3 && s.o[s.a] && s.q.includes('_____')));
assert.equal(L.courseFromNote({ title: 'Empty', body: '' }), null);
assert.equal(L.validCourse({ name: 'x', ch: [{ t: 'a', steps: [{ q: 'q', o: ['only one'], a: 0 }, { nope: 1 }] }] }), null);
assert.equal(L.validCourse({ name: 'x', ch: [{ t: 'a', steps: [{ read: 'hi' }, { q: 'q', o: ['a', 'b'], a: 5 }] }] }).ch[0].steps.length, 1);

// flashcards: again resets, good climbs, boxes cap at 5
assert.deepEqual(L.srs({ box: 3 }, 0, '2026-11-16'), { box: 0, due: '2026-11-16' });
assert.deepEqual(L.srs({ box: 0 }, 1, '2026-11-16'), { box: 1, due: '2026-11-17' });
assert.deepEqual(L.srs({ box: 1 }, 2, '2026-11-16'), { box: 3, due: '2026-11-23' });
assert.equal(L.srs({ box: 5 }, 2, '2026-11-16').box, 5);
assert.equal(L.facts(notes).length, 4);

// mind map tree
const tree = L.outline('# Root\n## A\n- a1\n  - a1x\n- a2\n## B', 'Note');
assert.equal(tree.t, 'Root');
assert.deepEqual(tree.kids.map(k => k.t), ['A', 'B']);
assert.equal(tree.kids[0].kids[0].kids[0].t, 'a1x');
assert.equal(L.outline('plain text', 'Note').kids.length, 0);

// planner, freeze, calendar export
const plan = L.planWeek([{ d: '2026-11-17', type: 'study' }, { d: '2026-11-18', type: 'exam' }], '2026-11-16', 9, 25);
assert.equal(plan.length, 6);
assert.ok(!plan.some(e => e.d === '2026-11-17') && plan[0].time === '09:00');
const fz = L.applyFreeze(new Set(['2026-11-13', '2026-11-14']), [], 1, '2026-11-16');
assert.deepEqual([fz.used, fz.freezes], ['2026-11-15', 0]);
assert.equal(L.streak(new Set(['2026-11-13', '2026-11-14', ...fz.frozen]), '2026-11-16'), 3, 'frozen day keeps the streak');
assert.equal(L.applyFreeze(new Set(['2026-11-12']), [], 1, '2026-11-16').used, null, 'two missed days are not covered');
assert.equal(L.applyFreeze(new Set(['2026-11-14']), [], 0, '2026-11-16').used, null);
const ics = L.toICS([{ id: 'a1', d: '2026-11-25', time: '08:00', title: 'Exam; part 1, maths' }]);
assert.ok(ics.includes('DTSTART:20261125T080000') && ics.includes('SUMMARY:Exam\\; part 1\\, maths') && ics.endsWith('END:VCALENDAR'));

// achievements only read fields the app supplies
const zero = { sessions: 0, streak: 0, weeks: 0, totalMin: 0, quizzes: 0, perfect: false, stickies: 0, notes: 0, night: false, early: false, chapters: 0, coursesDone: 0, level: 1, lessons: 0, reviews: 0, chests: 0, tasksDone: 0, frogs: 0 };
assert.ok(L.ACH.every(a => !a.ok(zero)));
assert.ok(L.ACH.find(a => a.id === 's3').ok({ ...zero, streak: 3 }));

// to-do nag ladder: days without progress while tasks wait; adding a task never resets the clock
const H = 36e5, T0 = Date.UTC(2026, 10, 20, 9);
assert.equal(L.nagLevel([], 0, T0), 0, 'nothing open, nothing to nag about');
assert.equal(L.nagLevel([{ add: T0 - 5 * H }], 0, T0), 0);
assert.equal(L.nagLevel([{ add: T0 - 25 * H }], 0, T0), 1, 'day 1: reminder');
assert.equal(L.nagLevel([{ add: T0 - 50 * H }, { add: T0 - H }], 0, T0), 2, 'a fresh task does not reset the clock');
assert.equal(L.nagLevel([{ add: T0 - 30 * 24 * H }], 0, T0), 4, 'caps at lockdown');
assert.equal(L.nagLevel([{ add: T0 - 30 * 24 * H }], T0 - 2 * H, T0), 0, 'a recent finish counts as progress');
assert.equal(L.nagLevel([{ add: T0 - 99 * H, done: T0 }], 0, T0), 0, 'done tasks do not nag');
// anti-cheat: 15 minutes by the wall clock and, in the same session, by the monotonic clock
const task = { add: T0, perf: 1000, ses: 'a' };
assert.equal(L.crossWait(task, T0 + 5 * 60e3, 1000 + 5 * 60e3, 'a'), 10 * 60e3);
assert.equal(L.crossWait(task, T0 + 16 * 60e3, 1000 + 16 * 60e3, 'a'), 0);
assert.ok(L.crossWait(task, T0 + 99 * 60e3, 1000 + 60e3, 'a') > 0, 'moving the PC clock forward does not help');
assert.equal(L.crossWait(task, T0 + 16 * 60e3, 5, 'b'), 0, 'another session trusts the wall clock');
assert.deepEqual(L.validTasks([{ t: ' Read ch. 3 ', due: '2026-11-21' }, { t: 'x' }, { t: 'Bad date', due: '2026-02-31' }, null, { t: 5 }]),
  [{ t: 'Read ch. 3', due: '2026-11-21' }, { t: 'Bad date', due: '' }]);
assert.equal(L.wxInfo(0).t, 'Clear'); assert.equal(L.wxInfo(63).t, 'Rain'); assert.equal(L.wxInfo(95).t, 'Thunderstorm');

// test autopsy: each reason's share of all points and of lost points; reasons never claim more than was missed
const ap = L.autopsyStats([
  { total: 50, missed: 10, reasons: { know: 4, misread: 1, time: 0, guess: 5 } },
  { total: 50, missed: 10, reasons: { know: 2, misread: 0, time: 0, guess: 10 } }, // guess capped at the 8 still unclaimed
  { total: 0, missed: 3, reasons: { know: 3 } }, null]);
assert.deepEqual([ap.n, ap.total, ap.missed, ap.untagged], [2, 100, 20, 0]);
assert.deepEqual(ap.lost, { know: 6, misread: 1, time: 0, guess: 13 });
assert.equal(ap.pct.guess, 0.13, 'you lose 13% of your points by changing your first answer');
assert.equal(ap.share.guess, 0.65);
assert.deepEqual(ap.top, ['guess', 'know', 'misread']);
const ap0 = L.autopsyStats([{ total: 10, missed: 4, reasons: {} }]);
assert.deepEqual([ap0.untagged, ap0.top.length, ap0.pct.know], [4, 0, 0]);
assert.equal(L.autopsyStats().n, 0);

// re-calibrate: balanced over free days, frog then exam-subject tasks first, overflow parked, later deadlines kept
const tk = (id, t, due, add = 0) => ({ id, t, due, add });
const rp = L.recalPlan([tk('a', 'Laundry', '2026-11-20'), tk('b', 'Read biology ch 4', '2026-11-27'), tk('c', 'Essay draft', '2026-11-22', 1), tk('f', 'Tax form', '2026-11-26'),
  tk('x', 'Done one', '2026-11-20'), tk('l', 'Later thing', '2026-12-20'), tk('s', 'Someday', '')].map(x => (x.id === 'x' ? { ...x, done: 1 } : x)),
  { today: '2026-11-24', end: '2026-11-29', free: [0, 1, 1, 0, 0, 1, 0], cap: 3, first: ['f'], subject: 'Biology final exam' }); // Tue, Wed, Sat free
assert.deepEqual(rp.days.map(d => d.d), ['2026-11-24', '2026-11-25', '2026-11-28']);
assert.deepEqual(rp.days.map(d => d.ids), [['f', 'b'], ['a', 'c'], []], 'two a day is enough for four tasks');
assert.deepEqual([rp.parked, rp.keep, rp.topic], [[], ['l'], ['b']]);
const tight = L.recalPlan([1, 2, 3, 4, 5].map(i => tk('t' + i, 'Task ' + i, '2026-11-20', i)), { today: '2026-11-24', end: '2026-11-25', cap: 2 });
assert.deepEqual([tight.days.map(d => d.ids.length), tight.parked], [[2, 2], ['t5']], 'low energy parks the overflow instead of piling it on');
assert.deepEqual(L.recalPlan([tk('a', 'A', '2026-11-20')], { today: '2026-11-24', end: '2026-11-24', free: [0, 0, 0, 0, 0, 0, 0] }).days[0].ids, ['a'], 'no free day in the window: use the window');

// rich inline text for quiz, flashcards and lessons: math becomes a KaTeX target, the cloze blank survives, HTML is escaped
const ri = L.mdInline('_____: tambahan biaya, $MC = \dfrac{\Delta TC}{\Delta Q}$ atau **MC** <b>x</b>');
assert.ok(ri.includes('<span class="math" data-tex="MC = \dfrac{\Delta TC}{\Delta Q}">'), 'inline math is marked for rendering');
assert.ok(ri.includes('<span class="blank">_____</span>'), 'the cloze blank stays a blank, not italics');
assert.ok(ri.includes('<b>MC</b>') && ri.includes('&lt;b&gt;x&lt;/b&gt;') && !ri.includes('<p>'), 'markdown bold, raw HTML escaped, no paragraph wrapper');
assert.equal(L.mdInline('plain'), 'plain');

// Learn: one lesson per picked note (sub-topic), in the order picked; empty notes are skipped
const ln = L.lessonsFromNotes([{ id: 'n1', title: 'Costs', body: '## Fixed\n**Fixed cost** is the cost that never changes with output.\n## Variable\n**Variable cost** is the cost that changes with output.\n**Marginal cost** is the extra cost of one more unit.\n**Average cost** is the total cost divided by the units made.' }, { id: 'n2', title: 'Empty', body: '  ' }, { id: 'n3', title: 'Revenue', body: 'Revenue is price times quantity sold.' }]);
assert.deepEqual(ln.map(c => c.t), ['Costs', 'Revenue']);
assert.ok(ln[0].steps.length >= 3 && ln[0].steps[0].read.includes('Fixed cost'), 'a lesson reads the note, then asks about its key terms');
assert.ok(ln.every(c => c.done === false && c.src));
assert.deepEqual(L.lessonsFromNotes([]), []);
// a long note with many headings becomes several lessons (one per section, short sections merged), in order, then the next note's
const sec = (t, k) => `## ${t}\n` + Array.from({ length: k }, (_, i) => `**${t} term ${i}** is the ${t.toLowerCase()} idea number ${i} that students should remember for the exam because it matters a lot in this chapter.`).join('\n');
const big = { id: 'b', title: 'Monera', body: [sec('Archaea', 6), sec('Bacteria', 6), sec('Shapes', 1), sec('Cyanobacteria', 6), sec('Roles', 6)].join('\n') };
const split = L.lessonsFromNotes([big, { id: 's', title: 'Summary', body: 'Monera are **prokaryotes** with no nucleus.' }]);
assert.ok(split.length >= 4, 'a 5-section note gives several lessons, not one: ' + split.length);
assert.equal(split[0].t, 'Archaea');
assert.ok(split.some(c => c.t.startsWith('Shapes') || c.steps.some(s => s.read?.includes('## Shapes'))), 'a short section is kept (merged), never lost');
assert.equal(split.at(-1).t, 'Summary', 'the second ticked note comes after the first one’s lessons');
assert.ok(split.slice(0, -1).every(c => c.src === 'b') && split.at(-1).src === 's');
assert.ok(split.every(c => c.steps.filter(s => s.q).length <= 8), 'no lesson has more than 8 questions');
assert.equal(split.reduce((n, c) => n + c.steps.filter(s => s.read).length, 0), 6, 'every section is read once (5 sections + the summary)');

// sunTimes: Jakarta in late November (UTC+7), London at midsummer (BST), and polar night in Tromsø
const near = (got, h, m) => assert.ok(Math.abs(got - (h * 60 + m)) <= 8, `${got} min vs ${h}:${m}`);
const jk = L.sunTimes(-6.2, 106.85, new Date(2026, 10, 27), 420); near(jk[0], 5, 21); near(jk[1], 17, 53);
const ld = L.sunTimes(51.51, -0.13, new Date(2026, 5, 21), 60); near(ld[0], 4, 43); near(ld[1], 21, 21);
assert.equal(L.sunTimes(69.65, 18.96, new Date(2026, 11, 21), 60), null);

console.log('logic ok');

// AI summary of notes: lessons come back tagged with the note they teach (n, 1-based) and keep only well-formed steps
const aiNotes = [{ id: 'a', title: 'Monera' }, { id: 'b', title: 'Virus' }];
const aiL = L.aiLessons({ ch: [
  { n: 1, t: 'Prokaryotes', steps: [{ read: 'Monera have **no nucleus**.' }, { q: 'What do Monera lack?', o: ['A nucleus', 'Cells', 'DNA', 'Ribosomes'], a: 0, why: 'They are prokaryotes.' }] },
  { n: 2, t: 'Not alive?', steps: [{ read: 'Viruses need a host cell to copy themselves.' }] },
  { n: 9, t: 'Bad note number', steps: [{ read: 'dropped' }] },
  { n: 1, t: 'No usable steps', steps: [{ q: 'broken', o: ['x'], a: 3 }] },
  'junk'] }, aiNotes);
assert.deepEqual(aiL.map(c => [c.t, c.src, c.steps.length, c.done]), [['Prokaryotes', 'a', 2, false], ['Not alive?', 'b', 1, false]]);
assert.deepEqual(L.aiLessons(null, aiNotes), []);
assert.deepEqual(L.aiLessons({ ch: 'nope' }, aiNotes), []);
assert.equal(L.aiLessons({ ch: [{ n: 1, t: 'x'.repeat(200), steps: [{ read: 'r' }] }] }, aiNotes)[0].t.length, 72);
// AI flashcards: front and back are short strings, no blanks, one card per answer (case-insensitive), at most 40
const aiC = L.validCards([{ q: ' What carries genes? ', a: ' DNA ', n: 2 }, { q: 'Repeat', a: 'dna' }, { q: '', a: 'x' }, { q: 'Only front' }, { q: 'Long', a: 'y'.repeat(400) }, 7, { q: 'Second', a: 'RNA', n: 'x' }]);
assert.deepEqual(aiC, [{ q: 'What carries genes?', a: 'DNA', n: 2 }, { q: 'Long', a: 'y'.repeat(200), n: 0 }, { q: 'Second', a: 'RNA', n: 0 }]);
assert.deepEqual(L.validCards('nope'), []);
assert.equal(L.validCards(Array.from({ length: 60 }, (_, i) => ({ q: 'q' + i, a: 'a' + i }))).length, 40);
console.log('ai notes summary ok');

// Medals for signing in and leaderboard places pay more than the usual 5 points (the server pays the same: private.medal_pts)
const A = id => L.ACH.find(a => a.id === id);
assert.deepEqual(['signin', 'top100', 'top10', 'top3', 'top1'].map(id => A(id)?.pts), [20, 25, 50, 100, 200]);
assert.ok(L.ACH.filter(a => !['signin', 'top100', 'top10', 'top3', 'top1'].includes(a.id)).every(a => !a.pts), 'study medals keep the default 5');
assert.ok(A('signin').ok({ signedIn: true }) && !A('signin').ok({ signedIn: false }));
assert.deepEqual(['top100', 'top10', 'top3', 'top1'].map(id => A(id).ok({ rank: 3 })), [true, true, true, false]);
assert.deepEqual(['top100', 'top10', 'top3', 'top1'].map(id => A(id).ok({ rank: 0 })), [false, false, false, false], 'no place yet: nothing');
assert.ok(A('top1').ok({ rank: 1 }) && !A('top100').ok({ rank: 101 }));
console.log('rank medals ok');
