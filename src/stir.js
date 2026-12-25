// Notices a real movement of the head. Luci looks up from her book, and the story will not stop until you have been quiet again.
'use strict';

const RULES = {
  move: 0.4,      // eye distances within about a second: real listeners stayed under 0.35 nearly always, a turn passed 0.6
  freshS: 12,     // a movement older than this is not worth mentioning
  quietS: 15,     // how long since the last movement before the story may stop
  everyS: 40,     // she doesn't nag
  maxCalm: 0.6,   // and she lets you be once you are getting close
};

function createStir(rules = RULES) {
  let recent = [], before = false, movedAt = -Infinity, seenAt = -Infinity, saidAt = -Infinity;

  // face: { t (seconds), x, y, eyes } in pixels, from face.js
  function addFace(f) {
    recent = recent.filter((p) => f.t - p.t <= 1.2);
    const from = recent[0]; // where the head was about a second ago
    const far = !!from && Math.hypot(f.x - from.x, f.y - from.y) / f.eyes >= rules.move;
    if (far && before) movedAt = seenAt = f.t; // twice running, so one bad frame is not a movement
    before = far;
    recent.push(f);
  }

  // Asked between lines. Says yes once per movement at most.
  function take(now, calm) {
    if (now - movedAt > rules.freshS || now - saidAt < rules.everyS || calm > rules.maxCalm) return false;
    saidAt = now; movedAt = -Infinity;
    return true;
  }

  const moving = (now) => now - seenAt < 1.5;
  const quiet = (now) => now - seenAt >= rules.quietS;

  return { addFace, take, moving, quiet };
}

module.exports = { createStir };
