import {
  ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping,
  Scene, ShaderMaterial, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { prepare } from './stageLoop';

/*
 * Earth's surface, drawn once into two textures when a scene starts, so each frame only has to light it.
 * surface: colour (stored as its square root, to keep dark sea smooth) and, in alpha, how much is land.
 * relief:  slope east and north, then two layers of cloud.
 * Coastlines come from the land mask. Climate, mountains and cloud are generated here: broad regions are
 * placed by hand so deserts, forests, ranges and ice sit where they do on Earth, and noise does the rest.
 */

type Region = [lon: number, lat: number, width: number, height: number, weight: number];

const ARID: Region[] = [
  [-8, 22, 12, 7, 1], [8, 23, 12, 7, 1], [24, 23, 11, 7, 1], [46, 23, 9, 7, 1], [58, 31, 8, 5, .8], [62, 41, 10, 4, .8],
  [83, 39, 7, 3, 1], [103, 42, 10, 4, .9], [71, 27, 3, 3, .7], [128, -25, 11, 6, 1], [138, -27, 7, 5, .8], [19, -24, 6, 6, .8],
  [14, -22, 2.5, 7, .6], [-70, -23, 2, 7, .9], [-68, -44, 3, 6, .6], [-111, 32, 7, 5, .8], [-116, 39, 4, 4, .5], [46, 7, 5, 4, .6],
];
const WET: Region[] = [
  [-62, -4, 12, 8, 1], [-55, 3, 7, 4, .6], [-48, -22, 4, 6, .5], [-87, 14, 6, 4, .6], [21, 0, 9, 6, 1], [-5, 7, 9, 2.5, .7],
  [102, 17, 7, 8, .8], [112, 0, 16, 6, 1], [141, -5, 6, 3, 1], [122, 12, 3, 6, .7], [78, 14, 4, 6, .4], [92, 25, 4, 3, .8],
  [111, 26, 8, 5, .7], [135, 36, 7, 5, .7], [-84, 33, 8, 4, .7], [-76, 45, 10, 6, .7], [-123, 49, 3, 7, .8], [10, 50, 16, 7, .6],
  [50, 58, 30, 7, .7], [100, 60, 35, 7, .7], [-100, 56, 30, 6, .7], [18, 63, 8, 5, .7], [48, -18, 2, 6, .5], [151, -30, 2.5, 9, .6],
  [172, -42, 4, 5, .7], [-73, -43, 1.5, 7, .7],
];
const HIGH: Region[] = [
  [84, 29, 10, 1.8, 1], [88, 33, 11, 3.5, .8], [73, 36, 5, 2.5, 1], [80, 42, 8, 1.6, .8], [90, 49, 5, 2.5, .6],
  [-77, -7, 2, 9, 1], [-68, -20, 2.2, 9, 1], [-70.5, -38, 1.6, 10, .9], [-74, 5, 2.5, 5, .8],
  [-109, 41, 4, 7, .7], [-116, 51, 4, 6, .8], [-120, 40, 1.8, 7, .6], [-148, 62, 9, 2.5, .9], [-128, 56, 4, 5, .8], [-104, 24, 3, 6, .6],
  [10, 46.5, 4.5, 1.3, .9], [0, 42.7, 2.2, .7, .6], [24, 46.5, 3, 1.5, .4], [44, 42.6, 4, 1, .9], [40, 38.5, 6, 2, .5], [50, 32, 4, 4, .6],
  [13, 64, 2.5, 6, .6], [59, 60, 1.5, 8, .35], [-4, 32.5, 6, 1.6, .6], [39, 10, 3.5, 4.5, .7], [34, -3, 3, 6, .4], [29, -30, 2.5, 3, .5],
  [140, 64, 18, 5, .5], [159, 56, 2, 5, .7], [137.5, 36, 1.5, 2, .6], [148, -33, 1.6, 8, .35], [170.5, -43.7, 2, 2, .9], [141, -5, 5, 1.2, .8],
];
/* Where weather turns: [longitude, latitude, strength]. Storms turn one way in the north and the other in the south. */
const STORMS = [[-38, 47, 1.5], [158, 44, -1.3], [-150, 50, 1.4], [20, 62, 1], [-100, -52, -1.5], [30, -48, 1.4], [110, -50, -1.3], [-20, -42, 1.1], [75, -18, .9], [-130, 16, -.9]];

const number = (value: number) => value.toFixed(3);
const sum = (regions: Region[]) => regions
  .map(([lon, lat, width, height, weight]) => `${number(weight)} * region(ll, vec2(${number(lon)}, ${number(lat)}), vec2(${number(width)}, ${number(height)}))`)
  .join('\n      + ');
const storms = STORMS.map(([lon, lat, strength]) => {
  const [a, b] = [lon * Math.PI / 180, lat * Math.PI / 180];
  return `d = turn(d, vec3(${number(Math.cos(b) * Math.sin(a))}, ${number(Math.sin(b))}, ${number(Math.cos(b) * Math.cos(a))}), ${number(strength)});`;
}).join('\n    ');

const BAKE = /* glsl */`
  precision highp float;
  precision highp int;
  varying vec2 vUv;
  uniform sampler2D uMask;
  uniform float uCoast, uBias, uStep;
  uniform int uPass;
  const mat3 TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
  float hash(vec3 p) {
    uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
    uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
    return float(n >> 8) / 16777216.;
  }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p, int count) {
    float v = 0., a = .5;
    for (int i = 0; i < 10; i++) { if (i >= count) break; v += a * noise(p); p = TURN * p * 2.02 + 3.1; a *= .5; }
    return v;
  }
  /* Sharp ridges whose fine detail gathers on the high ground, as it does on worn mountains. */
  float ridges(vec3 p, int count) {
    float v = 0., a = .5, keep = 1.;
    for (int i = 0; i < 10; i++) {
      if (i >= count) break;
      float r = 1. - abs(noise(p) * 2. - 1.); r *= r;
      v += a * r * keep; keep = clamp(r * 1.7, 0., 1.); p = TURN * p * 2.07 + 1.7; a *= .5;
    }
    return v;
  }
  vec2 mapUv(vec3 d) { return vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }
  float mask(vec3 d, float lod) { return textureLod(uMask, mapUv(d), max(0., lod + uBias)).r; }
  float region(vec2 ll, vec2 at, vec2 size) {
    vec2 q = ll - at; q.x = mod(q.x + 180., 360.) - 180.; q /= size;
    return exp(-dot(q, q));
  }
  /* Longitude and latitude in degrees, nudged so no region has a drawn edge. */
  vec2 place(vec3 d) {
    vec2 ll = vec2(atan(d.x, d.z), asin(clamp(d.y, -1., 1.))) * 57.29578;
    return ll + (vec2(fbm(d * 3. + 11., 5), fbm(d * 3. + 37., 5)) - .5) * vec2(10., 7.);
  }
  float landAt(vec3 d) {
    float crisp = mask(d, 0.), soft = mask(d, 2.);
    float edge = 4. * soft * (1. - soft);
    float wander = (fbm(d * 70., 8) - .5) * 1.5 + (fbm(d * 420., 5) - .5) * .5;
    return smoothstep(.42, .58, mix(crisp, soft, .65 * step(.001, uCoast)) + wander * edge * uCoast);
  }
  float highAt(vec2 ll) {
    return ${sum(HIGH)};
  }
  float heightAt(vec3 d) {
    float inland = smoothstep(.45, .92, mask(d, 3.));
    float range = clamp(highAt(place(d)), 0., 1.3) + .12 * smoothstep(.54, .72, fbm(d * 5. + 71., 5));
    vec3 bend = (vec3(fbm(d * 9. + 3., 4), fbm(d * 9. + 13., 4), fbm(d * 9. + 23., 4)) - .5) * .09;
    float peaks = ridges((d + bend) * 15., 9);
    return inland * (range * (.22 + .78 * peaks) + .028 * fbm(d * 34., 6) + .02 * ridges(d * 46. + 9., 6));
  }
  vec3 turn(vec3 d, vec3 axis, float strength) {
    float a = strength * exp(-pow(acos(clamp(dot(d, axis), -1., 1.)) / .27, 2.));
    return d * cos(a) + cross(axis, d) * sin(a) + axis * dot(axis, d) * (1. - cos(a));
  }

  vec4 surface(vec3 d) {
    vec2 ll = place(d);
    float lat = ll.y, far = abs(lat);
    float land = landAt(d), inland = mask(d, 5.), h = heightAt(d);
    float fine = fbm(d * 60., 7), broad = fbm(d * 7. + 19., 6), patchy = fbm(d * 21. + 5., 6);

    float arid = ${sum(ARID)};
    arid += .3 * exp(-pow((far - 24.) / 9., 2.)) * smoothstep(.55, .95, inland);
    float wet = .34 + ${sum(WET)};
    wet += .7 * exp(-pow(lat / 9., 2.)) * (1. - clamp(arid, 0., 1.));

    vec3 green = mix(vec3(.036, .07, .022), vec3(.016, .052, .014), smoothstep(30., 12., far));
    green = mix(green, vec3(.02, .042, .02), smoothstep(46., 58., far));
    vec3 open = mix(vec3(.12, .118, .052), vec3(.115, .1, .04), smoothstep(36., 15., far));
    vec3 c = mix(open, green, smoothstep(.2, .66, wet + (broad - .5) * .5 + (patchy - .5) * .3));
    vec3 sand = mix(vec3(.46, .335, .19), vec3(.31, .18, .095), smoothstep(.36, .66, fbm(d * 8. + 3., 6)));
    sand = mix(sand, vec3(.52, .41, .27), smoothstep(.55, .75, fbm(d * 26. + 31., 5)) * .6);
    c = mix(c, sand, smoothstep(.28, .78, arid + (broad - .5) * .5 + (patchy - .5) * .2));
    c = mix(c, vec3(.125, .115, .085), smoothstep(60., 69., lat + (broad - .5) * 12.));
    c *= .72 + fine * .56;
    c = mix(c, vec3(.16, .14, .12) * (.7 + fine * .6), smoothstep(.24, .62, h) * .85);
    float snowline = mix(.95, .2, smoothstep(20., 70., far));
    c = mix(c, vec3(.84, .87, .91), smoothstep(snowline, snowline + .14, h + (fine - .5) * .12));
    float ice = max(smoothstep(70., 77., lat + (broad - .5) * 10.), smoothstep(-60., -65., lat + (broad - .5) * 3.));
    ice = max(ice, smoothstep(.42, .62, 1.3 * region(ll, vec2(-41., 74.), vec2(13., 9.)) + (broad - .5) * .3));
    c = mix(c, mix(vec3(.7, .77, .85), vec3(.88, .9, .93), smoothstep(.3, .7, fine + h)), ice);

    float shelf = (mask(d, 3.) + mask(d, 4.) + mask(d, 5.)) / 3.;
    vec3 sea = mix(vec3(.0028, .014, .046), vec3(.006, .034, .084), smoothstep(.3, .7, fbm(d * 2.6 + 50., 6)));
    sea = mix(sea, vec3(.004, .03, .05), smoothstep(42., 62., far) * .6);
    sea = mix(sea, vec3(.011, .085, .125), pow(smoothstep(.02, .5, shelf), 1.6) * .85);
    sea = mix(sea, vec3(.03, .19, .19), smoothstep(.3, .5, mask(d, 2.)) * smoothstep(34., 20., far) * .55);
    float pack = max(smoothstep(74., 80., lat + (broad - .5) * 16.), smoothstep(-61., -66., lat + (broad - .5) * 9.));
    sea = mix(sea, vec3(.66, .74, .82) * (.75 + fine * .4), pack * smoothstep(.3, .6, fine + pack * .4));
    return vec4(sqrt(mix(sea, c, land)), land);
  }

  vec4 relief(vec3 d) {
    vec3 east = normalize(vec3(d.z, 0., -d.x) + 1e-5), north = cross(d, east);
    float h = heightAt(d);
    vec2 slope = vec2(heightAt(normalize(d + east * uStep)) - h, heightAt(normalize(d + north * uStep)) - h) / uStep;

    float lat = asin(clamp(d.y, -1., 1.)) * 57.29578, far = abs(lat);
    ${storms}
    vec3 bend = vec3(fbm(d * 2. + 5., 5), fbm(d * 2. + 17., 5), fbm(d * 2. + 29., 5)) - .5;
    float cover = .15 * exp(-pow(lat / 7., 2.)) - .1 * exp(-pow((far - 24.) / 9., 2.)) + .12 * exp(-pow((far - 52.) / 13., 2.));
    float body = fbm(d * vec3(2.2, 3.4, 2.2) + bend * 1.7, 9) + cover;
    /* Broad weather, worn at its edges into separate cells, and never one flat sheet. */
    float mass = smoothstep(.5, .77, body);
    float cells = fbm(d * 19. + bend * 5., 7), wisps = fbm(d * 58. + bend * 9., 6);
    float grainy = cells * .65 + wisps * .35;
    float puffs = smoothstep(.37, .62, grainy + (mass - .5) * .5);
    float cloud = mass * mix(puffs, 1., mass * .3) * (.62 + grainy * .7);
    /* A thin veil around the weather, and fields of small cloud between. */
    cloud += smoothstep(.43, .7, body) * (1. - mass) * .2 * smoothstep(.4, .62, wisps);
    cloud += smoothstep(.58, .74, fbm(d * 44. + bend * 6. + 60., 6)) * smoothstep(.44, .58, fbm(d * 6. + 90., 5)) * (1. - mass) * .42;
    float high = fbm(d * vec3(3., 6.5, 3.) + bend * 4.5 + 40., 8);
    high = smoothstep(.56, .84, high + cover * .5) * (.4 + .6 * fbm(d * 44. + bend * 8., 5));
    return vec4(clamp(slope * .028 + .5, 0., 1.), clamp(cloud, 0., 1.), clamp(high, 0., 1.));
  }

  void main() {
    float lon = (vUv.x - .5) * 6.2831853, lat = (vUv.y - .5) * 3.14159265;
    vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
    gl_FragColor = uPass == 0 ? surface(d) : relief(d);
  }`;

export interface EarthTextures {
  surface: Texture;
  relief: Texture;
  dispose(): void;
}

interface Options {
  /** Width of the colour texture. The relief texture never needs to be wider than 2048. */
  width: number;
  mask: Texture;
  maskWidth: number;
  /** How far coasts wander from the drawn coastline. 0 keeps them exact, to match drawn outlines. */
  coast: number;
}

/* The shader is prepared off the main thread where the browser allows, then drawn twice. */
export async function bakeEarth(renderer: WebGLRenderer, { width, mask, maskWidth, coast }: Options): Promise<EarthTextures> {
  const most = renderer.capabilities.maxTextureSize;
  const sizes = [Math.min(width, most), Math.min(width, 2048, most)];
  const targets = sizes.map(size => {
    const target = new WebGLRenderTarget(size, size / 2, {
      depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
      wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping,
    });
    target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return target;
  });
  const material = new ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: BAKE, depthTest: false, depthWrite: false,
    uniforms: { uMask: { value: mask }, uCoast: { value: coast }, uBias: { value: Math.log2(maskWidth / 4096) }, uStep: { value: 1 }, uPass: { value: 0 } },
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  await prepare(renderer, scene, camera);
  const before = renderer.getRenderTarget();
  targets.forEach((target, pass) => {
    material.uniforms.uPass.value = pass;
    material.uniforms.uStep.value = Math.PI * 2 / sizes[pass] * 1.5;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  });
  renderer.setRenderTarget(before);
  material.dispose();
  quad.geometry.dispose();
  return { surface: targets[0].texture, relief: targets[1].texture, dispose() { targets.forEach(target => target.dispose()); } };
}
