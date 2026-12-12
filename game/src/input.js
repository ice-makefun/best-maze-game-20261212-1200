// Keyboard, mouse and touch. Held keys give a swim direction; a click or
// tap on open water charts a course the diver follows until you take over
// with the keys. Buttons on overlay screens are reported as clicks in
// view coordinates for main.js to interpret.

import { VIEW_H, VIEW_W } from './config.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.clicks = []; // {x, y} in view coordinates
    this.pressed = new Set(); // one-shot key codes since last drain
    this.touchStart = null;

    window.addEventListener('keydown', (e) => {
      if (KEY_DIRS[e.code] || e.code === 'Space') e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      const [x, y] = this.toView(e);
      this.touchStart = { x, y, at: performance.now() };
    });
    canvas.addEventListener('pointerup', (e) => {
      const [x, y] = this.toView(e);
      this.clicks.push({ x, y });
      this.touchStart = null;
    });
  }

  toView(e) {
    // The 1280x720 view is letterboxed inside the window; undo that here.
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = (rect.width - VIEW_W * scale) / 2;
    const oy = (rect.height - VIEW_H * scale) / 2;
    return [
      (e.clientX - rect.left - ox) / scale,
      (e.clientY - rect.top - oy) / scale,
    ];
  }

  direction() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const d = KEY_DIRS[code];
      if (d) { x += d[0]; y += d[1]; }
    }
    return { x, y };
  }

  get dash() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space');
  }

  /** One-shot keys pressed since the last call. */
  drainPressed() {
    const out = new Set(this.pressed);
    this.pressed.clear();
    return out;
  }

  drainClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}
