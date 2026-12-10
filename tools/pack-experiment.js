// Builds the Experiment pack that Scholar plans download (the app itself no longer ships it):
//   toolchain/ (w64devkit GCC + G++, embeddable Python; run tools/fetch-toolchain.js first) and jsxgraph/ (the geometry engine),
//   as one Brotli-compressed tar cut into parts under the free plan's 50 MB file limit, plus manifest.json with sizes and SHA-256.
// Output: dist/experiment/. Upload it with tools/upload-experiment.js. Needs Windows' tar.exe (any Windows 10 or 11).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist', 'experiment'), PART = 45 * 1024 * 1024;
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
const VERSION = require(path.join(ROOT, 'package.json')).version + '-' + new Date().toISOString().slice(0, 10).replace(/-/g, '');

const tools = path.join(ROOT, 'vendor', 'toolchain'), jxg = path.join(ROOT, 'assets', 'vendor', 'jsxgraph');
for (const f of [path.join(tools, 'w64devkit', 'bin', 'gcc.exe'), path.join(tools, 'python', 'python.exe'), path.join(jxg, 'jsxgraphcore.js')])
  if (!fs.existsSync(f)) { console.error('missing ' + f + ' (run node tools/fetch-toolchain.js)'); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

const tarFile = path.join(OUT, 'pack.tar');
execFileSync(TAR, ['-cf', tarFile, '-C', path.join(ROOT, 'vendor'), 'toolchain', '-C', path.join(ROOT, 'assets', 'vendor'), 'jsxgraph']);
const raw = fs.readFileSync(tarFile); fs.rmSync(tarFile);
console.log('tar', (raw.length / 1e6).toFixed(1), 'MB; compressing (about 2 minutes)…');
const br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const parts = [];
for (let i = 0, o = 0; o < br.length; i++, o += PART) {
  const b = br.subarray(o, o + PART), name = `part-${String(i).padStart(2, '0')}.bin`;
  fs.writeFileSync(path.join(OUT, name), b); parts.push({ name, size: b.length, sha256: sha(b) });
}
const manifest = { version: VERSION, format: 'tar+brotli', size: br.length, sha256: sha(br), unpacked: raw.length, parts };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`pack ${VERSION}: ${(br.length / 1e6).toFixed(1)} MB in ${parts.length} parts, ${(raw.length / 1e6).toFixed(0)} MB unpacked → ${OUT}`);
