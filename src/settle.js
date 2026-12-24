// Decides when the listener has settled. Two live signals must agree: a steady pulse and a still head.
// This is a pacing rule for a story. It says nothing about health or sleep.
'use strict';

const RULES = {
  minConfidence: 40,   // SDK confidence is 0-100, and 40 is where the SDK itself starts calling pulse stable
  baselineReadings: 20,
  windowS: 30,         // how much recent pulse is judged at once
  minInWindow: 15,
  maxGapS: 8,
  steadySpread: 10,    // bpm between the 10th and 90th percentile; a real pulse at rest swung by 5 to 8, moving gave 14 to 18
  maxRise: 1.5,        // bpm between the older and newer half of the window: steady or falling, not climbing
  baselineMargin: 3,   // bpm above tonight's own starting point that still counts
  minStoryS: 60,       // never close sooner than this after tonight's starting point was found
  maxDrift: 0.12,      // head movement per second, in eye distances: listening quietly measured 0.01 to 0.12, turning 0.65
  minFaceS: 20,        // seconds of the window in which the face was seen
};

const quantile = (values, q) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.round((s.length - 1) * q)];
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function createSettle(rules = RULES) {
  const first = [];
  let recent = [], faces = [];
  let baseline = null, baselineAt = null, calm = 0;

  // reading: { t (seconds), value, confidence, stable }
  function add(r) {
    const trusted = r.stable === true && r.confidence >= rules.minConfidence && r.value > 35 && r.value < 180;
    if (!trusted) return;
    recent.push(r);
    if (baseline === null) {
      first.push(r.value);
      if (first.length >= rules.baselineReadings) { baseline = quantile(first, 0.5); baselineAt = r.t; }
    }
  }

  // face: { t (seconds), x, y, eyes } in pixels, from face.js
  const addFace = (f) => { faces.push(f); };

  // Typical head movement from one second to the next; null when the face was not seen for long enough.
  function drift(now) {
    faces = faces.filter((f) => now - f.t <= rules.windowS);
    const seconds = Object.values(Object.groupBy(faces, (f) => Math.floor(f.t)))
      .map((s) => ['x', 'y'].map((k) => quantile(s.map((f) => f[k]), 0.5)));
    if (seconds.length < rules.minFaceS) return null;
    const eyes = quantile(faces.map((f) => f.eyes), 0.5);
    return quantile(seconds.slice(1).map(([x, y], i) => Math.hypot(x - seconds[i][0], y - seconds[i][1]) / eyes), 0.7);
  }

  function state(now) {
    recent = recent.filter((r) => now - r.t <= rules.windowS);
    const times = [...recent.map((r) => r.t), now];
    const gap = Math.max(...times.map((t, i) => (i ? t - times[i - 1] : 0)));
    const readable = recent.length > 0 && now - recent.at(-1).t <= rules.maxGapS;
    const judged = baseline !== null && recent.length >= rules.minInWindow && gap <= rules.maxGapS;
    const values = recent.map((r) => r.value);
    const spread = judged ? quantile(values, 0.9) - quantile(values, 0.1) : null;
    const median = judged ? quantile(values, 0.5) : null;
    const half = (newer) => quantile(recent.filter((r) => (now - r.t < rules.windowS / 2) === newer).map((r) => r.value), 0.5);
    const rise = judged ? half(true) - half(false) : null;
    // 1 exactly when the pulse conditions hold and the story has run long enough; an unreadable stretch keeps the last value but can never settle.
    if (judged) {
      calm = 0.5 * clamp01((16 - spread) / (16 - rules.steadySpread))
           + 0.5 * clamp01((baseline + 8 - median) / (8 - rules.baselineMargin));
      calm *= clamp01((now - baselineAt) / rules.minStoryS);
    }
    const moved = drift(now);
    const still = moved !== null && moved <= rules.maxDrift;
    const settled = judged && calm === 1 && rise <= rules.maxRise && still;
    return { readable, judged, baseline, median, spread, rise, calm, drift: moved, still, settled };
  }

  return { add, addFace, state };
}

module.exports = { createSettle, RULES };
