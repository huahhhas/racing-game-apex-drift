// Apex Drift — the AI rivals.
// Each rival chases a point on the racing line ahead of it, brakes for the
// corner it can see coming, and gets a gentle rubber-band so the field
// stays close for the whole race instead of spreading out.

import { TRACK, RACE } from './config.js';
import { centreline, curvatureAt, pointAt, headingAt, lateralOffset } from './track.js';

const SAMPLES = centreline.length;

// A rival's preferred line: a fixed lateral offset (its own lane through
// the corners) that drifts a little as it fights the cars around it.
export function aiSteer(car, dt, playerProgress) {
  const speed = Math.abs(car.speed);
  // Look further ahead the faster we go.
  const lookahead = 90 + speed * 0.55;
  const steps = Math.round(lookahead / TRACK.sampleStep);
  const targetIndex = car.sample + steps;
  const target = pointAt(targetIndex);

  // The racing line cuts the corner: aim inside on approach.
  const curve = curvatureAt(car.sample, lookahead);
  const lineOffset = -Math.max(-1, Math.min(1, curve * 900)) * 26 + car.raceLineOffset;
  const h = headingAt(targetIndex);
  const tx = target[0] - Math.sin(h) * lineOffset;
  const ty = target[1] + Math.cos(h) * lineOffset;

  const dx = tx - car.x;
  const dy = ty - car.y;
  const desired = Math.atan2(dy, dx);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: the sharper the corner ahead, the slower the target.
  const sharp = Math.abs(curvatureAt(car.sample, 260));
  let cornerSpeed = 620 / (1 + sharp * 2600);
  cornerSpeed = Math.max(240, Math.min(640, cornerSpeed));

  // Rubber-band: a rival behind the player finds a little extra pace, a
  // rival ahead gives a little back. The field never spreads out.
  let pace = car.skill;
  if (playerProgress !== undefined) {
    const gap = playerProgress - car.totalProgress; // px along the track
    const band = Math.max(-RACE.rubberBandMax, Math.min(RACE.rubberBandMax, gap * RACE.rubberBand / 100));
    pace += band;
  }
  const targetSpeed = cornerSpeed * pace * RACE.aiCornerScale;

  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed + 40 ? 1 : 0;
  // The tail-happy rivals drift through the hairpin on purpose.
  const handbrake = Math.abs(steer) > 0.92 && speed > 380 && car.aggression > 0.85;

  return { throttle, brake, steer, handbrake };
}

// Nudge a rival's racing-line offset when it is side by side with another
// car, so overtakes look like overtakes instead of pile-ups.
export function aiAvoid(car, others) {
  let offset = 0;
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 120 && d > 1) {
      const side = lateralOffset(other.x, other.y, car.sample) - car.lateral;
      offset += side > 0 ? -30 : 30;
    }
  }
  car.raceLineOffset += (Math.max(-34, Math.min(34, offset)) - car.raceLineOffset) * 0.05;
}
