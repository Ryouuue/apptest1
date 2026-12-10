// UI themes. Original is built into app.css; v7 fonts for most themes live in css/fonts.css (local files); the rest are stylesheets loaded on demand. Shop themes stay locked until bought (owns() in shop.js).
// A switch fades the screen out (tiny stars on dark screens), loads the theme, checks it applied, then fades back in.
// If anything fails, the previous theme comes back and the user is told.
'use strict';
const UIS = [
  ['original', 'Original', 'Ink, paper and highlighter. Tempo as you know it', ['#0f1012', '#2e323a', '#d6f24e']],
  ['dev1', 'Lavender Loft', 'Soft lavender workspace with lively motion', ['#d6cff9', '#ffffff', '#8b7bff']],
  ['dev2', 'Sticker Parade', 'Mint paper, bold ink stickers, a dock at the bottom and punchy motion', ['#dff3e8', '#1a1e3a', '#ff4f3a']],
  ['dev2c', 'Margin Notes', 'Bright, bouncy and friendly, made for young learners (grades 3 to 6)', ['#fff8ee', '#1662e8', '#ffc800']],
  ['graphite', 'Graphite Studio', 'Charcoal desk, pastel tiles that tilt toward your pointer', ['#1c1d21', '#d4def0', '#e7e9ef']],
  ['forge', 'Ember Glide', 'Royal blue and warm coral on cream, with panels that glide away while you work', ['#fffdf9', '#3b82f6', '#ff6b6b']],
  ['summit', 'Twilight Summit', 'Dusky violet, lit outlines and a drifting moon. Navigation runs along the top', ['#24122e', '#e0bfff', '#5a3a6e']],
  ['lime', 'Lime Pulse', 'Black panels on a slim rail, lime highlights and bubbles to pop', ['#1f1f1f', '#d9ff3f', '#9b7bff']],
];
const UI_ASSETS = {
  dev1: { css: 'css/dev1.css', font: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap', face: '600 16px "Open Sans"' },
  dev2: { css: 'css/dev2.css', font: 'https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,300..800&display=swap', face: '800 16px "Unbounded"' },
  dev2c: { css: 'css/dev2c.css', face: ['600 16px "Fredoka"', '400 16px "Nunito"'] }, // local fonts (css/fonts.css)
  graphite: { css: 'css/graphite.css', font: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@500;600&display=swap', face: '600 16px "Space Grotesk"' },
  forge: { css: 'css/forge.css', face: '700 16px "Baloo 2"' },
  summit: { css: 'css/summit.css', font: 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Figtree:wght@400;500;600;700&display=swap', face: '400 16px "Instrument Serif"' },
  lime: { css: 'css/lime.css', font: 'https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=Manrope:wght@400;500;600;700;800&display=swap', face: '400 16px "Archivo Black"' },
};
const uiName = v => UIS.find(u => u[0] === v)?.[1] || v;
// The theme's --bg (a hex colour in every theme); body may paint a gradient, so its background-color can be transparent.
const bgColor = () => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0f1012';
const isDark = () => { const h = bgColor().replace('#', ''), n = parseInt(h.length === 3 ? [...h].map(c => c + c).join('') : h.slice(0, 6), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) < 128; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const sheets = {};
const loadSheet = href => (sheets[href] ||= new Promise((res, rej) => {
  const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
  l.onload = res; l.onerror = () => { delete sheets[href]; l.remove(); rej(new Error('could not load ' + href)); };
  document.head.append(l);
}));
async function loadUI(ui) {
  const a = UI_ASSETS[ui];
  if (a) {
    if (a.font) loadSheet(a.font).catch(() => {}); // fonts are optional: offline, the theme uses system fonts instead of failing
    await Promise.race([loadSheet(a.css), wait(8000).then(() => { throw new Error('timed out'); })]);
  }
  document.documentElement.dataset.ui = ui; window.bootLog?.('theme · ' + ui);
  if (getComputedStyle(document.documentElement).getPropertyValue('--ui').trim() !== ui) throw new Error('its styles did not apply');
  if (a) await Promise.race([Promise.all([].concat(a.face).map(f => document.fonts.load(f).catch(() => {}))), wait(1500)]); // every face the theme needs, so nothing swaps in late
}
function veil(boot) {
  const v = document.createElement('div');
  v.className = 'veil' + (boot ? ' on' : ''); v.style.backgroundColor = bgColor();
  v.innerHTML = (isDark() ? Array.from({ length: 70 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;--s:${(Math.random() * 1.6 + .6).toFixed(1)}px;--d:${(Math.random() * 3).toFixed(2)}s"></i>`).join('') : '')
    + '<span class="sr" role="status">Loading theme</span>';
  document.body.append(v); return v;
}
const unveil = v => { v.classList.remove('on'); setTimeout(() => v.remove(), 520); };

let switching = false;
// preview: show the theme without saving it (the shop's "try it on"); the shop then calls setUI(S.settings.ui) to go back.
async function setUI(next, preview) {
  const prev = document.documentElement.dataset.ui || 'original';
  if (switching) return;
  if (!preview && !owns(next)) return toast(`${uiName(next)} is locked. Unlock it in the shop for 🪙 ${shopPrice(next)}.`, 'bad');
  if (next === prev) { if (!preview && S.settings.ui !== next) { S.settings.ui = next; save(); } return; } // buying the theme being previewed keeps it
  switching = true; sfx.whoosh();
  const v = veil();
  void v.offsetWidth; v.classList.add('on'); // reflow first so the fade-out transition runs (rAF would stall in a hidden window)
  await wait(reduced() ? 0 : 340); // the old look fades out first
  const t0 = performance.now();
  try {
    await loadUI(next);
    if (!preview) { S.settings.ui = next; save(); }
    if (!$('#app').hidden) go(cur); // re-render so theme-aware bits (board ink, Ember) refresh
    await wait(Math.max(0, 420 - (performance.now() - t0)));
  } catch (e) {
    document.documentElement.dataset.ui = prev;
    if (!preview && owns(prev)) { S.settings.ui = prev; save(); }
    if (!$('#app').hidden) go(cur);
    toast(`Something went wrong loading ${uiName(next)} (${e.message}). Switched back to ${uiName(prev)}.`, 'bad');
  }
  unveil(v); switching = false;
}
// On launch (and after logging in) the saved theme loads behind the veil.
async function bootUI() {
  if (!owns(S.settings.ui || 'original')) { S.settings.ui = 'original'; save(); } // a locked theme from copied-in data
  const ui = S.settings.ui || 'original', now = document.documentElement.dataset.ui;
  if (ui === now) return;
  if (ui === 'original') { document.documentElement.dataset.ui = 'original'; return; }
  const v = veil(true);
  try { await loadUI(ui); if (!$('#app').hidden) go(cur); }
  catch (e) { document.documentElement.dataset.ui = 'original'; S.settings.ui = 'original'; save(); toast(`Something went wrong loading ${uiName(ui)} (${e.message}). Switched back to Original.`, 'bad'); }
  unveil(v);
}
ACT.uiPick = el => setUI(el.dataset.v);
// Locked themes show their price and open in the shop instead of switching.
const uiCards = () => UIS.map(([v, n, d, sw]) => {
  const on = (S.settings.ui || 'original') === v, own = owns(v);
  return `<button type="button" class="${on ? 'on' : ''}" ${own ? `aria-pressed="${on}" data-act="uiPick" data-v="${v}"` : `data-act="shopOpen" data-id="${v}" aria-label="${n}, locked, ${shopPrice(v)} points. Opens the shop"`}><div class="sw ui-${v}" style="background:${sw[0]}"><i style="background:${sw[1]}"></i><i style="background:${sw[2]}"></i></div><b>${own ? '' : icon('lock', 13, 2.2) + ' '}${n}</b><span>${own ? d : '🪙 ' + shopPrice(v)}</span></button>`;
}).join('');
// Fonts: the v7 type (css/fonts.css) or the classic v6 type each theme shipped with.
ACT.typePick = el => { S.settings.typeClassic = el.dataset.v === 'classic'; save(); applyTheme(); sfx.pick(); if (cur === 'settings') go(cur); };
const typeSeg = () => `<div class="seg" role="group" aria-label="Fonts">${[['new', 'New (v7)'], ['classic', 'Classic']].map(([v, l]) => { const on = (v === 'classic') === !!S.settings.typeClassic; return `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-act="typePick" data-v="${v}">${l}</button>`; }).join('')}</div>`;
