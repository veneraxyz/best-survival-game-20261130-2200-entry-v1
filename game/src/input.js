// Keyboard and mouse: held keys, the cursor's world position, and a queue of
// clicks the game loop consumes one per frame. Nothing here knows the rules;
// it only reports what the player's hands did.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = 0; // canvas pixels
    this.mouseY = 0;
    this.clickQueue = []; // {x, y} in canvas pixels, consumed by the game loop
    this.pressedKeys = []; // key codes tapped since last consume, for menus
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.clickQueue.push({ x, y });
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedKeys.push(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  isDown(code) {
    return this.keys.has(code);
  }

  /** Keys tapped since the last call (menus and one-shot actions). */
  consumePressed() {
    const out = this.pressedKeys;
    this.pressedKeys = [];
    return out;
  }

  /** Clicks since the last call, in canvas pixels. */
  consumeClicks() {
    const out = this.clickQueue;
    this.clickQueue = [];
    return out;
  }
}
