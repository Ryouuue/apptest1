// Desktop shell. The app is served from a fixed loopback port instead of file://, because a stable http origin is what
// keeps saved data (localStorage), the AI sign-in popup and the Spotify redirect working between launches.
const { app, BrowserWindow, Menu, shell, dialog, session, desktopCapturer, ipcMain, screen, powerMonitor } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
const T0 = Date.now(), steps = [[0, 'main process started']], step = s => steps.push([Date.now() - T0, s]); // shown in the loading screen's F3 log

// Test copies run apart from the real one: their own data folder and port (sharing one data folder can wipe its saved data).
if (process.env.TEMPO_PROFILE) app.setPath('userData', path.resolve(process.env.TEMPO_PROFILE));
const PORT = +process.env.TEMPO_PORT || 47615, ORIGIN = `http://127.0.0.1:${PORT}`, ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.svg': 'image/svg+xml' };
const WALL = /\.(jpe?g|png|webp|avif|gif)$/i;
// Wallpapers: a "wallpaper" folder next to Tempo.exe wins (add your own pictures there), else the ones packed into the app.
const wallDir = () => [process.env.PORTABLE_EXECUTABLE_DIR && path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'wallpaper'), path.join(ROOT, 'wallpaper')].find(d => d && fs.existsSync(d));
let win;

// Note files: every note mirrors to Documents\Tempo Notes. Only .txt/.md paths inside that folder are accepted, and only from the app's own page.
const NOTES = () => path.join(app.getPath('documents'), 'Tempo Notes');
function notePath(rel) {
  if (typeof rel !== 'string' || rel.length > 600 || rel.includes('\0')) throw new Error('Bad note path.');
  const base = NOTES(), p = path.resolve(base, rel);
  if (!p.startsWith(base + path.sep) || !/\.(txt|md)$/i.test(p)) throw new Error('Bad note path.');
  return p;
}
const own = e => { if (!(e.senderFrame?.url || '').startsWith(ORIGIN + '/')) throw new Error('Not allowed.'); };
ipcMain.handle('notes:write', async (e, rel, text) => {
  own(e); const p = notePath(rel);
  await fs.promises.mkdir(path.dirname(p), { recursive: true }); await fs.promises.writeFile(p, String(text ?? ''), 'utf8'); return true;
});
ipcMain.handle('notes:remove', async (e, rel) => {
  own(e); const p = notePath(rel);
  await fs.promises.rm(p, { force: true });
  for (let d = path.dirname(p); d.startsWith(NOTES() + path.sep); d = path.dirname(d)) { try { await fs.promises.rmdir(d); } catch { break; } } // tidy folders left empty
  return true;
});
ipcMain.handle('notes:reveal', async (e, rel) => {
  own(e);
  if (!rel) { await fs.promises.mkdir(NOTES(), { recursive: true }); const err = await shell.openPath(NOTES()); if (err) throw new Error(err); return true; }
  const p = notePath(rel);
  if (!fs.existsSync(p)) throw new Error('The file is not written yet.');
  shell.showItemInFolder(p); return true;
});
// Safety copy of the page's saved data (its tempo:* localStorage keys). Chromium recreates the localStorage database empty when it
// cannot open it (a Tempo that is still closing, a relaunch after an update), so the page restores from this file when that happens.
const STORE = () => path.join(app.getPath('userData'), 'tempo-store.json');
ipcMain.on('store:read', e => { try { own(e); e.returnValue = fs.readFileSync(STORE(), 'utf8'); } catch { e.returnValue = ''; } });
ipcMain.on('store:save', (e, json) => {
  try { own(e); } catch { return; }
  if (typeof json !== 'string' || json.length < 3 || json.length > 64e6) return;
  try { fs.writeFileSync(STORE() + '.tmp', json, 'utf8'); fs.renameSync(STORE() + '.tmp', STORE()); } catch { /* the next save tries again */ }
});
ipcMain.handle('boot:info', e => { own(e); return { versions: process.versions, modules: process.moduleLoadList || [], steps, packaged: app.isPackaged, notes: NOTES() }; });

// Google sign-in (Supabase Auth, PKCE): the page builds the authorize URL, Google runs in the user's own browser, and Supabase
// sends the browser back to this app's loopback server at /auth/callback?code=... (see serve). The code is useless without the
// verifier the page kept, so only the page that started the sign-in can finish it. One sign-in at a time; 5 minutes to finish.
const AUTH_URL = 'https://mbdrkafxjrenltoaleyx.supabase.co/auth/v1/authorize?';
let authWait = null;
const authEnd = (err, code) => { const w = authWait; if (!w) return; authWait = null; clearTimeout(w.t); err ? w.reject(new Error(err)) : w.resolve(code); };
ipcMain.handle('auth:google', async (e, url) => {
  own(e);
  if (typeof url !== 'string' || url.length > 2000 || !url.startsWith(AUTH_URL)) throw new Error('Bad sign-in link.');
  authEnd('Sign-in restarted.');
  const code = new Promise((resolve, reject) => { authWait = { resolve, reject, t: setTimeout(() => authEnd('Sign-in timed out. Try again.'), 5 * 60e3) }; });
  await shell.openExternal(url);
  return code;
});
ipcMain.on('auth:cancel', e => { try { own(e); } catch { return; } authEnd('Sign-in cancelled.'); });
const AUTH_PAGE = msg => `<!doctype html><meta charset="utf-8"><title>Tempo</title><body style="font:16px system-ui;display:grid;place-items:center;height:90vh;background:#0f1012;color:#f0eee6;text-align:center"><div><h1 style="font:700 28px Georgia,serif">${msg}</h1><p style="opacity:.7">You can close this tab and go back to Tempo.</p></div>`;

// Save as PDF: the page sends a finished HTML document; a hidden window with scripts off prints it to A4, then it goes where the user picks.
// A temp file instead of a data: URL, because pages with pictures inline can pass Chromium's 2 MB URL limit.
// Google Slides import: the deck's plain-text export. Only works for decks shared as "anyone with the link"; a private deck
// answers with Google's sign-in page (HTML), which is refused. The page only gets to pick the deck id, never the host.
ipcMain.handle('slides:text', async (e, id) => {
  own(e);
  if (typeof id !== 'string' || !/^[\w-]{20,100}$/.test(id)) throw new Error('That is not a Google Slides link.');
  const r = await fetch(`https://docs.google.com/presentation/d/${id}/export/txt`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r) throw new Error('Could not reach Google Slides. Check your connection.');
  if (!r.ok || !(r.headers.get('content-type') || '').startsWith('text/plain')) throw new Error('Google would not share that deck. Set it to “Anyone with the link can view”, or download it as .pptx.');
  return (await r.text()).slice(0, 2e6);
});
ipcMain.handle('pdf:save', async (e, html, name) => {
  own(e);
  if (typeof html !== 'string' || html.length > 50e6) throw new Error('Bad PDF content.');
  const base = String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Tempo';
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Save as PDF', defaultPath: path.join(app.getPath('documents'), base + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  const tmp = path.join(app.getPath('temp'), `tempo-pdf-${process.pid}-${Date.now()}.html`);
  const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false, contextIsolation: true } });
  try {
    await fs.promises.writeFile(tmp, html, 'utf8'); await pw.loadFile(tmp);
    await fs.promises.writeFile(r.filePath, await pw.webContents.printToPDF({ printBackground: true, pageSize: 'A4' }));
    return r.filePath;
  } finally { pw.destroy(); fs.promises.rm(tmp, { force: true }).catch(() => {}); }
});

// Experiment: its compilers and geometry engine are the Experiment pack, downloaded by Scholar plans into userData\experiment
// (electron/xpack.js) instead of shipping with the app. The page gets signed links from Tempo's server and hands them over here.
const xpack = require('./xpack'), XP_DIR = path.join(app.getPath('userData'), 'experiment'), TOOLS = xpack.tools(XP_DIR);
let xpJob = null; // the download in progress: { ctl: AbortController }
ipcMain.handle('xp:status', e => { own(e); return { ...xpack.status(XP_DIR), busy: !!xpJob }; });
ipcMain.handle('xp:install', async (e, manifest, urls) => {
  own(e);
  if (xpJob) throw new Error('The Experiment pack is already downloading.');
  xpJob = { ctl: new AbortController() };
  try { return await xpack.install({ manifest, urls, dir: XP_DIR, signal: xpJob.ctl.signal, onProgress: p => { if (!e.sender.isDestroyed()) e.sender.send('xp:progress', p); } }); }
  catch (x) { throw new Error(xpJob.ctl.signal.aborted ? 'Download cancelled.' : x.message); }
  finally { xpJob = null; }
});
ipcMain.handle('xp:cancel', e => { own(e); xpJob?.ctl.abort(); return true; });
ipcMain.handle('xp:remove', async e => {
  own(e);
  if (xpJob || running) throw new Error('Wait for the download or the running program to finish first.');
  return xpack.remove(XP_DIR);
});
// Experiment › Coding: one program at a time; save and open use the system file dialogs, so the page never picks a path itself.
const code = require('./coderun');
let running = null;
ipcMain.handle('code:langs', e => { own(e); return code.langs(TOOLS); });
ipcMain.handle('code:run', async (e, q) => {
  own(e);
  if (running) throw new Error('A program is already running.');
  try { running = code.runCode({ lang: String(q?.lang), code: q?.code, stdin: q?.stdin, ms: q?.ms, tools: TOOLS }); return await running; } finally { running = null; }
});
const safeName = (n, ext) => (String(n || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/[. ]+$/, '').trim().slice(0, 80) || 'main') + (/^\w{1,4}$/.test(ext) ? '.' + ext : '');
ipcMain.handle('code:save', async (e, name, ext, text) => {
  own(e);
  if (typeof text !== 'string' || text.length > code.LIMITS.code) throw new Error('Nothing to save.');
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Save code', defaultPath: path.join(app.getPath('documents'), safeName(name, ext)) });
  if (r.canceled || !r.filePath) return null;
  await fs.promises.writeFile(r.filePath, text, 'utf8'); return r.filePath;
});
ipcMain.handle('code:open', async e => {
  own(e);
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Open code', properties: ['openFile'], filters: [{ name: 'Code', extensions: ['c', 'h', 'cpp', 'cc', 'hpp', 'py', 'js', 'txt'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const f = r.filePaths[0], st = await fs.promises.stat(f);
  if (st.size > code.LIMITS.code) throw new Error('That file is too big to open here.');
  return { name: path.basename(f), text: await fs.promises.readFile(f, 'utf8') };
});

// Window frame: the page draws the title bar; Windows draws the caption buttons in the colours the page sends.
const BAR_H = 36, isHex = c => /^#[0-9a-f]{6}$/i.test(c);
ipcMain.handle('win:theme', (e, bg, fg) => { own(e); if (!win || !isHex(bg) || !isHex(fg)) return false; win.setTitleBarOverlay({ color: bg, symbolColor: fg, height: BAR_H }); return true; });
// F11 style (Settings): borderless full screen, or "keep title bar" = maximise with the frame and caption buttons kept.
let fsBorder = false;
const toggleFull = () => {
  if (!win) return;
  if (!fsBorder || win.isFullScreen()) return win.setFullScreen(!win.isFullScreen());
  if (win.isMaximized()) win.unmaximize(); else win.maximize();
};
ipcMain.handle('win:full', (e, toggle, border) => { own(e); if (typeof border === 'boolean') fsBorder = border; if (toggle) toggleFull(); return !!win?.isFullScreen(); });
// Closing the window asks the page first, so it can offer the "where was I?" note. The page answers app:hold at once and
// app:close when done; a page that does not answer within 1.5 s (still loading, stuck, on the Spotify consent page) does not
// keep the window open. app.quit() (smoke test, test runners) and Windows shutting down skip the question.
let closeOk = false, closeT = 0;
const fromApp = e => { try { own(e); } catch { return false; } return !!win && !win.isDestroyed() && e.sender === win.webContents; };
ipcMain.on('app:hold', e => { if (fromApp(e)) clearTimeout(closeT); });
ipcMain.on('app:close', e => { if (!fromApp(e)) return; clearTimeout(closeT); closeOk = true; win.close(); });
app.on('before-quit', () => { closeOk = true; });

// Now playing on this PC (any app, no account). Started with the window; the page asks for the last state when it loads.
let media = null, nowPlaying = { on: false };
ipcMain.handle('media:state', e => { own(e); return nowPlaying; });
ipcMain.handle('media:cmd', (e, c) => { own(e); media?.cmd(String(c)); return true; });

// Desk buddy: a small transparent, always-on-top, never-focused window that walks along the taskbar. Its page drives
// everything; main only moves the window, switches click-through off while the pointer is over the sprite, relays the
// study state the app window sends, and reports how long the PC has been idle (so the buddy can nap).
const BUDDY_W = 240, BUDDY_H = 250;
let buddy = null, buddyCfg = null;
const areas = () => screen.getAllDisplays().map(d => d.workArea);
const toBuddy = (ch, v) => { if (buddy && !buddy.isDestroyed()) buddy.webContents.send(ch, v); };
const isBuddy = e => buddy && !buddy.isDestroyed() && e.sender === buddy.webContents;
const showApp = () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
function buddyOpen(cfg) {
  buddyCfg = cfg;
  if (buddy && !buddy.isDestroyed()) return toBuddy('buddy:cfg', cfg);
  const wa = screen.getPrimaryDisplay().workArea;
  buddy = new BrowserWindow({
    width: BUDDY_W, height: BUDDY_H, x: wa.x + wa.width - BUDDY_W - 120, y: wa.y + wa.height - BUDDY_H, show: false,
    transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, focusable: false, hasShadow: false, backgroundColor: '#00000000', title: 'Tempo buddy',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'buddy-preload.js') },
  });
  buddy.setIgnoreMouseEvents(true, { forward: true }); // clicks pass through to the desktop except on the sprite (see buddy:mouse)
  buddy.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  buddy.webContents.on('will-navigate', e => e.preventDefault());
  buddy.once('ready-to-show', () => buddy?.showInactive());
  const idleT = setInterval(() => toBuddy('buddy:idle', powerMonitor.getSystemIdleTime()), 15000);
  buddy.on('closed', () => { clearInterval(idleT); buddy = null; });
  buddy.loadURL(ORIGIN + '/companion.html');
}
const buddyClose = () => { if (buddy && !buddy.isDestroyed()) buddy.destroy(); buddy = null; };
// From the app window: show or hide (cfg null), and the study state the buddy reacts to.
ipcMain.handle('buddy:set', (e, cfg) => {
  own(e);
  if (!cfg || typeof cfg !== 'object' || process.env.TEMPO_SMOKE) { buddyClose(); return false; }
  buddyOpen({ skin: ['ember', 'jiren'].includes(cfg.skin) ? cfg.skin : 'pink', name: String(cfg.name || '').slice(0, 40) }); return true;
});
ipcMain.on('buddy:state', (e, st) => { try { own(e); } catch { return; } if (st && typeof st === 'object') toBuddy('buddy:state', st); });
// From the buddy window only.
ipcMain.handle('buddy:hello', e => (isBuddy(e) ? { cfg: buddyCfg, areas: areas(), idle: powerMonitor.getSystemIdleTime() } : null));
ipcMain.on('buddy:move', (e, x, y) => { if (isBuddy(e) && Number.isFinite(x) && Number.isFinite(y)) buddy.setPosition(Math.round(x), Math.round(y)); });
ipcMain.on('buddy:mouse', (e, on) => { if (isBuddy(e)) buddy.setIgnoreMouseEvents(!on, { forward: true }); });
ipcMain.on('buddy:open', e => { if (isBuddy(e)) showApp(); });
ipcMain.on('buddy:menu', (e, walking) => {
  if (!isBuddy(e)) return;
  Menu.buildFromTemplate([
    { label: 'Open Tempo', click: showApp },
    { label: 'Walk around', type: 'checkbox', checked: !!walking, click: () => toBuddy('buddy:cmd', walking ? 'stay' : 'walk') },
    { label: 'Nap time', click: () => toBuddy('buddy:cmd', 'nap') },
    { type: 'separator' },
    { label: 'Send home', click: () => { buddyClose(); if (win && !win.isDestroyed()) win.webContents.send('buddy:closed', true); } },
  ]).popup({ window: buddy });
});

function serve() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let p; try { p = decodeURIComponent(new URL(req.url, ORIGIN).pathname); } catch { p = '/'; }
      if (p === '/') p = '/index.html';
      if (p === '/auth/callback') { // the browser coming back from Google sign-in
        const q = new URL(req.url, ORIGIN).searchParams, code = q.get('code') || '', ok = authWait && /^[\w-]{8,200}$/.test(code);
        if (ok) { authEnd(null, code); showApp(); } else if (q.get('error')) authEnd('Google sign-in was not completed.');
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
        return res.end(AUTH_PAGE(ok ? 'Signed in to Tempo' : 'Sign-in did not finish'));
      }
      const wd = p.startsWith('/wallpaper/') && wallDir();
      if (p === '/wallpaper/') { // the break room asks which wallpapers exist
        const list = wd ? fs.readdirSync(wd).filter(f => WALL.test(f)) : [];
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(list));
      }
      // Only the app's own front-end files and wallpaper pictures are reachable; nothing else in the package is served.
      const name = wd && path.basename(p);
      if (wd && !(WALL.test(name) && p === '/wallpaper/' + name)) { res.writeHead(404); return res.end(); }
      // assets: only the shipped folders, plain names (no dots in folder names, so no way out of them)
      // the geometry engine comes from the installed Experiment pack (exactly its two files)
      const xp = !wd && /^\/xp\/jsxgraph\/(jsxgraph(core\.js|\.css))$/.exec(p)?.[1];
      if (!wd && !xp && !/^\/((index|companion)\.html|(css|js)\/[\w-]+\.(css|js)|assets\/(buddy|capri|frames|type|icons)(\/[\w-]+)*\/[\w-]+\.(png|webp|ttf|wav|svg))$/.test(p)) { res.writeHead(404); return res.end(); }
      fs.readFile(wd ? path.join(wd, name) : xp ? path.join(xpack.jsx(XP_DIR), xp) : path.join(ROOT, p), (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': MIME[path.extname(p).toLowerCase()], 'cache-control': wd || p.startsWith('/assets/') ? 'max-age=3600' : 'no-store' }); res.end(data);
      });
    });
    srv.once('error', reject);
    srv.listen(PORT, '127.0.0.1', () => { step(`file server listening on ${ORIGIN}`); resolve(srv); });
  });
}

function open() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 880, minHeight: 600, backgroundColor: '#05060a', title: 'Tempo', show: !process.env.TEMPO_SMOKE && !process.env.TEMPO_BG,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#16181c', symbolColor: '#f0eee6', height: BAR_H },
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  step('window created');
  if (process.env.TEMPO_BG) win.showInactive(); // test runs: show the app without taking focus from what the user is doing
  // F11 is full screen: no title bar, no frame (or maximised with the bar kept, see toggleFull). The page hides its bar on the event.
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { e.preventDefault(); toggleFull(); } });
  for (const [ev, on] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(ev, () => win.webContents.send('win:full', on));
  if (!media && !process.env.TEMPO_SMOKE) {
    media = require('./media').startMedia(s => { nowPlaying = s; if (win && !win.isDestroyed()) win.webContents.send('media:state', s); });
    app.on('will-quit', () => media.stop());
  }
  // Permissions (folder access for the Obsidian vault, clipboard) go to the app's own pages only, never to a popup or remote site.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(wc.getURL().startsWith(ORIGIN + '/')));
  // The rest screen's visualiser listens to the PC's sound output (Windows loopback). No picker; only the app's own page may ask.
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    if (!req.securityOrigin?.startsWith(ORIGIN)) return cb({});
    desktopCapturer.getSources({ types: ['screen'] }).then(s => cb(s[0] ? { video: s[0], audio: 'loopback' } : {})).catch(() => cb({}));
  });
  // New windows open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/.test(url)) shell.openExternal(url); // mailto: the feedback "Email us" link
    return { action: 'deny' };
  });
  // The main window only ever shows the app itself, plus the Spotify consent page on its way back to the app.
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(ORIGIN + '/') || url.startsWith('https://accounts.spotify.com/')) return;
    e.preventDefault(); if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
  });
  win.on('close', e => {
    if (closeOk) return;
    e.preventDefault(); clearTimeout(closeT);
    closeT = setTimeout(() => { closeOk = true; if (win && !win.isDestroyed()) win.close(); }, 1500);
    win.webContents.send('app:closing');
  });
  win.on('session-end', () => { closeOk = true; }); // Windows logging off or shutting down: never hold it up
  win.on('closed', () => { clearTimeout(closeT); win = null; buddyClose(); }); // the buddy never outlives the app
  screen.on('display-metrics-changed', () => toBuddy('buddy:areas', areas()));
  win.loadURL(ORIGIN + '/'); step('page requested');
  if (process.env.TEMPO_SMOKE) { // packaging self-check: load the page, report what it sees, exit
    win.webContents.once('did-finish-load', async () => {
      const r = await win.webContents.executeJavaScript(`(async () => { let files = 'no bridge'; if (window.tempoApp) { try { await tempoApp.notes.write('_smoke/check.txt', 'ok'); await tempoApp.notes.remove('_smoke/check.txt'); files = 'ok'; } catch (e) { files = e.message; } } return JSON.stringify({ logic: !!window.TempoLogic, pages: Object.keys(PAGES).length, survey: !document.querySelector('#onboard').hidden || !document.querySelector('#app').hidden, files }); })()`).catch(e => 'ERR ' + e.message);
      console.log('TEMPO_SMOKE ' + r); app.quit();
    });
  }
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    step(`electron ready (${app.isPackaged ? 'packaged' : 'dev'})`);
    try { await serve(); } catch (e) {
      dialog.showErrorBox('Tempo could not start', `Port ${PORT} is being used by another program. Close it and start Tempo again.\n\n${e.message}`);
      return app.quit();
    }
    open();
  });
}
