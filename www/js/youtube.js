// Uploads now as private with a publish time; YouTube makes it public itself, so the phone can be off.
const API = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
const clean = (s, max) => { let t = String(s || '').replace(/[<>]/g, '').trim(); while (new TextEncoder().encode(t).length > max) t = [...t].slice(0, -1).join(''); return t; };

export function details(p) {
  return {
    snippet: { title: [...clean(p.title, 400)].slice(0, 100).join('') || 'My video', description: clean(p.caption, 5000), categoryId: '22' },
    status: { privacyStatus: 'private', publishAt: new Date(p.at).toISOString(), selfDeclaredMadeForKids: !!p.kids, containsSyntheticMedia: !!p.aiVideo },
  };
}
const explain = (status, reason) => {
  if (status === 401) return 'YouTube access has ended. Please connect YouTube again in Settings.';
  if (reason === 'youtubeSignupRequired') return 'This Google account has no YouTube channel. Create a channel first.';
  if (reason === 'uploadLimitExceeded') return 'YouTube upload limit reached for today. Try again tomorrow.';
  if (/quota|rateLimit/i.test(reason)) return 'Too many uploads today from the app. Try again tomorrow.';
  if (reason === 'invalidPublishAt') return 'YouTube did not accept this time. Choose a later time.';
  return 'YouTube did not accept the video. Please try again.';
};
export async function upload(token, blob, p, onProgress = () => {}) {
  let r;
  try {
    r = await fetch(API, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'video/mp4' }, body: JSON.stringify(details(p)) });
  } catch { throw new Error('No internet. The video was not uploaded.'); }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(explain(r.status, j.error?.errors?.[0]?.reason || '')); }
  const to = r.headers.get('Location');
  if (!to || new URL(to).hostname.split('.').slice(-2).join('.') !== 'googleapis.com') throw new Error(explain(0, ''));
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('PUT', to); x.setRequestHeader('Content-Type', blob.type || 'video/mp4');
    x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 && j.id ? ok(j.id) : no(new Error(explain(x.status, j.error?.errors?.[0]?.reason || ''))); };
    x.onerror = () => no(new Error('The internet stopped during upload. Check YouTube Studio before trying again.'));
    x.send(blob);
  });
}
