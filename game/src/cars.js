// Apex Drift — the cars.
// A car is a small state object (position, heading, speed, drift) plus a
// drawing routine. Three silhouettes tell the cars apart at a glance:
// coupe (long nose, closed wheels), open-wheel (exposed wheels, wings),
// hatch (short, upright tail). All art is drawn in code — no images.

export function makeCar(def, isPlayer) {
  return {
    name: def.name,
    body: def.body,
    accent: def.accent ?? '#ffffff',
    silhouette: def.silhouette,
    topSpeed: def.topSpeed ?? 600,
    accel: def.accel ?? 420,
    brake: def.brake ?? 760,
    grip: def.grip ?? 1.0,
    drift: def.drift ?? 1.0,
    skill: def.skill ?? 1.0,
    aggression: def.aggression ?? 0.8,
    isPlayer: !!isPlayer,
    // Dynamic state.
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    speed: 0,
    driftAmount: 0,
    offTrack: false,
    // Race state.
    sample: 0, lap: 1, totalProgress: 0, finished: false,
    lapStartTime: 0, lastLapTime: 0, bestLapTime: 0, finishTime: 0,
    raceLineOffset: 0,
    steerVisual: 0,
  };
}

// Speed in km/h for the HUD: world px/s mapped to a believable road speed.
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * 0.42);
}

// ---- drawing ------------------------------------------------------------
// Cars face +X in local space; the renderer rotates the context.
// Length ~46 px, width ~24 px, drawn at world scale.

function drawWheels(ctx, len, wid, openWheel) {
  ctx.fillStyle = '#111318';
  const wheelLen = openWheel ? 11 : 9;
  const wheelWid = openWheel ? 6 : 5;
  const xs = [-len * 0.32, len * 0.32];
  const ys = [-wid / 2 - 1, wid / 2 - 1];
  for (const x of xs) {
    for (const y of ys) {
      ctx.fillRect(x - wheelLen / 2, y - wheelWid / 2 + (y < 0 ? 0 : 0), wheelLen, wheelWid);
    }
  }
}

function bodyPath(ctx, len, wid, silhouette) {
  ctx.beginPath();
  if (silhouette === 'openwheel') {
    // Narrow dart with a wide rear wing and a pointed nose.
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len * 0.28, -wid * 0.28);
    ctx.lineTo(-len * 0.28, -wid * 0.3);
    ctx.lineTo(-len / 2, -wid * 0.42);
    ctx.lineTo(-len / 2, wid * 0.42);
    ctx.lineTo(-len * 0.28, wid * 0.3);
    ctx.lineTo(len * 0.28, wid * 0.28);
    ctx.closePath();
  } else if (silhouette === 'hatch') {
    // Short body, blunt nose, upright tail.
    const r = 7;
    ctx.moveTo(len / 2 - r, -wid / 2);
    ctx.quadraticCurveTo(len / 2, -wid / 2, len / 2, -wid / 2 + r);
    ctx.lineTo(len / 2, wid / 2 - r);
    ctx.quadraticCurveTo(len / 2, wid / 2, len / 2 - r, wid / 2);
    ctx.lineTo(-len / 2 + 4, wid / 2);
    ctx.lineTo(-len / 2, wid / 2 - 5);
    ctx.lineTo(-len / 2, -wid / 2 + 5);
    ctx.lineTo(-len / 2 + 4, -wid / 2);
    ctx.closePath();
  } else {
    // Coupe: long nose, tapered tail.
    ctx.moveTo(len / 2, 0);
    ctx.quadraticCurveTo(len * 0.34, -wid / 2, len * 0.05, -wid / 2);
    ctx.lineTo(-len * 0.32, -wid * 0.44);
    ctx.quadraticCurveTo(-len / 2, -wid * 0.4, -len / 2, 0);
    ctx.quadraticCurveTo(-len / 2, wid * 0.4, -len * 0.32, wid * 0.44);
    ctx.lineTo(len * 0.05, wid / 2);
    ctx.quadraticCurveTo(len * 0.34, wid / 2, len / 2, 0);
    ctx.closePath();
  }
}

export function drawCar(ctx, car) {
  const len = car.silhouette === 'openwheel' ? 50 : 46;
  const wid = car.silhouette === 'openwheel' ? 22 : 24;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow under the car.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, len * 0.52, wid * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  drawWheels(ctx, len, wid, car.silhouette === 'openwheel');
  // Body.
  bodyPath(ctx, len, wid, car.silhouette);
  ctx.fillStyle = car.body;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.stroke();
  // Accent stripe down the spine.
  ctx.fillStyle = car.accent;
  if (car.silhouette === 'openwheel') {
    ctx.fillRect(-len * 0.3, -2.5, len * 0.62, 5);
    // Front and rear wings.
    ctx.fillStyle = car.body;
    ctx.fillRect(len * 0.42, -wid / 2 - 2, 4, wid + 4);
    ctx.fillRect(-len / 2 - 2, -wid / 2 - 3, 4, wid + 6);
  } else {
    ctx.fillRect(-len * 0.28, -3, len * 0.6, 6);
  }
  // Cockpit / windshield.
  ctx.fillStyle = '#101826';
  if (car.silhouette === 'hatch') {
    ctx.beginPath();
    ctx.roundRect(-4, -wid * 0.32, 16, wid * 0.64, 4);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(2, 0, 9, wid * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Headlights.
  ctx.fillStyle = '#fff7cc';
  ctx.fillRect(len / 2 - 3, -wid * 0.32, 3, 4);
  ctx.fillRect(len / 2 - 3, wid * 0.32 - 4, 3, 4);
  // Player marker: a small white chevron above the roof.
  if (car.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-2, -wid / 2 - 9);
    ctx.lineTo(5, -wid / 2 - 16);
    ctx.lineTo(12, -wid / 2 - 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
