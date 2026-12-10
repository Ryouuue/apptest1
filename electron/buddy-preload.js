// The desk buddy window's only door into the shell: move itself, catch the pointer over the sprite, open the app,
// show its right-click menu, and hear its config, study state, idle time and display changes.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const CH = ['buddy:cfg', 'buddy:state', 'buddy:idle', 'buddy:areas', 'buddy:cmd'];
contextBridge.exposeInMainWorld('tempoBuddy', {
  hello: () => ipcRenderer.invoke('buddy:hello'),
  move: (x, y) => ipcRenderer.send('buddy:move', x, y),
  mouse: on => ipcRenderer.send('buddy:mouse', !!on),
  menu: walking => ipcRenderer.send('buddy:menu', !!walking),
  openApp: () => ipcRenderer.send('buddy:open'),
  on: (ch, fn) => { if (CH.includes(ch)) ipcRenderer.on(ch, (_, v) => fn(v)); },
});
