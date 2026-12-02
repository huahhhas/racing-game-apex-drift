// Apex Drift — game configuration.
// Every tunable number for the circuit, the cars and the race lives here,
// so the rest of the game reads constants instead of magic numbers.

export const WORLD = { width: 2600, height: 1700 };

// The circuit: control points for the centreline, driven clockwise.
// A fast bottom straight, a right kink, a top sweeper, S-curves and a
// tight hairpin that rewards braking early.
export const TRACK_POINTS = [
  [420, 1290],
  [1100, 1290],
  [1680, 1280],
  [2040, 1120],
  [2160, 820],
  [2060, 520],
  [1760, 360],
  [1380, 310],
  [1100, 390],
  [860, 560],
  [720, 820],
  [520, 1010],
  [360, 1160],
];

export const TRACK = {
  halfWidth: 58,
  curbWidth: 10,
  // Resampled centreline spacing in world pixels.
  sampleStep: 6,
  lapsToWin: 3,
};

// Player car choices: same chassis, three different characters.
// topSpeed is px/s; accel is px/s^2; grip scales lateral hold (1 = neutral);
// drift is how willingly the tail steps out (higher = looser, faster through
// corners, harder to hold).
export const PLAYER_CARS = [
  {
    id: 'vortex',
    name: 'VORTEX GT',
    tag: 'Balanced coupe',
    body: '#e8442e',
    accent: '#ffd23f',
    silhouette: 'coupe',
    topSpeed: 620,
    accel: 430,
    brake: 760,
    grip: 1.0,
    drift: 1.0,
  },
  {
    id: 'falcon',
    name: 'FALCON S',
    tag: 'Top speed, loose tail',
    body: '#2563eb',
    accent: '#7dd3fc',
    silhouette: 'openwheel',
    topSpeed: 690,
    accel: 380,
    brake: 700,
    grip: 0.88,
    drift: 1.35,
  },
  {
    id: 'badger',
    name: 'BADGER R',
    tag: 'Grip and launch',
    body: '#16a34a',
    accent: '#fef08a',
    silhouette: 'hatch',
    topSpeed: 565,
    accel: 520,
    brake: 820,
    grip: 1.18,
    drift: 0.75,
  },
];

// The four AI rivals. Each has a name, a colour and a driving character;
// their pace is tuned so the field stays close for the whole race.
export const AI_DRIVERS = [
  { name: 'MIRA', body: '#f59e0b', silhouette: 'coupe', skill: 0.97, aggression: 0.9 },
  { name: 'KOBO', body: '#a855f7', silhouette: 'hatch', skill: 0.94, aggression: 0.7 },
  { name: 'SABLE', body: '#ec4899', silhouette: 'openwheel', skill: 0.99, aggression: 1.0 },
  { name: 'ORIN', body: '#14b8a6', silhouette: 'coupe', skill: 0.92, aggression: 0.6 },
];

export const RACE = {
  countdownSeconds: 3,
  // Rubber-banding: rivals gain/lose this much pace per 100 px of gap.
  rubberBand: 0.045,
  rubberBandMax: 0.10,
  // AI cornering target speed scale.
  aiCornerScale: 1.0,
  // Off-track (grass) penalties.
  grassMaxSpeed: 260,
  grassAccel: 0.45,
};

export const VIEW = {
  width: 1280,
  height: 800,
  // Camera zoom (world pixels per screen pixel is 1 / zoom).
  zoom: 0.92,
};
