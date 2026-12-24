'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createSettle } = require('./settle');

// Feeds one reading a second; returns the second it first settled, or null.
function run(seconds, reading, face = (t) => ({ x: 640 + 3 * (t % 2), y: 370, eyes: 100 + (t % 3) })) {
  const s = createSettle();
  for (let t = 0; t < seconds; t++) {
    const r = reading(t);
    if (r) s.add({ t, confidence: 95, stable: true, ...r });
    const f = face(t);
    if (f) s.addFace({ t, ...f });
    if (s.state(t).settled) return t;
  }
  return null;
}
const wobble = (t) => Math.sin(t / 4);

test('a pulse that comes down and holds steady closes the story', () => {
  const at = run(300, (t) => ({ value: Math.max(66, 78 - t / 10) + wobble(t) }));
  assert.ok(at >= 109 && at < 200, `settled at ${at}`);
});
test('someone already calm still gets the minimum story', () => {
  assert.strictEqual(run(300, (t) => ({ value: 62 + wobble(t) })), 109);
});
test('a rising pulse never closes it', () => {
  assert.strictEqual(run(300, (t) => ({ value: 65 + t / 10 })), null);
});
test('a jumpy pulse never closes it', () => {
  assert.strictEqual(run(300, (t) => ({ value: 70 + (t % 10 < 5 ? -8 : 8) })), null);
});
test('low-confidence or unstable readings are never believed', () => {
  assert.strictEqual(run(300, () => ({ value: 62, confidence: 20 })), null);
  assert.strictEqual(run(300, () => ({ value: 62, stable: false })), null);
});
test('losing the face does not count as settling, and it recovers', () => {
  const at = run(300, (t) => (t > 60 && t < 180 ? null : { value: 62 + wobble(t) }));
  assert.ok(at >= 195, `settled at ${at}`);
});
test('a steady pulse is not enough while the head keeps moving, or cannot be seen', () => {
  const calm = (t) => ({ value: 62 + wobble(t) });
  assert.strictEqual(run(300, calm, (t) => ({ x: 640 + 20 * (t % 2), y: 370, eyes: 100 })), null);
  assert.strictEqual(run(300, calm, () => null), null);
});
test('one turn of the head does not reset a still half minute', () => {
  assert.strictEqual(run(300, (t) => ({ value: 62 + wobble(t) }), (t) => ({ x: t < 100 ? 640 : 700, y: 370, eyes: 100 })), 109);
});
test('a resumed night always has at least three stops of story left', () => {
  const { LINES, resume } = require('./story');
  LINES.forEach((_, i) => {
    const { line, lost } = resume(i);
    assert.ok(LINES[line].stop <= 3 && line <= i);
    assert.strictEqual(lost, line !== i);
  });
});
