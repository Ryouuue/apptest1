// The Android app (Capacitor). Runs only when index.html carries data-platform="android" (mobile integration/copy-web.js):
// 1. window.tempoApp, the doors the desktop shell normally opens: Google sign-in (a Chrome Custom Tab that comes back
//    through the app.tempo.study:// link) and the desk buddy, which on a phone is Pocket Ember hopping on the bottom bar.
// 2. The phone dock: the sidebar and the player fold into one bottom bar; tap it (or swipe it up) and every page slides up.
// 3. The Android back button: closes the sheet, popover or dialog, leaves a game, goes Home, then sends the app to the background.
'use strict';
(() => {
  if (!ANDROID) return;
  const cap = window.Capacitor, P = cap?.isNativePlatform?.() ? cap.Plugins : null; // null in a desktop browser preview of the www build
  const app = (window.tempoApp = {});

  // ---------- Google sign-in ----------
  if (P) {
    const CALLBACK = 'app.tempo.study://auth/callback'; // must be listed in Supabase Auth > URL Configuration > Redirect URLs
    let wait = null;
    const end = (err, code) => { if (!wait) return; const w = wait; wait = null; clearTimeout(w.t); code ? w.resolve(code) : w.reject(new Error(err)); };
    P.App.addListener('appUrlOpen', ({ url }) => {
      if (!url.startsWith(CALLBACK)) return;
      P.Browser.close().catch(() => {});
      const q = new URL(url).searchParams;
      end(q.get('error_description') ? 'Sign-in failed: ' + q.get('error_description') : 'Sign-in did not come back with a code. Try again.', q.get('code'));
    });
    // The tab closed without finishing. A deep link already on its way gets a moment to land first.
    P.Browser.addListener('browserFinished', () => setTimeout(() => end('Sign-in cancelled.'), 1500));
    // Back in Tempo some other way (Chrome's first-run screen, the app switcher): no link after a moment means no sign-in.
    P.App.addListener('appStateChange', ({ isActive }) => { if (isActive && wait) setTimeout(() => end('Sign-in cancelled.'), 2500); });
    app.auth = {
      redirect: CALLBACK,
      google: url => {
        end('Sign-in restarted.');
        const code = new Promise((resolve, reject) => { wait = { resolve, reject, t: setTimeout(() => end('Sign-in timed out. Try again.'), 5 * 60e3) }; });
        P.Browser.open({ url }).catch(e => end('Sign-in could not open the browser (' + e.message + ').'));
        return code;
      },
      cancel: () => { P.Browser.close().catch(() => {}); end('Sign-in cancelled.'); },
    };
  }

  // ---------- Pocket Ember: the desk buddy brain (js/companion.js) in a shadow root, standing on the bottom bar ----------
  let pocket = null, cfg = null, lastSt = null;
  const on = {};
  const bar = () => [...document.querySelectorAll('#dock .pd-bar, #player')].find(el => el.getClientRects().length);
  // Ember walks the bar minus 64px each side, so a speech bubble (up to 200px wide, centred on Ember) stays on screen.
  const floor = () => [{ x: 64, y: 0, width: Math.max(80, innerWidth - 128), height: Math.round(bar()?.getBoundingClientRect().top ?? innerHeight) + 3 }];
  function mount() {
    pocket = Object.assign(document.createElement('div'), { id: 'pocket' });
    const root = pocket.attachShadow({ mode: 'open' });
    root.innerHTML = '<link rel="stylesheet" href="css/companion.css"><style>:host{font:600 13px/1.35 system-ui,sans-serif}#bud{pointer-events:auto}</style>'
      + '<div id="bud" aria-label="Pocket Ember. Tap for a pat, drag to carry and throw"><div id="say" role="status" aria-live="polite"></div><div id="spr" data-f="idle"></div></div>';
    document.body.append(pocket);
    // The bridge companion.js expects from the desktop's buddy window, pointed at this page instead.
    window.tempoBuddy = {
      root, hello: () => Promise.resolve({ cfg, areas: floor(), idle: 0 }),
      on: (ch, fn) => { on[ch] = fn; if (ch === 'buddy:state' && lastSt) fn(lastSt); },
      move: (x, y) => { pocket.style.transform = `translate(${x}px,${y}px)`; },
      mouse() {}, openApp() {}, menu() {},
    };
    addEventListener('resize', () => on['buddy:areas']?.(floor()));
    document.body.append(Object.assign(document.createElement('script'), { src: 'js/companion.js' }));
  }
  app.buddy = {
    set: c => {
      const show = c?.skin === 'ember'; // the only companion on Android; buddies bought on desktop stay on the desktop
      if (show) { cfg = c; if (pocket) on['buddy:cfg']?.(c); else mount(); }
      if (pocket) pocket.hidden = !show;
      return Promise.resolve();
    },
    state: st => { lastSt = st; on['buddy:state']?.(st); },
    onClosed() {},
  };

  // ---------- the phone dock ----------
  const dock = Object.assign(document.createElement('nav'), { id: 'dock' });
  dock.setAttribute('aria-label', 'Pages and focus timer');
  dock.innerHTML = '<div class="pd-bar"></div><div class="pd-scrim" data-act="dock"></div><div class="pd-sheet" id="dockSheet" role="dialog" aria-modal="true" aria-label="All pages" tabindex="-1" inert><div class="pd-grab" aria-hidden="true"></div><div class="pd-pages"></div><div class="pd-sound"></div></div>';
  $('#app').append(dock);
  const sheet = $('.pd-sheet', dock);
  let open = false;
  const counts = () => { const t = today(); return { cards: S.cards.filter(c => c.due <= t).length, todo: S.tasks.filter(x => !x.done && x.due && x.due <= t).length, lost: S.lost.filter(x => !x.done).length }; };

  function paintPages() {
    const name = S.profile?.name || 'You', cnt = counts(), lock = S.todo.lock;
    $('.pd-pages', dock).innerHTML = `<button class="pd-me" data-act="dockGo" data-p="profile"><span class="ava">${avaHTML(name)}</span><span class="grow"><b>${esc(name)}</b><small>${user ? esc(user) : 'Not signed in. Tap to set up sync'}</small></span><span class="pd-pts" aria-label="${S.pts} points">🪙 ${S.pts}</span></button>`
      + shownNav().map(([h, items], g) => `<section class="pd-grp" style="--g:${g}" aria-label="${h}"><h3>${h}</h3><div class="pd-grid">${items.map(([id, label, ic]) => {
        const n = cnt[id], here = cur === id;
        return `<button class="pd-tile ${here ? 'on' : ''}" data-act="dockGo" data-p="${id}" ${here ? 'aria-current="page"' : ''} aria-label="${label}${n ? `, ${n} ${id === 'lost' ? 'open' : 'due'}` : id === 'break' && lock ? ', locked' : ''}">${icon(ic, 22)}<span>${label}</span>${n ? `<em>${n}</em>` : id === 'break' && lock ? `<em>${icon('lock', 11, 2.4)}</em>` : ''}</button>`;
      }).join('')}</div></section>`).join('')
      // The top bar's mode buttons live here on phones, where the bar is too narrow for them.
      + `<div class="pd-quick" style="--g:${NAV.length}"><button data-act="dockAct" data-a="focused">${icon('focus', 18)}<span>Focused mode</span></button><button data-act="dockAct" data-a="lowBattery">${icon('battery', 18)}<span>Low battery</span></button>${$('#page .aux') ? `<button data-act="dockAct" data-a="tidy" aria-pressed="${!!S.settings.tidy[cur]}">${icon(S.settings.tidy[cur] ? 'eyeoff' : 'eye', 18)}<span>${S.settings.tidy[cur] ? 'Show' : 'Hide'} side panels</span></button>` : ''}</div>`;
  }
  function paintSound() {
    const playing = noise.on;
    $('.pd-sound', dock).innerHTML = `<span class="pd-art">${playing ? '<span class="eq"><i></i><i></i><i></i></span>' : icon('music', 18)}</span><span class="grow"><b>${NOISE[noise.i][0]}</b><small>Focus sound, works offline</small></span>
      <button class="icb" data-act="mPrev" aria-label="Previous sound">${icon('prev')}</button><button class="playb" data-act="mPlay" aria-label="${playing ? 'Pause' : 'Play'} focus sound">${icon(playing ? 'pause' : 'play', 20)}</button><button class="icb" data-act="mNext" aria-label="Next sound">${icon('next')}</button>`;
  }
  // Called from chrome() (every page change) and renderPlayer() (timer and sound changes).
  window.dockPaint = () => {
    const t = S.timer || {}, run = !!t.running, brk = t.mode === 'break', here = NAV.flatMap(([, it]) => it).find(x => x[0] === cur);
    $('.pd-bar', dock).innerHTML = `<i class="pd-prog" aria-hidden="true"><i id="dockB"></i></i>
      <button class="pd-here" data-act="dock" aria-expanded="${open}" aria-controls="dockSheet"><span class="pd-ic">${icon(here?.[2] || 'home', 20)}</span><span class="pd-name"><b>${esc(here?.[1] || 'Tempo')}</b><small>All pages</small></span>${icon('chevD', 16, 2.4)}</button>
      <span class="pd-tmr ${run ? 'run' : ''} ${brk ? 'brk' : ''}"><small>${brk ? 'Break' : 'Focus'}</small><button class="pd-t" id="dockT" data-act="tLen" aria-label="Timer, change focus length"></button></span>
      <button class="pd-go" data-act="tToggle" aria-label="${run ? 'Pause' : 'Start'} ${brk ? 'break' : 'focus'}">${icon(run ? 'pause' : 'play', 22)}</button>`;
    if (!open) paintPages(); // an open sheet keeps its scroll; it is repainted on the next open
    paintSound();
  };
  function setOpen(v) {
    if (open === v) return;
    open = v; if (v) paintPages();
    dock.classList.toggle('open', v); sheet.inert = !v; sheet.style.transform = '';
    $('.pd-here', dock)?.setAttribute('aria-expanded', v);
    if (v) { sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); sfx.whoosh(); } else if (sheet.contains(document.activeElement)) $('.pd-here', dock)?.focus();
  }
  ACT.dock = () => setOpen(!open);
  ACT.dockGo = el => { setOpen(false); go(el.dataset.p); };
  ACT.dockAct = el => { setOpen(false); ACT[el.dataset.a](el); };
  addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }, true);

  // Swipe the bar up to open; drag the sheet's handle down to close. Moves are followed on the window, since a finger leaves the bar at once.
  let drag = null, swallow = 0;
  dock.addEventListener('pointerdown', e => {
    const inBar = !!e.target.closest('.pd-bar'), inGrab = open && !!e.target.closest('.pd-grab');
    if (inBar || inGrab) drag = { y: e.clientY, x: e.clientX, id: e.pointerId, inBar, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y, dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) drag.moved = true;
    if (!drag.moved) return;
    if (drag.inBar && dy < -28) { drag = null; swallow = Date.now() + 400; setOpen(true); }
    else if (!drag.inBar) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${Math.max(0, dy)}px)`; }
  });
  const letGo = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; sheet.style.transition = '';
    if (!d.moved || d.inBar) return;
    swallow = Date.now() + 400; // a drag is not a tap
    if (e.clientY - d.y > 90) setOpen(false); else sheet.style.transform = '';
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  dock.addEventListener('click', e => { if (Date.now() < swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  // While typing, the keyboard owns the bottom of the screen: the dock steps aside.
  addEventListener('focusin', e => document.documentElement.classList.toggle('typing', !!e.target.closest?.('input,textarea,select,[contenteditable]')));
  addEventListener('focusout', () => setTimeout(() => document.documentElement.classList.toggle('typing', !!document.activeElement?.closest?.('input,textarea,select,[contenteditable]')), 0));

  // ---------- the Android back button ----------
  P?.App.addListener('backButton', () => {
    if (open) return setOpen(false);
    if ($('.pop')) return $('.pop').remove();
    if ($('.scrim:not(.out)')) return closeModal();
    if ($('.zen')) return ACT.zenExit();
    if ($('#app.focused')) return ACT.focused();
    if ($('#app').hidden) return P.App.minimizeApp();
    if (cur === 'break' && game) return ACT.gameBack();
    if (cur !== 'home') return go('home');
    P.App.minimizeApp();
  });
})();
