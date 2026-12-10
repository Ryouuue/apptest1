// Progress (graphs, heatmap, profile, momentum, achievements) and Settings.
'use strict';
(() => {
  function heat() {
    const t = today(), start = L.addDays(L.weekStart(t), -77), goal = S.profile.daily, by = {};
    for (const s of S.sessions) by[s.d] = (by[s.d] || 0) + s.m;
    let h = '';
    for (let i = 0; i < 84; i++) { const k = L.addDays(start, i), m = by[k] || 0; h += k > t ? '<i style="opacity:.3"></i>' : `<i class="${m >= goal ? 'l3' : m >= goal / 2 ? 'l2' : m ? 'l1' : ''}" title="${k}: ${m} min"></i>`; }
    return `<div class="heat" role="img" aria-label="Study minutes for the last 12 weeks">${h}</div>`;
  }
  ACT.retake = () => startOnboarding(true);

  PAGES.progress = {
    render(root) {
      const p = S.profile, st = stats(), lv = L.levelOf(S.xp), got = L.ACH.filter(a => S.ach[a.id]).length;
      const avg = S.quizzes.length ? Math.round(S.quizzes.reduce((n, q) => n + q.score / q.total, 0) / S.quizzes.length * 100) : null;
      root.innerHTML = `<div class="ph"><h1>Progress</h1><span class="chip">Level ${lv.level} · ${lv.into} / ${lv.span} XP</span><span class="right row" style="gap:8px"><button class="btn sm ghost" data-act="recap">Weekly recap</button><button class="btn sm ghost" data-act="retake">Retake survey</button></span></div>
        <section class="stats" style="margin-bottom:18px"><div class="stat"><span class="flame" style="font-size:22px">${emo('🔥')}</span><div class="big">${st.streak} <small>days</small></div><small>Daily streak</small></div>
          <div class="stat"><span style="font-size:22px">${emo('⏱️')}</span><div class="big">${st.totalMin} <small>min</small></div><small>${st.sessions} study sessions</small></div>
          <div class="stat"><span style="font-size:22px">${emo('❓')}</span><div class="big">${avg == null ? '–' : avg + '%'}</div><small>${st.quizzes} quizzes, average score</small></div>
          <div class="stat"><span style="font-size:22px">${emo('🗓️')}</span><div class="big">${st.weeks} <small>weeks</small></div><small>Weekly streak</small></div></section>
        <div class="grid2"><section class="card"><h2>Last 14 days <span class="muted right" style="font:500 13px var(--font)">goal ${p.daily} min a day</span></h2>${barChart(14)}</section>
          <section class="card"><h2>Last 12 weeks</h2>${heat()}<p class="muted" style="margin-top:12px">Darker squares are days closer to the daily goal. Weeks run top to bottom, Monday first.</p></section></div>
        <div class="grid2"><section class="card"><h2>${p.archetype} <span class="chip right">${p.style} learner</span></h2><div style="display:grid;justify-items:center">${radar(p, 330)}</div>${vakBars(p)}</section>
          <section class="card"><h2>Momentum</h2>
            <div class="quest"><span class="e">🧊</span><div class="grow"><b>${S.freezes} of 2 streak freezes</b><br><small class="muted">A freeze covers one missed day automatically. Clear all daily quests to earn one.</small></div></div>
            <div class="quest"><span class="e">🗝️</span><div class="grow"><b>${S.chests} quest chests opened</b><br><small class="muted">Three small quests reset every midnight.</small></div></div>
            <div class="quest"><span class="e">🧩</span><div class="grow"><b>${st.lessons} lessons finished</b><br><small class="muted">${st.chapters} chapters done across ${S.courses.length} course${S.courses.length === 1 ? '' : 's'}.</small></div></div>
            <div class="quest"><span class="e">🃏</span><div class="grow"><b>${st.reviews} flashcard reviews</b><br><small class="muted">${S.cards.filter(c => c.box >= 4).length} cards in long-term boxes.</small></div></div>
            <div class="row" style="margin-top:10px"><button class="btn sm" data-act="go" data-p="learn">Open Learn</button><button class="btn sm ghost" data-act="keys">Keyboard shortcuts</button></div></section></div>
        ${autopsyCard()}
        <section class="card"><h2>Achievements <span class="muted right" style="font:500 13px var(--font)">${got} of ${L.ACH.length}</span></h2>
          <div class="achs">${L.ACH.map(a => `<div class="ach ${S.ach[a.id] ? '' : 'lock'}" title="${S.ach[a.id] ? 'Unlocked ' + ago(S.ach[a.id]) : 'Locked'}"><span class="e">${emo(a.e)}</span><b>${a.n}</b><small>${a.d}</small></div>`).join('')}</div></section>`;
    },
  };

  // ---------- settings ----------
  ACT.fsStyle = el => { S.settings.fsBorder = !!el.dataset.v; save(); tempoApp.win.full(false, S.settings.fsBorder); sfx.tap(); go('settings'); };
  ACT.sfxTog = el => { S.settings.sfx = !S.settings.sfx; el.setAttribute('aria-checked', S.settings.sfx); save(); sfx.ok(); };
  ACT.sunTog = el => { S.settings.sunTheme = !S.settings.sunTheme; el.setAttribute('aria-checked', S.settings.sunTheme); save(); applyTheme(); sfx.pick(); };
  ACT.setGoal = el => { S.profile.daily = +el.dataset.v; save(); go('settings'); };
  ACT.logout = () => { noise.stop(); logout(); enterApp(); toast(`Logged out. Your account data stays on ${DEVICE}.`); };
  ACT.login = () => openAuth(null);
  // Feedback: saved on Tempo's server (5 a day); the developer reads it in the dashboard. Signed out, it asks for sign-in first.
  const FB_KINDS = [['idea', 'Idea'], ['bug', 'Bug'], ['complaint', 'Complaint'], ['other', 'Other']];
  ACT.fbKind = el => { for (const b of el.parentElement.children) { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); } sfx.tap(); };
  ACT.fbSend = async el => {
    const t = $('#fb-t'), body = t.value.trim(), kind = $('.fb-card [data-act="fbKind"].on')?.dataset.v || 'idea';
    if (!body) { t.focus(); replay(t, 'shake'); return toast('Write a few words first.', 'bad'); }
    if (!cloud.on()) return openAuth(() => go('settings'));
    el.disabled = true;
    try { await cloud.feedback(kind, body); t.value = ''; $('#fb-n').textContent = '0 / 2000'; sfx.ok(); toast('Thank you! Your feedback was sent.'); }
    catch (e) { toast(cloud.msg(e), 'bad'); }
    el.disabled = false;
  };
  ACT.fbMail = () => {
    const kind = $('.fb-card [data-act="fbKind"].on')?.dataset.v || 'idea';
    gmailTo(cloud.cfg.feedback_email || 'bima.artiono@gmail.com', `Tempo feedback (${kind})`, $('#fb-t')?.value.trim() || '');
  };
  addEventListener('input', e => { if (e.target.id === 'fb-t') $('#fb-n').textContent = `${e.target.value.length} / 2000`; });
  ACT.keysSave = () => {
    const spid = $('#spid').value.trim(), apply = () => { S.settings.spotifyId = spid; save(); sfx.ok(); go('settings'); toast('Saved.'); };
    spid !== S.settings.spotifyId ? requireLogin(apply) : apply(); // Spotify needs a Tempo account
  };
  ACT.exportData = () => {
    // Secrets never leave in a backup file.
    saveFile(`tempo-backup-${today()}.json`, JSON.stringify({ ...S, spotify: null }, null, 1), 'application/json');
    toast('Backup saved (Spotify sign-in left out).');
  };
  // Import keeps this account's sync memory, so the account's copy of the survey and notes is replaced too, not merged back.
  ACT.importData = () => {
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    inp.onchange = async () => {
      let d; try { d = JSON.parse(await inp.files[0].text()); } catch { return toast('That file is not a Tempo backup.', 'bad'); }
      if (!d || typeof d !== 'object' || !d.settings || !Array.isArray(d.sessions)) return toast('That file is not a Tempo backup.', 'bad');
      const m = modal(`<h2>Replace current data?</h2><p class="muted">Importing replaces the notes, board, sessions and profile in this account with the backup. This cannot be undone.</p>
        <div class="foot"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" id="imp-go">Replace with backup</button></div>`);
      $('#imp-go', m).onclick = () => { const spot = S.spotify; localStorage.setItem(KEY(user), JSON.stringify({ ...d, sync: S.sync })); S = load(); S.spotify = spot; saveNow(); closeModal(); enterApp(); toast('Backup imported.'); };
    };
    inp.click();
  };
  ACT.resetData = () => {
    const m = modal(`<h2>Erase everything?</h2><p class="muted">This deletes the profile, notes, board, courses, cards, sessions and streaks ${user ? 'in this account' : 'on ' + DEVICE}. It cannot be undone. Export a backup first if unsure.</p>
      <div class="foot"><button class="btn ghost" data-act="closeModal" autofocus>Keep my data</button><button class="btn danger" id="rst-go">Erase everything</button></div>`);
    $('#rst-go', m).onclick = () => { noise.stop(); clearTimeout(saveT); saveT = 0; const sy = S.sync; localStorage.removeItem(KEY(user)); S = load(); if (sy) S.sync = sy; saveNow(); closeModal(); enterApp(); }; // sync kept: the account copy is erased too
  };

  PAGES.settings = {
    render(root) {
      const s = S.settings, acc = user && accounts()[user], u = S.cloud?.ai;
      const sun = sunToday();
      const look = `<section class="card"><h2>Look and feel</h2><label class="f" style="margin-top:0">Language <span class="muted" style="text-transform:none;letter-spacing:0">· also sets Typing Sprint’s words</span></label>${window.langSeg?.() || ''}
          <label class="f">UI theme</label><div class="pick">${uiCards()}</div>
          ${ANDROID ? '' : `<label class="f">Fonts <span class="muted" style="text-transform:none;letter-spacing:0">· Classic brings back each theme’s earlier fonts</span></label>${typeSeg()}`}
          <label class="f">Colour <span class="muted" style="text-transform:none;letter-spacing:0">· Default keeps each UI theme’s own palette; the others repaint every UI theme</span></label><div class="pick pick4">${pickCards('theme', THEMES)}</div>
          <div class="row" style="margin-top:18px"><span class="grow"><b>Sound effects</b><br><small class="muted">Taps, sticky-note drops and celebration chimes</small></span><button class="tgl" role="switch" aria-label="Sound effects" aria-checked="${s.sfx}" data-act="sfxTog"></button></div>
          ${window.tempoApp?.win ? `<div class="row" style="margin-top:14px"><span class="grow"><b>Full screen (F11)</b><br><small class="muted">Borderless hides the title bar; Keep title bar maximises with the frame on</small></span><div class="seg">${[['', 'Borderless'], ['1', 'Keep title bar']].map(([v, t]) => `<button class="${!!v === !!s.fsBorder ? 'on' : ''}" aria-pressed="${!!v === !!s.fsBorder}" data-act="fsStyle" data-v="${v}">${t}</button>`).join('')}</div></div>` : ''}
          <div class="row sun-row" style="margin-top:14px"><span class="grow"><b>Follow the sun</b><br><small class="muted">Paper while the sun is up, Ink after it sets. ${sun.est ? 'Set a weather city for your real sunrise.' : `Today: light at ${sun.up}, dark at ${sun.down}.`}</small></span><button class="tgl" role="switch" aria-label="Follow the sun" aria-checked="${!!s.sunTheme}" data-act="sunTog"></button></div>
          <div class="row" style="margin-top:14px"><span class="grow"><b>Weather location</b><br><small class="muted">${s.geo ? esc(s.geo.name) : 'This device’s location'} · for the clock widget, the rest screen and sunrise</small></span><button class="btn sm ghost" data-act="wxSet">Change</button></div></section>`;
      const account = `<section class="card"><h2>Account and plan</h2>
          ${cloud.on() ? `<div class="row"><span class="ava">${avaHTML(S.profile?.name || user, '', '')}</span><span class="grow"><b>${esc(S.cloud?.name || S.profile?.name || user)}</b><br><small class="muted">${esc(user)} · Google account · ${cloud.online() ? 'synced with Tempo’s server' : 'offline, syncs when you reconnect'}</small></span><button class="btn sm ghost" data-act="logout">Sign out</button></div>`
          : user ? `<div class="row"><span class="ava">${esc((acc?.name || user)[0].toUpperCase())}</span><span class="grow"><b>${esc(acc?.name || user)}</b><br><small class="muted">${esc(user)} · old local account on ${DEVICE}</small></span><button class="btn sm ghost" data-act="logout">Log out</button></div>
            <p class="muted" style="margin-top:12px">Move this account to Google to keep your points, medals and items on Tempo’s server and join the leaderboard.</p><div class="row" style="margin-top:10px"><button class="btn sm" data-act="account">${GOOGLE_G} Continue with Google</button></div>`
          : `<p class="muted">Sign in with Google to keep your points, medals and shop items on Tempo’s server, join the leaderboard${ANDROID ? ', and keep the same progress on your phone and PC' : ', and unlock Tempo AI, Spotify and vault connections'}.</p><div class="row" style="margin-top:12px"><button class="btn sm" data-act="account">${GOOGLE_G} Continue with Google</button></div>`}
          <label class="f" style="margin-top:20px">Daily study goal</label><div class="seg">${[15, 30, 60, 120].map(v => `<button class="${S.profile.daily === v ? 'on' : ''}" aria-pressed="${S.profile.daily === v}" data-act="setGoal" data-v="${v}">${v} min</button>`).join('')}</div>
          <div style="margin-top:18px"><button class="btn sm ghost" data-act="retake">Retake the study survey</button></div></section>`;
      // No keys or models to pick: the AI runs on Tempo's server. The plan and token window come back with every answer.
      const ai = `<section class="card ai-card"><h2>AI tutor</h2><p class="muted">Tempo AI runs on Tempo’s server: no API keys and nothing to set up.${cloud.on() ? '' : ' Sign in with Google to use it.'}</p>
          ${cloud.on() ? `<div class="row" style="margin-top:14px"><span class="grow"><b>${esc(u ? u.label : 'Free')} plan</b><br>${u ? aiBattery() : ""}<br><small class="muted">${u ? esc(aiUsage(aiNow())) : 'Token use shows here after your first question.'}</small></span></div>` : ''}
          <ul class="ai-team">${[['tempo', 'Everyday questions and chat', 'every plan'], ['professor', 'Math, logic and reasoning', 'Pro and Scholar'], ['specialist', 'Advanced topics, grade 12 to university', 'Scholar']]
            .map(([k, t, p]) => `<li class="who-${k}"><b class="msg-who">${AI_NAMES[k]}</b><span class="grow">${t}</span><small class="muted">${p}</small></li>`).join('')}</ul>
          <p class="muted" style="margin-top:10px;font-size:12px">Free: 12k tokens every 3 h · Pro: 30k every 5 h · Scholar: 100k every 24 h. Paid plans are coming soon. Greetings cost no tokens.</p></section>`;
      const notes = `<section class="card"><h2>Notes and music</h2><label class="f" style="margin-top:0">Notes home</label><div class="pick">${pickCards('notes', NOTE_HOMES)}</div>
          <div style="margin-top:12px"><button class="btn sm ghost" data-act="vaultConnect">Connect an Obsidian vault folder</button></div>
          <label class="f" style="margin-top:20px">Spotify ${S.spotify ? '<span class="ok-chip">· connected</span>' : ''}</label>
          <div class="row">${S.spotify ? '<button class="btn sm" data-act="go" data-p="music">Open Music</button><button class="btn sm ghost" data-act="spOff">Disconnect Spotify</button>' : '<button class="btn sm" data-act="spConnect">Connect Spotify</button>'}</div>
          <p class="muted" style="margin-top:8px;font-size:12px">${SPOTIFY_ID ? "Sign in on Spotify's page. No keys or setup needed." : 'Add a Spotify Client ID below, then connect.'} Play and skip need Spotify Premium.</p>
          <details class="sp-own" ${s.spotifyId || !SPOTIFY_ID ? 'open' : ''}><summary class="muted">${SPOTIFY_ID ? 'Use your own Spotify app (optional)' : 'Your Spotify app'}</summary>
          <label class="sr" for="spid">Your Spotify Client ID</label><input class="inp" id="spid" value="${esc(s.spotifyId)}" placeholder="Client ID from developer.spotify.com/dashboard" autocomplete="off">
          <p class="muted" style="margin-top:8px;font-size:12px">Add <b>${esc(REDIRECT)}</b> as the app's redirect URI. ${SPOTIFY_ID ? "Leave empty to use Tempo's app." : ''}</p>
          <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="keysSave">Save</button></div></details></section>`;
      const fb = `<section class="card fb-card" style="grid-column:1/-1"><h2>Feedback</h2><p class="muted">A bug, an idea or a complaint? It goes straight to Tempo’s developer.</p>
          <div class="seg" role="radiogroup" aria-label="Kind of feedback" style="margin-top:12px">${FB_KINDS.map(([v, n], i) => `<button type="button" role="radio" aria-checked="${!i}" class="${i ? '' : 'on'}" data-act="fbKind" data-v="${v}">${n}</button>`).join('')}</div>
          <label class="sr" for="fb-t">Your message</label><textarea class="inp" id="fb-t" maxlength="2000" placeholder="What happened, or what would make Tempo better?" style="margin-top:12px"></textarea>
          <div class="row" style="margin-top:10px"><button class="btn sm" data-act="fbSend">Send feedback</button><button class="btn sm ghost" data-act="fbMail" title="Opens Gmail with your note, addressed to ${esc(cloud.cfg.feedback_email || 'bima.artiono@gmail.com')}">Email instead</button><small class="muted right" id="fb-n" aria-live="polite">0 / 2000</small></div></section>`;
      const data = `<section class="card" style="grid-column:1/-1"><h2>Your data</h2><p class="muted">${ANDROID ? 'Notes, cards and boards are stored on this phone; points and shop items also live on Tempo’s server. Back up before switching phones.' : 'Everything is stored on this PC. Back it up before moving to another computer.'}</p>
          <div class="row" style="margin-top:12px"><button class="btn sm ghost" data-act="exportData">Export backup</button><button class="btn sm ghost" data-act="importData">Import backup</button>${cloud.hasPanel() ? '<button class="btn sm ghost" data-act="devPanel" title="Ctrl+Shift+D">Developer panel</button>' : ''}<button class="btn sm ghost right" style="color:var(--bad)" data-act="resetData">Erase everything</button></div></section>`;
      // Android: account first (it carries the sync), no notes-vault or Spotify setup, no keyboard shortcuts.
      const order = ANDROID ? [account, look, ai, window.tourCard?.() || '', fb, data] : [look, account, ai, notes, window.tourCard?.() || '', fb, data];
      root.innerHTML = `<div class="ph"><h1>Settings</h1>${ANDROID ? '' : '<button class="btn sm ghost right" data-act="keys">Keyboard shortcuts</button>'}</div><div class="set">${order.join('')}</div>`;
    },
  };
})();
