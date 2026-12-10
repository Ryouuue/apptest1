// Copies this PC's Tempo data (notes, cards, boards, chat: Electron's Local Storage + IndexedDB) into backup/userdata-<date>/local.
// Run: node tools/backup-userdata.js   (close Tempo first for a clean copy). Restore: quit Tempo, copy the two folders back into %APPDATA%\tempo.
'use strict';
const fs = require('fs'), path = require('path');
const src = path.join(process.env.APPDATA || path.join(require('os').homedir(), '.config'), 'tempo');
const out = path.join(__dirname, '..', 'backup', 'userdata-' + new Date().toISOString().slice(0, 10), 'local');
let n = 0;
for (const dir of ['Local Storage', 'IndexedDB']) {
  const from = path.join(src, dir);
  if (!fs.existsSync(from)) { console.log('skip (none yet):', from); continue; }
  // LOCK files are held open while Tempo runs and carry no data.
  fs.cpSync(from, path.join(out, dir), { recursive: true, filter: f => path.basename(f) !== 'LOCK' && (++n, true) });
}
console.log(`Backed up ${n} files to ${out}`);
