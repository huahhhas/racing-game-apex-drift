// Apex Drift — input.
// Keyboard (arrows/WASD, space handbrake, R reset, P pause, M mute,
// Enter confirm) and mouse (clickable menus). One object holds the live
// state; the game loop reads it, the screens read the clicks.

export function makeInput() {
  return {
    keys: new Set(),
    up: false, down: false, left: false, right: false,
    handbrake: false,
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
    clicks: [], // {x, y} in canvas pixels, consumed by the screens
  };
}

const KEY_MAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
    const mapped = KEY_MAP[e.code];
    if (mapped) input[mapped] = true;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    const mapped = KEY_MAP[e.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.up = input.down = input.left = input.right = input.handbrake = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.clicks.push({
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    });
  });
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.clicks.length = 0;
}

export function wasPressed(input, ...codes) {
  return codes.some((c) => input.pressed.has(c));
}

// Driving input for the physics step, from the live key state.
export function driveInput(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
  };
}
