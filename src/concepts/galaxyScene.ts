import {
  AdditiveBlending, BackSide, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { loadEarthImagery } from './earthImagery';
import orbitalAtlas from '../assets/earth/orbital-atlas.webp';
import { COMPACT, VERTEX, randomizer } from './globeScene';
import { SHADER_BASE, SHADER_END } from './sceneShaders';
import { createLoop, prepare, warmUp } from './stageLoop';
import type { StageScene } from './useStage';

/*
 * One continuous move outward: Earth, then the orbits around the sun, then the galaxy.
 * Earth stays at its place in a spiral arm throughout, and everything scales around it.
 * Satellite maps drive the planet and its separate cloud deck. The star field and galaxy are procedural.
 */

const TAU = Math.PI * 2;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ramp = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/* The move finishes early, so the whole galaxy is seen before the cards reach it. */
const ARRIVE = .68;

/* Sunlight at the start, from above and behind. It swings toward the drawn sun as the view widens. */
const SUN_START = new Vector3(-.90, .44, -.08).normalize();
const DITHER = '#include <colorspace_fragment>\n gl_FragColor.rgb += (hash(vec3(gl_FragCoord.xy, 3.)) - .5) / 255.;\n}';

/* Geographic derivatives keep the antimeridian and polar mip levels stable on the pullback. */
const GEOGRAPHY = SHADER_BASE + /* glsl */`
  varying vec3 vEast, vNorth;
  uniform sampler2D uSurface, uAtlas;
  uniform vec3 uSun;
  uniform float uCloud, uNear;
  void coordinates(out vec2 uv, out vec2 dx, out vec2 dy, out vec2 sunward) {
    vec3 d = normalize(vDir);
    float latitude = max(.012, length(d.xz));
    vec2 scale = vec2(1. / (6.2831853 * latitude), .3183099);
    uv = vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
    vec3 t = vec3(d.z, 0., -d.x) / latitude;
    dx = vec2(dot(t, dFdx(d)), dFdx(d.y) / latitude) * scale;
    dy = vec2(dot(t, dFdy(d)), dFdy(d.y) / latitude) * scale;
    sunward = vec2(dot(normalize(vEast), uSun), dot(normalize(vNorth), uSun)) * scale;
  }
  // Three native grayscale maps share a strip so city lights and elevation never bleed into each other.
  // From top to bottom on disk: NASA cloud cover, topography and Black Marble night lights.
  float fieldAt(vec2 uv, float band, vec2 dx, vec2 dy) {
    vec2 scale = vec2(1., 1. / 3.);
    uv.y = band + clamp(uv.y, .001, .999);
    return textureGrad(uAtlas, uv * scale, dx * scale, dy * scale).r;
  }
  float coverAt(vec2 uv, vec2 dx, vec2 dy) {
    return fieldAt(uv + vec2(uCloud, 0.), 2., dx, dy);
  }
  vec3 sunlight(float elevation) {
    return mix(vec3(1., .52, .27), vec3(1., .98, .94), smoothstep(-.035, .37, elevation));
  }
`;

const EARTH = GEOGRAPHY + /* glsl */`
  void main() {
    vec2 uv, dx, dy, sunward;
    coordinates(uv, dx, dy, sunward);
    vec3 photo = textureGrad(uSurface, uv, dx, dy).rgb;
    float elevation = fieldAt(uv, 1., dx, dy);
    float city = fieldAt(uv, 0., dx, dy);
    vec3 n = normalize(vNormal2), eye = normalize(-vView);
    float solar = dot(n, uSun), face = max(0., dot(n, eye));
    float day = smoothstep(-.14, .17, solar);
    float sea = (1. - smoothstep(.012, .07, elevation)) * smoothstep(.0, .065, photo.b - photo.r);
    vec2 stepUv = vec2(1. / 2048., 1. / 1024.);
    float eastSlope = fieldAt(uv + vec2(stepUv.x,0.), 1., dx, dy) - fieldAt(uv - vec2(stepUv.x,0.), 1., dx, dy);
    float northSlope = fieldAt(uv + vec2(0.,stepUv.y), 1., dx, dy) - fieldAt(uv - vec2(0.,stepUv.y), 1., dx, dy);
    float cosLat = max(.28, length(normalize(vDir).xz));
    vec3 slope = normalize(vEast) * eastSlope / cosLat + normalize(vNorth) * northSlope;
    vec3 normal = normalize(n - .84 * uNear * (1. - sea) * slope);
    float direct = max(0., dot(normal, uSun));
    // Cloud height controls how far the shadow falls across the satellite image.
    vec2 offset = sunward * .0038 / max(.16, solar);
    float shadow = smoothstep(.09, .84, coverAt(uv + offset, dx, dy));
    vec3 albedo = photo * photo;
    vec3 ground = albedo * (vec3(.17, .22, .30) + sunlight(solar) * (1.23 * sqrt(direct)));
    ground *= 1. - .48 * shadow * day;
    vec3 h = normalize(uSun + eye);
    float spec = max(0., dot(n, h));
    ground += sea * (1. - shadow) * day * sunlight(solar) * (.46 * pow(spec, 130.) + .085 * pow(spec, 28.));
    vec3 night = vec3(.0014, .0033, .0075) + albedo * vec3(.025, .035, .065);
    float emission = smoothstep(.018, .78, city);
    float cityGlow = fieldAt(uv, 0., dx * 7., dy * 7.);
    vec3 lights = mix(vec3(.94, .43, .14), vec3(1., .85, .59), emission) * emission * 1.18;
    night += lights + vec3(.25, .12, .045) * cityGlow;
    vec3 color = mix(night, ground, day);
    float depth = pow(1. - face, 3.4);
    vec3 air = mix(vec3(.24,.09,.033), vec3(.065,.25,.53), smoothstep(-.09,.30,solar));
    color = color * (1. - depth * .32) + air * depth * (.09 + .74 * day);
    gl_FragColor = vec4(color, 1.);
    ${DITHER}`;

/* The moving cloud deck sits above the relief, so the camera sees real separation at the horizon. */
const CLOUDS = GEOGRAPHY + /* glsl */`
  void main() {
    vec2 uv, dx, dy, sunward;
    coordinates(uv, dx, dy, sunward);
    float raw = coverAt(uv, dx, dy);
    vec3 n = normalize(vNormal2), eye = normalize(-vView);
    float solar = dot(n, uSun);
    float face = max(0., dot(n, eye));
    float day = smoothstep(-.15, .16, solar);
    float side = coverAt(uv + sunward * .0035, dx, dy);
    float relief = clamp(1. + (raw - side) * 1.6 * uNear, .65, 1.24);
    float density = smoothstep(.045, .91, raw);
    float silver = max(0., raw - side) * smoothstep(.02,.38,solar);
    vec3 lit = (vec3(.14,.19,.26) + sunlight(solar) * (.96 * sqrt(max(0.,solar)))) * relief;
    vec3 clouds = mix(vec3(.009,.017,.039),lit,day) + sunlight(solar) * silver * .36;
    float lights = fieldAt(uv,0.,dx,dy);
    clouds += vec3(.20,.088,.033)*lights*(1.-day);
    float alpha = clamp(density * 1.04 + raw * .11, 0., .98);
    gl_FragColor = vec4(clouds, alpha * (.68+.32*smoothstep(0.,.18,face)));
    ${DITHER}`;

/* A thin shell of light outside the edge, measured by how close each line of sight passes to the surface. */
const AIR_VERTEX = /* glsl */`
  varying vec3 vView, vCentre;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vView = view.xyz; vCentre = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
    gl_Position = projectionMatrix * view;
  }`;
const AIR = /* glsl */`
  precision highp float;
  varying vec3 vView, vCentre;
  uniform vec3 uSun;
  uniform float uRadius, uAlpha, uThin;
  void main() {
    vec3 ray = normalize(vView);
    vec3 nearest = ray * dot(vCentre, ray) - vCentre;
    float height = max(0., length(nearest) / uRadius - 1.);
    float sunUp = dot(normalize(nearest), uSun);
    float day = smoothstep(-.24,.40,sunUp);
    float dusk = (1. - smoothstep(.04,.36,abs(sunUp))) * smoothstep(-.27,-.02,sunUp);
    float low = exp(-height / uThin), high = exp(-height / (3.2 * uThin));
    vec3 blue = mix(vec3(.11,.47,.82), vec3(.026,.11,.42), smoothstep(0.,uThin*2.7,height));
    vec3 spectrum = mix(blue, vec3(1.,.42,.12), dusk*.78*low);
    float sunrise = pow(max(0.,sunUp), 7.);
    spectrum = mix(spectrum, vec3(1.,.81,.58), .38 * sunrise * low);
    gl_FragColor = vec4(spectrum, (.76 * low + .15 * high) * (.035 + .9*day + dusk*.20 + sunrise*.24) * uAlpha);
    ${SHADER_END}`;

/* Warm dust at the farthest depth, so Earth covers it. It thins as the view widens. */
const DUST = /* glsl */`
  uniform float uAlpha, uAspect, uWide;
  void main() {
    vec2 p = (vUv2 - .5) * vec2(uAspect, 1.);
    vec3 q = vec3(p * (1.5 + uWide * 1.4), uTime * .006);
    float bend = fbm(q * 1.6 + 3.);
    float cloud = fbm(q * 2.1 + bend * 2.2);
    vec2 d = p - vec2(min(-.12, -.27 * uAspect), -.08);
    d = mat2(.82, .57, -.57, .82) * d;
    float band = exp(-dot(d * vec2(1.25, 3.), d * vec2(1.25, 3.)) * 2.6);
    float core = exp(-dot(d, d) * 30.);
    vec3 c = mix(vec3(.11, .075, .085), vec3(.5, .31, .2), cloud) * pow(cloud, 1.6) * (band * 1.9 + .1);
    c += vec3(1., .72, .42) * core * (.12 + cloud * .5);
    gl_FragColor = vec4(c * uAlpha, 1.);
    ${DITHER}`;

/* The galaxy's own light: four arms of glowing gas, darker lanes of dust, and a warm centre. */
const HAZE = SHADER_BASE + /* glsl */`
  uniform float uAlpha;
  void main() {
    vec2 p = vPos.xz;
    float r = length(p);
    float bend = fbm(vec3(p * 5., 1.)) - .5;
    float angle = atan(p.y, p.x) - log(max(r, .03) / .07) / ${Math.tan(.31).toFixed(5)} + bend * .9;
    float arm = pow(.5 + .5 * cos(angle * 4.), 1.6);
    float cloud = fbm(vec3(p * 13., 4.) + bend * 2.);
    float lane = smoothstep(.45, .7, fbm(vec3(p * 26., 9.) + bend * 3.));
    float disc = exp(-r * 3.1) * smoothstep(1.12, .7, r);
    float light = disc * (.16 + arm * 1.25) * (.5 + cloud) * (1. - lane * .5 * arm);
    vec3 c = mix(vec3(1., .78, .5), vec3(.5, .66, 1.), smoothstep(.1, .55, r + (cloud - .5) * .2)) * light;
    c += vec3(1., .82, .58) * (exp(-r * r / .012) * .7 + exp(-r * r / .05) * .25);
    c += vec3(1., .35, .45) * arm * disc * smoothstep(.68, .8, fbm(vec3(p * 90., 2.))) * .45;
    gl_FragColor = vec4(c, uAlpha);
    ${DITHER}`;

/* aSize is in screen pixels. aGlow, when set, is in scene units, for soft light that scales with the galaxy. */
const STAR_VERTEX = /* glsl */`
  attribute float aSize, aGlow, aAlpha;
  attribute vec3 aColor;
  uniform float uUnit, uRatio, uAlpha, uTime, uGrow;
  varying vec4 vColor;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.);
    float glow = aGlow * uUnit, most = 170. * uRatio;
    float twinkle = .8 + .2 * sin(uTime * (.5 + aSize) + position.x * 90.);
    vColor = vec4(aColor, aAlpha * uAlpha * (aGlow > 0. ? 1. - smoothstep(most * .8, most * 1.6, glow) : twinkle));
    gl_PointSize = aGlow > 0. ? min(glow, most) : aSize * uRatio * uGrow;
    gl_Position = projectionMatrix * view;
  }`;
const STAR_FRAGMENT = /* glsl */`
  precision highp float;
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord * 2. - 1.);
    if (d > 1.) discard;
    gl_FragColor = vec4(vColor.rgb, vColor.a * exp(-d * d * 3.2) * (1. - d));
  }`;

const ORBITS = [.39, .72, 1, 1.52, 2.5, 3.7, 5.1];
const HOME_TURN = .9;
/* Turns a second. Inner planets go round faster. Earth holds still, because the view travels with it. */
const orbitSpeed = (radius: number) => radius === 1 ? 0 : .016 / radius ** 1.5;
const orbitStart = (index: number) => ORBITS[index] === 1 ? HOME_TURN / TAU : .33 + index * .302;

/* Every orbit is drawn on one flat sheet, so its line keeps the same weight at any distance. */
const ORBIT = /* glsl */`
  precision highp float;
  varying vec3 vPos;
  uniform float uAlpha, uTime, uWidth;
  void main() {
    vec2 p = vPos.xz;
    float r = length(p), around = atan(p.y, p.x) / 6.2831853, grow = max(fwidth(r), 1e-7), a = 0.;
    ${ORBITS.map((radius, index) => `a = max(a, (1. - smoothstep(uWidth - .5, uWidth + .5, abs(r - ${radius.toFixed(2)}) / grow))
      * (.26 + .74 * pow(fract(around - uTime * ${orbitSpeed(radius).toFixed(5)} - ${orbitStart(index).toFixed(4)} + 1.), 3.)));`).join('\n    ')}
    if (a < .004) discard;
    gl_FragColor = vec4(.82, .87, .95, a * uAlpha);
  }`;

interface Star { at: Vector3; size: number; glow: number; alpha: number; color: Color }

function starGeometry(stars: Star[]) {
  const geometry = new BufferGeometry();
  const set = (name: string, size: number, pick: (star: Star) => number[]) =>
    geometry.setAttribute(name, new Float32BufferAttribute(stars.flatMap(pick), size));
  set('position', 3, star => star.at.toArray());
  set('aColor', 3, star => star.color.toArray());
  set('aSize', 1, star => [star.size]);
  set('aGlow', 1, star => [star.glow]);
  set('aAlpha', 1, star => [star.alpha]);
  return geometry;
}

const armAngle = (radius: number) => Math.log(radius / .07) / Math.tan(.31);

function galaxyStars(count: number) {
  const random = randomizer(97);
  const spread = () => (random() + random() + random() - 1.5) / 1.5;
  const warm = new Color(1, .72, .42);
  const cool = new Color(.5, .7, 1);
  const rose = new Color(1, .42, .5);
  const stars: Star[] = [];
  for (let i = 0; i < count; i += 1) {
    const bulge = random() < .2;
    const radius = bulge ? Math.abs(spread()) * .2 : .07 + .93 * random() ** .85;
    const loose = random() < .24;
    const arm = Math.floor(random() * 4) * TAU / 4;
    const turn = bulge || loose ? random() * TAU : arm + armAngle(radius) + spread() * (.5 - .18 * radius);
    const thick = bulge ? .1 * (1 - radius / .22) : .012 + .012 * (1 - radius);
    const color = warm.clone().lerp(cool, clamp(radius * 1.6 - .12 + spread() * .2));
    if (!bulge && !loose && random() < .03) color.copy(rose);
    stars.push({
      at: new Vector3(Math.cos(turn) * radius, spread() * thick, Math.sin(turn) * radius),
      size: 1.5 + random() ** 5 * 3.6, glow: 0, alpha: (.42 + .58 * random()) * (1 - radius * .42), color,
    });
  }
  /* A bright centre, above the glowing gas. */
  for (const [glow, alpha] of [[.62, .16], [.36, .28], [.17, .6]]) {
    stars.push({ at: new Vector3(), size: 1, glow, alpha, color: new Color(1, .8, .54) });
  }
  return stars;
}

function fieldStars(count: number) {
  const random = randomizer(13);
  return Array.from({ length: count }, (): Star => ({
    at: new Vector3((random() - .5) * 34, (random() - .5) * 24, -6 - random() * 16),
    size: 1.7 + random() ** 7 * 5.5, glow: 0, alpha: .35 + .65 * random(),
    color: new Color(1, .84, .68).lerp(new Color(.72, .84, 1), random()),
  }));
}

const planetAt = (radius: number, turn: number) => new Vector3(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);

export async function createGalaxy(holder: HTMLElement): Promise<StageScene> {
  const compact = window.matchMedia(COMPACT);
  const light = Math.min(window.innerWidth, window.innerHeight) < 600;
  const loop = createLoop(holder, light);
  let imagery: Awaited<ReturnType<typeof loadEarthImagery>> | undefined;
  try {
    imagery = await loadEarthImagery(orbitalAtlas);
    return await buildGalaxy(loop, compact, light, imagery);
  } catch (error) {
    loop.dispose();
    imagery?.dispose();
    throw error;
  }
}

async function buildGalaxy(
  { renderer, scene, camera, view, start }: ReturnType<typeof createLoop>,
  compact: MediaQueryList,
  light: boolean,
  imagery: Awaited<ReturnType<typeof loadEarthImagery>>,
): Promise<StageScene> {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  imagery.surface.anisotropy = imagery.atlas.anisotropy = anisotropy;
  const uTime = { value: 0 };
  const uCloud = { value: 0 };
  const uSun = { value: SUN_START.clone() };
  const uNear = { value: 1 };
  const shared = { uPaper: { value: new Color('#090a0a') }, uScale: { value: 1 }, uTime, uFade: { value: 0 }, uGlow: { value: 0 } };
  const value = (amount = 0) => ({ value: amount });
  const air = { uSun, uRadius: value(1), uAlpha: value(1), uThin: value(.011) };
  const dust = { uAlpha: value(1), uAspect: value(1), uWide: value() };
  const globeMaps = { ...shared, uSurface: { value: imagery.surface }, uAtlas: { value: imagery.atlas }, uSun, uCloud, uNear };
  const starMaterial = (depthTest = true) => new ShaderMaterial({
    vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, transparent: true, depthWrite: false, depthTest, blending: AdditiveBlending,
    uniforms: { uUnit: value(1), uRatio: value(1), uAlpha: value(1), uGrow: value(1), uTime },
  });

  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    vertexShader: 'varying vec3 vDir, vPos, vView, vNormal2; varying vec2 vUv2; void main() { vDir = vPos = vView = vNormal2 = vec3(0.); vUv2 = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: SHADER_BASE + DUST, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...shared, ...dust },
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;

  const earth = new Group();
  const spin = new Group();
  const detail = light ? 96 : 160;
  const globe = new Mesh(new SphereGeometry(1.03, detail, detail / 2), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: EARTH, uniforms: globeMaps,
  }));
  const clouds = new Mesh(new SphereGeometry(1.03 * 1.0038, detail, detail / 2), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: CLOUDS, uniforms: globeMaps, transparent: true, depthWrite: false,
  }));
  const shell = new Mesh(new SphereGeometry(1.03 * 1.15, 96, 48), new ShaderMaterial({
    vertexShader: AIR_VERTEX, fragmentShader: AIR, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: air,
  }));
  clouds.renderOrder = 1;
  shell.renderOrder = 2;
  spin.add(globe, clouds);
  earth.add(shell, spin);

  const field = new Points(starGeometry(fieldStars(light ? 2600 : 5200)), starMaterial());
  const galaxy = new Points(starGeometry(galaxyStars(light ? 22000 : 52000)), starMaterial());
  const haze = new Mesh(new PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: HAZE, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { ...shared, uAlpha: value() },
  }));
  haze.renderOrder = -1;
  /* The stars and their gas turn together. */
  const wheel = new Group();
  wheel.add(haze, galaxy);
  const disc = new Group();
  disc.rotation.set(.56, 0, -.2);
  disc.add(wheel);

  const system = new Group();
  const orbits = new Mesh(new PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: ORBIT, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uAlpha: value(), uTime, uWidth: value(1) },
  }));
  const bodies = new Points(starGeometry([
    { at: new Vector3(), size: 1, glow: 1.15, alpha: .55, color: new Color(1, .62, .28) },
    { at: new Vector3(), size: 22, glow: 0, alpha: 1, color: new Color(1, .9, .7) },
    ...ORBITS.map((radius, i): Star => radius === 1
      ? { at: planetAt(1, HOME_TURN), size: 0, glow: 0, alpha: 0, color: new Color() }
      : { at: new Vector3(), size: 7 + i, glow: 0, alpha: .9, color: new Color(1, .82, .62) }),
  ]), starMaterial());
  system.add(orbits, bodies);
  /* Earth as a point of blue light, once it is too small to show as a globe. */
  const marble = new Points(starGeometry([
    { at: new Vector3(), size: 26, glow: 0, alpha: .3, color: new Color(.3, .55, 1) },
    { at: new Vector3(), size: 10, glow: 0, alpha: 1, color: new Color(.62, .82, 1) },
  ]), starMaterial(false));
  marble.renderOrder = 5;
  for (const object of [field, galaxy, haze, orbits, bodies, marble]) object.frustumCulled = false;
  scene.add(backdrop, field, disc, system, earth, marble);

  /* Earth's place in the galaxy, part of the way along one arm. */
  const homeRadius = .6;
  const home = planetAt(homeRadius, armAngle(homeRadius) + Math.PI / 2);
  const sunToEarth = planetAt(1, HOME_TURN);
  const places = bodies.geometry.getAttribute('position');
  const begin = new Vector3();
  const anchor = new Vector3();
  const centre = new Vector3();
  const arm = new Vector3();
  const offset = new Vector3();
  const sunSide = new Vector3();
  let time = 0;

  await prepare(renderer, scene, camera);
  const controls = start(delta => {
    time += delta;
    uTime.value = time;
    uCloud.value = time * .00024;
    const { halfWidth, halfHeight, pixels, ratio } = view;
    const small = compact.matches;
    const out = clamp(view.progress / ARRIVE);

    /*
     * One pull back, at a steady pace. Earth falls away from the foot of the screen, the orbits
     * sweep past, and the galaxy gathers. Only the first and last moments ease.
     */
    const first = small ? halfWidth * 1.08 : Math.min(halfHeight * 1.5, halfWidth * 1.05);
    const shrink = Math.exp(-7.8 * clamp(out / .56) ** 1.6);
    const size = first * shrink;
    const across = size * pixels / ratio;
    begin.set(0, -(small ? .3 : .2) * halfHeight - first * 1.03, 0);

    const full = small ? halfWidth * 1.5 : halfWidth * .9;
    const settled = ramp(ARRIVE + .04, 1, view.progress);
    centre.set(0, (small ? .12 : .12 + settled * .16) * halfHeight, 0);
    disc.rotation.x = .56 + view.pointerY * .05;
    disc.rotation.z = -.2 + view.pointerX * .04;
    wheel.rotation.y = -time * .022;
    disc.updateMatrix();
    arm.copy(home).applyQuaternion(wheel.quaternion).applyQuaternion(disc.quaternion);
    anchor.copy(centre).addScaledVector(arm, full);

    earth.position.copy(anchor).addScaledVector(offset.copy(begin).sub(anchor), shrink);
    earth.scale.setScalar(size);
    earth.rotation.set(-.3 + view.pointerY * .03, view.pointerX * .05, -.18);
    spin.rotation.y = -.46 + time * .013;
    earth.visible = across > 1.6;
    shared.uScale.value = size;
    uNear.value = ramp(30, 320, across);
    air.uRadius.value = size * 1.03;
    air.uThin.value = .0048 + .033 * (1 - ramp(12, 200, across));
    marble.position.copy(earth.position);
    marble.material.uniforms.uAlpha.value = (1 - ramp(2.5, 9, across)) * (1 - ramp(.5, .66, out));

    /* The orbits lie on a slope, turned upright on narrow screens so they fit. */
    system.rotation.set(.48, 0, small ? -1.02 : -.2);
    const reach = 8 * Math.exp(-12.8 * (out - .3));
    const orbiting = ramp(.13, .3, out) * (1 - ramp(.56, .72, out));
    system.visible = orbiting > .002;
    system.scale.setScalar(reach);
    system.updateMatrix();
    offset.copy(sunToEarth).applyQuaternion(system.quaternion);
    system.position.copy(earth.position).addScaledVector(offset, -reach);
    orbits.material.uniforms.uAlpha.value = orbiting * (small ? .5 : .66);
    orbits.material.uniforms.uWidth.value = ratio * (small ? .5 : .68);
    bodies.material.uniforms.uAlpha.value = orbiting;
    bodies.material.uniforms.uUnit.value = reach * pixels;
    ORBITS.forEach((radius, index) => {
      if (radius === 1) return;
      const turn = (time * orbitSpeed(radius) + orbitStart(index)) * TAU;
      places.setXYZ(index + 2, Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
    });
    places.needsUpdate = true;

    /* Earth is lit from wherever the sun is drawn, turned a little toward the visitor so it never goes dark. */
    sunSide.copy(offset).multiplyScalar(-1).add(offset.set(0, .15, 1.1)).normalize();
    uSun.value.copy(SUN_START).lerp(sunSide, ramp(.04, .24, out)).normalize();

    const gather = clamp((out - .26) / .74);
    const zoom = (1 - gather) ** 2;
    const galaxyScale = full * Math.exp(4.1 * zoom);
    const arriving = ramp(.28, .56, out);
    disc.scale.setScalar(galaxyScale);
    disc.position.copy(earth.position).addScaledVector(arm, -galaxyScale);
    galaxy.material.uniforms.uAlpha.value = arriving * (1 - settled * .12);
    galaxy.material.uniforms.uUnit.value = galaxyScale * pixels;
    galaxy.material.uniforms.uGrow.value = 1 + zoom * 1.4;
    haze.material.uniforms.uAlpha.value = arriving * (.5 + zoom * .2) * (1 - settled * .12);
    disc.visible = out > .28;

    field.scale.setScalar(1.6 - .6 * out);
    for (const points of [field, galaxy, bodies, marble]) points.material.uniforms.uRatio.value = ratio;
    dust.uAlpha.value = 1 - .82 * ramp(.06, .6, out);
    dust.uWide.value = out;
    dust.uAspect.value = halfWidth / halfHeight;
  });
  warmUp(renderer, scene, camera);
  return { ...controls, dispose() { controls.dispose(); imagery.dispose(); } };
}
