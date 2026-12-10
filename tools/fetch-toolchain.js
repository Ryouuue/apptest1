// Downloads the offline compilers for the Experiment › Coding tab into vendor/toolchain (gitignored, bundled by electron-builder):
//   w64devkit (GCC + G++ for C and C++, by Chris Wellons, from its GitHub release) and the embeddable Python from python.org.
// JavaScript needs nothing: it runs on the Node inside Electron. Run once: node tools/fetch-toolchain.js  (needs 7-Zip installed)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const OUT = path.join(__dirname, '..', 'vendor', 'toolchain'), TMP = path.join(OUT, '_dl');
const W64 = { ver: '2.12.0', url: 'https://github.com/skeeto/w64devkit/releases/download/v2.12.0/w64devkit-x64-2.12.0.7z.exe' };
const PY = { ver: '3.13.11', url: 'https://www.python.org/ftp/python/3.13.11/python-3.13.11-embed-amd64.zip' };
const SEVEN = ['C:/Program Files/7-Zip/7z.exe', '7z'].find(p => { try { execFileSync(p, ['i'], { stdio: 'ignore' }); return true; } catch { return false; } });

async function get(url, file) {
  if (fs.existsSync(file)) return file;
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  console.log('downloaded', path.basename(file), (fs.statSync(file).size / 1e6).toFixed(1), 'MB');
  return file;
}
// Parts of w64devkit a student's C/C++ never needs (32-bit target, CMake, ccache, Fortran, debugger, editors, docs, and the
// Windows-SDK import libraries nothing links by default). Takes the kit from about 690 MB to about 300 MB.
const TRIM = [/^lib32$/, /^bin\/(c?cmake|cpack|ctest|dcmake|cmcldeps|ccache.*|.*gfortran.*|gdb.*|g?vim.*|vimtutor|xxd|ctags)\.exe$/, /^share\/(cmake.*|nsis|vim|man|info|doc)$/,
  /^libexec\/gcc\/[^/]+\/[^/]+\/(f951|lto1)\.exe$/, /^lib\/lib(onecore.*|.*_apiset|windowsapp|nanosrv|mincore.*|wsmsvc|dloadhelper)\.a$/, /^i686-w64-mingw32$/];
function trim(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (TRIM.some(t => t.test(r))) fs.rmSync(path.join(dir, r), { recursive: true, force: true });
    else if (e.isDirectory() && /^(bin|lib|share|libexec(\/gcc(\/[^/]+){0,2})?)$/.test(r) || r === '') trim(dir, r);
  }
}

(async () => {
  if (!SEVEN) throw new Error('7-Zip is needed to unpack w64devkit (https://7-zip.org).');
  fs.mkdirSync(TMP, { recursive: true });
  if (!fs.existsSync(path.join(OUT, 'w64devkit', 'bin', 'gcc.exe'))) {
    const f = await get(W64.url, path.join(TMP, 'w64devkit.7z.exe'));
    execFileSync(SEVEN, ['x', f, `-o${OUT}`, '-y'], { stdio: 'ignore' });
  }
  trim(path.join(OUT, 'w64devkit'));
  if (!fs.existsSync(path.join(OUT, 'python', 'python.exe'))) {
    const f = await get(PY.url, path.join(TMP, 'python.zip'));
    execFileSync(SEVEN, ['x', f, `-o${path.join(OUT, 'python')}`, '-y'], { stdio: 'ignore' });
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.writeFileSync(path.join(OUT, 'VERSIONS.txt'), `w64devkit ${W64.ver}\npython ${PY.ver} (embeddable)\n`);
  const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
  console.log('toolchain ready:', (size(OUT) / 1e6).toFixed(0), 'MB in', OUT);
})().catch(e => { console.error(e.message); process.exit(1); });
