// The Experiment pack on this PC: download (resumable, part by part), check every byte against the manifest, unpack with
// Windows' own tar.exe, then swap it in whole, so a failed or cancelled download never leaves a half-installed pack.
// Layout: <dir>/pack/{toolchain, jsxgraph, VERSION.json}; <dir>/_dl holds finished parts while downloading.
// Links must point at Tempo's storage (the 'experiment' edge function signs them); the manifest comes from the same place.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), { spawn } = require('child_process');
const { pipeline } = require('stream/promises'), { Readable, Transform } = require('stream');

const STORE = 'https://mbdrkafxjrenltoaleyx.supabase.co/storage/v1/object/sign/experiment/';
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
const NAME = /^[\w-]{1,40}\.bin$/, HEX = /^[0-9a-f]{64}$/, MAX_PART = 50 * 1024 * 1024;
const NEED = ['toolchain/w64devkit/bin/gcc.exe', 'toolchain/python/python.exe', 'jsxgraph/jsxgraphcore.js'];
const pack = dir => path.join(dir, 'pack'), tools = dir => path.join(pack(dir), 'toolchain'), jsx = dir => path.join(pack(dir), 'jsxgraph');

function status(dir) {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(pack(dir), 'VERSION.json'), 'utf8'));
    if (!NEED.every(f => fs.existsSync(path.join(pack(dir), f)))) return { installed: false };
    return { installed: true, version: String(v.version), bytes: +v.bytes || 0, at: +v.at || 0 };
  } catch { return { installed: false }; }
}
// Throws before any download when the manifest is malformed or a link points anywhere but Tempo's storage.
function check(m, urls, prefix = STORE) {
  const bad = () => { throw new Error('The pack manifest is not valid.'); };
  if (!m || typeof m.version !== 'string' || !/^[\w.-]{1,40}$/.test(m.version) || m.format !== 'tar+brotli' || !HEX.test(m.sha256 || '') || !Array.isArray(m.parts) || !m.parts.length || m.parts.length > 40) bad();
  let total = 0;
  for (const p of m.parts) { if (!p || !NAME.test(p.name) || !Number.isInteger(p.size) || p.size <= 0 || p.size > MAX_PART || !HEX.test(p.sha256 || '')) bad(); total += p.size; }
  if (total !== m.size) bad();
  // parsed, so "..", other hosts and look-alike prefixes cannot slip past a plain string match
  const base = new URL(prefix), ok = s => { try { const u = new URL(s); return u.origin === base.origin && u.pathname.startsWith(base.pathname); } catch { return false; } };
  for (const p of m.parts) if (!ok(urls?.[p.name])) throw new Error('A download link for the pack is not from Tempo.');
}
async function fileSha(f) { const h = crypto.createHash('sha256'); for await (const c of fs.createReadStream(f)) h.update(c); return h.digest('hex'); }

// One part to <file>; a part already on disk with the right hash is kept (resume after a dropped connection).
// A connection that sends nothing for idleMs is given up, so a silent network never hangs the download.
async function fetchPart(url, file, p, onBytes, signal, idleMs = 60e3) {
  if (fs.existsSync(file) && fs.statSync(file).size === p.size && await fileSha(file) === p.sha256) return onBytes(p.size);
  const idle = new AbortController(); let t = 0;
  const poke = () => { clearTimeout(t); t = setTimeout(() => idle.abort(new Error('stalled')), idleMs); };
  const sig = signal ? AbortSignal.any([signal, idle.signal]) : idle.signal, tmp = file + '.tmp', h = crypto.createHash('sha256');
  let n = 0;
  try {
    poke();
    const r = await fetch(url, { signal: sig });
    if (!r.ok || !r.body) throw new Error(`The download stopped (HTTP ${r.status}). Check your connection and try again.`);
    const meter = new Transform({ transform(c, _, cb) {
      n += c.length; poke();
      if (n > p.size) return cb(new Error('A downloaded part failed its check (too big). Try again.'));
      h.update(c); onBytes(c.length); cb(null, c);
    } });
    await pipeline(Readable.fromWeb(r.body), meter, fs.createWriteStream(tmp), { signal: sig }); // every stream's error ends up here
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    if (idle.signal.aborted && !signal?.aborted) throw new Error('The download stalled. Check your connection and try again.');
    throw e;
  } finally { clearTimeout(t); }
  if (n !== p.size || h.digest('hex') !== p.sha256) { fs.rmSync(tmp, { force: true }); throw new Error('A downloaded part failed its check. Try again.'); }
  fs.renameSync(tmp, file);
}
// Unpacked files only: no links of any kind (they could point outside the pack). tar.exe already refuses absolute and ".." paths.
function plainTree(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isSymbolicLink() || fs.lstatSync(f).isSymbolicLink()) throw new Error('The pack holds a link it should not. Not installed.');
    if (e.isDirectory()) plainTree(f);
  }
}
// The parts in order → Brotli → tar.exe, into <dir>/_new; the whole archive's hash is checked first.
async function unpack(dir, m, onProgress) {
  const dl = path.join(dir, '_dl'), nu = path.join(dir, '_new');
  const h = crypto.createHash('sha256');
  for (const p of m.parts) for await (const c of fs.createReadStream(path.join(dl, p.name))) h.update(c);
  if (h.digest('hex') !== m.sha256) throw new Error('The downloaded pack failed its check. Try again.');
  onProgress({ phase: 'unpack' });
  fs.rmSync(nu, { recursive: true, force: true }); fs.mkdirSync(nu, { recursive: true });
  const tar = spawn(TAR, ['-xf', '-', '-C', nu], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; tar.stderr.on('data', d => { err = (err + d).slice(-2000); });
  const done = new Promise((res, rej) => { tar.on('error', rej); tar.on('close', c => (c === 0 ? res() : rej(new Error('Unpacking failed: ' + err.trim().slice(0, 200))))); });
  const src = Readable.from((async function* () { for (const p of m.parts) yield* fs.createReadStream(path.join(dl, p.name)); })());
  try { await Promise.all([pipeline(src, zlib.createBrotliDecompress(), tar.stdin), done]); }
  catch (e) { if (tar.exitCode === null) { tar.kill(); await new Promise(r => tar.once('close', r)); } throw e; } // never clean up under a running tar
  if (!NEED.every(f => fs.existsSync(path.join(nu, f)))) throw new Error('The pack is missing files. Try again.');
  plainTree(nu);
}

async function install({ manifest: m, urls, dir, prefix, onProgress = () => {}, signal, idleMs }) {
  check(m, urls, prefix);
  const dl = path.join(dir, '_dl'), nu = path.join(dir, '_new'), cur = pack(dir), old = path.join(dir, '_old');
  fs.mkdirSync(dl, { recursive: true });
  let got = 0, last = 0;
  const tick = n => { got += n; const t = Date.now(); if (t - last > 150 || got >= m.size) { last = t; onProgress({ phase: 'download', done: got, total: m.size }); } };
  onProgress({ phase: 'download', done: 0, total: m.size });
  for (const p of m.parts) await fetchPart(urls[p.name], path.join(dl, p.name), p, tick, signal, idleMs);
  try { await unpack(dir, m, onProgress); } catch (e) { fs.rmSync(nu, { recursive: true, force: true }); throw e; }
  fs.writeFileSync(path.join(nu, 'VERSION.json'), JSON.stringify({ version: m.version, bytes: m.unpacked, at: Date.now() }));
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(cur)) fs.renameSync(cur, old);
  try { fs.renameSync(nu, cur); }
  catch (e) { if (fs.existsSync(old) && !fs.existsSync(cur)) fs.renameSync(old, cur); fs.rmSync(nu, { recursive: true, force: true }); throw e; } // the old pack comes back
  fs.rmSync(old, { recursive: true, force: true }); fs.rmSync(dl, { recursive: true, force: true });
  onProgress({ phase: 'done' });
  return status(dir);
}
async function remove(dir) {
  for (const d of ['pack', '_dl', '_new', '_old']) await fs.promises.rm(path.join(dir, d), { recursive: true, force: true });
  return status(dir);
}

module.exports = { STORE, status, check, install, remove, tools, jsx };
