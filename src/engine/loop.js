/**
 * Fixed-timestep game loop.
 *
 * Update runs at a constant 60 Hz regardless of display refresh so movement
 * and battle timers behave the same on a 144 Hz monitor as on a 60 Hz one;
 * render runs once per animation frame.
 */

export const STEP_MS = 1000 / 60;

export function createLoop({ update, render, maxCatchUp = 5 }) {
  let raf = null;
  let last = 0;
  let acc = 0;
  let running = false;
  let elapsed = 0;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    let delta = now - last;
    last = now;
    // A backgrounded tab can hand us a huge delta; do not simulate an hour.
    if (delta > 250) delta = 250;
    acc += delta;
    let steps = 0;
    while (acc >= STEP_MS && steps < maxCatchUp) {
      update(STEP_MS, elapsed);
      elapsed += STEP_MS;
      acc -= STEP_MS;
      steps += 1;
    }
    if (steps === maxCatchUp) acc = 0;
    render(acc / STEP_MS, elapsed);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    },
    get running() { return running; },
    get elapsed() { return elapsed; },
  };
}
