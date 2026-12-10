// Language (Settings › Look and feel): English as written, or Bahasa Indonesia. Pages are written in English; with 'id' the
// translator swaps exact UI strings from js/i18n-id.js (I18N_ID) or its patterns (I18N_ID_RX) as the page draws, before it paints
// (a MutationObserver runs before the next frame). What people wrote is never touched: notes, AI answers, code, inputs, anything
// marked .noi18n. Typing Sprint picks its word list from the same setting (games.js typePool).
'use strict';
(root => {
  // One string: an exact match on the trimmed text, else the first pattern that fits; the spaces around it stay.
  function tr(s, dict, rx) {
    const k = String(s).trim();
    if (!k || !/[A-Za-z]/.test(k)) return s;
    let v = Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
    if (v == null) for (const [r, to] of rx) if (r.test(k)) { v = k.replace(r, to); break; }
    return v == null ? s : s.replace(k, () => v);
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { tr }; return; }

  const SKIP = '.mdv,.cd-ed,.ed-wrap,[contenteditable],textarea,code,pre,kbd,script,style,.noi18n,#bootLog,#boot';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'data-tip'];
  const on = () => S?.settings?.lang === 'id' && !!root.I18N_ID;
  // Things people named themselves (a to-do called "Notes", a deck called "Quiz") stay as written, except in the app's own frame.
  let mine = null, mineAt = 0;
  const yours = () => {
    if (mine && Date.now() - mineAt < 2000) return mine;
    const s = new Set(), add = v => { if (typeof v === 'string' && v.trim()) s.add(v.trim()); };
    for (const x of S.notes || []) add(x.title); for (const x of S.topics || []) add(x.title); for (const x of S.decks || []) add(x.name);
    for (const c of S.courses || []) { add(c.name); for (const x of c.ch || []) add(x.t); }
    for (const x of S.tasks || []) add(x.t); for (const x of S.events || []) add(x.title); for (const x of S.boards || []) add(x.title);
    for (const x of S.qsets || []) { add(x.title); add(x.topic); } for (const x of S.cards || []) { add(x.q); add(x.a); }
    for (const x of [...(S.code || []), ...(S.geo || [])]) add(x.title); add(S.profile?.name);
    mineAt = Date.now(); return (mine = s);
  };
  const FRAME = '#side,#tbar,#top,#player,.dv-ph';
  const swap = n => {
    const k = n.nodeValue.trim(); if (!k) return;
    if (yours().has(k) && !n.parentElement?.closest(FRAME)) return;
    const t = tr(n.nodeValue, root.I18N_ID, root.I18N_ID_RX || []); if (t !== n.nodeValue) n.nodeValue = t;
  };
  const attrs = el => { for (const a of ATTRS) { const v = el.getAttribute(a); if (v && !yours().has(v.trim())) { const t = tr(v, root.I18N_ID, root.I18N_ID_RX || []); if (t !== v) el.setAttribute(a, t); } } };
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) { if (!node.parentElement?.closest(SKIP)) swap(node); return; }
    if (node.nodeType !== 1 || node.closest(SKIP)) return;
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      { acceptNode: n => (n.nodeType === 1 ? (n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT) });
    for (let n; (n = w.nextNode());) swap(n);
    attrs(node); for (const el of node.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]')) if (!el.closest('.mdv,[contenteditable],.noi18n')) attrs(el);
  }
  const mo = new MutationObserver(list => {
    if (!on()) return;
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') { if (!m.target.parentElement?.closest(SKIP)) swap(m.target); }
      else if (m.target.nodeType === 1 && !m.target.closest(SKIP)) attrs(m.target);
    }
  });
  function apply() {
    document.documentElement.lang = on() ? 'id' : 'en';
    mo.disconnect();
    if (!on()) return;
    walk(document.body);
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  // Settings: Indonesian switches on the spot; back to English reloads the window (saved first), so nothing stays translated.
  ACT.langPick = el => {
    const v = el.dataset.v === 'id' ? 'id' : 'en';
    if ((S.settings.lang || 'en') === v) return;
    S.settings.lang = v; sfx.pick();
    if (v === 'en') { saveNow(); return location.reload(); }
    save(); apply();
    if (!$('#app').hidden) { chrome(); renderPlayer(); go(cur); }
    toast('Bahasa Indonesia aktif.');
  };
  root.langSeg = () => `<div class="seg noi18n" role="radiogroup" aria-label="Language · Bahasa">${[['en', 'English'], ['id', 'Bahasa Indonesia']].map(([v, n]) => {
    const sel = (S.settings.lang || 'en') === v; return `<button type="button" role="radio" class="${sel ? 'on' : ''}" aria-checked="${sel}" data-act="langPick" data-v="${v}">${n}</button>`; }).join('')}</div>`;
  root.i18nApply = apply;
  apply();
})(typeof window !== 'undefined' ? window : globalThis);
