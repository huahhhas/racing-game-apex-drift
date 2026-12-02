// Apex Drift — the game itself.
// States: title → car select → countdown → racing → results, plus pause.
// The loop steps physics at a fixed rate, keeps the camera on the player,
// counts laps at the start line, and hands the frame to the renderer and
// the HUD. Mouse and keyboard both work; `?shot=` stages screenshots.

import { VIEW, TRACK, PLAYER_CARS, AI_DRIVERS, RACE } from './config.js';
import { centreline, pointAt, headingAt, TRACK_LENGTH } from './track.js';
import { makeCar } from './cars.js';
import { stepCar, collideCars, updateRaceProgress } from './physics.js';
import { aiSteer, aiAvoid } from './ai.js';
import { renderWorld, makeParticles, spawnSmoke, spawnSparks, addSkidMark, updateParticles } from './render.js';
import { drawHud, drawTitle, drawCarSelect, drawResults, drawPause, formatTime, racePosition } from './hud.js';
import { makeInput, attachInput, endFrameInput, wasPressed, driveInput } from './input.js';
import { gridSlot, stageShot } from './shots.js';
import { unlockAudio, engineSound, countdownBeep, finishFanfare, overtakeBlip, startMusic, stopMusic, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = makeInput();
attachInput(input, canvas);

const SAMPLES = centreline.length;

const game = {
  phase: 'title', // title | select | countdown | racing | paused | results
  selectedCar: 0,
  cars: [],
  player: null,
  particles: makeParticles(),
  camera: { x: 0, y: 0, zoom: VIEW.zoom, shake: 0 },
  raceTime: 0,
  countdownLeft: RACE.countdownSeconds,
  countdownStep: RACE.countdownSeconds,
  message: '',
  messageUntil: 0,
  prevSamples: new Map(),
  prevPosition: 1,
  shot: null,
  shotStaged: false,
  view: VIEW,
};

function showMessage(text, seconds = 2.5) {
  game.message = text;
  game.messageUntil = performance.now() + seconds * 1000;
}

// ---- race setup ---------------------------------------------------------

function buildField() {
  const def = PLAYER_CARS[game.selectedCar];
  const player = makeCar(def, true);
  const cars = [player];
  for (const ai of AI_DRIVERS) {
    const rival = makeCar(
      { name: ai.name, body: ai.body, accent: '#ffffff', silhouette: ai.silhouette, topSpeed: 600, accel: 410, brake: 740, grip: 1.0, drift: 1.0, skill: ai.skill, aggression: ai.aggression },
      false,
    );
    cars.push(rival);
  }
  game.cars = cars;
  game.player = player;
  cars.forEach((car, i) => {
    const slot = gridSlot(i);
    car.x = slot.x;
    car.y = slot.y;
    car.angle = slot.angle;
    car.vx = 0; car.vy = 0; car.speed = 0;
    car.sample = 0;
    car.lap = 1;
    car.totalProgress = -((i * 58) / 6);
    car.finished = false;
    car.bestLapTime = 0;
    car.lapStartTime = 0;
    game.prevSamples.set(car, 0);
  });
  game.camera.x = player.x + 120;
  game.camera.y = player.y;
}

function startCountdown() {
  game.phase = 'countdown';
  game.countdownLeft = RACE.countdownSeconds;
  game.countdownStep = RACE.countdownSeconds;
  game.raceTime = 0;
  game.player.lapStartTime = 0;
  unlockAudio();
  startMusic();
}

function startRace() {
  buildField();
  startCountdown();
}

// ---- lap counting -------------------------------------------------------

function checkLap(car, dt) {
  const prev = game.prevSamples.get(car) ?? car.sample;
  updateRaceProgress(car, prev, SAMPLES);
  game.prevSamples.set(car, car.sample);
  // Crossing the line: sample wraps from the end of the lap to the start.
  if (prev > SAMPLES * 0.8 && car.sample < SAMPLES * 0.2 && !car.finished) {
    const lapTime = game.raceTime - car.lapStartTime;
    car.lapStartTime = game.raceTime;
    if (car.lap > 1 || lapTime > 5) {
      car.lastLapTime = lapTime;
      if (lapTime > 5 && (car.bestLapTime === 0 || lapTime < car.bestLapTime)) {
        car.bestLapTime = lapTime;
      }
    }
    car.lap++;
    if (car === game.player) {
      if (car.lap > TRACK.lapsToWin) {
        car.finished = true;
        car.finishTime = game.raceTime;
        finishFanfare();
        showMessage('FINISH!', 4);
      } else if (car.lap === TRACK.lapsToWin) {
        showMessage('FINAL LAP', 2.5);
      } else {
        showMessage(`LAP ${car.lap}/${TRACK.lapsToWin}`, 2);
      }
    }
    if (car.lap > TRACK.lapsToWin && !car.finished) {
      car.finished = true;
      car.finishTime = game.raceTime;
    }
  }
  // Wrong way: the player is moving backwards along the track.
  if (car === game.player && !car.finished) {
    const delta = car.sample - prev;
    if (delta < -SAMPLES / 2 || (delta < -2 && car.speed > 60)) {
      showMessage('WRONG WAY!', 1.2);
    }
  }
}

// ---- per-frame update ---------------------------------------------------

function update(dt) {
  const player = game.player;

  if (game.phase === 'countdown') {
    const prevStep = Math.ceil(game.countdownLeft);
    game.countdownLeft -= dt;
    const step = Math.ceil(game.countdownLeft);
    if (step !== prevStep && step > 0) countdownBeep(false);
    if (game.countdownLeft <= 0) {
      game.phase = 'racing';
      countdownBeep(true);
      showMessage('GO!', 1.2);
      game.player.lapStartTime = 0;
      for (const car of game.cars) car.lapStartTime = 0;
    }
    return;
  }
  if (game.phase !== 'racing') return;

  game.raceTime += dt;

  // Player.
  const pInput = driveInput(input);
  const prevSample = player.sample;
  stepCar(player, pInput, dt);
  checkLap(player, dt);
  if (player.driftAmount > 0.4) {
    spawnSmoke(game.particles, player.x - Math.cos(player.angle) * 20, player.y - Math.sin(player.angle) * 20, -player.vx * 0.1, -player.vy * 0.1, 2);
    addSkidMark(game.particles, player.x - Math.cos(player.angle) * 18 - 8, player.y - Math.sin(player.angle) * 18 + 8, player.x - Math.cos(player.angle) * 20 - 8, player.y - Math.sin(player.angle) * 20 + 8);
  }
  if (player.offTrack && Math.abs(player.speed) > 200) {
    spawnSmoke(game.particles, player.x, player.y, 0, 0, 1);
  }

  // Rivals.
  for (const car of game.cars) {
    if (car === player) continue;
    aiAvoid(car, game.cars);
    const aiInput = aiSteer(car, dt, player.totalProgress);
    stepCar(car, aiInput, dt);
    checkLap(car, dt);
    if (car.driftAmount > 0.4) {
      spawnSmoke(game.particles, car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20, 0, 0, 1);
    }
  }

  // Collisions, pairwise.
  for (let i = 0; i < game.cars.length; i++) {
    for (let j = i + 1; j < game.cars.length; j++) {
      if (collideCars(game.cars[i], game.cars[j])) {
        const a = game.cars[i];
        if (a === player || game.cars[j] === player) {
          game.camera.shake = 6;
          spawnSparks(game.particles, (a.x + game.cars[j].x) / 2, (a.y + game.cars[j].y) / 2, 6);
        }
      }
    }
  }

  // Position changes get a small blip.
  const pos = racePosition(game.cars, player);
  if (pos < game.prevPosition) overtakeBlip();
  game.prevPosition = pos;

  // Camera follows the player, looking a little ahead of the car.
  const lookX = player.x + Math.cos(player.angle) * 90;
  const lookY = player.y + Math.sin(player.angle) * 90;
  game.camera.x += (lookX - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (lookY - game.camera.y) * Math.min(1, dt * 4);
  if (game.camera.shake > 0) game.camera.shake *= Math.exp(-6 * dt);

  updateParticles(game.particles, dt);
  engineSound(Math.min(1, Math.abs(player.speed) / player.topSpeed), player.driftAmount > 0.4);

  // Everyone finished: results.
  if (game.cars.every((c) => c.finished) || (player.finished && game.raceTime - player.finishTime > 6)) {
    game.phase = 'results';
    stopMusic();
  }

  // Reset to the track (R).
  if (wasPressed(input, 'KeyR')) {
    const p = pointAt(player.sample);
    const h = headingAt(player.sample);
    player.x = p[0];
    player.y = p[1];
    player.angle = h;
    player.vx = 0;
    player.vy = 0;
    player.speed = 0;
    showMessage('BACK ON TRACK', 1.5);
  }
}

// ---- screens and menus --------------------------------------------------

function inRect(click, x, y, w, h) {
  return click.x >= x && click.x <= x + w && click.y >= y && click.y <= y + h;
}

function updateMenus() {
  if (wasPressed(input, 'KeyM')) setMuted(!isMuted());

  if (game.phase === 'title') {
    if (wasPressed(input, 'Enter', 'Space') || input.clicks.length > 0) {
      unlockAudio();
      game.phase = 'select';
    }
    return;
  }
  if (game.phase === 'select') {
    if (wasPressed(input, 'ArrowLeft', 'KeyA')) game.selectedCar = (game.selectedCar + PLAYER_CARS.length - 1) % PLAYER_CARS.length;
    if (wasPressed(input, 'ArrowRight', 'KeyD')) game.selectedCar = (game.selectedCar + 1) % PLAYER_CARS.length;
    const cardW = 300;
    const gap = 40;
    const total = PLAYER_CARS.length * cardW + (PLAYER_CARS.length - 1) * gap;
    const startX = (VIEW.width - total) / 2;
    for (const click of input.clicks) {
      PLAYER_CARS.forEach((def, i) => {
        const x = startX + i * (cardW + gap);
        if (inRect(click, x, 210, cardW, 300)) {
          game.selectedCar = i;
          startRace();
        }
      });
    }
    if (wasPressed(input, 'Enter', 'Space')) startRace();
    if (wasPressed(input, 'Escape')) game.phase = 'title';
    return;
  }
  if (game.phase === 'racing' || game.phase === 'countdown') {
    if (wasPressed(input, 'KeyP', 'Escape')) game.phase = 'paused';
    return;
  }
  if (game.phase === 'paused') {
    if (wasPressed(input, 'KeyP', 'Escape', 'Enter')) game.phase = 'racing';
    return;
  }
  if (game.phase === 'results') {
    if (wasPressed(input, 'Enter', 'Space') || input.clicks.length > 0) {
      game.phase = 'select';
    }
  }
}

// ---- the loop -----------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  updateMenus();
  update(dt);

  // Draw.
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (game.cars.length > 0) {
    const shakeX = game.camera.shake > 0.3 ? (Math.random() - 0.5) * game.camera.shake : 0;
    const shakeY = game.camera.shake > 0.3 ? (Math.random() - 0.5) * game.camera.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    renderWorld(ctx, game);
    ctx.restore();
  } else {
    // Title backdrop: the circuit on its own, slowly panning.
    const t = now / 1000;
    game.camera.x = 1300 + Math.cos(t * 0.05) * 500;
    game.camera.y = 850 + Math.sin(t * 0.05) * 300;
    renderWorld(ctx, { ...game, cars: [] });
  }
  if (game.phase === 'title') drawTitle(ctx, game);
  else if (game.phase === 'select') drawCarSelect(ctx, game);
  else if (game.phase === 'results') {
    drawHud(ctx, { ...game, message: '', messageUntil: 0 });
    drawResults(ctx, game);
  } else if (game.phase === 'paused') {
    drawHud(ctx, game);
    drawPause(ctx, game);
  } else {
    drawHud(ctx, game);
  }

  endFrameInput(input);
  requestAnimationFrame(frame);
}

// ---- boot ---------------------------------------------------------------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // A staged screenshot: the page chrome stays out of the photograph.
  const help = document.getElementById('help');
  if (help) help.style.display = 'none';
  const stage = document.getElementById('stage');
  if (stage) {
    stage.style.padding = '0';
    stage.style.gap = '0';
  }
  // A staged screenshot: build the field, freeze it in a photogenic state.
  buildField();
  game.shot = shot;
  stageShot(shot, game);
  game.shotStaged = true;
  // In shot mode the race does not advance: the frame is the photograph.
  game.phase = shot === 'end' ? 'results' : game.phase;
  if (shot === 'play') game.phase = 'racing';
  // Hold the staged state: skip the update step for staged shots.
  const stagedFrame = (now) => {
    last = now;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    renderWorld(ctx, game);
    drawHud(ctx, game);
    if (shot === 'end') drawResults(ctx, game);
    requestAnimationFrame(stagedFrame);
  };
  requestAnimationFrame(stagedFrame);
} else {
  requestAnimationFrame(frame);
}

// Expose the state for debugging and for the screenshot helper.
window.__apexDrift = game;
