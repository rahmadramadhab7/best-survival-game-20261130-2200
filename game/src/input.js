// Keyboard and mouse: WASD or arrows to move, E to gather, Space or click
// to swing the axe, Q for the craft panel, B to eat, C to cook at the fire.
// The driver hands step() one plain input object per frame.
export function createInput(canvas) {
  const keys = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  const pressed = new Set();

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    keys.add(event.key.toLowerCase());
    pressed.add(event.key.toLowerCase());
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouseDown(event) {
    mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }
  function onMouseUp() {
    mouseDown = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function take(key) {
    const had = pressed.has(key);
    pressed.delete(key);
    return had;
  }

  return {
    /** One input object for this frame; edge-triggered keys fire once. */
    read(player) {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      const input = {
        moveX: (right ? 1 : 0) - (left ? 1 : 0),
        moveY: (down ? 1 : 0) - (up ? 1 : 0),
        gather: keys.has('e'),
        attack: take(' ') || mouseDown,
        craft: null,
        cook: take('c'),
        eat: take('b'),
        toggleCraft: take('q'),
      };
      if (take('1')) input.craft = 'campfire';
      else if (take('2')) input.craft = 'torch';
      else if (take('3')) input.craft = 'axe';
      if (mouseDown && player) {
        const rect = canvas.getBoundingClientRect();
        const scale = rect.width / canvas.width;
        const wx = (mouseX - rect.left) / scale;
        const wy = (mouseY - rect.top) / scale;
        player.facing = Math.atan2(wy - canvas.height / 2, wx - canvas.width / 2);
      }
      return input;
    },
  };
}
