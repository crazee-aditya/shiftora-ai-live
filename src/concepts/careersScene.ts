import { COMPACT, randomizer } from './globeScene';
import { createLines, smooth, type Point } from './lineScene';

/* A globe, a person, a mountain range, and back. */

const TAU = Math.PI * 2;

function globeAt(line: number, along: number): Point {
  const lat = (line - .5) * Math.PI * .985;
  const turn = along * TAU;
  const x = Math.cos(lat) * Math.sin(turn);
  const y = Math.sin(lat);
  return [x * .917 - y * .398, x * .398 + y * .917, Math.cos(lat) * Math.cos(turn)];
}

/* Head and shoulders, crown to chest: [height, front, back, half width]. */
const BUST: [number, number, number, number][] = [
  [1.1, .435, -.63, .44], [.7, .435, -.63, .44], [.55, .435, -.63, .44],
  [.42, .43, -.62, .435], [.3, .41, -.59, .425], [.15, .41, -.54, .41], [0, .4, -.47, .385], [-.12, .395, -.41, .345], [-.24, .39, -.36, .285],
  [-.32, .34, -.34, .225], [-.38, .16, -.335, .195], [-.48, .07, -.335, .185], [-.6, .06, -.35, .195], [-.69, .08, -.385, .27],
  [-.77, .13, -.43, .5], [-.86, .19, -.46, .74], [-.97, .23, -.475, .87], [-1.15, .25, -.47, .93],
];

function bustAt(line: number, along: number): Point {
  const y = -1.15 + line * 2.23;
  let i = 1;
  while (i < BUST.length - 1 && BUST[i][0] > y) i += 1;
  const [above, below] = [BUST[i - 1], BUST[i]];
  const before = BUST[Math.max(0, i - 2)];
  const after = BUST[Math.min(BUST.length - 1, i + 1)];
  const t = Math.max(0, Math.min(1, (above[0] - y) / (above[0] - below[0])));
  /* A smooth curve through the measured heights, with a rounded crown above them. */
  const mix = (n: number) => .5 * (2 * above[n] + (below[n] - before[n]) * t
    + (2 * before[n] - 5 * above[n] + 4 * below[n] - after[n]) * t * t + (3 * above[n] - before[n] - 3 * below[n] + after[n]) * t ** 3);
  const crown = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - .55) / .54) ** 2));
  const turn = along * TAU;
  const face = Math.atan2(Math.sin(turn), Math.cos(turn));
  const bell = (value: number, middle: number, width: number) => Math.exp(-(((value - middle) / width) ** 2));
  /* Features sit around the front of the head: brow, eyes, nose, lips, chin, cheeks. */
  const side = Math.abs(face);
  const noseDepth = y > .07 ? Math.max(0, Math.min(1, (.36 - y) / .27)) : Math.max(0, 1 - (.07 - y) / .05);
  const feature = .035 * bell(y, .42, .05) * bell(side, .3, .34)
    - .05 * bell(y, .3, .055) * bell(side, .44, .17)
    + .17 * noseDepth * bell(face, 0, .12 + .05 * bell(y, .09, .06))
    + .034 * bell(y, -.045, .022) * bell(face, 0, .25)
    + .036 * bell(y, -.108, .025) * bell(face, 0, .22)
    - .018 * bell(y, -.16, .025) * bell(face, 0, .28)
    + .05 * bell(y, -.235, .055) * bell(face, 0, .25)
    + .022 * bell(y, .14, .1) * bell(side, .72, .24);
  /* Ears, seen as two small ridges. */
  const ear = .05 * bell(y, .2, .11) * bell(side, 1.72, .1);
  const depth = (mix(1) - mix(2)) / 2;
  const middle = (mix(1) + mix(2)) / 2;
  return [Math.sin(turn) * (mix(3) * crown + ear), y + .04, middle + Math.cos(turn) * depth * crown + feature];
}

const random = randomizer(5);
const lattice = Array.from({ length: 4096 }, () => random());
function noise(x: number, z: number) {
  const [ix, iz] = [Math.floor(x), Math.floor(z)];
  const [fx, fz] = [smooth(x - ix), smooth(z - iz)];
  const at = (a: number, b: number) => lattice[((a & 63) + (b & 63) * 64)];
  return (at(ix, iz) * (1 - fx) + at(ix + 1, iz) * fx) * (1 - fz) + (at(ix, iz + 1) * (1 - fx) + at(ix + 1, iz + 1) * fx) * fz;
}

function peaksAt(line: number, along: number): Point {
  const x = (along - .5) * 2.25;
  const z = (line - .5) * 1.7;
  let ridge = 0;
  for (let octave = 0, size = 1.5, strength = .55; octave < 5; octave += 1, size *= 2.05, strength *= .48) {
    ridge += (1 - Math.abs(noise(x * size + 20, z * size + 9) * 2 - 1)) * strength;
  }
  const main = Math.exp(-((x - .16) ** 2 * 2.3 + (z + .1) ** 2 * 1.5));
  const second = Math.exp(-((x + .82) ** 2 * 4 + (z - .2) ** 2 * 2.4));
  const edge = Math.max(0, 1 - Math.abs(along - .5) * 2) ** .6;
  return [x, -.78 + (ridge * (main * 1.45 + second * .75) + ridge * .13) * edge, z];
}

export function createCareers(holder: HTMLElement, keepClear: HTMLElement | null) {
  const compact = window.matchMedia(COMPACT);
  return createLines(holder, {
    forms: [globeAt, bustAt, peaksAt],
    stillForm: 1,
    ink: '#11110f',
    strength: .95,
    keepClear,
    place(root, { halfWidth, halfHeight, pointerX, pointerY, still }, time) {
      const small = compact.matches;
      root.position.set(small ? 0 : halfWidth * -.1, small ? 0 : halfHeight * .15, 0);
      root.scale.setScalar(small ? Math.min(halfWidth * .6, halfHeight * .8) : Math.min(halfHeight * .47, halfWidth * .31));
      root.rotation.set(.16 + pointerY * .12, (still ? .8 : .62 + Math.sin(time * .34) * .5) + pointerX * .25, 0);
    },
  });
}
