// A tiny helper on Cloudflare Workers (free plan). It swaps Facebook's sign-in code for access to the
// person's Pages. It has no database, writes no logs and never sees a video. Settings it needs:
//   APP_ID (plain text), APP_SECRET (secret). See docs/META-SETUP.md.
const V = 'v26.0', GRAPH = `https://graph.facebook.com/${V}/`, LIFE = 10 * 60000;
const APP_ORIGIN = 'https://localhost'; // the address Capacitor uses inside the Android app
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = s => crypto.subtle.digest('SHA-256', enc.encode(s));
const key = async env => crypto.subtle.importKey('raw', await sha('gopal-studio-sign-in:' + env.APP_SECRET), 'AES-GCM', false, ['encrypt', 'decrypt']);

async function seal(env, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), enc.encode(JSON.stringify(data))));
  return b64(new Uint8Array([...iv, ...box]));
}
async function open(env, s) {
  const b = unb64(s);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await key(env), b.slice(12))));
}
// Only our own app can receive this link (package is fixed). The query is made of safe characters only.
const back = q => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gopal Studio</title><body style="font:18px system-ui;display:grid;place-content:center;min-height:90vh;text-align:center;padding:20px"><p>Go back to the app to finish.</p><a href="intent://meta?${q}#Intent;scheme=gopalstudio;package=com.gopalstudio.app;end" style="background:#28268F;color:#fff;padding:16px 28px;border-radius:14px;text-decoration:none">Open Gopal Studio</a></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': APP_ORIGIN, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' } });

async function graph(path, params) {
  const r = await fetch(GRAPH + path + '?' + new URLSearchParams(params)), j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('meta');
  return j;
}
async function pages(env, { b, v }, origin) {
  const { code, state, at } = await open(env, b);
  if (Date.now() - at > LIFE || b64(await sha(v)) !== state) throw new Error('old');
  const app = { client_id: env.APP_ID, client_secret: env.APP_SECRET };
  const short = await graph('oauth/access_token', { ...app, redirect_uri: origin + '/callback', code });
  const long = await graph('oauth/access_token', { ...app, grant_type: 'fb_exchange_token', fb_exchange_token: short.access_token });
  const fields = 'id,name,access_token,instagram_business_account{id,username}', t = long.access_token;
  const found = new Map(((await graph('me/accounts', { fields, limit: '100', access_token: t })).data || []).map(p => [p.id, p]));
  // A Page inside a business portfolio is often left out of that list. The sign-in itself says which Pages were chosen.
  const info = await graph('debug_token', { input_token: t, access_token: env.APP_ID + '|' + env.APP_SECRET });
  const chosen = new Set((info.data?.granular_scopes || []).filter(x => x.scope.startsWith('pages_')).flatMap(x => x.target_ids || []));
  for (const id of [...chosen].slice(0, 20)) if (/^\d+$/.test(id) && !found.has(id)) try { found.set(id, await graph(id, { fields, access_token: t })); } catch { /* not a Page we may use */ }
  return [...found.values()].filter(p => p.access_token).map(p => ({ pageId: p.id, pageName: p.name, token: p.access_token, igId: p.instagram_business_account?.id || '', igName: p.instagram_business_account?.username || '' }));
}
export default {
  async fetch(req, raw) {
    // Typed on a phone: allow a spelling slip at the end of the name, and spaces around the value.
    const name = raw.APP_SECRET ? 'APP_SECRET' : Object.keys(raw).find(k => /^\s*APP_SE/i.test(k));
    const env = { APP_ID: raw.APP_ID, APP_SECRET: name && String(raw[name]).trim() };
    const u = new URL(req.url);
    if (u.pathname === '/callback' && req.method === 'GET') {
      const code = u.searchParams.get('code'), state = u.searchParams.get('state') || '';
      if (!code || !/^[\w-]{43}$/.test(state)) return back('e=1');
      return back('b=' + await seal(env, { code, state, at: Date.now() }));
    }
    if (u.pathname === '/token') {
      if (req.method === 'OPTIONS') return json(200, {});
      if (req.method !== 'POST') return json(405, { error: 'method' });
      const text = await req.text();
      if (text.length > 8000) return json(413, { error: 'size' });
      try { const d = JSON.parse(text); return json(200, { pages: await pages(env, { b: String(d.b), v: String(d.v) }, u.origin) }); }
      catch (e) { return json(400, { error: e.message === 'meta' ? 'meta' : 'old' }); }
    }
    // Says only what still has to be filled in, never what the values are.
    if (u.pathname !== '/') return new Response('Not found', { status: 404 });
    const k = env.APP_SECRET;
    return new Response(!/^\d+$/.test(env.APP_ID || '') ? 'APP_ID is missing' : k === undefined ? 'APP_SECRET is missing (check the name)' : !k ? 'APP_SECRET is empty'
      : k.length < 32 ? 'APP_SECRET is too short' : k.length > 32 ? 'APP_SECRET is too long' : !/^[0-9a-f]+$/.test(k) ? 'APP_SECRET has a wrong letter' : 'Gopal Studio is ready');
  },
};
