// Google AdMob, in the Android app only. A small banner on Home and My posts, and one full-screen ad after a post is
// scheduled, at most once an hour. No ads while a video is being made, edited or connected to an account.
import { ADS_ON, ADS_TEST, ADMOB_BANNER, ADMOB_FULL } from './config.js';
const HOUR = 36e5, ads = ADS_ON && window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.Ads : null;
let begun = null, on = false;
export const choices = { needed: false };
const room = h => document.body.style.setProperty('--ad', `${on ? h : 0}px`);
function begin() {
  return begun ??= (async () => {
    ads.addListener('banner', e => room(e.height));
    // Google's own demo ads: safe to tap. Tapping your own real ads can get the AdMob account closed.
    const r = await ads.start(ADS_TEST ? { banner: 'ca-app-pub-3940256099942544/9214589741', full: 'ca-app-pub-3940256099942544/1033173712' } : { banner: ADMOB_BANNER, full: ADMOB_FULL });
    choices.needed = r.choices; return r.ready;
  })().catch(() => false);
}
/** Call after every page change. */
export async function banner(show) {
  if (!ads) return;
  on = show;
  if (!show) { room(0); if (begun) ads.banner({ show: false }).catch(() => {}); return; }
  if (!await begin() || !on) return;
  const nav = document.querySelector('nav'); if (!nav) return;
  const r = await ads.banner({ show: true, top: Math.round(nav.getBoundingClientRect().top) }).catch(() => null);
  if (r) room(r.height);
}
export async function fullScreen() {
  if (!ads || !begun || !await begun) return;
  let last = 0; try { last = +localStorage.adAt || 0; } catch { /* no storage */ }
  if (Date.now() - last < HOUR) return;
  const r = await ads.full().catch(() => null);
  if (r?.shown) try { localStorage.adAt = Date.now(); } catch { /* no storage */ }
}
export const openChoices = () => ads?.choices();
