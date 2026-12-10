// Core: store, accounts, sound, overlays, router, gamification. Every other file builds on these globals.
'use strict';
const L = window.TempoLogic, esc = L.esc;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => L.dateKey(new Date());
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ACT = {}, PAGES = {};

const ICON = {
  flask: 'M9 3h6M10 3v6L4.6 18.4A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.6L14 9V3M7.5 15h9',
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', board: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  spark: 'M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  quiz: 'M5 4h14v12H10l-5 4zM10 8.5a2 2 0 1 1 2.9 1.8c-.6.3-.9.7-.9 1.2M12 13.6v.1', chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', bell: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4h4v16H7zM13 4h4v16h-4z', next: 'M5 4l10 8-10 8zM17 4h2v16h-2z', prev: 'M19 4L9 12l10 8zM5 4h2v16H5z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', undo: 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3', redo: 'M15 6l5 5-5 5M20 11H10a5 5 0 0 0 0 10h3',
  hand: 'M5 3l14 8-6 2-2 6z', eraser: 'M4 16l9-9 6 6-6 6H8zM9 11l6 6', target: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4',
  music: 'M9 18V5l10-2v13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  check: 'M5 12l5 5 9-10', right: 'M5 12h14M13 6l6 6-6 6', left: 'M19 12H5M11 6l-6 6 6 6', bolt: 'M13 2L5 14h6l-1 8 8-12h-6z',
  graph: 'M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 6.5l8 1.2M7 8l4 8M17 10l-4 6',
  send: 'M4 12l16-8-6 16-3-7z', squig: 'M4 15c3-8 5 6 8-2s5 4 8-3',
  learn: 'M5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 18c6 0 4-6 8-6s2-6 2-6', cards: 'M4 8h12v12H4zM8 8V4h12v12h-4',
  speaker: 'M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  tree: 'M4 12h5M9 5v14M9 5h4M9 12h4M9 19h4M13 5h7M13 12h7M13 19h7', lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  todo: 'M4 6.5l1.8 1.8L9 5M4 13.5l1.8 1.8L9 12M11.5 7h8.5M11.5 14h8.5M5 20h.01M11.5 20h8.5', cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.5h1.5a2 2 0 0 1 0 4H16M8.5 3c-.8 1.3.8 2 0 3.5M12.5 3c-.8 1.3.8 2 0 3.5',
  bag: 'M5 8h14l-1.2 12H6.2zM9 10V7a3 3 0 0 1 6 0v3', arrow: 'M5 19L18 6M10 5.5h8.5V14', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 8.5h.01',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  eyeoff: 'M3 3l18 18M10.6 5.6A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.7 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.9-1.4M10 10a2.8 2.8 0 0 0 4 4',
  focus: 'M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5M12 9.5v5M9.5 12h5', panel: 'M4 4h16v16H4zM9.5 4v16', moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  chevR: 'M9 6l6 6-6 6', chevD: 'M6 9l6 6 6-6', chevL: 'M15 6l-6 6 6 6', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', olist: 'M10 6h10M10 12h10M10 18h10M4 4.5h1.5V9M4 14.5c0-1 2.8-1 2.8.4 0 1.2-2.8 1.8-2.8 3.1h3',
  checksq: 'M4 4h16v16H4zM8 12l3 3 5-6', table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', quote: 'M5 10h4v5H5zM5 10c0-3 1.5-4.5 4-5M14 10h4v5h-4zM14 10c0-3 1.5-4.5 4-5',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.4-1.3-1.7-1.3-3 0-1 .8-2 2.3-2H17a4 4 0 0 0 4-4c0-4-4-7-9-7zM7.5 11h.01M10 7h.01M15 7.5h.01',
  layout: 'M4 4h16v16H4zM4 9h16M10 9v11', folder: 'M3 6.5V18a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8.5a1 1 0 0 0-1-1h-8L10 5H4a1 1 0 0 0-1 1.5z', upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', sigma: 'M18 5H6l6 7-6 7h12', flow: 'M4 4h6v5H4zM14 15h6v5h-6zM7 9v4h10v2', more: 'M5 12h.01M12 12h.01M19 12h.01',
  divider: 'M4 12h16M4 7h.01M8 7h.01M12 7h.01M16 7h.01M20 7h.01M4 17h.01M8 17h.01M12 17h.01M16 17h.01M20 17h.01', curve: 'M4 19c2-9 7-13 15-13M14 2.5l5 3.5-4 4.5',
  connect: 'M5 12a2 2 0 1 0 0-.01M19 12a2 2 0 1 0 0-.01M7 12h10', nodeic: 'M4 5h16v14H4zM8 9h8M8 13h6', deck: 'M7 4h12v14H7zM4 7v13h12', callout: 'M4 5h16v10H9l-5 4zM8 9h8M8 12h5',
  footnote: 'M4 18h10M4 12h10M4 6h7M17 4h2v5M17 9h3', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
  medal: 'M8 2.5h8l-2.5 6h-3zM12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 12.2l1 2.1 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z',
  grip: 'M15 21l6-6M10 21l11-11', pushup: 'M12 19V7M7 11l5-5 5 5M5 3h14',
  battery: 'M3 8h15v8H3zM21 10.5v3M6 11v2', trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M8.5 20h7M9.5 17h5v3h-5z', lost: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5M12 16.6v.01',
};
const icon = (n, s = 20, w = 1.8) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
// Emoji a UI theme may swap for its own drawn icon: the glyph sits in an inner span, so a theme hides that span and paints
// .emo.e-<name> instead (see the Margin Notes and Ember Glide sheets). Themes without icons show the emoji as before.
const EMO = { '🔥': 'flame', '🧊': 'ice', '🪙': 'coin', '⏱️': 'timer', '⭐': 'star', '🗓️': 'week', '✅': 'done', '🧩': 'lesson', '❓': 'quiz', '🃏': 'cards', '🎯': 'target',
  '🗝️': 'key', '📝': 'note', '🗂️': 'archive', '🏆': 'trophy', '🎓': 'grad', '🌱': 'sprout', '💯': 'perfect', '📖': 'book', '✏️': 'pencil', '🔔': 'bell', '📊': 'chart', '👑': 'crown', '🏅': 'medal', '🎉': 'party' };
const emo = e => (EMO[e] ? `<span class="emo e-${EMO[e]}" aria-hidden="true"><span>${e}</span></span>` : esc(e));

// Ember, the mascot. Pupils follow the pointer (see pointermove below).
// Each instance gets its own gradient id: a shared id breaks when the first copy sits in a hidden container.
let emberN = 0;
// Mood 0 calm, 1 annoyed, 2 mad, 3 furious, 4 raging (lockdown), 5 out (the streak died). Hotter colours, lower brows, then steam; out is grey smoke.
const EMBER_C = [['#ffb347', '#f9480a'], ['#ffa63c', '#f2400a'], ['#ff8a3a', '#e3300c'], ['#ff6a44', '#cc1a14'], ['#ff4a5a', '#9d0a24'], ['#cfcfd8', '#64646f']];
const ember = (s = 64, m = mood()) => {
  const [a, b] = EMBER_C[m], id = 'eg' + ++emberN, ink = 'stroke="#1b1330" stroke-width="2" fill="none" stroke-linecap="round"';
  const eyes = m === 5 ? `<path d="M20 40q5 3.5 10 0M34 40q5 3.5 10 0" ${ink}/>` : `<g class="eyes"><circle cx="25" cy="39" r="5.5" fill="#fff"/><circle cx="39" cy="39" r="5.5" fill="#fff"/><circle class="pupil" cx="25" cy="39" r="2.7" fill="#1b1330"/><circle class="pupil" cx="39" cy="39" r="2.7" fill="#1b1330"/></g>`;
  const brows = m === 1 ? `<path d="M20 31.5h9M35 31.5h9" ${ink}/>` : m >= 2 && m <= 4 ? `<path d="M19 ${32 - m}l10 ${1.5 * m}M45 ${32 - m}l-10 ${1.5 * m}" ${ink} stroke-width="2.6"/>` : '';
  const mouth = ['M28 48q4 3 8 0', 'M28.5 49h7', 'M27.5 50.5q4.5-3.5 9 0', 'M27 51q5-5 10 0', 'M26.5 51.5q5.5-6 11 0', 'M28 50q4-2 8 0'][m];
  const fx = m >= 3 && m <= 4 ? `<g class="steam" stroke="#b9b4c4" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M9 20q-3-3 0-6t0-6"/><path d="M55 20q3-3 0-6t0-6"/></g>`
    : m === 5 ? `<g class="smoke" stroke="#9a9aa6" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M32 16q-4-3 0-6t0-7"/></g>` : '';
  return `<svg class="ember m${m}" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${fx}<g class="eb"><path d="${m === 5 ? 'M32 18c3 8 14 12 14 23a14 14 0 0 1-28 0c0-6 3-9 5-12 1 4 2 5 4 5 0-7 2-11 5-16z' : 'M32 4c4 10 18 16 18 34a18 18 0 0 1-36 0c0-8 4-12 7-16 1 5 3 7 5 7 0-9 2-16 6-25z'}" fill="url(#${id})"/>${m === 5 ? '' : `<path d="M32 26c2 6 10 9 10 17a10 10 0 0 1-20 0c0-7 7-10 10-17z" fill="#ffe08a" opacity="${m >= 3 ? .3 : .5}"/>`}${eyes}${brows}<path d="${mouth}" ${ink} stroke-width="1.8"/></g></svg>`;
};
const SES = uid(); // this app session; the anti-cheat clock check trusts the monotonic clock only inside one session
function mood() {
  if (!S?.profile) return 0;
  if (S.ember.out) return 5;
  return Math.max(L.nagLevel(S.tasks, S.todo.lastDone, Date.now()), Math.min(4, S.ember.qmiss || 0), S.todo.lock ? 4 : 0);
}

// ---------- store ----------
// shortcut: everything lives in this browser's localStorage (about 5 MB), no server or cloud sync; move to a backend/IndexedDB when sync or huge boards are needed.
const KEY = u => (u ? 'tempo:data:' + u : 'tempo:guest');
const fresh = () => ({
  profile: null,
  // The AI runs on Tempo's server (js/ai.js); nothing about it is stored here.
  settings: { theme: 'default', sfx: true, notes: 'local', spotifyId: '', ui: 'original', tidy: {}, navMini: false, geo: null },
  // topics: the Notes front page blocks; notes belong to one (n.topic) and may nest (n.parent). decks: flashcard folders. fonts: user-added note fonts.
  // boards: Big Archive boards (each has its own strokes, notes, pictures and arrows). qsets: saved quizzes; quizzes is the log of finished runs.
  // usage: seconds the app was open and in front, per day. look: profile cosmetics (title badge now, shop items later).
  sessions: [], events: [], notes: [], topics: [], decks: [], fonts: [], boards: [], qsets: [], usage: {}, look: {},
  quizzes: [], courses: [], notifs: [], ach: {}, chat: [], xp: 0, timer: null, spotify: null, nudged: '',
  cards: [], lessons: [], frozen: [], freezes: 1, reviews: 0, chests: 0, day: null, seeded: false, recapWeek: '',
  // To-do: lock = break-room lockdown after 4 idle days, cleared only by finishing a task. pts = shop points.
  // lost: "I'm lost" marks (Confusion queue). handoff: the "where was I?" note left on close. autopsy: exam/quiz post-mortems. recal: to-do re-calibrate cooldown.
  lost: [], handoff: null, autopsy: [], recal: { last: 0 },
  tasks: [], todo: { lastDone: 0, lock: null, frog: null, seen: '', doneCount: 0, frogs: 0 }, pts: 0, ptsLog: [], owned: {}, ember: { run: 0, out: false, qmiss: 0 }, wx: null,
});
function load() {
  const raw = localStorage.getItem(KEY(user)), f = fresh();
  if (!raw) return f;
  try {
    const d = JSON.parse(raw);
    // Provider keys, model ids and the Puter sign-in from before the server AI are dropped: no API key stays on the device.
    const { keys, models, lmodels, ai, aiMode, aiUser, ...s } = d.settings || {};
    if (s.notes === 'gemini') s.notes = 'local'; // the old "Gemini summarises" notes home is the server AI now
    const out = { ...f, ...d, todo: { ...f.todo, ...d.todo }, ember: { ...f.ember, ...d.ember }, settings: { ...f.settings, ...s } };
    // The single board from before Archive boards existed becomes the first board.
    const b = d.board;
    if (b && !out.boards.length && [b.strokes, b.stickies, b.images, b.links].some(a => a?.length)) out.boards = [{ id: uid(), title: 'My archive', cover: null, upd: Date.now(), strokes: [], stickies: [], images: [], links: [], view: { x: 0, y: 0, z: 1 }, ...b }];
    delete out.board;
    return out;
  } catch { localStorage.setItem(KEY(user) + ':corrupt', raw); return f; } // keep the unreadable copy instead of overwriting it
}
// Chromium can lose the whole localStorage database (it starts an empty one when it cannot open it, e.g. while another Tempo is
// still closing). The desktop app keeps a copy on disk (main.js); a store with none of Tempo's keys is put back from it before anything loads.
const OWN = k => k.startsWith('tempo:');
if (window.tempoApp?.store && !Object.keys(localStorage).some(OWN)) {
  try { const d = JSON.parse(tempoApp.store.read() || 'null'); for (const [k, v] of Object.entries(d || {})) if (OWN(k) && typeof v === 'string') localStorage.setItem(k, v); }
  catch { /* no copy, or an unreadable one: start fresh */ }
}
let user = localStorage.getItem('tempo:session') || null;
let S = load();
window.bootLog?.(`store · ${((localStorage.getItem(KEY(user)) || '').length / 1024).toFixed(1)} KB from localStorage · ${S.notes.length} notes · ${S.cards.length} cards`);

// Pictures and fonts are blobs in IndexedDB (localStorage is far too small); app data keeps only their ids.
const idb = (() => {
  let dbP;
  const db = () => (dbP ||= new Promise((res, rej) => { const r = indexedDB.open('tempo', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => { dbP = null; rej(r.error); }; }));
  const run = (mode, fn) => db().then(d => new Promise((res, rej) => { const tx = d.transaction('img', mode), q = fn(tx.objectStore('img')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error); }));
  return { get: k => run('readonly', s => s.get(k)), put: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)) };
})();
// Object URLs for stored pictures, cached so re-renders do not leak a URL each time.
const imgUrls = new Map();
const imgURL = id => (imgUrls.has(id) ? Promise.resolve(imgUrls.get(id)) : idb.get(id).then(b => { if (!b) return ''; const u = URL.createObjectURL(b); imgUrls.set(id, u); return u; }));
const hydrate = root => $$('img[data-img]', root).forEach(im => imgURL(im.dataset.img).then(u => { if (u) im.src = u; else im.classList.add('missing'); }).catch(() => im.classList.add('missing')));
let saveT = 0;
function saveNow() {
  clearTimeout(saveT); saveT = 0;
  try { localStorage.setItem(KEY(user), JSON.stringify(S)); }
  catch { toast('Storage is full. Export a backup in Settings, then clear some drawings.', 'bad'); }
  if (window.tempoApp?.store) copyT ||= setTimeout(copyOut, 2000);
  window.cloud?.syncSoon(); // the survey, notes and topics go up to the account a few seconds later
}
let copyT = 0;
function copyOut() {
  clearTimeout(copyT); copyT = 0;
  const d = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OWN(k)) d[k] = localStorage.getItem(k); }
  tempoApp.store.save(JSON.stringify(d));
}
const save = () => { saveT ||= setTimeout(saveNow, 300); };
addEventListener('pagehide', () => { if (saveT) saveNow(); if (copyT) copyOut(); });
// The Android app (mobile integration/copy-web.js marks its index.html): phone layout, Ember as the only companion, no custom cursor.
const ANDROID = document.documentElement.dataset.platform === 'android';
const DEVICE = ANDROID ? 'this phone' : 'this PC'; // where local data lives, in copy
// typeClassic: Settings > Fonts > Classic brings back the v6 theme fonts (css/fonts.css stands down). Android always uses the v7 type.
const applyTheme = () => { document.documentElement.dataset.theme = S.settings.sunTheme ? (sunToday().day ? 'light' : 'dark') : S.settings.theme; document.documentElement.classList.toggle('type-classic', !ANDROID && !!S.settings.typeClassic); };
// Follow the sun (Settings > Look and feel): Paper while the sun is up at the weather city, Ink after it sets. No city: 06:30 to 18:30.
function sunToday(d = new Date()) {
  const g = S.settings.geo, [a, b] = (g && L.sunTimes(g.lat, g.lon, d, -d.getTimezoneOffset())) || [390, 1110], now = d.getHours() * 60 + d.getMinutes();
  const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  return { day: a < b ? now >= a && now < b : now >= a || now < b, up: hm(a), down: hm(b), est: !g };
}
setInterval(() => S.settings.sunTheme && applyTheme(), 60e3);

// Covers: a photo (IndexedDB id) or, with none, a doodle generated from the id, so every topic, quiz, course and board looks different but stays the same.
const hue = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
function coverArt(t) {
  if (t.cover) return `<img class="cov" data-img="${t.cover}" alt="">`;
  let sd = hue(t.id) * 7919 + 13; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const shapes = Array.from({ length: 5 }, (_, i) => {
    const x = (r() * 300).toFixed(0), y = (r() * 150).toFixed(0), s = 10 + r() * 30;
    return [`<circle cx="${x}" cy="${y}" r="${s.toFixed(0)}"/>`, `<path d="M${x} ${y}q${s} -${s} ${s * 2} 0t${s * 2} 0t${s * 2} 0"/>`, `<rect x="${x}" y="${y}" width="${s.toFixed(0)}" height="${s.toFixed(0)}" rx="4" transform="rotate(${(r() * 40).toFixed(0)} ${x} ${y})"/>`,
      `<path d="M${x} ${+y - s}v${s * 2}M${+x - s} ${y}h${s * 2}"/>`][i % 4];
  }).join('');
  return `<svg class="cov def" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="--h:${hue(t.id)}"><rect class="c0" width="320" height="160"/><g class="c1">${shapes}</g><text class="ci" x="22" y="138">${esc([...(t.title || t.name || '?')][0] || '?')}</text></svg>`;
}
// Picks a picture, shrinks it and stores it in IndexedDB; resolves to its id (null when cancelled).
async function pickImage() {
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  const f = await new Promise(res => { inp.onchange = () => res(inp.files[0]); inp.click(); });
  if (!f?.type.startsWith('image/')) return null;
  const c = await shrinkImage(f, 1400), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)), id = uid();
  await idb.put(id, blob); return id;
}

// ---------- accounts: Google sign-in (cloud.js). Old local accounts (PBKDF2-hashed, never stored) can still log in to move their data. ----------
const accounts = () => { try { return JSON.parse(localStorage.getItem('tempo:accounts')) || {}; } catch { return {}; } };
async function hashPw(pw, salt) {
  const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 210000 }, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function login(id, pw) {
  id = id.trim().toLowerCase();
  const a = accounts()[id];
  if (!a || a.hash !== await hashPw(pw, a.salt)) throw new Error('Wrong email or password.');
  saveNow(); user = id; localStorage.setItem('tempo:session', id); S = load();
}
function logout() { saveNow(); cloud.signOut(); localStorage.removeItem('tempo:session'); user = null; S = load(); }
const requireLogin = fn => (user ? fn() : openAuth(fn));
const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>';

// Sign in: Google only (one account per Gmail, verified by Google). An old local account can still log in, to carry its data over.
function openAuth(done) {
  const old = Object.keys(accounts()).length;
  const m = modal(`<div class="auth"><span class="auth-ember" aria-hidden="true">${ember(56, 0)}</span><h2>Sign in to Tempo</h2>
    <p class="muted">Your Google account keeps your points, medals, shop items, study survey and notes safe on Tempo’s server and puts you on the leaderboard. Boards and flashcards stay on ${DEVICE}.</p>
    <button class="btn big auth-g" type="button" data-g>${GOOGLE_G} Continue with Google</button>
    <p class="auth-wait muted" role="status" hidden>Finish signing in in your browser, then come back here. <button class="linkb" type="button" data-cancel>Cancel</button></p>
    <p class="err" role="alert"></p>
    ${old ? `<details class="auth-old"><summary class="muted">Log in to an old Tempo account on ${DEVICE}</summary><form novalidate>
      <label class="f" for="au-i">Email or username</label><input class="inp" id="au-i" name="id" autocomplete="username">
      <label class="f" for="au-p">Password</label><input class="inp" id="au-p" name="pw" type="password" autocomplete="current-password">
      <div class="foot"><button class="btn ghost" type="submit">Log in</button></div></form>
      <p class="muted" style="font-size:12px;margin-top:6px">Then choose Continue with Google in Settings to move that data to your Google account.</p></details>` : ''}</div>`, 'auth-modal');
  const err = t => { $('.err', m).textContent = t; sfx.bad(); replay(m, 'shake'); }; // loud, unmistakable failure
  const g = $('[data-g]', m), wait = $('.auth-wait', m);
  g.onclick = async () => {
    g.disabled = true; wait.hidden = false; $('.err', m).textContent = '';
    try {
      await cloud.signIn();
      closeModal(); sfx.ok(); enterApp(); toast('Signed in with Google. Your progress syncs now.'); done?.();
    } catch (e) { if (m.isConnected) { err(cloud.msg(e)); g.disabled = false; wait.hidden = true; } }
  };
  $('[data-cancel]', m).onclick = () => window.tempoApp?.auth?.cancel();
  const f = $('form', m);
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    const btn = $('.btn', f); btn.disabled = true;
    try { await login(f.id.value, f.pw.value); closeModal(); sfx.ok(); enterApp(); toast('Logged in.'); done?.(); }
    catch (x) { err(x.message); btn.disabled = false; }
  };
}

// ---------- sound (synthesised, no files) ----------
const sfx = (() => {
  let ctx;
  const tone = (f, d, type = 'sine', v = .07, to) => {
    if (!S.settings.sfx) return;
    try {
      ctx ||= new AudioContext(); ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
    } catch { /* audio is decoration; never break the UI over it */ }
  };
  const seq = (notes, gap = 90) => notes.forEach((f, i) => setTimeout(() => tone(f, .16, 'triangle', .08), i * gap));
  // A pen scratching across paper: a short noise burst through a rising band-pass filter.
  const scratch = () => {
    if (!S.settings.sfx) return;
    try {
      ctx ||= new AudioContext(); ctx.resume();
      const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * .24), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) * (.6 + .4 * Math.sin(i / 900));
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(5200, t + .22); g.gain.value = .22;
      src.connect(f).connect(g).connect(ctx.destination); src.start(t);
    } catch { /* decoration only */ }
  };
  return {
    cross: () => { scratch(); setTimeout(() => seq([784, 1175], 80), 170); }, hmm: () => { tone(330, .12, 'triangle', .07); setTimeout(() => tone(262, .18, 'triangle', .07), 130); },
    grumble: () => tone(120, .35, 'sawtooth', .045, 70), whoosh: () => tone(900, .3, 'sine', .03, 200),
    tap: () => tone(540, .05, 'triangle', .035), pick: () => tone(280, .1, 'sine', .08, 560), drop: () => { tone(380, .13, 'sine', .11, 120); setTimeout(() => tone(900, .04, 'triangle', .03), 60); },
    trash: () => tone(520, .26, 'triangle', .07, 70), ok: () => seq([660, 880]), bad: () => tone(170, .24, 'sawtooth', .05, 85), win: () => seq([523, 659, 784, 1047], 110),
    draw: () => tone(1200, .03, 'sine', .012),
  };
})();

// ---------- overlays ----------
const layer = () => $('#layer');
function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function toast(text, kind = '', action) {
  const box = $('.toasts') || layer().appendChild(Object.assign(document.createElement('div'), { className: 'toasts' }));
  const t = document.createElement('div');
  t.className = 'toast ' + kind; t.setAttribute('role', 'status'); t.textContent = text;
  const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 250); };
  if (action) { const b = document.createElement('button'); b.textContent = action[0]; b.onclick = () => { action[1](); kill(); }; t.append(b); }
  if (kind === 'bad') sfx.bad();
  box.append(t); setTimeout(kill, action ? 6000 : 3400);
}
function notify(text, e = '🔔', quiet) {
  S.notifs.unshift({ id: uid(), t: Date.now(), text, e, read: false });
  S.notifs.length = Math.min(S.notifs.length, 30);
  save(); if (!quiet) toast(e + '  ' + text);
  if (!$('#app').hidden) chrome();
}
function modal(html, cls = '') {
  closeModal();
  const s = document.createElement('div');
  s.className = 'scrim'; s._prev = document.activeElement;
  s.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}<button class="x" data-act="closeModal" aria-label="Close">${icon('x', 18)}</button></div>`;
  s.addEventListener('pointerdown', e => e.target === s && closeModal());
  layer().append(s);
  (s.querySelector('[autofocus]') || s.querySelector('input,textarea,button:not(.x)'))?.focus();
  return s.firstElementChild;
}
function closeModal() {
  const s = $('.scrim:not(.out)'); if (!s) return;
  s.classList.add('out'); s._prev?.focus?.(); setTimeout(() => s.remove(), 160);
}
ACT.closeModal = closeModal;
function popover(anchor, html) {
  const old = $('.pop'); if (old) { old.remove(); if (old._a === anchor) return null; }
  const p = document.createElement('div'), r = anchor.getBoundingClientRect(), up = r.top > innerHeight / 2;
  const left = r.right < 372; // near the left edge the popover hangs to the right of its button instead
  p.className = 'pop'; p.innerHTML = html; p._a = anchor;
  if (left) p.style.left = Math.max(12, r.left) + 'px'; else p.style.right = Math.max(12, innerWidth - r.right) + 'px';
  p.style[up ? 'bottom' : 'top'] = (up ? innerHeight - r.top : r.bottom) + 10 + 'px';
  p.style.transformOrigin = (up ? 'bottom ' : 'top ') + (left ? 'left' : 'right');
  layer().append(p); return p;
}
document.addEventListener('pointerdown', e => { const p = $('.pop'); if (p && !p.contains(e.target) && !p._a.contains(e.target)) p.remove(); });
function celebrate(e, title, sub = '') {
  $('.cele')?.remove();
  const c = document.createElement('div');
  c.className = 'cele'; c.innerHTML = `<div><span class="e">${emo(e)}</span><b>${esc(title)}</b><span class="muted">${esc(sub)}</span></div>`;
  layer().append(c); sfx.win(); confetti(); setTimeout(() => c.remove(), 2400);
}
// Particles fly on arcs: launch velocity up and out, then gravity takes over.
function confetti(x = innerWidth / 2, y = innerHeight / 2.6, n = 44) {
  if (reduced()) return;
  const cols = ['#d6f24e', '#ff7a45', '#5b9dff', '#2fbf71', '#ff9dbd', '#f7e7a6'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 180;
    p.className = 'confetti'; p.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % cols.length]}`;
    layer().append(p);
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx * .6}px,${dy}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: .35 },
      { transform: `translate(${dx}px,${dy + 460}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1200 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
  }
}
function countUp(el, to, ms = 700) {
  if (reduced() || !to) return void (el.textContent = to);
  const t0 = performance.now();
  (function step(t) { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); })(t0);
}
// Downscales a picture onto a canvas (longest side <= max); callers export it as a blob or base64.
async function shrinkImage(file, max = 1600) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return c;
}
// Email through Gmail's compose page in the browser: mailto: links hung on PCs whose mail handler is Chrome's Gmail hook.
const gmailTo = (to, su, body = '') => window.open('https://mail.google.com/mail/?' + new URLSearchParams({ view: 'cm', fs: '1', to, su, body: body.slice(0, 1800) }), '_blank', 'noopener');
const LOC = () => (S?.settings?.lang === 'id' ? 'id-ID' : 'en'); // dates follow Settings › Language
const ago = t => { const m = (Date.now() - t) / 60000; return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; };

// ---------- global interaction feedback ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && ACT[el.dataset.act]) ACT[el.dataset.act](el, e);
});
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn,.icb,.nav,.tile,.qo,.pick button,.pnode');
  if (!b) return;
  sfx.tap();
  if (!b.classList.contains('btn')) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span'), d = Math.max(r.width, r.height) * 2;
  s.className = 'ripple'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(s); setTimeout(() => s.remove(), 600);
});
let mm = 0;
addEventListener('pointermove', e => {
  if (mm) return;
  mm = requestAnimationFrame(() => {
    mm = 0;
    for (const m of $$('.ember')) {
      const r = m.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .6), d = Math.hypot(dx, dy) || 1;
      m.style.setProperty('--px', (dx / d * 2.3).toFixed(2) + 'px'); m.style.setProperty('--py', (dy / d * 2.3).toFixed(2) + 'px');
    }
  });
});

// ---------- study data ----------
function stats() {
  const t = today(), days = new Set([...S.sessions.map(s => s.d), ...S.quizzes.map(q => q.d)]);
  const sum = f => S.sessions.reduce((n, s) => n + (f(s) ? s.m : 0), 0);
  const chapters = S.courses.reduce((n, c) => n + c.ch.filter(x => x.done).length, 0);
  return {
    t, days, streak: L.streak(new Set([...days, ...S.frozen]), t), weeks: L.weekStreak(days, t), todayMin: sum(s => s.d === t), totalMin: sum(() => true),
    lessons: S.lessons.length, reviews: S.reviews, chests: S.chests,
    sessions: S.sessions.length, quizzes: S.quizzes.length, perfect: S.quizzes.some(q => q.score === q.total), stickies: S.boards.reduce((n, b) => n + b.stickies.length, 0),
    notes: S.notes.length, night: S.sessions.some(s => s.h >= 22 || s.h < 4), early: S.sessions.some(s => s.h >= 4 && s.h < 8),
    chapters, coursesDone: S.courses.filter(c => c.ch.length && c.ch.every(x => x.done)).length, level: L.levelOf(S.xp).level,
    tasksDone: S.todo.doneCount, frogs: S.todo.frogs, tours: !!S.tour?.rewarded,
    signedIn: cloud.on(), rank: cloud.on() ? S.cloud?.grank || 0 : 0, // the server sends the worldwide place with every sync
  };
}
// Shop points. Every change is logged so the balance can be explained. ev: the event the server applies with its own rules
// when signed in (cloud.js); its answer replaces S.pts, so the number shown here is a preview until then.
function award(n, why, from, ev) {
  S.pts = Math.max(0, S.pts + n); S.ptsLog.unshift({ t: Date.now(), n, why }); S.ptsLog.length = Math.min(S.ptsLog.length, 40); save();
  const chip = $('#ptsChip'); if (chip) { $('b', chip).textContent = S.pts; replay(chip, 'bump'); }
  if (n > 0 && from) floatText(from, '+' + n);
  if (ev) cloud.push(ev);
}
function floatText(el, text) {
  if (reduced() || !el?.isConnected) return;
  const r = el.getBoundingClientRect(), f = document.createElement('span');
  f.className = 'floatpt'; f.textContent = text; f.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top}px`;
  layer().append(f); setTimeout(() => f.remove(), 1100);
}
function addXp(n, sync = true) {
  const before = L.levelOf(S.xp).level;
  S.xp += n; save();
  if (sync) cloud.push({ k: 'xp', n });
  const lv = L.levelOf(S.xp).level;
  if (lv > before) { celebrate('⭐', 'Level ' + lv, 'Keep the tempo'); notify('You reached level ' + lv, '⭐', true); }
}
// ----- daily quests: three small goals, reset at midnight. Clearing all three pays a chest (XP + a streak freeze). -----
function dayState() {
  const t = today(), p = S.day;
  if (p?.d === t) return p;
  // Ember counts days with no quest claimed and no to-do finished; days the app was never opened count too.
  if (p) S.ember.qmiss = (Object.keys(p.claimed).length || p.task ? 0 : S.ember.qmiss + 1) + Math.max(0, Math.round((L.parseKey(t) - L.parseKey(p.d)) / 864e5) - 1);
  return (S.day = { d: t, reviews: 0, lessons: 0, claimed: {}, tp: 0 });
}
const QUESTS = [
  { id: 'min', e: '⏱️', t: () => `Study ${S.profile.daily} minutes`, p: st => [st.todayMin, S.profile.daily] },
  { id: 'learn', e: '🧩', t: () => 'Finish a lesson or a quiz', p: st => [dayState().lessons + S.quizzes.filter(q => q.d === st.t).length, 1] },
  { id: 'cards', e: '🃏', t: () => 'Review 5 flashcards', p: () => [dayState().reviews, 5] },
];
function checkQuests() {
  if (!S.profile) return;
  const st = stats(), day = dayState();
  for (const q of QUESTS) { const [a, b] = q.p(st); if (a >= b && !day.claimed[q.id]) { day.claimed[q.id] = true; S.ember.qmiss = 0; addXp(15); toast(`Quest done: ${q.t()}. +15 XP`); sfx.ok(); } }
  if (!day.chest && QUESTS.every(q => day.claimed[q.id])) {
    day.chest = true; S.chests++; S.freezes = Math.min(2, S.freezes + 1); addXp(30);
    celebrate('🗝️', 'All quests cleared', '+30 XP and a streak freeze'); notify('All daily quests cleared. +30 XP and a streak freeze.', '🗝️', true);
  }
}
function checkAch() {
  checkQuests();
  const s = stats(); let shown = false;
  for (const a of L.ACH) if (!S.ach[a.id] && a.ok(s) && S.achNo?.[a.id] !== s.t) { // achNo: the server refused it today
    const pts = a.pts || 5; // sign-in and leaderboard medals pay more; the server pays the same (private.medal_pts)
    S.ach[a.id] = Date.now(); notify(`Achievement unlocked: ${a.n}. +${pts} points`, a.e, true); award(pts, 'Achievement: ' + a.n, null, { k: 'medal', m: a.id });
    if (!shown) { celebrate(a.e, a.n, a.d); shown = true; }
  }
  save();
}
function logSession(mins, sub = 'Focus') {
  const a = stats(), goal = S.profile?.daily || 30;
  S.sessions.push({ d: today(), m: mins, h: new Date().getHours(), t: Date.now(), sub });
  addXp(mins * 2, false); cloud.push({ k: 'study', min: mins }); // the server adds the same 2 XP a minute itself
  const b = stats();
  if (b.streak > a.streak) { celebrate('🔥', b.streak + '-day streak', 'You showed up today'); notify(b.streak + '-day streak. Come back tomorrow to keep it.', '🔥', true); }
  if (a.todayMin < goal && b.todayMin >= goal) notify(`Daily goal reached: ${b.todayMin} of ${goal} min`, '🎯');
  checkAch(); emberCheck(); save(); refresh();
}
// Screen time: every 30 s the app is open and in front counts toward today (kept for 120 days).
setInterval(() => {
  if (document.hidden || $('#app').hidden || !S.profile) return;
  const t = today(); S.usage[t] = (S.usage[t] || 0) + 30;
  const ks = Object.keys(S.usage).sort(); if (ks.length > 120) delete S.usage[ks[0]];
  save();
}, 30000);
function barChart(n) {
  const by = {}; for (const s of S.sessions) by[s.d] = (by[s.d] || 0) + s.m;
  const t = today(), keys = Array.from({ length: n }, (_, i) => L.addDays(t, i - n + 1)), max = Math.max(S.profile?.daily || 30, ...keys.map(k => by[k] || 0));
  return `<div class="bars" role="img" aria-label="Minutes studied per day">${keys.map((k, i) => {
    const m = by[k] || 0, d = L.parseKey(k);
    return `<div class="b ${m ? '' : 'zero'} ${k === t ? 'today' : ''}" style="--i:${i}" title="${k}: ${m} min"><em>${m || ''}</em><i style="height:calc((100% - 46px)*${(m / max).toFixed(3)})"></i><span>${n > 7 ? d.getDate() : DOW[(d.getDay() + 6) % 7]}</span></div>`;
  }).join('')}</div>`;
}

// ---------- settings pick cards (used by onboarding and Settings) ----------
// Default follows each UI theme's own palette; Ink, Paper and Rose repaint every UI theme (see the [data-theme] blocks in each sheet).
const THEMES = [['default', 'Default', 'The UI theme’s own colours', ['#cfc6f8', '#ff4f3a', '#d6f24e']], ['dark', 'Ink', 'Dark, easy on late-night eyes', ['#0f1012', '#2e323a', '#d6f24e']], ['light', 'Paper', 'Light, warm and crisp', ['#f3f0e7', '#d6d1c1', '#d6f24e']], ['rose', 'Rose', 'Soft and warm', ['#fbe8ee', '#efc2d0', '#ff9dbd']]];
const NOTE_HOMES = [['local', 'In Tempo', 'Stored on this PC, works offline'], ['obsidian', 'Obsidian vault', 'Reads and writes .md files in your vault folder']];
const pickCards = (k, list) => list.map(([v, b, d, sw]) => `<button type="button" class="${S.settings[k] === v ? 'on' : ''}" aria-pressed="${S.settings[k] === v}" data-act="setPick" data-k="${k}" data-v="${v}">${sw ? `<div class="sw" style="background:${sw[0]}"><i style="background:${sw[1]}"></i><i style="background:${sw[2]}"></i></div>` : ''}<b>${b}</b><span>${d}</span></button>`).join('');
ACT.setPick = el => {
  S.settings[el.dataset.k] = el.dataset.v;
  if (el.dataset.k === 'theme' && S.settings.sunTheme) { S.settings.sunTheme = false; $('[data-act=sunTog]')?.setAttribute('aria-checked', 'false'); } // a picked colour wins over the sun
  save(); applyTheme(); sfx.pick();
  for (const b of el.parentElement.children) { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }
  el.style.animation = 'pop .4s var(--spring)'; setTimeout(() => (el.style.animation = ''), 420);
};

// ---------- shell + router ----------
let cur = 'home';
const NAV = [['Study', [['home', 'Home', 'home'], ['todo', 'To-do', 'todo'], ['learn', 'Learn', 'learn'], ['board', 'Big Archive', 'board'], ['calendar', 'Calendar', 'calendar'], ['notes', 'Notes', 'note'], ['lost', 'Lost & found', 'lost']]],
  ['Practice', [['cards', 'Flashcards', 'cards'], ['quiz', 'Quiz', 'quiz'], ['experiment', 'Experiment', 'flask'], ['tutor', 'AI Tutor', 'spark'], ['progress', 'Progress', 'chart'], ['leaderboard', 'Leaderboard', 'trophy']]],
  ['Unwind', [['music', 'Music', 'music'], ['break', 'Break room', 'cup'], ['shop', 'Shop', 'bag']]], ['App', [['profile', 'Profile', 'user'], ['settings', 'Settings', 'sliders']]]];
const pageName = id => NAV.flatMap(([, items]) => items).find(x => x[0] === id)?.[1] || 'Tempo';
// Tabs a plan unlocks: Experiment shows only on the Scholar plan (cloud.js reads the plan from Tempo's server).
const shown = id => id !== 'experiment' || cloud.plan() === 'scholar';
const shownNav = () => NAV.map(([h, items]) => [h, items.filter(([id]) => shown(id))]);

// ---------- window frame (desktop app): a title bar painted in the theme's colours; full screen (F11) hides it ----------
const frame = window.tempoApp?.win;
if (frame) {
  const root = document.documentElement, bar = $('#tbar');
  root.classList.add('tbar'); bar.hidden = false; $('.tb-logo', bar).innerHTML = ember(20, 0);
  const hex = c => '#' + (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(n => Math.round(+n).toString(16).padStart(2, '0')).join('');
  let last = '';
  // The Windows caption buttons are drawn by the OS; they get the bar's colours whenever the theme or UI changes.
  const paint = () => { const cs = getComputedStyle(bar), bg = hex(cs.backgroundColor), fg = hex(cs.color); if (bg + fg !== last) { last = bg + fg; frame.theme(bg, fg).catch(() => {}); } };
  new MutationObserver(() => setTimeout(paint, 30)).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-ui'] });
  frame.onFull(on => root.classList.toggle('fs', on));
  frame.full(false, !!S.settings.fsBorder).then(on => root.classList.toggle('fs', on)).catch(() => {});
  // F11 is caught in the main process; this catches it when the page gets the key first.
  addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); frame.full(true); } });
  paint();
}
function chrome() {
  const st = stats(), lv = L.levelOf(S.xp), name = S.profile?.name || 'You', unread = S.notifs.filter(n => !n.read).length;
  const cnt = { cards: S.cards.filter(c => c.due <= st.t).length, todo: S.tasks.filter(x => !x.done && x.due && x.due <= st.t).length, lost: S.lost.filter(x => !x.done).length }, locked = S.todo.lock;
  const extra = id => (cnt[id] ? `<span class="cnt">${cnt[id]}</span>` : id === 'break' && locked ? `<span class="cnt lockc" title="Ember locked the break room">${icon('lock', 13, 2.2)}</span>` : '');
  // Labels sit in .lbl so the sidebar can collapse to icons; title keeps the name on hover.
  $('#side').innerHTML = `<div class="logo">${ember(34)}<span class="lbl">Tempo</span><button class="icb sidetog" data-act="navMini" aria-label="${S.settings.navMini ? 'Expand' : 'Collapse'} sidebar" title="${S.settings.navMini ? 'Expand' : 'Collapse'} sidebar">${icon('panel', 18)}</button></div><nav aria-label="Main" style="display:contents">` + shownNav().map(([h, items]) => `<div class="nav-h">${h}</div>` + items.map(([id, label, ic]) =>
    `<button class="nav ${cur === id ? 'on' : ''}" ${cur === id ? 'aria-current="page"' : ''} data-act="go" data-p="${id}" title="${label}" aria-label="${label}${cnt[id] ? `, ${cnt[id]} ${id === 'lost' ? 'open' : 'due'}` : id === 'break' && locked ? ', locked' : ''}">${icon(ic)}<span class="lbl">${label}</span>${extra(id)}</button>`).join('')).join('')
    + `</nav><button class="side-promo" data-act="go" data-p="break"><b>Need a breather?</b><span>Chess, sudoku and a quiet clock are one click away.</span></button>
    <button class="me ${cur === 'profile' ? 'on' : ''}" data-act="go" data-p="profile" title="Your profile"><span class="ava">${avaHTML(name)}</span><span class="grow"><b>${esc(name)}</b><br><small class="muted">${user ? esc(user) : 'No account · log in'}</small></span></button>`;
  const tidy = !!S.settings.tidy[cur], hasAux = !!$('#page .aux');
  $('#top').innerHTML = `<button class="search" data-act="palette" aria-label="Search or jump to">${icon('search', 18)}<span class="lbl2">Search or jump to…</span><kbd>Ctrl K</kbd></button><span class="right"></span>
    <button class="btn sm ghost" data-act="capture" title="Quick capture (C)" aria-label="Quick capture">${icon('plus', 15)}<span class="lbl2">Capture</span></button>
    <button class="tagc" data-act="go" data-p="progress" title="Day streak · ${S.freezes} freeze${S.freezes === 1 ? '' : 's'} in reserve" aria-label="${st.streak} day streak, ${S.freezes} streak freezes"><span class="flame">${emo('🔥')}</span>${st.streak}<span aria-hidden="true" style="opacity:.6">${emo('🧊')}${S.freezes}</span></button>
    <button class="tagc" data-act="go" data-p="progress" title="${lv.into} / ${lv.span} XP" aria-label="Level ${lv.level}">LV ${lv.level}</button>
    <button class="tagc ${cloud.on() && !cloud.online() ? 'offsync' : ''}" id="ptsChip" data-act="go" data-p="shop" title="${cloud.on() ? (cloud.online() ? 'Points for the shop · synced with Tempo’s server' : 'Offline · points sync when you reconnect') : 'Points for the shop'}" aria-label="${S.pts} points${cloud.on() && !cloud.online() ? ', offline, will sync later' : ''}">${emo('🪙')}<b>${S.pts}</b></button>
    ${hasAux ? `<button class="icb ${tidy ? 'on' : ''}" data-act="tidy" aria-pressed="${tidy}" title="${tidy ? 'Show' : 'Hide'} side panels on this page" aria-label="Hide side panels on this page">${icon(tidy ? 'eyeoff' : 'eye')}</button>` : ''}
    <button class="icb" data-act="lowBattery" title="Low battery mode: 5 minutes, zero brainpower" aria-label="Low battery mode">${icon('battery')}</button>
    <button class="icb" data-act="focused" title="Focused mode (F)" aria-label="Focused mode">${icon('focus')}</button>
    <button class="icb" data-act="notifs" aria-label="Notifications, ${unread} unread">${icon('bell')}${unread ? `<span class="badge">${unread}</span>` : ''}</button>`;
  window.dockPaint?.(); // the Android phone dock (js/android.js) mirrors the sidebar
  edgeTabs();
}
function go(id, arg) {
  if (!PAGES[id] || !shown(id)) id = 'home';
  PAGES[cur]?.leave?.(); cur = id; $('.pop')?.remove();
  const pg = $('#page');
  pg.className = PAGES[id].flush ? 'flush' : ''; pg.innerHTML = ''; pg.scrollTop = 0;
  pg.classList.toggle('tidy', !!S.settings.tidy[id]);
  PAGES[id].render(pg, arg);
  void pg.offsetWidth; pg.classList.add('enter');
  chrome(); history.replaceState(null, '', '#' + id);
  $('#tbT').textContent = pageName(id);
  window.tourAuto?.(id); // first visit of a tab: its tutorial (tour.js)
}
const refresh = () => { if ($('#app').hidden) return; ['home', 'progress', 'calendar', 'todo'].includes(cur) ? go(cur) : chrome(); };
// Declutter: "tidy" hides a page's side panels (marked .aux) and is remembered per page; focused mode hides all chrome for this session.
ACT.tidy = () => { const on = S.settings.tidy[cur] = !S.settings.tidy[cur]; save(); $('#page').classList.toggle('tidy', on); sfx.whoosh(); chrome(); };
ACT.navMini = () => { S.settings.navMini = !S.settings.navMini; save(); $('#app').classList.toggle('mini', S.settings.navMini); sfx.whoosh(); chrome(); };
// Hide the sidebar or the music bar: it slides away and the page grows to fill the screen; a little tab on its edge brings it back.
// The tabs are absolutely placed grid children of #app, so they ride the sidebar's column as it shrinks (app.css, "edge tabs").
function edgeTabs() {
  const app = $('#app'); if (ANDROID || app.hidden) return;
  if (!$('#sideTab')) app.insertAdjacentHTML('beforeend', `<button type="button" class="edge-tab" id="sideTab" data-act="sideOff">${icon('chevR', 15, 2.6)}</button><button type="button" class="edge-tab" id="dockTab" data-act="dockOff">${icon('chevR', 15, 2.6)}</button>`);
  const s = !!S.settings.sideOff, d = !!S.settings.dockOff;
  app.classList.toggle('side-off', s); app.classList.toggle('dock-off', d);
  if (S.settings.sw) app.style.setProperty('--sw', S.settings.sw + 'px');
  for (const [el, off, what] of [[$('#sideTab'), s, 'sidebar'], [$('#dockTab'), d, 'music bar']]) { const l = (off ? 'Show the ' : 'Hide the ') + what; el.setAttribute('aria-label', l); el.title = l; el.setAttribute('aria-expanded', String(!off)); }
}
function slideOff(k) {
  const app = $('#app'), w = $('#side').offsetWidth;
  if (k === 'sideOff' && !S.settings.sideOff && w) { S.settings.sw = w; app.style.setProperty('--sw', w + 'px'); } // the sidebar keeps its width while it slides
  app.classList.add('sliding'); clearTimeout(app._sl); app._sl = setTimeout(() => app.classList.remove('sliding'), 500);
  S.settings[k] = !S.settings[k]; save(); sfx.whoosh(); edgeTabs();
  if (cur === 'experiment' || cur === 'board') setTimeout(() => dispatchEvent(new Event('resize')), 470); // canvases re-measure once the page has grown
}
ACT.sideOff = () => slideOff('sideOff'); ACT.dockOff = () => slideOff('dockOff');
ACT.focused = () => {
  const app = $('#app'), on = !app.classList.contains('focused');
  app.classList.toggle('focused', on); sfx.whoosh();
  $('.fexit')?.remove();
  if (on) {
    const b = Object.assign(document.createElement('button'), { className: 'fexit', innerHTML: `${icon('focus', 16)} Exit focused mode <kbd>Esc</kbd>` });
    b.onclick = ACT.focused; layer().append(b);
  }
};
ACT.go = el => go(el.dataset.p);
ACT.account = () => (user ? go('settings') : openAuth());
ACT.notifs = el => {
  const p = popover(el, `<div class="row" style="margin-bottom:8px"><h3>Notifications</h3></div>` + (S.notifs.length ? S.notifs.map(n =>
    `<div class="ntf ${n.read ? '' : 'new'}"><span style="font-size:20px">${emo(n.e)}</span><div>${esc(n.text)}<small>${ago(n.t)}</small></div></div>`).join('') : `<div class="empty">${ember(48)}<br>All quiet. Study a little and I will have news.</div>`));
  if (!p) return;
  S.notifs.forEach(n => (n.read = true)); save(); $('.badge', el)?.remove();
};
