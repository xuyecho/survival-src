// Input for EMBERFALL: WASD + arrows to move, mouse click (or E) to gather
// and attack, number keys for the craft/build menus, T for the torch, 1/2 to
// eat, C for crafting, B for building, P or Escape to pause.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_BUILD = 8;
export const ACTION_TORCH = 16;
export const ACTION_EAT_BERRIES = 32;
export const ACTION_EAT_COOKED = 64;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 };

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) || e.key === ' ') e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyOf(e)));
  window.addEventListener('blur', () => keys.clear());

  function updateMouse(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (e) => {
    updateMouse(e);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /** -1/0/1 movement on each axis from the keys held this frame. */
  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  /** True while the gather/attack input is held (E key or mouse button). */
  function gathering() {
    return keys.has('e') || mouse.down;
  }

  /** One-shot actions pressed since the last frame; clears the queue. */
  function takeActions() {
    let actions = 0;
    if (pressed.has(' ') || pressed.has('Enter') || mouse.clicked) actions |= ACTION_CONFIRM;
    if (pressed.has('p') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('c')) actions |= ACTION_CRAFT;
    if (pressed.has('b')) actions |= ACTION_BUILD;
    if (pressed.has('t')) actions |= ACTION_TORCH;
    if (pressed.has('1')) actions |= ACTION_EAT_BERRIES;
    if (pressed.has('2')) actions |= ACTION_EAT_COOKED;
    pressed.clear();
    mouse.clicked = false;
    return actions;
  }

  /** A number key 1..9/0 pressed this frame, for menu selection. */
  function takeNumber() {
    for (let i = 1; i <= 9; i += 1) {
      if (pressed.has(String(i))) return i;
    }
    if (pressed.has('0')) return 10;
    return 0;
  }

  return { direction, gathering, takeActions, takeNumber, mouse, keys };
}
