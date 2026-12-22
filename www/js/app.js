import * as auth from './auth.js';
import { get, put, del, all, wipe, getSecret, setSecret, delSecret } from './store.js';
import { SERVICES, checkKey, writeScript, ownScript, makeVoice, geminiVideo } from './ai.js';
import { textVideo } from './render.js';
import { GEMINI_VIDEO_USD_PER_SEC, POLICY_URL, REPORT_FORM_ID, REPORT_FIELD, YOUTUBE_ON } from './config.js';
import { upload } from './youtube.js';
import { needsPerson, isDue, fmt, localInput, autoPlan } from './logic.js';

const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cap = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
const PLACES = ['Instagram', 'Facebook', 'YouTube', 'Snapchat'];

const S = { name: '', keys: {}, posts: [], tab: 'soon', auth: {}, urls: [], busy: false,
  form: { topic: '', lang: 'Hindi', secs: 15, style: 'Fun', mode: '', script: '', voice: 'none', video: 'text', lines: '' }, draft: null };

const I = (p, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ic = {
  back: I('<path d="M15 5l-7 7 7 7"/>'), home: I('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'), spark: I('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'),
  film: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 9l5 3-5 3z"/>'), gear: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  up: I('<path d="M12 16V5M7 9l5-5 5 5M5 19h14"/>'), clock: I('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'), tick: I('<path d="M5 12l5 5 9-10"/>', 20),
};
const EYE = `<svg class="eye" viewBox="0 0 270 330" aria-hidden="true"><g fill="none" stroke="#2FA35F" stroke-width="7" stroke-linecap="round"><path d="M135 325C20 270 0 120 60 12M135 325C60 260 30 150 92 4M135 325c115-55 135-205 75-313M135 325c75-65 105-175 43-321"/></g><path d="M135 312C40 250 42 90 135 16c93 74 91 234 0 296z" fill="#1F8A4C"/><path d="M135 288c-70-46-66-164 0-214 66 50 70 168 0 214z" fill="#E3A21A"/><circle cx="135" cy="190" r="52" fill="#1677D2"/><path d="M135 226c-30-16-38-34-32-48 6-13 24-13 32 0 8-13 26-13 32 0 6 14-2 32-32 48z" fill="#0B1E6B"/></svg>`;

const head = (t, to) => `<div class="head"><button class="icon" data-go="${to}" aria-label="Back">${ic.back}</button><h1>${esc(t)}</h1></div>`;
const nav = a => `<nav aria-label="Main">${[['home', 'Home', ic.home], ['create', 'Create', ic.spark], ['posts', 'Posts', ic.film], ['settings', 'Settings', ic.gear]].map(([k, t, i]) => `<button data-go="${k}" ${k === a ? 'aria-current="page"' : ''}>${i}${t}</button>`).join('')}</nav>`;
const chips = (k, xs) => `<div class="chips">${xs.map(([v, t]) => `<button type="button" class="chip" data-set="${k}" data-v="${v}" aria-pressed="${String(S.form[k]) === String(v)}">${t}</button>`).join('')}</div>`;
const opt = (k, v, t, sub, need) => { const lock = need && !S.keys[need]; return `<button type="button" class="opt" ${lock ? `data-go="key-${need}"` : `data-set="${k}" data-v="${v}"`} aria-pressed="${!lock && S.form[k] === v}">${t}<small>${lock ? 'Tap to add key' : sub}</small></button>`; };
const thumb = (p, c = '') => p.thumb ? `<img class="thumb ${c}" src="${p.thumb}" alt="">` : `<div class="thumb ${c}"></div>`;
const state = p => p.yt && !needsPerson(p) && !p.done ? (isDue(p) ? 'YouTube was set to publish this' : fmt(p.at)) : p.done ? 'Posted' : p.at ? (isDue(p) ? 'Time to post' : fmt(p.at)) : 'Not scheduled';

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3200); }
const field = (id, label, attrs, val = '') => `<label for="${id}">${label}<input class="in" id="${id}" name="${id}" value="${esc(val)}" ${attrs}></label>`;
const agree = `<p class="dim small">By continuing you agree to the <a href="${POLICY_URL}terms.html" target="_blank" rel="noopener">Terms</a> and <a href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
const REASONS = ['Sexual or violent', 'Hate or bullying', 'Harmful to children', 'False or cheating', 'Something else'];
const authNote = () => auth.ready ? '' : `<div class="empty"><b>Login is not switched on yet</b><span class="dim">The code email needs a one-time setup. You can test the app without an account.</span></div><button type="button" class="btn line" data-act="guest">Test without account</button>`;

const pages = {
  welcome: () => `<section class="page welcome"><img src="img/logo.webp" alt="Gopal Studio"><h1>Make videos. Post on time.</h1><p class="dim">Type a topic or add your own video, then choose when it goes out.</p><div class="end two" style="grid-template-columns:1fr">${auth.ready ? '<button class="btn" data-go="signup">Create account</button><button class="btn line" data-go="login">Log in</button>' : '<button class="btn" data-act="guest">Get started</button>'}${agree}</div></section>`,
  signup: () => `<section class="page">${head('Create account', 'welcome')}<form data-form="signup">${field('name', 'Your name', 'required maxlength="40" autocomplete="name"', S.auth.name)}${field('email', 'Gmail', 'type="email" required autocomplete="email" inputmode="email"', S.auth.email)}${field('password', 'Make a password', 'type="password" required minlength="8" autocomplete="new-password"')}<p class="dim small">At least 8 characters. Do not use your Gmail password.</p><p class="err" role="alert"></p><button class="btn" ${auth.ready ? '' : 'disabled'}>Send code</button></form>${authNote()}</section>`,
  login: () => `<section class="page">${head('Log in', 'welcome')}<form data-form="login">${field('email', 'Gmail', 'type="email" required autocomplete="email" inputmode="email"', S.auth.email)}${field('password', 'Password', 'type="password" required autocomplete="current-password"')}<p class="err" role="alert"></p><button class="btn" ${auth.ready ? '' : 'disabled'}>Log in</button></form>${auth.ready ? '<button class="link" data-go="forgot">Forgot password?</button>' : authNote()}</section>`,
  forgot: () => `<section class="page">${head('Forgot password', 'login')}<p class="dim">We will email you a code.</p><form data-form="forgot">${field('email', 'Gmail', 'type="email" required autocomplete="email"', S.auth.email)}<p class="err" role="alert"></p><button class="btn">Send code</button></form></section>`,
  code: () => `<section class="page">${head('Enter the code', S.auth.kind === 'recovery' ? 'forgot' : 'signup')}<p class="dim">We sent a code to ${esc(S.auth.email)}. Check spam too.</p><form data-form="code"><label for="code">Code<input class="in code" id="code" name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6,8}" maxlength="8"></label>${S.auth.kind === 'recovery' ? field('password', 'New password', 'type="password" required minlength="8" autocomplete="new-password"') : ''}<p class="err" role="alert"></p><button class="btn">Verify</button></form><button class="link" data-act="resend">Send a new code</button></section>`,
  name: () => `<section class="page">${head('What is your name?', 'welcome')}<p class="dim">We will use it to greet you.</p><form data-form="name">${field('name', 'Your name', 'required maxlength="40" autocomplete="name"', S.name)}<button class="btn">Continue</button></form></section>`,

  home() {
    const next = S.posts.filter(p => p.at && !p.done).sort((a, b) => a.at - b.at)[0];
    return `<section class="page tabs"><div class="hero">${EYE}<p class="hi">Namaste, ${esc(S.name)}</p><h1>What will you post today?</h1><div class="acts"><button class="btn" data-go="create">${ic.spark}Create video</button><button class="btn alt" data-act="own">${ic.up}Add mine</button></div></div>
    ${next ? `<button class="next" data-go="post-${next.id}">${ic.clock}<span class="t"><span class="small">${isDue(next) ? 'Time to post' : 'Next post'}</span><b>${esc(next.title)}</b><span class="small">${fmt(next.at)}</span></span></button>` : ''}
    <div><h2>Your videos</h2></div>${S.posts.length ? `<div class="reel">${S.posts.slice(0, 12).map(p => `<button data-go="post-${p.id}">${thumb(p)}<span>${esc(p.title)}</span></button>`).join('')}</div>` : `<div class="empty"><b>No videos yet</b><span class="dim">Create one from a topic, or add one you made in Flow, Canva or any other app.</span></div>`}</section>${nav('home')}`;
  },
  create() {
    const f = S.form, m = f.mode, plan = autoPlan(S.keys), video = m === 'auto' ? plan?.video : f.video, usd = video === 'gemini' ? (10 * GEMINI_VIDEO_USD_PER_SEC).toFixed(2) : 0;
    const who = { gemini: 'Gemini', claude: 'Claude', eleven: 'ElevenLabs', text: 'Moving text (free)', none: 'No voice' };
    const used = m === 'auto' ? plan && [plan.script, plan.video, plan.voice] : m === 'pick' ? [f.script, f.video, f.video === 'text' && f.voice] : null, sent = [...new Set(used || [])].filter(k => SERVICES[k]).map(k => SERVICES[k].name);
    return `<section class="page tabs"><h1>Create video</h1><div class="big"><label for="topic">Your topic</label><textarea id="topic" data-in="topic" rows="3" maxlength="400" placeholder="How to make masala chai at home">${esc(f.topic)}</textarea></div>
    <div><h2>Length</h2>${chips('secs', [[15, '15 sec'], [30, '30 sec'], [60, '60 sec']])}</div>
    <div class="two"><label for="lang">Language<select class="in" id="lang" data-in="lang">${['Hindi', 'English', 'Hinglish', 'Gujarati', 'Marathi', 'Bengali', 'Tamil', 'Telugu'].map(x => `<option ${x === f.lang ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label for="style">Style<select class="in" id="style" data-in="style">${['Fun', 'Calm', 'Teaching', 'Devotional', 'Business', 'Story'].map(x => `<option ${x === f.style ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
    <div style="display:flex;flex-direction:column;gap:12px"><h2>Who makes it?</h2>
    <div class="mode ${m === 'pick' ? 'on' : m ? 'off' : ''}"><button type="button" data-mode="pick" aria-pressed="${m === 'pick'}" ${m === 'auto' ? 'disabled' : ''}><span class="t"><b>I will choose the apps</b><span class="dim small">Pick one for each step</span></span><span class="sw"></span></button>
    ${m === 'pick' ? `<div class="body"><div><h3 class="small">Script</h3><div class="opts">${opt('script', 'gemini', 'Gemini', 'Writes it', 'gemini')}${opt('script', 'claude', 'Claude', 'Writes it', 'claude')}${opt('script', 'own', 'Myself', 'Free')}</div></div>
      ${f.script === 'own' ? `<label for="lines">Your lines, one per scene<textarea class="in" id="lines" data-in="lines" rows="4">${esc(f.lines)}</textarea></label>` : ''}
      <div><h3 class="small">Video</h3><div class="opts">${opt('video', 'text', 'Moving text', 'Free')}${opt('video', 'gemini', 'Gemini video', 'Paid, about 10 sec', 'gemini')}</div></div>
      ${f.video === 'text' ? `<div><h3 class="small">Voice</h3><div class="opts">${opt('voice', 'none', 'No voice', 'Free')}${opt('voice', 'eleven', 'ElevenLabs', 'Your account', 'eleven')}</div></div>` : '<p class="dim small">Gemini adds its own sound.</p>'}</div>` : ''}</div>
    <div class="mode ${m === 'auto' ? 'on' : m ? 'off' : ''}"><button type="button" data-mode="auto" aria-pressed="${m === 'auto'}" ${m === 'pick' ? 'disabled' : ''}><span class="t"><b>Auto</b><span class="dim small">The app picks from the keys you added</span></span><span class="sw"></span></button>
    ${m === 'auto' ? `<div class="body">${plan ? `<p>Script: ${who[plan.script]}<br>Video: ${who[plan.video]}${plan.video === 'text' ? `<br>Voice: ${who[plan.voice]}` : ''}</p>` : '<p>Auto needs a Gemini or Claude key.</p><button type="button" class="btn sm line" data-go="settings">Add a key</button>'}</div>` : ''}</div>
    ${m ? `<p class="dim small">Turn this off to use the other one.</p>` : ''}</div>
    ${sent.length ? `<p class="dim small">Your topic and script will be sent to ${sent.join(' and ')}.</p>` : ''}${usd ? `<p>Gemini will charge your account about $${usd} for this video.</p>` : ''}<p class="err" role="alert"></p><button class="btn" data-act="make" ${!m || (m === 'auto' && !plan) ? 'disabled' : ''}>${ic.spark}Make video</button></section>${nav('create')}`;
  },
  making: () => `<section class="page"><h1>Making your video</h1><div id="steps" style="display:flex;flex-direction:column;gap:18px"></div><div class="bar"><div id="bar"></div></div><p class="dim">Keep the app open until this finishes.</p><p class="err" role="alert"></p><div class="end" id="after"></div></section>`,
  posts() {
    const T = { soon: ['Scheduled', p => p.at && !p.done], draft: ['Not set', p => !p.at && !p.done], done: ['Posted', p => p.done] }, list = S.posts.filter(T[S.tab][1]);
    return `<section class="page tabs"><h1>My posts</h1><div class="chips" style="margin:0">${Object.entries(T).map(([k, [t]]) => `<button class="chip" data-tab="${k}" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</div><div>${list.map(p => `<button class="row" style="width:100%;text-align:left" data-go="post-${p.id}">${thumb(p, 's')}<span class="t"><b>${esc(p.title)}</b><span class="dim small">${state(p)}${p.places?.length ? '<br>' + esc(p.places.join(', ')) : ''}</span></span></button>`).join('') || '<div class="empty"><b>Nothing here</b><span class="dim">Videos will show here once you add them.</span></div>'}</div></section>${nav('posts')}`;
  },
  settings: () => `<section class="page tabs"><h1>Settings</h1><div><h2>AI apps</h2>${Object.entries(SERVICES).map(([k, s]) => `<div class="row"><span class="mark">${s.name[0]}</span><span class="t"><b>${s.name}</b><span class="dim small">${s.does}</span></span><button class="btn sm ${S.keys[k] ? 'line' : ''}" data-go="key-${k}">${S.keys[k] ? 'Connected' : 'Add key'}</button></div>`).join('')}</div>
    <div><h2>Post to</h2><p class="dim small">${YOUTUBE_ON ? 'YouTube can post by itself once connected. For the others,' : 'At the time you choose,'} the app reminds you and you share the video with one tap.</p>${PLACES.map(p => `<div class="row"><span class="mark b">${p[0]}</span><b class="t">${p}</b>${p === 'YouTube' && YOUTUBE_ON ? `<button class="btn sm ${S.yt ? 'line' : ''}" data-go="youtube">${S.yt ? 'Connected' : 'Connect'}</button>` : '<span class="dim small">Reminder</span>'}</div>`).join('')}</div>
    <div><h2>About</h2><div class="row"><a class="t" href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a></div><div class="row"><a class="t" href="${POLICY_URL}terms.html" target="_blank" rel="noopener">Terms</a></div></div>
    <div><h2>${S.guest ? 'You' : 'Account'}</h2><div class="row"><span class="t"><b>${esc(S.name)}</b><span class="dim small">${esc(S.auth.email || 'Saved only on this phone')}</span></span><button class="btn sm line" data-go="name">Edit name</button></div>${S.guest ? '' : '<button class="btn line" data-act="logout">Log out</button>'}<button class="link" style="color:var(--bad)" data-go="remove">${S.guest ? 'Delete everything on this phone' : 'Delete account'}</button></div></section>${nav('settings')}`,
  report: id => `<section class="page">${head('Report AI content', 'post-' + id)}<p class="dim">What is wrong with this video?</p>${REPORT_FORM_ID ? '' : '<div class="empty"><b>Reports are not switched on yet</b><span class="dim">This is a test version of the app.</span></div>'}<form data-form="report" data-id="${id}"><div class="opts" style="margin:0">${REASONS.map((r, i) => `<label class="opt" style="width:100%;display:flex;gap:12px;align-items:center"><input type="radio" name="why" value="${r}" required ${i ? '' : 'checked'}>${r}</label>`).join('')}</div><label for="note">Tell us more (optional)<textarea class="in" id="note" name="note" rows="3" maxlength="500"></textarea></label><p class="dim small">We receive your reason, your note and the video title. The video itself stays on your phone.</p><p class="err" role="alert"></p><button class="btn" ${REPORT_FORM_ID ? '' : 'disabled'}>Send report</button></form></section>`,
  remove: () => `<section class="page">${head(S.guest ? 'Delete everything?' : 'Delete account?', 'settings')}<p>Your videos, posts and keys on this phone will be deleted.${S.guest ? '' : ' Your account will be deleted too, and you will need to sign up again.'} This cannot be undone.</p><p class="err" role="alert"></p><button class="btn" data-act="remove">Yes, delete</button><button class="btn line" data-go="settings">Keep it</button></section>`,
  youtube: () => `<section class="page">${head('YouTube', 'settings')}<p>Gopal Studio uses YouTube API Services to upload the videos you schedule. It cannot see your other videos, comments or password.</p><p class="dim">By connecting you agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms</a>, the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a> and our <a href="${POLICY_URL}privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p><p class="err" role="alert"></p>${S.yt ? `<button class="btn line" data-act="ytoff">Disconnect</button><p class="dim small">To remove access fully, also remove Gopal Studio at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">your Google permissions page</a>.</p>` : '<button class="btn" data-act="yton">Connect YouTube</button>'}</section>`,
  key(id) {
    const s = SERVICES[id];
    return `<section class="page">${head(s.name, 'settings')}<p class="dim">Use your own ${s.name} account. ${s.name} bills you directly.</p>${[`Open the ${s.name} key page and sign in`, 'Create a key and copy it', 'Come back here and paste it'].map((t, i) => `<div class="step"><i>${i + 1}</i><span>${t}</span></div>`).join('')}<a class="btn line" href="${s.url}" target="_blank" rel="noopener">Open ${s.name}</a><form data-form="key" data-id="${id}">${field('key', S.keys[id] ? 'Replace your key' : 'Your key', 'type="password" required autocomplete="off" placeholder="Paste key here"')}<p class="dim small">Your key is saved encrypted on this phone and sent only to ${s.name}.</p><p class="err" role="alert"></p><button class="btn">Check and save</button></form>${S.keys[id] ? `<button class="link" data-act="unkey" data-id="${id}">Remove key</button>` : ''}</section>`;
  },
  post(id) {
    const p = S.posts.find(x => x.id === id); if (!p) return pages.posts();
    return `<section class="page">${head('Your video', 'posts')}<video class="view" controls playsinline preload="metadata" ${p.thumb ? `poster="${p.thumb}"` : ''} id="view"></video><form data-form="post" data-id="${id}">${field('title', 'Title', 'maxlength="100" required', p.title)}<label for="caption">Caption<textarea class="in" id="caption" name="caption" rows="3" maxlength="2200">${esc(p.caption)}</textarea></label>${field('at', 'Date and time', 'type="datetime-local"', p.at ? localInput(p.at) : '')}<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:15px">Post to</legend><div class="two" style="margin-top:8px">${PLACES.map(x => `<button type="button" class="chip" data-place aria-pressed="${!!p.places?.includes(x)}">${x}</button>`).join('')}</div></fieldset>${p.ai ? '<p class="dim small">Made with AI. Turn on the AI label when you post, if the app asks.</p>' : ''}<label id="kids" class="opt" style="width:100%;display:${S.yt && p.places?.includes('YouTube') ? 'flex' : 'none'};gap:12px;align-items:center"><input type="checkbox" name="kids" ${p.kids ? 'checked' : ''}>This video is made for children</label>${p.yt ? '<p>This video is already on YouTube and will publish by itself. To change its time or title there, use YouTube Studio.</p>' : ''}<p class="dim small">${S.yt ? 'YouTube posts by itself. For the others we' : 'We'} remind you at this time. Then tap Share now to post.</p><div class="bar" id="upbar" hidden><div></div></div><p class="err" role="alert"></p><button class="btn">${p.at ? 'Save changes' : 'Schedule'}</button></form><button class="btn line" data-act="share" data-id="${id}">Share now</button>${p.done ? '' : `<button class="link" data-act="done" data-id="${id}">I have posted it</button>`}${p.ai ? `<button class="link" data-go="report-${id}">Report AI content</button>` : ''}<button class="link" style="color:var(--bad)" data-act="drop" data-id="${id}">Delete video</button></section>`;
  },
};

let cur = '';
const parent = { signup: 'welcome', login: 'welcome', forgot: 'login', code: 'signup', name: 'settings', remove: 'settings', key: 'settings', post: 'posts', report: 'posts', youtube: 'settings', create: 'home', posts: 'home', settings: 'home' };
function go(to) { if (S.busy) return; if (location.hash === '#' + to) draw(); else location.hash = to; }
async function draw() {
  let r = location.hash.slice(1) || 'home';
  if (!S.in && !['welcome', 'signup', 'login', 'forgot', 'code', 'name'].includes(r)) r = 'welcome';
  if (S.in && !S.name) r = 'name';
  if (S.in && ['welcome', 'signup', 'login', 'forgot', 'code'].includes(r)) r = 'home';
  if (r === 'code' && !S.auth.email) r = 'signup';
  if (r === 'making' && !S.busy) r = 'create';
  const [, k, a] = r.match(/^(\w+)(?:-(.+))?$/) || [], keep = r === cur ? scrollY : 0;
  S.urls.forEach(URL.revokeObjectURL); S.urls = [];
  app.innerHTML = (Object.hasOwn(pages, k) && (k !== 'key' || Object.hasOwn(SERVICES, a)) ? pages[k] : pages.home).call(pages, a);
  cur = r; scrollTo(0, keep);
  if (k === 'post') { const b = await get('videos', a), v = $('#view'); if (b && v) { const u = URL.createObjectURL(b); S.urls.push(u); v.src = u; } }
}
const fail = e => { const x = $('.err'); if (x) { x.textContent = e.message || 'Something went wrong.'; x.scrollIntoView({ block: 'center' }); } else toast(e.message); };
async function enter(name, email) { S.in = true; S.name = name || S.name; S.auth.email = email || ''; await put('kv', 'me', { name: S.name, email, guest: S.guest }); go('home'); }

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
async function share(p) {
  const b = await get('videos', p.id); if (!b) throw new Error('This video is missing from the phone.');
  const name = fileName(p.id, b.type);
  if (cap?.Share && cap?.Filesystem) {
    const size = 3 * 256 * 1024;
    for (let i = 0; i < b.size; i += size) {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b.slice(i, i + size)); });
      await cap.Filesystem[i ? 'appendFile' : 'writeFile']({ path: name, data, directory: 'CACHE' });
    }
    const { uri } = await cap.Filesystem.getUri({ path: name, directory: 'CACHE' });
    await cap.Share.share({ title: p.title, text: p.caption, files: [uri] }).catch(e => { if (!/cancel/i.test(e.message)) throw e; });
  } else {
    const u = URL.createObjectURL(b); Object.assign(document.createElement('a'), { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Video saved to downloads');
  }
}
function pickOwn() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*' });
  i.onchange = async () => { const f = i.files[0]; if (!f) return; if (!f.type.startsWith('video/')) return toast('Please choose a video file'); toast('Adding your video'); try { go('post-' + await addPost(f, { title: f.name.replace(/\.[^.]+$/, '').slice(0, 80) })); } catch { toast('Not enough space on the phone for this video'); } };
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
  const steps = ['Script', ...(plan.voice === 'eleven' ? ['Voice'] : []), 'Video']; let at = 0;
  const show = () => { $('#steps').innerHTML = steps.map((s, i) => `<div class="step ${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? ic.tick : i + 1}</i><b style="font-weight:600">${s}</b></div>`).join(''); };
  go('making'); S.busy = true; await draw(); show();
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    const opts = { topic: f.topic.trim(), lang: f.lang, secs: +f.secs, style: f.style };
    S.draft ??= plan.script === 'own' ? ownScript(opts.topic, f.lines) : await writeScript(plan.script, await getSecret(plan.script), plan.video === 'gemini' ? { ...opts, secs: 10 } : opts);
    at++; show(); let voice;
    if (plan.voice === 'eleven') { voice = await makeVoice(await getSecret('eleven'), S.draft); at++; show(); }
    const blob = plan.video === 'gemini' ? await geminiVideo(await getSecret('gemini'), S.draft, opts) : await textVideo(S.draft, voice, opts.secs, p => { const b = $('#bar'); if (b) b.style.width = p * 100 + '%'; });
    at++; show();
    const id = await addPost(blob, { aiVideo: plan.video === 'gemini', ai: plan.script !== 'own' || plan.video === 'gemini' || plan.voice === 'eleven', title: S.draft.title, caption: [S.draft.caption, S.draft.hashtags.join(' ')].filter(Boolean).join('\n\n') });
    S.draft = null; f.topic = ''; f.lines = ''; S.busy = false; location.replace('#post-' + id);
  } catch (e) {
    S.busy = false; fail(e);
    $('#after').innerHTML = `${plan.video === 'gemini' && S.draft ? '<button class="btn" data-act="free">Make free text video</button><br>' : ''}<button class="btn line" data-act="backcreate">Go back</button>`;
  } finally { lock?.release?.(); }
}

async function ytToken(ask) {
  if (!cap?.GoogleAccess) throw new Error('YouTube works only in the Android app.');
  try { return await cap.GoogleAccess.youtube({ ask }); }
  catch (e) { throw new Error(e.code === 'CANCELLED' ? 'You did not allow YouTube access.' : 'Could not connect to Google. Please try again.'); }
}
const forms = {
  async signup(d) { S.auth = { name: d.name.trim(), email: d.email.trim(), kind: 'signup' }; if (await auth.signUp(S.auth.name, S.auth.email, d.password) === 'done') await enter(S.auth.name, S.auth.email); else go('code'); },
  async login(d) { S.auth = { email: d.email.trim(), kind: 'signup' }; try { const u = await auth.logIn(S.auth.email, d.password); await enter(u.user_metadata?.name, S.auth.email); } catch (e) { if (e.code !== 'email_not_confirmed') throw e; await auth.resend(S.auth.email).catch(() => {}); go('code'); } },
  async forgot(d) { S.auth = { email: d.email.trim(), kind: 'recovery' }; await auth.forgot(S.auth.email); go('code'); },
  async code(d) { const u = S.auth.verified ||= await auth.verify(S.auth.email, d.code, S.auth.kind); if (S.auth.kind === 'recovery') await auth.newPassword(d.password); await enter(u.user_metadata?.name || S.auth.name, S.auth.email); },
  async name(d) { S.name = d.name.trim(); if (!S.name) throw new Error('Please type your name.'); await enter(S.name, S.auth.email); },
  async key(d, el) { const id = el.dataset.id, k = d.key.trim(); await checkKey(id, k); await setSecret(id, k); S.keys[id] = true; toast(SERVICES[id].name + ' connected'); go('settings'); },
  async report(d, el) {
    const p = S.posts.find(x => x.id === el.dataset.id), text = [d.why, d.note, 'Title: ' + (p?.title || '')].filter(Boolean).join('\n');
    // Google Forms gives no readable reply, so only a network failure can be detected here.
    try { await fetch(`https://docs.google.com/forms/d/e/${REPORT_FORM_ID}/formResponse`, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [REPORT_FIELD]: text }) }); }
    catch { throw new Error('No internet. Please try again.'); }
    toast('Report sent. Thank you.'); go('post-' + el.dataset.id);
  },
  async post(d, el) {
    const p = S.posts.find(x => x.id === el.dataset.id), at = d.at ? new Date(d.at).getTime() : 0;
    const places = [...el.querySelectorAll('[data-place][aria-pressed=true]')].map(b => b.textContent);
    if (!at) throw new Error('Please choose a date and time.');
    if (at < Date.now() && at !== p.at) throw new Error('Please choose a time in the future.');
    if (!places.length) throw new Error('Please choose at least one place to post.');
    if (p.yt && at !== p.at) throw new Error('This video is already on YouTube. Change its time in YouTube Studio.');
    if (p.yt && !places.includes('YouTube')) places.push('YouTube');
    Object.assign(p, { title: d.title.trim(), caption: d.caption, at, places, kids: !!d.kids, done: false }); await put('posts', p.id, p);
    if (S.yt && places.includes('YouTube') && !p.yt && at > Date.now()) {
      const bar = $('#upbar'); bar.hidden = false; S.busy = true;
      try {
        await remind(p);
        const { token } = await ytToken(true), b = await get('videos', p.id);
        if (!b) throw new Error('This video is missing from the phone.');
        p.yt = await upload(token, b, p, n => { bar.firstElementChild.style.width = n * 100 + '%'; }); await put('posts', p.id, p);
      } catch (e) { throw new Error(e.message + ' Your post is saved and we will remind you.'); }
      finally { S.busy = false; bar.hidden = true; }
    }
    toast(await remind(p) ? 'Scheduled for ' + fmt(at) : 'Saved. Turn on notifications to get reminders.'); S.tab = 'soon'; go('posts');
  },
};
const acts = {
  async yton() { await ytToken(true); S.yt = true; await put('kv', 'yt', true); toast('YouTube connected'); go('settings'); },
  async ytoff() { S.yt = false; await del('kv', 'yt'); go('settings'); },
  own: pickOwn, make: () => { S.draft = null; return make(); }, free: () => make(true), backcreate: () => { S.draft = null; location.replace('#create'); },
  guest() { S.guest = true; S.auth = {}; S.in = true; go('name'); draw(); },
  async resend() { await (S.auth.kind === 'recovery' ? auth.forgot : auth.resend)(S.auth.email); toast('New code sent'); },
  async logout() { await auth.logOut(); await del('kv', 'me'); location.hash = 'welcome'; location.reload(); },
  async remove() { if (!S.guest) await auth.deleteAccount(); for (const p of S.posts) { await remind({ ...p, done: true }); await clearShared(p.id); } await wipe(); location.hash = 'welcome'; location.reload(); },
  async unkey(el) { await delSecret(el.dataset.id); delete S.keys[el.dataset.id]; for (const k of ['script', 'video', 'voice']) if (S.form[k] === el.dataset.id) S.form[k] = { script: '', video: 'text', voice: 'none' }[k]; go('settings'); },
  share: el => share(S.posts.find(p => p.id === el.dataset.id)),
  async done(el) { const p = S.posts.find(x => x.id === el.dataset.id); p.done = true; await put('posts', p.id, p); await remind(p); S.tab = 'done'; go('posts'); },
  async drop(el) { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to delete'; return; } const p = S.posts.find(x => x.id === el.dataset.id); await remind({ ...p, done: true }); await del('posts', p.id); await del('videos', p.id); await clearShared(p.id); S.posts = S.posts.filter(x => x !== p); go('posts'); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go) go(d.go);
  else if (d.set) { S.form[d.set] = d.v; draw(); }
  else if (d.mode) { S.form.mode = S.form.mode === d.mode ? '' : d.mode; draw(); }
  else if (d.tab) { S.tab = d.tab; draw(); }
  else if ('place' in d) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); if (S.yt && b.textContent === 'YouTube') $('#kids').style.display = b.getAttribute('aria-pressed') === 'true' ? 'flex' : 'none'; }
  else if (d.act) try { await acts[d.act](b); } catch (x) { fail(x); }
});
document.addEventListener('input', e => { const k = e.target.dataset.in; if (k) S.form[k] = e.target.value; });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button.btn'), t = b.textContent, x = f.querySelector('.err'); if (x) x.textContent = '';
  b.disabled = true; b.textContent = 'Please wait';
  try { await forms[f.dataset.form](Object.fromEntries(new FormData(f)), f); } catch (err) { if (x) x.textContent = err.message; else toast(err.message); }
  b.disabled = false; b.textContent = t;
});
addEventListener('hashchange', draw);
cap?.App?.addListener('backButton', () => { if (S.busy) return; const k = cur.split('-')[0]; if (parent[k]) go(parent[k]); else cap.App.exitApp(); });
cap?.LocalNotifications?.addListener('localNotificationActionPerformed', n => go('post-' + n.notification.extra.id));

const me = await get('kv', 'me');
S.name = me?.name || ''; S.guest = !!me?.guest; S.auth.email = me?.email || '';
S.in = !!me && (S.guest ? !auth.ready : await auth.signedIn());
for (const k of Object.keys(SERVICES)) if (await getSecret(k).catch(() => null)) S.keys[k] = true;
S.yt = YOUTUBE_ON && !!(await get('kv', 'yt'));
S.posts = (await all('posts')).sort((a, b) => b.made - a.made);
draw();
