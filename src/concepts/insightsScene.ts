import { COMPACT } from './globeScene';
import { createLines, type Point } from './lineScene';

/* An open book, a signal spreading outward, and a knot of ideas. They grow and fade as reading begins. */

const TAU = Math.PI * 2;

function bookAt(line: number, along: number): Point {
  const x = (along - .5) * 2.7;
  const out = Math.abs(x) / 1.35;
  /* Each page rises from the spine, then falls gently to its edge. Later lines lift like a turning leaf. */
  const page = .62 * Math.sqrt(out) * (1 - out * .62);
  const leaf = x > 0 ? Math.max(0, line - .62) * 1.5 * Math.sin(out * Math.PI * .5) : 0;
  return [x * (1 - leaf * .5), page + leaf - .28, (line - .5) * 1.8];
}

function signalAt(line: number, along: number): Point {
  const radius = .05 + line * 1.42;
  const turn = along * TAU;
  const swell = .34 * Math.cos(radius * 10.5) * Math.exp(-radius * 1.15) + .05 * Math.sin(turn * 3 + radius * 5) * radius;
  return [Math.cos(turn) * radius, swell, Math.sin(turn) * radius];
}

function knotAt(line: number, along: number): Point {
  const t = along * TAU;
  const at = (u: number): Point => [
    (Math.sin(u) + 2 * Math.sin(2 * u)) * .36,
    (Math.cos(u) - 2 * Math.cos(2 * u)) * .36,
    -Math.sin(3 * u) * .4,
  ];
  const here = at(t);
  const next = at(t + .01);
  const ahead = here.map((value, i) => next[i] - value);
  const length = Math.hypot(...ahead);
  const [x, y, z] = ahead.map(value => value / length);
  /* Two directions across the strand, so its lines wrap around it. */
  const flat = Math.hypot(x, y) || 1;
  const side: Point = [-y / flat, x / flat, 0];
  const up: Point = [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]];
  const wrap = line * TAU + t * 2;
  const width = .23;
  return [0, 1, 2].map(i => here[i] + (Math.cos(wrap) * side[i] + Math.sin(wrap) * up[i]) * width) as Point;
}

export function createInsights(holder: HTMLElement, keepClear: HTMLElement | null) {
  const compact = window.matchMedia(COMPACT);
  return createLines(holder, {
    forms: [bookAt, signalAt, knotAt],
    stillForm: 0,
    ink: '#c9d5dd',
    strength: .62,
    glow: true,
    keepClear,
    place(root, { halfWidth, halfHeight, pointerX, pointerY, progress, still }, time) {
      const small = compact.matches;
      const reading = Math.min(1, Math.max(0, progress));
      root.position.set(0, halfHeight * ((small ? -.34 : -.42) + reading * .46), 0);
      root.scale.setScalar(Math.min(halfHeight * (small ? .46 : .5), halfWidth * (small ? .66 : .4)) * (1 + reading * 1.5));
      root.rotation.set(.5 + pointerY * .14 + reading * .35, (still ? .35 : time * .16) + pointerX * .3, 0);
      return 1 - reading * .9;
    },
  });
}
