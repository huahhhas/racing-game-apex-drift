// Apex Drift — arcade car physics.
// Velocity is a vector; the heading turns toward the steering input and
// the tyres pull the velocity back toward the heading (grip). Loosen the
// grip and the tail steps out: that is the drift. Grass punishes speed,
// walls of the track edge do not exist — the grass is the wall.

import { TRACK, RACE } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

const TWO_PI = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TWO_PI;
  while (a < -Math.PI) a += TWO_PI;
  return a;
}

// One physics step for a car. `input` is { throttle: 0..1, brake: 0..1,
// steer: -1..1, handbrake: bool }. `dt` is seconds.
export function stepCar(car, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  // Forward speed along the heading.
  let forward = car.vx * fx + car.vy * fy;
  // Lateral speed across the heading (the slide).
  let lateral = -car.vx * fy + car.vy * fx;

  const onTrack = !car.offTrack;
  const maxSpeed = onTrack ? car.topSpeed : RACE.grassMaxSpeed;
  const accelScale = onTrack ? 1 : RACE.grassAccel;

  // Throttle and braking.
  if (input.throttle > 0 && forward < maxSpeed) {
    forward += car.accel * accelScale * input.throttle * dt;
  }
  if (input.brake > 0) {
    forward -= car.brake * input.brake * dt;
    if (forward < -120) forward = -120; // gentle reverse only
  }
  // Rolling drag and a soft top-speed ceiling.
  forward -= forward * 0.22 * dt;
  if (forward > maxSpeed) forward -= (forward - maxSpeed) * 2.2 * dt;

  // Steering: sharper at low speed, lazier at full speed, and weaker in
  // the grass. Steering only bites while the car is moving.
  const speedFactor = Math.min(1, Math.abs(forward) / 220);
  const steerRate = 2.9 * speedFactor * (onTrack ? 1 : 0.75);
  const turn = input.steer * steerRate * dt * (forward >= 0 ? 1 : -1);
  car.angle = wrapAngle(car.angle + turn);
  car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Drift: handbrake, or hard steering at speed, breaks the rear loose.
  const hardSteer = Math.abs(input.steer) > 0.85 && Math.abs(forward) > 320;
  const drifting = input.handbrake || hardSteer;
  const gripBase = 7.5 * car.grip * (onTrack ? 1 : 0.6);
  const grip = drifting ? gripBase * 0.22 * car.drift : gripBase;
  lateral *= Math.exp(-grip * dt);
  if (drifting) {
    // A drifting car scrubs speed and slides wide.
    forward -= Math.abs(lateral) * 0.35 * dt * 10;
    lateral += input.steer * 90 * car.drift * dt;
  }
  car.driftAmount += ((drifting && Math.abs(lateral) > 40 ? 1 : 0) - car.driftAmount) * Math.min(1, dt * 8);

  // Recompose the velocity vector from forward + lateral.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * forward + -nfy * lateral;
  car.vy = nfy * forward + nfx * lateral;
  car.speed = forward;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track position for lap counting and off-track detection.
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.dist > TRACK.halfWidth;
  car.lateral = lateralOffset(car.x, car.y, car.sample);
  return near;
}

// Simple circle collision between two cars: push apart and trade a little
// speed. Called pairwise; keeps the field honest in the first corner.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Scrub a touch of speed from both and nudge them apart.
  const alongA = a.vx * nx + a.vy * ny;
  const alongB = b.vx * nx + b.vy * ny;
  const swap = (alongA - alongB) * 0.35;
  a.vx -= nx * swap;
  a.vy -= ny * swap;
  b.vx += nx * swap;
  b.vy += ny * swap;
  return true;
}

// Progress along the race: laps completed plus distance on the current lap.
// `prev` is the car's previous sample index, used to detect the wrap.
export function updateRaceProgress(car, prevSample, trackLengthSamples) {
  let delta = car.sample - prevSample;
  if (delta < -trackLengthSamples / 2) delta += trackLengthSamples;
  if (delta > trackLengthSamples / 2) delta -= trackLengthSamples;
  car.totalProgress += delta;
  return delta;
}
