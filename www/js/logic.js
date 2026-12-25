export const isDue = (p, now = Date.now()) => Boolean(p.at && !p.done && p.at <= now);
// False when every place is posted already or will post by itself.
export const needsPerson = p => Boolean(p.at && !((p.places || []).length && p.places.every(x => (x === 'YouTube' && p.yt) || p.auto?.includes(x) || p.posted?.includes(x))));
export const fmt = t => new Date(t).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const fullText = p => [p.caption, p.tags].filter(Boolean).join('\n\n');
// One calendar month, weeks starting on Sunday. Days before today cannot be chosen.
export function month(y, m, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    name: new Date(y, m, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' }), blanks: new Date(y, m, 1).getDay(), past: new Date(y, m, 1) <= today,
    days: Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => ({ n: i + 1, old: new Date(y, m, i + 1) < today })),
  };
}
// What Auto uses, given the keys the person has added.
export function autoPlan(keys) {
  const script = keys.claude ? 'claude' : keys.gemini ? 'gemini' : null;
  if (!script) return null;
  const video = keys.gemini ? 'gemini' : 'text';
  return { script, video, voice: video === 'text' && keys.eleven ? 'eleven' : 'none' };
}
