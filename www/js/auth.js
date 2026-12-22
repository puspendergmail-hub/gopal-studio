// Gmail + password sign-up with an emailed code, through Supabase Auth's REST API.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { getSecret, setSecret, delSecret } from './store.js';

export const ready = Boolean(SUPABASE_URL && SUPABASE_KEY);

const WORDS = {
  invalid_credentials: 'Wrong Gmail or password.',
  email_not_confirmed: 'This Gmail is not verified yet. Enter the code we sent.',
  user_already_exists: 'You already have an account. Please log in.',
  otp_expired: 'This code is wrong or has expired. Ask for a new one.',
  weak_password: 'Please choose a stronger password.',
  over_email_send_rate_limit: 'Too many codes sent. Please wait and try again.',
  over_request_rate_limit: 'Too many tries. Please wait a few minutes.',
};
async function call(path, body, { method = 'POST', token } = {}) {
  let r;
  try {
    r = await fetch(SUPABASE_URL + path, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: body && JSON.stringify(body),
    });
  } catch { throw Object.assign(new Error('No internet. Please check your connection.'), { offline: true }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = j.error_code || j.code;
    throw Object.assign(new Error(WORDS[code] || j.msg || j.message || 'Something went wrong. Please try again.'), { code, status: r.status });
  }
  return j;
}
async function keep(s) {
  await setSecret('session', JSON.stringify({ access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 }));
  return s.user;
}
export async function signUp(name, email, password) {
  const j = await call('/auth/v1/signup', { email, password, data: { name } });
  if (j.access_token) { await keep(j); return 'done'; }
  if (Array.isArray(j.identities) && !j.identities.length) throw new Error(WORDS.user_already_exists);
  return 'code';
}
export const verify = async (email, token, type) => keep(await call('/auth/v1/verify', { email, token, type }));
export const resend = email => call('/auth/v1/resend', { type: 'signup', email });
export const logIn = async (email, password) => keep(await call('/auth/v1/token?grant_type=password', { email, password }));
export const forgot = email => call('/auth/v1/recover', { email });

async function token() {
  const s = JSON.parse(await getSecret('session') || 'null');
  if (!s) return null;
  if (s.until > Date.now() + 60000) return s.access;
  try {
    const n = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh });
    await keep(n);
    return n.access_token;
  } catch (e) {
    if (e.offline || e.status >= 500) return s.access;
    await delSecret('session');
    return null;
  }
}
export const signedIn = async () => Boolean(await token());
export const newPassword = async password => call('/auth/v1/user', { password }, { method: 'PUT', token: await token() });
export async function logOut() {
  const t = await token();
  if (t) await call('/auth/v1/logout', null, { token: t }).catch(() => {});
  await delSecret('session');
}
export const deleteAccount = async () => call('/functions/v1/delete-account', {}, { token: await token() });
