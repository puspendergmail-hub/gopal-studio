// Free video: draws the script as moving text and records it on the phone.
const W = 720, H = 1280, FPS = 30;
const LOOKS = [['#28268F', '#FF8A00', '#FFFFFF'], ['#FFE3B8', '#28268F', '#1D1B52'], ['#0E5A3A', '#FF8A00', '#FFFFFF'], ['#E9E8FB', '#FF8A00', '#1D1B52']];

export function wrap(ctx, text, max) {
  const out = []; let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? line + ' ' + w : w;
    if (line && ctx.measureText(t).width > max) { out.push(line); line = w; } else line = t;
  }
  return line ? [...out, line] : out;
}
// Scene lengths follow how much is said in each.
export function timings(scenes, total) {
  const w = scenes.map(s => Math.max(12, s.say.length)), sum = w.reduce((a, b) => a + b, 0);
  let t = 0;
  return w.map(x => { const d = total * x / sum, s = { start: t, dur: d }; t += d; return s; });
}
function feather(ctx, x, y, r, turn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
  for (const [k, c, dy] of [[1, '#1F8A4C', 0], [.7, '#E3A21A', .1], [.46, '#1677D2', .18], [.26, '#0B1E6B', .24]]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, dy * r, r * k * .72, r * k, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}
// AI drawings are untrusted: keep plain shapes only, and show them as an image, where nothing can run.
const SHAPES = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line']);
const ATTRS = new Set('d x y x1 y1 x2 y2 cx cy r rx ry width height points fill stroke stroke-width stroke-linecap stroke-linejoin fill-rule opacity fill-opacity stroke-opacity transform'.split(' '));
export function cleanArt(text) {
  const from = new DOMParser().parseFromString(text.includes('xmlns=') ? text : text.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'), 'image/svg+xml');
  if (from.querySelector('parsererror') || from.documentElement.localName !== 'svg') return null;
  const NS = 'http://www.w3.org/2000/svg'; let n = 0;
  const copy = el => {
    if (!SHAPES.has(el.localName) || ++n > 400) return null;
    const to = document.createElementNS(NS, el.localName);
    for (const a of el.attributes) if (ATTRS.has(a.name) && !/url|javascript|&/i.test(a.value)) to.setAttribute(a.name, a.value);
    for (const c of el.children) { const k = copy(c); if (k) to.append(k); }
    return to;
  };
  const svg = copy(from.documentElement); if (!svg || n < 3) return null;
  svg.setAttribute('viewBox', '0 0 400 400'); svg.setAttribute('width', '800'); svg.setAttribute('height', '800');
  return new XMLSerializer().serializeToString(svg);
}
async function artImage(text) {
  const clean = text && cleanArt(text); if (!clean) return null;
  const u = URL.createObjectURL(new Blob([clean], { type: 'image/svg+xml' })), im = new Image();
  try { im.src = u; await im.decode(); return im; } catch { return null; } finally { URL.revokeObjectURL(u); }
}
export function pickType() {
  return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
}
export async function textVideo(script, voice, secs, onProgress = () => {}, photos = []) {
  const pics = (await Promise.all(photos.map(p => createImageBitmap(p).catch(() => null)))).filter(Boolean);
  const arts = pics.length ? [] : await Promise.all(script.scenes.map(s => artImage(s.art)));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const stream = canvas.captureStream(FPS);
  let audio, src;
  if (voice) {
    audio = new AudioContext();
    const buf = await audio.decodeAudioData(voice.slice(0));
    secs = buf.duration + .6;
    src = audio.createBufferSource(); src.buffer = buf;
    const out = audio.createMediaStreamDestination(); src.connect(out);
    stream.addTrack(out.stream.getAudioTracks()[0]);
    await audio.resume();
  }
  const plan = timings(script.scenes, secs);
  const ease = k => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
  // Words appear one after another. Returns the block height so callers can place it.
  const words = (text, y, max, big, fg, hi, t, len, anchor) => {
    let size = big, lines;
    do { ctx.font = `700 ${size}px Poppins, "Noto Sans Devanagari", system-ui, sans-serif`; lines = wrap(ctx, text, W - 112); size -= 5; }
    while (size > 36 && (lines.length * (size + 5) * 1.3 > max || lines.some(l => ctx.measureText(l).width > W - 112)));
    const lh = (size + 5) * 1.3, h = lines.length * lh, top = anchor === 'bottom' ? y - h : anchor === 'middle' ? y - h / 2 : y, all = text.split(/\s+/).length, step = Math.min(.22, len * .45 / all);
    ctx.textBaseline = 'middle'; ctx.fillStyle = hi; ctx.fillRect(56, top - 34, 120 * ease(t / .5), 12);
    let n = 0; ctx.fillStyle = fg;
    lines.forEach((l, i) => { let x = 56; for (const w of l.split(' ')) { const k = ease((t - .15 - n++ * step) / .35); ctx.globalAlpha = k; ctx.fillText(w, x, top + lh * (i + .5) + (1 - k) * 36); x += ctx.measureText(w + ' ').width; } });
    ctx.globalAlpha = 1;
  };
  const scene = (i, t) => {
    const { dur } = plan[i], [bg, hi, fg] = LOOKS[i % LOOKS.length], s = script.scenes[i], pic = pics[i % (pics.length || 1)], art = arts[i];
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (pic) {
      const z = 1.04 + .12 * (i % 2 ? 1 - t / dur : t / dur), k = Math.max(W / pic.width, H / pic.height) * z, w = pic.width * k, h = pic.height * k;
      ctx.drawImage(pic, (W - w) / 2, (H - h) / 2, w, h);
      const g = ctx.createLinearGradient(0, 560, 0, H); g.addColorStop(0, '#0000'); g.addColorStop(.55, '#000b'); g.addColorStop(1, '#000d'); ctx.fillStyle = g; ctx.fillRect(0, 560, W, H - 560);
      words(s.show, H - 130, 460, 84, '#FFFFFF', '#FF8A00', t, dur, 'bottom');
    } else if (art) {
      const e = ease(t / .6), pop = .8 + .2 * e + .06 * Math.sin(Math.min(1, t / .6) * Math.PI), r = 292;
      ctx.fillStyle = hi; ctx.globalAlpha = .22; ctx.beginPath(); ctx.arc(W / 2, 440, r * e, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(W / 2, 440 + Math.sin(t * 1.9) * 12); ctx.rotate(Math.sin(t * 1.3) * .03); ctx.scale(pop, pop); ctx.globalAlpha = e; ctx.drawImage(art, -300, -300, 600, 600); ctx.restore();
      words(s.show, 860, 330, 82, fg, hi, t, dur, 'top');
    } else {
      feather(ctx, i % 2 ? 90 : W - 90, 190 - (1 - ease(t / .5)) * 80, 210, (i % 2 ? -.5 : .5) + Math.sin(t) * .04);
      words(s.show, 720, 620, 92, fg, hi, t, dur, 'middle');
    }
  };
  const draw = t => {
    let i = plan.findIndex(p => t < p.start + p.dur); if (i < 0) i = plan.length - 1;
    const at = t - plan[i].start, k = i ? ease(at / .4) : 1;
    if (k < 1) { scene(i - 1, plan[i - 1].dur); ctx.save(); ctx.translate(0, H * (1 - k)); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); scene(i, at); ctx.restore(); } else scene(i, at);
    ctx.fillStyle = '#FF8A00'; ctx.fillRect(0, H - 12, W * t / secs, 12);
  };
  draw(0);
  const type = pickType(), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6 }), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('Your phone could not record the video.')); });
  rec.start(1000); src?.start();
  const t0 = performance.now();
  await new Promise(end => {
    const id = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      if (t >= secs) { clearInterval(id); end(); } else { draw(t); onProgress(t / secs); }
    }, 1000 / FPS);
  });
  rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); await audio?.close();
  return new Blob(parts, { type: type.split(';')[0] });
}
