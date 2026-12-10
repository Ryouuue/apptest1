// Custom cursors from the shop. Browsers cannot animate CSS cursors, so the system pointer is hidden and a small
// sticker follows the pointer instead: it idles (breathes, flickers), swaps to its "link" art over anything clickable,
// squashes and throws a little burst on click, and some leave a trail. Text fields keep the normal I-beam.
'use strict';
let curN = 0;
const PX = (map, pal, s = 3) => map.flatMap((row, y) => [...row].map((c, x) => (pal[c] ? `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="${pal[c]}"/>` : ''))).join('');
// Small outlined triangle every sticker cursor shares, tip at (2,2).
const TIP = c => `<path d="M2 2v17l4.6-4.3 7.6-.5z" fill="${c}" stroke="#2b2640" stroke-width="1.6" stroke-linejoin="round"/>`;
const SWORD = (() => { const m = Array.from({ length: 13 }, () => Array(13).fill('.'));
  for (let i = 0; i < 8; i++) { m[i][i] = 'a'; m[i + 1][i] = 'b'; m[i][i + 1] = 'b'; }
  for (const [y, x] of [[6, 10], [7, 9], [8, 8], [9, 7], [10, 6]]) m[y][x] = 'g'; m[6][10] = m[10][6] = 'G';
  m[9][9] = m[10][10] = 'h'; m[11][11] = 'g'; m[12][12] = 'G'; return m.map(r => r.join('')); })();
const POTION = ['....kk....', '....kk....', '...wnnw...', '...wnnw...', '..wppppw..', '.wpPppppw.', '.wpPppppw.', '.wppppppw.', '..wppppw..', '...wwww...'];
// [pointer art, link art, hotspot x, y, burst glyph, burst colours, idle animation]
const CURSORS = {
  'cur-bunny': [() => `${TIP('#c9b8ff')}<g stroke="#7d6fc4" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M18 27c-5-5-3-11 2-10 2 .4 3.4 3 3.4 6" fill="#fff"/><ellipse cx="28" cy="33" rx="14" ry="9.5" fill="#fff"/><path d="M33 25c3-7 10-8 12-4s-4 7-9 7.6" fill="#fff"/><path d="M21.5 33q2 1.6 4 0M30 33q2 1.6 4 0" fill="none"/></g><ellipse cx="20" cy="36.5" rx="2.4" ry="1.4" fill="#ffb3c7"/><ellipse cx="35.5" cy="36.5" rx="2.4" ry="1.4" fill="#ffb3c7"/><text class="cc-z" x="38" y="16" font-size="9" font-weight="800" fill="#9a8cf0">z</text>`,
    () => `${TIP('#c9b8ff')}<g stroke="#7d6fc4" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M21 21c-4-9-1-15 3.6-14.4S28 14 27 21" fill="#fff"/><path d="M31 21c1-9 6.4-13.4 9.6-11.4S39.6 18 36 22" fill="#fff"/><ellipse cx="29" cy="32" rx="13" ry="11" fill="#fff"/><path d="M27.4 35q1.6 1.5 3.2 0" fill="none"/></g><path d="M23.5 11.5l1 7M36.5 13l-2 7" stroke="#ffc6d6" stroke-width="2.4" stroke-linecap="round"/><circle cx="24.5" cy="30.5" r="2" fill="#2b2640"/><circle cx="33.5" cy="30.5" r="2" fill="#2b2640"/><circle cx="25.2" cy="29.8" r=".7" fill="#fff"/><circle cx="34.2" cy="29.8" r=".7" fill="#fff"/><ellipse cx="20.5" cy="34.5" rx="2.4" ry="1.4" fill="#ffb3c7"/><ellipse cx="37.5" cy="34.5" rx="2.4" ry="1.4" fill="#ffb3c7"/>`,
    2, 2, '♥', ['#ff8fb4', '#c9b8ff', '#ffd0e0'], 'breathe'],
  'cur-quest': [() => `<g shape-rendering="crispEdges">${PX(SWORD, { a: '#eef7ff', b: '#8fb2dc', g: '#ffcc3d', G: '#d18b1c', h: '#8a5a3c' })}</g>`,
    () => `${TIP('#ffcc3d')}<g shape-rendering="crispEdges" transform="translate(14 12)">${PX(POTION, { k: '#b07a4a', w: '#3a2f5c', n: '#cfe8ff', p: '#c24dff', P: '#f2d4ff' })}</g>`,
    1, 1, '■', ['#ffcc3d', '#c24dff', '#8fb2dc'], 'none'],
  'cur-comet': [n => `<defs><radialGradient id="co${n}"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#bff4ff"/><stop offset="1" stop-color="#2fb6ff"/></radialGradient><linearGradient id="ct${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe0ff" stop-opacity=".9"/><stop offset="1" stop-color="#3a7bff" stop-opacity="0"/></linearGradient></defs>
      <path d="M5 13L38 44 44 38 13 5z" fill="url(#ct${n})"/><circle cx="9" cy="9" r="8" fill="url(#co${n})" stroke="#1d4fa8" stroke-width="1.4"/><path d="M28 18l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff"/>`,
    () => `${TIP('#7fe0ff')}<g stroke="#1b2f7a" stroke-width="1.6" stroke-linejoin="round"><path d="M28 12l13 6-13 6-13-6z" fill="#9ad8ff"/><path d="M15 18v15l13 7V24z" fill="#3d6bff"/><path d="M41 18v15l-13 7V24z" fill="#2747c9"/></g><path d="M22 27l3 3-2 4M33 25l2 4" stroke="#bfe6ff" stroke-width="1.2" fill="none"/>`,
    9, 9, '✦', ['#7fe0ff', '#ffffff', '#5b8cff'], 'pulse'],
  'cur-flame': [n => `<defs><linearGradient id="fl${n}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff3a1"/><stop offset=".45" stop-color="#ffb347"/><stop offset="1" stop-color="#f9480a"/></linearGradient></defs>
      <path d="M2 2v24l6-6 2 7 4-3-1 6 5-4 2 5 2-9 5 2-6-7 9-1-4-3 5-3H16z" fill="url(#fl${n})" stroke="#7a1d05" stroke-width="1.5" stroke-linejoin="round"/>`,
    n => `${TIP('#ffb347')}<defs><linearGradient id="fk${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#f9480a"/></linearGradient></defs><g transform="translate(12 8) scale(.5)"><path d="M32 4c4 10 18 16 18 34a18 18 0 0 1-36 0c0-8 4-12 7-16 1 5 3 7 5 7 0-9 2-16 6-25z" fill="url(#fk${n})" stroke="#7a1d05" stroke-width="3"/><circle cx="25" cy="39" r="5.5" fill="#fff"/><circle cx="39" cy="39" r="5.5" fill="#fff"/><circle cx="26" cy="40" r="2.8" fill="#1b1330"/><circle cx="40" cy="40" r="2.8" fill="#1b1330"/><path d="M28 48q4 3 8 0" stroke="#1b1330" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`,
    2, 2, '•', ['#ffd36b', '#ff7a45', '#f9480a'], 'flicker'],
  'cur-hamster': [() => `${TIP('#ffcf8a')}<g stroke="#6b3e1f" stroke-width="1.6" stroke-linejoin="round"><circle cx="19" cy="21" r="3.6" fill="#f1a86a"/><circle cx="37" cy="21" r="3.6" fill="#f1a86a"/><ellipse cx="28" cy="32" rx="13" ry="12" fill="#f1a86a"/><ellipse cx="28" cy="36" rx="8.4" ry="7.4" fill="#fff4e2" stroke="none"/></g><circle cx="23" cy="29" r="1.9" fill="#2b1810"/><circle cx="33" cy="29" r="1.9" fill="#2b1810"/><path d="M26.4 33.4h3.2v3h-3.2z" fill="#fff" stroke="#6b3e1f" stroke-width="1"/><ellipse cx="19.5" cy="33" rx="2.6" ry="1.5" fill="#ff9db8"/><ellipse cx="36.5" cy="33" rx="2.6" ry="1.5" fill="#ff9db8"/>`,
    () => `${TIP('#ffcf8a')}<path d="M38 26l5-16" stroke="#e9e2d6" stroke-width="2.4" stroke-linecap="round"/><circle cx="43" cy="10" r="6.5" fill="#ff6fa5" stroke="#6b3e1f" stroke-width="1.4"/><path d="M39 10a4 4 0 0 1 8 0M41 10a2 2 0 0 1 4 0" stroke="#fff" stroke-width="1.6" fill="none"/><g stroke="#6b3e1f" stroke-width="1.6" stroke-linejoin="round"><circle cx="18" cy="22" r="3.6" fill="#f1a86a"/><circle cx="35" cy="22" r="3.6" fill="#f1a86a"/><ellipse cx="27" cy="33" rx="13" ry="12" fill="#f1a86a"/><ellipse cx="27" cy="37" rx="8.4" ry="7.4" fill="#fff4e2" stroke="none"/><ellipse cx="37" cy="28" rx="3" ry="2.4" fill="#f1a86a"/></g><path d="M20.5 29.5q1.6-1.6 3.2 0M29.5 29.5q1.6-1.6 3.2 0" stroke="#2b1810" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M25.4 34h3.2v3h-3.2z" fill="#fff" stroke="#6b3e1f" stroke-width="1"/>`,
    2, 2, '✿', ['#ff6fa5', '#ffd36b', '#7fe0ff'], 'wiggle'],
  // Capri's own pointer art; her brain chip rides along over links.
  'cur-capri': [() => '<image href="assets/capri/cursor.webp" x="0" y="0" width="33" height="34"/>',
    () => '<image href="assets/capri/cursor.webp" x="0" y="0" width="28" height="29"/><image href="assets/capri/chip.webp" x="15" y="20" width="32" height="22"/>',
    1, 1, '✦', ['#ff1f5a', '#00e88a', '#3ad6eb'], 'pulse'],
};
// Each call gets fresh gradient ids: a shared id breaks when the first copy sits in a hidden element.
const cursorArt = (id, st = 'ptr') => { const c = CURSORS[id]; return c ? `<svg class="cc-svg" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">${c[st === 'lnk' ? 1 : 0](++curN)}</svg>` : ''; };

(() => {
  const CLICKABLE = 'a,button,select,summary,label,[role=button],[role=option],[role=tab],[data-act],input[type=checkbox],input[type=radio],input[type=range],input[type=color],input[type=file]';
  const TEXTY = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=button]):not([type=submit]),textarea,[contenteditable=""],[contenteditable=true]';
  let el = null, id = '', x = -99, y = -99, lastTrail = 0;
  const wanted = () => (!ANDROID && S.look?.cursor && owns(S.look.cursor) ? S.look.cursor : ''); // touch screens have no pointer to dress up
  function build(cid) {
    el ||= Object.assign(document.createElement('div'), { id: 'ccur' });
    el.setAttribute('aria-hidden', 'true');
    const c = CURSORS[cid];
    el.dataset.idle = c[6]; el.style.setProperty('--hx', -c[2] + 'px'); el.style.setProperty('--hy', -c[3] + 'px');
    el.innerHTML = `<span class="cc-a cc-ptr">${cursorArt(cid, 'ptr')}</span><span class="cc-a cc-lnk">${cursorArt(cid, 'lnk')}</span>`;
    if (!el.isConnected) document.body.append(el);
    id = cid;
  }
  const place = () => { if (el) el.style.transform = `translate3d(${x}px,${y}px,0)`; };
  function burst(cx, cy) {
    if (reduced()) return;
    const c = CURSORS[id];
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i'), a = Math.PI * 2 * i / 6 + Math.random() * .6, d = 16 + Math.random() * 16;
      p.className = 'cc-p'; p.textContent = c[4]; p.style.cssText = `left:${cx}px;top:${cy}px;color:${c[5][i % c[5].length]}`;
      document.body.append(p);
      p.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${(Math.cos(a) * d).toFixed(1)}px),calc(-50% + ${(Math.sin(a) * d - 6).toFixed(1)}px)) scale(1)`, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
    }
  }
  function trail(t) {
    if (reduced() || (id !== 'cur-comet' && id !== 'cur-flame') || t - lastTrail < (id === 'cur-comet' ? 28 : 90)) return;
    lastTrail = t;
    const p = document.createElement('i');
    p.className = 'cc-t ' + id; p.style.cssText = `left:${(x + Math.random() * 6 - 3).toFixed(1)}px;top:${(y + Math.random() * 6 - 3).toFixed(1)}px`;
    document.body.append(p); setTimeout(() => p.remove(), 700);
  }
  // Position follows pointerrawupdate (the raw, un-batched stream) so the sticker lands in the same frame as the real pointer;
  // the hover checks (which art, hidden over text) stay on pointermove, once per frame.
  const onRaw = e => { if (e.pointerType !== 'touch' && el) { x = e.clientX; y = e.clientY; place(); } };
  let lastT = null;
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    x = e.clientX; y = e.clientY; place();
    if (e.target !== lastT || !el) { // only re-check what is under the pointer when it changed; unchanged writes still cost a style pass
      lastT = e.target;
      const cid = e.target.closest?.('[data-cur]')?.dataset.cur || wanted(); // a shop try-area shows its cursor even when another is worn
      if (!cid) { if (el) el.hidden = true; return; }
      if (cid !== id || !el) build(cid);
      const hide = !!e.target.closest?.(TEXTY), m = e.target.closest?.(CLICKABLE) ? 'lnk' : 'ptr';
      if (el.hidden !== hide) el.hidden = hide;
      if (el.dataset.m !== m) el.dataset.m = m;
    } else if (el.hidden && !e.target.closest?.(TEXTY)) el.hidden = false; // back from outside the window over the same element
    trail(e.timeStamp);
  }
  // Called after equipping or removing a cursor (shop, profile) and at start-up.
  window.cursorApply = () => {
    const want = wanted();
    document.documentElement.classList.toggle('ccur', !!want);
    lastT = null;
    if (!want && el) { el.remove(); el = null; id = ''; } else if (want) { build(want); place(); }
  };
  // Capture phase: a page that stops pointermove from bubbling (board, games) can no longer freeze the cursor.
  addEventListener('pointermove', onMove, { passive: true, capture: true });
  if ('onpointerrawupdate' in window) addEventListener('pointerrawupdate', onRaw, { passive: true, capture: true });
  addEventListener('pointerdown', e => { if (!el || el.hidden || e.pointerType === 'touch') return; replay(el, 'down'); burst(e.clientX, e.clientY); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (el) el.hidden = true; });
  addEventListener('blur', () => { if (el) el.hidden = true; });
  cursorApply();
})();
