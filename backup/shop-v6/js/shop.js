// Shop: the catalogue of things bought with to-do points (UI themes, break-room games, cursors, desktop buddies,
// avatars and profile backgrounds), what the user owns and wears, and the shop page itself.
// Everything is drawn from theme tokens and the shared primitives (.card, .btn, .chip, .inp) so the shop looks native in every UI theme.
'use strict';
// type: ui | game | cursor | buddy (desktop) | mate (in-app companion) | avatar | frame (avatar frame) | pfbg. badge: '' | 'new' | 'popular'.
const SHOP_ITEMS = [
  { id: 'graphite', type: 'ui', name: 'Graphite Studio', price: 120, badge: 'popular', d: 'A charcoal command desk with pastel stat tiles that tilt toward your pointer.' },
  { id: 'forge', type: 'ui', name: 'Ember Forge', price: 140, badge: 'new', d: 'Smoked glass over a slow orange glow. Sparks rise while you work.' },
  { id: 'summit', type: 'ui', name: 'Twilight Summit', price: 130, badge: '', d: 'Dusky violet, lit outlines and a soft moon that drifts after you.' },
  { id: 'lime', type: 'ui', name: 'Lime Pulse', price: 120, badge: 'new', d: 'Black panels, lime highlights and colour bubbles you can pop.' },
  { id: 'game-pairs', type: 'game', name: 'Pairs', price: 60, badge: '', d: 'Flip cards, find matching pairs. Fewer flips, better score.' },
  { id: 'game-noodle', type: 'game', name: 'Noodle', price: 70, badge: 'popular', d: 'Steer a hungry noodle around the grid. Do not bite your tail.' },
  { id: 'game-type', type: 'game', name: 'Typing Sprint', price: 80, badge: 'new', d: 'Type your own flashcard terms against the clock.' },
  { id: 'game-maze', type: 'game', name: 'Focus Maze', price: 90, badge: 'new', d: 'Eat every idea in a fresh maze each round while phones, bells and TVs chase you. Grab a coffee to chase them back.' },
  { id: 'game-tennis', type: 'game', name: 'Table Tennis', price: 80, badge: 'new', d: 'First to 11 against a bot. Angle the ball off your bat and add spin by moving as you hit.' },
  { id: 'cur-bunny', type: 'cursor', name: 'Sleepy Bunny', price: 50, badge: 'popular', d: 'A cloud-soft bunny that naps on your pointer and wakes up on anything clickable.' },
  { id: 'cur-quest', type: 'cursor', name: 'Pixel Quest', price: 50, badge: '', d: 'A pixel blade that swaps to a potion when you hover something clickable.' },
  { id: 'cur-comet', type: 'cursor', name: 'Comet Core', price: 60, badge: 'new', d: 'An energy orb with a sparkling tail, and a crystal cube on links.' },
  { id: 'cur-flame', type: 'cursor', name: 'Hot Pointer', price: 40, badge: '', d: 'A blazing pointer that throws sparks when you click. Ember approves.' },
  { id: 'cur-hamster', type: 'cursor', name: 'Lolly Hamster', price: 40, badge: '', d: 'A round hamster that grabs a lollipop on links.' },
  { id: 'buddy-pink', type: 'buddy', name: 'Bocchi', price: 150, badge: 'new', d: 'A tiny study buddy who walks along your taskbar, chats, naps, and cheers your focus blocks. Pick her up and toss her.' },
  { id: 'buddy-ember', type: 'buddy', name: 'Pocket Ember', price: 90, badge: '', d: 'Ember leaves the app and hops around your desktop. Same temper.' },
  { id: 'buddy-jiren', type: 'buddy', name: 'Jiren', price: 180, badge: 'new', d: 'A wall of muscle that flexes on your taskbar. Wobbles when he walks, powers up when you finish a focus block, and does not enjoy being thrown.' },
  { id: 'mate-capri', type: 'mate', name: 'Capri', price: 220, badge: 'new', d: 'A glitchy Night City girl who moves into Tempo. She walks the player bar, perches on your timer while you focus, quizzes you on your own cards, keeps a diary and hands out stickers. Talks English and Indonesian, and gets chattier with Tempo’s AI connected (Claude Sonnet, then Gemini, then ChatGPT). Never gets access to your PC.' },
  { id: 'cur-capri', type: 'cursor', name: 'Night City', price: 60, badge: 'new', d: 'Capri’s own glitch-cut pointer. Her brain chip shows up over anything clickable.' },
  { id: 'ava-capri', type: 'avatar', name: 'Capri', price: 45, badge: 'new', d: 'A profile picture of Capri mid-grin.' },
  { id: 'fr-chubby', type: 'frame', name: 'Chubby Hug', price: 40, badge: 'popular', d: 'A round yellow buddy hugs your avatar.' },
  { id: 'fr-adventure', type: 'frame', name: 'Adventure Hat', price: 45, badge: '', d: 'A white bear-ear hat and a blue collar for your avatar.' },
  { id: 'fr-golden', type: 'frame', name: 'Golden Pup', price: 45, badge: '', d: 'A stretchy golden dog wraps around your avatar.' },
  { id: 'fr-starpath', type: 'frame', name: 'Star Path', price: 50, badge: '', d: 'A glowing checkered ring with shooting stars.' },
  { id: 'fr-rainbow', type: 'frame', name: 'Rainbow Run', price: 35, badge: '', d: 'A rainbow ring with a pixel cat racing around it.' },
  { id: 'fr-chiikawa', type: 'frame', name: 'Chiikawa Ring', price: 35, badge: 'new', d: 'A pink ring with a small round friend at the bottom.' },
  { id: 'fr-hachiware', type: 'frame', name: 'Hachiware Ring', price: 35, badge: '', d: 'A blue ring with a cheerful cat at the bottom.' },
  { id: 'fr-usagi', type: 'frame', name: 'Usagi Ring', price: 35, badge: '', d: 'A yellow ring with a bunny at the bottom.' },
  { id: 'fr-momonga', type: 'frame', name: 'Momonga Ring', price: 35, badge: '', d: 'A light-blue ring with a flying squirrel at the bottom.' },
  { id: 'fr-rakko', type: 'frame', name: 'Rakko Ring', price: 35, badge: '', d: 'A peach ring with a sea otter at the bottom.' },
  { id: 'fr-berry', type: 'frame', name: 'Strawberry Suit', price: 55, badge: 'popular', d: 'Your avatar peeks out of a strawberry with little legs.' },
  { id: 'fr-cyber', type: 'frame', name: 'Cyber Collar', price: 60, badge: 'new', d: 'Spiky hair and a neon collar over your avatar.' },
  { id: 'fr-twintail', type: 'frame', name: 'Twin-Tail Rig', price: 60, badge: '', d: 'Mint twin tails with headset speakers.' },
  { id: 'fr-neonbob', type: 'frame', name: 'Neon Bob', price: 55, badge: '', d: 'A pastel neon bob haircut over your avatar.' },
  { id: 'fr-sketch', type: 'frame', name: 'Sketch Hair', price: 40, badge: '', d: 'Messy pencil-drawn hair for your avatar.' },
  { id: 'ava-cat', type: 'avatar', name: 'Night Cat', price: 30, badge: '', d: 'A profile picture for late-night studiers.' },
  { id: 'ava-frog', type: 'avatar', name: 'Frog Eater', price: 30, badge: 'popular', d: 'A profile picture for people who do the hard task first.' },
  { id: 'ava-ghost', type: 'avatar', name: 'Study Ghost', price: 35, badge: '', d: 'A profile picture. Boo, homework.' },
  { id: 'ava-bot', type: 'avatar', name: 'Beep Bot', price: 35, badge: '', d: 'A profile picture with a blinking screen face.' },
  { id: 'ava-fox', type: 'avatar', name: 'Ginger Fox', price: 40, badge: 'new', d: 'A profile picture. Quick and clever.' },
  { id: 'ava-ember', type: 'avatar', name: 'Ember', price: 25, badge: '', d: 'A profile picture of the flame itself. Its eyes follow you.' },
  { id: 'pb-sakura', type: 'pfbg', name: 'Sakura Drift', price: 60, badge: 'popular', d: 'A profile background with falling petals.' },
  { id: 'pb-rain', type: 'pfbg', name: 'Rainy Window', price: 60, badge: '', d: 'A profile background. Rain runs down the glass.' },
  { id: 'pb-aurora', type: 'pfbg', name: 'Aurora', price: 70, badge: 'new', d: 'A profile background with slow northern lights.' },
  { id: 'pb-synth', type: 'pfbg', name: 'Night Drive', price: 70, badge: '', d: 'A profile background. A neon grid rolls toward the sun.' },
  { id: 'pb-stars', type: 'pfbg', name: 'Shooting Stars', price: 50, badge: '', d: 'A profile background with the odd shooting star.' },
];
const FREE_UI = new Set(['original', 'dev1', 'dev2', 'dev2c']);
const shopItem = id => SHOP_ITEMS.find(i => i.id === id);
const shopPrice = id => shopItem(id)?.price ?? 0;
// Free themes and anything bought (or everything, while the developer panel's unlock-all is on). Unknown ids are not owned.
const owns = id => FREE_UI.has(id) || !!S.owned?.[id] || (!!S.dev?.all && !!shopItem(id));
// The slot in S.look each wearable type fills.
const SLOT = { cursor: 'cursor', buddy: 'buddy', mate: 'mate', avatar: 'avatar', frame: 'frame', pfbg: 'pfbg' };
const worn = slot => { const id = S.look?.[slot]; return id && owns(id) ? id : ''; };
// Opens the shop on one item (locked theme cards, locked games, the profile locker).
ACT.shopOpen = el => { closeModal(); $('.pop')?.remove(); go('shop', { item: el.dataset.id }); };

// ---------- avatars (drawn, so they stay crisp at every size) ----------
const AVATARS = {
  'ava-cat': ['#2c2f63', '<path d="M14 50V24l7-12 8 9h6l8-9 7 12v26z" fill="#1d1b2b"/><path d="M14 44q18 10 36 0v8H14z" fill="#1d1b2b"/><ellipse cx="25" cy="33" rx="4.6" ry="5" fill="#ffd84d"/><ellipse cx="39" cy="33" rx="4.6" ry="5" fill="#ffd84d"/><ellipse class="av-blink" cx="25" cy="33" rx="1.5" ry="4" fill="#1d1b2b"/><ellipse class="av-blink" cx="39" cy="33" rx="1.5" ry="4" fill="#1d1b2b"/><path d="M30 40l2 1.6 2-1.6" stroke="#ff9db8" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="50" cy="13" r="5" fill="#fff4c2"/><circle cx="52.5" cy="11.5" r="4.2" fill="#2c2f63"/>'],
  'ava-frog': ['#cdeea0', '<ellipse cx="32" cy="42" rx="22" ry="15" fill="#5cbf55"/><circle cx="21" cy="25" r="9" fill="#5cbf55"/><circle cx="43" cy="25" r="9" fill="#5cbf55"/><circle cx="21" cy="25" r="5.4" fill="#fff"/><circle cx="43" cy="25" r="5.4" fill="#fff"/><circle class="av-look" cx="22" cy="26" r="2.8" fill="#1b2a14"/><circle class="av-look" cx="44" cy="26" r="2.8" fill="#1b2a14"/><path d="M20 43q12 9 24 0" stroke="#1b2a14" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="15" cy="41" rx="3.6" ry="2.2" fill="#ff9db8"/><ellipse cx="49" cy="41" rx="3.6" ry="2.2" fill="#ff9db8"/>'],
  'ava-ghost': ['#cfc4ff', '<path class="av-float" d="M16 54V30a16 16 0 0 1 32 0v24l-5.3-4-5.4 4-5.3-4-5.3 4-5.4-4z" fill="#fff"/><g class="av-float"><circle cx="26" cy="31" r="3" fill="#2a2440"/><circle cx="38" cy="31" r="3" fill="#2a2440"/><ellipse cx="32" cy="39" rx="3" ry="3.6" fill="#2a2440"/><ellipse cx="21" cy="37" rx="3" ry="1.8" fill="#ffb3c7"/><ellipse cx="43" cy="37" rx="3" ry="1.8" fill="#ffb3c7"/></g>'],
  'ava-bot': ['#9fe6dc', '<path d="M32 8v8" stroke="#2a3a48" stroke-width="2.6" stroke-linecap="round"/><circle class="av-ping" cx="32" cy="8" r="3.4" fill="#ff5d7a"/><rect x="12" y="16" width="40" height="34" rx="11" fill="#e9eef3" stroke="#2a3a48" stroke-width="2.6"/><rect x="18" y="23" width="28" height="18" rx="6" fill="#1f2a38"/><rect class="av-blink" x="23" y="28" width="5" height="6" rx="2" fill="#7dffb2"/><rect class="av-blink" x="36" y="28" width="5" height="6" rx="2" fill="#7dffb2"/><path d="M28 37.5h8" stroke="#7dffb2" stroke-width="2" stroke-linecap="round"/><rect x="6" y="28" width="6" height="10" rx="3" fill="#2a3a48"/><rect x="52" y="28" width="6" height="10" rx="3" fill="#2a3a48"/>'],
  'ava-fox': ['#ffe7c4', '<path d="M10 14l14 12h16l14-12-3 26-19 14-19-14z" fill="#ff8a3d"/><path d="M12 17l8 7-6 4zM52 17l-8 7 6 4z" fill="#3a2016"/><path d="M13 38l19 16 19-16-8-4-11 8-11-8z" fill="#fff"/><circle cx="24" cy="33" r="2.8" fill="#2b1810"/><circle cx="40" cy="33" r="2.8" fill="#2b1810"/><path d="M29 43h6l-3 3z" fill="#2b1810"/>'],
};
// The user's avatar: a bought picture, else their initial.
const avaArt = id => (id === 'ava-ember' ? `<span class="av av-ember">${ember(40, 0)}</span>` : id === 'ava-capri' ? '<img class="av av-pic" src="assets/capri/face.webp" alt="">'
  : `<svg class="av" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${AVATARS[id][0]}"/>${AVATARS[id][1]}</svg>`);
// Avatar frames sit around (or, for hair, on top of) the avatar: [size as a multiple of the avatar, hole centre x, y] from tools/build_frames.py.
const FRAMES = { 'fr-chubby': [1.462, .5, .507], 'fr-cyber': [2, .5, .5], 'fr-adventure': [1.443, .496, .497], 'fr-sketch': [1.923, .5, .56], 'fr-golden': [1.418, .5, .492], 'fr-neonbob': [2, .5, .5],
  'fr-twintail': [2, .5, .5], 'fr-hachiware': [1.227, .499, .515], 'fr-rakko': [1.263, .499, .524], 'fr-starpath': [1.323, .499, .499], 'fr-rainbow': [1.109, .503, .496], 'fr-momonga': [1.12, .499, .576],
  'fr-usagi': [1.258, .499, .528], 'fr-chiikawa': [1.143, .499, .585], 'fr-berry': [2.093, .461, .542] };
const frameArt = id => { const f = FRAMES[id]; return f ? `<img class="ava-fr" src="assets/frames/${id}.webp" alt="" style="--fs:${f[0]};--ox:${f[1]};--oy:${f[2]}">` : ''; };
const avaHTML = (name = S.profile?.name || '?', fr = worn('frame')) => { const id = worn('avatar'), a = id ? avaArt(id) : esc((name || '?')[0].toUpperCase()); return fr ? `<span class="av-in">${a}</span>${frameArt(fr)}` : a; };
// Desk buddies: which look the desktop window uses, and the still picture the shop and locker show.
const buddySkin = id => ({ 'buddy-ember': 'ember', 'buddy-jiren': 'jiren' })[id] || 'pink';
const buddyPic = id => (id === 'buddy-jiren' ? 'assets/buddy/jiren/stand.webp' : 'assets/buddy/idle.png');

// ---------- profile backgrounds: a CSS scene plus a few generated particles ----------
function pfbgFX(id, n = 1) {
  const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  if (id === 'pb-sakura') return Array.from({ length: 14 * n }, () => `<i style="left:${r(-5, 100)}%;--d:${r(5, 10)}s;--w:${r(0, 9)}s;--s:${r(.6, 1.2)};--x:${r(20, 90)}px"></i>`).join('');
  if (id === 'pb-rain') return Array.from({ length: 34 * n }, () => `<i style="left:${r(0, 100)}%;--d:${r(.5, .95)}s;--w:${r(0, 2)}s;--h:${r(10, 26)}px"></i>`).join('') + '<b></b><b></b><b></b>';
  if (id === 'pb-aurora') return '<i></i><i></i><i></i>';
  if (id === 'pb-synth') return '<i class="sun"></i><i class="grid"></i>';
  if (id === 'pb-stars') return Array.from({ length: 40 * n }, () => `<i style="left:${r(0, 100)}%;top:${r(0, 100)}%;--d:${r(1.5, 4)}s;--w:${r(0, 3)}s;--s:${r(1, 2.4)}px"></i>`).join('') + '<b></b><b class="b2"></b>';
  return '';
}
const pfbgHTML = id => `<span class="pfbg ${id}" aria-hidden="true">${pfbgFX(id)}</span>`;

// ---------- equip ----------
function equip(it, on = true) {
  if (it.type === 'ui') return setUI(it.id);
  if (it.type === 'game') return go('break');
  S.look[SLOT[it.type]] = on ? it.id : ''; save(); sfx.pick();
  if (it.type === 'cursor') window.cursorApply?.();
  if (it.type === 'buddy') window.buddyApply?.();
  if (it.type === 'mate') window.capriApply?.();
  if (it.type === 'avatar' || it.type === 'pfbg' || it.type === 'frame') { chrome(); if (cur === 'profile') go('profile'); }
  toast(on ? `${it.name} is on.` : `${it.name} is off.`);
}
const isOn = it => (it.type === 'ui' ? (S.settings.ui || 'original') === it.id : it.type === 'game' ? false : worn(SLOT[it.type]) === it.id);

(() => {
  const TABS = [['featured', 'Featured', 'spark'], ['ui', 'UI themes', 'palette'], ['game', 'Games', 'cup'], ['cursor', 'Cursors', 'hand'], ['buddy', 'Companions', 'user'], ['avatar', 'Avatars', 'image'], ['frame', 'Frames', 'medal'], ['pfbg', 'Backgrounds', 'layout'], ['owned', 'Owned', 'check']];
  const TYPE = { ui: 'UI theme', game: 'Break-room game', cursor: 'Cursor', buddy: 'Desktop companion', mate: 'In-app companion', avatar: 'Profile picture', frame: 'Avatar frame', pfbg: 'Profile background' };
  const SORTS = [['featured', 'Featured first'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['name', 'Name']];
  const FILTERS = [['all', 'Everything'], ['afford', 'I can afford'], ['new', 'Not owned yet'], ['own', 'Owned']];
  const GIFT = 150;
  let tab = 'featured', q = '', filt = 'all', sort = 'featured', trying = '';

  // ----- card art -----
  const swatch = id => (typeof UIS !== 'undefined' && UIS.find(u => u[0] === id)?.[3]) || ['#222', '#444', '#888'];
  function uiArt(id) {
    const [a, b, c] = swatch(id);
    return `<div class="mu mu-${id}" style="--a:${a};--b:${b};--c:${c}" aria-hidden="true"><i class="mu-s"></i><i class="mu-h"></i><i class="mu-t"></i><i class="mu-t"></i><i class="mu-t"></i><i class="mu-x"></i><i class="mu-x"></i><i class="mu-o"></i></div>`;
  }
  const GAME_ART = {
    'game-pairs': '<div class="ga-pairs" aria-hidden="true"><i>🦊</i><i class="back"></i><i>🦊</i></div>',
    'game-noodle': '<svg class="ga-noodle" viewBox="0 0 160 90" aria-hidden="true"><path d="M20 70h40V30h50v28h30" pathLength="100"/><circle cx="140" cy="58" r="6"/><text x="120" y="30">🍎</text></svg>',
    'game-maze': '<svg class="ga-maze" viewBox="0 0 160 90" aria-hidden="true"><path d="M14 12h132v66H14zM38 12v30M62 34v44M86 12v34h24M110 58h24M38 58h0" pathLength="100"/><g class="ga-dots"><circle cx="26" cy="24" r="2.5"/><circle cx="26" cy="40" r="2.5"/><circle cx="26" cy="56" r="2.5"/><circle cx="50" cy="66" r="2.5"/><circle cx="74" cy="66" r="2.5"/><circle cx="98" cy="66" r="2.5"/></g><text x="114" y="34">📱</text><text x="16" y="74">🔥</text></svg>',
    'game-tennis': '<svg class="ga-tt" viewBox="0 0 160 90" aria-hidden="true"><rect x="14" y="14" width="132" height="62" rx="6"/><path d="M80 14v62M14 45h132"/><rect class="b1" x="22" y="30" width="6" height="22" rx="3"/><rect class="b2" x="132" y="40" width="6" height="22" rx="3"/><circle cx="58" cy="36" r="4"/></svg>',
    'game-type': '<div class="ga-type" aria-hidden="true"><kbd>W</kbd><kbd>P</kbd><kbd>M</kbd><span>72</span></div>',
  };
  function art(it, big) {
    if (it.type === 'ui') return uiArt(it.id);
    if (it.type === 'game') return GAME_ART[it.id];
    if (it.type === 'cursor') return `<div class="ca" aria-hidden="true"><span>${cursorArt(it.id, 'ptr')}</span><span>${cursorArt(it.id, 'lnk')}</span></div>`;
    if (it.type === 'buddy') return it.id === 'buddy-ember' ? `<div class="ba ba-ember" aria-hidden="true">${ember(big ? 96 : 70, 0)}<i class="ba-floor"></i></div>` : `<div class="ba ${it.id === 'buddy-jiren' ? 'ba-jiren' : ''}" aria-hidden="true"><img src="${buddyPic(it.id)}" alt=""><i class="ba-floor"></i></div>`;
    if (it.type === 'mate') return '<div class="ca-capri" aria-hidden="true"><img src="assets/capri/capri.webp" alt=""></div>';
    if (it.type === 'avatar') return `<div class="aa" aria-hidden="true">${avaArt(it.id)}</div>`;
    if (it.type === 'frame') return `<div class="aa fa" aria-hidden="true"><span class="ava">${avaHTML(S.profile?.name, it.id)}</span></div>`;
    return pfbgHTML(it.id);
  }

  // ----- list -----
  function list() {
    const needle = q.trim().toLowerCase();
    let xs = SHOP_ITEMS.filter(it => (tab === 'featured' ? true : tab === 'owned' ? owns(it.id) : it.type === tab || (tab === 'buddy' && it.type === 'mate')));
    if (needle) xs = xs.filter(it => (it.name + ' ' + TYPE[it.type] + ' ' + it.d).toLowerCase().includes(needle));
    if (filt === 'afford') xs = xs.filter(it => !owns(it.id) && it.price <= S.pts); else if (filt === 'new') xs = xs.filter(it => !owns(it.id)); else if (filt === 'own') xs = xs.filter(it => owns(it.id));
    const rank = it => (it.badge === 'new' ? 0 : it.badge === 'popular' ? 1 : 2);
    if (sort === 'low') xs.sort((a, b) => a.price - b.price); else if (sort === 'high') xs.sort((a, b) => b.price - a.price); else if (sort === 'name') xs.sort((a, b) => a.name.localeCompare(b.name));
    else if (tab === 'featured') xs.sort((a, b) => rank(a) - rank(b));
    return xs;
  }
  function card(it, i) {
    const own = owns(it.id), on = isOn(it);
    const btn = own ? (it.type === 'game' ? `<button class="btn sm" data-act="shopUse" data-id="${it.id}">Play</button>`
      : on ? `<button class="btn sm ghost" ${it.type === 'ui' ? 'disabled' : `data-act="shopUse" data-id="${it.id}" data-off="1"`} aria-label="${esc(it.name)} is in use${it.type === 'ui' ? '' : '. Take it off'}">${icon('check', 14, 2.4)} In use</button>`
      : `<button class="btn sm" data-act="shopUse" data-id="${it.id}">Use</button>`)
      : `<button class="btn sm" data-act="shopBuy" data-id="${it.id}" aria-label="Get ${esc(it.name)} for ${it.price} points">Get</button>`;
    return `<article class="card shp-card t-${it.type} ${own ? 'own' : ''} ${on ? 'on' : ''}" style="--i:${i}">
      <button class="shp-art" data-act="shopPreview" data-id="${it.id}" aria-label="Preview ${esc(it.name)}">${art(it)}<span class="shp-peek">${icon('eye', 14)} Preview</span>
        ${it.badge && !own ? `<span class="shp-badge ${it.badge}">${it.badge === 'new' ? 'New' : '🔥 Popular'}</span>` : ''}</button>
      <div class="shp-meta"><b>${esc(it.name)}</b><small>${TYPE[it.type]}</small></div>
      <div class="shp-foot">${own ? `<span class="shp-own">${icon('check', 13, 2.6)} Owned</span>` : `<span class="shp-price"><span aria-hidden="true">🪙</span> ${it.price} <small>points</small></span>`}${btn}</div></article>`;
  }
  function grid() {
    const xs = list(), g = $('.shp-grid');
    if (!g) return;
    g.innerHTML = xs.length ? xs.map(card).join('') : `<div class="empty shp-empty">${ember(64)}<p>${tab === 'owned' && !q ? 'Nothing bought yet. Finish a few to-dos, then come back.' : 'Nothing matches. Try another word or filter.'}</p></div>`;
    $('#shpCount').textContent = `${xs.length} item${xs.length === 1 ? '' : 's'}`;
  }

  // ----- the hero: a little study desk that picks up the theme's colours -----
  const HERO = `<svg class="shp-scene" viewBox="0 0 360 170" aria-hidden="true">
    <rect class="sc-win" x="186" y="14" width="112" height="78" rx="10"/><path class="sc-bar" d="M242 14v78M186 53h112"/><circle class="sc-moon" cx="272" cy="34" r="9"/>
    <g class="sc-stars"><circle cx="206" cy="28" r="1.6"/><circle cx="226" cy="40" r="1.2"/><circle cx="286" cy="70" r="1.4"/><circle cx="258" cy="78" r="1"/></g>
    <path class="sc-desk" d="M20 128h320v8H20z"/><path class="sc-leg" d="M40 136v30M320 136v30"/>
    <g class="sc-lamp"><path d="M86 128v-48l-22-18"/><path class="sc-shade" d="M50 50l26 4-6 22z"/><path class="sc-glow" d="M64 66L30 128h70z"/></g>
    <g class="sc-books"><rect x="112" y="96" width="14" height="32" rx="2"/><rect x="128" y="102" width="12" height="26" rx="2"/><rect x="142" y="92" width="16" height="36" rx="2"/></g>
    <g class="sc-plant"><path d="M318 128h-22l3-18h16z"/><path class="sc-leaf" d="M307 110c-10-8-14-20-8-28 6 8 9 18 8 28zM307 110c6-10 16-16 24-12-6 8-14 12-24 12z"/></g>
    <g class="sc-cat"><ellipse cx="226" cy="120" rx="30" ry="12"/><circle cx="252" cy="111" r="11"/><path d="M244 103l2-9 6 6M256 101l5-7 2 9"/><path class="sc-tail" d="M198 122c-14 2-18-10-10-14"/><path class="sc-eye" d="M248 112q2 1.5 4 0M255 112q2 1.5 4 0"/></g>
    <g class="sc-z"><text x="266" y="96">z</text><text x="276" y="86">z</text></g></svg>`;

  function render(root, arg) {
    if (!S.shopOpened) { // the grand opening: a one-time gift so there is something to spend on day one
      S.shopOpened = Date.now(); award(GIFT, 'Grand opening gift');
      setTimeout(() => celebrate('🛍️', 'The shop is open', `A welcome gift of ${GIFT} points is in your wallet`), 450);
    }
    if (arg?.item) { const it = shopItem(arg.item); if (it) tab = it.type; }
    root.innerHTML = `<div class="shp">
      <header class="shp-head"><div><h1>Shop</h1><p class="muted">Make your space yours</p></div>
        <div class="shp-tools"><div class="shp-pts tagc"><span aria-hidden="true" class="coin">🪙</span><b id="shpPts">${S.pts}</b> points<button type="button" data-act="shopEarn" aria-haspopup="dialog">How to earn</button></div>
          <label class="shp-search"><span class="sr">Search the shop</span>${icon('search', 16)}<input class="inp" id="shpQ" type="search" placeholder="Search items…" value="${esc(q)}" autocomplete="off"></label>
          <label class="shp-sel"><span class="sr">Filter</span>${icon('sliders', 15)}<select id="shpF">${FILTERS.map(([v, n]) => `<option value="${v}" ${filt === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="shp-sel"><span class="sr">Sort</span>${icon('list', 15)}<select id="shpS">${SORTS.map(([v, n]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div></header>
      <section class="card shp-hero"><div class="shp-hero-c"><h2>Make studying feel like yours</h2><p>Themes, cursors, break-room games and a buddy for your desktop. Paid for with points from finished to-dos.</p>
        <button class="btn" data-act="shopExplore">Explore the collection</button></div>${HERO}</section>
      <div class="shp-bar"><div class="shp-tabs" role="toolbar" aria-label="Categories">${TABS.map(([k, n, ic]) => `<button class="shp-tab" data-act="shopTab" data-k="${k}" aria-pressed="${tab === k}">${icon(ic, 16)}<span>${n}</span></button>`).join('')}</div><small class="muted" id="shpCount" aria-live="polite"></small></div>
      <div class="shp-grid"></div>
      <section class="card shp-log aux"><h2>Points history</h2>${S.ptsLog.length ? S.ptsLog.slice(0, 12).map(p => `<div class="act"><b class="mono" style="color:${p.n > 0 ? 'var(--good)' : 'var(--bad)'}">${p.n > 0 ? '+' : ''}${p.n}</b><span class="grow">${esc(p.why)}</span><small class="muted">${ago(p.t)}</small></div>`).join('') : '<div class="empty">Finish a to-do to earn your first point.</div>'}</section></div>`;
    grid();
    $('#shpQ', root).oninput = e => { q = e.target.value; grid(); };
    $('#shpF', root).onchange = e => { filt = e.target.value; grid(); };
    $('#shpS', root).onchange = e => { sort = e.target.value; grid(); };
    if (arg?.item) setTimeout(() => ACT.shopPreview({ dataset: { id: arg.item } }), 60);
  }
  PAGES.shop = { render, flush: false };

  ACT.shopTab = el => { tab = el.dataset.k; sfx.tap(); $$('.shp-tab').forEach(b => b.setAttribute('aria-pressed', b === el)); grid(); };
  ACT.shopExplore = () => { tab = 'featured'; q = ''; filt = 'all'; go('shop'); $('.shp-bar')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); };
  ACT.shopEarn = el => popover(el, `<h3 style="margin-bottom:8px">How to earn points</h3><ul class="rules"><li>1 point for every finished to-do (after 15 minutes on the list).</li><li>3 points for eating the frog before noon.</li><li>5 points for every achievement.</li><li>Up to 20 to-do points a day. Uncrossing a task takes its points back.</li></ul><button class="btn sm ghost" style="margin-top:10px" data-act="go" data-p="todo">${icon('todo', 15)} Open to-do</button>`);
  ACT.shopUse = el => { const it = shopItem(el.dataset.id); if (!it || !owns(it.id)) return; closeModal(); equip(it, !el.dataset.off); if (cur === 'shop') grid(); };

  // ----- preview -----
  function previewBody(it) {
    if (it.type === 'cursor') return `<div class="shp-try" data-cur="${it.id}" tabindex="0" aria-label="Try area: move your pointer here">${art(it, true)}<p>Move your pointer in here. Hover the button, then click.</p><button type="button" class="btn sm ghost">Hover me</button></div>`;
    if (it.type === 'buddy') return `<iframe class="shp-buddy" src="companion.html?demo=1&skin=${buddySkin(it.id)}" title="${esc(it.name)} walking around"></iframe><p class="muted">${it.id === 'buddy-jiren' ? 'Click him to hype him up, drag and throw him, and watch him crash down. On your desktop he also reacts to your focus timer and to-dos.' : 'Click her for headpats, drag and throw her, and watch her land. On your desktop she also reacts to your focus timer and to-dos.'}</p>`;
    if (it.type === 'mate') return `<div class="shp-big">${art(it, true)}</div><ul class="rules"><li>Lives inside Tempo only, with no access to your PC. Commands run locally; small talk uses Tempo’s AI when it is connected (Claude Sonnet, then Gemini, then ChatGPT).</li><li>Type to her in English or Indonesian: “what’s due”, “focus 25”, “quiz me”, “what is osmosis”, “remember …”.</li><li>Three small jobs a day, with stickers to collect. Right-click her for her desk and Mainframe.</li></ul>`;
    if (it.type === 'frame') return `<div class="shp-big ava-big fr-big"><span class="pf-ava"><span class="pf-ava-in">${avaHTML(S.profile?.name, it.id)}</span></span><span class="shp-chip-ava"><span class="ava">${avaHTML(S.profile?.name, it.id)}</span><b>${esc(S.profile?.name || 'You')}</b></span></div>`;
    if (it.type === 'pfbg') return `<div class="shp-big">${art(it, true)}<span class="shp-big-ava">${avaHTML()}</span></div>`;
    if (it.type === 'avatar') return `<div class="shp-big ava-big"><span class="pf-ava">${avaArt(it.id)}</span><span class="shp-chip-ava"><span class="ava">${avaArt(it.id)}</span><b>${esc(S.profile?.name || 'You')}</b></span></div>`;
    return `<div class="shp-big">${art(it, true)}</div>`;
  }
  ACT.shopPreview = el => {
    const it = shopItem(el.dataset.id); if (!it) return;
    const own = owns(it.id);
    const m = modal(`<div class="shp-pv t-${it.type}"><span class="chip">${TYPE[it.type]}</span><h2>${esc(it.name)}</h2><p class="muted">${esc(it.d)}</p>${previewBody(it)}
      <div class="foot">${it.type === 'ui' && !own ? `<button class="btn ghost" data-act="shopTry" data-id="${it.id}">${icon('eye', 16)} Try it on</button>` : ''}
        ${own ? (isOn(it) && it.type !== 'game' ? (it.type === 'ui' ? '<button class="btn ghost" disabled>In use</button>' : `<button class="btn ghost" data-act="shopUse" data-id="${it.id}" data-off="1">Take it off</button>`) : `<button class="btn" data-act="shopUse" data-id="${it.id}">${it.type === 'game' ? 'Play' : 'Use it'}</button>`)
        : `<button class="btn" data-act="shopBuy" data-id="${it.id}">Get for 🪙 ${it.price}</button>`}</div></div>`, 'shp-modal');
    sfx.pick(); return m;
  };
  // Try a theme on: it loads without being saved, and a bar offers to buy it or go back.
  ACT.shopTry = el => {
    const it = shopItem(el.dataset.id); if (!it) return;
    closeModal(); trying = it.id; setUI(it.id, true);
    $('.shp-trybar')?.remove();
    const bar = document.createElement('div');
    bar.className = 'shp-trybar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${icon('eye', 16)} Trying on <b>${esc(it.name)}</b></span><button class="btn sm" data-act="shopBuy" data-id="${it.id}">Get for 🪙 ${it.price}</button><button class="btn sm ghost" data-act="shopTryEnd">Go back</button>`;
    layer().append(bar);
  };
  ACT.shopTryEnd = () => { $('.shp-trybar')?.remove(); if (trying && (S.settings.ui || 'original') !== trying) setUI(S.settings.ui || 'original'); trying = ''; };

  // ----- buying -----
  ACT.shopBuy = el => {
    const it = shopItem(el.dataset.id); if (!it || owns(it.id)) return;
    const short = it.price - S.pts;
    const m = modal(`<div class="shp-pv shp-buy t-${it.type}"><h2>Get ${esc(it.name)}?</h2><div class="shp-big sm">${art(it, true)}</div>
      <div class="shp-sum"><span>Price</span><b>🪙 ${it.price}</b><span>Your points</span><b>${S.pts}</b><span>After</span><b class="${short > 0 ? 'bad' : ''}">${short > 0 ? `${short} short` : S.pts - it.price}</b></div>
      ${short > 0 ? `<p class="muted">You need ${short} more point${short === 1 ? '' : 's'}. Finish to-dos to earn them.</p>` : ''}
      <div class="foot"><button class="btn ghost" data-act="closeModal">Not now</button>${short > 0 ? '<button class="btn" data-act="go" data-p="todo">Open to-do</button>' : `<button class="btn" data-act="shopPay" data-id="${it.id}">Buy for 🪙 ${it.price}</button>`}</div></div>`, 'shp-modal');
    if (short > 0) replay(m, 'shake');
  };
  ACT.shopPay = el => {
    const it = shopItem(el.dataset.id);
    if (!it || owns(it.id) || S.pts < it.price) return toast('Not enough points for that yet.', 'bad');
    award(-it.price, 'Bought: ' + it.name); S.owned[it.id] = Date.now(); save();
    $('.shp-trybar')?.remove();
    const tried = trying === it.id; trying = '';
    closeModal(); celebrate(it.type === 'ui' ? '🎨' : it.type === 'game' ? '🎮' : it.type === 'buddy' ? '💖' : '✨', `${it.name} is yours`, `${S.pts} points left`);
    if (tried) { S.settings.ui = it.id; save(); toast(`${it.name} is now your UI theme.`); }
    else setTimeout(() => modal(`<div class="shp-pv"><h2>Use ${esc(it.name)} now?</h2><p class="muted">${it.type === 'game' ? 'It is waiting in the break room.' : 'You can switch any time from the shop or your profile.'}</p>
      <div class="foot"><button class="btn ghost" data-act="closeModal">Later</button><button class="btn" data-act="shopUse" data-id="${it.id}">${it.type === 'game' ? 'Play now' : 'Use it now'}</button></div></div>`, 'shp-modal'), 900);
    if (cur === 'shop') { grid(); const p = $('#shpPts'); if (p) p.textContent = S.pts; }
  };
})();
