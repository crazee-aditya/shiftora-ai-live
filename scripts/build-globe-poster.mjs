// Draws the homepage globe's first frame as two small SVGs, so the outline is on
// the page before any 3D code loads. The canvas then takes over in the same place.
// Run again after changing the hero state, first angle, tilt or camera in globeScene.ts:
//   node scripts/build-globe-poster.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Euler, Matrix4, Vector3 } from 'three';

const RAD = Math.PI / 180;
const HALF = 10 * Math.tan(14 * RAD);
const FIRST_ANGLE = 0.3;
const SIDE = 1.5; // Must match the poster size in globe-journey.css.
// Coasts are drawn at 1.007: the land's height in globeScene.ts (R.land) plus .002.

const rings = JSON.parse(readFileSync('src/concepts/globeLand.json', 'utf8')).map((values) => {
  const ring = [];
  for (let i = 0, lon = 0, lat = 0; i < values.length; i += 2) ring.push([(lon += values[i]) / 20, (lat += values[i + 1]) / 20]);
  return ring;
});
const direction = (lon, lat, radius) => new Vector3(
  Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD),
).multiplyScalar(radius);

// right and bottom: how much of the drawing the page can ever show, in thousandths.
// thin: the canvas's line width on sharp screens, in CSS pixels (1 / its pixel ratio).
function poster({ file, aspect, x, y, s, look, unit, right, bottom, thin }) {
  const halfWidth = HALF * aspect;
  const size = unit(halfWidth);
  const centre = new Vector3(x * halfWidth, y * HALF, 0);
  const model = new Matrix4().makeTranslation(centre)
    .multiply(new Matrix4().makeRotationFromEuler(new Euler(look, 0, 0)))
    .multiply(new Matrix4().makeRotationZ(-23.4 * RAD))
    .multiply(new Matrix4().makeRotationY(FIRST_ANGLE))
    .multiply(new Matrix4().makeScale(s * size, s * size, s * size));
  const scale = 1000 / (SIDE * 2 * size);
  const project = (point) => {
    const at = point.clone().applyMatrix4(model);
    const normal = at.clone().sub(centre).normalize();
    const facing = normal.dot(new Vector3(0, 0, 10).sub(at).normalize());
    const depth = 10 / (10 - at.z);
    return { x: 500 + (at.x * depth - centre.x) * scale, y: 500 - (at.y * depth - centre.y) * scale, facing };
  };
  // Lines facing away are fainter; a few steps are enough to match the canvas.
  // Coordinates are whole quarter-units, written relative to each other to stay small.
  const paths = new Map();
  const draw = (all, strength) => {
    const shown = all.map((point) => (point && point.x < right && point.y < bottom ? point : null));
    let kept = null;
    const points = shown.filter((point, i) => {
      if (!point || !kept || !shown[i + 1] || Math.hypot(point.x - kept.x, point.y - kept.y) > 1.6) { kept = point; return true; }
      return false;
    }).map((point) => point && { x: Math.round(point.x * 4), y: Math.round(point.y * 4), facing: point.facing });
    let last = '';
    for (let i = 0; i < points.length - 1; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      if (!a || !b) { last = ''; continue; }
      const t = Math.min(1, Math.max(0, ((a.facing + b.facing) / 2 + 0.08) / 0.36));
      const step = Math.round(t * t * (3 - 2 * t) * 4) / 4;
      const alpha = (strength * (0.14 + 0.86 * step)).toFixed(3);
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const move = `${dx}${dy < 0 ? '' : ' '}${dy}`;
      const next = last === alpha ? (dx < 0 ? move : ` ${move}`) : `M${a.x} ${a.y}l${move}`;
      paths.set(alpha, (paths.get(alpha) ?? '') + next);
      last = alpha;
    }
  };
  for (const ring of rings) {
    const edge = ([lon, lat]) => lat < -89 || Math.abs(lon) > 179.8;
    draw(ring.map((point, i) => (edge(point) && (edge(ring[i + 1] ?? point) || edge(ring[i - 1] ?? point)) ? null : project(direction(point[0], point[1], 1.007)))), 0.42);
  }
  const steps = (from, to, by) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
  for (const lon of steps(-180, 165, 15)) draw(steps(-75, 75, 3).map((lat) => project(direction(lon, lat, 0.99))), 0.2);
  for (const lat of steps(-75, 75, 15)) draw(steps(-180, 180, 3).map((lon) => project(direction(lon, lat, 0.99))), 0.2);

  const body = [...paths].map(([alpha, d]) => `<path stroke-opacity="${alpha}" d="${d}"/>`).join('');
  // Lines are one screen pixel wide at any size, like the canvas's own, so nothing changes weight when it takes over.
  // Each drawing is saved twice: for ordinary screens, and (-fine) for sharp ones, where a pixel is narrower.
  for (const [name, width] of [[file, 1], [file.replace('.svg', '-fine.svg'), thin]]) {
    const style = `<style>path{vector-effect:non-scaling-stroke;stroke-width:${width}px}</style>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4000 4000" fill="none" stroke="#11110f" stroke-linejoin="round">${style}${body}</svg>\n`;
    writeFileSync(`public/${name}`, svg);
    console.log(name, svg.length, 'bytes');
  }
}

poster({ file: 'globe-outline.svg', aspect: 1.6, x: 0.66, y: -0.8, s: 1.16, look: 0.3, unit: (w) => Math.min(HALF, w * 0.72), right: 810, bottom: 650, thin: 0.5 });
// Small screens show the whole globe, centred under the opening words. globe-journey.css sets its place and size.
poster({ file: 'globe-outline-small.svg', aspect: 390 / 1030, x: 0, y: -0.148, s: 0.92, look: 0.16, unit: (w) => w, right: 1000, bottom: 1000, thin: 0.57 });
