// Run: node tests/xpack.test.js — the Experiment pack installer (electron/xpack.js) end to end on a tiny fake pack:
// a Brotli tar cut into two parts, served from a local HTTP server, downloaded, checked against the manifest and unpacked.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), zlib = require('zlib'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const X = require('../electron/xpack.js');
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xpack-test-')), src = path.join(tmp, 'src'), dir = path.join(tmp, 'install');
  // the pack's layout: toolchain/w64devkit/bin/gcc.exe, toolchain/python/python.exe, jsxgraph/jsxgraphcore.js (+ css)
  for (const [f, t] of [['toolchain/w64devkit/bin/gcc.exe', 'gcc'], ['toolchain/w64devkit/bin/g++.exe', 'g++'], ['toolchain/python/python.exe', 'py'], ['jsxgraph/jsxgraphcore.js', '//jxg'], ['jsxgraph/jsxgraph.css', '/*css*/']]) {
    fs.mkdirSync(path.dirname(path.join(src, f)), { recursive: true }); fs.writeFileSync(path.join(src, f), t.repeat(5000));
  }
  execFileSync(TAR, ['-cf', path.join(tmp, 'p.tar'), '-C', src, 'toolchain', 'jsxgraph']);
  const br = zlib.brotliCompressSync(fs.readFileSync(path.join(tmp, 'p.tar'))), half = Math.ceil(br.length / 2);
  const parts = [br.subarray(0, half), br.subarray(half)].map((b, i) => ({ name: `part-0${i}.bin`, size: b.length, sha256: sha(b), b }));
  const manifest = { version: 'test-1', format: 'tar+brotli', size: br.length, sha256: sha(br), unpacked: 1, parts: parts.map(({ b, ...p }) => p) };
  let hits = 0;
  const srv = http.createServer((q, r) => { const p = parts.find(x => q.url === '/' + x.name); hits++; if (!p) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-length': p.size }); r.end(p.b); });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const base = `http://127.0.0.1:${srv.address().port}/`, urls = Object.fromEntries(parts.map(p => [p.name, base + p.name]));

  // the manifest and links are checked before anything is downloaded
  assert.throws(() => X.check(manifest, urls), /link/, 'links must point at Tempo\'s storage by default');
  assert.doesNotThrow(() => X.check(manifest, urls, base));
  assert.throws(() => X.check({ ...manifest, parts: [{ name: '../evil', size: 1, sha256: 'a'.repeat(64) }] }, urls, base), /manifest/);
  assert.throws(() => X.check({ ...manifest, sha256: 'nope' }, urls, base), /manifest/);
  assert.throws(() => X.check({ ...manifest, parts: [] }, urls, base), /manifest/);
  // links are parsed, not string-matched: '..' cannot climb out of the bucket path, other hosts are refused
  const pre = base + 'sign/experiment/', inside = Object.fromEntries(parts.map(p => [p.name, pre + p.name]));
  assert.doesNotThrow(() => X.check(manifest, inside, pre));
  assert.throws(() => X.check(manifest, { ...inside, 'part-01.bin': pre + '../other/part-01.bin' }, pre), /link/);
  assert.throws(() => X.check(manifest, { ...inside, 'part-01.bin': 'http://evil.test/sign/experiment/part-01.bin' }, pre), /link/);

  assert.deepEqual(X.status(dir), { installed: false });
  const seen = [];
  await X.install({ manifest, urls, dir, prefix: base, onProgress: p => seen.push(p.phase) });
  const st = X.status(dir);
  assert.equal(st.installed, true); assert.equal(st.version, 'test-1');
  assert.equal(fs.readFileSync(path.join(X.tools(dir), 'python', 'python.exe'), 'utf8').slice(0, 4), 'pypy');
  assert.ok(fs.existsSync(path.join(X.jsx(dir), 'jsxgraphcore.js')));
  assert.ok(seen.includes('download') && seen.includes('unpack'), 'progress reports both phases');
  assert.ok(!fs.existsSync(path.join(dir, '_dl')) && !fs.existsSync(path.join(dir, '_new')), 'temporary folders are cleaned up');

  // a corrupted part is refused and the installed pack stays as it was
  const bad = { ...manifest, version: 'test-2', parts: manifest.parts.map((p, i) => (i ? { ...p, sha256: 'f'.repeat(64) } : p)) };
  await assert.rejects(X.install({ manifest: bad, urls, dir, prefix: base }), /check/);
  assert.equal(X.status(dir).version, 'test-1');

  // a download that stops sending data is given up (idle timeout), and nothing is left half-written
  const stall = http.createServer((q, r) => { r.writeHead(200, { 'content-length': parts[0].size }); r.write(parts[0].b.subarray(0, 10)); }); // never finishes
  await new Promise(res => stall.listen(0, '127.0.0.1', res));
  const sb = `http://127.0.0.1:${stall.address().port}/`, surls = Object.fromEntries(parts.map(p => [p.name, sb + p.name]));
  const st0 = Date.now();
  await assert.rejects(X.install({ manifest: { ...manifest, version: 'test-3' }, urls: surls, dir, prefix: sb, idleMs: 400 }), /stalled/);
  assert.ok(Date.now() - st0 < 5000, 'gives up quickly');
  assert.equal(X.status(dir).version, 'test-1', 'the installed pack is untouched');
  assert.ok(!fs.readdirSync(path.join(dir, '_dl')).some(f => f.endsWith('.tmp')), 'no half-written part left behind');
  stall.closeAllConnections?.(); stall.close();

  // remove frees the space; the folder for code and constructions (saved in the app, not here) is not touched
  await X.remove(dir);
  assert.deepEqual(X.status(dir), { installed: false });
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('xpack tests passed', hits > 0 ? '' : '(no downloads?)');
})().catch(e => { console.error(e); process.exit(1); });
