[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun · best-racing-game-20261202-2000 rank](https://make.fun/badge/best-racing-game-20261202-2000/huahhhas/racing-game-apex-drift/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun · best-racing-game-20261202-2000 reward](https://make.fun/badge/best-racing-game-20261202-2000/huahhhas/racing-game-apex-drift/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Apex Drift — a tiny grand prix

A complete, original top-down racing game that runs offline in a desktop
browser from static files. No build step, no network, no libraries.

## The race

Five cars, three laps around a circuit with a fast start straight, a top
sweeper, S-curves and a hairpin that rewards braking early. Pick one of
three cars — the balanced Vortex GT, the loose top-speed Falcon S, or the
grippy Badger R — and race four rivals (Mira, Kobo, Sable, Orin) whose pace
rubber-bands so the field stays close for the whole race.

## What you see

- A track you can recognise from one screenshot, with curbs, a grandstand,
  trees and tyre stacks at the hairpin
- A checkered start/finish line, a 3-2-1 light countdown, and a results
  table with lap times
- Lap counter, live position (1st–5th), race clock, best lap, minimap and
  a big speed readout in km/h
- Drifting with tyre smoke and skid marks, sparks on contact, speed lines
  at full throttle, and synthesized engine, skid and music audio (WebAudio,
  no audio files)

## Controls

- **Arrows / WASD** — steer, throttle, brake
- **Space** — handbrake drift
- **R** — reset to the track · **P** — pause · **M** — sound on/off
- **Mouse** — click through the title and car-select menus

## Play it

Serve `game/` with any static server, for example:

```sh
node serve.ts
```

then open http://localhost:8080. Or open `game/index.html` through any
static host.

## Layout

- `game/index.html` + `game/style.css` — the page
- `game/src/config.js` — circuit, cars and race tuning
- `game/src/track.js` — the circuit centreline, curvature, lap math
- `game/src/cars.js` — car models and their drawn silhouettes
- `game/src/physics.js` — arcade driving, drift, collisions
- `game/src/ai.js` — rival racing lines and rubber-banding
- `game/src/audio.js` — synthesized engine, skid, beeps and music
- `game/src/render.js` — track, camera, particles, minimap
- `game/src/hud.js` — HUD, title, car select, results, pause
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged states for the screenshots
- `game/src/main.js` — game loop and race states
- `main.ts` — the make.fun hand-in program
- `screenshots/` — three real renders of the game

## License

MIT — see `LICENSE`.
