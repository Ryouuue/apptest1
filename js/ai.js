// AI tutor (Tempo, Professor and Specialist on Tempo's server) and the quiz runner.
'use strict';

// Every AI call goes to Tempo's server with the Google session: the server keeps the model key, checks the message,
// picks the tutor and counts tokens. The app holds no key. Message content is a string, or a list of
// { type: 'text', text } and { type: 'image', mime, data (base64) } parts.
const AI_NAMES = { tempo: 'Tempo', professor: 'Professor', specialist: 'Specialist', capri: 'Capri' };
const aiReady = () => cloud.on();
// What the tutors may know about the student. The age stays between the app and the AI: it never goes to the leaderboard.
const aiProfile = () => { const p = S.profile || {}; return { name: p.name, age: p.age, style: p.style, archetype: p.archetype, goal: p.goal, mode: p.mode, hobby: p.hobby }; };
// opt: { kind: 'chat' | 'task' | 'capri', instruction, context }. Resolves to { replies: [{ who, text }], usage, stop }.
async function aiTalk(messages, opt = {}) {
  if (!navigator.onLine) throw new Error('You are offline. The tutor needs a connection; notes, lessons, quizzes and the board still work.');
  if (!cloud.on()) throw new Error('Sign in with Google (Settings › Account) to use Tempo AI.');
  let r;
  // feature: which part of the app spent the tokens (the battery's breakdown); upload: a picture or file goes with it (counts against the plan).
  try { r = await cloud.ai({ kind: opt.kind || 'chat', messages, instruction: opt.instruction || '', context: opt.context || '', profile: aiProfile(), feature: opt.feature || (opt.kind === 'capri' ? 'capri' : 'tutor'), upload: !!opt.upload }); }
  catch (e) { throw new Error(cloud.msg(e)); }
  if (r?.usage) { (S.cloud ||= {}).ai = r.usage; save(); cloud.setPlan(r.usage.plan); $$('.ai-batslot, #aiBatSlot').forEach(x => (x.innerHTML = aiBattery())); } // every battery on screen follows
  if (!r?.replies?.length) throw new Error('Tempo AI sent an empty reply. Try again.');
  if (opt.kind !== 'task') for (const x of r.replies) x.text = L.mathDelims(x.text); // tasks are JSON: their backslashes stay as sent
  return r;
}
// App features (quiz, flashcards, course, recap...): the instruction sets the task and output format; resolves to the answer text.
async function askAI(messages, instruction = '', opt = {}) {
  const r = await aiTalk(messages, { kind: 'task', instruction, ...opt }), text = r.replies.at(-1).text;
  if (r.stop) throw new Error(text); // refused (cheat, classified) or out of tokens: the server's own words
  return text;
}
// The plan window as it stands now: a window whose refill time has passed is full again (the server agrees on the next call).
function aiNow(u = S.cloud?.ai) {
  if (!u) return null;
  return u.resetAt && Date.parse(u.resetAt) <= Date.now() ? { ...u, used: 0, left: u.limit, uploads: 0, use: {}, resetAt: null } : u;
}
const aiK = n => (n >= 1000 ? +(n / 1000).toFixed(1) + 'k' : String(n));
const aiIn = iso => { const m = iso ? Math.max(1, Math.round((Date.parse(iso) - Date.now()) / 60e3)) : 0; return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const aiPct = u => Math.max(0, Math.min(100, Math.round(u.left / u.limit * 100)));
const aiAsleep = () => { const u = aiNow(); return !!u && u.left <= 0; };
// "Free plan · 3.2k / 12k tokens · refills in 2 h 10 min", for Settings and screen readers.
function aiUsage(u = aiNow()) {
  if (!u) return '';
  return `${u.label} plan · ${aiK(u.used)} / ${aiK(u.limit)} tokens${u.resetAt ? ` · refills in ${aiIn(u.resetAt)}` : ''}`;
}
// The token ring: a circle that empties as the plan window is used (a usage-limit dial), with the % left beside it.
const aiLvl = p => (p <= 10 ? 'low' : p <= 35 ? 'mid' : 'ok');
function aiRing(p, s = 18) {
  const r = s / 2 - 2.2, c = 2 * Math.PI * r, h = s / 2;
  return `<svg class="ring" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle class="rt" cx="${h}" cy="${h}" r="${r.toFixed(2)}"/><circle class="rf" cx="${h}" cy="${h}" r="${r.toFixed(2)}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(2)}" transform="rotate(-90 ${h} ${h})"/></svg>`;
}
// Click it for what used the tokens.
function aiBattery() {
  const u = aiNow(); if (!u) return '';
  const p = aiPct(u);
  return `<button type="button" class="ai-bat ${aiLvl(p)}" data-act="aiBat" title="${esc(aiUsage(u))}" aria-label="Tempo AI tokens: ${p}% left on the ${esc(u.label)} plan. Show what used them.">${aiRing(p)}<b>${p}%</b></button>`;
}
const AI_FEATURES = { tutor: 'AI Tutor', notes: 'Notes assistant', quiz: 'Quizzes', course: 'Courses', cards: 'Flashcards', capri: 'Capri', todo: 'Photo to tasks', recap: 'Recaps', lost: 'Lost & found', code: 'Coding', chat: 'Chat', task: 'Other' };
ACT.aiBat = el => {
  const u = aiNow(); if (!u) return;
  const rows = Object.entries(u.use || {}).sort((a, b) => b[1] - a[1]);
  const p = popover(el, `<div class="ai-batpop"><div class="abp-h"><b>${esc(u.label)} plan</b><span class="muted">${aiPct(u)}% left</span></div>
    <div class="abp-big ${aiLvl(aiPct(u))}"><span class="abp-dial">${aiRing(aiPct(u), 46)}<b>${aiPct(u)}%</b></span><span>${aiK(u.used)} of ${aiK(u.limit)} tokens used</span></div>
    ${rows.length ? `<ul class="abp-list">${rows.map(([k, n]) => `<li><span class="grow">${esc(AI_FEATURES[k] || k)}</span><span class="abp-bar"><i style="width:${Math.max(3, Math.round(n / u.limit * 100))}%"></i></span><b>${aiK(n)}</b></li>`).join('')}</ul>` : '<p class="muted">Nothing used yet in this window. Greetings are free.</p>'}
    <p class="muted abp-f">${u.uploadLimit == null ? `${u.uploads} pictures or files sent · no limit` : `${u.uploads} of ${u.uploadLimit} pictures or files sent`}<br>${u.resetAt ? `Refills in ${aiIn(u.resetAt)}` : 'Full: the window starts with your next question'}</p></div>`);
  if (p) p.classList.add('abp-pop');
};
// "@" in a composer opens the tutor picker; picking writes "@Professor " at the start of the message.
function aiMentions(t) {
  if (!t) return;
  let menu = null, pick = 0;
  const close = () => { menu?.remove(); menu = null; };
  const choices = q => { const have = aiNow()?.personas || ['tempo']; return ['tempo', 'professor', 'specialist'].filter(k => k.startsWith(q)).map(k => ({ k, ok: have.includes(k) })); };
  const apply = k => {
    const at = t.selectionStart, before = t.value.slice(0, at).replace(/(^|\s)@\s?\w*$/, ''), rest = t.value.slice(at).replace(/^\s+/, '');
    t.value = `@${AI_NAMES[k]} ${(before + ' ' + rest).trim()}`.trimEnd() + ' '; t.focus(); t.setSelectionRange(t.value.length, t.value.length); close(); t.dispatchEvent(new Event('input')); sfx.pick();
  };
  const paint = list => {
    close(); if (!list.length) return;
    menu = document.createElement('div'); menu.className = 'ai-mention'; menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Pick a tutor');
    menu.innerHTML = list.map(({ k, ok }, i) => `<button type="button" role="option" aria-selected="${i === pick}" class="who-${k} ${i === pick ? 'on' : ''}" data-k="${k}" ${ok ? '' : 'aria-disabled="true"'}><b class="msg-who">${AI_NAMES[k]}</b><small class="muted">${ok ? { tempo: 'everyday questions', professor: 'math, physics, chemistry', specialist: 'advanced and olympiad' }[k] : k === 'professor' ? 'Pro plan' : 'Scholar plan'}</small></button>`).join('');
    menu.onmousedown = e => { const b = e.target.closest('[data-k]'); e.preventDefault(); if (b && b.getAttribute('aria-disabled') !== 'true') apply(b.dataset.k); };
    t.parentElement.append(menu);
  };
  const query = () => /(^|\s)@\s?(\w*)$/.exec(t.value.slice(0, t.selectionStart))?.[2]?.toLowerCase();
  t.addEventListener('input', () => { const q = query(); if (q == null) return close(); pick = 0; paint(choices(q)); });
  t.addEventListener('keydown', e => {
    if (!menu) return;
    const list = choices(query() ?? '');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length; paint(list); }
    else if ((e.key === 'Enter' || e.key === 'Tab') && list[pick]) { e.preventDefault(); e.stopImmediatePropagation(); if (list[pick].ok) apply(list[pick].k); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, true);
  t.addEventListener('blur', () => setTimeout(close, 120));
}
// Chat bubbles carry their speaker's name on top, like a group chat. Old messages without a speaker are Tempo's.
const whoOf = m => (m.role === 'user' ? 'you' : AI_NAMES[m.who] ? m.who : 'tempo');
const nameTag = m => `<b class="msg-who">${m.role === 'user' ? 'You' : AI_NAMES[whoOf(m)]}</b>`;
// A hand-off arrives as two quick bubbles before the answer: each reply lands after a short typing pause.
async function aiReplies(replies, push, paint) {
  for (const [i, x] of replies.entries()) {
    if (i) { paint(true); await new Promise(res => setTimeout(res, 650)); }
    push({ role: 'assistant', who: x.who, content: x.text }); paint(false);
  }
}

// ---------- a picture waiting to go with the next question (Home's ask box and the tutor's composer share it) ----------
// shortcut: sent pictures stay in IndexedDB after the chat is cleared; sweep unreferenced ids if storage ever matters.
let pendingPic = null; // { id, url }
async function attachPic(file) {
  if (!file?.type?.startsWith('image/')) return toast('That file is not a picture.', 'bad');
  try {
    const c = await shrinkImage(file, 1600), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)), id = uid();
    await idb.put(id, blob); pendingPic = { id, url: URL.createObjectURL(blob) }; paintPic(); sfx.drop();
    $('#haIn, #chatIn')?.focus();
  } catch { toast('Could not read that picture.', 'bad'); }
}
function paintPic() {
  for (const el of $$('.pic-slot')) el.innerHTML = pendingPic ? `<span class="pic-chip"><img src="${pendingPic.url}" alt="Picture to send"><span class="muted">Picture ready</span><button type="button" class="icb sm" data-act="picDrop" aria-label="Remove the picture">${icon('x', 14)}</button></span>` : '';
}
ACT.picDrop = () => { pendingPic = null; paintPic(); sfx.trash(); };
ACT.picAdd = () => { const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); inp.onchange = () => attachPic(inp.files[0]); inp.click(); };
const picFrom = e => [...((e.clipboardData || e.dataTransfer)?.files || [])].find(f => f.type.startsWith('image/'));
const picPaste = e => { const f = picFrom(e); if (f) { e.preventDefault(); attachPic(f); } };
const b64Of = id => idb.get(id).then(b => (b ? new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(b); }) : null));

// ---------- tutor ----------
(() => {
  let busy = false;
  const TYPING = '<div class="msg assistant"><span class="typing"><i></i><i></i><i></i></span></div>';
  const bubble = m => `<div class="msg ${m.role} who-${whoOf(m)} ${m.role === 'assistant' ? 'mdv' : ''}">${nameTag(m)}${m.role === 'assistant' ? L.md(m.content) : (m.img ? `<img class="msg-img" data-img="${m.img}" alt="Picture you sent">` : '') + esc(m.content)}</div>`;
  function paint(extra = '') {
    const box = $('#msgs'); if (!box) return;
    const p = S.profile;
    box.innerHTML = (S.chat.length ? S.chat.map(m => bubble(m)).join('') : `<div class="empty" style="margin:auto">${ember(96)}<h2 style="margin:10px 0 4px;color:var(--text)">Ask me anything, ${esc(p.name)}</h2>
      <p>Tempo here. Tough math calls in Professor, and advanced topics call in Specialist.</p><div class="row" style="justify-content:center;margin-top:16px">
      ${['Make me a 7-day study plan', 'Explain my last note simply', 'Give me a memory trick for a hard term', 'Quiz me with 3 questions'].map(c => `<button class="btn sm ghost" data-act="chatChip">${c}</button>`).join('')}</div></div>`) + extra;
    hydrate(box); window.mdEnhance?.(box); box.scrollTop = box.scrollHeight; // math and diagrams render, as in notes
    const slot = $('#aiBatSlot'); if (slot) slot.innerHTML = aiBattery();
    $('.chat')?.classList.toggle('asleep', aiAsleep()); const zz = $('#aiSleepT'); if (zz) zz.textContent = aiNow()?.resetAt ? 'Back in ' + aiIn(aiNow().resetAt) : '';
  }
  async function send(text, pic = null) {
    text = text.trim(); if ((!text && !pic) || busy) return;
    if (pic) { pendingPic = null; paintPic(); }
    const last = [...S.notes].sort((a, b) => b.upd - a.upd)[0];
    S.chat.push({ role: 'user', content: text || 'Help me understand this picture.', ...(pic && { img: pic.id }) }); save(); busy = true;
    paint(TYPING);
    try {
      let ctx = S.chat.slice(-20); while (ctx[0]?.role !== 'user') ctx = ctx.slice(1); // the first turn must be the student's
      // Only the newest picture is sent; older ones are mentioned, so the request stays small. The speaker rides along.
      ctx = await Promise.all(ctx.map(async (m, i) => {
        const base = { role: m.role, ...(m.role === 'assistant' && { who: whoOf(m) }) };
        if (!m.img) return { ...base, content: m.content };
        const data = i === ctx.length - 1 && await b64Of(m.img).catch(() => null);
        return { ...base, content: data ? [{ type: 'image', mime: 'image/jpeg', data }, { type: 'text', text: m.content }] : m.content + ' [picture]' };
      }));
      // The latest note goes along only when the question is about a note: every token counts on the plan.
      const note = last && /\b(notes?|catatan)\b/i.test(text) ? `The student's most recent note, "${last.title}":\n${last.body.slice(0, 4000)}` : '';
      const r = await aiTalk(ctx, { context: note, upload: !!pic });
      await aiReplies(r.replies, m => { S.chat.push(m); S.chat = S.chat.slice(-60); save(); }, wait => paint(wait ? TYPING : ''));
      r.stop ? sfx.bad() : sfx.ok();
    } catch (e) { paint(`<div class="msg assistant error" role="alert">${esc(e.message)}</div>`); sfx.bad(); }
    busy = false;
  }
  // From Home's "What should we learn today?": open the tutor and send the question (and the picture, if one is attached).
  ACT.askTutor = (text, pic) => {
    go('tutor');
    if (!aiReady()) return toast('Sign in with Google first, then ask again.', 'bad');
    send(text, pic);
  };
  ACT.chatChip = el => { const t = $('#chatIn'); if (!t) return toast('Sign in with Google below to start chatting.'); send(el.textContent); };
  ACT.chatSend = () => { const t = $('#chatIn'); send(t.value, pendingPic); t.value = ''; t.focus(); };
  ACT.chatClear = () => { const old = S.chat; S.chat = []; save(); paint(); toast('Chat cleared.', '', ['Undo', () => { S.chat = old; save(); paint(); }]); };
  ACT.chatPdf = () => {
    if (!S.chat.length) return toast('The chat is empty.');
    savePDF('AI Tutor chat', `${S.profile?.name || 'You'} and Tempo AI · ${new Date().toLocaleDateString(undefined, { dateStyle: 'long' })}`, S.chat.map(m => m.role === 'assistant'
      ? `<div class="msg"><div class="who">${AI_NAMES[whoOf(m)]}</div>${L.md(m.content)}</div>`
      : `<div class="msg user"><div class="who">You</div>${m.img ? `<img data-img="${m.img}" alt="Picture you sent">` : ''}<div class="txt">${esc(m.content)}</div></div>`).join(''));
  };
  PAGES.tutor = {
    render(root) {
      const ready = aiReady();
      root.innerHTML = `<div class="ph"><h1>AI Tutor</h1>${ready ? `<span id="aiBatSlot">${aiBattery()}</span>` : ''}
        ${S.chat.length ? `<button class="btn sm ghost right" data-act="chatPdf">${icon('down', 15)} Save chat as PDF</button><button class="btn sm ghost" data-act="chatClear">Clear chat</button>` : ''}</div>
        <div class="chat"><div class="msgs" id="msgs" aria-live="polite"></div><div class="ai-sleep" role="status"><span class="zz" aria-hidden="true">💤</span><b>Tempo is sleeping</b><small id="aiSleepT"></small><small class="muted">Flashcards and quizzes from your notes still work.</small></div>
        ${ready ? `<div class="pic-slot"></div><div class="composer"><button class="icb" data-act="picAdd" title="Add a picture (or paste one)" aria-label="Add a picture">${icon('image', 20)}</button><textarea id="chatIn" rows="1" placeholder="Ask Tempo anything… type @ to pick a tutor, paste a picture too" aria-label="Message"></textarea><button class="btn" data-act="chatSend" aria-label="Send">${icon('send', 18)}</button></div>`
        : `<div class="card"><h2>Sign in to meet your tutors</h2><p class="muted" style="margin-bottom:14px">Tempo AI runs on Tempo’s server: no API key and nothing to set up. Sign in with Google and Tempo is ready; Professor and Specialist join on the Pro and Scholar plans.</p>
          <div class="row"><button class="btn big" data-act="account">${GOOGLE_G} Continue with Google</button></div></div>`}</div>`;
      paint(); paintPic();
      const t = $('#chatIn'); if (!t) return;
      t.onpaste = picPaste; aiMentions(t);
      const chat = $('.chat', root); chat.ondragover = e => e.preventDefault(); chat.ondrop = e => { const f = picFrom(e); if (f) { e.preventDefault(); attachPic(f); } };
      t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACT.chatSend(); } };
      t.oninput = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
      t.focus();
    },
  };
})();

// ---------- quiz: a library of saved quizzes grouped by topic. Every quiz you make is kept and can be retaken. ----------
(() => {
  let qz = null, q = '', qn = 5; // running quiz, library search, questions per new quiz
  const page = () => $('#page');
  const setOf = id => S.qsets.find(x => x.id === id);
  const best = s => (s.runs.length ? Math.max(...s.runs.map(r => Math.round(r.score / r.total * 100))) : null);
  function keep(title, topic, src, qs, extra) {
    const s = { id: uid(), title: String(title).trim().slice(0, 60) || 'Quiz', topic: String(topic || '').trim().slice(0, 40) || 'General', src, qs, made: Date.now(), runs: [], ...extra };
    S.qsets.unshift(s); save(); return s;
  }
  const play = s => { qz = { set: s, qs: L.shuffle([...s.qs]), i: 0, pick: null, checked: false, score: 0, done: false }; go('quiz'); };

  const card = (s, i) => {
    const b = best(s);
    return `<article class="nf-card qcard" style="--i:${i}"><button class="nf-cov" data-act="quizPlay" data-id="${s.id}" tabindex="-1" aria-hidden="true">${coverArt(s)}<span class="q-go">${icon('play', 18)}</span></button>
      <div class="nf-meta"><button class="nf-title" data-act="quizPlay" data-id="${s.id}">${esc(s.title)}</button><small class="muted">${s.qs.length} questions · ${b == null ? 'not taken yet' : `${s.runs.length} run${s.runs.length === 1 ? '' : 's'} · ${ago(s.runs.at(-1).t)}`}</small></div>
      ${b == null ? '' : `<span class="q-best ${b >= 80 ? 'hi' : ''}" title="Best score">${b}%</span>`}
      <button class="icb sm nf-more" data-act="quizMenu" data-id="${s.id}" aria-label="Options for ${esc(s.title)}">${icon('more', 18)}</button></article>`;
  };
  function lib() {
    const f = q.toLowerCase(), list = S.qsets.filter(s => !f || (s.title + ' ' + s.topic).toLowerCase().includes(f));
    if (!list.length) return `<div class="empty q-empty">${S.qsets.length ? 'No quiz matches that search.' : `${ember(64)}<br>No saved quizzes yet. Make one above; it stays here, ready to retake.`}</div>`;
    const groups = new Map();
    for (const s of list) groups.set(s.topic, [...(groups.get(s.topic) || []), s]);
    const last = g => Math.max(...g.map(s => s.runs.at(-1)?.t || s.made));
    return [...groups].sort((a, b) => last(b[1]) - last(a[1])).map(([t, g]) => `<section class="q-group"><h3><span class="q-dot" style="--h:${hue(t)}" aria-hidden="true"></span>${esc(t)}<small class="muted">${g.length} quiz${g.length === 1 ? '' : 'zes'}</small></h3><div class="nf-grid">${g.map(card).join('')}</div></section>`).join('');
  }
  function setup(root) {
    const hist = S.quizzes.slice(-5).reverse();
    root.innerHTML = `<div class="qhome"><section class="q-make card"><div class="q-hi">${ember(58)}<div><h1>Quiz</h1><p class="muted">Make a quiz on any topic. It is saved below, grouped by topic, so you can retake it whenever you like.</p></div></div>
      <div class="q-form"><div class="grow"><label class="f" for="qtopic">Topic</label><input class="inp" id="qtopic" maxlength="120" placeholder="e.g. Cell respiration, Gossen's laws, the past tense" list="qTopics" autocomplete="off">
        <datalist id="qTopics">${[...new Set([...S.topics.map(t => t.title), ...S.qsets.map(s => s.topic)])].map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
        <div><label class="f">Questions</label><div class="seg" role="group" aria-label="Questions per quiz">${[5, 10, 15].map(n => `<button type="button" class="${n === qn ? 'on' : ''}" aria-pressed="${n === qn}" data-act="quizN" data-n="${n}">${n}</button>`).join('')}</div></div></div>
      <div class="pick q-src">
        <button data-act="quizMake" data-src="ai"><span class="e" aria-hidden="true">✨</span><b>With Tempo AI</b><span>Any topic. Type it above.</span></button>
        <button data-act="quizMake" data-src="notes"><span class="e" aria-hidden="true">📝</span><b>From my notes</b><span>Pick a Notes topic. Questions from your key points, or an AI summary.</span></button>
        <button data-act="quizMake" data-src="starter"><span class="e" aria-hidden="true">🎓</span><b>Study skills</b><span>A warm-up that works anywhere.</span></button></div></section>
      <section class="q-lib" aria-label="Your quizzes"><div class="nf-head"><h2>Your quizzes <small class="muted">${S.qsets.length}</small></h2>
        <span class="right"><label class="sr" for="qQ">Search quizzes</label><input class="inp nf-q" id="qQ" placeholder="Search quizzes and topics" value="${esc(q)}"></span></div><div id="qLib">${lib()}</div></section>
      <section class="card"><h2>Recent scores</h2>${hist.length ? hist.map(h => `<div class="ev"><time>${h.score}/${h.total}</time><div class="pbar grow"><div><b style="width:${h.score / h.total * 100}%"></b></div></div><small class="muted">${esc(h.src)} · ${ago(h.t)}</small></div>`).join('') : '<div class="empty">No quizzes taken yet.</div>'}</section></div>`;
    hydrate(root);
    $('#qQ', root).oninput = e => { q = e.target.value; $('#qLib').innerHTML = lib(); hydrate($('#qLib')); };
  }
  function question(root, still) {
    const qq = qz.qs[qz.i], ok = qz.pick === qq.a, last = qz.i === qz.qs.length - 1;
    root.innerHTML = `<div class="quiz ${still ? 'still' : ''}"><div class="row" style="flex-wrap:nowrap"><span class="muted">${qz.i + 1} / ${qz.qs.length}</span><div class="pbar grow"><div><b style="width:${(qz.i + (qz.checked ? 1 : 0)) / qz.qs.length * 100}%"></b></div></div>
      <button class="icb" data-act="quizQuit" aria-label="Quit quiz">${icon('x')}</button></div><small class="mono muted q-of">${esc(qz.set.topic)} · ${esc(qz.set.title)}</small>
      <h2 id="qq" class="rich">${L.mdInline(qq.q)}</h2><div role="radiogroup" aria-labelledby="qq">${qq.o.map((o, k) => `<button class="qo ${qz.checked ? (k === qq.a ? 'ok' : k === qz.pick ? 'no' : '') : k === qz.pick ? 'on' : ''}" role="radio" aria-checked="${k === qz.pick}" data-act="quizPick" data-i="${k}" style="--i:${k}" ${qz.checked ? 'disabled' : ''}><span class="key">${k + 1}</span><span class="rich">${L.mdInline(o)}</span></button>`).join('')}</div>
      <p class="q-nudge" id="qNudge" role="status"></p>
      ${qz.checked ? `<div class="why rich ${ok ? 'ok' : 'no'}" role="status"><b>${ok ? 'Correct.' : 'Not quite.'}</b> ${L.mdInline(qq.why || '')}</div>` : ''}
      <div class="row" style="justify-content:space-between"><span class="muted">Keys 1–4 to answer · Enter to ${qz.checked ? 'continue' : 'check'}</span>
      <button class="btn big ${qz.checked && ok ? 'good' : ''}" id="qgo" data-act="quizCheck" ${qz.pick == null ? 'disabled' : ''}>${qz.checked ? (last ? 'Finish' : 'Next') : 'Check'}</button></div></div>`;
    window.mdEnhance?.(root); // math and diagrams in questions render instead of showing as code
    if (!qz.checked) paintPick();
  }
  // Answer changes per question (qz.log[i] = { first, n, fin }): the first switch gets a gentle nudge, the second switch locks it in. The autopsy reads it after.
  const NUDGE = ['', 'Second-guessing? First instincts are often right. You can change it once more.', 'Locked in. Trust your gut, we’ll look at it together after.'];
  function paintPick() {
    const g = qz.log?.[qz.i] || { n: 0 };
    $$('.qo', page()).forEach((b, k) => { const lk = g.n >= 2 && k !== qz.pick; b.classList.toggle('on', k === qz.pick); b.classList.toggle('qlk', lk); b.setAttribute('aria-checked', k === qz.pick); b.setAttribute('aria-disabled', lk); });
    $('#qNudge').textContent = NUDGE[Math.min(2, g.n)]; $('#qNudge').className = 'q-nudge n' + Math.min(2, g.n);
    $('#qgo').disabled = qz.pick == null;
  }
  function result(root) {
    const pct = Math.round(qz.score / qz.qs.length * 100), C = 2 * Math.PI * 70, s = qz.set, b = best(s);
    const record = s.runs.length > 1 && s.runs.slice(0, -1).every(r => Math.round(r.score / r.total * 100) < pct);
    root.innerHTML = `<div class="quiz" style="text-align:center"><div class="ring-w"><svg viewBox="0 0 170 170" width="170" height="170" style="transform:rotate(-90deg)"><circle cx="85" cy="85" r="70" stroke="var(--line)"/>
      <circle cx="85" cy="85" r="70" stroke="${pct >= 60 ? 'var(--good)' : 'var(--accent)'}" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="transition:stroke-dashoffset 1s var(--out)" id="qring"/></svg><b>${qz.score}/${qz.qs.length}</b></div>
      <h2>${record ? 'New best on this quiz.' : pct === 100 ? 'Flawless.' : pct >= 80 ? 'Strong work.' : pct >= 50 ? 'Solid start.' : 'Good to know where the gaps are.'}</h2>
      <p class="muted" style="margin-bottom:22px">${esc(s.title)} · run ${s.runs.length} · best ${b}%. ${pct >= 80 ? 'This material is sticking.' : 'Review the misses, then retake it tomorrow. Spacing does the rest.'}</p>
      <div class="row" style="justify-content:center"><button class="btn big" data-act="quizPlay" data-id="${s.id}">${icon('undo', 18)} Retake</button><button class="btn big ghost" data-act="quizQuit">All quizzes</button></div></div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => $('#qring')?.setAttribute('stroke-dashoffset', C * (1 - pct / 100))));
    if (pct >= 80) { confetti(); sfx.win(); }
  }

  ACT.quizN = el => { qn = +el.dataset.n; $$('[data-act=quizN]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); sfx.tap(); };
  ACT.quizMake = async el => {
    const src = el.dataset.src, inp = $('#qtopic'), topic = inp.value.trim().replace(/\s+/g, ' ');
    if (src === 'starter') return play(keep('Study skills warm-up', 'Study skills', 'starter', L.shuffle(L.STARTER).slice(0, qn)));
    if (src === 'notes') return fromNotes(topic);
    if (!topic) { replay(inp, 'shake'); sfx.bad(); toast('Type a topic first.'); return inp.focus(); }
    if (!aiReady()) { go('tutor'); return toast('Sign in with Google first, then come back for the quiz.'); }
    const label = el.querySelector('b'), was = label.textContent; label.textContent = 'Writing your quiz…'; el.disabled = true; el.classList.add('busy');
    try {
      const out = await askAI([{ role: 'user', content: `Write ${qn} multiple-choice questions about: ${topic}\nReply with ONLY a JSON array. Each item: {"q": question, "o": [exactly 4 options], "a": index 0-3 of the correct option, "why": one-sentence explanation}.` }],
        `You write clear, accurate study quizzes for a ${S.profile.style.toLowerCase()} learner. Output valid JSON only, no prose and no code fences.`, { feature: 'quiz' });
      const qs = L.validQuiz(JSON.parse(out.match(/\[[\s\S]*\]/)?.[0] || '[]')); // AI output is untrusted: keep only well-formed questions
      if (!qs.length) throw new SyntaxError();
      const name = topic[0].toUpperCase() + topic.slice(1);
      play(keep(name, name, 'ai', qs));
    } catch (e) { if (el.isConnected) { label.textContent = was; el.disabled = false; el.classList.remove('busy'); } toast(e instanceof SyntaxError ? 'The AI reply was not a usable quiz. Try again.' : e.message, 'bad'); }
  };
  // From my notes: pick a Notes topic (every note in it is ticked), name the quiz, then build it from the key points written
  // in those notes (offline) or from an AI summary of them. Saved like any other quiz.
  function fromNotes(typed) {
    const start = S.topics.find(t => t.title.toLowerCase() === (typed || '').toLowerCase())?.id;
    const extra = `<label class="f">Questions from</label><div class="seg np-src" role="radiogroup" aria-label="Questions from"><button type="button" role="radio" aria-checked="true" class="on" data-src="keys">My key points</button><button type="button" role="radio" aria-checked="false" data-src="ai">AI summary</button></div>
      <p class="muted np-srcd" style="font-size:12.5px;margin-top:8px">Your **bold** terms and “Term: definition” lines become questions. Works offline.</p>`;
    window.notePicker({ title: 'Quiz from my notes', sub: 'Pick a Notes topic. All of its notes are used; untick any you want to leave out.', cta: `Make ${qn} questions`, topic: start, all: true, name: true, extra,
      wire: m => m.addEventListener('click', e => {
        const b = e.target.closest('[data-src]'); if (!b) return;
        for (const x of b.parentElement.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }
        $('.np-srcd', m).textContent = b.dataset.src === 'ai' ? 'Tempo AI reads the notes, sums them up and writes the questions. Needs a Google sign-in.' : 'Your **bold** terms and “Term: definition” lines become questions. Works offline.';
        sfx.tap();
      }),
      async done({ notes, name, tp, m }) {
        const ai = $('.np-src [data-src="ai"]', m)?.classList.contains('on');
        let qs;
        if (!ai) {
          qs = L.localQuiz(notes, qn);
          if (!qs.length) throw new Error('Not enough key points yet. Add 4+ lines with **bold key terms** or “Term: definition” to these notes, or use the AI summary.');
        } else {
          if (!aiReady()) throw new Error('Sign in with Google first (Settings › Account), or use your key points.');
          const btn = $('[data-np="go"]', m); btn.textContent = 'Reading your notes…';
          const text = notes.map(n => `## ${n.title}\n${n.body}`).join('\n\n').slice(0, 14000);
          try {
            const out = await askAI([{ role: 'user', content: `Here are my study notes on "${tp.title}":\n\n${text}\n\nSummarise what matters in them, then write ${qn} multiple-choice questions that test that summary, using only facts from the notes. Keep any LaTeX math in $...$.\nReply with ONLY a JSON array. Each item: {"q": question, "o": [exactly 4 options], "a": index 0-3 of the correct option, "why": one-sentence explanation}.` }],
              `You write clear, accurate study quizzes for a ${S.profile.style.toLowerCase()} learner. Output valid JSON only, no prose and no code fences.`, { feature: 'quiz' });
            qs = L.validQuiz(JSON.parse(out.match(/\[[\s\S]*\]/)?.[0] || '[]')); // AI output is untrusted: keep only well-formed questions
          } catch { qs = []; }
          btn.textContent = `Make ${qn} questions`;
          if (!qs.length) throw new Error('The AI reply was not a usable quiz. Try again, or use your key points.');
        }
        closeModal(); sfx.ok();
        play(keep(name, tp.title, ai ? 'ai-notes' : 'notes', qs));
      } });
  }
  ACT.quizPlay = el => { const s = setOf(el.dataset.id); if (s) play(s); };
  ACT.quizMenu = el => {
    const s = setOf(el.dataset.id); if (!s) return;
    const p = popover(el, `<div class="menu"><button data-k="play">${icon('play', 16)} Take it</button><button data-k="ren">${icon('note', 16)} Rename</button><button data-k="move">${icon('folder', 16)} Move to a topic</button><button data-k="del" class="bad">${icon('trash', 16)} Delete quiz</button></div>`);
    if (!p) return;
    p.onclick = e => {
      const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; p.remove();
      if (k === 'play') return play(s);
      if (k === 'del') {
        const i = S.qsets.indexOf(s); S.qsets.splice(i, 1); save(); sfx.trash(); go('quiz');
        return toast(`Deleted “${s.title}”.`, '', ['Undo', () => { S.qsets.splice(i, 0, s); save(); if (cur === 'quiz') go('quiz'); }]);
      }
      const ren = k === 'ren', m = modal(`<h2>${ren ? 'Rename quiz' : 'Move to a topic'}</h2><form novalidate><label class="f" for="qr">${ren ? 'Name' : 'Topic'}</label>
        <input class="inp" id="qr" maxlength="${ren ? 60 : 40}" value="${esc(ren ? s.title : s.topic)}" list="qrL" autocomplete="off" autofocus><datalist id="qrL">${ren ? '' : [...new Set(S.qsets.map(x => x.topic))].map(t => `<option value="${esc(t)}">`).join('')}</datalist>
        <div class="foot"><button class="btn">${ren ? 'Rename' : 'Move'}</button></div></form>`);
      $('#qr', m).select();
      $('form', m).onsubmit = ev => { ev.preventDefault(); const v = $('#qr', m).value.trim(); if (v) { s[ren ? 'title' : 'topic'] = v.slice(0, ren ? 60 : 40); save(); } closeModal(); go('quiz'); };
    };
  };
  ACT.quizPick = el => {
    if (qz.checked) return;
    const k = +el.dataset.i, g = (qz.log ||= [])[qz.i] ||= { first: k, n: 0 };
    if (k === qz.pick) return;
    if (g.n >= 2) { sfx.tap(); return replay($('#qNudge'), 'again'); } // locked in: a soft wiggle, never a buzz
    if (qz.pick != null) g.n++;
    qz.pick = k; sfx.pick(); paintPick();
  };
  ACT.quizCheck = () => {
    if (qz.pick == null) return;
    if (!qz.checked) {
      const ok = qz.pick === qz.qs[qz.i].a;
      ((qz.log ||= [])[qz.i] ||= { first: qz.pick, n: 0 }).fin = qz.pick;
      qz.checked = true; qz.score += ok; ok ? sfx.ok() : sfx.bad(); addXp(ok ? 10 : 2);
      question(page(), true); return $('#qgo').focus();
    }
    if (++qz.i < qz.qs.length) { qz.pick = null; qz.checked = false; return question(page()); }
    qz.done = true;
    const run = { t: Date.now(), score: qz.score, total: qz.qs.length };
    qz.set.runs = [...qz.set.runs, run].slice(-30);
    S.quizzes.push({ d: today(), ...run, src: qz.set.title.slice(0, 30) }); save();
    result(page()); autopsyQuiz(qz.set, qz.qs, qz.log || [], $('.quiz', page())); checkAch(); chrome();
  };
  ACT.quizQuit = () => { qz = null; go('quiz'); };
  addEventListener('keydown', e => {
    if (cur !== 'quiz' || !qz || qz.done || $('.scrim:not(.out)') || $('#app').hidden || e.target.closest('input,textarea')) return;
    if (e.key === 'Enter') { e.preventDefault(); ACT.quizCheck(); }
    else if (e.key >= '1' && e.key <= '4') $$('.qo', page())[e.key - 1]?.click();
  });
  PAGES.quiz = {
    render(root, arg) {
      if (arg?.from) { // "Quiz me on this" from a note: one saved quiz per note, refreshed from the note each time
        const n = arg.from, qs = L.localQuiz([n], 5);
        if (!qs.length) toast('That note needs 4+ lines with **bold key terms** first.', 'bad');
        else {
          let s = S.qsets.find(x => x.note === n.id);
          if (s) { s.qs = qs; s.title = n.title.slice(0, 60); save(); } else s = keep(n.title, S.topics.find(t => t.id === n.topic)?.title || 'My notes', 'note', qs, { note: n.id });
          qz = { set: s, qs: L.shuffle([...s.qs]), i: 0, pick: null, checked: false, score: 0, done: false };
        }
      }
      if (qz?.done) qz = null;
      qz ? question(root) : setup(root);
    },
  };
})();
