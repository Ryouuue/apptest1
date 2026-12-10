// Run: node tests/cloud.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../js/cloud.js');

(async () => {
  // shop prices: the server table must match the app's catalogue, or buying would charge a different price than shown
  const shop = fs.readFileSync(path.join(__dirname, '../js/shop.js'), 'utf8'), dir = path.join(__dirname, '../supabase/migrations'), sql = fs.readdirSync(dir).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'); // every migration: items get added over time
  const app = [...shop.matchAll(/\{ id: '([\w-]+)', type: '(\w+)', name: '[^']*', price: (\d+)/g)].map(m => `${m[1]}|${m[2]}|${m[3]}`).sort();
  const gone = new Set([...sql.matchAll(/delete from public\.shop_items where id in \(([^)]*)\)/g)].flatMap(m => m[1].match(/[\w-]+/g))); // items retired by a later migration
  const srv = [...sql.matchAll(/\('([\w-]+)',\s*'(\w+)',\s*(\d+)\)/g)].filter(m => !gone.has(m[1])).map(m => `${m[1]}|${m[2]}|${m[3]}`).sort();
  assert.ok(app.length >= 40, 'shop catalogue parsed');
  assert.deepEqual(srv, app, 'server shop_items seed matches SHOP_ITEMS');

  // rank titles: unique per band, nothing past 100
  assert.equal(C.rankTitle(1)[2], 'Maestro');
  assert.equal(C.rankTitle(2)[2], 'Virtuoso');
  assert.equal(C.rankTitle(3)[2], 'Virtuoso');
  assert.equal(C.rankTitle(5)[2], 'Soloist');
  assert.equal(C.rankTitle(10)[2], 'First Chair');
  assert.equal(C.rankTitle(100)[2], 'In Rhythm');
  assert.equal(C.rankTitle(101), null);
  assert.equal(C.rankTitle(0), null);
  assert.equal(new Set(C.RANKS.map(r => r[2])).size, C.RANKS.length);
  assert.deepEqual(C.roleTitles('dev').map(t => t[0]), ['dev'], 'developers get only the Developer title');
  assert.deepEqual(C.roleTitles('owner'), [], 'no Owner title any more');
  assert.deepEqual(C.roleTitles('coowner'), []);
  assert.deepEqual(C.roleTitles('user'), []);

  // server overrides client: its numbers replace the local ones once nothing is waiting to be sent
  const st = { pts: 40, xp: 900, pts_total: 70, study_min: 120, streak: 2, role: 'user', medals: { quiz: 5 }, owned: { 'cur-flame': 9 }, denied: ['h10'], imported: true };
  let S = { pts: 9999, xp: 99999, ach: { quiz: 1, h10: 2, fake: 3 }, owned: { graphite: 1 }, cq: [{ id: 'a' }, { id: 'b' }] };
  assert.equal(C.settle(S, ['a'], st, '2026-11-26'), false, 'not applied while events still wait');
  assert.deepEqual(S.cq, [{ id: 'b' }]);
  assert.equal(S.pts, 9999);
  assert.equal(S.achNo.h10, '2026-11-26', 'denied medal is not claimed again today');
  assert.equal(C.settle(S, ['b'], st, '2026-11-26'), true);
  assert.deepEqual([S.pts, S.xp, S.ach, S.owned, S.cq], [40, 900, { quiz: 5 }, { 'cur-flame': 9 }, []]);
  assert.equal(S.cloud.pts_total, 70);
  S = { pts: 0, xp: 0, ach: { s3: 1 }, owned: {}, dev: { achBak: { s3: 1 } }, cq: [] };
  C.settle(S, [], st, '2026-11-26');
  assert.deepEqual(S.dev.achBak, { quiz: 5 }, 'developer medal preview keeps showing; real medals land in the backup');
  assert.deepEqual(S.ach, { s3: 1 });

  // PKCE: url-safe verifier, challenge = base64url(sha256(verifier))
  const { verifier, challenge } = await C.pkce();
  assert.match(verifier, /^[\w-]{43}$/);
  const want = require('crypto').createHash('sha256').update(verifier).digest('base64url');
  assert.equal(challenge, want);

  // focus time for the board
  assert.equal(C.hrs(0), '0m');
  assert.equal(C.hrs(59), '59m');
  assert.equal(C.hrs(61), '1h 1m');
  assert.equal(C.hrs(6000), '100h');

  // survey, notes and topics follow the account: push what changed, pull what another device changed
  const dev = () => ({ profile: { name: 'Ryo', at: 100 }, notes: [{ id: 'a', title: 'A', body: 'one', upd: 10 }, { id: 'v', title: 'Vault', v: 'x.md', upd: 1 }], topics: [{ id: 't', title: 'T', upd: 5 }] });
  const A = dev();
  let out = C.syncDiff(A);
  assert.deepEqual(out.map(o => o.row.kind + ':' + o.row.id).sort(), ['note:a', 'profile:me', 'topic:t'], 'first push sends everything except vault notes');
  C.syncSent(A, out);
  assert.equal(C.syncDiff(A).length, 0, 'nothing changed, nothing to send');
  A.notes[0].body = 'two'; A.notes[0].upd = 20;
  out = C.syncDiff(A);
  assert.deepEqual(out.map(o => o.row.id), ['a']);
  C.syncSent(A, out);
  A.topics.splice(0, 1);
  out = C.syncDiff(A);
  assert.deepEqual(out.map(o => [o.row.kind, o.row.id, o.row.del, o.row.data]), [['topic', 't', true, null]], 'a deleted topic goes up as deleted');
  C.syncSent(A, out);
  assert.equal(C.syncDiff(A).length, 0, 'a deletion is sent once');

  // a fresh PC (wiped, or new) pulls everything: the survey comes back, so no survey again
  const B = { profile: null, notes: [], topics: [] };
  const rows = [{ kind: 'profile', id: 'me', data: { name: 'Ryo', at: 100 }, del: false, upd: 1000 }, { kind: 'note', id: 'a', data: { id: 'a', title: 'A', body: 'two', upd: 20 }, del: false, upd: 1001 },
    { kind: 'topic', id: 't', data: null, del: true, upd: 1002 }];
  assert.equal(C.syncApply(B, rows), true);
  assert.deepEqual(B.profile, { name: 'Ryo', at: 100 });
  assert.deepEqual(B.notes.map(n => n.body), ['two']);
  assert.equal(B.topics.length, 0);
  assert.equal(B.sync.at, 1002, 'the cursor moves to the newest stamp');
  assert.equal(C.syncDiff(B).length, 0, 'what was pulled is not pushed back');
  assert.equal(C.syncApply(B, rows), false, 'pulling the same rows again changes nothing');

  // another device edits a note: applied in place (an open editor keeps its object); a newer edit here wins over an older one there
  const ref = B.notes[0];
  C.syncApply(B, [{ kind: 'note', id: 'a', data: { id: 'a', title: 'A', body: 'three', upd: 30 }, del: false, upd: 1003 }]);
  assert.equal(ref.body, 'three'); assert.equal(B.notes[0], ref);
  ref.body = 'mine'; ref.upd = 50;
  C.syncApply(B, [{ kind: 'note', id: 'a', data: { id: 'a', title: 'A', body: 'theirs', upd: 40 }, del: false, upd: 1004 }]);
  assert.equal(ref.body, 'mine', 'the newer local edit is kept');
  assert.deepEqual(C.syncDiff(B).map(o => o.row.data.body), ['mine'], 'and sent up next');
  C.syncApply(B, [{ kind: 'note', id: 'a', data: null, del: true, upd: 1005 }]);
  assert.equal(B.notes.length, 1, 'an unsent edit survives a delete from elsewhere');
  C.syncSent(B, C.syncDiff(B));
  assert.equal(C.syncApply(B, [{ kind: 'note', id: 'a', data: { upd: 50, body: 'mine', title: 'A', id: 'a' }, del: false, upd: 1006 }]), false, 'the same note with its keys reordered (jsonb) is not a change');
  assert.equal(C.syncDiff(B).length, 0, 'so two PCs never bounce it back and forth');
  console.log('cloud tests passed');
})().catch(e => { console.error(e); process.exit(1); });
