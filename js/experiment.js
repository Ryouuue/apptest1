// Experiment: two offline labs.
//   Geometry: a GeoGebra-style construction board on JSXGraph (from the Experiment pack, served at xp/jsxgraph): toolbar, algebra list, input bar.
//   Coding: a Notes-style editor that compiles and runs C, C++, Python and JavaScript offline (electron/coderun.js),
//           with test cases, practice challenges and Tempo AI explaining errors.
// S.geo: [{ id, title, upd, objs: [{ n, c, col, hide }], view }]  ·  S.code: [{ id, title, lang, code, stdin, tests: [{ in, out }], task, ch, solved, ai, upd }]
'use strict';
(() => {
  let lab = null; // 'geo' | 'code' | null (the home with the two doors)
  const fx = v => (Number.isFinite(v) ? +v.toFixed(2) : '?');

  // ================= home =================
  const doorGeo = `<svg class="xp-art" viewBox="0 0 200 120" aria-hidden="true"><g class="xg-grid">${Array.from({ length: 9 }, (_, i) => `<path d="M${20 + i * 20} 8v104"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<path d="M8 ${20 + i * 20}h184"/>`).join('')}</g>
    <circle class="xg-circ" cx="92" cy="62" r="34"/><path class="xg-tri" d="M58 62 L126 62 L92 28 Z"/><path class="xg-line" d="M20 100 L180 20"/><circle class="xg-pt a" cx="58" cy="62" r="5"/><circle class="xg-pt b" cx="126" cy="62" r="5"/><circle class="xg-pt c" cx="92" cy="28" r="5"/></svg>`;
  const doorCode = `<svg class="xp-art" viewBox="0 0 200 120" aria-hidden="true"><rect class="xc-win" x="22" y="14" width="156" height="92" rx="10"/><path class="xc-bar" d="M22 32h156"/><circle cx="36" cy="23" r="3"/><circle cx="46" cy="23" r="3"/><circle cx="56" cy="23" r="3"/>
    <path class="xc-l" d="M64 58l-14 12 14 12"/><path class="xc-r" d="M136 58l14 12-14 12"/><path class="xc-s" d="M106 52l-12 36"/><rect class="xc-cur" x="152" y="44" width="3" height="12"/></svg>`;
  function home(root) {
    const recent = [...(S.geo || []).map(d => ({ ...d, k: 'geo' })), ...(S.code || []).map(d => ({ ...d, k: 'code' }))].sort((a, b) => b.upd - a.upd).slice(0, 8);
    root.innerHTML = `<div class="xp-home"><header class="xp-hi"><h1>Experiment</h1><p class="muted">Build it, try it, break it. Shapes and code, all offline.</p>
      ${xpApi() ? `<button class="icb xp-rm" data-act="xpRemove" aria-label="Remove the Experiment pack from this PC" data-tip="Remove?">${icon('x', 18)}</button>` : ''}</header>
      <div class="xp-doors">
        <button class="xp-door geo" data-act="xpLab" data-k="geo" style="--i:0">${doorGeo}<span class="xp-tx"><b>Geometry</b><span>Points, lines, circles, polygons and graphs. Drag anything and watch it update.</span></span><span class="xp-go">${icon('right', 20)}</span></button>
        <button class="xp-door code" data-act="xpLab" data-k="code" style="--i:1">${doorCode}<span class="xp-tx"><b>Coding</b><span>C, C++, Python and JavaScript. Run, test and get Tempo’s help, offline.</span></span><span class="xp-go">${icon('right', 20)}</span></button></div>
      ${recent.length ? `<section class="xp-recent"><h2>Recent <small class="muted">${recent.length}</small></h2><div class="xp-rgrid">${recent.map((d, i) => `<button class="xp-rc ${d.k}" data-act="xpOpen" data-k="${d.k}" data-id="${d.id}" style="--i:${i}"><span class="xp-rk">${d.k === 'geo' ? 'GEOMETRY' : (LANG[d.lang]?.name || 'CODE').toUpperCase()}</span><b>${esc(d.title)}</b><small class="muted">${ago(d.upd)}</small></button>`).join('')}</div></section>` : ''}</div>`;
  }
  // ================= the Experiment pack (Scholar plan): download it, watch it arrive, remove it to free the space =================
  // The compilers and the geometry engine are not part of Tempo: the desktop app downloads them (electron/xpack.js) with links
  // Tempo's server signs only for Scholar plans (cloud.xpPack). Notes on code and shapes live in Tempo's data, never in the pack.
  const xp = { st: null, prog: null, offer: null };
  const xpApi = () => window.tempoApp?.xp;
  const mb = n => (n >= 1e8 ? Math.round(n / 1048576) : (n / 1048576).toFixed(1)) + ' MB';
  const ipcMsg = x => String(x?.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  xpApi()?.onProgress(p => { xp.prog = p; paintGate(); });
  async function xpOffer() { // the manifest and links, fresh for 45 minutes (the server signs them for an hour)
    if (xp.offer && Date.now() - xp.offer.t < 45 * 60e3) return xp.offer;
    return (xp.offer = { ...await cloud.xpPack(), t: Date.now() });
  }
  function gate(root) {
    const o = xp.offer, m = o?.manifest, busy = !!xp.prog || xp.st?.busy;
    root.innerHTML = `<div class="xp-gate"><div class="xp-gate-art" aria-hidden="true">${doorGeo}${doorCode}</div>
      <h1>Experiment</h1><p class="muted xp-gate-p">Geometry and offline coding in C, C++, Python and JavaScript come as one download, so Tempo itself stays small. Part of the Scholar plan.</p>
      <div class="card xp-pack"><span class="xp-pk-i">${icon('flask', 26)}</span><span class="grow"><b>Experiment pack</b><small class="muted" id="xpSize">${m ? `${mb(m.size)} download · ${mb(m.unpacked)} on this PC` : xpApi() ? 'Checking the latest version…' : 'Needs the Tempo desktop app'}</small></span>
        ${xpApi() ? `<button class="btn" data-act="xpGet" ${busy ? 'disabled' : ''}>${icon('down', 16)} Download</button>` : ''}</div>
      <div class="xp-prog" ${busy ? '' : 'hidden'}><div class="xp-bar"><i id="xpBar"></i></div><div class="row"><span class="muted grow" id="xpProgT" role="status">Starting…</span><button class="btn sm ghost" data-act="xpCancel">Cancel</button></div></div>
      <p class="err" role="alert" id="xpErr"></p></div>`;
    paintGate();
    if (xpApi() && !m && cloud.on()) xpOffer().then(() => { const s = $('#xpSize'), mm = xp.offer?.manifest; if (s && mm) s.textContent = `${mb(mm.size)} download · ${mb(mm.unpacked)} on this PC`; }, () => {});
  }
  function paintGate() {
    const p = xp.prog, bar = $('#xpBar'), t = $('#xpProgT'); if (!bar || !t) return;
    $('.xp-prog').hidden = !p; $('[data-act=xpGet]')?.toggleAttribute('disabled', !!p);
    if (!p) return;
    if (p.phase === 'download') { bar.style.width = (p.total ? p.done / p.total * 100 : 0).toFixed(1) + '%'; t.textContent = `Downloading · ${mb(p.done)} of ${mb(p.total)}`; }
    else if (p.phase === 'unpack') { bar.style.width = '100%'; bar.classList.add('busy'); t.textContent = 'Unpacking and checking…'; }
  }
  ACT.xpGet = async () => {
    const err = t => { const e = $('#xpErr'); if (e) e.textContent = t; sfx.bad(); };
    if (!cloud.on()) return err('Sign in with Google first.');
    try {
      xp.offer = null; const o = await xpOffer();
      if (!o.allowed) { cloud.setPlan(o.plan); throw new Error('The Experiment pack is part of the Scholar plan.'); }
      if (!o.manifest) throw new Error('The Experiment pack is not available yet. Try again later.');
      xp.prog = { phase: 'download', done: 0, total: o.manifest.size }; paintGate(); sfx.pick();
      xp.st = await xpApi().install(o.manifest, o.urls);
      xp.prog = null; langsP = null; jxgP = null; sfx.win(); confetti(); toast('Experiment is ready. Build something!');
      if (cur === 'experiment') go('experiment');
    } catch (x) { xp.prog = null; paintGate(); err(x.code ? cloud.msg(x) : ipcMsg(x)); }
  };
  ACT.xpCancel = () => xpApi()?.cancel();
  ACT.xpRemove = () => {
    const m = modal(`<h2>Remove the Experiment pack?</h2><p class="muted">This frees ${xp.st?.bytes ? 'about ' + mb(xp.st.bytes) : 'the space it uses'} on this PC. Your shapes and code stay in Tempo; download the pack again any time.</p>
      <div class="foot"><button class="btn ghost" data-act="closeModal">Keep it</button><button class="btn danger" id="xpRmGo">${icon('trash', 16)} Remove</button></div>`);
    $('#xpRmGo', m).onclick = async () => {
      try { geoStop(); xp.st = await xpApi().remove(); langsP = null; closeModal(); sfx.trash(); toast('Experiment pack removed.'); lab = null; go('experiment'); }
      catch (x) { closeModal(); toast(ipcMsg(x), 'bad'); }
    };
  };
  ACT.xpLab = el => { lab = el.dataset.k; sfx.pick(); go('experiment', { lab }); };
  ACT.xpOpen = el => { lab = el.dataset.k; go('experiment', { lab, id: el.dataset.id }); };
  ACT.xpHome = () => { lab = null; geoStop(); go('experiment'); };

  // ================= geometry =================
  let jxgP = null;
  const loadJXG = () => (jxgP ||= new Promise((res, rej) => {
    if (window.JXG) return res();
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'xp/jsxgraph/jsxgraph.css' }); // from the Experiment pack
    const s = Object.assign(document.createElement('script'), { src: 'xp/jsxgraph/jsxgraphcore.js' });
    s.onload = () => res(); s.onerror = () => { jxgP = null; rej(new Error('The geometry engine did not load.')); };
    document.head.append(css, s);
  }));
  const G = { board: null, doc: null, el: {}, tool: 'move', pick: [], hist: [], fut: [], sel: null, saveT: 0 };
  const PAL = ['#4f7cff', '#e0563b', '#16a37f', '#c84bd6', '#e8a317', '#0fa3b1'], LINE = '#7d8794';
  // [id, label, icon path, how many picks (-1: a line then a point, -2: two objects), hint]
  const TOOLS = [
    ['move', 'Move', 'M5 3l13 7-6 1.8L10 18z', 0, 'Drag points to move them. Click an object to select it.'],
    ['point', 'Point', 'M12 9.5a2.5 2.5 0 1 0 .01 0zM4 12h3M17 12h3M12 4v3M12 17v3', 1, 'Click anywhere to place a point.'],
    ['segment', 'Segment', 'M5 19L19 5M5 19h.01M19 5h.01', 2, 'Click two points (or empty spots).'],
    ['line', 'Line', 'M3 21L21 3M8 16h.01M16 8h.01', 2, 'Click two points the line goes through.'],
    ['circle', 'Circle', 'M12 3.5a8.5 8.5 0 1 0 .01 0zM12 12h.01M12 12l6 6', 2, 'Click the centre, then a point on the circle.'],
    ['polygon', 'Polygon', 'M4 18L8 5l11 4-3 10z', 9, 'Click the corners, then the first corner again to close it.'],
    ['midpoint', 'Midpoint', 'M4 20L20 4M12 12h.01', 2, 'Click two points.'],
    ['perp', 'Perpendicular', 'M4 20h16M12 20V4M12 16h4v4', -1, 'Click a line, then the point it goes through.'],
    ['para', 'Parallel', 'M3 15L15 3M9 21L21 9', -1, 'Click a line, then the point it goes through.'],
    ['angle', 'Angle', 'M4 20h16M4 20L15 6M10 20a6 6 0 0 0-2-4.6', 3, 'Click three points: side, vertex, side.'],
    ['inter', 'Intersect', 'M4 4l16 16M20 4L4 20M12 12h.01', -2, 'Click two lines, circles or graphs.'],
    ['slider', 'Slider', 'M4 12h16M9 8v8', 1, 'Click where the slider goes. Use its name (a, b…) in other inputs.'],
    ['del', 'Delete', ICON.trash, 1, 'Click an object to delete it (and what depends on it).'],
  ];
  const gico = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  // Names like GeoGebra: points A, B, C…; lines and shapes a, b, c…; functions f, g, h…
  function nextName(kind) {
    const base = kind === 'pt' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : kind === 'fn' ? 'fghpqrsuvw' : 'ijkmnotuvwzde'; // a, b, c stay free for the sliders students name themselves
    for (let k = 0; ; k++) for (const ch of base) { const n = k ? ch + k : ch; if (!G.doc.objs.some(o => o.n === n)) return n; }
  }
  // A typed math expression ("2x^2 + sin(x) + a") as a JS function of x; slider names read the slider's value.
  const MF = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, min: Math.min, max: Math.max, pi: Math.PI, e: Math.E };
  function mathFn(src, vars = ['x']) {
    let s = String(src).replace(/\s+/g, '').replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\^/g, '**');
    s = s.replace(/(\d)([a-zA-Z(])/g, '$1*$2').replace(/\)([\w(])/g, ')*$1');
    if (!s || !/^[\w+\-*/().,]*$/.test(s)) throw new Error(`Can't read “${src}”.`);
    const js = s.replace(/[a-zA-Z_]\w*/g, n => {
      if (vars.includes(n)) return n;
      if (n in MF) return `M.${n}`;
      if (G.el[n]?.elType === 'slider') return `V('${n}')`;
      throw new Error(`Unknown name “${n}” in ${src}.`);
    });
    const f = new Function('M', 'V', ...vars, `return (${js});`); // eslint-disable-line no-new-func -- the student's own formula, evaluated on their device
    return (...a) => f(MF, n => G.el[n]?.Value() ?? NaN, ...a);
  }
  const isNum = s => /^-?\d+(\.\d+)?$/.test(String(s).trim());
  const args = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; continue; } d += ch === '(' ? 1 : ch === ')' ? -1 : 0; cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  const ref = a => { if (G.el[a]) return G.el[a]; if (isNum(a)) return +a; return mathFn(a, []); };
  const isPt = e => e?.elementClass === JXG.OBJECT_CLASS_POINT;
  const isLine = e => e?.elementClass === JXG.OBJECT_CLASS_LINE;
  // Build one object from its command. Throws with a message the student can read.
  function make(o) {
    const B = G.board, c = o.c.trim(), at = { name: o.n, withLabel: true, visible: !o.hide, strokeColor: o.col, fillColor: o.col, highlightStrokeColor: o.col, highlightFillColor: o.col };
    let m;
    if ((m = /^\w+\s*=\s*\((.+),(.+)\)$/.exec(c))) {
      const [x, y] = [m[1], m[2]].map(v => (isNum(v) ? +v : mathFn(v, [])));
      return B.create('point', [x, y], { ...at, size: 3.5, label: { offset: [8, 8] } });
    }
    if ((m = /^\w+\s*\(\s*x\s*\)\s*=\s*(.+)$/.exec(c)) || (m = /^y\s*=\s*(.+)$/.exec(c))) return B.create('functiongraph', [mathFn(m[1])], { ...at, strokeWidth: 2.5, fillColor: 'none' });
    if (!(m = /^(?:\w+\s*=\s*)?([A-Za-z]+)\s*\((.*)\)$/.exec(c))) throw new Error(`Can't read “${c}”. Try A=(1,2), f(x)=x^2 or Segment(A,B).`);
    const cmd = m[1].toLowerCase(), a = args(m[2]), r = () => a.map(ref), need = (k, t) => { if (a.length < k) throw new Error(`${m[1]} needs ${t}.`); };
    const line = { ...at, strokeColor: o.col || LINE, strokeWidth: 2, fillColor: 'none' };
    switch (cmd) {
      case 'segment': need(2, 'two points'); return B.create('segment', r().slice(0, 2), line);
      case 'line': need(2, 'two points'); return B.create('line', r().slice(0, 2), line);
      case 'ray': need(2, 'two points'); return B.create('line', r().slice(0, 2), { ...line, straightFirst: false });
      case 'circle': need(2, 'a centre and a point or radius'); return B.create('circle', r().slice(0, 2), line);
      case 'polygon': need(3, 'three or more points'); return B.create('polygon', r(), { ...at, fillOpacity: 0.16, borders: { strokeColor: o.col, strokeWidth: 2 }, vertices: { visible: false } });
      case 'midpoint': return B.create('midpoint', r(), { ...at, size: 3.5 });
      case 'perpendicular': case 'perpendicularline': case 'parallel': case 'parallelline': {
        need(2, 'a line and a point'); let [p, q] = r(); if (isPt(p)) [p, q] = [q, p];
        return B.create(cmd.startsWith('perp') ? 'perpendicular' : 'parallel', [p, q], line);
      }
      case 'angle': need(3, 'three points'); return B.create('angle', r(), { ...at, radius: 1, fillOpacity: 0.25, name: o.n });
      case 'intersect': need(2, 'two objects'); return B.create('intersection', [...r().slice(0, 2), a[2] ? +a[2] : 0], { ...at, size: 3.5 });
      case 'slider': {
        const [min = -5, max = 5, step = 0.1, val = 1, x = null, y = null] = a.map(Number), bb = B.getBoundingBox(), sx = x ?? bb[0] + 1, sy = y ?? bb[1] - 1;
        return B.create('slider', [[sx, sy], [sx + 4, sy], [min, val, max]], { name: o.n, snapWidth: step, strokeColor: o.col, fillColor: o.col, visible: !o.hide });
      }
      default: throw new Error(`Unknown command “${m[1]}”. See the ? for the list.`);
    }
  }
  // What the algebra list shows next to each name.
  function value(o) {
    const e = G.el[o.n]; if (!e) return 'error';
    if (e.elType === 'slider') return fx(e.Value());
    if (isPt(e)) return `(${fx(e.X())}, ${fx(e.Y())})`;
    if (e.elType === 'segment') return `length ${fx(e.L())}`;
    if (e.elType === 'circle') return `radius ${fx(e.Radius())}`;
    if (e.elType === 'polygon') return `area ${fx(Math.abs(e.Area()))}`;
    if (e.elType === 'angle') return `${fx(e.Value() * 180 / Math.PI)}°`;
    if (e.elType === 'functiongraph') return o.c.split('=').slice(1).join('=').trim();
    if (isLine(e)) { const [c0, a0, b0] = e.stdform, k = Math.abs(b0) > 1e-9 ? -b0 : -a0; return `${fx(a0 / k)}x + ${fx(b0 / k)}y = ${fx(c0 / -k)}`.replace(/\+ -/g, '− '); }
    return '';
  }
  const geoDoc = id => (S.geo ||= []).find(d => d.id === id);
  function geoStop() { if (G.board) { try { JXG.JSXGraph.freeBoard(G.board); } catch { /* already gone */ } G.board = null; } }
  // Rebuild the whole board from the object list (after delete, undo, open). Objects that fail are kept but marked.
  function rebuild() {
    geoStop();
    const css = getComputedStyle(document.documentElement), col = k => css.getPropertyValue(k).trim() || '#888';
    JXG.Options.text.strokeColor = col('--text'); JXG.Options.grid.strokeColor = col('--line'); JXG.Options.grid.strokeOpacity = 0.9;
    const ax = { strokeColor: col('--muted'), ticks: { strokeColor: col('--line'), label: { strokeColor: col('--muted') } } };
    G.board = JXG.JSXGraph.initBoard('gxBoard', { boundingbox: G.doc.view || [-8, 6, 8, -6], axis: true, grid: true, keepaspectratio: true, showCopyright: false, showNavigation: false,
      pan: { enabled: true, needShift: false, needTwoFingers: true }, zoom: { wheel: true, needShift: false, min: 0.05, max: 40 }, defaultAxes: { x: ax, y: ax } });
    G.el = {};
    for (const o of G.doc.objs) { try { G.el[o.n] = make(o); o.err = ''; } catch (x) { o.err = x.message; } }
    G.board.on('down', down); G.board.on('up', up); G.board.on('update', () => requestAnimationFrame(paintAlg));
    paintAlg();
  }
  const snap = () => JSON.stringify(G.doc.objs.map(({ n, c, col, hide }) => ({ n, c, col, hide })));
  function remember() { G.hist.push(snap()); if (G.hist.length > 60) G.hist.shift(); G.fut = []; }
  function persist() {
    clearTimeout(G.saveT);
    G.saveT = setTimeout(() => { if (!G.doc || !G.board) return; G.doc.view = G.board.getBoundingBox().map(v => +v.toFixed(2)); G.doc.upd = Date.now(); save(); }, 500);
  }
  // Add one object from a command; on success it joins the list (and the undo history).
  function add(c, kind, col) {
    let n = /^(\w+)\s*(\(\s*x\s*\))?\s*=/.exec(c)?.[1];
    if (n === 'y') n = null;
    if (n && G.doc.objs.some(o => o.n === n)) throw new Error(`“${n}” is already used. Pick another name, or delete the old ${n} first.`);
    if (!n) { n = nextName(kind); c = kind === 'fn' ? `${n}(x) = ${c.replace(/^\s*\w+\s*(\(\s*x\s*\))?\s*=\s*/, '')}` : `${n} = ${c.replace(/^\s*\w+\s*=\s*/, '')}`; }
    const o = { n, c, col: col || (kind === 'pt' ? PAL[0] : kind === 'fn' ? PAL[G.doc.objs.length % PAL.length] : LINE) };
    const el = make(o); // throws on a bad command, before anything changes
    remember(); G.doc.objs.push(o); G.el[n] = el; paintAlg(); persist();
    return n;
  }
  const kindOf = c => (/^\s*(\w+\s*=\s*)?\(/.test(c) || /^\s*(\w+\s*=\s*)?(Midpoint|Intersect)\s*\(/i.test(c) ? 'pt' : /^\s*(y\s*=|\w+\s*\(\s*x\s*\)\s*=)/.test(c) ? 'fn' : 'ln');
  // Remove an object and everything built on it.
  function remove(n) {
    const gone = new Set([n]), uses = (o, g) => new RegExp(`(^|[^\\w'])${g}([^\\w']|$)`).test(o.c.split('=').slice(1).join('='));
    for (let grew = true; grew;) { grew = false; for (const o of G.doc.objs) if (!gone.has(o.n) && [...gone].some(g => uses(o, g))) { gone.add(o.n); grew = true; } }
    remember(); G.doc.objs = G.doc.objs.filter(o => !gone.has(o.n)); if (gone.has(G.sel)) G.sel = null; rebuild(); persist(); sfx.trash();
  }
  // ---- clicks on the board ----
  const under = ev => { const hit = G.board.getAllObjectsUnderMouse(ev).filter(e => G.el[e.name] === e); return hit.find(isPt) || hit[0] || null; };
  function pointAt(ev) { const h = under(ev); if (isPt(h)) return h.name; const [x, y] = G.board.getUsrCoordsOfMouse(ev); return add(`${nextName('pt')} = (${fx(x)}, ${fx(y)})`, 'pt'); }
  function down(ev) {
    const t = TOOLS.find(x => x[0] === G.tool), h = under(ev);
    if (G.tool === 'move') { G.sel = h?.name || null; paintAlg(); return; }
    try {
      if (G.tool === 'del') { if (h) remove(h.name); return; }
      if (G.tool === 'point') { if (!isPt(h)) pointAt(ev); return sfx.tap(); }
      if (G.tool === 'slider') { const [x, y] = G.board.getUsrCoordsOfMouse(ev); add(`${nextName('ln')} = Slider(-5, 5, 0.1, 1, ${fx(x)}, ${fx(y)})`, 'ln', PAL[4]); return; }
      if (t[3] === -1) { // a line first, then a point
        if (!G.pick.length) { if (isLine(h)) { G.pick.push(h.name); hint(); } return; }
        const p = pointAt(ev); add(`${G.tool === 'perp' ? 'Perpendicular' : 'Parallel'}(${G.pick[0]}, ${p})`, 'ln'); G.pick = []; hint(); return;
      }
      if (t[3] === -2) { if (h && !isPt(h)) G.pick.push(h.name); if (G.pick.length === 2) { add(`Intersect(${G.pick[0]}, ${G.pick[1]})`, 'pt', PAL[1]); G.pick = []; } hint(); return; }
      const p = pointAt(ev);
      if (G.tool === 'polygon' && G.pick.length >= 3 && p === G.pick[0]) { add(`Polygon(${G.pick.join(', ')})`, 'ln', PAL[G.doc.objs.length % PAL.length]); G.pick = []; hint(); return; }
      if (G.pick.at(-1) !== p) G.pick.push(p);
      if (G.tool !== 'polygon' && G.pick.length === t[3]) {
        const C = { segment: 'Segment', line: 'Line', circle: 'Circle', midpoint: 'Midpoint', angle: 'Angle' }[G.tool];
        add(`${C}(${G.pick.join(', ')})`, G.tool === 'midpoint' ? 'pt' : 'ln', G.tool === 'angle' ? PAL[2] : null); G.pick = [];
      }
      hint();
    } catch (x) { G.pick = []; hint(); toast(x.message, 'bad'); }
  }
  // After a drag: free points keep their new place in their command.
  function up() {
    let moved = false;
    for (const o of G.doc.objs) {
      const e = G.el[o.n], m = /^(\w+)\s*=\s*\((-?[\d.]+),\s*(-?[\d.]+)\)$/.exec(o.c);
      if (m && isPt(e) && (fx(e.X()) !== +m[2] || fx(e.Y()) !== +m[3])) { if (!moved) remember(); moved = true; o.c = `${o.n} = (${fx(e.X())}, ${fx(e.Y())})`; }
    }
    if (moved) paintAlg();
    persist();
  }
  function hint() {
    const t = TOOLS.find(x => x[0] === G.tool), h = $('#gxHint'); if (!h) return;
    h.textContent = G.pick.length ? `${t[1]}: ${G.pick.join(', ')} … ${t[4]}` : t[4];
    $$('.gx-tool').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === G.tool));
  }
  function paintAlg() {
    const box = $('#gxAlg'); if (!box || !G.doc) return;
    box.innerHTML = G.doc.objs.map(o => `<li class="${o.n === G.sel ? 'on' : ''} ${o.err ? 'err' : ''}" data-n="${esc(o.n)}"><button class="gx-dot" data-gx="vis" style="--c:${o.col || LINE}" aria-pressed="${!o.hide}" aria-label="${o.hide ? 'Show' : 'Hide'} ${esc(o.n)}"></button>
      <span class="grow"><b>${esc(o.n)}</b> <span class="mono">${esc(o.err ? o.err : value(o))}</span><small class="muted">${esc(o.c)}</small></span><button class="icb sm" data-gx="del" aria-label="Delete ${esc(o.n)}">${icon('x', 14)}</button></li>`).join('')
      || '<li class="muted gx-empty">Nothing yet. Pick a tool above and click the board, or type below.</li>';
  }
  async function geoOpen(root, id) {
    root.innerHTML = `<div class="ph"><button class="icb" data-act="xpHome" aria-label="Back to Experiment">${icon('left', 20)}</button><h1>Geometry</h1></div><div class="empty">${ember(64)}<br>Loading the board…</div>`;
    try { await loadJXG(); } catch (x) { root.innerHTML = `<div class="ph"><button class="icb" data-act="xpHome" aria-label="Back">${icon('left', 20)}</button><h1>Geometry</h1></div><div class="empty">${esc(x.message)}</div>`; return; }
    if (cur !== 'experiment' || lab !== 'geo') return; // left while loading
    let d = id && geoDoc(id);
    if (!d) { d = { id: uid(), title: 'Untitled construction', upd: Date.now(), objs: [] }; (S.geo ||= []).unshift(d); save(); }
    G.doc = d; G.tool = 'move'; G.pick = []; G.hist = []; G.fut = []; G.sel = null;
    root.innerHTML = `<div class="gx">
      <div class="gx-top"><button class="icb" data-act="xpHome" aria-label="Back to Experiment">${icon('left', 20)}</button><input class="gx-title" id="gxTitle" value="${esc(d.title)}" maxlength="60" aria-label="Construction name">
        <div class="gx-tools" role="toolbar" aria-label="Geometry tools">${TOOLS.map(([k, n, p]) => `<button class="gx-tool" data-gx="tool" data-t="${k}" aria-pressed="${k === 'move'}" title="${n}">${gico(p)}<span>${n}</span></button>`).join('')}</div>
        <span class="gx-sp"></span><button class="icb" data-gx="undo" title="Undo (Ctrl Z)" aria-label="Undo">${icon('undo', 18)}</button><button class="icb" data-gx="redo" title="Redo (Ctrl Y)" aria-label="Redo"><span class="gx-flip">${icon('undo', 18)}</span></button>
        <button class="icb" data-gx="fit" title="Fit everything in view" aria-label="Fit to view">${icon('focus', 18)}</button><button class="icb" data-gx="png" title="Save as picture" aria-label="Save as picture">${icon('down', 18)}</button></div>
      <div class="gx-body"><aside class="gx-side"><h3>Algebra</h3><ul class="gx-alg" id="gxAlg" aria-live="polite"></ul>
        <form class="gx-input" id="gxIn"><label class="sr" for="gxCmd">Input</label><input class="inp" id="gxCmd" placeholder="Input: A=(1,2) · f(x)=x^2 · Circle(A, 3)" autocomplete="off" spellcheck="false"><button type="button" class="icb sm" data-gx="help" aria-label="Commands">?</button></form></aside>
        <div class="gx-main"><div id="gxBoard" class="gx-board jxgbox"></div><p class="gx-hint" id="gxHint" role="status"></p></div></div></div>`;
    rebuild(); hint();
    $('#gxTitle').oninput = e => { d.title = e.target.value.trim() || 'Untitled construction'; persist(); };
    $('#gxIn').onsubmit = e => {
      e.preventDefault(); const inp = $('#gxCmd'), v = inp.value.trim(); if (!v) return;
      try { add(v, kindOf(v)); inp.value = ''; sfx.ok(); } catch (x) { toast(x.message, 'bad'); replay(inp, 'shake'); }
    };
    $('.gx').onclick = e => {
      const b = e.target.closest('[data-gx]'); if (!b) return;
      const k = b.dataset.gx, n = b.closest('[data-n]')?.dataset.n, o = G.doc.objs.find(x => x.n === n);
      if (k === 'tool') { G.tool = b.dataset.t; G.pick = []; hint(); sfx.tap(); }
      else if (k === 'del' && n) remove(n);
      else if (k === 'vis' && o) { remember(); o.hide = !o.hide; G.el[n]?.setAttribute({ visible: !o.hide }); paintAlg(); persist(); }
      else if (k === 'undo' || k === 'redo') { const [from, to] = k === 'undo' ? [G.hist, G.fut] : [G.fut, G.hist]; if (!from.length) return; to.push(snap()); G.doc.objs = JSON.parse(from.pop()); rebuild(); persist(); }
      else if (k === 'fit') { const pts = Object.values(G.el).filter(isPt); if (!pts.length) G.board.setBoundingBox([-8, 6, 8, -6], true); else { const xs = pts.map(p => p.X()), ys = pts.map(p => p.Y()), pad = 2; G.board.setBoundingBox([Math.min(...xs) - pad, Math.max(...ys) + pad, Math.max(...xs) + pad, Math.min(...ys) - pad], true); } persist(); }
      else if (k === 'png') exportPng();
      else if (k === 'help') popover(b, `<div class="menu gx-help"><b>Type in the input bar</b><ul>${[['A=(1, 2)', 'a point'], ['f(x)=x^2-3x+1', 'a graph (y=… works too)'], ['a=Slider(-5, 5, 0.1, 1)', 'a slider; use a in other inputs'], ['Segment(A, B)', 'also Line, Ray'], ['Circle(A, B) · Circle(A, 3)', 'through a point, or radius'], ['Polygon(A, B, C)', 'any number of corners'], ['Midpoint(A, B)', ''], ['Perpendicular(a, A)', 'also Parallel'], ['Angle(A, B, C)', 'B is the vertex'], ['Intersect(a, c)', 'Intersect(a, c, 1) for the second one']].map(([c, t]) => `<li><code>${c}</code> <span class="muted">${t}</span></li>`).join('')}</ul></div>`);
    };
    $('#gxAlg').onclick = e => { const li = e.target.closest('[data-n]'); if (li && !e.target.closest('[data-gx]')) { G.sel = li.dataset.n; paintAlg(); } };
  }
  function exportPng() {
    try {
      const svg = G.board.renderer.svgRoot.cloneNode(true), r = G.board.renderer.svgRoot.getBoundingClientRect();
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', r.width); svg.setAttribute('height', r.height);
      const img = new Image(), url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
      img.onload = () => {
        const c = Object.assign(document.createElement('canvas'), { width: r.width * 2, height: r.height * 2 }), x = c.getContext('2d');
        x.fillStyle = getComputedStyle($('#gxBoard')).backgroundColor; x.fillRect(0, 0, c.width, c.height); x.scale(2, 2); x.drawImage(img, 0, 0); URL.revokeObjectURL(url);
        c.toBlob(b => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `${G.doc.title}.png` }); a.click(); toast('Picture saved.'); });
      };
      img.src = url;
    } catch { toast('Could not make the picture.', 'bad'); }
  }
  addEventListener('keydown', e => {
    if (cur !== 'experiment' || lab !== 'geo' || !G.board || e.target.closest('input,textarea') || $('.scrim:not(.out)')) return;
    if (e.key === 'Escape') { G.tool = 'move'; G.pick = []; hint(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && G.sel) remove(G.sel);
    else if (e.ctrlKey && e.key.toLowerCase() === 'z') $('[data-gx="undo"]')?.click();
    else if (e.ctrlKey && e.key.toLowerCase() === 'y') $('[data-gx="redo"]')?.click();
    else return;
    e.preventDefault();
  });

  // ================= coding =================
  const LANG = { c: { name: 'C', ext: 'c' }, cpp: { name: 'C++', ext: 'cpp' }, py: { name: 'Python', ext: 'py' }, js: { name: 'JavaScript', ext: 'js' } };
  const TPL = {
    c: '#include <stdio.h>\n\nint main(void) {\n    int a, b;\n    scanf("%d %d", &a, &b);\n    printf("%d\\n", a + b);\n    return 0;\n}\n',
    cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << "\\n";\n    return 0;\n}\n',
    py: 'a, b = map(int, input().split())\nprint(a + b)\n',
    js: "const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconsole.log(a + b);\n",
  };
  // Practice challenges: [id, title, level, statement, tests]. Passing every test the first time earns XP.
  const CHALLENGES = [
    ['sum', 'Sum of two', 1, 'Read two whole numbers **a** and **b** on one line and print **a + b**.', [['2 3', '5'], ['-4 10', '6'], ['1000000 2000000', '3000000']]],
    ['fizz', 'FizzBuzz', 1, 'Read **n**. For each i from 1 to n print **Fizz** if i divides by 3, **Buzz** if by 5, **FizzBuzz** if both, else i.', [['5', '1\n2\nFizz\n4\nBuzz'], ['15', '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz']]],
    ['rev', 'Reverse a word', 1, 'Read one word and print it backwards.', [['tempo', 'opmet'], ['racecar', 'racecar'], ['a', 'a']]],
    ['vow', 'Count the vowels', 1, 'Read a line of text and print how many vowels (a, e, i, o, u, any case) it has.', [['Hello World', '3'], ['rhythm', '0'], ['AEIOU aeiou', '10']]],
    ['max', 'Biggest number', 1, 'The first line has **n**, the second has n whole numbers. Print the biggest.', [['5\n3 9 -2 9 4', '9'], ['1\n-7', '-7'], ['3\n-1 -2 -3', '-1']]],
    ['prime', 'Is it prime?', 2, 'Read **n** (1 ≤ n ≤ 10⁹) and print **YES** if it is prime, else **NO**.', [['2', 'YES'], ['1', 'NO'], ['97', 'YES'], ['1000000007', 'YES'], ['999999999', 'NO']]],
    ['gcd', 'Greatest common divisor', 2, 'Read **a** and **b** and print their greatest common divisor.', [['12 18', '6'], ['17 5', '1'], ['1000000000 999999998', '2']]],
    ['fib', 'Fibonacci', 2, 'Read **n** (0 ≤ n ≤ 90) and print the n-th Fibonacci number, with F(0)=0 and F(1)=1. It needs 64-bit numbers.', [['0', '0'], ['10', '55'], ['90', '2880067194370816120']]],
  ];
  const KW = {
    c: 'auto break case char const continue default do double else enum extern float for goto if inline int long return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false NULL size_t',
    py: 'and as assert break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield print input range len int str float list dict set map',
    js: 'break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null return super switch this throw true try typeof undefined var void while yield async await of console require',
  };
  KW.cpp = KW.c + ' class namespace using template typename public private protected new delete this virtual override nullptr std string vector map set cin cout endl auto';
  // A tiny highlighter: comments, strings, numbers, preprocessor lines and keywords. Everything else is escaped as is.
  function hl(code, lang) {
    const kw = new Set(KW[lang].split(' ')), cmt = lang === 'py' ? '#[^\\n]*' : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)';
    const re = new RegExp(`(${cmt})|("(?:\\\\.|[^"\\\\\\n])*"?|'(?:\\\\.|[^'\\\\\\n])*'?|\`(?:\\\\.|[^\`\\\\])*\`?)|(\\b\\d[\\d_.]*\\b)|(^[ \\t]*#[ \\t]*\\w+)|([A-Za-z_]\\w*)`, 'gm');
    let out = '', last = 0, m;
    while ((m = re.exec(code))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(code.slice(last, m.index)); last = re.lastIndex;
      const [t, c, s, n, pp, id] = m, cls = c ? 'cm' : s ? 'st' : n ? 'nu' : pp ? 'pp' : id && kw.has(id) ? 'kw' : id && code[re.lastIndex] === '(' ? 'fn' : '';
      out += cls ? `<span class="t-${cls}">${esc(t)}</span>` : esc(t);
    }
    return out + esc(code.slice(last)) + '\n';
  }
  const files = () => (S.code ||= []);
  let F = null, out = null, langsP = null, tab = 'out', busy = false;
  const desk = () => !!window.tempoApp?.code;
  const langsOk = () => (langsP ||= desk() ? window.tempoApp.code.langs().catch(() => ({})) : Promise.resolve({}));
  const newFile = (lang = 'py', extra = {}) => { const f = { id: uid(), title: 'Untitled', lang, code: TPL[lang], stdin: '2 3', tests: [], upd: Date.now(), ...extra }; files().unshift(f); save(); return f; };
  function codeOpen(root, id) {
    const prev = F; F = files().find(f => f.id === id) || files()[0] || newFile();
    if (F !== prev) { out = null; tab = F.task ? 'task' : 'out'; }
    root.innerHTML = `<div class="cd">
      <aside class="cd-side"><div class="cd-sh"><button class="icb" data-act="xpHome" aria-label="Back to Experiment">${icon('left', 20)}</button><b class="grow">Coding</b><button class="icb" data-cd="new" title="New file" aria-label="New file">${icon('plus', 18)}</button><button class="icb" data-cd="open" title="Open a file from this PC" aria-label="Open a file">${icon('folder', 18)}</button></div>
        <ul class="cd-files" id="cdFiles"></ul><h4>Challenges</h4><ul class="cd-ch">${CHALLENGES.map(([k, t, lv]) => `<li><button data-cd="ch" data-k="${k}"><span class="cd-lv l${lv}">${lv === 1 ? 'EASY' : 'MEDIUM'}</span><span class="grow">${t}</span>${files().some(f => f.ch === k && f.solved) ? '<span class="ok-chip">✓</span>' : ''}</button></li>`).join('')}</ul></aside>
      <section class="cd-main"><div class="cd-bar"><input class="cd-title" id="cdTitle" maxlength="60" aria-label="File name">
          <div class="seg cd-lang" role="radiogroup" aria-label="Language">${Object.entries(LANG).map(([k, v]) => `<button role="radio" data-cd="lang" data-k="${k}">${v.name}</button>`).join('')}</div>
          <span class="grow"></span>
          <button class="btn sm ghost" data-cd="todo" title="Add the TODO comments in this file to your To-do list">${icon('todo', 15)} To-do</button>
          <button class="btn sm ghost" data-cd="save" title="Save to a file on this PC (Ctrl S)">${icon('down', 15)} Save</button>
          <button class="btn sm ghost" data-cd="ai" title="Ask Tempo about this code">${icon('spark', 15)} Ask Tempo</button>
          <button class="btn sm cd-run" data-cd="run" title="Run (Ctrl Enter)">${icon('play', 15)} Run</button></div>
        <div class="cd-ed"><div class="cd-gut" id="cdGut" aria-hidden="true"></div><div class="cd-code"><pre class="cd-hl" id="cdHl" aria-hidden="true"></pre><textarea class="cd-ta" id="cdTa" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Code editor"></textarea></div></div>
        <div class="cd-pan"><div class="cd-tabs" role="tablist">${[['task', 'Task'], ['in', 'Input'], ['out', 'Output'], ['tests', 'Tests'], ['tempo', 'Tempo']].map(([k, n]) => `<button role="tab" data-cd="tab" data-k="${k}">${n}</button>`).join('')}<span class="grow"></span><span class="cd-st" id="cdSt" role="status"></span></div><div class="cd-body" id="cdBody"></div></div></section></div>`;
    const ta = $('#cdTa');
    const syncScroll = () => { $('#cdHl').scrollTop = ta.scrollTop; $('#cdHl').scrollLeft = ta.scrollLeft; $('#cdGut').scrollTop = ta.scrollTop; };
    const paintCode = () => { $('#cdHl').innerHTML = hl(ta.value, F.lang); $('#cdGut').innerHTML = Array.from({ length: ta.value.split('\n').length }, (_, i) => `<span>${i + 1}</span>`).join(''); syncScroll(); };
    let saveT = 0;
    ta.value = F.code; $('#cdTitle').value = F.title;
    ta.oninput = () => { F.code = ta.value; paintCode(); clearTimeout(saveT); saveT = setTimeout(() => { F.upd = Date.now(); save(); }, 400); };
    ta.onscroll = syncScroll;
    ta.onkeydown = e => {
      const s = ta.selectionStart, en = ta.selectionEnd, v = ta.value, ins = t => { ta.setRangeText(t, s, en, 'end'); ta.oninput(); };
      if (e.key === 'Tab') { e.preventDefault(); if (e.shiftKey) { const ls = v.lastIndexOf('\n', s - 1) + 1; if (v.slice(ls, ls + 4) === '    ') { ta.setRangeText('', ls, ls + 4, 'preserve'); ta.oninput(); } } else ins('    '); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
      else if (e.key === 'Enter') { e.preventDefault(); const line = v.slice(v.lastIndexOf('\n', s - 1) + 1, s), ind = /^\s*/.exec(line)[0], more = /[{:([]\s*$/.test(line) ? '    ' : ''; ins('\n' + ind + more); }
      else if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); diskSave(); }
    };
    $('#cdTitle').oninput = e => { F.title = e.target.value.trim() || 'Untitled'; F.upd = Date.now(); save(); paintFiles(); };
    $('.cd').onclick = e => { const b = e.target.closest('[data-cd]'); if (b) act(b.dataset.cd, b); };
    $('#cdFiles').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; if (e.target.closest('[data-del]')) return delFile(b.dataset.f); go('experiment', { lab: 'code', id: b.dataset.f }); };
    paintCode(); paintBar(); paintFiles(); paintPan();
    langsOk().then(have => { for (const [k, v] of Object.entries(have)) if (!v.ok) $(`.cd-lang [data-k="${k}"]`)?.setAttribute('title', `${v.name} is not installed`); });
    ta.focus();
  }
  function paintFiles() {
    const ul = $('#cdFiles'); if (!ul) return;
    ul.innerHTML = files().map(f => `<li><button class="${f === F ? 'on' : ''}" data-f="${f.id}"><span class="cd-ext">${LANG[f.lang].ext}</span><span class="grow">${esc(f.title)}</span>${f.solved ? '<span class="ok-chip">✓</span>' : ''}<span class="icb sm" data-del title="Delete" aria-label="Delete ${esc(f.title)}">${icon('x', 13)}</span></button></li>`).join('');
  }
  function paintBar() { $$('.cd-lang [data-k]').forEach(b => { b.classList.toggle('on', b.dataset.k === F.lang); b.setAttribute('aria-checked', b.dataset.k === F.lang); }); }
  const status = (t, cls = '') => { const s = $('#cdSt'); if (s) { s.textContent = t; s.className = 'cd-st ' + cls; } };
  function paintPan() {
    $$('.cd-tabs [data-k]').forEach(b => { b.setAttribute('aria-selected', b.dataset.k === tab); b.classList.toggle('on', b.dataset.k === tab); b.hidden = b.dataset.k === 'task' && !F.task; });
    const body = $('#cdBody'); if (!body) return;
    body.oninput = null;
    if (tab === 'task') body.innerHTML = `<div class="mdv cd-task">${L.md(F.task || '')}</div>`;
    else if (tab === 'in') { body.innerHTML = `<label class="sr" for="cdIn">Program input</label><textarea class="cd-stdin" id="cdIn" spellcheck="false" placeholder="What the program reads (stdin), e.g. 2 3"></textarea>`; const t = $('#cdIn'); t.value = F.stdin || ''; t.oninput = () => { F.stdin = t.value; save(); }; }
    else if (tab === 'out') body.innerHTML = !out ? `<p class="muted cd-hint">Press <b>Run</b> (Ctrl Enter). Input comes from the Input tab.${desk() ? '' : ' Running code needs the Tempo desktop app.'}</p>`
      : `${out.warnings ? `<pre class="cd-warn">${esc(out.warnings)}</pre>` : ''}<pre class="cd-out">${out.stdout ? esc(out.stdout) : '<span class="muted">(no output)</span>'}</pre>${out.stderr ? `<pre class="cd-err">${esc(out.stderr)}</pre>` : ''}${out.cut ? '<p class="muted">Output was cut at 100 000 characters.</p>' : ''}
        ${!out.ok ? `<button class="btn sm ghost" data-cd="explain">${icon('spark', 15)} Explain this error with Tempo</button>` : ''}`;
    else if (tab === 'tests') {
      body.innerHTML = `<div class="cd-tests">${(F.tests || []).map((t, i) => `<div class="cd-test ${t.res || ''}" data-i="${i}"><b>#${i + 1}</b><label>Input<textarea data-tk="in" spellcheck="false">${esc(t.in)}</textarea></label><label>Expected<textarea data-tk="out" spellcheck="false">${esc(t.out)}</textarea></label>
        <span class="cd-tres">${t.res === 'pass' ? '✓ pass' : t.res === 'fail' ? '✗ fail' : ''}${t.got != null && t.res === 'fail' ? `<small>got: ${esc(t.got.slice(0, 120))}</small>` : ''}</span><button class="icb sm" data-cd="tdel" aria-label="Delete test ${i + 1}">${icon('x', 13)}</button></div>`).join('') || '<p class="muted cd-hint">No tests yet. A test is an input and the output you expect.</p>'}
        </div><div class="row cd-trow"><button class="btn sm ghost" data-cd="tadd">${icon('plus', 14)} Add a test</button><button class="btn sm" data-cd="tall">${icon('play', 14)} Run all tests</button><small class="muted">Each test runs the program with its input and checks the output.</small></div>`;
      body.oninput = e => { const tk = e.target.dataset.tk, i = +e.target.closest('[data-i]')?.dataset.i; if (tk && F.tests[i]) { F.tests[i][tk] = e.target.value; F.tests[i].res = ''; save(); } };
    }
    else if (tab === 'tempo') body.innerHTML = `${F.ai ? `<div class="mdv cd-ai">${L.md(F.ai)}</div>` : '<p class="muted cd-hint">Ask Tempo anything about this code, or pick a quick action. Uses AI tokens.</p>'}<form class="cd-ask" id="cdAsk"><label class="sr" for="cdAskIn">Ask Tempo about this code</label><input class="inp" id="cdAskIn" maxlength="600" placeholder="e.g. Solve this, or why does line 3 crash?" autocomplete="off"><button class="btn sm" aria-label="Ask Tempo">${icon('send', 15)}</button></form><div class="row">${[['explain', 'Explain the last error'], ['ai-review', 'Review my code'], ['ai-walk', 'Explain it line by line']].map(([k, n]) => `<button class="btn sm ghost" data-cd="${k}">${n}</button>`).join('')}</div>`;
    const ask = $('#cdAsk', body);
    if (ask) ask.onsubmit = e => { e.preventDefault(); const t = $('#cdAskIn', body).value.trim(); if (t) askTempo('ask', t); else sfx.bad(); };
    window.mdEnhance?.(body);
  }
  const norm = s => String(s).replace(/\r/g, '').split('\n').map(l => l.trimEnd()).join('\n').trim();
  async function exec(stdin) {
    if (!desk()) throw new Error('Running code needs the Tempo desktop app.');
    const have = await langsOk();
    if (have[F.lang] && !have[F.lang].ok) throw new Error(`${LANG[F.lang].name} is not installed in this copy of Tempo.`);
    return window.tempoApp.code.run({ lang: F.lang, code: F.code, stdin });
  }
  async function run() {
    if (busy) return; busy = true; status('Running…', 'busy'); $('.cd-run')?.classList.add('busy');
    try {
      out = await exec(F.stdin || '');
      status(out.ok ? `✓ Done in ${out.ms} ms` : out.timedOut ? '⏱ Stopped: took longer than 8 s' : out.phase === 'compile' ? '✗ Did not compile' : `✗ Exited with code ${out.exit}`, out.ok ? 'ok' : 'bad');
      out.ok ? sfx.ok() : sfx.bad();
    } catch (x) { out = { ok: false, stdout: '', stderr: x.message }; status('✗ ' + x.message, 'bad'); sfx.bad(); }
    busy = false; $('.cd-run')?.classList.remove('busy'); tab = 'out'; paintPan();
  }
  async function runTests() {
    if (busy || !F.tests?.length) return; busy = true; let pass = 0;
    try {
      for (const [i, t] of F.tests.entries()) {
        status(`Test ${i + 1} of ${F.tests.length}…`, 'busy');
        const r = await exec(t.in); t.got = r.ok ? r.stdout : (r.stderr || r.stdout); t.res = r.ok && norm(r.stdout) === norm(t.out) ? 'pass' : 'fail'; pass += t.res === 'pass';
        if (r.phase === 'compile') { out = r; break; }
      }
    } catch (x) { status('✗ ' + x.message, 'bad'); busy = false; return; }
    busy = false; save();
    const all = pass === F.tests.length;
    status(`${all ? '✓' : '✗'} ${pass} of ${F.tests.length} tests pass`, all ? 'ok' : 'bad'); all ? sfx.win() : sfx.bad();
    if (all && F.ch && !F.solved) { F.solved = true; save(); addXp(15); confetti(); toast('Challenge solved! +15 XP'); paintFiles(); }
    tab = out?.phase === 'compile' && !all ? 'out' : 'tests'; paintPan();
  }
  async function askTempo(kind, said = '') {
    const err = out && !out.ok ? (out.stderr || out.stdout || '').slice(0, 3000) : '';
    if (kind === 'explain' && !err) return toast('Run the program first; there is no error to explain.');
    tab = 'tempo'; F.ai = '*Tempo is reading your code…*'; paintPan();
    const ask = { explain: `My ${LANG[F.lang].name} program fails with this:\n\`\`\`\n${err}\n\`\`\`\nExplain in plain words what the error means, which line causes it and how to fix it. Show only the lines to change.`,
      review: `Review my ${LANG[F.lang].name} program like a kind teacher: what works, one or two bugs or risks, and one improvement. Keep it short.`,
      walk: `Explain my ${LANG[F.lang].name} program line by line for a beginner, short.`,
      ask: `${said}${err ? `\n\nThe last run printed:\n\`\`\`\n${err}\n\`\`\`` : ''}` }[kind];
    try { F.ai = await askAI([{ role: 'user', content: `${ask}\n\n\`\`\`${F.lang}\n${F.code.slice(0, 12000)}\n\`\`\`` }], `You help a student with their own ${LANG[F.lang].name} code in the Tempo coding lab. Markdown, short, friendly. Explain, debug, fix or write code when asked.${F.ch && !F.solved ? ' This is a practice challenge: start with a hint, and give the full solution only when they ask for it.' : ''}`, { feature: 'code' }); }
    catch (x) { F.ai = '> ' + x.message; }
    save(); if (cur === 'experiment' && lab === 'code') paintPan();
  }
  async function diskSave() {
    if (!desk()) return saveFile(`${F.title}.${LANG[F.lang].ext}`, F.code, 'text/plain');
    try { const p = await window.tempoApp.code.save(F.title, LANG[F.lang].ext, F.code); if (p) toast('Saved to ' + p); } catch (x) { toast(x.message, 'bad'); }
  }
  function delFile(id) {
    const i = files().findIndex(f => f.id === id), [gone] = files().splice(i, 1); save(); sfx.trash();
    toast(`Deleted “${gone.title}”.`, '', ['Undo', () => { files().splice(i, 0, gone); save(); if (cur === 'experiment' && lab === 'code') go('experiment', { lab: 'code', id: gone.id }); }]);
    go('experiment', { lab: 'code', id: files()[0]?.id });
  }
  async function act(k, b) {
    if (k === 'lang') { const was = F.lang; F.lang = b.dataset.k; if (!F.code.trim() || F.code.trim() === TPL[was].trim()) F.code = TPL[F.lang]; save(); go('experiment', { lab: 'code', id: F.id }); }
    else if (k === 'run') run();
    else if (k === 'tab') { tab = b.dataset.k; paintPan(); }
    else if (k === 'new') { newFile(F?.lang || 'py'); go('experiment', { lab: 'code', id: files()[0].id }); }
    else if (k === 'open') {
      if (!desk()) return toast('Opening files needs the Tempo desktop app.');
      try { const r = await window.tempoApp.code.open(); if (!r) return; const ext = r.name.split('.').pop().toLowerCase(), lang = { c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', hpp: 'cpp', py: 'py', js: 'js' }[ext] || 'py'; const f = newFile(lang, { title: r.name.replace(/\.\w+$/, ''), code: r.text }); go('experiment', { lab: 'code', id: f.id }); } catch (x) { toast(x.message, 'bad'); }
    }
    else if (k === 'save') diskSave();
    else if (k === 'todo') {
      const todos = [...F.code.matchAll(/(?:\/\/|#)\s*(?:TODO|FIXME)[:\s]+(.+)/gi)].map(m => m[1].trim()).slice(0, 10), list = todos.length ? todos : [`Finish ${F.title}`];
      let n = 0; for (const t of list) { try { window.addTask(`${F.title}: ${t}`.slice(0, 120)); n++; } catch { /* already on the list */ } }
      sfx.ok(); toast(n ? `Added ${n} task${n === 1 ? '' : 's'} to your To-do list.` : 'Those tasks are already on your list.');
    }
    else if (k === 'ai') { tab = 'tempo'; paintPan(); }
    else if (k === 'explain') askTempo('explain');
    else if (k.startsWith('ai-')) askTempo(k.slice(3));
    else if (k === 'tadd') { (F.tests ||= []).push({ in: '', out: '' }); save(); tab = 'tests'; paintPan(); }
    else if (k === 'tdel') { F.tests.splice(+b.closest('[data-i]').dataset.i, 1); save(); paintPan(); }
    else if (k === 'tall') runTests();
    else if (k === 'ch') {
      const [id, title, , text, tests] = CHALLENGES.find(c => c[0] === b.dataset.k), lang = F?.lang || 'py';
      const f = files().find(x => x.ch === id) || newFile(lang, { title, ch: id, code: lang === 'py' || lang === 'js' ? '' : TPL[lang].replace(/int a, b;[\s\S]*?(return 0;)/, '// your code here\n    $1'),
        task: `### ${title}\n${text}\n\nWrite your program, then press **Run all tests** on the Tests tab.`, tests: tests.map(([i, o]) => ({ in: i, out: o })), stdin: tests[0][0] });
      go('experiment', { lab: 'code', id: f.id });
    }
  }

  PAGES.experiment = {
    render(root, arg) {
      if (!xp.st) { root.innerHTML = '<div class="xp-gate"><div class="empty">Checking the Experiment pack…</div></div>'; return void (xpApi() ? xpApi().status() : Promise.resolve({ installed: false })).catch(() => ({ installed: false })).then(st => { xp.st = st; if (cur === 'experiment') PAGES.experiment.render($('#page'), arg); }); }
      if (!xp.st.installed) { geoStop(); return gate(root); }
      if (arg?.lab) lab = arg.lab;
      if (lab !== 'geo') geoStop();
      if (lab === 'geo') return geoOpen(root, arg?.id || G.doc?.id);
      if (lab === 'code') return codeOpen(root, arg?.id || F?.id);
      home(root);
    },
  };
})();
