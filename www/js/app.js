import * as auth from './auth.js';
import { get, put, del, all, wipe, getSecret, setSecret, delSecret } from './store.js';
import { SERVICES, checkKey, writeScript, ownScript, makeVoice, geminiVideo, describeVideo } from './ai.js';
import { textVideo } from './render.js';
import { GEMINI_VIDEO_USD_PER_SEC, POLICY_URL, REPORT_FORM_ID, REPORT_FIELD, YOUTUBE_ON, META_ON } from './config.js';
import { upload } from './youtube.js';
import * as meta from './meta.js';
import * as ads from './ads.js';
import { needsPerson, isDue, fmt, autoPlan, month, fullText } from './logic.js';

const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cap = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
const PLACES = ['Instagram', 'Facebook', 'YouTube'];

const S = { sch: null, name: '', keys: {}, posts: [], tab: 'soon', email: '', urls: [], busy: false,
  form: { topic: '', lang: 'Hindi', secs: 15, style: 'Fun', mode: '', script: '', voice: 'none', video: 'text', lines: '', prompt: '' }, photos: [], draft: null };

const I = (p, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ic = {
  back: I('<path d="M15 5l-7 7 7 7"/>'), home: I('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'), spark: I('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'),
  film: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 9l5 3-5 3z"/>'), gear: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  up: I('<path d="M12 16V5M7 9l5-5 5 5M5 19h14"/>'), clock: I('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'), tick: I('<path d="M5 12l5 5 9-10"/>', 20),
};
ic.right = I('<path d="M9 5l7 7-7 7"/>', 22); ic.plus = I('<path d="M12 6v12M6 12h12"/>', 20); ic.grid = I('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 4v16M4 12h16"/>');
ic.cog = I('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>');
ic.lock = I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18); ic.cal = I('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>');
const ART = `<svg class="art" viewBox="0 0 210 170" fill="none" aria-hidden="true"><g stroke="#FF8A00" stroke-width="7" stroke-linecap="round"><path d="M20 60l22 12M12 92h24M38 30l14 20M172 50l18-14M178 80l24 6M160 28l6-20"/></g><g transform="rotate(-13 105 90)"><rect x="66" y="24" width="82" height="132" rx="16" fill="#fff" stroke="#28268F" stroke-width="8"/><path d="M94 68l34 22-34 22z" fill="#28268F" stroke="#28268F" stroke-width="6" stroke-linejoin="round"/></g></svg>`;
const WAND = `<svg class="wand" viewBox="0 0 170 110" fill="none" aria-hidden="true"><path d="M30 98a26 26 0 0 1-4-51 38 38 0 0 1 70-16 30 30 0 0 1 42 24 22 22 0 0 1 2 43z" fill="#E9E8FB"/><path d="M52 92l46-46" stroke="#28268F" stroke-width="13" stroke-linecap="round"/><path d="M98 46l10-10" stroke="#FFE3B8" stroke-width="13" stroke-linecap="round"/><path d="M122 10l4 10 10 4-10 4-4 10-4-10-10-4 10-4zM84 10l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM138 52l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FF8A00"/></svg>`;

const head = (t, to) => `<div class="head"><button class="icon" data-go="${to}" aria-label="Back">${ic.back}</button><h1>${esc(t)}</h1></div>`;
const nav = a => `<nav aria-label="Main">${[['home', 'Home', ic.home], ['create', 'Create', `<span class="plus">${ic.plus}</span>`], ['posts', 'Posts', ic.grid], ['settings', 'Settings', ic.cog]].map(([k, t, i]) => `<button data-go="${k}" ${k === a ? 'aria-current="page"' : ''}>${i}${t}</button>`).join('')}</nav>`;
const chips = (k, xs) => `<div class="chips">${xs.map(([v, t]) => `<button type="button" class="chip" data-set="${k}" data-v="${v}" aria-pressed="${String(S.form[k]) === String(v)}">${t}</button>`).join('')}</div>`;
const opt = (k, v, t, sub, need) => { const lock = need && !S.keys[need]; return `<button type="button" class="opt" ${lock ? `data-go="key-${need}"` : `data-set="${k}" data-v="${v}"`} aria-pressed="${!lock && S.form[k] === v}">${t}<small>${lock ? 'Tap to add key' : sub}</small></button>`; };
const thumb = (p, c = '') => p.thumb ? `<img class="thumb ${c}" src="${p.thumb}" alt="">` : `<div class="thumb ${c}"></div>`;
const state = p => p.done ? 'Posted' : p.fail ? 'Not posted. ' + p.fail : p.at && !needsPerson(p) ? (!isDue(p) ? fmt(p.at) : p.auto?.length ? 'Posting now' : 'YouTube was set to publish this') : p.at ? (isDue(p) ? 'Time to post' : fmt(p.at)) : 'Not scheduled';

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3200); }
const field = (id, label, attrs, val = '') => `<label for="${id}">${label}<input class="in" id="${id}" name="${id}" value="${esc(val)}" ${attrs}></label>`;
const agree = `<p class="dim small">By continuing you agree to the <a href="${POLICY_URL}terms.html" target="_blank" rel="noopener">Terms</a> and <a href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
const REASONS = ['Sexual or violent', 'Hate or bullying', 'Harmful to children', 'False or cheating', 'Something else'];

const pages = {
  welcome: () => `<section class="page welcome"><div class="hill"></div><div><img src="img/logo.webp" alt="Gopal Studio"><h1>Create videos and post on time</h1></div>${ART}<div class="end"><button class="btn" data-go="signup">Get started</button>${agree}</div></section>`,
  signup: () => `<section class="page">${head('Create account', 'welcome')}<form data-form="signup">${field('name', 'Your name', 'required maxlength="40" autocomplete="name"', S.name)}${field('email', 'Gmail', 'type="email" required maxlength="120" autocomplete="username" inputmode="email"')}${field('password', 'Make a password', 'type="password" required minlength="8" maxlength="100" autocomplete="new-password"')}${field('again', 'Type it again', 'type="password" required maxlength="100" autocomplete="new-password"')}<p class="dim small">Use at least 8 characters, and not your Gmail password. This account stays only on this phone, so keep the password safe. We cannot recover it.</p><p class="err" role="alert"></p><button class="btn">Create account</button></form></section>`,
  login: () => `<section class="page welcome" style="text-align:left;align-items:stretch;justify-content:flex-start"><img src="img/logo.webp" alt="Gopal Studio" style="width:120px;border-radius:28px;margin-bottom:4px"><h1 style="text-align:center;max-width:none">Welcome back</h1><form data-form="login">${field('email', 'Gmail', 'type="email" required autocomplete="username" inputmode="email"')}${field('password', 'Password', 'type="password" required autocomplete="current-password"')}<p class="err" role="alert"></p><button class="btn">Log in</button></form><button class="link" data-go="forgot">Forgot password?</button></section>`,
  forgot: () => `<section class="page">${head('Forgot password', 'login')}<p>Your account is only on this phone, so nobody can send you a new password, not even us.</p><p>You can delete everything on this phone and create a new account. Your videos, posts and keys in this app will be lost. This cannot be undone.</p><p class="err" role="alert"></p><button class="btn" data-act="reset">Delete and start again</button><button class="btn line" data-go="login">Try password again</button></section>`,
  password: () => `<section class="page">${head('Change password', 'settings')}<form data-form="password">${field('old', 'Old password', 'type="password" required autocomplete="current-password"')}${field('password', 'New password', 'type="password" required minlength="8" maxlength="100" autocomplete="new-password"')}${field('again', 'Type new password again', 'type="password" required maxlength="100" autocomplete="new-password"')}<p class="err" role="alert"></p><button class="btn">Change password</button></form></section>`,
  name: () => `<section class="page">${head('Your name', 'settings')}<form data-form="name">${field('name', 'Your name', 'required maxlength="40" autocomplete="name"', S.name)}<p class="err" role="alert"></p><button class="btn">Save</button></form></section>`,

  home() {
    const next = S.posts.filter(p => p.at && !p.done).sort((a, b) => a.at - b.at)[0];
    return `<section class="page tabs"><div class="top"><div><h1 class="hi">Hello, ${esc(S.name)}!</h1><p class="dim">Turn your ideas into short videos.</p></div><button class="icon" data-go="settings" aria-label="Settings">${ic.cog}</button></div>
    <button class="btn big" data-go="create">${ic.spark}Create video</button>
    ${next ? `<button class="next" data-go="post-${next.id}">${ic.cal}<span class="t"><span class="small">${isDue(next) ? 'Time to post' : 'Next scheduled post'}</span><b>${fmt(next.at)}</b><span class="small">${esc(next.title)}</span></span>${ic.right}</button>` : ''}
    <button class="next own" data-act="own">${ic.up}<span class="t"><b>Add my video</b><span class="small">From your phone</span></span>${ic.right}</button>
    <div class="bar2"><h2>Recent videos</h2>${S.posts.length ? '<button class="link" data-go="posts">See all</button>' : ''}</div>${S.posts.length ? `<div class="reel">${S.posts.slice(0, 12).map(p => `<button data-go="post-${p.id}">${thumb(p)}<span>${esc(p.title)}</span></button>`).join('')}</div>` : `<div class="empty"><b>No videos yet</b><span class="dim">Create one from a topic, or add one you made in Flow, Canva or any other app.</span></div>`}</section>${nav('home')}`;
  },
  create() {
    const f = S.form, m = f.mode, plan = autoPlan(S.keys), video = m === 'auto' ? plan?.video : f.video, usd = video === 'gemini' ? (10 * GEMINI_VIDEO_USD_PER_SEC).toFixed(2) : 0;
    const who = { gemini: 'Gemini', claude: 'Claude', eleven: 'ElevenLabs', text: 'Moving text (free)', none: 'No voice' };
    const used = m === 'auto' ? plan && [plan.script, plan.video, plan.voice] : m === 'pick' ? [f.script, f.video, f.video === 'text' && f.voice] : null, sent = [...new Set(used || [])].filter(k => SERVICES[k]).map(k => SERVICES[k].name);
    const sel = (k, t, xs) => `<label for="${k}">${t}<select class="in" id="${k}" data-in="${k}">${xs.map(x => `<option ${x === f[k] ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
    return `<section class="page tabs">${head('Create video', 'home')}<label for="topic">Topic<textarea class="in" id="topic" data-in="topic" rows="2" maxlength="400" placeholder="How to make masala chai at home">${esc(f.topic)}</textarea></label>
    ${sel('lang', 'Language', ['Hindi', 'English', 'Hinglish', 'Gujarati', 'Marathi', 'Bengali', 'Tamil', 'Telugu'])}
    <div><h3>Length</h3>${chips('secs', [[15, '15s'], [30, '30s'], [60, '60s']])}</div>
    ${sel('style', 'Style', ['Fun', 'Modern', 'Calm', 'Teaching', 'Devotional', 'Business', 'Story'])}
    <div style="display:flex;flex-direction:column;gap:10px"><h3>Who makes it?</h3>
    <div class="mode ${m === 'pick' ? 'on' : m ? 'off' : ''}"><button type="button" data-mode="pick" aria-pressed="${m === 'pick'}" ${m === 'auto' ? 'disabled' : ''}><span class="t"><b>I will choose the apps</b><span class="dim small">Pick one for each step</span></span><span class="sw"></span></button>
    ${m === 'pick' ? `<div class="body"><div><h3 class="small">Script</h3><div class="opts">${opt('script', 'gemini', 'Gemini', 'Writes it', 'gemini')}${opt('script', 'claude', 'Claude', 'Writes it', 'claude')}${opt('script', 'own', 'Myself', 'Free')}</div></div>
      ${f.script === 'own' ? `<label for="lines">Your lines, one per scene<textarea class="in" id="lines" data-in="lines" rows="4">${esc(f.lines)}</textarea></label>` : ''}
      <div><h3 class="small">Video</h3><div class="opts">${opt('video', 'text', 'Moving text', 'Free')}${opt('video', 'gemini', 'Gemini video', 'Paid, about 10 sec', 'gemini')}</div></div>
      ${f.video === 'text' ? `<div><h3 class="small">Voice</h3><div class="opts">${opt('voice', 'none', 'No voice', 'Free')}${opt('voice', 'eleven', 'ElevenLabs', 'Your account', 'eleven')}</div></div>` : '<p class="dim small">Gemini adds its own sound.</p>'}</div>` : ''}</div>
    <div class="mode ${m === 'auto' ? 'on' : m ? 'off' : ''}"><button type="button" data-mode="auto" aria-pressed="${m === 'auto'}" ${m === 'pick' ? 'disabled' : ''}><span class="t"><b>Auto</b><span class="dim small">The app picks from the keys you added</span></span><span class="sw"></span></button>
    ${m === 'auto' ? `<div class="body">${plan ? `<p>Script: ${who[plan.script]}<br>Video: ${who[plan.video]}${plan.video === 'text' ? `<br>Voice: ${who[plan.voice]}` : ''}</p>` : '<p>Auto needs a Gemini or Claude key.</p><button type="button" class="btn sm line" data-go="settings">Add a key</button>'}</div>` : ''}</div>
    ${m ? `<p class="dim small">Turn this off to use the other one.</p>` : ''}</div>
    ${sent.length ? `<label for="prompt">My own prompt (optional)<textarea class="in" id="prompt" data-in="prompt" rows="4" maxlength="2000" placeholder="Tell the AI exactly what you want: scenes, mood, colours, words">${esc(f.prompt)}</textarea></label>` : ''}
    ${m && video === 'text' ? `<div class="empty"><b>Pictures in the video</b><p class="dim small">${S.photos.length ? S.photos.length + (S.photos.length > 1 ? ' photos added. They' : ' photo added. It') + ' will fill the screen behind your words.' : (m === 'auto' ? plan : SERVICES[f.script]) ? 'AI draws a picture for each scene. Or use your own photos.' : 'Add your own photos to make it look better.'}</p><div class="opts"><button type="button" class="btn sm line" data-act="photos">${S.photos.length ? 'Change photos' : 'Add my photos'}</button>${S.photos.length ? '<button type="button" class="link" data-act="nophotos">Remove</button>' : ''}</div><p class="dim small" style="margin-top:8px">Photos stay on your phone.</p></div>` : ''}
    ${m && (m === 'pick' || plan) ? `<div class="cost"><span class="small">Estimated AI cost</span><b>${usd ? 'About $' + usd : sent.length ? 'Small charge' : 'Free'}</b>${sent.length ? `<span class="small">Charged by ${sent.join(' and ')}. Your topic and script will be sent to ${sent.length > 1 ? 'them' : sent[0]}.</span>` : ''}</div>` : ''}<p class="err" role="alert"></p><button class="btn" data-act="make" ${!m || (m === 'auto' && !plan) ? 'disabled' : ''}>Generate</button></section>${nav('create')}`;
  },
  making: () => `<section class="page"><div class="head"><h1>Generating...</h1></div><div id="steps"></div>${WAND}<div class="bar"><div id="bar"></div></div><p class="dim" style="text-align:center">Keep the app open until this finishes.</p><p class="err" role="alert"></p><div class="end" id="after" style="display:grid;gap:10px"></div></section>`,
  posts() {
    const T = { soon: ['Scheduled', p => p.at && !p.done && !p.fail], done: ['Posted', p => p.done], fail: ['Failed', p => p.fail && !p.done], draft: ['Drafts', p => !p.at && !p.done] }, list = S.posts.filter(T[S.tab][1]);
    return `<section class="page tabs">${head('My posts', 'home')}<div class="chips roll">${Object.entries(T).map(([k, [t]]) => `<button class="chip" data-tab="${k}" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</div><div>${list.map(p => `<div class="row"><button class="t" data-go="post-${p.id}">${thumb(p, 's')}<span class="t"><b>${esc(p.title)}</b><span class="small" ${p.fail && !p.done ? 'style="color:var(--bad)"' : ''}>${state(p)}</span>${p.places?.length ? `<span class="dim small"><br>${esc(p.places.join(', '))}</span>` : ''}</span></button>${p.fail && !p.done ? `<button class="retry" data-go="sched-${p.id}">Retry</button>` : ic.right}</div>`).join('') || '<div class="empty"><b>Nothing here</b><span class="dim">Your videos will show here.</span></div>'}</div></section>${nav('posts')}`;
  },
  settings: () => `<section class="page tabs">${head('Settings', 'home')}<div><h2>AI apps</h2>${Object.entries(SERVICES).map(([k, s]) => `<div class="row"><span class="mark">${s.name[0]}</span><span class="t"><b>${s.name}</b><span class="dim small">${s.does}</span></span><button class="btn sm ${S.keys[k] ? 'on' : 'line'}" data-go="key-${k}">${S.keys[k] ? 'Connected' : 'Connect'}</button></div>`).join('')}<p class="lock small">${ic.lock}Your keys are encrypted</p></div>
    <div><h2>Post to</h2><p class="dim small">${YOUTUBE_ON || META_ON ? 'Connected apps post by themselves. For the others,' : 'At the time you choose,'} the app reminds you and you share the video with one tap.</p>${PLACES.map(p => `<div class="row"><span class="mark b">${p[0]}</span><b class="t">${p}</b>${p === 'YouTube' && YOUTUBE_ON ? `<button class="btn sm ${S.yt ? 'on' : 'line'}" data-go="youtube">${S.yt ? 'Connected' : 'Connect'}</button>` : p !== 'YouTube' && META_ON ? `<button class="btn sm ${linked(p) ? 'on' : 'line'}" data-go="meta">${linked(p) ? 'Connected' : 'Connect'}</button>` : '<span class="dim small">Reminder</span>'}</div>`).join('')}</div>
    <div><h2>About</h2><div class="row"><a class="t" href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a></div><div class="row"><a class="t" href="${POLICY_URL}terms.html" target="_blank" rel="noopener">Terms</a></div></div>
    <div><h2>Account</h2><div class="row"><span class="t"><b>${esc(S.name)}</b><span class="dim small">${esc(S.email)}</span></span><button class="btn sm line" data-go="name">Edit name</button></div><div style="display:grid;gap:10px;margin-top:12px"><button class="btn line" data-go="password">Change password</button>${ads.choices.needed ? '<button class="btn line" data-act="adchoices">Ad choices</button>' : ''}<button class="btn line" data-act="logout">Log out</button><button class="link" style="color:var(--bad)" data-go="remove">Delete account</button></div></div></section>${nav('settings')}`,
  report: id => `<section class="page">${head('Report AI content', 'post-' + id)}<p class="dim">What is wrong with this video?</p>${REPORT_FORM_ID ? '' : '<div class="empty"><b>Reports are not switched on yet</b><span class="dim">This is a test version of the app.</span></div>'}<form data-form="report" data-id="${id}"><div class="opts" style="margin:0">${REASONS.map((r, i) => `<label class="opt" style="width:100%;display:flex;gap:12px;align-items:center"><input type="radio" name="why" value="${r}" required ${i ? '' : 'checked'}>${r}</label>`).join('')}</div><label for="note">Tell us more (optional)<textarea class="in" id="note" name="note" rows="3" maxlength="500"></textarea></label><p class="dim small">We receive your reason, your note and the video title. The video itself stays on your phone.</p><p class="err" role="alert"></p><button class="btn" ${REPORT_FORM_ID ? '' : 'disabled'}>Send report</button></form></section>`,
  remove: () => `<section class="page">${head('Delete account?', 'settings')}<p>Your account, videos, posts and keys on this phone will be deleted. To use the app again you will need to sign up again. This cannot be undone.</p><p class="dim">Videos already on YouTube or other apps stay there.</p><p class="err" role="alert"></p><button class="btn" data-act="remove">Yes, delete</button><button class="btn line" data-go="settings">Keep it</button></section>`,
  youtube: () => `<section class="page">${head('YouTube', 'settings')}<p>Gopal Studio uses YouTube API Services to upload the videos you schedule. It cannot see your other videos, comments or password.</p><p class="dim">By connecting you agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms</a>, the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a> and our <a href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p><p class="err" role="alert"></p>${S.yt ? `<button class="btn line" data-act="ytoff">Disconnect</button><p class="dim small">To remove access fully, also remove Gopal Studio at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">your Google permissions page</a>.</p>` : '<button class="btn" data-act="yton">Connect YouTube</button>'}</section>`,
  meta() {
    const m = S.meta, list = S.pages;
    return `<section class="page">${head('Facebook and Instagram', 'settings')}${list ? `<p>Which Page do you want to use?</p>${list.map((p, i) => `<div class="row"><button class="t" data-act="metapage" data-i="${i}"><span class="mark b">${esc(p.pageName[0] || 'F')}</span><span class="t"><b>${esc(p.pageName)}</b><span class="dim small">${p.igName ? 'Instagram: ' + esc(p.igName) : 'No Instagram linked'}</span></span>${ic.right}</button></div>`).join('')}` : m ? `<div class="row"><span class="mark b">F</span><span class="t"><b>${esc(m.pageName)}</b><span class="dim small">Facebook Page</span></span></div><div class="row"><span class="mark b">I</span><span class="t"><b>${m.hasInstagram ? esc(m.igName) : 'Not linked'}</b><span class="dim small">Instagram</span></span></div>${m.hasInstagram ? '' : '<p>To post on Instagram, make your account a Professional account, link it to this Page, then connect again.</p>'}<p class="dim small">Your phone does the posting. Keep it on and connected to the internet at the time you choose. Some phones delay it to save battery.</p>` : `<p>Gopal Studio posts the videos you schedule to your Facebook Page and the Instagram account linked to it.</p>${['You need a Facebook Page', 'Your Instagram must be a Professional account, linked to that Page', 'Facebook opens. Sign in there and allow access'].map((t, i) => `<div class="step"><i>${i + 1}</i><span>${t}</span></div>`).join('')}<p class="dim">It does not read your messages, and we never see your password. By connecting you agree to our <a href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`}<p class="err" role="alert"></p>${list ? '' : `<button class="btn ${m ? 'line' : ''}" data-act="metaon">${m ? 'Connect again' : 'Connect'}</button>`}${m && !list ? `<button class="link" data-act="metaoff">Disconnect</button><p class="dim small">To remove access fully, also remove Gopal Studio in Facebook under Settings, Business integrations.</p>` : ''}</section>`;
  },
  key(id) {
    const s = SERVICES[id];
    return `<section class="page">${head(s.name, 'settings')}<p class="dim">Use your own ${s.name} account. ${s.name} bills you directly.</p>${[`Open the ${s.name} key page and sign in`, 'Create a key and copy it', 'Come back here and paste it'].map((t, i) => `<div class="step"><i>${i + 1}</i><span>${t}</span></div>`).join('')}<a class="btn line" href="${s.url}" target="_blank" rel="noopener">Open ${s.name}</a><form data-form="key" data-id="${id}">${field('key', S.keys[id] ? 'Replace your key' : 'Your key', 'type="password" required autocomplete="off" placeholder="Paste key here"')}<p class="dim small">Your key is saved encrypted on this phone and sent only to ${s.name}.</p><p class="err" role="alert"></p><button class="btn">Check and save</button></form>${S.keys[id] ? `<button class="link" data-act="unkey" data-id="${id}">Remove key</button>` : ''}</section>`;
  },
  fill(p) {
    const w = writer(), langs = ['Hindi', 'English', 'Hinglish', 'Gujarati', 'Marathi', 'Bengali', 'Tamil', 'Telugu'];
    if (!w) return `<div class="empty"><b>Fill title and caption for me</b><span class="dim small">Add a Gemini or Claude key and AI will write them from your video.</span><br><button type="button" class="btn sm line" style="margin-top:10px" data-go="settings">Add a key</button></div>`;
    return `<div class="empty" id="fill" style="display:grid;gap:12px"><b style="margin:0">Fill title and caption for me</b><div class="two"><label for="flang" class="small">Language<select class="in" id="flang" data-in="lang">${langs.map(x => `<option ${x === S.form.lang ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label for="about" class="small">About (optional)<input class="in" id="about" maxlength="200"></label></div><button type="button" class="btn sm" data-act="fill" data-id="${p.id}">${ic.spark}Write for me</button><label class="small" style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-always ${S.always ? 'checked' : ''}>Do this for every video I add</label><p class="dim small">4 still pictures from your video will be sent to ${SERVICES[w].name}, using your key.</p></div>`;
  },
  post(id) {
    const p = S.posts.find(x => x.id === id); if (!p) return pages.posts();
    return `<section class="page">${head('Preview and edit', 'posts')}<video class="view" controls playsinline preload="metadata" ${p.thumb ? `poster="${p.thumb}"` : ''} id="view"></video>${p.at ? `<p class="small" style="text-align:center"><b>${state(p)}</b></p>` : ''}${p.form || p.done ? '' : pages.fill(p)}<form data-form="edit" data-id="${id}">${field('title', 'Title', 'maxlength="100" required', p.title)}<div><label for="caption">Caption<textarea class="in" id="caption" name="caption" rows="3" maxlength="2000">${esc(p.caption)}</textarea></label><p class="count" id="count">${p.caption.length}/2000</p></div>${field('tags', 'Hashtags', 'maxlength="200" placeholder="#chai #recipe"', p.tags)}${p.ai ? '<p class="dim small">Made with AI. Turn on the AI label when you post, if the app asks.</p>' : ''}<p class="err" role="alert"></p>${p.form ? `<button type="button" class="btn line" data-act="again" data-id="${id}">Regenerate</button>` : ''}<button class="btn" id="save">Schedule</button></form><button class="btn line" data-act="share" data-id="${id}">Share now</button>${p.done ? '' : `<button class="link" data-act="done" data-id="${id}">I have posted it</button>`}${p.ai || p.aiText ? `<button class="link" data-go="report-${id}">Report AI content</button>` : ''}<button class="link" style="color:var(--bad)" data-act="drop" data-id="${id}">Delete video</button></section>`;
  },
  sched(id) {
    const p = S.posts.find(x => x.id === id); if (!p) return pages.posts();
    const c = S.sch, { name, blanks, days, past } = month(c.y, c.m), yt = S.yt && c.places.includes('YouTube'), posted = p.posted || [], auto = meta.autoPlaces(PLACES, S.meta), self = [...(S.yt ? ['YouTube'] : []), ...auto];
    return `<section class="page">${head('Schedule', 'post-' + id)}<form data-form="sched" data-id="${id}"><div class="cal"><div class="bar2"><button type="button" class="icon" data-month="-1" aria-label="Previous month" ${past ? 'disabled style="opacity:.35"' : ''}>${ic.back}</button><h2>${name}</h2><button type="button" class="icon" data-month="1" aria-label="Next month">${ic.right}</button></div><div class="days">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => `<span>${d}</span>`).join('')}${'<i></i>'.repeat(blanks)}${days.map(d => `<button type="button" data-day="${d.n}" aria-pressed="${c.y === c.py && c.m === c.pm && c.d === d.n}" ${d.old ? 'disabled' : ''}>${d.n}</button>`).join('')}</div></div>
    <label class="time" for="time"><span style="display:flex;gap:8px;align-items:center">${ic.clock}Time</span><input id="time" name="time" type="time" required value="${c.time}" data-time></label>
    <div><p class="lab">Post to</p><div class="two" style="margin-top:6px">${PLACES.map(x => `<button type="button" class="chip" data-place="${x}" aria-pressed="${c.places.includes(x)}" ${posted.includes(x) ? `disabled aria-label="${x}, already posted"` : ''}>${x}${posted.includes(x) ? ' ✓' : ''}</button>`).join('')}</div></div>
    ${yt ? `<label class="opt" style="display:flex;gap:12px;align-items:center"><input type="checkbox" data-kids ${c.kids ? 'checked' : ''}>This video is made for children</label>` : ''}${p.yt ? '<p>This video is already on YouTube and will publish by itself. To change its time or title there, use YouTube Studio.</p>' : ''}<p class="dim small">${self.length ? self.join(' and ') + (self.length > 1 ? ' post by themselves.' : ' posts by itself.') + (self.length < PLACES.length ? ' For the others we' : '') : 'We'}${self.length < PLACES.length ? ' remind you at this time, and you share the video.' : ''}</p>${auto.length && p.aiVideo ? '<p class="dim small">On Facebook and Instagram we add "Made with AI" to the caption.</p>' : ''}<div class="bar" id="upbar" hidden><div></div></div><p class="err" role="alert"></p><button class="btn">${p.at ? 'Save changes' : 'Schedule post'}</button></form></section>`;
  },
};

let cur = '';
const parent = { signup: 'welcome', forgot: 'login', password: 'settings', name: 'settings', remove: 'settings', key: 'settings', post: 'posts', sched: 'posts', report: 'posts', youtube: 'settings', meta: 'settings', create: 'home', posts: 'home', settings: 'home' };
function go(to) { if (S.busy) return; if (location.hash === '#' + to) draw(); else location.hash = to; }
async function draw() {
  let r = location.hash.slice(1) || 'home';
  const out = ['welcome', 'signup', 'login', 'forgot'];
  if (S.in) { if (out.includes(r)) r = 'home'; } else if (S.acct) { if (r !== 'forgot') r = 'login'; } else if (r !== 'signup') r = 'welcome';
  if (r === 'making' && !S.busy) r = 'create';
  const [, k, a] = r.match(/^(\w+)(?:-(.+))?$/) || [], keep = r === cur ? scrollY : 0;
  S.urls.forEach(URL.revokeObjectURL); S.urls = [];
  if (k !== 'sched') S.sch = null; else if (S.sch?.id !== a) openSched(a);
  app.innerHTML = (Object.hasOwn(pages, k) && k !== 'fill' && (k !== 'key' || Object.hasOwn(SERVICES, a)) ? pages[k] : pages.home).call(pages, a);
  cur = r; scrollTo(0, keep);
  if (k === 'home' || k === 'posts') readResults().catch(() => {});
  ads.banner(S.in && (k === 'home' || k === 'posts'));
  if (k === 'post') { const b = await get('videos', a), v = $('#view'); if (b && v) { const u = URL.createObjectURL(b); S.urls.push(u); v.src = u; } }
}
function openSched(id) {
  const p = S.posts.find(x => x.id === id); if (!p) return;
  const t = new Date(p.at && p.at > Date.now() ? p.at : new Date().setHours(19, 0, 0, 0) + 864e5), y = t.getFullYear(), m = t.getMonth();
  S.sch = { id, y, m, py: y, pm: m, d: t.getDate(), time: t.toTimeString().slice(0, 5), places: (p.places || []).filter(x => !p.posted?.includes(x)), kids: !!p.kids };
}
// Keeps what is typed on the edit page, whichever button is pressed.
async function saveEdit() {
  const f = $('[data-form=edit]'), p = f && S.posts.find(x => x.id === f.dataset.id); if (!p) return;
  const d = Object.fromEntries(new FormData(f)); Object.assign(p, { title: d.title.trim() || p.title, caption: d.caption, tags: d.tags.trim() }); await put('posts', p.id, p);
}
const fail = e => { const x = $('.err'); if (x) { x.textContent = e.message || 'Something went wrong.'; x.scrollIntoView({ block: 'center' }); } else toast(e.message); };
async function enter(a) { S.in = S.acct = true; S.name = a.name; S.email = a.email; go('home'); if (location.hash === '#home') draw(); }

const writer = () => S.keys.gemini ? 'gemini' : S.keys.claude ? 'claude' : null;
async function pictures(blob) {
  const v = document.createElement('video'), u = URL.createObjectURL(blob), out = [];
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 10000); });
    const len = Number.isFinite(v.duration) ? v.duration : 4, k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    for (const at of [.08, .35, .62, .9]) {
      await new Promise(ok => { v.onseeked = ok; v.currentTime = len * at; setTimeout(ok, 2500); });
      await new Promise(ok => setTimeout(ok, 150)); // let the new frame reach the screen
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); out.push(c.toDataURL('image/jpeg', .7).split(',')[1]);
    }
    return out;
  } catch { throw new Error('This phone cannot read the video. Please type the title yourself.'); } finally { URL.revokeObjectURL(u); }
}
async function fillDetails(p, about = '') {
  const w = writer(), box = () => cur === 'post-' + p.id && $('[data-form=edit]'), read = f => f && JSON.stringify([f.title.value, f.caption.value, f.tags.value]), before = read(box());
  const b = $('#fill .btn'); if (b) { b.disabled = true; b.textContent = 'Writing...'; }
  try {
    const d = await describeVideo(w, await getSecret(w), await pictures(await get('videos', p.id)), { lang: S.form.lang, about });
    // Never write over something typed while the AI was working.
    if (box() && read(box()) !== before) { toast('You changed the text, so we kept yours'); return; }
    Object.assign(p, d, { aiText: true }); await put('posts', p.id, p); toast('Title and caption are ready. Please check them.');
  } finally { if (box()) { if (read(box()) !== before) await saveEdit(); await draw(); } }
}
async function snap(blob) {
  const v = document.createElement('video'), u = URL.createObjectURL(blob);
  try {
    v.muted = true; v.playsInline = true; v.src = u;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 8000); });
    await new Promise(ok => { v.onseeked = ok; v.currentTime = 1; setTimeout(ok, 1500); });
    const c = document.createElement('canvas'); c.width = 270; c.height = 480;
    const s = Math.max(270 / v.videoWidth, 480 / v.videoHeight), w = v.videoWidth * s, h = v.videoHeight * s;
    c.getContext('2d').drawImage(v, (270 - w) / 2, (480 - h) / 2, w, h);
    return c.toDataURL('image/jpeg', .8);
  } catch { return ''; } finally { URL.revokeObjectURL(u); }
}
async function addPost(blob, p) {
  const id = crypto.randomUUID().replace(/-/g, ''), post = { id, made: Date.now(), places: [], caption: '', ...p, thumb: await snap(blob) };
  await put('videos', id, blob); await put('posts', id, post); S.posts.unshift(post);
  navigator.storage?.persist?.(); return id;
}
const fileName = (id, type = '') => `gopal-studio-${id.slice(0, 6)}.${type.includes('webm') ? 'webm' : type.includes('quicktime') ? 'mov' : 'mp4'}`;
// Sharing leaves a copy in the app's cache; remove it when the video is deleted.
async function clearShared(id) { if (cap?.Filesystem) for (const t of ['webm', 'quicktime', 'mp4']) await cap.Filesystem.deleteFile({ path: fileName(id, t), directory: 'CACHE' }).catch(() => {}); }
const noteId = id => parseInt(id.slice(0, 7), 16);
async function remind(p) {
  if (!cap?.LocalNotifications) return true;
  const L = cap.LocalNotifications; await L.cancel({ notifications: [{ id: noteId(p.id) }] }).catch(() => {});
  if (!needsPerson(p) || p.done || p.at < Date.now()) return true;
  if ((await L.requestPermissions()).display !== 'granted') return false;
  await L.schedule({ notifications: [{ id: noteId(p.id), title: 'Time to post', body: p.title, schedule: { at: new Date(p.at).toISOString(), allowWhileIdle: true }, extra: { id: p.id } }] });
  return true;
}
async function toCache(b, name) {
  const size = 3 * 256 * 1024;
  for (let i = 0; i < b.size; i += size) {
    const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b.slice(i, i + size)); });
    await cap.Filesystem[i ? 'appendFile' : 'writeFile']({ path: name, data, directory: 'CACHE' });
  }
}
const video = async p => { const b = await get('videos', p.id); if (!b) throw new Error('This video is missing from the phone.'); return b; };
const linked = place => place === 'Instagram' ? S.meta?.hasInstagram : S.meta?.connected;
async function readMeta() { const a = META_ON && cap?.Publisher ? await cap.Publisher.account().catch(() => null) : null; S.meta = a?.connected ? a : null; }
const seconds = b => new Promise(ok => { const v = document.createElement('video'), u = URL.createObjectURL(b), end = n => { URL.revokeObjectURL(u); ok(n); }; v.preload = 'metadata'; v.onloadedmetadata = () => end(v.duration); v.onerror = () => end(NaN); setTimeout(() => end(NaN), 8000); v.src = u; });
const stopAuto = p => META_ON && cap?.Publisher ? cap.Publisher.cancel({ id: p.id }).catch(() => {}) : null;
// Gives the video and its text to the phone, which posts it at the chosen time.
async function setAuto(p, want) {
  if (!want.length) { await stopAuto(p); return; }
  if (!(await cap.Publisher.ready({ id: p.id })).ready) {
    const b = await video(p), name = 'post-' + fileName(p.id, b.type);
    if (b.size > 300 * 1048576) throw new Error('This video is too big. Use one under 300 MB.');
    if (await seconds(b) < 3) throw new Error('This video is too short. It must be at least 3 seconds.');
    await toCache(b, name);
    await cap.Publisher.convert({ from: name, id: p.id });
  }
  const text = [fullText(p), p.aiVideo && 'Made with AI'].filter(Boolean).join('\n\n');
  await cap.Publisher.schedule({ id: p.id, at: p.at, title: p.title, caption: text, ig: want.includes('Instagram'), fb: want.includes('Facebook') });
}
// Collects what the phone posted while the app was closed.
async function readResults() {
  if (!META_ON || !cap?.Publisher || S.busy) return;
  const { posts } = await cap.Publisher.results(); let any = false;
  for (const [id, r] of Object.entries(posts)) {
    const p = S.posts.find(x => x.id === id);
    if (p) { await put('posts', id, meta.settle(p, r)); await remind(p); any = true; }
    await cap.Publisher.cancel({ id });
  }
  if (any && (cur === 'home' || cur === 'posts')) draw();
}
async function metaBack(url) {
  if (!META_ON || !S.in || !meta.isBack(url)) return;
  const v = await get('kv', 'metaWait'); await del('kv', 'metaWait');
  if (!v) return; // an old link, already used
  go('meta'); await draw();
  try { const list = await meta.finish(url, v); if (list.length > 1) { S.pages = list; await draw(); } else await choosePage(list[0]); } catch (e) { fail(e); }
}
async function choosePage(p) { await cap.Publisher.connect(p); S.pages = null; await readMeta(); toast('Connected to ' + p.pageName); await draw(); }
async function share(p) {
  const b = await video(p), name = fileName(p.id, b.type);
  if (cap?.Share && cap?.Filesystem) {
    await toCache(b, name);
    const { uri } = await cap.Filesystem.getUri({ path: name, directory: 'CACHE' });
    await cap.Share.share({ title: p.title, text: fullText(p), files: [uri] }).catch(e => { if (!/cancel/i.test(e.message)) throw e; });
  } else {
    const u = URL.createObjectURL(b); Object.assign(document.createElement('a'), { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Video saved to downloads');
  }
}
function pickOwn() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*' });
  i.onchange = async () => { const f = i.files[0]; if (!f) return; if (!f.type.startsWith('video/')) return toast('Please choose a video file'); toast('Adding your video'); let id; try { id = await addPost(f, { title: f.name.replace(/\.[^.]+$/, '').slice(0, 80) }); } catch { return toast('Not enough space on the phone for this video'); } go('post-' + id); if (S.always && writer()) { addEventListener('hashchange', () => setTimeout(() => fillDetails(S.posts.find(p => p.id === id)).catch(fail), 50), { once: true }); } };
  i.click();
}
async function make(forceText) {
  const f = S.form, plan = f.mode === 'auto' ? { ...autoPlan(S.keys) } : { script: f.script, video: f.video, voice: f.video === 'text' ? f.voice : 'none' };
  if (forceText) plan.video = 'text';
  if (!S.draft) {
    if (!f.topic.trim()) return fail(new Error('Please type a topic first.'));
    if (!plan.script) return fail(new Error('Please choose who writes the script.'));
    if (plan.script === 'own' && !f.lines.trim()) return fail(new Error('Please write at least one line.'));
  }
  const steps = ['Script', ...(plan.voice === 'eleven' ? ['Voice'] : []), 'Video', 'Final edit']; let at = 0;
  const show = () => { $('#steps').innerHTML = steps.map((s, i) => `<div class="step ${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? ic.tick : i + 1}</i><b style="font-weight:600">${s}</b></div>`).join(''); };
  go('making'); S.busy = true; await draw(); show();
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    const opts = { topic: f.topic.trim(), lang: f.lang, secs: +f.secs, style: f.style, prompt: f.prompt.trim(), art: plan.video === 'text' && !S.photos.length };
    S.draft ??= plan.script === 'own' ? ownScript(opts.topic, f.lines) : await writeScript(plan.script, await getSecret(plan.script), plan.video === 'gemini' ? { ...opts, secs: 10 } : opts);
    at++; show(); let voice;
    if (plan.voice === 'eleven') { voice = await makeVoice(await getSecret('eleven'), S.draft); at++; show(); }
    const blob = plan.video === 'gemini' ? await geminiVideo(await getSecret('gemini'), S.draft, opts) : await textVideo(S.draft, voice, opts.secs, p => { const b = $('#bar'); if (b) b.style.width = p * 100 + '%'; }, S.photos);
    at++; show();
    const id = await addPost(blob, { aiVideo: plan.video === 'gemini', ai: plan.script !== 'own' || plan.video === 'gemini' || plan.voice === 'eleven', form: { ...f }, title: S.draft.title, caption: S.draft.caption, tags: S.draft.hashtags.join(' ') });
    S.draft = null; f.topic = ''; f.lines = ''; f.prompt = ''; S.photos = []; S.busy = false; location.replace('#post-' + id);
  } catch (e) {
    S.busy = false; fail(e);
    $('#after').innerHTML = `${plan.video === 'gemini' && S.draft ? '<button class="btn" data-act="free">Make free text video</button>' : ''}<button class="btn line" data-act="backcreate">Go back</button>`;
  } finally { lock?.release?.(); }
}

async function ytToken(ask) {
  if (!cap?.GoogleAccess) throw new Error('YouTube works only in the Android app.');
  try { return await cap.GoogleAccess.youtube({ ask }); }
  catch (e) { throw new Error(e.code === 'CANCELLED' ? 'You did not allow YouTube access.' : 'Could not connect to Google. Please try again.'); }
}
const forms = {
  async signup(d) { await enter(await auth.signUp(d.name, d.email, d.password, d.again)); },
  async login(d) { await enter(await auth.logIn(d.email, d.password)); },
  async password(d) { await auth.changePassword(d.old, d.password, d.again); toast('Password changed'); go('settings'); },
  async name(d) { const n = d.name.trim(); if (!n) throw new Error('Please type your name.'); await auth.rename(n); S.name = n; toast('Name saved'); go('settings'); },
  async key(d, el) { const id = el.dataset.id, k = d.key.trim(); await checkKey(id, k); await setSecret(id, k); S.keys[id] = true; toast(SERVICES[id].name + ' connected'); go('settings'); },
  async report(d, el) {
    const p = S.posts.find(x => x.id === el.dataset.id), text = [d.why, d.note, 'Title: ' + (p?.title || '')].filter(Boolean).join('\n');
    // Google Forms gives no readable reply, so only a network failure can be detected here.
    try { await fetch(`https://docs.google.com/forms/d/e/${REPORT_FORM_ID}/formResponse`, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [REPORT_FIELD]: text }) }); }
    catch { throw new Error('No internet. Please try again.'); }
    toast('Report sent. Thank you.'); go('post-' + el.dataset.id);
  },
  async edit(d, el) { await saveEdit(); go('sched-' + el.dataset.id); },
  async sched(d, el) {
    await readResults(); // it may have been posted a moment ago
    const p = S.posts.find(x => x.id === el.dataset.id), c = S.sch, [h, min] = d.time.split(':'), at = new Date(c.py, c.pm, c.d, h, min).getTime(), places = PLACES.filter(x => c.places.includes(x));
    if (p.done) { S.tab = 'done'; toast('This video is already posted'); return go('posts'); }
    if (at < Date.now() && at !== p.at) throw new Error('Please choose a time in the future.');
    if (!places.length) throw new Error('Please choose at least one place to post.');
    if (p.yt && at !== p.at) throw new Error('This video is already on YouTube. Change its time in YouTube Studio.');
    if (p.yt && !places.includes('YouTube')) places.push('YouTube');
    const posted = p.posted || [], auto = meta.autoPlaces(places, S.meta, posted);
    if (auto.length && at < Date.now()) throw new Error('Please choose a time in the future.');
    if (S.meta) try { S.busy = true; await setAuto({ ...p, at }, auto); } catch (e) { throw new Error(e.message + ' Nothing was scheduled.'); } finally { S.busy = false; }
    Object.assign(p, { at, places: [...new Set([...posted, ...places])], auto, kids: c.kids, done: false, fail: '' }); await put('posts', p.id, p);
    if (auto.length) await cap.LocalNotifications?.requestPermissions().catch(() => {}); // to say when it is posted
    if (S.yt && places.includes('YouTube') && !p.yt && at > Date.now()) {
      const bar = $('#upbar'); bar.hidden = false; S.busy = true;
      try {
        await remind(p);
        const { token } = await ytToken(true), b = await get('videos', p.id);
        if (!b) throw new Error('This video is missing from the phone.');
        p.yt = await upload(token, b, { ...p, caption: fullText(p) }, n => { bar.firstElementChild.style.width = n * 100 + '%'; }); await put('posts', p.id, p);
      } catch (e) { p.fail = e.message; await put('posts', p.id, p); throw new Error(e.message + ' Your post is saved and we will remind you.'); }
      finally { S.busy = false; bar.hidden = true; }
    }
    const told = await remind(p); await ads.fullScreen();
    toast(told ? 'Scheduled for ' + fmt(at) : 'Saved. Turn on notifications to get reminders.'); S.tab = 'soon'; go('posts');
  },
};
const acts = {
  photos() {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true });
    i.onchange = () => { const all = [...i.files].filter(f => f.type.startsWith('image/')); if (!all.length) return; if (all.length > 10) toast('Using the first 10 photos'); S.photos = all.slice(0, 10); draw(); };
    i.click();
  },
  nophotos() { S.photos = []; draw(); },
  fill: el => fillDetails(S.posts.find(p => p.id === el.dataset.id), $('#about').value.trim()),
  async metaon() {
    if (!cap?.Publisher) throw new Error('This works only in the Android app.');
    const { verifier, url } = await meta.signIn(); await put('kv', 'metaWait', verifier); open(url, '_blank');
  },
  adchoices: () => ads.openChoices(),
  metapage: el => choosePage(S.pages[+el.dataset.i]),
  async metaoff() {
    for (const p of S.posts) if (p.auto?.length) { await stopAuto(p); p.auto = []; await put('posts', p.id, p); await remind(p); }
    await cap.Publisher.disconnect(); await readMeta(); toast('Disconnected. We will remind you instead.'); go('settings');
  },
  async yton() { await ytToken(true); S.yt = true; await put('kv', 'yt', true); toast('YouTube connected'); go('settings'); },
  async ytoff() { S.yt = false; await del('kv', 'yt'); go('settings'); },
  own: pickOwn, make: () => { S.draft = null; return make(); }, free: () => make(true), backcreate: () => { S.draft = null; location.replace('#create'); },
  async logout() { await auth.logOut(); location.hash = 'login'; location.reload(); },
  async remove() { for (const p of S.posts) { await stopAuto(p); await remind({ ...p, done: true }); await clearShared(p.id); } if (META_ON) await cap?.Publisher?.disconnect(); await wipe(); location.hash = 'welcome'; location.reload(); },
  async reset(el) { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to delete everything'; return; } await acts.remove(); },
  async unkey(el) { await delSecret(el.dataset.id); delete S.keys[el.dataset.id]; for (const k of ['script', 'video', 'voice']) if (S.form[k] === el.dataset.id) S.form[k] = { script: '', video: 'text', voice: 'none' }[k]; go('settings'); },
  async share(el) { await saveEdit(); await share(S.posts.find(p => p.id === el.dataset.id)); },
  async again(el) { await saveEdit(); const p = S.posts.find(x => x.id === el.dataset.id); Object.assign(S.form, p.form); for (const [k, no] of [['script', ''], ['video', 'text'], ['voice', 'none']]) if (SERVICES[S.form[k]] && !S.keys[S.form[k]]) S.form[k] = no; go('create'); },
  async done(el) { const p = S.posts.find(x => x.id === el.dataset.id); p.done = true; p.auto = []; await stopAuto(p); await put('posts', p.id, p); await remind(p); S.tab = 'done'; go('posts'); },
  async drop(el) { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to delete'; return; } const p = S.posts.find(x => x.id === el.dataset.id); await stopAuto(p); await remind({ ...p, done: true }); await del('posts', p.id); await del('videos', p.id); await clearShared(p.id); S.posts = S.posts.filter(x => x !== p); go('posts'); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go) go(d.go);
  else if (d.set) { S.form[d.set] = d.v; draw(); }
  else if (d.mode) { S.form.mode = S.form.mode === d.mode ? '' : d.mode; draw(); }
  else if (d.tab) { S.tab = d.tab; draw(); }
  else if (d.place) { const c = S.sch.places, n = c.indexOf(d.place); n < 0 ? c.push(d.place) : c.splice(n, 1); draw(); }
  else if (d.month) { const t = new Date(S.sch.y, S.sch.m + +d.month, 1); S.sch.y = t.getFullYear(); S.sch.m = t.getMonth(); draw(); }
  else if (d.day) { Object.assign(S.sch, { d: +d.day, py: S.sch.y, pm: S.sch.m }); draw(); }
  else if (d.act) try { await acts[d.act](b); } catch (x) { fail(x); }
});
document.addEventListener('input', e => { const k = e.target.dataset.in; if (k) S.form[k] = e.target.value; else if ('time' in e.target.dataset) S.sch.time = e.target.value; else if ('always' in e.target.dataset) { S.always = e.target.checked; put('kv', 'always', S.always); } else if ('kids' in e.target.dataset) S.sch.kids = e.target.checked; else if (e.target.id === 'caption') $('#count').textContent = e.target.value.length + '/2000'; });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('#save, button.btn:not([type=button])'), t = b.textContent, x = f.querySelector('.err'); if (x) x.textContent = '';
  b.disabled = true; b.textContent = 'Please wait';
  try { await forms[f.dataset.form](Object.fromEntries(new FormData(f)), f); } catch (err) { if (x) x.textContent = err.message; else toast(err.message); }
  b.disabled = false; b.textContent = t;
});
addEventListener('hashchange', () => { if (!(S.busy && cur === 'making')) draw(); }); // do not wipe the steps while working
cap?.App?.addListener('backButton', () => { if (S.busy) return; const [k, id] = cur.split('-'); if (k === 'sched' || k === 'report') go('post-' + id); else if (parent[k]) go(parent[k]); else cap.App.exitApp(); });
cap?.LocalNotifications?.addListener('localNotificationActionPerformed', n => go('post-' + n.notification.extra.id));

const me = await auth.account(), old = !me && await get('kv', 'me');
S.acct = !!me; S.in = !!me?.in; S.name = me?.name || old?.name || ''; S.email = me?.email || '';
for (const k of Object.keys(SERVICES)) if (await getSecret(k).catch(() => null)) S.keys[k] = true;
S.always = !!(await get('kv', 'always'));
S.yt = YOUTUBE_ON && !!(await get('kv', 'yt'));
await readMeta();
S.posts = (await all('posts')).sort((a, b) => b.made - a.made);
draw();
if (META_ON && cap?.App) {
  await readResults().catch(() => {});
  cap.App.addListener('appUrlOpen', e => metaBack(e.url));
  cap.App.addListener('appStateChange', e => { if (e.isActive) readResults().catch(() => {}); });
  metaBack((await cap.App.getLaunchUrl())?.url);
}
