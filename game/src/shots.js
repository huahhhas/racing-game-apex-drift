// Apex Drift — screenshot staging.
// `?shot=start|play|end` puts the game into a fixed, photogenic state so
// the maker's screenshots are real renders of the game's own code: the
// grid at the start line, a drift mid-lap with the speed showing, and the
// finish. Outside screenshots the game runs normally.

import { TRACK } from './config.js';
import { pointAt, headingAt, TRACK_LENGTH } from './track.js';
import { spawnSmoke, addSkidMark } from './render.js';

// Place a car on the grid: two columns behind the start line, staggered.
export function gridSlot(i) {
  const behind = 60 + Math.floor(i / 2) * 58;
  const side = i % 2 === 0 ? -26 : 26;
  const p = pointAt(Math.round(-behind / TRACK.sampleStep));
  const h = headingAt(0);
  return {
    x: p[0] + -Math.sin(h) * side,
    y: p[1] + Math.cos(h) * side,
    angle: h,
  };
}

export function stageShot(shot, game) {
  const { cars, player, particles } = game;
  if (shot === 'start') {
    // The full grid, lights about to go, first lap ahead.
    cars.forEach((car, i) => {
      const slot = gridSlot(i);
      car.x = slot.x;
      car.y = slot.y;
      car.angle = slot.angle;
      car.vx = 0; car.vy = 0; car.speed = 0;
      car.sample = 0;
      car.lap = 1;
      car.totalProgress = 0;
    });
    game.phase = 'countdown';
    game.countdownLeft = 2.2;
    game.raceTime = 0;
    // Frame the grid up-left so the countdown lights (dead centre) do not
    // cover the cars.
    game.camera.x = player.x + 430;
    game.camera.y = player.y + 200;
    return true;
  }
  if (shot === 'play') {
    // Mid-lap at the hairpin: the player drifting, speed on the dial,
    // rivals close behind, lap 2 of 3.
    const hairpin = 660; // sample index into the hairpin
    const p = pointAt(hairpin);
    const h = headingAt(hairpin);
    player.x = p[0];
    player.y = p[1];
    player.angle = h + 0.5; // sideways: mid-drift
    player.speed = 445; // ~187 km/h on the dial
    player.vx = Math.cos(player.angle) * 445;
    player.vy = Math.sin(player.angle) * 445;
    player.driftAmount = 1;
    player.sample = hairpin;
    player.lap = 2;
    player.totalProgress = TRACK_LENGTH * 1 + hairpin * 6;
    player.bestLapTime = 74.218;
    cars.forEach((car, i) => {
      if (car === player) return;
      const idx = hairpin - 14 - i * 12;
      const q = pointAt(idx);
      const qh = headingAt(idx);
      const side = i % 2 === 0 ? -24 : 24;
      car.x = q[0] + -Math.sin(qh) * side;
      car.y = q[1] + Math.cos(qh) * side;
      car.angle = qh;
      car.vx = Math.cos(qh) * 400;
      car.vy = Math.sin(qh) * 400;
      car.speed = 400;
      car.sample = idx;
      car.lap = 2;
      car.totalProgress = TRACK_LENGTH + idx * 6;
    });
    // Fresh skid marks and smoke from the drift, so the scrape reads.
    for (let k = 0; k < 14; k++) {
      const back = pointAt(hairpin - k);
      addSkidMark(particles, back[0] - 12, back[1] + 8, back[0] - 10, back[1] + 6);
      addSkidMark(particles, back[0] + 12, back[1] - 8, back[0] + 10, back[1] - 6);
    }
    spawnSmoke(particles, player.x - 30, player.y + 16, -40, 20, 10);
    game.phase = 'racing';
    game.raceTime = 96.431;
    game.message = 'LAP 2/3';
    game.messageUntil = performance.now() + 60000;
    game.camera.x = player.x + 60;
    game.camera.y = player.y - 30;
    return true;
  }
  if (shot === 'end') {
    // The player crossing the line to win, confetti of tyre smoke behind,
    // results about to show.
    const p = pointAt(2);
    const h = headingAt(2);
    player.x = p[0];
    player.y = p[1];
    player.angle = h;
    player.speed = 520;
    player.vx = Math.cos(h) * 520;
    player.vy = Math.sin(h) * 520;
    player.sample = 2;
    player.lap = TRACK.lapsToWin;
    player.totalProgress = TRACK_LENGTH * TRACK.lapsToWin;
    player.finished = true;
    player.finishTime = 228.914;
    player.bestLapTime = 74.218;
    cars.forEach((car, i) => {
      if (car === player) return;
      const idx = -30 - i * 22;
      const q = pointAt(idx);
      const qh = headingAt(idx);
      car.x = q[0];
      car.y = q[1];
      car.angle = qh;
      car.vx = Math.cos(qh) * 480;
      car.vy = Math.sin(qh) * 480;
      car.speed = 480;
      car.sample = (idx + 10000) % 10000;
      car.lap = TRACK.lapsToWin;
      car.totalProgress = TRACK_LENGTH * (TRACK.lapsToWin - 1) + 900;
    });
    game.phase = 'results';
    game.raceTime = 228.914;
    // Frame the winner right of the results panel, on the finish straight.
    game.camera.x = player.x - 340;
    game.camera.y = player.y - 60;
    return true;
  }
  return false;
}
