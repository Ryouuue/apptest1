// Tempo AI: the only door to the AI models. The AppVerse key stays on the server; the app sends its Google session, never a key.
// Per request: sign-in → validate → guardrails → canned reply → plan and tokens → route → model → scrub → bill tokens.
// Deploy with verify_jwt off: the project's new API keys are not JWTs, so the user's session is checked here instead.
import * as B from './brain.js';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SECRET = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default, SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const PUB = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || Deno.env.get('SUPABASE_ANON_KEY');
const ADMIN: Record<string, string> = SECRET ? { apikey: SECRET } : { apikey: SRK!, authorization: 'Bearer ' + SRK };
const BASE = 'https://ai.appverse.id/v1';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...ADMIN, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`rpc ${fn}: ${r.status} ${await r.text()}`);
  return r.json();
}
let key = Deno.env.get('APPVERSE_KEY') || ''; // a function secret wins; otherwise the Vault copy, read once per instance
const appKey = async () => (key ||= String(await rpc('ai_key', {}) || ''));

async function userOf(req: Request) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth)) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUB!, authorization: auth } });
  const u = r.ok ? await r.json() : null;
  return u?.id ? u : null;
}

type Part = { type: string; text?: string; mime?: string; data?: string };
const toApi = (m: { role: string; content: string | Part[] }) => ({ role: m.role, content: typeof m.content === 'string' ? m.content
  : m.content.map(p => (p.type === 'image' ? { type: 'image_url', image_url: { url: `data:${p.mime};base64,${p.data}` } } : { type: 'text', text: p.text })) });

// One model call; a tutor's model that fails hands the same prompt (and voice) to Tempo's model once.
async function complete(persona: string, kind: string, messages: unknown[]) {
  const models = [...new Set([B.MODELS[persona], B.MODELS.tempo])];
  let err = '';
  for (const model of models) {
    try {
      const r = await fetch(`${BASE}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(110e3),
        headers: { authorization: 'Bearer ' + await appKey(), 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: B.MAX_OUT[kind === 'task' ? 'task' : persona] }) });
      const j = await r.json().catch(() => null);
      const text = j?.choices?.[0]?.message?.content;
      if (r.ok && text) return { text: String(text), tokens: j.usage?.total_tokens || Math.ceil(JSON.stringify(messages).length / 4) };
      err = `${model} ${r.status} ${JSON.stringify(j?.error || '').slice(0, 200)}`;
    } catch (e) { err = `${model} ${e}`; }
    console.warn('model failed', err);
  }
  throw new Error('upstream');
}

const later = (iso: string | null, lg: string) => {
  const m = iso ? Math.max(1, Math.round((Date.parse(iso) - Date.now()) / 60e3)) : 0, h = Math.floor(m / 60), t = h ? `${h} h ${m % 60} min` : `${m} min`;
  return lg === 'id' ? `dalam ${t}` : `in ${t}`;
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ message: 'bad_request' }, 405);
  const u = await userOf(req);
  if (!u) return json({ message: 'signed_out' }, 401);
  let q: ReturnType<typeof B.clean>;
  try { q = B.clean(await req.json()); } catch { return json({ message: 'bad_request' }, 400); }

  const last = B.textOf(q.messages.at(-1)!), lg = B.lang(last), name = q.profile.name;
  const voice = q.kind === 'capri' ? 'capri' : q.current;
  // The newest message and the app instruction are checked; an older flagged message is dropped instead, so one slip never jams a chat.
  const code = q.feature === 'code'; // the Experiment coding lab: the student's own code is not "classified"
  const flag = B.guard(last, { code }) || B.guard(q.instruction, { code });
  if (flag) {
    console.warn(JSON.stringify({ blocked: flag.kind, u: u.id.slice(0, 8), kind: q.kind }));
    return json({ stop: 'blocked', replies: [{ who: voice, text: B.blocked(flag.kind, voice, lg) }] });
  }
  q.messages = q.messages.filter((m, i, a) => i === a.length - 1 || m.role !== 'user' || !B.guard(B.textOf(m), { code }));
  const hi = q.kind === 'chat' && !q.hasImage && B.canned(last, { persona: q.current, lang: lg, name });
  if (hi) return json({ replies: [{ who: q.current, text: hi }], cached: true });

  try {
    const qt = B.quota(await rpc('ai_spend', { p_user: u.id, p_tokens: 0 }));
    if (qt.left <= 0) {
      const text = lg === 'id' ? `Tempo lagi tidur 💤 Token paket ${qt.label} (${qt.limit.toLocaleString()}) untuk sesi ini sudah habis. Bangun lagi ${later(qt.resetAt, lg)}. Sementara itu, flashcard dan kuis dari catatan tetap jalan!`
        : `Tempo is sleeping 💤 This window's ${qt.limit.toLocaleString()} tokens on the ${qt.label} plan are used up. Back ${later(qt.resetAt, lg)}. Flashcards and quizzes from your notes still work meanwhile!`;
      return json({ stop: 'quota', usage: qt, replies: [{ who: 'tempo', text }] });
    }
    const upload = q.hasImage || q.upload ? 1 : 0;
    if (upload && qt.uploadLimit != null && qt.uploads >= qt.uploadLimit) {
      const text = lg === 'id' ? `Paket ${qt.label} bisa kirim ${qt.uploadLimit} gambar atau file per sesi, dan semuanya sudah terpakai. Bisa lagi ${later(qt.resetAt, lg)}; pertanyaan teks tetap jalan.`
        : `The ${qt.label} plan sends ${qt.uploadLimit} pictures or files per window, and they're all used. More ${later(qt.resetAt, lg)}; text questions still work.`;
      return json({ stop: 'uploads', usage: qt, replies: [{ who: 'tempo', text }] });
    }
    const r = q.kind === 'capri' ? { who: 'capri', from: 'capri', close: false, rest: null } : B.route({ text: last, history: q.messages.slice(0, -1), plan: qt.plan, hasImage: q.hasImage });
    const persona = r.who;
    const sys = B.system({ persona, kind: q.kind, profile: q.profile, text: last, instruction: q.instruction, context: q.context, feature: q.feature });
    const out = await complete(persona, q.kind, [{ role: 'system', content: sys }, ...q.messages.map(toApi)]);
    const text = B.scrub(out.text, [await appKey()]);
    if (!text) throw new Error('upstream');
    const usage = B.quota(await rpc('ai_spend', { p_user: u.id, p_tokens: out.tokens, p_hours: B.PLANS[qt.plan].hours, p_upload: upload, p_feature: q.feature }));
    console.log(JSON.stringify({ u: u.id.slice(0, 8), kind: q.kind, persona, tokens: out.tokens }));
    const replies = q.kind !== 'chat' ? [{ who: persona, text }] : [...B.handoff(r.from, persona, lg), ...(r.rest ? [{ who: 'tempo', text: B.resting(r.rest.who, r.rest.left, lg) }] : []),
      { who: persona, text }, ...(r.close ? [{ who: persona, text: B.closing(persona, lg) }] : [])];
    return json({ replies, persona, usage });
  } catch (e) {
    console.error('ai failed', String(e));
    return json({ message: String(e).includes('upstream') ? 'upstream' : 'server' }, 502);
  }
});
