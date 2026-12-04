// Input: one job — keyboard and mouse state, with edges reported once.
// The game reads `keys` every frame and drains `pressed` edges itself.

export function createInput(canvas) {
  const keys = {};
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const GAME_KEYS = [
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft',
    'ArrowRight', 'Space', 'KeyE', 'KeyM', 'KeyP', 'KeyR', 'Enter', 'Escape',
  ];

  function onKeyDown(e) {
    if (!GAME_KEYS.includes(e.code)) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys[e.code] = true;
  }
  function onKeyUp(e) {
    keys[e.code] = false;
  }
  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }
  function onMouseMove(e) {
    const p = canvasPos(e);
    mouse.x = p.x; mouse.y = p.y;
  }
  function onMouseDown(e) {
    const p = canvasPos(e);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  }
  function onMouseUp(e) {
    const p = canvasPos(e);
    mouse.x = p.x; mouse.y = p.y; mouse.down = false;
    mouse.clicked = true; mouse.clickX = p.x; mouse.clickY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);

  return {
    keys, pressed, mouse,
    // Snapshot the held keys the flight model reads.
    flight() {
      return {
        thrust: !!(keys.KeyW || keys.ArrowUp),
        left: !!(keys.KeyA || keys.ArrowLeft),
        right: !!(keys.KeyD || keys.ArrowRight),
        brake: !!(keys.KeyS || keys.ArrowDown),
      };
    },
    // True once for the frame the key went down.
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
