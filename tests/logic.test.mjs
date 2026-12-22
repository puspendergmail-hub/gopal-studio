import test from 'node:test';
import assert from 'node:assert/strict';
import { details } from '../www/js/youtube.js';
import { needsPerson, autoPlan, isDue, month, fullText } from '../www/js/logic.js';
import { parseDetails, parseScript, ownScript, findVideo } from '../www/js/ai.js';
import { timings } from '../www/js/render.js';

test('auto uses only connected apps', () => {
  assert.equal(autoPlan({}), null);
  assert.equal(autoPlan({ eleven: true }), null);
  assert.deepEqual(autoPlan({ claude: true }), { script: 'claude', video: 'text', voice: 'none' });
  assert.deepEqual(autoPlan({ claude: true, eleven: true }), { script: 'claude', video: 'text', voice: 'eleven' });
  assert.deepEqual(autoPlan({ gemini: true, eleven: true }), { script: 'gemini', video: 'gemini', voice: 'none' });
});
test('due only when time has passed and not posted', () => {
  assert.equal(isDue({ at: 5 }, 10), true);
  assert.equal(isDue({ at: 5, done: true }, 10), false);
  assert.equal(isDue({ at: 15 }, 10), false);
  assert.equal(isDue({}, 10), false);
});
test('calendar month', () => { const m = month(2026, 11, new Date(2026, 11, 22)); assert.equal(m.blanks, 2); assert.equal(m.days.length, 31); assert.equal(m.days[20].old, true); assert.equal(m.days[21].old, false); assert.equal(m.past, true); assert.equal(month(2027, 1, new Date(2026, 11, 22)).days.length, 28); });
test('caption and hashtags join', () => { assert.equal(fullText({ caption: 'a', tags: '#b' }), 'a\n\n#b'); assert.equal(fullText({ caption: 'a' }), 'a'); });
test('script parsing survives code fences and bad input', () => {
  const s = parseScript('```json\n{"title":"T","caption":"C","hashtags":["#a b"],"scenes":[{"show":"x","say":"y"}]}\n```');
  assert.deepEqual(s.hashtags, ['#ab']); assert.equal(s.scenes.length, 1);
  assert.throws(() => parseScript('sorry'), /incomplete/);
  assert.throws(() => parseScript('{"scenes":[]}'), /empty/);
});
test('YouTube-only uploads need no reminder', () => {
  assert.equal(needsPerson({ at: 1, yt: 'x', places: ['YouTube'] }), false);
  assert.equal(needsPerson({ at: 1, yt: 'x', places: ['YouTube', 'Instagram'] }), true);
  assert.equal(needsPerson({ at: 1, places: ['YouTube'] }), true);
});
test('YouTube details stay private until the chosen time', () => {
  const d = details({ title: '<b>' + 'ch'.repeat(90), caption: 'c', at: Date.UTC(2027, 0, 5, 13, 30), kids: false, aiVideo: true });
  assert.equal(d.status.privacyStatus, 'private'); assert.equal(d.status.publishAt, '2027-01-05T13:30:00.000Z');
  assert.equal(d.status.containsSyntheticMedia, true); assert.equal(d.snippet.title.length, 100); assert.ok(!/[<>]/.test(d.snippet.title));
});
test('details for own video', () => { const d = parseDetails('{"title":"<b>Chai","caption":"c","hashtags":["#a b",""]}'); assert.deepEqual(d, { title: 'bChai', caption: 'c', tags: '#ab' }); assert.throws(() => parseDetails('no'), /incomplete/); assert.throws(() => parseDetails('{}'), /empty/); });
test('wrong passwords wait longer', async () => { const { waitFor } = await import('../www/js/auth.js'); assert.equal(waitFor(4), 0); assert.equal(waitFor(5), 30000); assert.equal(waitFor(6), 60000); assert.equal(waitFor(50), 900000); });
test('own lines become scenes', () => assert.equal(ownScript('t', 'a\n\n b ').scenes.length, 2));
test('scene times fill the video', () => { const t = timings([{ say: 'short' }, { say: 'a much longer line here' }], 15); assert.ok(Math.abs(t[1].start + t[1].dur - 15) < 1e-9); });
test('finds the video in a Gemini reply', () => assert.equal(findVideo({ steps: [{ type: 'user_input', content: [] }, { type: 'model_output', content: [{ type: 'video', data: 'AA' }] }] }).data, 'AA'));
