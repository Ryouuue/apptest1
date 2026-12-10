// Developer panel (Settings > Developer panel, or Ctrl+Shift+D): a hidden page that slides in, with a back button top left.
// Its home lists sections (Shop, Progress, Capri, Desk buddy, AI and plans); each opens as its own view. Unlock-all and
// all-medals are switches: turning them off puts back exactly what was there before. Only for developers (server role 'dev')
// and owners of the shop's "Admin." item (cloud.hasPanel); for everyone else the button is not drawn and the shortcut does
// nothing. Points, levels, real items and AI plans go through the server, which allows developers only.
'use strict';
(() => {
  const dev = () => (S.dev ||= {});
  let view = '', from = 'settings', dir = 'in'; // the open section, the page to go back to, the slide direction
  const row = (title, sub, ctl) => `<div class="row dv-row"><span class="grow"><b>${title}</b><br><small class="muted">${sub}</small></span>${ctl}</div>`;
  const tgl = (k, on, label) => `<button class="tgl" role="switch" aria-label="${label}" aria-checked="${on}" data-dv="${k}"></button>`;
  const btn = (k, label, ghost = true) => `<button class="btn sm ${ghost ? 'ghost' : ''}" data-dv="${k}">${label}</button>`;
  const SECTIONS = () => [
    ['shop', 'Shop', 'bag', 'Unlock, get or remove every item, points'],
    ['progress', 'Progress', 'chart', 'Levels, medals, streak freezes, quests'],
    ['capri', 'Capri', 'spark', 'Every animation, her brain and hidden switches'],
    ['buddy', 'Desk buddy', 'hand', 'Pick or preview a desk buddy'],
    ...(cloud.isDev() ? [['ai', 'AI and plans', 'battery', 'Try Free, Pro or Scholar; refill tokens'], ['feedback', 'Feedback', 'callout', 'What players sent: reply by email, clear what is handled']] : []),
  ];
  // Feedback from players, newest first (dev_feedback on the server: developers only). Reply opens Gmail; Done clears it.
  async function fbLoad() {
    const box = $('#dvFb'); if (!box) return;
    let list;
    try { list = await cloud.feedbackList(); } catch (e) { box.innerHTML = `<div class="empty">${esc(cloud.msg(e))}</div>`; return; }
    if (!$('#dvFb')) return;
    box.innerHTML = list.length ? list.map(f => `<article class="dv-fbi" data-id="${f.id}"><div class="row"><span class="chip">${esc(f.kind)}</span><b class="grow">${esc(f.name || 'A player')}</b><small class="muted">${ago(Date.parse(f.at))}</small></div>
      <p>${esc(f.body)}</p><div class="row"><small class="muted grow">${esc(f.email || '')}</small>${f.email ? `<button class="btn sm ghost" data-dv="fbReply:${f.id}">${icon('send', 14)} Reply</button>` : ''}<button class="btn sm ghost" data-dv="fbDone:${f.id}">${icon('check', 14)} Done</button></div></article>`).join('')
      : `<div class="empty">${ember(52)}<br>No feedback waiting. Quiet day.</div>`;
    box._list = list;
  }

  function section(k) {
    const d = dev(), owned = SHOP_ITEMS.filter(i => owns(i.id)).length, real = Object.keys(S.owned).length, medals = L.ACH.filter(a => S.ach[a.id]).length, capri = worn('mate') === 'mate-capri', c = S.capri || {};
    if (k === 'shop') return `${row('Unlock the whole shop', `${owned} of ${SHOP_ITEMS.length} items usable · a preview; your purchases stay yours when this is off`, tgl('all', !!d.all, 'Unlock the whole shop'))}
      ${cloud.isDev() ? `${row('Get everything for real', `${real} of ${SHOP_ITEMS.length} owned on the server`, btn('getAll', 'Get all items'))}
      ${row('Points', `${S.pts} points in the wallet`, btn('pts', '+1000 points'))}` : ''}
      ${row('Remove all purchases', `${real} bought for real · points are not refunded`, btn('wipeOwned', 'Remove all'))}`;
    if (k === 'progress') return `${row('Unlock every medal', `${medals} of ${L.ACH.length} medals · your real medals come back when this is off`, tgl('ach', !!d.achBak, 'Unlock every medal'))}
      ${cloud.isDev() ? row('Level and banners', `Level ${L.levelOf(S.xp).level} · banners unlock with levels`, btn('xp', '+5 levels')) : ''}
      ${row('Break room lockdown', S.todo.lock ? 'Locked by Ember' : 'Open', btn('unlock', 'Open the break room'))}
      ${row('Streak freezes', `${S.freezes} in reserve`, btn('freeze', 'Fill to 2'))}
      ${row('Daily quests', 'Marks today’s three quests and the chest as done', btn('quests', 'Clear today’s quests'))}`;
    if (k === 'capri') return `${row('In the app', capri ? 'Equipped' : 'Not equipped', btn('capri', capri ? 'Send her away' : 'Bring her in', capri))}
      ${row('Brain', c.brain === 'local' ? 'Local only: sealed, no internet' : 'Tempo AI (small talk and questions she can’t answer)', btn('brain', c.brain === 'local' ? 'Use Tempo AI' : 'Local only'))}
      ${row('Smart mode <span class="ok-chip">hidden</span>', 'Lifts her small-talk-only limit: anything that is not a command goes to Tempo AI. The AI’s fixed rules still apply.', tgl('smart', !!c.smart, 'Smart mode'))}
      <div class="dv-grid">${[['intro:peek', 'Intro: peek'], ['intro:up-close', 'Intro: up close'], ['heart', 'Heart emote'], ['closeup', 'Close-up'], ['chair', 'Chair on/off'], ['perch', 'Perch'], ['unperch', 'Leave perch'],
        ['dance', 'Dance'], ['lay', 'Lie down'], ['nap', 'Nap'], ['toss', 'Toss her'], ['say:hi', 'Say hi'], ['say:quiz me', 'Quiz me'], ['say:what’s due', 'What’s due'], ['say:apa kabar', 'Indonesian'], ['desk', 'Her desk'], ['main', 'Mainframe'],
        ['voice:morning', 'Voice: morning'], ['voice:late', 'Voice: late'], ['voice:miss', 'Voice: missed you']].map(([k2, n]) => btn('c:' + k2, n)).join('')}</div>
      ${row('Reset Capri', 'Forgets her memory, diary, stickers and jobs', btn('capriReset', 'Reset'))}`;
    if (k === 'buddy') return `<div class="dv-grid">${['buddy-pink', 'buddy-ember', 'buddy-jiren'].map(id => btn('b:' + id, (worn('buddy') === id ? '✓ ' : '') + shopItem(id).name)).join('')}${btn('b:', 'None')}${btn('jiren', 'Preview Jiren here')}</div>
      <p class="muted" style="font-size:12px;margin-top:6px">Desk buddies live on the Windows desktop, so they only appear in the Tempo app.</p>`;
    if (k === 'feedback') return `<div class="dv-fb" id="dvFb" aria-live="polite"><div class="empty">Loading feedback…</div></div>`;
    if (k === 'ai') {
      const u = window.aiNow?.(), mine = d.plan ?? '';
      return `${row('Your AI plan', u ? esc(window.aiUsage(u)) : 'Ask the tutor something to load it', u ? window.aiBattery() : '')}
      <div class="seg dv-plans" role="group" aria-label="Try a plan">${[['', 'Default (Scholar)'], ['free', 'Free'], ['pro', 'Pro'], ['scholar', 'Scholar']].map(([v, n]) => `<button data-dv="plan:${v}" class="${v === mine ? 'on' : ''}" aria-pressed="${v === mine}">${n}</button>`).join('')}</div>
      ${row('Refill tokens', 'Empties this window: all tokens back, uploads back to zero', btn('refill', 'Refill'))}
      <p class="muted" style="font-size:12px">The plan applies on the server to your own account only, from your next question.</p>`;
    }
    return '';
  }
  function page(root) {
    const s = SECTIONS().find(x => x[0] === view);
    root.innerHTML = `<div class="dv-page ${dir}"><div class="ph dv-ph"><button class="icb dv-back" data-dv="back" aria-label="${s ? 'Back to the developer panel' : 'Back'}">${icon('left', 20)}</button>
        <div><small class="mono muted">DEVELOPER${s ? ' · ' + s[1].toUpperCase() : ''}</small><h1>${s ? s[1] : 'Developer panel'}</h1></div></div>
      ${s ? `<section class="dv-sec card">${section(view)}</section>`
        : `<p class="muted">For testing. Switches put things back when turned off; nothing here spends points.</p>
        <div class="dv-menu">${SECTIONS().map(([k, n, ic, sub], i) => `<button class="dv-opt" data-dv="open:${k}" style="--i:${i}"><span class="dv-ic">${icon(ic, 22)}</span><span class="grow"><b>${n}</b><small class="muted">${sub}</small></span>${icon('right', 18)}</button>`).join('')}</div>`}</div>`;
    root.onclick = e => { const b = e.target.closest('[data-dv]'); if (b) run(b.dataset.dv); };
    if (view === 'feedback') fbLoad();
  }
  const redraw = () => { if (cur === 'dev') { dir = ''; go('dev'); } };
  // An item for testing: through the server when signed in (it re-checks the role), else on this PC only.
  const grant = id => (owns(id) ? Promise.resolve() : cloud.isDev() ? cloud.dev('own', id) : Promise.resolve(void (dev().all = true)));
  function open() {
    if (!S.profile || !cloud.hasPanel()) return;
    if (cur !== 'dev') from = cur;
    view = ''; dir = 'in'; closeModal(); go('dev');
  }
  async function run(k) {
    try { await step(k); } catch (e) { toast(cloud.msg(e), 'bad'); }
  }
  async function step(k) {
    const d = dev(), cd = window.capriDev;
    if (k === 'back') { if (view) { view = ''; dir = 'back'; return go('dev'); } dir = 'in'; return go(from || 'settings'); }
    if (k.startsWith('open:')) { view = k.slice(5); dir = 'in'; sfx.tap(); return go('dev'); }
    if (k === 'all') { d.all = !d.all; cursorApply(); buddyApply(true); window.capriApply?.(); toast(d.all ? 'Every shop item is unlocked.' : 'Shop back to what you bought.'); }
    else if (k === 'getAll') {
      const todo = SHOP_ITEMS.filter(i => !S.owned[i.id] && i.id !== 'admin');
      for (const [n, it] of todo.entries()) { await cloud.dev('own', it.id); if (n % 5 === 4) toast(`Getting items… ${n + 1} of ${todo.length}`); }
      toast(todo.length ? `${todo.length} items are yours now.` : 'You already own everything.');
    }
    else if (k === 'ach') {
      if (d.achBak) { S.ach = d.achBak; delete d.achBak; toast('Medals back to the ones you won.'); }
      else { d.achBak = { ...S.ach }; for (const a of L.ACH) S.ach[a.id] ||= Date.now(); toast('Every medal unlocked.'); }
    }
    else if (k === 'pts') { if (cloud.on()) { await cloud.dev('pts'); toast('+1000 points (spendable; the leaderboard counts earned points).'); } else award(1000, 'Developer panel'); }
    else if (k === 'xp') {
      const need = 100 * (L.levelOf(S.xp).level + 4) ** 2 - S.xp; // xp at the start of level +5
      if (cloud.on()) await cloud.dev('xp', String(need)); else S.xp += need;
      toast('Level ' + L.levelOf(S.xp).level + '.');
    }
    else if (k === 'unlock') { S.todo.lock = null; S.ember.qmiss = 0; toast('Break room open.'); }
    else if (k === 'freeze') S.freezes = 2;
    else if (k === 'quests') { const day = dayState(); for (const q of QUESTS) day.claimed[q.id] = true; day.chest = true; toast('Today’s quests cleared.'); }
    else if (k === 'capri') { const it = shopItem('mate-capri'); await grant(it.id); equip(it, worn('mate') !== it.id); }
    else if (k === 'brain') { const c = (S.capri ||= {}); c.brain = c.brain === 'local' ? 'ai' : 'local'; toast(c.brain === 'local' ? 'Capri is local only.' : 'Capri uses Tempo AI.'); }
    else if (k === 'smart') { const c = (S.capri ||= {}); c.smart = !c.smart; toast(c.smart ? 'Smart mode on: Capri sends anything that is not a command to Tempo AI.' : 'Smart mode off.'); }
    else if (k === 'capriReset') { delete S.capri; toast('Capri starts fresh.'); window.capriApply?.(); }
    else if (k === 'wipeOwned') {
      const n = Object.keys(S.owned).length;
      if (!n || !confirm(`Remove all ${n} purchases? Points are not refunded.`)) return;
      if (cloud.on()) await cloud.dev('unown');
      S.owned = {}; for (const s of ['cursor', 'buddy', 'mate', 'avatar', 'frame', 'pfbg']) if (!owns(S.look[s])) S.look[s] = '';
      cursorApply(); buddyApply(true); window.capriApply?.();
    }
    else if (k.startsWith('plan:')) { const p = k.slice(5); await cloud.devAi('plan', p); d.plan = p; if (S.cloud) S.cloud.ai = null; await cloud.refreshPlan(); toast(`AI plan: ${p || 'default'}. Tabs follow it now; the AI from your next question.`); }
    else if (k === 'refill') { await cloud.devAi('refill'); if (S.cloud?.ai) S.cloud.ai = { ...S.cloud.ai, used: 0, left: S.cloud.ai.limit, uploads: 0, use: {}, resetAt: null }; toast('Tokens refilled.'); }
    else if (k.startsWith('fbReply:')) { const f = $('#dvFb')?._list?.find(x => String(x.id) === k.slice(8)); if (f?.email) gmailTo(f.email, 'Re: your Tempo feedback', `\n\n> ${f.body.replace(/\n/g, '\n> ')}`); return; }
    else if (k.startsWith('fbDone:')) { await cloud.feedbackDone(+k.slice(7)); const el = $(`.dv-fbi[data-id="${k.slice(7)}"]`); el?.remove(); sfx.ok(); if (!$('.dv-fbi')) fbLoad(); return; }
    else if (k === 'jiren') { setTimeout(() => ACT.shopPreview({ dataset: { id: 'buddy-jiren' } }), 50); return; }
    else if (k.startsWith('b:')) { const id = k.slice(2); if (id) await grant(id); S.look.buddy = id; save(); buddyApply(); }
    else if (k.startsWith('c:')) {
      if (worn('mate') !== 'mate-capri') { const it = shopItem('mate-capri'); await grant(it.id); equip(it, true); }
      const [c, arg] = k.slice(2).split(/:(.*)/);
      setTimeout(() => {
        if (!cd) return;
        if (c === 'intro') cd.intro(arg); else if (c === 'say') cd.say(arg); else if (c === 'voice') cd.voice(arg);
        else if (c === 'desk') window.capriDesk('jobs'); else if (c === 'main') window.capriDesk('mainframe');
        else cd[c]?.();
      }, 250);
      return;
    }
    save(); chrome(); redraw();
  }
  PAGES.dev = { render(root) { if (!cloud.hasPanel()) return go('settings'); page(root); } };
  ACT.devPanel = open;
  addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd' && !$('#app').hidden && cloud.hasPanel()) { e.preventDefault(); open(); } });
})();
