// Uploads dist/experiment (made by tools/pack-experiment.js) to the private 'experiment' bucket, parts first and manifest last,
// so a download never sees a manifest whose parts are missing. Needs a one-time key: put a random value in Vault as
// 'xp_upload_key' (select vault.create_secret('<key>', 'xp_upload_key')), then run  XP_UPLOAD_KEY=<key> node tools/upload-experiment.js.
// The server deletes the key as soon as it has signed the upload links, so each key works once.
'use strict';
const fs = require('fs'), path = require('path');
const FN = 'https://mbdrkafxjrenltoaleyx.supabase.co/functions/v1/experiment', KEY_ = 'sb_publishable_w1UPp12X2Ml0hOAcb5FOqg_i8f-D2d_';
const DIR = path.join(__dirname, '..', 'dist', 'experiment'), key = process.env.XP_UPLOAD_KEY;

(async () => {
  if (!key) throw new Error('Set XP_UPLOAD_KEY (see the comment at the top of this file).');
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  const files = [...manifest.parts.map(p => p.name), 'manifest.json'];
  const r = await fetch(FN, { method: 'POST', headers: { apikey: KEY_, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'upload', key, files }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.urls) throw new Error(`upload links refused: ${r.status} ${JSON.stringify(j)}`);
  for (const f of files) {
    const body = fs.readFileSync(path.join(DIR, f)), t = Date.now();
    const u = await fetch(j.urls[f], { method: 'PUT', headers: { 'content-type': f.endsWith('.json') ? 'application/json' : 'application/octet-stream', 'x-upsert': 'true' }, body });
    if (!u.ok) throw new Error(`${f}: ${u.status} ${await u.text()}`);
    console.log('uploaded', f, (body.length / 1e6).toFixed(1), 'MB in', ((Date.now() - t) / 1000).toFixed(1), 's');
  }
  console.log('Experiment pack', manifest.version, 'is live.');
})().catch(e => { console.error(e.message); process.exit(1); });
