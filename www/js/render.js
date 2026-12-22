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
export function pickType() {
  return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
}
export async function textVideo(script, voice, secs, onProgress = () => {}) {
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
  const draw = t => {
    let i = plan.findIndex(p => t < p.start + p.dur); if (i < 0) i = plan.length - 1;
    const [bg, hi, fg] = LOOKS[i % LOOKS.length], k = Math.min(1, (t - plan[i].start) / .45), e = 1 - (1 - k) ** 3;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    feather(ctx, i % 2 ? 90 : W - 90, 190 - (1 - e) * 80, 210, (i % 2 ? -.5 : .5) + Math.sin(t) * .04);
    let size = 88, lines;
    do { ctx.font = `800 ${size}px Poppins, "Noto Sans Devanagari", system-ui, sans-serif`; lines = wrap(ctx, script.scenes[i].show, W - 120); size -= 6; }
    while (size > 40 && (lines.length > 6 || lines.some(l => ctx.measureText(l).width > W - 120)));
    const lh = (size + 6) * 1.25, y0 = 720 - lines.length * lh / 2;
    ctx.fillStyle = hi; ctx.fillRect(60, y0 - lh - 4, 130 * e, 14);
    ctx.globalAlpha = e; ctx.fillStyle = fg; ctx.textBaseline = 'top';
    lines.forEach((l, n) => ctx.fillText(l, 60, y0 - lh / 2 + n * lh + (1 - e) * 60));
    ctx.globalAlpha = 1; ctx.fillStyle = hi; ctx.fillRect(0, H - 14, W * t / secs, 14);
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
