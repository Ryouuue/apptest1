// Cloud: Google sign-in (Supabase Auth, PKCE through the system browser) and the server-owned economy.
// The server owns points, XP, focus time, medals and shop items ("server overrides client"). The app changes its own numbers at
// once so it feels instant, queues an event, and the server's answer replaces the local numbers once the queue is empty.
// Buying waits for the server: price, balance and ownership are checked there in one step. Signed out, everything stays local.
'use strict';
(root => {
  const URL_ = 'https://mbdrkafxjrenltoaleyx.supabase.co', KEY_ = 'sb_publishable_w1UPp12X2Ml0hOAcb5FOqg_i8f-D2d_'; // publishable: safe to ship
  // Rank titles by global place: [last place in the band, id, name, emoji]. The Developer title comes from the server role.
  const RANKS = [[1, 'maestro', 'Maestro', '👑'], [3, 'virtuoso', 'Virtuoso', '🏆'], [5, 'soloist', 'Soloist', '🎻'], [10, 'firstchair', 'First Chair', '🎼'], [100, 'inrhythm', 'In Rhythm', '🥁']];
  const rankTitle = place => (place >= 1 && RANKS.find(r => place <= r[0])) || null;
  const roleTitles = role => (role === 'dev' ? [['dev', 'Developer', '🛠️']] : []);
  const hrs = m => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };

  // The server's numbers replace the app's. Medals won in the developer preview stay on screen; the real ones go to its backup.
  function applyState(S, st) {
    S.pts = st.pts; S.xp = st.xp; S.owned = { ...(st.owned || {}) };
    const med = { ...(st.medals || {}) };
    if (S.dev?.achBak) S.dev.achBak = med; else S.ach = med;
    S.cloud = { ...(S.cloud || {}), role: st.role, pts_total: st.pts_total, study_min: st.study_min, streak: st.streak, name: st.name, country: st.country, region: st.region,
      avatar: st.avatar_url, gpic: st.google_pic, look: st.look, joined: st.joined, imported: st.imported, gift: st.gift, tutorial: st.tutorial, grank: st.grank || 0, at: Date.now() };
    return S;
  }
  // After a sync: drop the events the server has, remember refused medals for today, and apply its numbers once nothing waits.
  function settle(S, sent, st, day) {
    const ids = new Set(sent);
    S.cq = (S.cq || []).filter(e => !ids.has(e.id));
    for (const m of st.denied || []) (S.achNo ||= {})[m] = day;
    if (S.cq.length) return false;
    applyState(S, st); return true;
  }
  const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function pkce() {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    return { verifier, challenge: b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))) };
  }
  // ---------- the survey, notes and topics follow the account (table sync_items) ----------
  // S.sync = { at: newest server stamp pulled, h: { 'kind:id': hash of the copy last sent or pulled, 'x' once deleted } }.
  // An item whose hash differs was changed here and goes up; one in h but gone from the app goes up as deleted.
  // Notes read from an Obsidian vault stay out: the vault files are their own copy.
  const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : x)); // key order differs after a round trip through jsonb
  function hash(s) { // cyrb53
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const syncItems = S => [...(S.profile ? [['profile', 'me', S.profile]] : []), ...S.notes.filter(n => !n.v).map(n => ['note', n.id, n]), ...S.topics.map(t => ['topic', t.id, t])];
  const stamp = d => (d && (d.upd || d.at)) || 0; // when it was last edited, by the device that edited it
  const tooBig = j => j.includes('\\u0000') || (j.length > 130000 && new TextEncoder().encode(j).length > 390000); // the server refuses both
  function syncDiff(S) {
    const h = (S.sync ||= { at: 0, h: {} }).h, out = [], here = new Set();
    for (const [kind, id, data] of syncItems(S)) {
      const key = kind + ':' + id, j = canon(data), x = hash(j);
      here.add(key);
      if (h[key] !== x && !tooBig(j)) out.push({ key, h: x, row: { kind, id: String(id), data, del: false } });
    }
    for (const key in h) if (h[key] !== 'x' && !here.has(key)) { const i = key.indexOf(':'); out.push({ key, h: 'x', row: { kind: key.slice(0, i), id: key.slice(i + 1), data: null, del: true } }); }
    return out;
  }
  const syncSent = (S, out) => { for (const o of out) S.sync.h[o.key] = o.h; };
  // Rows from the server, oldest first. An item edited here since the last sync, and later than the server's copy, is kept (it goes up next).
  function syncApply(S, rows) {
    const st = (S.sync ||= { at: 0, h: {} });
    let changed = false;
    for (const r of rows) {
      st.at = Math.max(st.at, r.upd);
      const key = r.kind + ':' + r.id, list = r.kind === 'note' ? S.notes : r.kind === 'topic' ? S.topics : null;
      if (!list && r.kind !== 'profile') continue;
      const cur = (list ? list.find(x => x.id === r.id) : S.profile) || null, mine = cur ? hash(canon(cur)) : 'x', x = r.del ? 'x' : hash(canon(r.data));
      if (mine === x) { st.h[key] = x; continue; }
      if (cur && st.h[key] !== mine && stamp(cur) > stamp(r.data)) continue;
      st.h[key] = x; changed = true;
      if (r.del) { if (list) list.splice(list.indexOf(cur), 1); else S.profile = null; }
      else if (!list) S.profile = r.data;
      else if (cur) { for (const k of Object.keys(cur)) if (!(k in r.data)) delete cur[k]; Object.assign(cur, r.data); } // in place: an open editor keeps its note
      else list.push(r.data);
    }
    return changed;
  }
  const pure = { RANKS, rankTitle, roleTitles, hrs, applyState, settle, b64url, pkce, syncDiff, syncSent, syncApply };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ---------- browser ----------
  const SESS = 'tempo:cloud', CFG = 'tempo:cfg', HEAD = { apikey: KEY_, 'content-type': 'application/json' };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
  let ses = read(SESS), busy = null, flushT = 0, backoff = 0, lookT = 0, refreshing = null, online = true;
  const cfg = { feedback_email: 'bima.artiono@gmail.com', ...read(CFG) };
  const keep = s => { ses = s; s ? localStorage.setItem(SESS, JSON.stringify(s)) : localStorage.removeItem(SESS); };
  const on = () => !!ses && user === ses.email;
  const fail = (code, status) => Object.assign(new Error(code), { code, status });
  const sessionOf = (j, prev = {}) => ({
    access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    uid: j.user?.id || prev.uid, email: (j.user?.email || prev.email || '').toLowerCase(), name: j.user?.user_metadata?.full_name || j.user?.user_metadata?.name || prev.name || '',
  });

  async function req(path, body, { auth = true, method = 'POST', prefer, ms = 15000 } = {}) {
    if (auth) { await fresh(); if (!ses) throw fail('signed_out'); }
    let r;
    try {
      r = await fetch(URL_ + path, { method, headers: { ...HEAD, ...(auth && { authorization: 'Bearer ' + ses.access_token }), ...(prefer && { prefer }) },
        body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    } catch (e) { throw fail(e?.name === 'TimeoutError' ? 'timeout' : 'offline'); }
    const t = await r.text(); let j = null;
    try { j = t ? JSON.parse(t) : null; } catch { /* not JSON */ }
    if (!r.ok) throw fail(j?.message || j?.error_description || j?.msg || 'http_' + r.status, r.status);
    return j;
  }
  // Access tokens last an hour; refresh a little early. A refused refresh token means signed out (data stays on this PC).
  function fresh() {
    if (!ses || ses.expires_at - 90 > Date.now() / 1000) return Promise.resolve();
    return (refreshing ||= req('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.refresh_token }, { auth: false })
      .then(j => keep(sessionOf(j, ses)))
      .catch(e => {
        if (e.status !== 400 && e.status !== 401) throw e;
        keep(null); toast('Signed out of Tempo’s server. Sign in with Google again to sync.', 'bad'); paint(true);
      })
      .finally(() => { refreshing = null; }));
  }

  // ---------- sign in / out ----------
  async function signIn() {
    if (!root.tempoApp?.auth) throw fail('desktop_only');
    const { verifier, challenge } = await pkce();
    const url = `${URL_}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(root.tempoApp.auth.redirect || location.origin + '/auth/callback')}&code_challenge=${challenge}&code_challenge_method=s256&prompt=select_account`;
    const code = await root.tempoApp.auth.google(url);
    const s = sessionOf(await req('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: verifier }, { auth: false }));
    if (!s.email || !s.uid) throw fail('no_email');
    // The account's data lives under its Google address; what is on screen moves in when that address has nothing on this PC yet.
    const was = user;
    saveNow();
    if (!localStorage.getItem(KEY(s.email))) { localStorage.setItem(KEY(s.email), JSON.stringify(S)); if (!was) localStorage.removeItem(KEY(null)); }
    keep(s); user = s.email; localStorage.setItem('tempo:session', user); S = load();
    await flush(); refreshPlan();
    await sync(); // the survey and notes come back, so a new or wiped PC skips the survey
    return s;
  }
  function signOut() {
    const s = ses; keep(null); clearTimeout(flushT); flushT = 0;
    if (s) fetch(URL_ + '/auth/v1/logout', { method: 'POST', headers: { ...HEAD, authorization: 'Bearer ' + s.access_token } }).catch(() => {});
  }

  // ---------- the event queue ----------
  // Events wait in S.cq (saved with the rest of the data), so nothing earned offline is lost; each has an id the server de-duplicates.
  function push(ev) {
    if (!on()) return;
    (S.cq ||= []).push({ id: crypto.randomUUID(), ...ev });
    if (S.cq.length > 500) S.cq.splice(0, S.cq.length - 500);
    save();
    if (!flushT && !busy) flushT = setTimeout(flush, 1200); // short batching window: one request for a burst of events
  }
  const imp = () => ({ p_pts: S.pts | 0, p_xp: S.xp | 0, p_min: S.sessions.reduce((n, x) => n + (x.m | 0), 0), p_medals: Object.keys(S.dev?.achBak || S.ach), p_owned: Object.keys(S.owned) });
  function flush() {
    clearTimeout(flushT); flushT = 0;
    if (!on()) return Promise.resolve();
    if (busy) return busy;
    const who = user;
    busy = (async () => {
      let batch = [];
      try {
        do {
          batch = (S.cq ||= []).slice(0, 50);
          let st = await req('/rest/v1/rpc/sync', { batch, tz_min: -new Date().getTimezoneOffset() });
          if (user !== who) return;
          if (!st.imported) st = { ...await req('/rest/v1/rpc/import_local', imp()), denied: st.denied }; // first sign-in: bring progress along, capped
          const before = sig();
          if (settle(S, batch.map(e => e.id), st, today())) { if (!S.cloud.synced) firstSync(st); paint(sig() !== before); if (S.profile) checkAch(); } // sign-in and leaderboard medals
          backoff = 0; net(true);
        } while (S.cq.length && on() && user === who);
      } catch (e) {
        if (user !== who) return;
        if (e.status === 400 && batch.length && e.code !== 'too_many') S.cq.splice(0, batch.length); // a batch the server refuses would jam the queue for good; the daily cap waits instead
        else if (e.code !== 'signed_out') { backoff = Math.min(60e3, backoff ? backoff * 2 : 3e3); flushT = setTimeout(flush, backoff); net(false); }
      } finally {
        busy = null; save();
        if (S.cq?.length && on() && !flushT) flushT = setTimeout(flush, 1200);
      }
    })();
    return busy;
  }
  // Profile basics the leaderboard shows, sent once after the first sync on this PC.
  function firstSync(st) {
    S.cloud.synced = true;
    const name = (S.profile?.name || ses.name || '').slice(0, 60), arch = (S.profile?.archetype || '').slice(0, 40);
    if ((name && name !== st.name) || arch) profile({ name: name || st.name, archetype: arch }).catch(() => {});
    lookSync();
  }
  const sig = () => [S.pts, S.xp, Object.keys(S.ach).length, Object.keys(S.owned).length].join();
  function net(ok) { if (ok === online) return; online = ok; if (!$('#app').hidden) chrome(); }
  // Fresh numbers on screen: the top bar always; open pages that show them when they changed and nothing is open on top.
  function paint(changed) {
    if ($('#app').hidden) return;
    chrome();
    const w = $('#shpPts'); if (w) w.textContent = S.pts;
    if (changed && ['profile', 'progress', 'leaderboard'].includes(cur) && !$('.scrim:not(.out)') && !$('.pop')) go(cur);
  }

  // ---------- survey, notes and topics: pull what changed elsewhere (at sign-in, start and every few minutes), send what changed here ----------
  let syncing = null, syncT = 0, fullWarned = false;
  function sync(pull = true) {
    clearTimeout(syncT); syncT = 0;
    if (!on()) return Promise.resolve(false);
    if (syncing) return syncing.then(() => sync(pull));
    const who = user;
    const run = (async () => {
      let changed = false;
      try {
        if (pull) {
          const since = Math.max(0, (S.sync?.at || 0) - 5000); // a little overlap: a write stamped just before the last pull may commit after it
          for (let off = 0; ; off += 200) {
            const rows = await req(`/rest/v1/sync_items?select=kind,id,data,del,upd&upd=gte.${since}&order=upd.asc,kind.asc,id.asc&limit=200&offset=${off}`, undefined, { method: 'GET' });
            if (user !== who) return false;
            if (syncApply(S, rows)) changed = true;
            if (rows.length < 200) break;
          }
        }
        const out = syncDiff(S);
        for (let i = 0; i < out.length; i += 50) {
          const part = out.slice(i, i + 50);
          await req('/rest/v1/sync_items?on_conflict=user_id,kind,id', part.map(o => ({ user_id: ses.uid, ...o.row })), { prefer: 'resolution=merge-duplicates,return=minimal' });
          if (user !== who) return changed;
          syncSent(S, part);
        }
        if (changed || out.length || pull) saveNow();
      } catch (e) {
        if (e.code === 'sync_full' && !fullWarned) { fullWarned = true; toast(MSG.sync_full, 'bad'); }
      }
      return changed;
    })();
    // Cleared after the run settles: with nothing to send the run ends before this line, and clearing inside it would leave syncing set for good.
    return (syncing = run.finally(() => { syncing = null; }));
  }
  const syncSoon = () => { if (on() && !syncT) syncT = setTimeout(() => sync(false), 5000); }; // after saves: send only
  // What another PC changed shows at once: the survey ends if the profile came back, open notes re-draw unless something is being typed.
  function synced(changed) {
    if (!changed) return;
    if (!$('#onboard').hidden && S.profile && !ob?.retake) return enterApp();
    if (!$('#app').hidden && ['notes', 'home'].includes(cur) && !$('.scrim:not(.out)') && !$('.pop') && !document.activeElement?.closest?.('input,textarea,[contenteditable]')) go(cur);
  }

  // ---------- buying: the server checks price, balance and ownership in one step ----------
  async function buy(id) {
    if (!on()) throw fail('signed_out');
    await flush(); // points earned a moment ago reach the server first
    const rq = crypto.randomUUID(); // the same id on a retry, so a lost answer never charges twice
    for (let i = 0; ; i++) {
      try { const st = await req('/rest/v1/rpc/buy', { item: id, req: rq }); applyState(S, st); save(); return st; }
      catch (e) {
        if (e.code !== 'offline' || i >= 2) { if (e.code === 'not_enough' || e.code === 'owned') flush(); throw e; }
        await new Promise(r => setTimeout(r, 600 * (i + 1)));
      }
    }
  }

  // ---------- profile, look, leaderboard, feedback ----------
  function profile(fields) {
    if (!on()) return Promise.resolve();
    return req(`/rest/v1/profiles?id=eq.${ses.uid}`, fields, { method: 'PATCH', prefer: 'return=minimal' }).then(() => { Object.assign(S.cloud ||= {}, fields); save(); });
  }
  // What others see on the board: worn avatar, frame, background, medal title and banner. Only real (server-owned) things.
  function lookSync() {
    if (!on()) return;
    clearTimeout(lookT);
    lookT = setTimeout(() => {
      const look = {}, medals = S.dev?.achBak || S.ach;
      for (const k of ['avatar', 'frame', 'pfbg']) { const id = S.look?.[k]; if (id && S.owned[id]) look[k] = id; }
      if (S.look?.title && medals[S.look.title]) look.title = S.look.title;
      if (S.look?.banner) look.banner = S.look.banner;
      if (JSON.stringify(look) !== JSON.stringify(S.cloud?.look || {})) profile({ look }).catch(() => {});
    }, 700);
  }
  const cache = new Map();
  async function cached(key, ms, get, force) {
    const c = cache.get(key);
    if (!force && c && Date.now() - c.t < ms) return c.v;
    const v = await get(); cache.set(key, { t: Date.now(), v }); return v;
  }
  const board = (scope, force) => cached('b:' + scope, 60e3, () => req('/rest/v1/rpc/leaderboard', { scope, lim: 100 }), force);
  const player = (id, force) => cached('p:' + id, 60e3, () => req('/rest/v1/rpc/player', { pid: id }), force);
  const setPlace = (country, region) => profile({ country, region }).then(() => cache.clear());
  const feedback = (kind, body) => req('/rest/v1/rpc/send_feedback', { p_kind: kind, p_body: body });
  const feedbackList = () => req('/rest/v1/rpc/dev_feedback', { lim: 100 }); // developers only (the server refuses everyone else)
  const feedbackDone = id => req('/rest/v1/rpc/dev_feedback_done', { fid: id });
  // Tempo AI: the server holds the model key, picks the tutor and counts tokens; long answers can take a while.
  const ai = body => req('/functions/v1/ai', body, { ms: 120e3 });
  const devAi = (kind, arg = '') => req('/rest/v1/rpc/dev_ai', { kind, arg }); // developers: try a plan ('plan', 'free'|'pro'|'scholar'|'') or refill tokens
  async function dev(kind, arg = null) { const st = await req('/rest/v1/rpc/dev_grant', { kind, arg }); applyState(S, st); save(); paint(true); return st; }
  // The plan decides which tabs show: Experiment is Scholar only. Read at start, after sign-in and when a developer tries a plan;
  // the AI's answers carry it too (ai.js). The 'experiment' function checks the plan again before any download.
  const plan = () => (on() ? S.cloud?.plan || null : null);
  function setPlan(p) {
    if (!p || p === S.cloud?.plan) return;
    (S.cloud ||= {}).plan = p; save();
    if ($('#app').hidden) return;
    if (cur === 'experiment' && p !== 'scholar') go('home'); else chrome();
  }
  const refreshPlan = () => (on() ? req('/rest/v1/rpc/my_plan', {}).then(p => { setPlan(p); return p; }, () => plan()) : Promise.resolve(null));
  const xpPack = () => req('/functions/v1/experiment', {}, { ms: 30e3 }); // { plan, allowed, manifest, urls } for the Experiment pack
  const isDev = () => on() && S.cloud?.role === 'dev';
  const hasPanel = () => isDev() || (on() && !!S.owned?.admin); // the shop's "Admin." item opens the panel too (without points or levels)
  const stats = force => cached('stats', 300e3, () => req('/rest/v1/rpc/board_stats', {}), force);
  // Profile picture: an upload (any photo, cropped square and shrunk to 256 px WebP here), the Google picture, or none (shop avatar / initial).
  async function setPic(kind, blob) {
    if (!on()) throw fail('signed_out');
    let url = null;
    if (kind === 'upload') {
      await fresh();
      const path = `avatars/${ses.uid}/avatar.webp`;
      let r;
      try { r = await fetch(`${URL_}/storage/v1/object/${path}`, { method: 'POST', headers: { apikey: KEY_, authorization: 'Bearer ' + ses.access_token, 'content-type': 'image/webp', 'x-upsert': 'true', 'cache-control': '3600' }, body: blob, signal: AbortSignal.timeout(30000) }); }
      catch { throw fail('offline'); }
      if (!r.ok) throw fail('upload_failed', r.status);
      url = `${URL_}/storage/v1/object/public/${path}?v=${Date.now()}`; // a new ?v= so every viewer fetches the new picture
    } else if (kind === 'google') url = S.cloud?.gpic || null;
    await profile({ avatar_url: url });
    S.cloud.avatar = url; save(); cache.clear();
    return url;
  }

  const MSG = {
    offline: 'You are offline. This needs a connection to Tempo’s server.', signed_out: 'Sign in with Google first.', desktop_only: 'Google sign-in works in the Tempo desktop and Android apps.',
    not_enough: 'Not enough points on the server. Your balance was refreshed.', owned: 'You already own this. Your items were refreshed.', unknown_item: 'That item is not in the shop any more.',
    timeout: 'Tempo’s server took too long to answer. Try again in a moment.', upstream: 'The AI tutors are busy right now. Try again in a moment.', bad_request: 'That message could not be sent. Try a shorter one, or one picture at a time.',
    too_many: 'That is 5 notes today. Thank you! Send more tomorrow.', upload_failed: 'The picture did not upload. Try a smaller photo.', bad_feedback: 'Write a few words first.', forbidden: 'Only developers can do that.', sync_full: 'Your notes reached the 50 MB sync limit. New changes stay on this PC only.', no_email: 'That Google account has no email address.',
  };
  const msg = e => MSG[e?.code] || (/^Sign-in|^Google|^Bad sign-in/.test(e?.message) ? e.message : 'Something went wrong talking to Tempo’s server. Try again in a moment.');

  // Server settings (feedback address), refreshed once per start.
  req('/rest/v1/app_config?select=key,value', undefined, { auth: false, method: 'GET' })
    .then(rows => { for (const r of rows || []) cfg[r.key] = r.value; localStorage.setItem(CFG, JSON.stringify(cfg)); }).catch(() => {});
  if (on()) { flush(); refreshPlan(); sync().then(synced); } // fresh numbers, plan, survey and notes at start (the page paints them when they arrive)
  addEventListener('online', () => flush());
  setInterval(() => { if (on() && !document.hidden) { flush(); sync().then(synced); } }, 180e3); // picks up changes made on another PC
  addEventListener('focus', () => { if (on() && Date.now() - (S.cloud?.at || 0) > 60e3) flush(); });

  root.cloud = { ...pure, on, push, flush, signIn, signOut, buy, board, player, profile, setPlace, lookSync, feedback, feedbackList, feedbackDone, ai, devAi, dev, plan, setPlan, refreshPlan, xpPack, isDev, hasPanel, stats, setPic, sync, syncSoon, cfg, msg, online: () => online, email: () => ses?.email || '', uid: () => (on() ? ses.uid : '') };
})(typeof window !== 'undefined' ? window : globalThis);
