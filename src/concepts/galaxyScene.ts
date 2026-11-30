import {
  AdditiveBlending, BackSide, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group, Mesh,
  PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { bakeEarth } from './earthBake';
import { COMPACT, VERTEX, landMask, lightGeometry, randomizer } from './globeScene';
import { SHADER_BASE, SHADER_END } from './sceneShaders';
import { createLoop, prepare, warmUp } from './stageLoop';
import type { StageScene } from './useStage';

/*
 * One continuous move outward: Earth, then the orbits around the sun, then the galaxy.
 * Earth stays at its place in a spiral arm throughout, and everything scales around it.
 * Coastlines are real. Colour, cloud, stars and the galaxy are generated, not photographed.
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
const SUN_START = new Vector3(-.22, .84, -.44).normalize();
const DITHER = '#include <colorspace_fragment>\n gl_FragColor.rgb += (hash(vec3(gl_FragCoord.xy, 3.)) - .5) / 255.;\n}';

const EARTH_VERTEX = /* glsl */`
  varying vec3 vDir, vPos, vView, vNormal2, vEast, vNorth; varying vec2 vUv2;
  void main() {
    vPos = position; vDir = normalize(position); vUv2 = uv;
    vNormal2 = normalMatrix * normal;
    vec3 east = normalize(vec3(vDir.z, 0., -vDir.x) + 1e-5);
    vEast = normalMatrix * east; vNorth = normalMatrix * cross(vDir, east);
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vView = view.xyz;
    gl_Position = projectionMatrix * view;
  }`;

/* The surface is read from textures made once in earthBake.ts. Each frame adds only light, cloud and air. */
const EARTH = SHADER_BASE + /* glsl */`
  varying vec3 vEast, vNorth;
  uniform sampler2D uSurface, uRelief;
  uniform vec3 uSun;
  uniform float uCloud, uNear;
  void main() {
    vec3 n = normalize(vNormal2), v = normalize(-vView), d = normalize(vDir);
    vec3 east = normalize(vEast), north = normalize(vNorth);
    float level = sqrt(max(1e-4, 1. - d.y * d.y));
    vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
    /* The map's own slopes, worked out from the direction, so no seam shows where the map wraps. */
    vec3 dx = dFdx(vDir), dy = dFdy(vDir);
    float kx = 1. / (level * level * 6.2831853), ky = 1. / (level * 3.14159265);
    vec2 gx = vec2((d.z * dx.x - d.x * dx.z) * kx, dx.y * ky), gy = vec2((d.z * dy.x - d.x * dy.z) * kx, dy.y * ky);
    vec4 ground = textureGrad(uSurface, uv, gx, gy);
    vec4 shape = textureGrad(uRelief, uv, gx, gy);

    /* Fine grain keeps coasts and ground crisp up close, where the textures run out. */
    float grain = noise(d * 380.) * .6 + noise(d * 1150.) * .4;
    float soft = max(fwidth(ground.a) * .75, .035);
    float land = smoothstep(.5 - soft, .5 + soft, ground.a + (grain - .5) * .22 * uNear);
    vec3 base = ground.rgb * ground.rgb * (1. + (grain - .5) * .5 * uNear * land);
    vec2 slope = (shape.rg - .5) / .028;
    vec3 nb = normalize(n - (east * slope.x + north * slope.y) * .042 * land);

    vec2 sunward = vec2(dot(uSun, east) / (level * 6.2831853), dot(uSun, north) / 3.14159265);
    vec2 cuv = uv + vec2(uCloud, 0.);
    float low = textureGrad(uRelief, cuv, gx, gy).b;
    float lowSun = textureGrad(uRelief, cuv + sunward * .0028, gx, gy).b;
    float high = textureGrad(uRelief, uv + vec2(uCloud * 1.7 + .37, 0.), gx, gy).a;
    float shade = 1. - .3 * lowSun * (1. - low);

    float sunUp = dot(n, uSun);
    float day = smoothstep(-.14, .28, sunUp);
    float direct = clamp(dot(nb, uSun) * 1.1 + .06 + (1. - uNear) * .3, 0., 1.) * smoothstep(-.1, .12, sunUp - (1. - uNear) * .2);
    vec3 sunlight = mix(vec3(1., .5, .26), vec3(1., .97, .92), smoothstep(-.02, .32, sunUp));
    vec3 h = normalize(uSun + v);
    float ripple = noise(d * 900. + uTime * .2) - .5;
    float glint = pow(max(dot(normalize(n + (east * ripple + north * (grain - .5)) * .014 * uNear), h), 0.), 180.) * 1.3
      + pow(max(dot(n, h), 0.), 22.) * .16;
    vec3 c = base * sunlight * (direct * shade * 1.3);
    c += sunlight * glint * (1. - land) * (1. - low) * shade * day;
    c += vec3(.05, .1, .2) * pow(1. - max(dot(n, v), 0.), 5.) * (1. - land) * day * .5;
    c += base * vec3(.5, .6, 1.) * .014;

    /* Cloud is brighter on its sunward side and casts a soft shadow on the ground behind it. */
    float depth = clamp(1. + (low - lowSun) * 2.4, .6, 1.25) * (.8 + low * .2);
    vec3 white = vec3(.86, .89, .93) * sunlight * clamp(sunUp * 1.2 + .12, 0., 1.) * depth + vec3(.01, .014, .024);
    float cover = clamp(low * 1.05, 0., 1.);
    c = mix(c, white, cover);
    c = mix(c, white * .92, high * .36 * (1. - cover));

    /* Air thickens toward the edge, blue by day and warm where the sun sets. */
    float haze = 1. - exp(-(1. / (max(dot(n, v), 0.) + .15) - .87) * .16);
    vec3 sky = mix(vec3(1., .42, .18), vec3(.2, .46, 1.), smoothstep(-.08, .3, sunUp)) * smoothstep(-.3, .22, sunUp);
    c = c * (1. - haze * .5) + sky * haze * .85 + vec3(.1, .22, .5) * day * .03;
    gl_FragColor = vec4(c, 1.);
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
    float glow = exp(-height / uThin) * .85 + exp(-height / (uThin * 3.6)) * .2;
    float sunUp = dot(normalize(nearest), uSun);
    vec3 blue = mix(vec3(.42, .68, 1.), vec3(.12, .3, .95), smoothstep(0., uThin * 2.5, height));
    gl_FragColor = vec4(mix(vec3(1., .45, .2), blue, smoothstep(-.1, .3, sunUp)), glow * smoothstep(-.32, .2, sunUp) * uAlpha);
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

const LIGHT_VERTEX = /* glsl */`
  attribute float aSize, aStrength;
  uniform float uUnit;
  uniform vec3 uSun;
  varying float vStrength;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vec3 n = normalize(normalMatrix * position);
    float night = 1. - smoothstep(-.12, .14, dot(n, uSun));
    vStrength = aStrength * night * smoothstep(.05, .3, dot(n, normalize(-view.xyz)));
    gl_PointSize = max(1., aSize * uUnit * .8);
    gl_Position = projectionMatrix * view;
  }`;
const LIGHT_FRAGMENT = /* glsl */`
  precision highp float;
  varying float vStrength;
  void main() {
    float a = pow(max(0., 1. - length(gl_PointCoord * 2. - 1.)), 1.8) * vStrength;
    gl_FragColor = vec4(mix(vec3(1., .58, .22), vec3(1., .92, .76), a), a);
  }`;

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
  const { renderer, scene, camera, view, start } = createLoop(holder, light);

  const maskWidth = Math.min(light ? 2048 : 4096, renderer.capabilities.maxTextureSize);
  const mask = landMask(maskWidth);
  const maps = await bakeEarth(renderer, { width: maskWidth, mask, maskWidth, coast: .3 });
  mask.dispose();

  const uTime = { value: 0 };
  const uCloud = { value: 0 };
  const uSun = { value: SUN_START.clone() };
  const uNear = { value: 1 };
  const shared = { uPaper: { value: new Color('#090a0a') }, uScale: { value: 1 }, uTime, uFade: { value: 0 }, uGlow: { value: 0 } };
  const value = (amount = 0) => ({ value: amount });
  const air = { uSun, uRadius: value(1), uAlpha: value(1), uThin: value(.011) };
  const dust = { uAlpha: value(1), uAspect: value(1), uWide: value() };
  const lightUnit = value(1);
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
    vertexShader: EARTH_VERTEX, fragmentShader: EARTH,
    uniforms: { ...shared, uSurface: { value: maps.surface }, uRelief: { value: maps.relief }, uSun, uCloud, uNear },
  }));
  const shell = new Mesh(new SphereGeometry(1.03 * 1.3, 64, 32), new ShaderMaterial({
    vertexShader: AIR_VERTEX, fragmentShader: AIR, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: air,
  }));
  spin.add(globe);
  for (const north of [true, false]) {
    spin.add(new Points(lightGeometry(north), new ShaderMaterial({
      vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, side: FrontSide,
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uUnit: lightUnit, uSun },
    })));
  }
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
    uCloud.value = time * .0011;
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
    spin.rotation.y = -.35 + time * .018;
    earth.visible = across > 1.6;
    lightUnit.value = size * pixels;
    shared.uScale.value = size;
    uNear.value = ramp(30, 320, across);
    air.uRadius.value = size * 1.03;
    air.uThin.value = .011 + .07 * (1 - ramp(12, 200, across));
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
  return { ...controls, dispose() { controls.dispose(); maps.dispose(); } };
}
