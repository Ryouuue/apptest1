// Run: node tests/coderun.test.js   (needs the toolchain: node tools/fetch-toolchain.js)
// Experiment › Coding runs code offline: C and C++ through w64devkit's GCC, Python through the embedded python.org build,
// JavaScript through Node. Input goes in on stdin; output, errors, time and exit code come back; runaway programs are stopped.
'use strict';
const assert = require('assert'), path = require('path'), fs = require('fs');
const { runCode, langs, LIMITS } = require('../electron/coderun.js');
const tools = path.join(__dirname, '..', 'vendor', 'toolchain');

(async () => {
  if (!fs.existsSync(path.join(tools, 'w64devkit', 'bin', 'gcc.exe'))) { console.log('coderun skipped (no toolchain yet: node tools/fetch-toolchain.js)'); return; }
  const have = langs(tools);
  assert.deepEqual(Object.keys(have).sort(), ['c', 'cpp', 'js', 'py']);
  assert.ok(Object.values(have).every(x => x.ok && x.name && x.ext), 'every language is ready and named');

  const sum = {
    c: '#include <stdio.h>\nint main(void){int a,b;scanf("%d %d",&a,&b);printf("%d\\n",a+b);return 0;}',
    cpp: '#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<"\\n";}',
    py: 'a, b = map(int, input().split())\nprint(a + b)',
    js: "const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconsole.log(a + b);",
  };
  for (const [lang, code] of Object.entries(sum)) {
    const r = await runCode({ lang, code, stdin: '2 3\n', tools });
    assert.equal(r.ok, true, lang + ': ' + JSON.stringify(r).slice(0, 300));
    assert.equal(r.stdout.trim(), '5', lang);
    assert.equal(r.exit, 0);
    assert.ok(r.ms >= 0 && r.ms < LIMITS.ms);
  }
  // a compile error stops before running and says where
  let r = await runCode({ lang: 'c', code: 'int main(void){ return nope; }', tools });
  assert.equal(r.ok, false); assert.equal(r.phase, 'compile'); assert.match(r.stderr, /nope/);
  assert.doesNotMatch(r.stderr, /[A-Z]:\\.*\\tempo-code/i, 'temp folders are hidden from the student');
  // a runtime error keeps the output so far and the error
  r = await runCode({ lang: 'py', code: 'print("before")\nraise ValueError("boom")', tools });
  assert.equal(r.ok, false); assert.equal(r.phase, 'run'); assert.match(r.stdout, /before/); assert.match(r.stderr, /boom/);
  // an endless loop is stopped
  r = await runCode({ lang: 'c', code: 'int main(void){ for(;;); }', tools, ms: 1500 });
  assert.equal(r.timedOut, true); assert.equal(r.ok, false);
  // huge output is cut, not kept in memory
  r = await runCode({ lang: 'py', code: 'print("x" * 2000000)', tools });
  assert.ok(r.stdout.length <= LIMITS.out + 200 && r.cut, 'output is capped');
  // bad requests are refused
  await assert.rejects(() => runCode({ lang: 'rust', code: 'fn main(){}', tools }), /language/);
  await assert.rejects(() => runCode({ lang: 'c', code: 'x'.repeat(LIMITS.code + 1), tools }), /too long/);
  console.log('coderun tests passed');
})().catch(e => { console.error(e); process.exit(1); });
