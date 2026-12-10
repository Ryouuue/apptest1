// The page's only doors into the desktop shell: note files (Documents\Tempo Notes), boot details for the loading screen,
// the window frame (title bar colours, full screen), what is playing on this PC, and the desk buddy.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const listen = ch => fn => { ipcRenderer.on(ch, (_, v) => fn(v)); };
contextBridge.exposeInMainWorld('tempoApp', {
  notes: {
    write: (rel, text) => ipcRenderer.invoke('notes:write', rel, text),
    remove: rel => ipcRenderer.invoke('notes:remove', rel),
    reveal: rel => ipcRenderer.invoke('notes:reveal', rel),
  },
  boot: () => ipcRenderer.invoke('boot:info'),
  // Safety copy of saved data in userData (main.js): read once at start, written a moment after saves.
  store: { read: () => ipcRenderer.sendSync('store:read'), save: json => ipcRenderer.send('store:save', json) },
  // Google sign-in: opens the system browser on the Supabase authorize URL and resolves to the returned code.
  auth: { google: url => ipcRenderer.invoke('auth:google', url), cancel: () => ipcRenderer.send('auth:cancel') },
  slides: id => ipcRenderer.invoke('slides:text', id), // a public Google Slides deck's text, by deck id
  pdf: { save: (html, name) => ipcRenderer.invoke('pdf:save', html, name) }, // resolves to the saved path, or null when cancelled
  // Experiment › Coding: the offline compilers. run({ lang, code, stdin, ms }) → { ok, phase, stdout, stderr, warnings, exit, ms, timedOut, cut }
  code: {
    langs: () => ipcRenderer.invoke('code:langs'),
    run: q => ipcRenderer.invoke('code:run', q),
    save: (name, ext, text) => ipcRenderer.invoke('code:save', name, ext, text),
    open: () => ipcRenderer.invoke('code:open'),
  },
  // Experiment pack: status() → { installed, version, bytes, busy }; install(manifest, urls) with onProgress({ phase, done, total }).
  xp: {
    status: () => ipcRenderer.invoke('xp:status'),
    install: (manifest, urls) => ipcRenderer.invoke('xp:install', manifest, urls),
    cancel: () => ipcRenderer.invoke('xp:cancel'),
    remove: () => ipcRenderer.invoke('xp:remove'),
    onProgress: listen('xp:progress'),
  },
  win: {
    theme: (bg, fg) => ipcRenderer.invoke('win:theme', bg, fg),
    full: (toggle, border) => ipcRenderer.invoke('win:full', !!toggle, typeof border === 'boolean' ? border : undefined),
    onFull: listen('win:full'),
    // Closing: main asks first; the page holds the window at once (else main closes after 1.5 s), then says go ahead with close().
    onClosing: fn => { ipcRenderer.on('app:closing', () => { ipcRenderer.send('app:hold'); fn(); }); },
    close: () => ipcRenderer.send('app:close'),
  },
  buddy: { // the desk buddy window: show/hide, the study state it reacts to, and word when the user sends it home
    set: cfg => ipcRenderer.invoke('buddy:set', cfg),
    state: st => ipcRenderer.send('buddy:state', st),
    onClosed: listen('buddy:closed'),
  },
  media: {
    state: () => ipcRenderer.invoke('media:state'),
    cmd: c => ipcRenderer.invoke('media:cmd', c),
    on: listen('media:state'),
  },
});
