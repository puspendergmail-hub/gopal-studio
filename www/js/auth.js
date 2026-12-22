// Our own login. The account lives only on this phone: no server, no Firebase, nothing sent anywhere.
// The password itself is never stored, only a slow salted hash of it.
import { get, put } from './store.js';

const ROUNDS = 600000, FREE_TRIES = 5;
const hash = async (password, salt, rounds) => {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, k, 256));
};
const same = (a, b) => a.length === b.length && a.reduce((d, x, i) => d | (x ^ b[i]), 0) === 0;
const clean = email => email.trim().toLowerCase();
// After five wrong passwords the wait doubles each time, up to 15 minutes.
export const waitFor = tries => tries < FREE_TRIES ? 0 : Math.min(30000 * 2 ** (tries - FREE_TRIES), 900000);

export const account = () => get('kv', 'account');
async function save(name, email, password, inside) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const a = { name, email, salt, rounds: ROUNDS, hash: await hash(password, salt, ROUNDS), tries: 0, until: 0, in: inside };
  await put('kv', 'account', a); return a;
}
export async function signUp(name, email, password, again) {
  if (!name.trim()) throw new Error('Please type your name.');
  if (password.length < 8) throw new Error('Password must have at least 8 characters.');
  if (password !== again) throw new Error('The two passwords are not the same.');
  if (await account()) throw new Error('This phone already has an account. Please log in.');
  return save(name.trim(), clean(email), password, true);
}
async function check(a, password, emailOk = true) {
  const left = a.until - Date.now();
  if (left > 0) throw new Error(`Too many wrong tries. Please wait ${left > 60000 ? Math.ceil(left / 60000) + ' minutes' : Math.ceil(left / 1000) + ' seconds'}.`);
  if (same(await hash(password, a.salt, a.rounds), a.hash) && emailOk) return;
  a.tries++; a.until = Date.now() + waitFor(a.tries); await put('kv', 'account', a);
  throw new Error('Wrong Gmail or password.');
}
export async function logIn(email, password) {
  const a = await account(); if (!a) throw new Error('No account on this phone. Please create one.');
  await check(a, password, clean(email) === a.email);
  Object.assign(a, { tries: 0, until: 0, in: true }); await put('kv', 'account', a); return a;
}
export async function changePassword(old, password, again) {
  if (password.length < 8) throw new Error('Password must have at least 8 characters.');
  if (password !== again) throw new Error('The two new passwords are not the same.');
  const a = await account();
  try { await check(a, old); } catch (e) { throw new Error(e.message.replace('Wrong Gmail or password.', 'Your old password is wrong.')); }
  await save(a.name, a.email, password, true);
}
export async function rename(name) { const a = await account(); a.name = name; await put('kv', 'account', a); }
export async function logOut() { const a = await account(); a.in = false; await put('kv', 'account', a); }
