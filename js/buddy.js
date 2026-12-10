// Desk buddy, app side: opens the bought buddy on the desktop (Electron only; companion.html runs it) and keeps it posted
// about the study state it reacts to (focus timer, to-dos, streak). The browser build has no desktop, so it only explains.
'use strict';
(() => {
  const api = window.tempoApp?.buddy;
  let last = '';
  function push(force) {
    if (!api || !worn('buddy') || !S.profile) return;
    const t = S.timer || {}, td = today(), open = S.tasks.filter(x => !x.done);
    const st = { name: S.profile.name, run: !!t.running, mode: t.mode || 'focus', open: open.length, late: open.filter(x => x.due && x.due < td).length, today: open.filter(x => x.due === td).length,
      done: S.todo.doneCount, sessions: S.sessions.length, streak: stats().streak, lock: !!S.todo.lock };
    const j = JSON.stringify(st); if (!force && j === last) return;
    last = j; api.state(st);
  }
  // Called after equipping or removing a buddy, and at start-up.
  window.buddyApply = quiet => {
    const id = worn('buddy');
    if (!api) { if (id && S.profile && !quiet) toast('Your desk buddy lives on the desktop. Open the Tempo app to meet her.'); return; }
    api.set(id && S.profile ? { skin: buddySkin(id), name: S.profile.name } : null).then(() => setTimeout(() => push(true), 1500), () => {});
  };
  api?.onClosed(() => { S.look.buddy = ''; save(); if (cur === 'shop' || cur === 'profile') go(cur); toast('Your desk buddy went home. Bring her back from your profile locker.'); });
  setInterval(push, 3000);
})();
