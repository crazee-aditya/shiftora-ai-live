import {
  BackSide, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group,
  LinearFilter, LinearMipmapLinearFilter, LineSegments, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry,
  RepeatWrapping, RingGeometry, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
  type IUniform, type Side,
} from 'three';
import { loadEarthImagery } from './earthImagery';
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

/* x and y are the centre in half-viewports. s is the radius. */
/* Dusk moves the sun from the opening portrait to the night crescent. */
const BASE = { x: 0, y: 0, s: 1, grat: 0, dusk: 1, rim: .4, look: .16 };
type State = typeof BASE;
const state = (values: Partial<State>): State => ({ ...BASE, ...values });

const WIDE: State[] = [
  /* hero    */ state({ x: .46, y: -.08, s: .72, grat: .04, dusk: 0, rim: 0, look: .3 }),
  /* about   */ state({ x: .46, s: .72 }),
  /* firm    */ state({ x: .48, s: .7, look: .42 }),
  /* work    */ state({ x: .46, s: .72 }),
  /* partner */ state({ x: -.5, y: -.75, s: 1.15, grat: .1, dusk: 0, rim: 0 }),
  /* contact */ state({ x: .51, y: -.06, s: .63, grat: .08, dusk: .14, rim: .08 }),
];
/*
 * On small screens the canvas scrolls with the page. The globe sits where globe-journey.css puts the poster:
 * whole, under the opening words. The cutaway keeps enough room below the centre for the lower shell.
 */
const SMALL = state({ s: .92, grat: .04, rim: 0, look: .3 });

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
const phase = (value: number, start: number, end: number) => smooth(Math.max(0, Math.min(1, (value - start) / (end - start))));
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
  /* Bring daylight back as the globe leaves the work passage. */
  if (index === 3) {
    const kept = 1 - smooth(Math.min(1, t / .45));
    now.dusk = kept;
    now.rim = WIDE[3].rim * kept;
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

const COMMON = SHADER_BASE + /* glsl */`
  uniform sampler2D uMask;
  uniform float uLod, uDusk, uAirLift;
  uniform vec3 uSun;
  vec2 mapUv(vec3 d) { return vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }
  float landAt(vec3 d) { return textureLod(uMask, mapUv(d), uLod).r; }
  /* Dark surfaces with a thin blue edge, so the city lights carry the planet. */
  vec3 night(vec3 base, vec3 n, float shine) {
    vec3 v = normalize(-vView), l = normalize(vec3(-.6, .78, .62));
    float light = clamp((dot(n, l) + .3) / 1.3, 0., 1.);
    vec3 c = base * (.55 + 1.15 * light * light) + shine * vec3(.45, .65, .8) * pow(max(dot(n, normalize(l + v)), 0.), 40.);
    return c + vec3(.06, .19, .34) * pow(1. - max(dot(n, v), 0.), 3.2);
  }
`;
const END = SHADER_END;

/* Red stores cloud cover, green stores observed city lights and blue stores elevation.
 * The closed planet and its separated shells share this lighting function. */
const MAPS = /* glsl */`
  varying vec3 vEast, vNorth;
  uniform sampler2D uSurface, uAtlas;
  vec3 orbitalColor(vec2 uv, float land) {
    vec3 n = normalize(vNormal2);
    vec3 east = normalize(vEast), north = normalize(vNorth);
    vec3 albedo = texture2D(uSurface, uv).rgb;
    vec3 atlas = texture2D(uAtlas, uv).rgb;
    float detail = mix(.32, 1., smoothstep(0., .56, uDusk));
    float cosLat = max(.23, length(normalize(vDir).xz));
    vec2 tangentUv = vec2(1. / (6.2831853 * cosLat), .31831);
    vec2 parallax = vec2(east.z, north.z) * tangentUv / max(.24, n.z);
    vec2 weatherUv = uv + vec2(uTime * (.00029 + .00012 * cos(uv.y * 15.)), .0008 * sin(uv.x * 6.2831853 + uTime * .04)) + parallax * (.0035 * detail);
    float solar = dot(n, uSun);
    vec2 offset = vec2(dot(east, uSun), dot(north, uSun)) * tangentUv * .0045 / max(.23, solar);
    float clouds = smoothstep(.08, .88, texture2D(uAtlas, weatherUv).r);
    float shadow = smoothstep(.10, .9, texture2D(uAtlas, weatherUv + mix(vec2(-.0022,.0028),offset,detail)).r);
    clouds *= 1. - uAirLift;
    shadow *= 1. - uAirLift;
    float luma = dot(albedo, vec3(.2126,.7152,.0722));
    vec3 ground = (mix(vec3(luma),albedo,.78)*vec3(.92,.99,1.02)+vec3(.026,.044,.054))*(1.-.23*shadow);
    vec3 surface = mix(ground,vec3(.93,.95,.94),clouds*.9);
    float daylight = smoothstep(-.40,.92,solar);
    vec3 color = surface * mix(vec3(.28,.34,.42),vec3(1.08,1.06,1.02),daylight);
    color += vec3(.91,.63,.32)*atlas.g*(1.-daylight)*(1.-clouds*.7)*.48;
    float limb = pow(1. - max(n.z,0.),3.3);
    color = mix(color,vec3(.57,.74,.80),limb*(.24+daylight*.5));

    // At low sun angles the relief and the cloud shadow become especially visible.
    vec3 relief = bump(n, atlas.b, .0045 * land);
    float direct = max(0., dot(relief, uSun));
    float daySide = smoothstep(-.16,.19,solar);
    float twilight = 1. - smoothstep(.015,.25,abs(solar+.012));
    vec3 litGround = surface * (.53+.57*sqrt(direct)) * mix(vec3(1.,.77,.60),vec3(1.04,1.04,1.02),smoothstep(0.,.36,solar));
    vec3 halfLight = normalize(uSun + vec3(0.,0.,1.));
    float glint = pow(max(0.,dot(n,halfLight)),48.) * smoothstep(-.02,.18,solar);
    litGround += vec3(.57,.53,.41) * glint * 1.24 * (1.-land) * (1.-clouds);

    vec3 nightSide = mix(vec3(.027,.052,.084),vec3(.16,.185,.196),luma) + albedo*.075;
    nightSide = mix(nightSide,vec3(.115,.147,.18),clouds*.64);
    float spill = textureLod(uAtlas,uv,3.2).g;
    float lamps = smoothstep(.028,.8,atlas.g);
    float dark = 1.-smoothstep(-.27,.055,solar);
    vec3 cityLight = mix(vec3(1.,.55,.22),vec3(1.,.89,.63),lamps)*lamps + vec3(.42,.24,.095)*spill;
    vec3 orbital = mix(nightSide,litGround,daySide) + cityLight*dark*(1.-.76*clouds);
    orbital += twilight*(vec3(.032,.043,.071)+vec3(.14,.062,.019)*clouds);
    orbital = mix(orbital,mix(vec3(.20,.40,.57),vec3(.66,.82,.86),daySide),limb*(.34+.37*daySide));
    // Forward scattering fades into the night side of the limb.
    float rim = pow(1. - clamp(n.z, 0., 1.), 4.);
    vec3 air = mix(vec3(.10,.28,.50), vec3(.64,.86,1.), daySide);
    return mix(mix(color,orbital,detail), air, rim * (.20 + .30 * daySide));
  }
`;
const FRAGMENTS = {
  planet: MAPS + /* glsl */`void main() {
    vec3 d = normalize(vDir);
    gl_FragColor = vec4(orbitalColor(mapUv(d),landAt(d)),1.);
  }`,
  land: MAPS + /* glsl */`void main() {
    vec3 d = normalize(vDir);
    float shore = landAt(d);
    float cover = clamp((shore-.5)/max(fwidth(shore),.001)+.5,0.,1.);
    if (cover <= 0.) discard;
    gl_FragColor = vec4(orbitalColor(mapUv(d),1.),cover);
  }`,
  under: /* glsl */`void main() {
    if (landAt(normalize(vDir)) < .5) discard;
    float equator = exp(-5. * abs(vDir.y));
    finish(night(vec3(.054,.062,.069)*(.75+fbm(vDir*14.)*.6),flatNormal(),0.) + vec3(.27,.073,.017)*uGlow*equator);
    ${END}`,
  wall: /* glsl */`void main() {
    finish(night(vec3(.05,.062,.072),flatNormal(),0.) + vec3(.19,.055,.014)*uGlow*exp(-6.*abs(vDir.y)));
    ${END}`,
  water: MAPS + /* glsl */`void main() {
    vec3 d = normalize(vDir);
    float land = landAt(d);
    vec3 color = orbitalColor(mapUv(d),land);
    gl_FragColor = vec4(mix(color,vec3(.062,.098,.13),land*uGlow),1.);
  }`,


  // The cut face has a cool outer lip and bands of rock warmed from below.
  rock: /* glsl */`void main() {
    float depth = clamp((length(vPos)-${R.rock}) / ${(R.water-R.rock).toFixed(3)},0.,1.);
    float warp = (fbm(vDir*5.)-.5)*.065;
    float grain = fbm(vPos*45.);
    float lamina = .5+.5*sin((depth+warp)*98.+2.8*grain);
    float mantle = 1.-smoothstep(.06,.90,depth);
    vec3 ash = mix(vec3(.042,.038,.036),vec3(.235,.152,.100),.45*grain+.55*lamina);
    vec3 stone = mix(ash,vec3(.031,.061,.080),smoothstep(.88,.955,depth));
    float seam = exp(-abs(depth+warp-.22)*88.)+.55*exp(-abs(depth+warp-.58)*106.);
    vec3 heat = vec3(.46,.109,.024)*(mantle*mantle*.55 + .55*seam)*uGlow;
    finish(stone*(.70+.48*abs(flatNormal().y)) + heat);
    ${END}`,
  bowl: /* glsl */`void main() {
    float deep = smoothstep(.0,.9,abs(normalize(vDir).y));
    float rock = fbm(vDir*10.)*.70 + noise(vDir*48.)*.30;
    float convection = smoothstep(.35,.70,rock);
    vec3 darkIron = mix(vec3(.035,.022,.019),vec3(.16,.055,.025),rock);
    vec3 heat = mix(vec3(.15,.035,.012),vec3(.74,.21,.032),convection);
    finish(darkIron + heat*uGlow*(.28+.66*deep));
    ${END}`,
  core: /* glsl */`void main() {
    vec3 d = normalize(vDir);
    // Drifting flow fields shear the incandescent seams into connected bands.
    vec3 bend = vec3(noise(d*3.1 + uTime*.022), noise(d*3.6 - uTime*.017 + 13.), noise(d*3.2 + 27.)) - .5;
    vec3 flow = d * 3.8 + bend * 1.35;
    float field = fbm(flow), fine = noise(flow * 6.3);
    float seamDistance = abs(field - .50);
    float vein = 1. - smoothstep(.008,.041,seamDistance);
    float heat = exp(-6.8*seamDistance);
    float shell = smoothstep(.05,.19,seamDistance);
    vec3 n = bump(normalize(vNormal2),field+.04*fine,.055);
    vec3 iron = mix(vec3(.058,.011,.007),vec3(.31,.051,.012),fine);
    vec3 c = iron*(.60+.67*max(0.,dot(n,normalize(vec3(-.6,.7,.4)))));
    c += vec3(.72,.10,.018)*heat*(.88-.48*shell);
    c += mix(vec3(1.,.31,.043),vec3(1.,.76,.31),vein)*vein*(.62+.46*uGlow);
    c += vec3(.54,.14,.023)*pow(1.-max(0.,n.z),2.6)*uGlow;
    gl_FragColor = vec4(c,1.);
    ${END}`,
  halo: /* glsl */`void main() {
    float d = length(vUv2 * 2. - 1.);
    float a = (pow(max(0., 1. - d), 2.6) * .7 + exp(-d * d * 9.) * .16) * uGlow * (.95 + .05 * sin(uTime * .9));
    gl_FragColor = vec4(1., .36, .11, a);
    ${END}`,
  rim: /* glsl */`uniform float uAlpha; uniform sampler2D uAtlas; void main() {
    /* Air gathers toward the planet's edge and thins to nothing at its own, so it reads as haze and not as glass. */
    vec3 n = normalize(vNormal2);
    float facing = clamp(n.z,0.,1.);
    float air = pow(1.-facing,3.6)*smoothstep(.0,.18,facing);
    float solar = dot(n,uSun);
    float dawn = 1.-smoothstep(.02,.25,abs(solar));
    float litSide = smoothstep(-.35,.45,solar);
    vec3 tint = mix(vec3(.24,.45,.62),vec3(.59,.77,.86),litSide);
    tint = mix(tint,vec3(.86,.59,.38),dawn*.35);
    vec2 uv = mapUv(normalize(vDir))+vec2(uTime*.00024,0.);
    float cloud = texture2D(uAtlas,uv).r;
    float softness = smoothstep(.09,.80,cloud);
    float silver = max(0.,cloud-texture2D(uAtlas,uv+vec2(-.0025,.002)).r);
    vec3 weather = mix(vec3(.26,.41,.48),vec3(.76,.84,.84),litSide*.72+silver*.28);
    float mist = softness*uAirLift*.84;
    float edge = air*(.48+.38*litSide)*uAlpha;
    gl_FragColor = vec4(mix(tint,weather,mist/max(.001,mist+edge)),min(.92,mist+edge));
  }`,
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
      a *= (.015 + .95 * pow(1. - tail, 7.)) * smoothstep(0., .12, vT) * (1. - smoothstep(.82, 1., vT));
    }
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

export async function createGlobe(holder: HTMLElement): Promise<StageScene> {
  const imagery = await loadEarthImagery();
  const compact = window.matchMedia(COMPACT);
  const light = Math.min(window.innerWidth, window.innerHeight) < 600;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    imagery.dispose();
    throw error;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  holder.append(renderer.domElement);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 60);
  camera.position.z = 10;
  const root = new Group();
  const tilt = new Group();
  const spin = new Group();
  root.add(tilt);
  tilt.add(spin);
  tilt.rotation.z = -16 * RAD;
  scene.add(root);

  const maskWidth = Math.min(light ? 2048 : 4096, renderer.capabilities.maxTextureSize);
  const daySun = new Vector3(-.58, .65, .49).normalize();
  const nightSun = new Vector3(-.67, .30, -.68).normalize();
  const sun = daySun.clone();
  const shared: Record<string, IUniform> = {
    uMask: { value: landMask(maskWidth) },
    uPaper: { value: new Color('#eeece5') },
    uLod: { value: 0 }, uSun: { value: sun }, uAirLift: { value: 0 }, uDusk: { value: 0 }, uScale: { value: 1 }, uTime: { value: 0 }, uGlow: { value: 0 },
  };
  const maps = { uSurface: { value: imagery.surface }, uAtlas: { value: imagery.atlas } };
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
  /* Coast and wind paths are complete when their materials first become visible. */
  const draw = { value: 2 };
  // Illustrative routes follow the globe and dissolve before the layers separate.
  const routePoints: Vector3[] = [];
  const phaseByVertex: number[] = [];
  const hubs = [...CITIES, [72.88, 19.08], [55.27, 25.2]].map(([lon, lat]) => direction(lon, lat));
  for (const [from, to] of [[0, 2], [2, 3], [1, 6], [6, 5], [5, 4], [0, 5]]) {
    const start = hubs[from], end = hubs[to];
    for (let i = 0; i < 64; i++) {
      for (const t of [i / 64, (i + 1) / 64]) {
        routePoints.push(start.clone().lerp(end, t).normalize().multiplyScalar(1.009 + .12 * Math.sin(Math.PI * t)));
        phaseByVertex.push(t);
      }
    }
  }
  const routeGeometry = new BufferGeometry().setFromPoints(routePoints);
  routeGeometry.setAttribute('along', new Float32BufferAttribute(phaseByVertex, 1));
  const material = {
    routes: new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, opacityFactor: { value: 0 } },
      vertexShader: `attribute float along;
        varying float distanceOnArc;
        void main() {
          distanceOnArc = along;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `uniform float uTime, opacityFactor;
        varying float distanceOnArc;
        void main() {
          float pulse = pow(max(0., cos(6.2831853 * (distanceOnArc - uTime * .19))), 18.);
          gl_FragColor = vec4(mix(vec3(.73,.88,1.), vec3(1.,.86,.61), pulse), opacityFactor * (.45 + .55 * pulse));
        }`,
    }),
    land: surface(FRAGMENTS.land, maps),
    under: surface(FRAGMENTS.under, {}, BackSide),
    wall: surface(FRAGMENTS.wall, {}, DoubleSide),
    cut: surface(FRAGMENTS.under, {}, DoubleSide),
    water: surface(FRAGMENTS.water, maps),
    planet: surface(FRAGMENTS.planet, maps),
    rock: surface(FRAGMENTS.rock, {}, DoubleSide),
    bowl: surface(FRAGMENTS.bowl, {}, DoubleSide),
    core: surface(FRAGMENTS.core),
    halo: surface(FRAGMENTS.halo, {}, FrontSide, true),
    rim: surface(FRAGMENTS.rim, { uAlpha: rimAlpha, uAtlas: maps.uAtlas }, FrontSide, true),
    coast: lines('#11110f', draw),
    grat: lines('#11110f', draw),
    wind: lines('#5d8294', { value: 2 }, 1),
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
    const ocean = new Mesh(dome(R.water, north), material.water);
    water.add(
      ocean,
      new Mesh(dome(R.rock, north, 64), material.bowl),
      new Mesh(ring(R.rock, R.water), material.rock),
    );
    land.add(
      new Mesh(dome(R.land, north), material.land),
      new Mesh(dome(R.landBase, north), material.under),
      new Mesh(ring(R.landBase, R.land), material.cut),
      new Mesh(coast.wall, material.wall),
      new LineSegments(coast.line, material.coast),
    );
    const rim = new Mesh(dome(R.air, north, 96), material.rim);
    rim.renderOrder = 3;
    const wind = new LineSegments(windGeometry(north, light ? 56 : 96), material.wind);
    wind.renderOrder = 2;
    air.add(rim, wind);
    spin.add(water, land, air);
    return { sign: north ? 1 : -1, water, ocean, land, air, wind };
  });

  // The single closed mesh and both separated shells share the same surface shader.
  const planet = new Mesh(new SphereGeometry(R.land, detail, detail / 2), material.planet);
  spin.add(planet);
  const core = new Mesh(new SphereGeometry(R.core, 96, 64), material.core);
  const graticule = new LineSegments(graticuleGeometry(), material.grat);
  const routes = new LineSegments(routeGeometry, material.routes);
  spin.add(core, graticule, routes);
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
  let angle = -.62;
  let halfWidth = 1;
  let halfHeight = 1;
  let pixels = 1;
  const follow = createFollower();
  const pointer = { x: 0, y: 0, easedX: 0, easedY: 0 };
  /* Register the camera against the actual poster bounds on both layouts. */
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
    place.unit = mark.width / box.height * halfHeight / R.land;
  };

  const resize = () => {
    const width = Math.max(1, holder.clientWidth);
    const height = Math.max(1, holder.clientHeight);
    renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, light ? 1.75 : 2) * pacer.quality));
    renderer.setSize(width, height, false);
    camera.left = -width / height;
    camera.right = width / height;
    camera.updateProjectionMatrix();
    halfHeight = camera.top;
    halfWidth = camera.right;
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
    const travel = Math.min(1, Math.max(0, small ? (current - .2) / .48 : (current - 2.16) / .68));
    const lift = 1 - Math.abs(2 * travel - 1);
    const framing = phase(lift, 0, .76);
    const airLift = phase(lift, .10, .70);
    const landLift = phase(lift, .19, .83);
    const waterLift = phase(lift, .32, .91);
    const coreLight = phase(lift, .34, .83);
    if (small) {
      /* Reach night before the cutaway, then return to daylight at the close. */
      now.dusk = still ? 0 : smooth(Math.min(1, current / .2)) * (1 - smooth(Math.min(1, Math.max(0, (current - 4.15) / .7))));
      now.rim = now.dusk * .4;
      now.grat *= 1 - now.dusk;
    }
    const airOffset = 1.65 * airLift;
    const landOffset = 1.15 * landLift;
    const waterOffset = .78 * waterLift;
    now.rim += (.86 - now.rim) * airLift;
    now.s += ((small ? .40 : .35) - now.s) * framing;
    if (!small) now.x += (OPEN_X - now.x) * framing;

    time += delta;

    /* Continue the orbit when the reader pauses on a section. */
    angle += delta * .022 * (1 + 2 * (1 - Math.cos(angle - .52)));
    const connectionPhase = small ? 0 : phase(current, .82, 1.65) * (1 - phase(current, 3.04, 3.42));
    spin.rotation.y = angle + .23 * now.dusk - .59 * connectionPhase;
    tilt.rotation.z = (-16 - 4 * framing) * RAD;
    core.rotation.y = .15 * time + .18 * waterLift;

    pointer.easedX += (pointer.x - pointer.easedX) * (1 - Math.exp(-delta * 3));
    pointer.easedY += (pointer.y - pointer.easedY) * (1 - Math.exp(-delta * 3));
    root.rotation.set(now.look + .15 * framing + pointer.easedY * .06, pointer.easedX * .09, 0);
    if (place.stale) measure();
    const unit = small ? place.unit : Math.min(halfHeight, halfWidth * .72);
    const opening = small ? 0 : 1 - smooth(Math.min(1, Math.max(0, current)));
    const scale = small ? place.unit * now.s / SMALL.s : now.s * unit * (1 - opening) + place.unit * opening;
    if (small) {
      const lowerReach = (R.land + (R.air - R.land) * airLift + airOffset) * scale;
      const lowestCenter = -halfHeight + lowerReach + .06 * halfHeight * framing;
      root.position.set(place.x, place.end ? place.y : Math.max(place.y, lowestCenter), 0);
    } else root.position.set(now.x * halfWidth * (1 - opening) + place.x * opening, now.y * halfHeight * (1 - opening) + place.y * opening, 0);
    root.scale.setScalar(scale);
    halo.quaternion.copy(root.quaternion).invert();

    const separated = landLift > 0;
    planet.visible = !separated;
    for (const half of halves) {
      half.water.visible = separated;
      half.land.visible = separated;
      half.wind.visible = airLift > .003;
      half.air.scale.setScalar(1 - .048 * (1 - airLift));
      half.air.rotation.y = half.sign * airLift * .17;
      half.land.rotation.y = half.sign * landLift * .085;
      half.ocean.scale.setScalar(1 + (R.land / R.water - 1) * .97 * (1 - landLift));
      half.water.position.y = waterOffset * half.sign;
      half.land.position.y = landOffset * half.sign;
      half.air.position.y = airOffset * half.sign;
      half.air.visible = airLift > .002 || now.rim > .002;
    }
    material.routes.uniforms.opacityFactor.value = connectionPhase * (1 - framing);
    routes.visible = material.routes.uniforms.opacityFactor.value > .01;
    shared.uTime.value = time;
    shared.uGlow.value = coreLight;
    shared.uScale.value = scale;
    shared.uLod.value = Math.max(0, Math.log2(maskWidth / (TAU * scale * pixels)));
    shared.uDusk.value = now.dusk;
    shared.uAirLift.value = airLift;
    sun.lerpVectors(daySun, nightSun, smooth(now.dusk) * (1 - .44 * landLift)).normalize();
    hide.value = 1;
    rimAlpha.value = now.rim;
    material.coast.uniforms.uColor.value.lerpColors(ink, pale, now.dusk);
    material.coast.uniforms.uAlpha.value = .16 * landLift;
    material.grat.uniforms.uAlpha.value = now.grat * .38;
    graticule.visible = now.grat > .002;
    material.wind.uniforms.uAlpha.value = .45 * airLift;
    core.visible = waterOffset > .001;
    halo.visible = core.visible && coreLight > .002;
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
  if (poster) observer.observe(poster);
  resize();
  /* Prepare the solid planet in the background, so the first scroll stays smooth. */
  const stage: StageScene = {
    setProgress(progress) {
      target = progress;
      /* Past the opening the canvas moves to the end of the page (useStage sets data-part), so its poster does too. */
      if (place.end !== progress > 1.05) { place.end = progress > 1.05; place.stale = true; }
    },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setRunning(value) { running = value; update(); },
    setStill(value) { still = value; update(); },
    dispose() {
      imagery.dispose();
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse(object => {
        if (object instanceof Mesh || object instanceof LineSegments) object.geometry.dispose();
      });
      Object.values(material).forEach(kind => kind.dispose());
      shared.uMask.value.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  try {
    await prepare(renderer, scene, camera);
    warmUp(renderer, scene, camera);
    render(0);
    return stage;
  } catch (error) {
    stage.dispose();
    throw error;
  }
}
