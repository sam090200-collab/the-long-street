'use strict';
// MediaPipe face mesh: 1 is the tip of the nose, 33 and 263 are the outer eye corners. Positions stay in pixels;
// settle.js scales them by a steady eye distance, because the frame-by-frame one jitters.
module.exports = function readFace(v) {
  if (v.length < 468) return null;
  const eyes = Math.hypot(v[33].x - v[263].x, v[33].y - v[263].y);
  return eyes ? { x: v[1].x, y: v[1].y, eyes } : null;
};
