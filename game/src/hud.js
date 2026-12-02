// Apex Drift — the HUD and the screens.
// Everything the player reads lives off the road: lap and position top
// left, the clock top right, a big speed readout bottom right, the minimap
// bottom left, and the countdown lights dead centre. Title, car select,
// pause and results are full screens drawn on the same canvas.

import { TRACK } from './config.js';
import { kmh } from './cars.js';
import { drawMinimap } from './render.js';

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHud(ctx, state) {
  const { view, player, cars, raceTime, message, messageUntil } = state;
  const pos = racePosition(cars, player);

  // Lap + position, top left.
  panel(ctx, 16, 14, 210, 74);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TRACK.lapsToWin)}/${TRACK.lapsToWin}`, 30, 44);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd23f' : '#ffffff';
  ctx.fillText(ordinal(pos), 30, 72);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px sans-serif';
  ctx.fillText(`of ${cars.length}`, 78, 72);

  // Clock, top right.
  panel(ctx, view.width - 226, 14, 210, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(formatTime(raceTime), view.width - 30, 44);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '15px sans-serif';
  ctx.fillText(`BEST ${formatTime(player.bestLapTime)}`, view.width - 30, 70);

  // Speed, bottom right — big, so it reads at a glance.
  panel(ctx, view.width - 216, view.height - 104, 200, 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.offTrack ? '#ffb020' : '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(String(kmh(player)), view.width - 66, view.height - 42);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', view.width - 30, view.height - 42);
  if (player.offTrack) {
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('OFF TRACK', view.width - 30, view.height - 22);
  }

  // Minimap, bottom left.
  drawMinimap(ctx, cars, 24, view.height - 150, 0.075);

  // Centre message (FINAL LAP, WRONG WAY, FINISH...).
  if (message && performance.now() < messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(message, view.width / 2, 150);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(message, view.width / 2, 150);
  }

  // Countdown lights, dead centre.
  if (state.phase === 'countdown') {
    const lit = 3 - Math.floor(state.countdownLeft);
    const cx = view.width / 2;
    const cy = view.height / 2 - 60;
    panel(ctx, cx - 150, cy - 46, 300, 92);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 90 + i * 90, cy, 30, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#ff2e2e' : '#3a2020';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GET READY', cx, cy + 78);
  }
}

export function racePosition(cars, player) {
  if (player.finished) {
    // Final order: finished cars by finish time, then the rest by progress.
    const finished = cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
    const idx = finished.indexOf(player);
    if (idx >= 0) return idx + 1;
  }
  const sorted = [...cars].sort((a, b) => b.totalProgress - a.totalProgress);
  return sorted.indexOf(player) + 1;
}

// ---- screens ------------------------------------------------------------

function titleText(ctx, view, y, text, size, color) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(text, view.width / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(text, view.width / 2, y);
}

export function drawTitle(ctx, state) {
  const { view } = state;
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  titleText(ctx, view, 190, 'APEX DRIFT', 84, '#ffd23f');
  titleText(ctx, view, 250, 'a tiny grand prix · 3 laps · 5 cars', 24, '#ffffff');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dbe7f3';
  ctx.font = '20px sans-serif';
  const lines = [
    'Out-brake the field into the hairpin, drift the S-curves,',
    'and hold the lead down the start straight.',
    '',
    'ARROWS / WASD — steer & throttle      SPACE — handbrake drift',
    'R — reset to track      P — pause      M — sound on/off',
    'Mouse — click the menus',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.width / 2, 330 + i * 32));
  titleText(ctx, view, 600, 'PRESS ENTER OR CLICK TO RACE', 28, '#7dd3fc');
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px sans-serif';
  ctx.fillText('Best with keyboard · runs offline · no install', view.width / 2, 650);
}

export function drawCarSelect(ctx, state) {
  const { view, cars: defs, selectedCar } = state;
  ctx.fillStyle = 'rgba(6,10,18,0.66)';
  ctx.fillRect(0, 0, view.width, view.height);
  titleText(ctx, view, 130, 'CHOOSE YOUR CAR', 52, '#ffffff');
  const cardW = 300;
  const gap = 40;
  const total = defs.length * cardW + (defs.length - 1) * gap;
  const startX = (view.width - total) / 2;
  defs.forEach((def, i) => {
    const x = startX + i * (cardW + gap);
    const y = 210;
    const selected = i === selectedCar;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.18)' : 'rgba(8,12,20,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 300, 16);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Car silhouette, drawn large.
    ctx.save();
    ctx.translate(x + cardW / 2, y + 120);
    ctx.scale(2.4, 2.4);
    ctx.rotate(0);
    ctx.fillStyle = def.body;
    ctx.beginPath();
    if (def.silhouette === 'openwheel') {
      ctx.moveTo(25, 0);
      ctx.lineTo(14, -7);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-25, -10);
      ctx.lineTo(-25, 10);
      ctx.lineTo(-14, 8);
      ctx.lineTo(14, 7);
      ctx.closePath();
    } else if (def.silhouette === 'hatch') {
      ctx.roundRect(-23, -12, 46, 24, 7);
    } else {
      ctx.moveTo(23, 0);
      ctx.quadraticCurveTo(16, -12, 2, -12);
      ctx.lineTo(-16, -11);
      ctx.quadraticCurveTo(-23, -10, -23, 0);
      ctx.quadraticCurveTo(-23, 10, -16, 11);
      ctx.lineTo(2, 12);
      ctx.quadraticCurveTo(16, 12, 23, 0);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(def.name, x + cardW / 2, y + 210);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '17px sans-serif';
    ctx.fillText(def.tag, x + cardW / 2, y + 238);
    ctx.fillStyle = '#dbe7f3';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Top speed ${Math.round(def.topSpeed * 0.42)} km/h`, x + cardW / 2, y + 268);
    if (selected) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('◀  ▶ to change · ENTER to race', view.width / 2, 580);
    }
  });
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a card or use ← → then ENTER', view.width / 2, 620);
}

export function drawResults(ctx, state) {
  const { view, cars, player } = state;
  const pos = racePosition(cars, player);
  ctx.fillStyle = 'rgba(6,10,18,0.62)';
  ctx.fillRect(0, 0, view.width, view.height);
  titleText(ctx, view, 150, pos === 1 ? 'YOU WIN!' : `FINISH — ${ordinal(pos)}`, 64, pos === 1 ? '#ffd23f' : '#ffffff');
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  const x = view.width / 2 - 260;
  const panelH = 100 + order.length * 44;
  panel(ctx, x, 200, 520, panelH);
  ctx.textAlign = 'left';
  order.forEach((car, i) => {
    const y = 240 + i * 44;
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.arc(x + 40, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${i + 1}. ${car.name}${car.isPlayer ? '  (YOU)' : ''}`, x + 62, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '18px sans-serif';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : '—', x + 490, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Your best lap ${formatTime(player.bestLapTime)}`, view.width / 2, 200 + panelH - 18);
  titleText(ctx, view, 200 + panelH + 64, 'ENTER — RACE AGAIN', 26, '#7dd3fc');
}

export function drawPause(ctx, state) {
  const { view } = state;
  ctx.fillStyle = 'rgba(6,10,18,0.6)';
  ctx.fillRect(0, 0, view.width, view.height);
  titleText(ctx, view, 300, 'PAUSED', 56, '#ffffff');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dbe7f3';
  ctx.font = '20px sans-serif';
  const lines = [
    'ARROWS / WASD — drive      SPACE — handbrake drift',
    'R — reset to track      M — sound      P / ESC — resume',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.width / 2, 380 + i * 32));
}
