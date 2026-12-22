// Everything stays on the phone: settings and posts, videos, and API keys encrypted with a
// key the browser engine will use but never reveal (non-extractable AES-GCM).
let dbp;
function db() {
  return dbp ??= new Promise((ok, no) => {
    const r = indexedDB.open('gopal-studio', 1);
    r.onupgradeneeded = () => { for (const s of ['kv', 'secrets', 'videos', 'posts']) r.result.createObjectStore(s); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run(store, mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => ok(q?.result);
    t.onabort = t.onerror = () => no(t.error);
  });
}
export const get = (s, k) => run(s, 'readonly', o => o.get(k));
export const put = (s, k, v) => run(s, 'readwrite', o => o.put(v, k));
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const all = s => run(s, 'readonly', o => o.getAll());
export async function wipe() { for (const s of ['kv', 'secrets', 'videos', 'posts']) await run(s, 'readwrite', o => o.clear()); }

async function master() {
  let k = await get('secrets', '_master');
  if (!k) {
    k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await put('secrets', '_master', k);
  }
  return k;
}
export async function setSecret(name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await master(), new TextEncoder().encode(value));
  await put('secrets', name, { iv, data });
}
export async function getSecret(name) {
  const r = await get('secrets', name);
  if (!r) return null;
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv }, await master(), r.data));
}
export const delSecret = name => del('secrets', name);
