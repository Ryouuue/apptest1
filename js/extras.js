// Small features shared across pages: mind map, focus mode, quick capture, weekly recap, planner, calendar export, shortcuts.
'use strict';

function saveFile(name, data, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ----- PDF: a clean, light A4 copy of rendered markdown (a note, a tutor chat). The desktop app prints it in a hidden window
// with scripts off and asks where to save; a plain browser prints it from a hidden frame ("Save as PDF" in the print dialog). -----
const PDF_CSS = `@page{size:A4;margin:18mm 16mm}*{box-sizing:border-box}html,body{background:#fff}
body{margin:0;color:#1d1d22;font:11pt/1.6 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;overflow-wrap:break-word}
header{border-bottom:2px solid #1d1d22;padding-bottom:8px;margin-bottom:18px}header h1{font-size:22pt;line-height:1.2;margin:0}header p{margin:4px 0 0;color:#6b6b76;font-size:9.5pt}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.2em 0 .4em;break-after:avoid}h1{font-size:17pt}h2{font-size:14pt}h3{font-size:12pt}
p,ul,ol,blockquote,pre,figure,.tbl,.callout{margin:0 0 .8em}ul,ol{padding-left:1.4em}li{margin:.15em 0}li.tk{list-style:none;margin-left:-1.3em}
img,svg{max-width:100%;height:auto}img{border-radius:6px;break-inside:avoid}a{color:#2d5bd7;text-decoration:none}
code{font:9.5pt Consolas,"Cascadia Mono",monospace;background:#f1f1f4;padding:1px 4px;border-radius:4px}pre{background:#f6f6f8;border:1px solid #e3e3e8;border-radius:8px;padding:10px 12px;white-space:pre-wrap}pre code{background:none;padding:0}
blockquote{border-left:3px solid #c9c9d2;margin-left:0;padding-left:12px;color:#4a4a55}mark{background:#fff1a6}.tag{color:#7048c8}hr{border:0;border-top:1px solid #d9d9e0;margin:1.2em 0}
table{border-collapse:collapse;width:100%;font-size:10pt}th,td{border:1px solid #d9d9e0;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f3f3f6}tr{break-inside:avoid}
.callout{border:1px solid #d6dcf5;border-left:4px solid #5b7bd6;background:#f4f6fd;border-radius:6px;padding:8px 12px;break-inside:avoid}.ct{font-weight:600}.cb>:last-child{margin-bottom:0}summary{list-style:none}
.math{font-family:"Cambria Math",Cambria,serif}.fn{font-size:.75em}.fns{border-top:1px solid #d9d9e0;margin-top:1.5em;font-size:9.5pt;color:#4a4a55}
.chart svg{width:100%;max-width:520px}.chart text{font-size:11px;fill:#33333b}.chart .ax{fill:none;stroke:#8a8a96;stroke-width:1.5}.chart .ln{fill:none;stroke:#5b7bd6;stroke-width:2.5}
.chart .s0{fill:#5b7bd6}.chart .s1{fill:#e8774a}.chart .s2{fill:#46a86b}.chart .s3{fill:#d4a72c}.chart .s4{fill:#a35bd6}.chart .s5{fill:#d65b8a}
.msg{margin:0 0 14px}.who{font-size:8.5pt;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b6b76;margin-bottom:2px}.msg.user .txt{background:#f3f3f6;border-radius:8px;padding:8px 12px;white-space:pre-wrap}`;
async function savePDF(title, sub, body) {
  // Pictures live in IndexedDB; the printed copy carries them inline.
  const ids = [...new Set([...body.matchAll(/data-img="(\w+)"/g)].map(m => m[1]))], src = {};
  await Promise.all(ids.map(async id => {
    try { const b = await idb.get(id); if (b) src[id] = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); }); } catch { /* a missing picture is left out */ }
  }));
  body = body.replace(/data-img="(\w+)"/g, (m, id) => (src[id] ? `src="${src[id]}"` : m));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PDF_CSS}</style></head><body><header><h1>${esc(title)}</h1><p>${esc(sub)}</p></header><main>${body}</main></body></html>`;
  const pdf = window.tempoApp?.pdf;
  if (pdf) {
    try { const p = await pdf.save(html, title); if (p) { sfx.ok(); toast('Saved ' + p.split(/[\\/]/).pop() + '.'); } } catch (e) { toast('Could not save the PDF: ' + e.message, 'bad'); }
    return;
  }
  // No scripts run in the copy (sandbox without allow-scripts); allow-modals lets it open the print dialog.
  const f = Object.assign(document.createElement('iframe'), { className: 'pdf-frame', srcdoc: html, tabIndex: -1, title: 'Print copy' });
  f.setAttribute('sandbox', 'allow-same-origin allow-modals'); f.setAttribute('aria-hidden', 'true');
  f.onload = () => { f.contentWindow.addEventListener('afterprint', () => f.remove()); f.contentWindow.print(); };
  document.body.append(f);
}

// ----- mind map: a tidy left-to-right tree drawn from a note's headings and bullets -----
function mindmap(title, body) {
  const root = L.outline(body, title);
  if (!root.kids.length) return toast('Add headings or bullet points to this note first.');
  const W = 190, GAP = 56, H = 46, nodes = [], links = [];
  let row = 0, deep = 0;
  (function place(n, depth) {
    n.kids.forEach(k => place(k, depth + 1));
    n.y = n.kids.length ? (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2 : row++ * H + 30;
    n.x = depth * (W + GAP) + 8; deep = Math.max(deep, depth); nodes.push(n);
    for (const k of n.kids) links.push(`M${n.x + W} ${n.y}C${n.x + W + GAP / 2} ${n.y} ${k.x - GAP / 2} ${k.y} ${k.x} ${k.y}`);
  })(root, 0);
  const w = (deep + 1) * (W + GAP), h = row * H + 20;
  modal(`<h2>Mind map</h2><p class="muted">${nodes.length} ideas from “${esc(title)}”. Built from headings and bullet points.</p>
    <div style="overflow:auto;max-height:64vh;margin-top:12px" tabindex="0" role="img" aria-label="Mind map of ${esc(title)}"><svg class="mm" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    ${links.map(d => `<path d="${d}"/>`).join('')}${nodes.map((n, i) => `<g class="${n === root ? 'root' : ''}" style="--i:${i}"><title>${esc(n.t)}</title><rect x="${n.x}" y="${n.y - 16}" width="${W}" height="32" rx="9"/><text x="${n.x + 12}" y="${n.y + 4}">${esc(n.t.length > 25 ? n.t.slice(0, 24) + '…' : n.t)}</text></g>`).join('')}</svg></div>`, 'wide');
}

// ----- focus mode: nothing on screen but the clock -----
ACT.zen = () => {
  if ($('.zen')) return;
  if (!S.timer.running) ACT.tToggle();
  const z = document.createElement('div');
  z.className = 'zen dots'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', 'Focus mode'); z._prev = document.activeElement;
  z.innerHTML = `<small class="mono muted" id="zenL"></small><div class="zen-ring"><b id="zenT" role="timer"></b></div><p class="muted" style="max-width:420px">“${QUOTES[Math.floor(Math.random() * QUOTES.length)]}”</p>
    <div class="row" style="justify-content:center"><button class="btn ghost" id="zenP" data-act="tToggle">Pause</button><button class="btn" data-act="tDone">Finish and log</button><button class="btn ghost" data-act="zenExit">Exit <kbd style="margin-left:4px">Esc</kbd></button></div>`;
  document.body.append(z); tick(); $('#zenP').focus();
};
ACT.zenExit = () => { const z = $('.zen'); if (z) { z.remove(); z._prev?.focus?.(); } };

// ----- quick capture: catch a thought from anywhere -----
ACT.capture = () => {
  const m = modal(`<h2>Quick capture</h2><p class="muted">Catch the thought now, sort it later.</p><label class="f" for="cap">Thought</label><textarea class="inp" id="cap" maxlength="600" autofocus></textarea>
    <p class="err" role="alert"></p><div class="foot"><button class="btn ghost" data-k="note">Save as note</button><button class="btn" data-k="sticky">Stick on Big Archive <kbd style="margin-left:4px;color:inherit;border-color:currentColor">Ctrl ↵</kbd></button></div>`);
  const put = kind => {
    const t = $('#cap', m).value.trim();
    if (!t) { $('.err', m).textContent = 'Type something first.'; replay(m, 'shake'); return sfx.bad(); }
    if (kind === 'note') S.notes.push({ id: uid(), title: t.split('\n')[0].slice(0, 50), body: t, upd: Date.now() });
    else {
      const b = archiveBoard(), v = b.view, n = b.stickies.length;
      b.stickies.push({ id: uid(), x: Math.round((260 + n % 5 * 34 - v.x) / v.z), y: Math.round((150 + n % 5 * 34 - v.y) / v.z), w: 190, h: 170, c: '#fde68a', t, r: +(Math.random() * 5 - 2.5).toFixed(1), z: Math.max(0, ...b.stickies.map(s => s.z || 1)) + 1 });
      b.upd = Date.now();
    }
    save(); closeModal(); sfx.drop(); checkAch();
    const page = kind === 'note' ? 'notes' : 'board', open = () => (kind === 'note' ? go(page) : openBoard(archiveBoard().id));
    if (cur === page) open();
    toast(kind === 'note' ? 'Saved as a note.' : 'Stuck on the Big Archive.', '', cur === page ? null : ['Open', open]);
  };
  $('.foot', m).onclick = e => { const b = e.target.closest('button'); if (b) put(b.dataset.k); };
  $('#cap', m).onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); put('sticky'); } };
};

// ----- weekly recap -----
ACT.recap = () => {
  const t = today(), ws = L.weekStart(t), by = {};
  for (const s of S.sessions) by[s.d] = (by[s.d] || 0) + s.m;
  const week = o => Array.from({ length: 7 }, (_, i) => by[L.addDays(ws, i + o)] || 0), sum = a => a.reduce((x, y) => x + y, 0);
  const now = week(0), tot = sum(now), last = sum(week(-7)), max = Math.max(1, ...now), best = now.indexOf(Math.max(...now)), inWk = d => d >= ws && d <= L.addDays(ws, 6);
  const qz = S.quizzes.filter(q => inWk(q.d)), les = S.lessons.filter(l => inWk(l.d)).length, active = now.filter(Boolean).length;
  const avg = qz.length ? Math.round(sum(qz.map(q => q.score / q.total)) / qz.length * 100) + '%' : 'none yet';
  const delta = last ? `${tot >= last ? 'up' : 'down'} ${Math.abs(Math.round((tot - last) / last * 100))}% on last week` : 'first tracked week';
  const text = `My week in Tempo: ${tot} min studied (${delta}), ${active}/7 active days, ${les} lessons, ${qz.length} quizzes (avg ${avg}), ${stats().streak}-day streak.`;
  const m = modal(`<small class="mono muted">WEEK OF ${ws}</small><h2 style="font-size:30px;margin:6px 0 2px"><span class="hl">${tot} minutes</span> studied</h2><p class="muted">${delta[0].toUpperCase() + delta.slice(1)}.</p>
    <div class="bars" style="height:120px" role="img" aria-label="Minutes per day this week: ${now.join(', ')}">${now.map((v, i) => `<div class="b ${v ? '' : 'zero'}" style="--i:${i}"><em>${v || ''}</em><i style="height:calc((100% - 46px)*${(v / max).toFixed(3)})"></i><span>${DOW[i]}</span></div>`).join('')}</div>
    <div class="keys" style="margin-top:14px"><b class="mono">${active}/7</b><span>active days${tot ? `, best on ${DOW[best]}` : ''}</span><b class="mono">${les}</b><span>lessons finished</span>
      <b class="mono">${qz.length}</b><span>quizzes, average ${avg}</span><b class="mono">${stats().streak}</b><span>day streak right now</span></div>
    <div class="foot"><button class="btn ghost" id="rc-copy">Copy summary</button><button class="btn" data-act="closeModal">Nice</button></div>`);
  $('#rc-copy', m).onclick = () => navigator.clipboard.writeText(text).then(() => toast('Summary copied.'), () => toast('Could not reach the clipboard.', 'bad'));
};

// ----- planning and calendar export -----
ACT.planWeek = () => {
  const p = S.profile, add = L.planWeek(S.events, today(), p.hour, p.pomo).map(e => ({ id: uid(), ...e })), ids = new Set(add.map(e => e.id));
  if (!add.length) return toast('Every day this week already has a focus block.');
  S.events.push(...add); save(); sfx.ok(); refresh();
  toast(`${add.length} focus blocks planned at ${String(p.hour).padStart(2, '0')}:00, your clearest hour.`, '', ['Undo', () => { S.events = S.events.filter(e => !ids.has(e.id)); save(); refresh(); }]);
};
ACT.icsExport = () => {
  if (!S.events.length) return toast('No events to export yet.');
  saveFile('tempo-calendar.ics', L.toICS(S.events), 'text/calendar'); toast('Saved tempo-calendar.ics. Import it into Google Calendar or Outlook.');
};

ACT.keys = () => modal(`<h2>Keyboard shortcuts</h2><div class="keys" style="margin-top:14px">${[['Ctrl K', 'Search and jump anywhere'], ['C', 'Quick capture'], ['F', 'Focused mode: hide everything but the page'], ['Z', 'Zen timer'], ['T', 'To-do'], ['?', 'This list'], ['1 – 4', 'Pick an answer in quizzes and lessons'],
  ['Enter', 'Check or continue'], ['Space', 'Flip a flashcard'], ['V A P M H E', 'Board tools: move, arrow, pen, marker, highlighter, eraser'], ['Ctrl V', 'Paste a picture on the board, or a photo into To-do'], ['Ctrl Z / Y', 'Undo and redo on the board'], ['1 – 9', 'Fill a sudoku cell'], ['Esc', 'Close whatever is open']].map(([k, d]) => `<kbd>${k}</kbd><span>${d}</span>`).join('')}</div>`);
