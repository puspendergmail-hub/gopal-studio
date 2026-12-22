import test from 'node:test';
import assert from 'node:assert/strict';
import { autoPlan, isDue, localInput } from '../www/js/logic.js';
import { parseScript, ownScript, findVideo } from '../www/js/ai.js';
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
test('datetime input round-trips', () => { const t = new Date(2026, 11, 24, 19, 0).getTime(); assert.equal(new Date(localInput(t)).getTime(), t); });
test('script parsing survives code fences and bad input', () => {
  const s = parseScript('```json\n{"title":"T","caption":"C","hashtags":["#a b"],"scenes":[{"show":"x","say":"y"}]}\n```');
  assert.deepEqual(s.hashtags, ['#ab']); assert.equal(s.scenes.length, 1);
  assert.throws(() => parseScript('sorry'), /incomplete/);
  assert.throws(() => parseScript('{"scenes":[]}'), /empty/);
});
test('own lines become scenes', () => assert.equal(ownScript('t', 'a\n\n b ').scenes.length, 2));
test('scene times fill the video', () => { const t = timings([{ say: 'short' }, { say: 'a much longer line here' }], 15); assert.ok(Math.abs(t[1].start + t[1].dur - 15) < 1e-9); });
test('finds the video in a Gemini reply', () => assert.equal(findVideo({ steps: [{ type: 'user_input', content: [] }, { type: 'model_output', content: [{ type: 'video', data: 'AA' }] }] }).data, 'AA'));
