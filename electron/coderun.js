// Experiment › Coding: compile and run a student's program offline, one at a time, in a fresh temp folder.
// C and C++ use w64devkit's GCC; Python uses the embedded python.org build (isolated, no user site); JavaScript uses this Node.
// Limits keep the app safe from runaway programs: a time limit (the process tree is killed), capped output and code size.
// This is the student's own code running as them, like any desktop IDE; it is not a sandbox for untrusted code.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFile } = require('child_process');

const LIMITS = { ms: 8000, compileMs: 30000, out: 100000, code: 200000, stdin: 100000 };
const LANGS = {
  c: { name: 'C', ext: 'c', file: 'main.c', compile: ['main.c', '-std=c17', '-O2', '-Wall', '-o', 'main.exe', '-lm'] },
  cpp: { name: 'C++', ext: 'cpp', file: 'main.cpp', compile: ['main.cpp', '-std=c++20', '-O2', '-Wall', '-o', 'main.exe'] },
  py: { name: 'Python', ext: 'py', file: 'main.py' },
  js: { name: 'JavaScript', ext: 'js', file: 'main.js' },
};
const bin = (tools, lang) => ({
  c: path.join(tools, 'w64devkit', 'bin', 'gcc.exe'), cpp: path.join(tools, 'w64devkit', 'bin', 'g++.exe'),
  py: path.join(tools, 'python', 'python.exe'), js: process.execPath,
}[lang]);
// Which languages are installed, with their display names (the editor's language picker).
const langs = tools => Object.fromEntries(Object.entries(LANGS).map(([k, v]) => [k, { name: v.name, ext: v.ext, ok: fs.existsSync(bin(tools, k)) }]));

// Run one process: stdin in, stdout/stderr out (capped), killed with its children when the time is up.
function proc(cmd, args, { cwd, env, stdin = '', ms }) {
  return new Promise(res => {
    const t0 = Date.now(), out = { stdout: '', stderr: '', cut: false };
    let p, timedOut = false;
    try { p = spawn(cmd, args, { cwd, env, windowsHide: true }); } catch (e) { return res({ ...out, stderr: String(e.message), exit: -1, ms: 0, timedOut }); }
    const take = k => d => { if (out[k].length >= LIMITS.out) { out.cut = true; return; } out[k] += d.toString('utf8'); if (out[k].length > LIMITS.out) { out[k] = out[k].slice(0, LIMITS.out); out.cut = true; } };
    p.stdout.on('data', take('stdout')); p.stderr.on('data', take('stderr'));
    p.stdin.on('error', () => {}); p.stdin.end(stdin);
    const kill = setTimeout(() => {
      timedOut = true;
      if (process.platform === 'win32') execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], () => {}); else p.kill('SIGKILL');
    }, ms);
    p.on('error', e => { out.stderr += String(e.message); });
    p.on('close', code => { clearTimeout(kill); res({ ...out, exit: code ?? -1, ms: Date.now() - t0, timedOut }); });
  });
}

async function runCode({ lang, code, stdin = '', tools, ms = LIMITS.ms }) {
  const L = LANGS[lang];
  if (!L) throw new Error('Unknown language: ' + lang);
  if (typeof code !== 'string' || code.length > LIMITS.code) throw new Error('The program is too long.');
  stdin = String(stdin || '').slice(0, LIMITS.stdin);
  ms = Math.min(Math.max(+ms || LIMITS.ms, 500), 20000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tempo-code-'));
  const hide = s => s.split(dir + path.sep).join('').split(dir).join('.'); // students see main.c:3:5, not the temp folder
  const env = { ...process.env, PATH: path.join(tools, 'w64devkit', 'bin') + path.delimiter + (process.env.PATH || ''), PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' };
  try {
    fs.writeFileSync(path.join(dir, L.file), code);
    let warnings = '';
    if (L.compile) {
      const c = await proc(bin(tools, lang), L.compile, { cwd: dir, env, ms: LIMITS.compileMs });
      if (c.exit !== 0 || c.timedOut) return { ok: false, phase: 'compile', stdout: '', stderr: hide(c.stderr || 'The compiler stopped.'), exit: c.exit, ms: c.ms, timedOut: c.timedOut, warnings: '' };
      warnings = hide(c.stderr);
    }
    const [cmd, args, extra] = lang === 'py' ? [bin(tools, 'py'), ['-I', '-u', L.file]] : lang === 'js' ? [process.execPath, [L.file], { ELECTRON_RUN_AS_NODE: '1' }] : [path.join(dir, 'main.exe'), []];
    const r = await proc(cmd, args, { cwd: dir, env: { ...env, ...extra }, stdin, ms });
    return { ok: r.exit === 0 && !r.timedOut, phase: 'run', stdout: r.stdout, stderr: hide(r.stderr), exit: r.exit, ms: r.ms, timedOut: r.timedOut, cut: r.cut, warnings };
  } finally {
    setTimeout(() => fs.rm(dir, { recursive: true, force: true }, () => {}), 500); // the exe may still be closing
  }
}

module.exports = { runCode, langs, LIMITS, LANGS };
