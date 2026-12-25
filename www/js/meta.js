// Facebook Page and Instagram. Sign-in happens on Facebook's own page; the posting is done by the phone
// (native/.../PostWorker.java) at the chosen time, even when the app is closed.
import { META_APP_ID, META_CONFIG_ID, META_SERVER } from './config.js';
const SCOPES = 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const NAMES = { ig: 'Instagram', fb: 'Facebook' };

/** A secret kept on the phone and the sign-in address made from it. */
export async function signIn() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const state = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({ client_id: META_APP_ID, redirect_uri: META_SERVER + '/callback', response_type: 'code', state, ...(META_CONFIG_ID ? { config_id: META_CONFIG_ID } : { scope: SCOPES }) });
  return { verifier, url: 'https://www.facebook.com/v26.0/dialog/oauth?' + q };
}
export const isBack = url => /^gopalstudio:\/\/meta\/?\?/.test(url || '');
export async function finish(url, verifier) {
  const b = new URLSearchParams(url.split('?')[1]).get('b');
  if (!b) throw new Error('You did not allow Facebook access.');
  if (!verifier) throw new Error('Please start again and connect Facebook.');
  let r;
  try { r = await fetch(META_SERVER + '/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ b, v: verifier }) }); }
  catch { throw new Error('No internet. Please try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'meta' ? 'Facebook did not finish the sign-in. Please try again.' : 'This took too long. Please try again.');
  if (!j.pages?.length) throw new Error('No Facebook Page found. Create a Page first, and choose it while connecting.');
  return j.pages;
}
/** Which places the phone will post to by itself. */
export const autoPlaces = (places, account, posted = []) => places.filter(x => !posted.includes(x) && ((x === 'Facebook' && account?.connected) || (x === 'Instagram' && account?.hasInstagram)));
/** Puts what happened on the phone into the post. */
export function settle(p, r) {
  const posted = new Set(p.posted || []), bad = [];
  for (const [k, name] of Object.entries(NAMES)) if (r[k] === 'ok') posted.add(name); else if (r[k]) bad.push(`${name}: ${r[k]}`);
  p.posted = [...posted]; p.auto = []; p.fail = bad.join('. ');
  p.done = !bad.length && p.places.every(x => posted.has(x) || (x === 'YouTube' && p.yt));
  return p;
}
