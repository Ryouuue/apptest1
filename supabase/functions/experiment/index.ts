// Experiment pack: the offline compilers (C, C++, Python) and the geometry engine, kept out of the app and served to Scholar plans.
// The files live in the private 'experiment' bucket; nobody reads it directly. A signed-in Scholar gets the manifest and
// download links that work for one hour. The developer's packing tool uploads new parts with a one-time key kept in Vault.
// Deploy with verify_jwt off: the project's new API keys are not JWTs, so the user's session is checked here instead.

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SECRET = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default, SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const PUB = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || Deno.env.get('SUPABASE_ANON_KEY');
const ADMIN: Record<string, string> = SECRET ? { apikey: SECRET } : { apikey: SRK!, authorization: 'Bearer ' + SRK };
const BUCKET = 'experiment', NAME = /^[\w.-]{1,64}$/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...ADMIN, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`rpc ${fn}: ${r.status} ${await r.text()}`);
  return r.json();
}
async function userOf(req: Request) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth)) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUB!, authorization: auth } });
  const u = r.ok ? await r.json() : null;
  return u?.id ? u : null;
}
const storage = (path: string, init: RequestInit = {}) => fetch(`${URL_}/storage/v1/${path}`, { ...init, headers: { ...ADMIN, 'content-type': 'application/json', ...(init.headers || {}) } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ message: 'bad_request' }, 405);
  const body = await req.json().catch(() => ({}));
  try {
    // tools/upload-experiment.js: one signed upload link per file, only with the current Vault key, which is spent right after.
    if (body?.action === 'upload') {
      const want = String(await rpc('xp_upload_key', {}) || '');
      if (!want || typeof body.key !== 'string' || body.key !== want) return json({ message: 'forbidden' }, 403);
      const files = Array.isArray(body.files) ? body.files.filter((f: unknown) => typeof f === 'string' && NAME.test(f)).slice(0, 40) : [];
      const urls: Record<string, string> = {};
      for (const f of files) {
        const r = await storage(`object/upload/sign/${BUCKET}/${f}`, { method: 'POST', headers: { 'x-upsert': 'true' }, body: '{}' });
        const j = await r.json().catch(() => null);
        if (!r.ok || !j?.url) throw new Error(`sign upload ${f}: ${r.status} ${JSON.stringify(j)}`);
        urls[f] = `${URL_}/storage/v1${j.url}`;
      }
      await rpc('xp_upload_key_burn', {}); // one use only: a leaked key can never upload again
      return json({ urls });
    }

    const u = await userOf(req);
    if (!u) return json({ message: 'signed_out' }, 401);
    const { plan } = await rpc('ai_spend', { p_user: u.id, p_tokens: 0 });
    if (plan !== 'scholar') return json({ plan, allowed: false });
    const m = await storage(`object/${BUCKET}/manifest.json`, { method: 'GET' });
    if (!m.ok) return json({ plan, allowed: true, manifest: null }); // not uploaded yet
    const manifest = await m.json();
    const parts: string[] = (manifest?.parts || []).map((p: { name: string }) => p?.name).filter((n: string) => typeof n === 'string' && NAME.test(n));
    const s = await storage(`object/sign/${BUCKET}`, { method: 'POST', body: JSON.stringify({ expiresIn: 3600, paths: parts }) });
    const signed = await s.json().catch(() => null);
    if (!s.ok || !Array.isArray(signed)) throw new Error(`sign ${s.status} ${JSON.stringify(signed)}`);
    const urls = Object.fromEntries(signed.filter(x => x?.signedURL && !x.error).map(x => [x.path, `${URL_}/storage/v1${x.signedURL}`]));
    return json({ plan, allowed: true, manifest, urls });
  } catch (e) {
    console.error('experiment failed', String(e));
    return json({ message: 'server' }, 502);
  }
});
