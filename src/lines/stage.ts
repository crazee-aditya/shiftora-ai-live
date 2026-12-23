import { ease, near } from './motion';

/* Runs one picture: when to draw, what to draw next, and when to rest. The medium does the drawing. */

/** What a medium needs to know to draw one frame. Lengths are in device pixels. */
export interface Moment {
  from: number;
  to: number;
  /** 0 shows `from`, 1 shows `to`. */
  mix: number;
  /** 0 is a blank sheet, 1 is fully drawn. */
  drawn: number;
  /** 0 is all lines, 1 is the photograph itself. */
  real: number;
  time: number;
  lean: number;
  touch: { x: number; y: number; strength: number };
}

export interface Medium {
  /** Resolves once this picture can be drawn. */
  load(index: number): Promise<void>;
  /**
   * `ratio` is device pixels per CSS pixel. Returns a promise if it has to wait, and is asked again once that is kept.
   * If the promise is broken, it can't draw any more.
   */
  draw(moment: Moment, width: number, height: number, ratio: number): void | Promise<unknown>;
  dispose(): void;
}

export interface StageOptions {
  /** How many pictures there are. */
  count: number;
  /** Settles into the photograph itself once a picture has arrived. */
  settles?: boolean;
  /** Whether the first picture already has. */
  settled?: boolean;
  /** Seconds on each picture before moving on by itself. Give the page a pause button when using this. */
  dwell?: number;
  /** Seconds the first picture takes to draw itself in. At 0 it is there from the start. */
  opens?: number;
  /** Seconds to wait before it does. */
  delay?: number;
  /** The picture to begin with. */
  first?: number;
  /** Called as the lines start to form a picture. */
  onShow?(index: number): void;
  onReady?(): void;
  /** Called if none of the pictures can be loaded, or drawing stops for good. Gives the picture that belongs there. */
  onFail?(index: number): void;
}

export interface Stage {
  /** `rest` is how long a cursor has to stay before it gets an answer, in milliseconds: passing over an entry isn't asking for it. */
  show(index: number, rest?: number): void;
  release(): void;
  setPaused(paused: boolean): void;
  setStill(still: boolean): void;
  setVisible(visible: boolean): void;
  setReal(real: number): void;
  setPointer(x: number, y: number, inside: boolean): void;
  dispose(): void;
}

const OPENING = 1.5;
const CHANGE = 1.7;
const ASKED = 1.05;

/** Long enough to cross an entry on the way to another, too short to notice as a wait. */
export const REST = 120;

/** Returns null when this browser can't draw the lines, so the page keeps its plain version. */
export function createStage(holder: HTMLElement, make: (canvas: HTMLCanvasElement) => Medium | null, options: StageOptions): Stage | null {
  const { count, settles = false, settled = false, dwell = 0, opens = OPENING, delay = 0, first = 0, onShow, onReady, onFail } = options;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const medium = make(canvas);
  if (!medium) return null;

  let width = 0;
  let height = 0;
  let ratio = 1;
  let quality = 1;
  let frame = 0;
  let previous = 0;
  let time = 0;
  let sway = 0;
  let still = false;
  let paused = false;
  let visible = false;
  let ready = false;
  let waited = false;
  let disposed = false;

  let shown = first;
  let next = first;
  let mix = 0;
  let speed = CHANGE;
  let wanted = -1;
  let held = false;
  let answer = 0;
  let rested = 0;
  /* Pictures passed over because they didn't load. */
  let passed = 0;
  let drawn = opens ? 0 : 1;
  let waiting = delay;
  let real = settles && settled ? 1 : 0;
  let realTarget = settles ? 1 : 0;
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, inside: false, strength: 0, lean: 0 };

  const paint = () => {
    if (!ready || !width || waited || disposed) return;
    const late = medium.draw({
      from: shown, to: next, mix: next === shown ? 0 : mix, drawn, real: ease(real), time,
      lean: (pointer.lean + (still ? 0 : Math.sin(sway * .42) * 9)) * ratio,
      touch: { x: pointer.x * ratio, y: pointer.y * ratio, strength: pointer.strength },
    }, width, height, ratio);
    if (!late) return;
    waited = true;
    late.then(() => { waited = false; paint(); }, () => { waited = false; if (!disposed) onFail?.(next); });
  };

  /* Begins a change once its picture is ready. The latest request wins. */
  const begin = (index: number, seconds: number) => {
    if (index === shown && next === shown) return;
    medium.load(index).then(() => {
      /* A change that began meanwhile finishes first, and then answers this. */
      if (disposed || wanted !== index || next !== shown) return;
      wanted = -1;
      if (still) {
        shown = next = index;
        mix = 0;
        onShow?.(index);
        paint();
        return;
      }
      next = index;
      mix = 0;
      speed = seconds;
      rested = passed = 0;
      onShow?.(index);
      wake();
    }).catch(() => {
      if (wanted !== index) return;
      wanted = -1;
      rested = 0;
      passed = (passed + 1) % Math.max(1, count - 1);
      paint();
    });
  };
  const ask = (index: number, seconds: number) => {
    wanted = index;
    if (next === shown) begin(index, seconds);
    /* A change is already under way: let it finish quickly, then answer. */
    else speed = Math.min(speed, .5);
  };

  /*
   * Late frames get fewer pixels. If that doesn't bring them back on time, the browser is saving power rather than
   * struggling, and the lines return to full sharpness.
   */
  const pace = { frames: 0, seconds: 0, before: 0, capped: false };
  const keepPace = (elapsed: number) => {
    if (pace.capped || elapsed <= 0 || elapsed > .12) return;
    pace.seconds += elapsed;
    pace.frames += 1;
    if (pace.frames < 24) return;
    const now = pace.seconds / pace.frames;
    pace.frames = pace.seconds = 0;
    if (pace.before && now > pace.before * .85) {
      pace.capped = true;
      quality += .25;
    } else if (now > .024 && quality > .5) {
      pace.before = now;
      quality -= .25;
    } else {
      pace.before = 0;
      return;
    }
    resize();
  };

  const tick = (stamp: number) => {
    const elapsed = previous ? (stamp - previous) / 1000 : 1 / 60;
    previous = stamp;
    keepPace(elapsed);
    const delta = Math.min(.05, elapsed);
    time += delta;
    /* Only pictures with a pause button keep moving at rest, and pausing holds them where they are. */
    if (dwell && !paused) sway += delta;
    let busy = false;

    if (drawn < 1) {
      if (waiting > 0) waiting -= delta;
      else drawn = Math.min(1, drawn + delta / opens);
      busy = true;
    }
    if (next !== shown) {
      mix = Math.min(1, mix + delta / speed);
      busy = true;
      if (mix >= 1) {
        shown = next;
        mix = 0;
        if (wanted >= 0) begin(wanted, ASKED);
      }
    }
    const goal = next !== shown || drawn < 1 ? 0 : realTarget;
    if (Math.abs(goal - real) > .002) {
      /* The photo gives way quickly and returns slowly. */
      real = goal < real ? Math.max(goal, real - delta / .45) : Math.min(goal, real + delta / 1.3);
      busy = true;
    } else real = goal;

    const strength = pointer.inside ? 1 : 0;
    if (pointer.inside || pointer.strength > .003) {
      pointer.strength = near(pointer.strength, strength, 5, delta);
      pointer.x = near(pointer.x, pointer.toX, 9, delta);
      pointer.y = near(pointer.y, pointer.toY, 9, delta);
      busy ||= Math.abs(pointer.strength - strength) > .003 || Math.hypot(pointer.x - pointer.toX, pointer.y - pointer.toY) > .4;
    } else pointer.strength = 0;
    const lean = pointer.inside && ratio ? (pointer.toX / (width / ratio) - .5) * -26 : 0;
    if (Math.abs(lean - pointer.lean) > .05) {
      pointer.lean = near(pointer.lean, lean, 3, delta);
      busy = true;
    }

    const alive = !!dwell && !paused && real < 1;
    if (dwell && !paused && !held && next === shown && drawn >= 1) {
      rested += delta;
      if (rested > dwell && wanted < 0) ask((shown + 1 + passed) % count, CHANGE);
    }
    paint();
    frame = visible && !still && (busy || alive) ? requestAnimationFrame(tick) : 0;
    if (!frame) previous = 0;
  };
  function wake() {
    if (disposed || !ready || frame) return;
    if (still) paint();
    else if (visible) {
      previous = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  function resize(entry?: ResizeObserverEntry) {
    const box = entry?.devicePixelContentBoxSize?.[0];
    const screen = window.devicePixelRatio || 1;
    const expected = [canvas.clientWidth * screen, canvas.clientHeight * screen];
    /* Drawing at the screen's own pixels keeps thin lines sharp. Dense or slow screens get fewer. */
    const exact = box && Math.abs(box.inlineSize - expected[0]) < 2 ? [box.inlineSize, box.blockSize] : expected;
    const share = Math.min(1, Math.min(2, screen) * quality / screen);
    const w = Math.round(exact[0] * share);
    const h = Math.round(exact[1] * share);
    if (!w || !h) return;
    ratio = w / Math.max(1, canvas.clientWidth);
    if (w !== width || h !== height) {
      width = canvas.width = w;
      height = canvas.height = h;
      paint();
    }
  }
  const observer = new ResizeObserver(([entry]) => resize(entry));

  holder.append(canvas);
  try { observer.observe(canvas, { box: 'device-pixel-content-box' }); } catch { observer.observe(canvas); }
  resize();
  /* When a graphics chip restarts, the browser clears what was drawn and asks for it again. */
  canvas.addEventListener('contextrestored', wake);

  /* Begins with the first picture that loads. */
  const open = (index: number, tries: number) => {
    medium.load(index).then(() => {
      if (disposed) return;
      ready = true;
      if (index !== first) {
        if (next === shown) next = index;
        shown = index;
        onShow?.(next);
      }
      if (still) drawn = 1;
      paint();
      onReady?.();
      wake();
      /* The next picture is fetched only after this one is on screen. */
      if (count > 1) window.setTimeout(() => { if (!disposed) void medium.load((index + 1) % count).catch(() => undefined); }, opens * 1000);
    }).catch(() => {
      if (disposed) return;
      if (tries > 1) open((index + 1) % count, tries - 1);
      else onFail?.(first);
    });
  };
  open(first, count);

  const request = (index: number) => {
    if (index === (next === shown ? shown : next)) { wanted = -1; return; }
    ask(index, ASKED);
    wake();
  };

  return {
    show(index, rest = 0) {
      held = true;
      rested = 0;
      window.clearTimeout(answer);
      if (rest) answer = window.setTimeout(request, rest, index);
      else request(index);
    },
    release() { window.clearTimeout(answer); held = false; rested = 0; wake(); },
    setPaused(value) { paused = value; rested = 0; wake(); },
    setStill(value) {
      if (value === still) return;
      still = value;
      if (still) {
        cancelAnimationFrame(frame);
        frame = 0;
        drawn = 1;
        shown = next;
        mix = 0;
        real = realTarget;
        pointer.strength = pointer.lean = 0;
      }
      wake();
    },
    setVisible(value) {
      visible = value;
      if (visible) wake();
      else { cancelAnimationFrame(frame); frame = 0; }
    },
    setReal(value) {
      realTarget = value;
      if (still) real = value;
      wake();
    },
    setPointer(x, y, inside) {
      if (inside && !pointer.inside && pointer.strength < .05) { pointer.x = x; pointer.y = y; }
      /* Once the cursor has left, the lines settle where it was. */
      if (inside) { pointer.toX = x; pointer.toY = y; }
      pointer.inside = inside;
      wake();
    },
    dispose() {
      disposed = true;
      window.clearTimeout(answer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      medium.dispose();
      canvas.remove();
    },
  };
}
