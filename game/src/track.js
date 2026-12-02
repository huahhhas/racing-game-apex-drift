// Apex Drift — the circuit.
// Builds a smooth closed centreline from the control points (Catmull-Rom),
// resamples it into evenly spaced points, and answers the questions the
// physics and the AI need: where am I on the track, how far along, how
// sharp is the corner ahead, and am I still on the asphalt.

import { TRACK_POINTS, TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const dense = [];
  const segments = 24;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < segments; s++) {
      dense.push(catmullRom(p0, p1, p2, p3, s / segments));
    }
  }
  // Resample to even spacing so "distance along track" is uniform.
  const resampled = [dense[0]];
  let acc = 0;
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    acc += d;
    while (acc >= TRACK.sampleStep) {
      const t = 1 - (acc - TRACK.sampleStep) / d;
      resampled.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      acc -= TRACK.sampleStep;
    }
  }
  return resampled;
}

export const centreline = buildCentreline();
export const TRACK_LENGTH = centreline.length * TRACK.sampleStep;

// Cumulative heading at each sample, for the racing line and the minimap.
export const headings = centreline.map((p, i) => {
  const q = centreline[(i + 1) % centreline.length];
  return Math.atan2(q[1] - p[1], q[0] - p[0]);
});

// Curvature ahead: the heading change over a lookahead distance, in
// radians per pixel. The AI brakes on this; the HUD could show it too.
export function curvatureAt(index, lookaheadPx) {
  const steps = Math.max(1, Math.round(lookaheadPx / TRACK.sampleStep));
  const a = headings[index % centreline.length];
  const b = headings[(index + steps) % centreline.length];
  let dh = b - a;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  return dh / lookaheadPx;
}

// Nearest centreline sample to a world point, searching around a hint so
// it stays O(1) once a car is tracking the line.
export function nearestSample(x, y, hint) {
  const n = centreline.length;
  let best = hint % n;
  let bestD = Infinity;
  const span = 40;
  for (let k = -span; k <= span; k++) {
    const i = (((hint + k) % n) + n) % n;
    const p = centreline[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function pointAt(index) {
  return centreline[((index % centreline.length) + centreline.length) % centreline.length];
}

export function headingAt(index) {
  return headings[((index % centreline.length) + centreline.length) % centreline.length];
}

// Lateral offset of a world point from the centreline at a sample:
// positive is to the left of the direction of travel.
export function lateralOffset(x, y, index) {
  const p = pointAt(index);
  const h = headingAt(index);
  const dx = x - p[0];
  const dy = y - p[1];
  return -dx * Math.sin(h) + dy * Math.cos(h);
}

export function isOnTrack(x, y, hint) {
  const { dist } = nearestSample(x, y, hint);
  return dist <= TRACK.halfWidth;
}
