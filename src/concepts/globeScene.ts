import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group,
  LinearFilter, LinearMipmapLinearFilter, LineSegments, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry,
  Points, RepeatWrapping, RingGeometry, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
  type IUniform, type Side, type Texture,
} from 'three';
import { bakeEarth, type EarthTextures } from './earthBake';
import coastlines from './globeLand.json';
import { SHADER_BASE, SHADER_END } from './sceneShaders';
import { createFollower, createPacer, prepare, warmUp } from './stageLoop';
import type { StageScene } from './useStage';

/*
 * One planet, made of four elements: core, water (over rock), land and air.
 * Every shell is split at the equator so the planet can open along its own axis.
 * globeLand.json: Natural Earth 1:50m land (public domain, via world-atlas 2.0.2), simplified.
 * Each ring is delta-encoded [lon, lat, dLon, dLat, ...] in 1/20 degree.
 */

/* Keep identical to the compact query in globe-journey.css. */
export const COMPACT = '(max-width:700px),(max-aspect-ratio:17/20)';
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
/* Land is a thin skin on the water, and air a thin layer over both. scripts/build-globe-poster.mjs draws coasts at land + .002. */
const R = { core: .5, rock: .72, water: .993, landBase: .995, land: 1.005, air: 1.066 };

/* x and y: centre, in half-viewports. s: radius. water/land/air: how far each shell has opened. */
/* solid: 0 is the drawn outline, 1 is the finished planet. */
const BASE = { x: 0, y: 0, s: 1, lines: .3, grat: 0, solid: 1, water: 0, land: 0, air: 0, glow: 0, wind: .12, rim: .4, look: .16 };
type State = typeof BASE;
const state = (values: Partial<State>): State => ({ ...BASE, ...values });

const WIDE: State[] = [
  /* hero    */ state({ x: .66, y: -.8, s: 1.16, lines: .42, grat: .2, solid: 0, wind: 0, rim: 0, look: .3 }),
  /* about   */ state({ x: .46, s: .72 }),
  /* firm    */ state({ x: .48, s: .7, look: .42 }),
  /* work    */ state({ x: .46, s: .72 }),
  /* partner */ state({ x: -.5, y: -.75, s: 1.15, lines: .2, grat: .1, solid: 0, wind: 0, rim: 0 }),
  /* contact */ state({ x: .6, y: -.5, s: .96, lines: .42, grat: .2, solid: 0, wind: 0, rim: 0 }),
];
/*
 * On small screens the canvas scrolls with the page. The globe sits where globe-journey.css puts the poster:
 * whole, under the opening words. x and y are unused there. SMALL_DROP is how far it slides down the canvas
 * (in half-canvases) as the page first scrolls, so it is still on screen when it opens.
 */
const SMALL = state({ s: .92, lines: .42, grat: .2, wind: 0, rim: 0 });
const SMALL_DROP = .3;
const OPEN = { water: .62, land: 1.1, air: 1.58, glow: 1, wind: .75, rim: .8 };
/* While open, the planet moves toward the middle of the screen, where there are no words beside it. */
const OPEN_X = .34;

/* [longitude, latitude]. The five main clusters, then smaller lights in the regions around them. */
const CITIES = [[-.1, 51.5], [2.35, 48.85], [-74, 40.72], [-46.63, -23.55], [151.1, -33.85]];
const TOWNS = [
  [-1.9, 52.5], [-2.2, 53.5], [-1.5, 53.8], [-4.2, 55.9], [-6.3, 53.3], [-2.6, 51.5], [4.35, 50.85], [4.9, 52.4], [3.1, 50.6],
  [4.8, 45.8], [1.4, 43.6], [-.6, 44.8], [-1.6, 47.2], [7, 51], [8.7, 50.1], [11.6, 48.1], [9.2, 45.5], [-3.7, 40.4], [2.2, 41.4],
  [-71.1, 42.4], [-75.2, 40], [-76.6, 39.3], [-77, 38.9], [-72.7, 41.8], [-79.4, 43.7], [-73.6, 45.5], [-80, 40.4], [-83, 42.4], [-87.7, 41.8], [-84.4, 33.8], [-78.6, 35.8],
  [-43.4, -22.8], [-43.9, -19.9], [-47.1, -22.9], [-49.3, -25.4], [-51.2, -30], [-47.9, -15.8], [-49.3, -16.7], [-48.5, -27.6], [-58.5, -34.6], [-57.6, -25.3],
  [145, -37.75], [149.1, -35.3], [153, -27.5], [138.6, -34.9], [151.7, -32.9], [150.85, -34.4], [147.3, -42.8], [144.3, -36.75], [152, -27.6], [174.8, -36.9],
];

export const direction = (lon: number, lat: number, radius = 1) => new Vector3(
  Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD),
).multiplyScalar(radius);

const smooth = (value: number) => value * value * (3 - 2 * value);
const KEYS = Object.keys(BASE) as (keyof State)[];
/*
 * How fast each value is changing as it passes each section. A value that reverses, or holds, rests there.
 * One that keeps going passes through without stopping, and the first section responds to the first scroll.
 */
const PACE = WIDE.map((here, i) => {
  const pace = { ...BASE };
  for (const key of KEYS) {
    const before = i ? here[key] - WIDE[i - 1][key] : null;
    const after = i < WIDE.length - 1 ? WIDE[i + 1][key] - here[key] : null;
    pace[key] = after === null ? 0 : before === null ? after : before * after <= 0 ? 0 : 2 * before * after / (before + after);
  }
  return pace;
});
function between(position: number): State {
  const index = Math.min(WIDE.length - 2, Math.floor(position));
  const t = Math.min(1, position - index);
  const [t2, t3] = [t * t, t * t * t];
  const now = { ...BASE };
  for (const key of KEYS) {
    now[key] = (2 * t3 - 3 * t2 + 1) * WIDE[index][key] + (t3 - 2 * t2 + t) * PACE[index][key]
      + (3 * t2 - 2 * t3) * WIDE[index + 1][key] + (t3 - t2) * PACE[index + 1][key];
  }
  /* Leaving the work passage, the planet thins to an outline before it crosses the words that follow. */
  if (index === 3) {
    const kept = 1 - smooth(Math.min(1, t / .45));
    now.solid = kept;
    now.rim = WIDE[3].rim * kept;
    now.wind = WIDE[3].wind * kept;
  }
  return now;
}

const rings = (coastlines as number[][]).map(values => {
  const ring: [number, number][] = [];
  for (let i = 0, lon = 0, lat = 0; i < values.length; i += 2) ring.push([(lon += values[i]) / 20, (lat += values[i + 1]) / 20]);
  return ring;
});

/* A repeatable random sequence, so the globe looks the same on every visit. */
export function randomizer(seed: number) {
  let value = seed;
  return () => {
    value = value + 0x6d2b79f5 | 0;
    let t = Math.imul(value ^ value >>> 15, 1 | value);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function drawLand(width: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width / 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.beginPath();
  for (const ring of rings) {
    ring.forEach(([lon, lat], index) => {
      const x = (lon + 180) / 360 * canvas.width;
      const y = (90 - lat) / 180 * canvas.height;
      if (index) context.lineTo(x, y); else context.moveTo(x, y);
    });
    context.closePath();
  }
  context.fill('evenodd');
  return context;
}

export function landMask(width: number) {
  const { canvas } = drawLand(width);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

/* Coastlines for one hemisphere, as drawn lines and as the cut edge of the land. */
function coastGeometry(north: boolean) {
  const random = randomizer(11);
  const line: number[] = [];
  const order: number[] = [];
  const wall: number[] = [];
  const add = (a: [number, number], b: [number, number], t: number) => {
    line.push(...direction(a[0], a[1], R.land + .002).toArray(), ...direction(b[0], b[1], R.land + .002).toArray());
    order.push(t, t);
    const [topA, topB] = [direction(a[0], a[1], R.land).toArray(), direction(b[0], b[1], R.land).toArray()];
    const [lowA, lowB] = [direction(a[0], a[1], R.landBase).toArray(), direction(b[0], b[1], R.landBase).toArray()];
    wall.push(...topA, ...lowA, ...topB, ...topB, ...lowA, ...lowB);
  };
  for (const ring of rings) {
    const delay = random() * .45;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [a, b] = [ring[i], ring[i + 1]];
      const mapEdge = (Math.abs(a[0]) > 179.8 && Math.abs(b[0]) > 179.8) || (a[1] < -89 || b[1] < -89);
      if (mapEdge) continue;
      const t = delay + i / ring.length * .55;
      const [inA, inB] = [a[1] >= 0 === north, b[1] >= 0 === north];
      if (inA && inB) add(a, b, t);
      else if (inA !== inB) {
        const mix = a[1] / (a[1] - b[1]);
        const cross: [number, number] = [a[0] + (b[0] - a[0]) * mix, 0];
        if (inA) add(a, cross, t); else add(cross, b, t);
      }
    }
  }
  return { line: lineGeometry(line, order), wall: new BufferGeometry().setAttribute('position', new Float32BufferAttribute(wall, 3)) };
}

function lineGeometry(points: number[], order: number[], seeds?: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('aT', new Float32BufferAttribute(order, 1));
  if (seeds) geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));
  return geometry;
}

function graticuleGeometry() {
  const points: number[] = [];
  const order: number[] = [];
  const add = (a: Vector3, b: Vector3, t: number) => { points.push(...a.toArray(), ...b.toArray()); order.push(t, t); };
  for (let lon = -180; lon < 180; lon += 15) {
    for (let lat = -75; lat < 75; lat += 3) add(direction(lon, lat, .99), direction(lon, lat + 3, .99), (lat + 75) / 150);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let lon = -180; lon < 180; lon += 3) add(direction(lon, lat, .99), direction(lon + 3, lat, .99), (lon + 180) / 360);
  }
  return lineGeometry(points, order);
}

/* City lights for one hemisphere, kept on land. Each main cluster also has one wide, soft glow. */
/* The land map that keeps lights off the sea. Read once, then shared by both hemispheres. */
let landPixels: Uint8ClampedArray | null = null;

export function lightGeometry(north: boolean) {
  const random = randomizer(71);
  const size = 1024;
  const pixels = landPixels ??= drawLand(size).getImageData(0, 0, size, size / 2).data;
  const onLand = (lon: number, lat: number) =>
    pixels[(Math.floor((90 - lat) / 180 * size / 2) * size + Math.floor((lon + 180) / 360 * size)) * 4] > 100;
  const points: number[] = [];
  const sizes: number[] = [];
  const strengths: number[] = [];
  const add = (lon: number, lat: number, width: number, strength: number) => {
    points.push(...direction(lon, lat, R.land + .006).toArray());
    sizes.push(width);
    strengths.push(strength);
  };
  const scatter = (lon: number, lat: number, count: number, spread: number, strength: number) => {
    for (let i = 0; i < count; i += 1) {
      const distance = spread * random() ** 1.7;
      const turn = random() * TAU;
      const x = lon + Math.cos(turn) * distance / Math.cos(lat * RAD);
      const y = lat + Math.sin(turn) * distance;
      if (onLand(x, y)) add(x, y, .009 + random() * .012, strength * (1 - .65 * distance / spread));
    }
  };
  for (const [lon, lat] of CITIES) {
    if (lat > 0 !== north) continue;
    add(lon, lat, .34, .6);
    add(lon, lat, .075, 1);
    scatter(lon, lat, 260, 4.6, 1);
  }
  for (const [lon, lat] of TOWNS) {
    if (lat > 0 !== north) continue;
    add(lon, lat, .036, .85);
    scatter(lon, lat, 34, 2.1, .6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aStrength', new Float32BufferAttribute(strengths, 1));
  return geometry;
}

/* Air currents: short paths traced along bands of wind, kept within one hemisphere. */
function windGeometry(north: boolean, count: number) {
  const random = randomizer(north ? 29 : 43);
  const points: number[] = [];
  const order: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < count; i += 1) {
    let lon = random() * 360 - 180;
    let lat = Math.asin(.04 + random() * .92) / RAD * (north ? 1 : -1);
    const radius = R.land + .018 + random() * (R.air - R.land - .024);
    const seed = random();
    const steps = 44 + Math.floor(random() * 50);
    let previous = direction(lon, lat, radius);
    for (let step = 1; step <= steps; step += 1) {
      const heading = Math.cos(lat * RAD * 3.2) >= 0 ? 1 : -1;
      const speed = .5 + Math.abs(Math.cos(lat * RAD * 3.2));
      lon += heading * speed * 1.2 / Math.max(.3, Math.cos(lat * RAD));
      lat += .75 * Math.sin(lon * RAD * 3 + lat * RAD * 5) + .22 * Math.sin(lon * RAD * 7 - lat * RAD * 4);
      if (Math.abs(lat) < 1.5 || Math.abs(lat) > 80 || lat > 0 !== north) break;
      const next = direction(lon, lat, radius);
      points.push(...previous.toArray(), ...next.toArray());
      order.push((step - 1) / steps, step / steps);
      seeds.push(seed, seed);
      previous = next;
    }
  }
  return lineGeometry(points, order, seeds);
}

export const VERTEX = /* glsl */`
  varying vec3 vDir; varying vec3 vPos; varying vec3 vView; varying vec3 vNormal2; varying vec2 vUv2;
  varying vec3 vEast, vNorth;
  void main() {
    vPos = position; vDir = normalize(position); vUv2 = uv;
    vNormal2 = normalMatrix * normal;
    vec3 east = normalize(vec3(vDir.z, 0., -vDir.x) + 1e-5);
    vEast = normalMatrix * east; vNorth = normalMatrix * cross(vDir, east);
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vView = view.xyz;
    gl_Position = projectionMatrix * view;
  }`;

export const COMMON = SHADER_BASE + /* glsl */`
  uniform sampler2D uMask;
  uniform float uLod, uSolid;
  vec2 mapUv(vec3 d) { return vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }
  float landAt(vec3 d) { return textureLod(uMask, mapUv(d), uLod).r; }
  float inland(vec3 d) { vec2 p = mapUv(d); return (textureLod(uMask, p, 3.).r + textureLod(uMask, p, 4.).r + textureLod(uMask, p, 5.).r) / 3.; }
  /* The surface forms over the drawn lines, from the south upward. */
  float form() {
    float k = (vDir.y * .5 + .5) * .6 + fbm(vDir * 6.) * .4;
    float edge = uSolid * 1.12 - .04;
    if (k > edge) discard;
    return smoothstep(edge - .045, edge, k) * step(uSolid, .995);
  }
  /* Dark surfaces with a thin blue edge, so the city lights carry the planet. */
  vec3 night(vec3 base, vec3 n, float shine) {
    vec3 v = normalize(-vView), l = normalize(vec3(-.6, .78, .62));
    float light = clamp((dot(n, l) + .3) / 1.3, 0., 1.);
    vec3 c = base * (.55 + 1.15 * light * light) + shine * vec3(.45, .65, .8) * pow(max(dot(n, normalize(l + v)), 0.), 40.);
    return c + vec3(.06, .19, .34) * pow(1. - max(dot(n, v), 0.), 3.2);
  }
`;
const END = SHADER_END;

/* The baked Earth, shared by every surface that shows it. Cloud drifts slowly and is lit like the ground under it. */
const MAPS = /* glsl */`
  varying vec3 vEast, vNorth;
  uniform sampler2D uSurface, uRelief;
  uniform float uDetail, uMapLod;
  float cloudAt(vec2 uv) { return textureLod(uRelief, uv + vec2(uTime * .0009, 0.), uMapLod).b * uDetail; }
  vec3 veil(vec3 c, vec2 uv, vec3 n) {
    float light = clamp((dot(n, normalize(vec3(-.6, .78, .62))) + .3) / 1.3, 0., 1.);
    return mix(c, vec3(.085, .105, .13) + vec3(.36, .4, .44) * light * light, cloudAt(uv) * .55);
  }
`;

const FRAGMENTS = {
  /*
   * Before the planet turns solid it is printed on the page like a sun-faded photograph taken from orbit, by day:
   * real terrain in its own muted colours, deeper sea, bright weather with its own shadows, and a haze of air at the
   * edge, rounded by one light.
   * Only ink is laid down, and never much of it, so words stay readable over it.
   */
  sketch: MAPS + /* glsl */`
  uniform float uSketch, uRich;
  void main() {
    vec3 round = normalize(vNormal2), v = normalize(-vView), l = normalize(vec3(-.6, .78, .62));
    vec2 uv = mapUv(vDir);
    vec4 ground = textureLod(uSurface, uv, uMapLod), shape = textureLod(uRelief, uv, uMapLod);
    float shore = landAt(vDir);
    float land = clamp((shore - .5) / max(fwidth(shore), .001) + .5, 0., 1.);
    vec3 day = ground.rgb * ground.rgb;
    float tone = dot(day, vec3(.3, .55, .15)), grain = fbm(vDir * 150.), cloud = cloudAt(uv), deep = inland(vDir);
    float level = sqrt(max(1e-4, 1. - vDir.y * vDir.y));
    vec2 sunward = vec2(dot(l, normalize(vEast)) / (level * 6.2831853), dot(l, normalize(vNorth)) / 3.14159265) * .0045;
    float cloudSun = cloudAt(uv + sunward);
    vec2 slope = (shape.rg - .5) / .028 * smoothstep(.3, .8, deep);
    vec3 n = normalize(round - (normalize(vEast) * slope.x + normalize(vNorth) * slope.y) * .06);
    /* Slopes facing away from the light take ink. Forest prints darker than desert, and ice is left as paper. */
    float relief = clamp((dot(round, l) - dot(n, l)) * 1.5, -.1, .55);
    float ink = land * (.13 + .3 * (1. - smoothstep(.015, .3, tone)) * (1. - smoothstep(.4, .7, tone)) + relief * .62);
    /* Sea prints a shade deeper than land, paler over the shelves and under ice, with the sun's gleam on it. */
    float sea = .4 + .1 * (1. - smoothstep(0., .5, deep)) + .06 * smoothstep(.3, .7, fbm(vDir * 2.6 + 50.));
    float gleam = pow(max(dot(round, normalize(l + v)), 0.), 14.);
    ink += (1. - land) * sea * (1. - smoothstep(.2, .5, tone)) * (1. - gleam * .5);
    ink *= .86 + grain * .28;
    /* Weather is the page showing through: bright toward the light, shaded on the far side, with a soft shadow below. */
    ink *= 1. - .3 * cloudSun * (1. - cloud);
    ink = ink * (1. - cloud * .95) + cloud * clamp(cloud - cloudSun + .06, 0., 1.) * .32 + cloudSun * (1. - cloud) * .05;
    /* One light rounds the globe, and air pales its edge. */
    float lit = dot(round, l) * .5 + .5, edge = 1. - max(dot(round, v), 0.);
    ink = ink * (.72 + .5 * (1. - lit)) + (1. - lit) * (1. - lit) * .36;
    ink *= 1. - .55 * pow(edge, 3.5);
    ink += (hash(vec3(gl_FragCoord.xy, 7.)) - .5) * .03;
    /* The ink takes the ground's own colour, held back toward grey so the page stays quiet. */
    /* uRich: on small screens no words lie over the globe, so it prints fuller and keeps more of its colour. */
    vec3 hue = mix(day / max(tone, .004) * .05, vec3(.05), .25 - .13 * uRich);
    gl_FragColor = vec4(hue, clamp(ink * (1. + .24 * uRich), 0., .7 + .16 * uRich) * uSketch * uDetail);
    ${END}`,
  /* The same baked Earth as the Engagements page, seen by night: pale desert and ice, dark forest, real ranges. */
  land: MAPS + /* glsl */`
  void main() {
    float shore = landAt(vDir);
    float cover = clamp((shore - .5) / max(fwidth(shore), .001) + .5, 0., 1.);
    if (cover <= 0.) discard;
    float edge = form();
    vec2 uv = mapUv(vDir);
    vec4 ground = textureLod(uSurface, uv, uMapLod), shape = textureLod(uRelief, uv, uMapLod);
    vec3 day = ground.rgb * ground.rgb;
    float tone = dot(day, vec3(.3, .55, .15)), grain = fbm(vDir * 90.);
    vec3 base = mix(vec3(.026, .037, .048), vec3(.105, .12, .132), smoothstep(.015, .34, tone));
    base = mix(base, vec3(.2, .225, .25), smoothstep(.45, .8, tone)) + (day - tone) * .1;
    base = mix(vec3(.06, .075, .088), base * (.9 + grain * .2), uDetail);
    vec2 slope = (shape.rg - .5) / .028 * uDetail;
    vec3 n = normalize(normalize(vNormal2) - (normalize(vEast) * slope.x + normalize(vNorth) * slope.y) * .055);
    finish(mix(veil(night(base, bump(n, grain, .004), 0.), uv, normalize(vNormal2)), vec3(.62, .22, .07), edge * .8));
    gl_FragColor.a = cover;
    ${END}`,
  under: /* glsl */`void main() {
    if (landAt(vDir) < .5) discard;
    form();
    finish(night(vec3(.07, .075, .08) * (.75 + fbm(vDir * 14.) * .6), flatNormal(), 0.));
    ${END}`,
  wall: /* glsl */`void main() {
    form();
    finish(night(vec3(.05, .062, .072), flatNormal(), 0.));
    ${END}`,
  water: MAPS + /* glsl */`void main() {
    float edge = form();
    vec2 uv = mapUv(vDir);
    vec4 ground = textureLod(uSurface, uv, uMapLod);
    float tone = dot(ground.rgb * ground.rgb, vec3(.3, .55, .15));
    float swell = fbm(vDir * 22. + vec3(0., uTime * .05, uTime * .03));
    /* Deep water, paler over the shelves beside the land, with slow currents between. */
    vec3 base = mix(vec3(.005, .012, .024), vec3(.01, .024, .042), smoothstep(.3, .7, fbm(vDir * 2.6 + 50.)));
    base = mix(base, vec3(.02, .052, .078), pow(smoothstep(0., .62, inland(vDir)), 1.5));
    /* Pack ice around the poles. */
    base = mix(base, vec3(.12, .145, .17), smoothstep(.22, .5, tone) * uDetail);
    finish(mix(veil(night(base, bump(normalize(vNormal2), swell, .004), .06), uv, normalize(vNormal2)), vec3(.62, .22, .07), edge * .8));
    ${END}`,
  /* The cut face and inside of the shell: water on top, then layers of rock warmed by the core. */
  rock: /* glsl */`void main() {
    form();
    float r = length(vPos), warp = fbm(vDir * 5.) * .05;
    float depth = (r - ${R.rock}) / ${(R.water - R.rock).toFixed(3)};
    /* Broad beds of rock with fine seams between them, darker toward the crust and lit from below by the core. */
    float band = noise(vec3((r + warp) * 46., 1., 1.)) * .65 + noise(vec3((r + warp * 1.6) * 170., 2., 1.)) * .35;
    float seam = smoothstep(.42, .5, abs(fract((r + warp) * 23.) - .5));
    vec3 rock = mix(vec3(.17, .105, .075), vec3(.4, .285, .2), band) * (.78 + fbm(vDir * 30.) * .5) * (1. - seam * .22);
    rock *= mix(1.12, .78, clamp(depth, 0., 1.));
    vec3 c = mix(rock, vec3(.03, .075, .11), smoothstep(.86, .885, depth + warp * .5));
    c = lit(c, flatNormal(), 0., 1.);
    c += vec3(1., .3, .075) * uGlow * (.5 * pow(1. - clamp(depth, 0., 1.), 2.6) + .07);
    finish(c);
    ${END}`,
  core: /* glsl */`void main() {
    /* Slow plates of cooling crust, with bright seams where the heat breaks through and finer cracks between. */
    float flow = fbm(vDir * 3.4 + vec3(0., uTime * .05, uTime * .07));
    float vein = pow(1. - abs(fbm(vDir * 6.5 + flow * 2.6 - uTime * .035) * 2. - 1.), 7.);
    float crack = pow(1. - abs(fbm(vDir * 19. + flow * 4. + uTime * .02) * 2. - 1.), 10.);
    float crust = fbm(vDir * 26. + flow * 2.);
    vec3 n = bump(normalize(vNormal2), flow * .6 + crust * .12 - vein * .35, .045);
    vec3 c = lit(mix(vec3(.2, .034, .012), vec3(.66, .17, .045), flow) * (.72 + crust * .6), n, .14, 26.);
    c += mix(vec3(1., .42, .12), vec3(1., .82, .5), vein) * vein * (.4 + uGlow * .85);
    c += vec3(1., .6, .24) * crack * (.12 + flow * .5) * (.5 + uGlow * .5);
    c += vec3(1., .34, .09) * pow(1. - max(dot(normalize(vNormal2), normalize(-vView)), 0.), 2.4) * uGlow * .6;
    gl_FragColor = vec4(c, 1.);
    ${END}`,
  halo: /* glsl */`void main() {
    float d = length(vUv2 * 2. - 1.);
    float a = (pow(max(0., 1. - d), 2.6) * .7 + exp(-d * d * 9.) * .16) * uGlow * (.95 + .05 * sin(uTime * .9));
    gl_FragColor = vec4(1., .36, .11, a);
    ${END}`,
  rim: /* glsl */`uniform float uAlpha; void main() {
    /* Air gathers toward the planet's edge and thins to nothing at its own, so it reads as haze and not as glass. */
    float facing = abs(dot(normalize(vNormal2), normalize(-vView)));
    gl_FragColor = vec4(.2, .39, .5, (pow(1. - facing, 2.2) * smoothstep(0., .3, facing) * 1.05 + .014) * uAlpha);
    ${END}`,
};

const LINE_VERTEX = /* glsl */`
  attribute float aT; attribute float aSeed;
  varying float vT, vSeed, vFacing;
  void main() {
    vT = aT; vSeed = aSeed;
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vFacing = dot(normalize(normalMatrix * position), normalize(-view.xyz));
    gl_Position = projectionMatrix * view;
  }`;
const LINE_FRAGMENT = /* glsl */`
  precision highp float;
  varying float vT, vSeed, vFacing;
  uniform vec3 uColor; uniform float uAlpha, uDraw, uTime, uWind, uHide;
  void main() {
    if (vT > uDraw) discard;
    /* Lines on the far side show through the bare outline, and fade once the planet has a surface. */
    float a = uAlpha * mix(.14 * (1. - uHide), 1., smoothstep(-.08, .28, vFacing));
    if (uWind > .5) {
      float head = fract(uTime * (.1 + vSeed * .09) + vSeed * 9.);
      float tail = fract(head - vT + 1.);
      a *= (.16 + 1.1 * pow(1. - tail, 3.)) * smoothstep(0., .12, vT) * smoothstep(1., .82, vT);
    }
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

/* Lights come up as their city turns toward the visitor. */
const LIGHT_VERTEX = /* glsl */`
  attribute float aSize, aStrength;
  uniform float uUnit, uSolid;
  varying float vStrength;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.);
    float facing = dot(normalize(normalMatrix * position), normalize(-view.xyz));
    /* Wide glows wait until they face the visitor, so the planet's edge never cuts through one. */
    float low = .08 + aSize * 1.3;
    vStrength = aStrength * smoothstep(low, low + .34, facing) * smoothstep(.75, 1., uSolid);
    gl_PointSize = max(1.6, aSize * uUnit);
    gl_Position = projectionMatrix * view;
  }`;
const LIGHT_FRAGMENT = /* glsl */`
  precision highp float;
  varying float vStrength;
  void main() {
    float d = length(gl_PointCoord * 2. - 1.);
    float a = pow(max(0., 1. - d), 1.7) * vStrength;
    gl_FragColor = vec4(mix(vec3(1., .6, .24), vec3(1., .93, .78), a), a);
  }`;

export function createGlobe(holder: HTMLElement): StageScene {
  const compact = window.matchMedia(COMPACT);
  const light = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  holder.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, .1, 60);
  camera.position.z = 10;
  const root = new Group();
  const tilt = new Group();
  const spin = new Group();
  root.add(tilt);
  tilt.add(spin);
  tilt.rotation.z = -23.4 * RAD;
  scene.add(root);

  const maskWidth = Math.min(light ? 2048 : 4096, renderer.capabilities.maxTextureSize);
  const shared: Record<string, IUniform> = {
    uMask: { value: landMask(maskWidth) },
    uPaper: { value: new Color('#eeece5') },
    uLod: { value: 0 }, uSolid: { value: 0 }, uScale: { value: 1 }, uTime: { value: 0 }, uGlow: { value: 0 },
  };
  /* The land's detail arrives a moment after the outline, and fades in if the planet is already solid. */
  const maps = { uSurface: { value: null as Texture | null }, uRelief: { value: null as Texture | null }, uDetail: { value: 0 }, uMapLod: { value: 0 } };
  const sketching = { value: 0 };
  const rich = { value: 0 };
  let baked: EarthTextures | null = null;
  let gone = false;
  const surface = (fragment: string, uniforms: Record<string, IUniform> = {}, side: Side = FrontSide, transparent = false) => new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: COMMON + fragment, side, transparent, depthWrite: !transparent,
    uniforms: { ...shared, uFade: { value: 0 }, ...uniforms },
  });
  const hide = { value: 0 };
  const lines = (color: string, draw: IUniform, wind = 0) => new ShaderMaterial({
    vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uTime: shared.uTime, uColor: { value: new Color(color) }, uAlpha: { value: 0 }, uDraw: draw, uWind: { value: wind }, uHide: wind ? { value: 0 } : hide },
  });

  const rimAlpha = { value: 0 };
  const uUnit = { value: 1 };
  /* The outline is complete from the first frame, matching the poster it replaces. */
  const draw = { value: 2 };
  const material = {
    land: surface(FRAGMENTS.land, maps),
    under: surface(FRAGMENTS.under, {}, BackSide),
    wall: surface(FRAGMENTS.wall, {}, DoubleSide),
    cut: surface(FRAGMENTS.under, {}, DoubleSide),
    water: surface(FRAGMENTS.water, maps),
    sketch: surface(FRAGMENTS.sketch, { ...maps, uSketch: sketching, uRich: rich }, FrontSide, true),
    rock: surface(FRAGMENTS.rock, {}, DoubleSide),
    core: surface(FRAGMENTS.core),
    halo: surface(FRAGMENTS.halo, {}, FrontSide, true),
    rim: surface(FRAGMENTS.rim, { uAlpha: rimAlpha }, FrontSide, true),
    coast: lines('#11110f', draw),
    grat: lines('#11110f', draw),
    wind: lines('#5d8294', { value: 2 }, 1),
    lights: new ShaderMaterial({
      vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, uniforms: { uUnit, uSolid: shared.uSolid },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    }),
  };

  /* Coasts are smoothed by the canvas's own antialiasing, so land never has a stepped edge. */
  material.land.alphaToCoverage = true;

  const detail = light ? 96 : 160;
  const dome = (radius: number, north: boolean, segments = detail) =>
    new SphereGeometry(radius, segments, segments / 2, 0, TAU, north ? 0 : Math.PI / 2, Math.PI / 2);
  const ring = (inner: number, outer: number) => new RingGeometry(inner, outer, detail, 1).rotateX(Math.PI / 2);

  const halves = [true, false].map(north => {
    const water = new Group();
    const land = new Group();
    const air = new Group();
    const coast = coastGeometry(north);
    water.add(
      new Mesh(dome(R.water, north), material.water),
      new Mesh(dome(R.rock, north, 64), material.rock),
      new Mesh(ring(R.rock, R.water), material.rock),
    );
    land.add(
      new Mesh(dome(R.land, north), material.land),
      new Mesh(dome(R.landBase, north), material.under),
      new Mesh(ring(R.landBase, R.land), material.cut),
      new Mesh(coast.wall, material.wall),
      new LineSegments(coast.line, material.coast),
      new Points(lightGeometry(north), material.lights),
    );
    const rim = new Mesh(dome(R.air, north, 96), material.rim);
    rim.renderOrder = 3;
    const wind = new LineSegments(windGeometry(north, light ? 130 : 230), material.wind);
    wind.renderOrder = 2;
    air.add(rim, wind);
    spin.add(water, land, air);
    const surfaces = [...water.children, ...land.children].filter(child => child instanceof Mesh);
    const inner = [water.children[1], water.children[2], land.children[2]];
    return { sign: north ? 1 : -1, water, land, air, surfaces, inner };
  });

  const drawing = new Mesh(new SphereGeometry(R.land, detail, detail / 2), material.sketch);
  drawing.renderOrder = -2;
  spin.add(drawing);
  const core = new Mesh(new SphereGeometry(R.core, 96, 64), material.core);
  const graticule = new LineSegments(graticuleGeometry(), material.grat);
  spin.add(core, graticule);
  const halo = new Mesh(new PlaneGeometry(3, 3), material.halo);
  halo.renderOrder = -1;
  root.add(halo);

  const ink = new Color('#11110f');
  const pale = new Color('#8fb0c0');
  let target = 0;
  let current = -1;
  let running = false;
  let still = false;
  let frame = 0;
  let previous = 0;
  let time = 0;
  let angle = .3;
  let halfWidth = 1;
  let halfHeight = 1;
  let pixels = 1;
  const follow = createFollower();
  const pointer = { x: 0, y: 0, easedX: 0, easedY: 0 };
  /* Small screens: the poster's box within the canvas, as centre and scene unit. Read again when the canvas moves. */
  const poster = holder.querySelector<HTMLElement>('.globe-stage__poster');
  const place = { x: 0, y: 0, unit: 1, end: false, stale: true };
  const measure = () => {
    place.stale = false;
    const box = holder.getBoundingClientRect();
    const mark = poster?.getBoundingClientRect();
    if (!mark?.width || !box.height) {
      place.x = 0; place.y = -.15 * halfHeight; place.unit = Math.min(halfWidth, halfHeight * .5);
      return;
    }
    place.x = ((mark.left + mark.width / 2 - box.left) / box.width * 2 - 1) * halfWidth;
    place.y = (1 - (mark.top + mark.height / 2 - box.top) / box.height * 2) * halfHeight;
    place.unit = mark.width / 3 / (box.height / 2) * halfHeight;
  };

  const resize = () => {
    const width = Math.max(1, holder.clientWidth);
    const height = Math.max(1, holder.clientHeight);
    renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, light ? 1.75 : 2) * pacer.quality));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfHeight = camera.position.z * Math.tan(camera.fov / 2 * RAD);
    halfWidth = halfHeight * camera.aspect;
    pixels = height * renderer.getPixelRatio() / (halfHeight * 2);
    place.stale = true;
    /* Resizing clears the canvas, so redraw before the browser can show it empty. */
    render(0);
  };

  function render(delta: number) {
    if (still) current = 0;
    else if (current < 0) current = target;
    else current = follow(current, target, delta);
    const small = compact.matches;
    const now = small ? { ...SMALL } : between(Math.max(0, current));

    /* One movement: the planet opens and closes between Firm and Work, or just below the hero when small. */
    const travel = Math.min(1, Math.max(0, small ? (current - .2) / .48 : current - 2));
    const open = smooth(Math.min(1, Math.sin(travel * Math.PI) * 1.35));
    if (small) {
      /* Forms below the hero, then returns to an outline beside the closing words. */
      now.solid = still ? 0 : smooth(Math.min(1, current / .2)) * (1 - smooth(Math.min(1, Math.max(0, (current - 4.15) / .7))));
      now.rim = now.solid * .4;
      now.grat *= 1 - now.solid;
    }
    for (const key of Object.keys(OPEN) as (keyof typeof OPEN)[]) now[key] += (OPEN[key] - now[key]) * open;
    now.s += ((small ? .38 : .345) - now.s) * open;
    if (!small) now.x += (OPEN_X - now.x) * open;

    time += delta;

    /* Turn steadily, lingering over the Atlantic where four of the five clusters face the visitor. */
    angle += delta * .022 * (1 + 2 * (1 - Math.cos(angle - .52)));
    spin.rotation.y = angle;

    pointer.easedX += (pointer.x - pointer.easedX) * (1 - Math.exp(-delta * 3));
    pointer.easedY += (pointer.y - pointer.easedY) * (1 - Math.exp(-delta * 3));
    root.rotation.set(now.look + pointer.easedY * .06, pointer.easedX * .09, 0);
    if (small && place.stale) measure();
    const unit = small ? place.unit : Math.min(halfHeight, halfWidth * .72);
    const scale = now.s * unit;
    if (small) root.position.set(place.x, place.y - (place.end ? 0 : SMALL_DROP * halfHeight * smooth(Math.min(1, travel * 2))), 0);
    else root.position.set(now.x * halfWidth, now.y * halfHeight, 0);
    root.scale.setScalar(scale);
    halo.quaternion.copy(root.quaternion).invert();

    for (const half of halves) {
      half.water.position.y = now.water * half.sign;
      half.land.position.y = now.land * half.sign;
      half.air.position.y = now.air * half.sign;
      half.air.visible = now.wind > .002 || now.rim > .002;
    }
    shared.uTime.value = time;
    shared.uGlow.value = now.glow;
    shared.uScale.value = scale;
    shared.uLod.value = Math.max(0, Math.log2(maskWidth / (TAU * scale * pixels)));
    shared.uSolid.value = now.solid;
    maps.uMapLod.value = Math.max(0, Math.log2(2048 / (TAU * scale * pixels)));
    /* Detail arrives gently, a moment after the outline. */
    if (baked) maps.uDetail.value = still ? 1 : Math.min(1, maps.uDetail.value + delta * 1.5);
    hide.value = maps.uDetail.value;
    sketching.value = (1 - now.solid) * Math.min(1, now.lines / .42);
    rich.value = small ? 1 : 0;
    drawing.visible = sketching.value * maps.uDetail.value > .002;
    for (const { surfaces } of halves) for (const mesh of surfaces) mesh.visible = now.solid > .002;
    /* The inside shows only once the planet opens, so it never shows through while the surface forms. */
    for (const { inner } of halves) for (const mesh of inner) mesh.visible = now.water > .001;
    uUnit.value = scale * pixels;
    rimAlpha.value = now.rim;
    material.coast.uniforms.uColor.value.lerpColors(ink, pale, now.solid);
    material.coast.uniforms.uAlpha.value = now.lines * (1 - .45 * maps.uDetail.value * (1 - now.solid));
    material.grat.uniforms.uAlpha.value = now.grat * (1 - .7 * maps.uDetail.value);
    graticule.visible = now.grat > .002;
    material.wind.uniforms.uAlpha.value = now.wind;
    core.visible = now.water > .001;
    halo.visible = core.visible && now.glow > .002;
    renderer.render(scene, camera);
  }

  const tick = (stamp: number) => {
    frame = requestAnimationFrame(tick);
    const elapsed = previous ? (stamp - previous) / 1000 : 0;
    const delta = Math.min(.1, elapsed);
    previous = stamp;
    pacer.frame(elapsed);
    render(delta);
  };
  const update = () => {
    const active = running && !still;
    if (active && !frame) {
      previous = 0;
      frame = requestAnimationFrame(tick);
    } else if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (still) render(0);
    }
  };

  const pacer = createPacer(resize);
  const observer = new ResizeObserver(resize);
  observer.observe(holder);
  resize();
  /* Prepare the solid planet in the background, so the first scroll stays smooth. */
  void prepare(renderer, scene, camera)
    .then(() => bakeEarth(renderer, { width: 2048, mask: shared.uMask.value, maskWidth, coast: 0 }))
    .then(result => {
      if (gone) return result.dispose();
      baked = result;
      maps.uSurface.value = result.surface;
      maps.uRelief.value = result.relief;
      warmUp(renderer, scene, camera);
      render(0);
    })
    .catch(() => undefined);

  return {
    setProgress(progress) {
      target = progress;
      /* Past the opening the canvas moves to the end of the page (useStage sets data-part), so its poster does too. */
      if (place.end !== progress > 1.05) { place.end = progress > 1.05; place.stale = true; }
    },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setRunning(value) { running = value; update(); },
    setStill(value) { still = value; update(); },
    dispose() {
      gone = true;
      baked?.dispose();
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse(object => {
        if (object instanceof Mesh || object instanceof LineSegments || object instanceof Points) object.geometry.dispose();
      });
      Object.values(material).forEach(kind => kind.dispose());
      shared.uMask.value.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
