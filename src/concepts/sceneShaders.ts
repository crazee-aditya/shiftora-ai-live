/* Noise, light and haze shared by the globe and the city, so both look made of the same materials. */
export const SHADER_BASE = /* glsl */`
  precision highp float;
  varying vec3 vDir; varying vec3 vPos; varying vec3 vView; varying vec3 vNormal2; varying vec2 vUv2;
  uniform vec3 uPaper;
  uniform float uScale, uTime, uFade, uGlow;
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
  float ridge(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { float n = 1. - abs(noise(p) * 2. - 1.); v += a * n * n; p = p * 2.07 + 3.7; a *= .5; } return v; }
  vec3 flatNormal() { vec3 n = normalize(cross(dFdx(vView), dFdy(vView))); return dot(n, -vView) < 0. ? -n : n; }
  vec3 bump(vec3 n, float height, float strength) {
    vec3 dx = dFdx(vView), dy = dFdy(vView), r1 = cross(dy, n), r2 = cross(n, dx);
    float det = dot(dx, r1);
    return normalize(abs(det) * n - sign(det) * strength * uScale * (dFdx(height) * r1 + dFdy(height) * r2));
  }
  vec3 lit(vec3 base, vec3 n, float shine, float tight) {
    vec3 v = normalize(-vView), l = normalize(vec3(-.6, .78, .62)), h = normalize(l + v);
    float light = clamp((dot(n, l) + .3) / 1.3, 0., 1.);
    vec3 c = base * (mix(vec3(.34, .31, .29), vec3(.5, .52, .54), n.y * .5 + .5) + vec3(1., .96, .9) * light * light * 1.08);
    c += shine * pow(max(dot(n, h), 0.), tight) * vec3(1., .97, .92);
    return mix(c, uPaper, pow(1. - max(dot(n, v), 0.), 3.5) * .4);
  }
  void finish(vec3 c) { gl_FragColor = vec4(mix(c, uPaper, uFade), 1.); }
`;

export const SHADER_END = '#include <colorspace_fragment>\n}';
