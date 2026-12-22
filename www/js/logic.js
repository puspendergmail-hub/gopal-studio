export const isDue = (p, now = Date.now()) => Boolean(p.at && !p.done && p.at <= now);
// False when YouTube is the only place and it will publish by itself.
export const needsPerson = p => Boolean(p.at && !(p.yt && (p.places || []).every(x => x === 'YouTube')));
export const fmt = t => new Date(t).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export function localInput(t) { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
// What Auto uses, given the keys the person has added.
export function autoPlan(keys) {
  const script = keys.claude ? 'claude' : keys.gemini ? 'gemini' : null;
  if (!script) return null;
  const video = keys.gemini ? 'gemini' : 'text';
  return { script, video, voice: video === 'text' && keys.eleven ? 'eleven' : 'none' };
}
