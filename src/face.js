'use strict';
// MediaPipe face mesh indices. Distances are in units of the listener's own eye distance, so sitting nearer changes nothing.
module.exports = function readFace(v) {
  if (v.length < 468) return null;
  const d = (a, b) => Math.hypot(v[a].x - v[b].x, v[a].y - v[b].y);
  const eyes = d(33, 263);
  if (!eyes) return null;
  return {
    x: v[1].x / eyes, y: v[1].y / eyes, // nose
    open: (d(159, 145) / d(33, 133) + d(386, 374) / d(362, 263)) / 2, // lid gap over eye width
  };
};
