// Apex Drift — rendering.
// The world is drawn on one canvas: grass and decoration, the asphalt
// ribbon with red-white curbs, the checkered start line, skid marks,
// particles (smoke, sparks, dust), the cars, and the speed lines that make
// speed visible in the frame. The camera follows the player smoothly.

import { TRACK } from './config.js';
import { centreline, headings, TRACK_LENGTH } from './track.js';
import { drawCar } from './cars.js';

const SAMPLES = centreline.length;

// Decoration placed once, deterministically, so the track looks the same
// every run: trees outside the circuit, tyre stacks at the hairpin, a
// grandstand along the start straight.
const decorations = buildDecorations();

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildDecorations() {
  const rand = seededRandom(20261202);
  const trees = [];
  const stacks = [];
  for (let i = 0; i < SAMPLES; i += 7) {
    const p = centreline[i];
    const h = headings[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    for (const side of [-1, 1]) {
      if (rand() < 0.24) {
        const d = TRACK.halfWidth + 60 + rand() * 260;
        trees.push({ x: p[0] + nx * side * d, y: p[1] + ny * side * d, r: 16 + rand() * 14, shade: rand() });
      }
    }
    // Tyre stacks guard the outside of the hairpin (samples near index 640).
    if (i > 600 && i < 720 && i % 14 === 0) {
      const d = TRACK.halfWidth + 18;
      stacks.push({ x: p[0] - nx * d, y: p[1] - ny * d });
    }
  }
  return { trees, stacks };
}

export function makeParticles() {
  return { smoke: [], sparks: [], marks: [] };
}

export function spawnSmoke(particles, x, y, vx, vy, count) {
  for (let i = 0; i < count; i++) {
    if (particles.smoke.length > 220) return;
    particles.smoke.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: vx * 0.2 + (Math.random() - 0.5) * 30,
      vy: vy * 0.2 + (Math.random() - 0.5) * 30,
      life: 0.7 + Math.random() * 0.5,
      size: 8 + Math.random() * 8,
    });
  }
}

export function spawnSparks(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    if (particles.sparks.length > 120) return;
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 220;
    particles.sparks.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.25 + Math.random() * 0.25,
    });
  }
}

export function addSkidMark(particles, x1, y1, x2, y2) {
  if (particles.marks.length > 600) particles.marks.shift();
  particles.marks.push({ x1, y1, x2, y2, life: 9 });
}

export function updateParticles(particles, dt) {
  for (const p of particles.smoke) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.size += 26 * dt;
  }
  particles.smoke = particles.smoke.filter((p) => p.life > 0);
  for (const p of particles.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles.sparks = particles.sparks.filter((p) => p.life > 0);
  for (const m of particles.marks) m.life -= dt;
  particles.marks = particles.marks.filter((m) => m.life > 0);
}

// ---- the track ----------------------------------------------------------

function drawGrass(ctx, cam) {
  // Mown stripes across the whole world, cheap and readable.
  ctx.fillStyle = '#4c9a3f';
  ctx.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80);
  ctx.fillStyle = '#46913b';
  const stripe = 140;
  const startY = Math.floor((cam.y - 40) / stripe) * stripe;
  for (let y = startY; y < cam.y + cam.h + 40; y += stripe) {
    ctx.fillRect(cam.x - 40, y, cam.w + 80, stripe / 2);
  }
}

function drawAsphalt(ctx) {
  // Asphalt ribbon: a thick dark stroke along the centreline, then a
  // slightly narrower lighter stroke so the edges read as kerb-to-kerb.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(centreline[0][0], centreline[0][1]);
  for (let i = 1; i <= SAMPLES; i++) {
    const p = centreline[i % SAMPLES];
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.strokeStyle = '#3a3f47';
  ctx.lineWidth = TRACK.halfWidth * 2 + 8;
  ctx.stroke();
  ctx.strokeStyle = '#4a4f58';
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(centreline[0][0], centreline[0][1]);
  for (let i = 1; i <= SAMPLES; i++) {
    const p = centreline[i % SAMPLES];
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCurbs(ctx) {
  // Red-white blocks on the outside of the corners: alternate blocks
  // along the centreline wherever the road bends.
  for (let i = 0; i < SAMPLES; i += 4) {
    const p = centreline[i];
    const h = headings[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    let curve = headings[(i + 6) % SAMPLES] - h;
    while (curve > Math.PI) curve -= 2 * Math.PI;
    while (curve < -Math.PI) curve += 2 * Math.PI;
    if (Math.abs(curve) < 0.012) continue;
    const side = curve > 0 ? 1 : -1;
    const d = TRACK.halfWidth + 2;
    ctx.fillStyle = Math.floor(i / 4) % 2 === 0 ? '#d23b2e' : '#f2f2f2';
    ctx.fillRect(p[0] + nx * side * d - 5, p[1] + ny * side * d - 5, 10, 10);
  }
}

function drawStartLine(ctx) {
  // The checkered line across the start straight (sample 0).
  const p = centreline[0];
  const h = headings[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const rows = 2;
  const cols = 12;
  const w = (TRACK.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - rows / 2) * 8;
      const across = (c - cols / 2) * w + w / 2;
      const x = p[0] + Math.cos(h) * along + nx * across;
      const y = p[1] + Math.sin(h) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(x - w / 2, y - 4, w, 8);
    }
  }
}

function drawDecorations(ctx, cam) {
  // Grandstand along the start straight.
  ctx.fillStyle = '#8d99ae';
  ctx.fillRect(300, 1400, 700, 46);
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(300, 1400, 700, 10);
  ctx.fillStyle = '#2b2d42';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APEX DRIFT GRANDSTAND', 650, 1432);
  // Trees.
  for (const t of decorations.trees) {
    if (t.x < cam.x - 60 || t.x > cam.x + cam.w + 60 || t.y < cam.y - 60 || t.y > cam.y + cam.h + 60) continue;
    ctx.fillStyle = t.shade > 0.5 ? '#2f7d32' : '#388e3c';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b5e20';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tyre stacks at the hairpin.
  for (const s of decorations.stacks) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMarks(ctx, particles) {
  ctx.strokeStyle = 'rgba(20,20,20,0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const m of particles.marks) {
    ctx.globalAlpha = Math.min(1, m.life / 3);
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, particles) {
  for (const p of particles.smoke) {
    ctx.globalAlpha = Math.min(0.55, p.life * 0.6);
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of particles.sparks) {
    ctx.globalAlpha = Math.min(1, p.life * 4);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- the frame ----------------------------------------------------------

export function renderWorld(ctx, state) {
  const { camera, particles, cars, view } = state;
  const cam = {
    x: camera.x - view.width / 2 / camera.zoom,
    y: camera.y - view.height / 2 / camera.zoom,
    w: view.width / camera.zoom,
    h: view.height / camera.zoom,
  };
  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGrass(ctx, cam);
  drawAsphalt(ctx);
  drawCurbs(ctx);
  drawStartLine(ctx);
  drawDecorations(ctx, cam);
  drawMarks(ctx, particles);
  for (const car of cars) drawCar(ctx, car);
  drawParticles(ctx, particles);
  ctx.restore();

  // Speed lines at the screen edge when the player is flat out.
  const player = cars[0];
  if (player && Math.abs(player.speed) > 480) {
    const strength = (Math.abs(player.speed) - 480) / 220;
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = ((i * 137 + Math.floor(performance.now() / 16) * 9) % view.height);
      const x = i % 2 === 0 ? 0 : view.width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 2 === 0 ? 46 : -46), y);
      ctx.stroke();
    }
  }
}

// A small map of the whole circuit in the corner, with dots for the cars.
export function drawMinimap(ctx, cars, x, y, scale) {
  const w = 2600 * scale;
  const h = 1700 * scale;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2f2f2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 4) {
    const p = centreline[i % SAMPLES];
    const px = x + p[0] * scale;
    const py = y + p[1] * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.body;
    ctx.beginPath();
    ctx.arc(x + car.x * scale, y + car.y * scale, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}
