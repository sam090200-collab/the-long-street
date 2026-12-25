'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createStir } = require('./stir');

// Two faces a second, a line ending every 6 s; returns the times Luci speaks up.
function run(x, calm = () => 0) {
  const stir = createStir(), said = [];
  for (let t = 0; t < 120; t += 0.5) {
    stir.addFace({ t, x: x(t), y: 370, eyes: 100 });
    if (t % 6 === 0 && stir.take(t, calm(t))) said.push(t);
  }
  return said;
}

test('a turn of the head is noticed once, at the end of the line', () => {
  assert.deepStrictEqual(run((t) => (t < 20 ? 640 : 710)), [24]);
});
test('ordinary listening is left alone', () => {
  assert.deepStrictEqual(run((t) => 640 + 15 * Math.sin(t)), []);
});
test('one bad frame is not a movement', () => {
  assert.deepStrictEqual(run((t) => (t === 20 ? 710 : 640)), []);
});
test('constant fidgeting gets a word every 40 seconds at most', () => {
  const said = run((t) => 640 + 60 * (Math.floor(t) % 2));
  assert.ok(said.length >= 2 && said.every((t, i) => !i || t - said[i - 1] >= 40), said.join());
});
test('nobody is called out when they are close to settling', () => {
  assert.deepStrictEqual(run((t) => (t < 20 ? 640 : 710), () => 0.7), []);
});
test('after a movement it takes 15 quiet seconds before the story may stop', () => {
  const stir = createStir();
  assert.ok(stir.quiet(0));
  for (let t = 0; t <= 60; t += 0.5) {
    stir.addFace({ t, x: t < 20 ? 640 : 710, y: 370, eyes: 100 });
    if (t === 21 || t === 34) assert.ok(!stir.quiet(t));
  }
  assert.ok(stir.quiet(60));
});
