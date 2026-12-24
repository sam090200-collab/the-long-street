// Decides, from live pulse readings, when the listener has settled.
// This is a pacing rule for a story. It says nothing about health or sleep.
'use strict';

const RULES = {
  minConfidence: 60,   // SDK confidence is 0-100; movement drops it far below this
  baselineReadings: 20,
  windowS: 30,         // how much recent pulse is judged at once
  minInWindow: 18,
  maxGapS: 6,
  steadySpread: 6,     // bpm between the 10th and 90th percentile
  baselineMargin: 2,   // bpm above tonight's own starting point that still counts
  minStoryS: 90,       // never close before this much story
};

const quantile = (values, q) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.round((s.length - 1) * q)];
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function createSettle(rules = RULES) {
  const first = [];
  let recent = [];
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

  function state(now) {
    recent = recent.filter((r) => now - r.t <= rules.windowS);
    const times = [...recent.map((r) => r.t), now];
    const gap = Math.max(...times.map((t, i) => (i ? t - times[i - 1] : 0)));
    const readable = recent.length > 0 && now - recent.at(-1).t <= rules.maxGapS;
    const judged = baseline !== null && recent.length >= rules.minInWindow && gap <= rules.maxGapS;
    const values = recent.map((r) => r.value);
    const spread = judged ? quantile(values, 0.9) - quantile(values, 0.1) : null;
    const median = judged ? quantile(values, 0.5) : null;
    // 1 exactly when both conditions hold; an unreadable stretch keeps the last value but can never settle.
    if (judged) {
      calm = 0.5 * clamp01((12 - spread) / (12 - rules.steadySpread))
           + 0.5 * clamp01((baseline + 6 - median) / (6 - rules.baselineMargin));
    }
    const settled = judged && calm === 1 && now - baselineAt >= rules.minStoryS;
    return { readable, judged, baseline, median, spread, calm, settled };
  }

  return { add, state };
}

module.exports = { createSettle, RULES };
