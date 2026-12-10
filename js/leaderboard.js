// Leaderboard: everyone signed in with Google, ranked by points ever earned (spending never lowers it); focus time breaks ties.
// Three boards: regional (same country and region), national (same country) and international. A podium for the top three,
// the list below with movement since your last look, rank titles (Maestro ... In Rhythm, plus Developer), and a
// player card like the Profile page for anyone you click. Data comes from cloud.js (cached a minute; the refresh button skips it).
'use strict';
(() => {
  ICON.refresh = 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7';
  const SCOPES = [['regional', 'Regional'], ['national', 'National'], ['global', 'International']];
  const BANNERS = ['dawn', 'mint', 'dusk', 'stars', 'ember', 'candy'];
  let scope = 'global', tick = 0, CC = null;

  const nm = p => p.name || 'Player';
  const okId = (id, type) => (shopItem(id)?.type === type ? id : ''); // only real shop items of the right kind are drawn
  const face = (p, cls = '') => `<span class="ava ${cls}">${avaHTML(nm(p), okId(p.look?.frame, 'frame'), okId(p.look?.avatar, 'avatar'), p.avatar_url)}</span>`;
  const date = t => (t ? new Date(t).toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const land = cc => { try { return cc ? new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) : ''; } catch { return cc || ''; } };
  const where = p => [p.region, land(p.country)].filter(Boolean).join(', ');
  const chip = (id, n, e) => `<span class="ldb-t t-${id}"><span aria-hidden="true">${e}</span>${n}</span>`;
  const titles = p => { const r = cloud.rankTitle(p.grank); return cloud.roleTitles(p.role).map(t => chip(...t)).join('') + (r ? chip(r[1], r[2], r[3]) : ''); };
  // Every ISO country the system knows a name for, A to Z by name.
  const countries = () => (CC ||= (() => {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' }), out = [];
    for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) {
      const c = String.fromCharCode(a, b); let n;
      try { n = dn.of(c); } catch { continue; }
      if (n && n !== c && !/^(EU|EZ|UN|QO|XA|XB|ZZ)$/.test(c)) out.push([c, n]);
    }
    return out.sort((x, y) => x[1].localeCompare(y[1]));
  })());

  // ---------- pieces ----------
  const SKEL = `<div class="ldb-skel" aria-hidden="true">${'<i></i>'.repeat(6)}</div><p class="sr" role="status">Loading the leaderboard…</p>`;
  const gate = (e, h, p, btn) => `<section class="card ldb-gate"><span class="ldb-gate-i" aria-hidden="true">${e}</span><h2>${h}</h2><p class="muted">${p}</p>${btn}</section>`;
  function podium(rows, me) {
    const [a, b, c] = rows;
    const col = (p, n) => (p
      ? `<button class="ldb-pod p${n} ${p.id === me ? 'me' : ''}" data-act="ldbPlayer" data-id="${p.id}" aria-label="${ord(n)}: ${esc(nm(p))}, ${p.pts} points${p.id === me ? ', you' : ''}">
          <span class="ldb-pod-who">${n === 1 ? '<span class="ldb-crown" aria-hidden="true">👑</span>' : ''}${face(p, 'ldb-ava-l')}<b>${esc(nm(p))}</b></span>
          <span class="ldb-pod-bar"><em>${ord(n)}</em><small class="mono">${p.pts} pts · ${cloud.hrs(p.study_min)}</small></span></button>`
      : `<div class="ldb-pod p${n} empty"><span class="ldb-pod-who"><span class="ava ldb-ava-l" aria-hidden="true">?</span><b class="muted">Open spot</b></span><span class="ldb-pod-bar"><em>${ord(n)}</em></span></div>`);
    return `<section class="card ldb-podium" aria-label="Top three"><div class="ldb-pods">${col(b, 2)}${col(a, 1)}${col(c, 3)}</div>
      ${a ? `<p class="ldb-win"><b>${a.id === me ? 'You lead this board!' : 'We have a leader!'}</b><br>${esc(nm(a))} holds the top spot with ${a.pts} points.</p>` : ''}</section>`;
  }
  function meCard(rows, me) {
    const p = rows.find(r => r.id === me); if (!p) return '';
    const above = rows.find(r => r.place === p.place - 1);
    return `<section class="card ldb-me"><h2>You</h2><div class="ldb-me-top">${face(p, 'ldb-ava-l')}<div><span class="ldb-place">#${p.place}</span><small class="muted">on this board · #${p.grank} worldwide</small></div></div>
      <div class="ldb-me-t">${titles(p) || '<span class="muted">Reach the top 100 worldwide for your first rank title.</span>'}</div>
      <dl class="ldb-me-n"><div><dt>Points</dt><dd class="mono">${p.pts}</dd></div><div><dt>Focus</dt><dd class="mono">${cloud.hrs(p.study_min)}</dd></div><div><dt>Level</dt><dd class="mono">${L.levelOf(p.xp).level}</dd></div></dl>
      <p class="muted ldb-gap">${above ? `${above.pts - p.pts + 1} point${above.pts - p.pts + 1 === 1 ? '' : 's'} to pass ${esc(nm(above))}` : 'Nobody above you. Keep the tempo.'}</p>
      <button class="btn sm ghost" data-act="ldbPlace">${icon('target', 15)} ${S.cloud?.country ? esc(where(S.cloud)) : 'Set your region'}</button></section>`;
  }
  const LEGEND = () => `<section class="card ldb-legend"><h2>Rank titles</h2><ul>${cloud.RANKS.map(([n, id, t, e]) => `<li>${chip(id, t, e)}<small class="muted">${n === 1 ? 'Number one' : 'Top ' + n}</small></li>`).join('')}
    </ul>
    <p class="muted ldb-note">Rank titles follow your worldwide place. Reaching the top 100, top 10, top 3 or first place also wins a medal for good: +25, +50, +100 and +200 points. Signing in wins +20.</p></section>`;
  function list(rows, me, seen) {
    const mv = p => { const was = seen[p.id]; return was == null ? '<i class="ldb-mv new" aria-hidden="true">•</i>' : was > p.place ? '<i class="ldb-mv up" aria-hidden="true">▲</i>' : was < p.place ? '<i class="ldb-mv dn" aria-hidden="true">▼</i>' : '<i class="ldb-mv" aria-hidden="true">–</i>'; };
    let gap = false;
    return `<section class="card ldb-table" aria-labelledby="lbTH"><h2 id="lbTH" class="sr">Rankings</h2>
      <div class="ldb-th" aria-hidden="true"><span>Place</span><span>Name</span><span>Joined</span><span>Focus time</span><span>Points</span></div>
      <ol class="ldb-list">${rows.map((p, i) => {
        const sep = !gap && i && p.place > rows[i - 1].place + 1 ? (gap = true, '<li class="ldb-sep" aria-hidden="true">···</li>') : '';
        return `${sep}<li><button class="ldb-row ${p.id === me ? 'me' : ''}" style="--i:${Math.min(i, 24)}" data-act="ldbPlayer" data-id="${p.id}" aria-label="${ord(p.place)}: ${esc(nm(p))}, ${p.pts} points, ${cloud.hrs(p.study_min)} focus time${p.id === me ? ', you' : ''}">
          <span class="ldb-pl">${mv(p)}<b>${ord(p.place)}</b></span><span class="ldb-who">${face(p)}<b>${esc(nm(p))}</b><span class="ldb-ts">${titles(p)}</span></span>
          <span class="muted ldb-c">${date(p.joined)}</span><span class="mono ldb-c">${cloud.hrs(p.study_min)}</span><span class="ldb-pts mono">${p.pts}<small>PTS</small></span></button></li>`;
      }).join('')}</ol></section>`;
  }

  // ---------- the page ----------
  async function draw(force) {
    const body = $('.ldb-body'); if (!body) return;
    const t = ++tick;
    if (!cloud.on()) return void (body.innerHTML = gate(ember(64, 0), 'Join the leaderboard', 'Sign in with Google and your points, focus time and medals count here, kept safe on Tempo’s server.', `<button class="btn" data-act="account">${GOOGLE_G} Continue with Google</button>`));
    if (scope !== 'global' && (!S.cloud?.country || (scope === 'regional' && !S.cloud?.region))) {
      return void (body.innerHTML = gate('🗺️', 'Where do you study?', `Pick your country${scope === 'regional' ? ' and region' : ''} to see this board. Other players see only that, never more.`, '<button class="btn" data-act="ldbPlace">Set my region</button>'));
    }
    if (force || !body.querySelector('.ldb-mid')) body.innerHTML = SKEL;
    let rows;
    try { rows = await cloud.board(scope, force); }
    catch (e) {
      if (t === tick && body.isConnected) body.innerHTML = gate('📡', 'Could not load the board', esc(cloud.msg(e)), '<button class="btn" data-act="ldbRefresh">Try again</button>');
      return;
    }
    if (t !== tick || !body.isConnected) return;
    const me = cloud.uid(), seen = (S.lbSeen ||= {})[scope] || {};
    // Three columns: Tempo's month and the week's rising stars on the left, the board in the middle, you and the titles on the right.
    body.innerHTML = rows.length
      ? `<aside class="ldb-left" aria-label="Tempo this month">${SKEL}</aside><div class="ldb-mid">${podium(rows, me)}${list(rows, me, seen)}</div><aside class="ldb-right">${meCard(rows, me)}${LEGEND()}</aside>`
      : gate('🌱', 'Nobody here yet', 'Be the first on this board. Finish a to-do or a focus block.', '<button class="btn" data-act="go" data-p="todo">Open to-do</button>');
    S.lbSeen[scope] = Object.fromEntries(rows.map(r => [r.id, r.place])); save();
    if (rows.length) side(t, force);
  }
  // Left column: players who joined over the last 30 days (a growing line), then this week's rising stars and the community's focus time.
  async function side(t, force) {
    let st;
    try { st = await cloud.stats(force); } catch { st = null; }
    const box = $('.ldb-left'); if (t !== tick || !box) return;
    if (!st) return void (box.innerHTML = '');
    const days = st.joins || [], month = days.reduce((n, d) => n + d.n, 0), start = st.players - month, W = 260, H = 110;
    let run = start; const pts = days.map((d, i) => [i / Math.max(1, days.length - 1) * W, (run += d.n)]);
    const top = Math.max(1, ...pts.map(p => p[1])), lo = Math.min(start, top - 1), y = v => (H - 8 - (v - lo) / Math.max(1, top - lo) * (H - 22)).toFixed(1);
    const line = pts.map(([x, v], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y(v)}`).join(''), maxDay = Math.max(1, ...days.map(d => d.n));
    const bars = days.map((d, i) => d.n ? `<rect x="${(i / days.length * W + 1).toFixed(1)}" y="${(H - 4 - d.n / maxDay * 26).toFixed(1)}" width="${(W / days.length - 2).toFixed(1)}" height="${(d.n / maxDay * 26).toFixed(1)}" rx="2"><title>${d.d}: ${d.n} joined</title></rect>` : '').join('');
    const fmt = d => new Date(d + 'T00:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
    const risers = (st.risers || []).map((p, i) => `<li style="--i:${i}"><button class="ldb-rise" data-act="ldbPlayer" data-id="${p.id}" aria-label="${esc(nm(p))}, ${p.gain} points this week">
      <span class="ldb-rk">${['🚀', '⚡', '✨'][i] || '✨'}</span>${face(p)}<b>${esc(nm(p))}</b><span class="mono ldb-gain">+${p.gain}</span></button></li>`).join('');
    box.innerHTML = `<section class="card ldb-joins"><h2>Players</h2><p class="ldb-big mono">${st.players}</p><p class="muted ldb-sub">${month ? `+${month} joined in the last 30 days` : 'Nobody new this month yet'}</p>
        <svg class="ldb-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Players over the last 30 days, from ${start} to ${st.players}"><g class="ldb-bars">${bars}</g>
          <path class="ldb-area" d="${line}L${W} ${H}L0 ${H}Z"/><path class="ldb-line" d="${line}" pathLength="1"/></svg>
        <div class="ldb-axis muted"><span>${days[0] ? fmt(days[0].d) : ''}</span><span>Today</span></div></section>
      <section class="card ldb-week"><h2>This week</h2>
        <div class="ldb-focus"><span class="ldb-fi" aria-hidden="true">⏱️</span><div><b class="mono">${cloud.hrs(st.focus_week || 0)}</b><small class="muted">focused together by everyone</small></div></div>
        <h3>Rising stars</h3>${risers ? `<ol class="ldb-risers">${risers}</ol>` : '<p class="muted ldb-sub">Finish a to-do this week to show up here.</p>'}</section>`;
  }
  PAGES.leaderboard = {
    render(root) {
      root.innerHTML = `<div class="ldb"><header class="ph ldb-head"><div class="grow"><h1>Leaderboard</h1><p class="muted">Points earned set your place · focus time breaks ties</p></div>
        <div class="seg ldb-scope" role="tablist" aria-label="Which board">${SCOPES.map(([v, n]) => `<button role="tab" aria-selected="${scope === v}" class="${scope === v ? 'on' : ''}" data-act="ldbScope" data-v="${v}">${n}</button>`).join('')}</div>
        <button class="icb" data-act="ldbRefresh" title="Refresh" aria-label="Refresh the leaderboard">${icon('refresh', 18)}</button></header><div class="ldb-body"></div></div>`;
      draw();
    },
    leave() { tick++; },
  };
  ACT.ldbScope = el => { scope = el.dataset.v; sfx.tap(); for (const b of el.parentElement.children) { b.classList.toggle('on', b === el); b.setAttribute('aria-selected', b === el); } draw(); };
  ACT.ldbRefresh = el => { replay(el, 'spinonce'); draw(true); };

  // ---------- a player's card, like the Profile page ----------
  function card(p) {
    const lv = L.levelOf(p.xp), look = p.look || {}, bn = BANNERS.includes(look.banner) ? look.banner : 'dawn', pb = okId(look.pfbg, 'pfbg'), med = p.medals || {};
    const mt = L.ACH.find(a => a.id === look.title && med[a.id]), got = L.ACH.filter(a => med[a.id]);
    return `<section class="pf-hero card bn-${bn} ldbc-hero"><div class="pf-banner ${pb ? 'has-pb' : ''}" aria-hidden="true">${pb ? pfbgHTML(pb) : ''}<i></i><i></i><i></i></div>
        <div class="pf-id"><span class="pf-ava"><span class="pf-ava-in">${avaHTML(nm(p), okId(look.frame, 'frame'), okId(look.avatar, 'avatar'), p.avatar_url)}</span><span class="pf-lv" title="Level ${lv.level}">${lv.level}</span></span>
          <div class="grow"><h2 class="ldbc-name" id="pcName">${esc(nm(p))}</h2><div class="ldbc-titles">${titles(p)}${mt ? `<span class="pf-title">${mt.e} ${esc(mt.n)}</span>` : ''}</div>
            <p class="muted">${[p.archetype && esc(p.archetype), where(p) && esc(where(p)), 'joined ' + date(p.joined)].filter(Boolean).join(' · ')}</p></div></div></section>
      <div class="ldbc-nums">${[['🪙', p.pts, 'points earned'], ['⏱️', cloud.hrs(p.study_min), 'focus time'], ['⭐', lv.level, 'level'], ['🔥', p.streak, 'day streak'], ['🏅', got.length, 'medals'], ['🌍', '#' + p.grank, 'worldwide']]
        .map(([e, v, l], i) => `<div style="--i:${i}"><span aria-hidden="true">${e}</span><b class="mono">${v}</b><small class="muted">${l}</small></div>`).join('')}</div>
      <h3 class="ldbc-h">Medals <span class="chip">${got.length} / ${L.ACH.length}</span></h3>
      <div class="medals ldbc-medals">${L.ACH.map((a, i) => { const on = !!med[a.id], tr = on ? window.medalTier?.(a.id) || 'bronze' : 'lock';
        return `<div class="medal ${tr}" style="--i:${i}" title="${esc(a.n)}: ${esc(a.d)}"><span class="rib" aria-hidden="true"></span><span class="coin" aria-hidden="true">${on ? a.e : '?'}</span><b>${esc(a.n)}</b><small>${on ? tr : 'locked'}</small></div>`; }).join('')}</div>
      <div class="foot"><button class="btn ghost" data-act="closeModal">Close</button>${p.id === cloud.uid() ? '<button class="btn" data-act="go" data-p="profile">My profile</button>' : ''}</div>`;
  }
  ACT.ldbPlayer = async el => {
    sfx.pick();
    const m = modal(`<div class="ldbc" aria-labelledby="pcName">${SKEL}</div>`, 'ldbc-modal'), box = $('.ldbc', m);
    try {
      const p = await cloud.player(el.dataset.id);
      if (box.isConnected) box.innerHTML = p ? card(p) : '<p class="err">That player is gone.</p>';
    } catch (e) { if (box.isConnected) box.innerHTML = `<p class="err" role="alert">${esc(cloud.msg(e))}</p>`; }
  };

  // ---------- your place on the map ----------
  ACT.ldbPlace = () => {
    const mine = S.cloud || {}, guess = (navigator.language.split('-')[1] || '').toUpperCase();
    const m = modal(`<h2>Where do you study?</h2><p class="muted">Your country and region put you on the national and regional boards. Other players see only these.</p>
      <form novalidate><label class="f" for="pl-c">Country</label><select class="inp" id="pl-c"><option value="">Pick a country</option>${countries().map(([c, n]) => `<option value="${c}" ${c === (mine.country || guess) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <label class="f" for="pl-r">Region, state or city</label><input class="inp" id="pl-r" maxlength="40" value="${esc(mine.region || '')}" placeholder="For example West Java" autocomplete="address-level1">
        <p class="err" role="alert"></p><div class="foot"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" type="submit">Save</button></div></form>`);
    $('form', m).onsubmit = async e => {
      e.preventDefault();
      const c = $('#pl-c', m).value, r = $('#pl-r', m).value.trim().replace(/\s+/g, ' ').slice(0, 40), btn = $('[type=submit]', m);
      if (!c) { $('.err', m).textContent = 'Pick a country.'; sfx.bad(); return replay(m, 'shake'); }
      btn.disabled = true;
      try { await cloud.setPlace(c, r || null); closeModal(); sfx.ok(); toast('Saved. You are on the boards for ' + (r ? r + ', ' : '') + land(c) + '.'); if (cur === 'leaderboard') draw(true); }
      catch (x) { $('.err', m).textContent = cloud.msg(x); btn.disabled = false; }
    };
  };
})();
