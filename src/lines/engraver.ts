import type { Medium } from './stage';

/*
 * Redraws a photograph the way a banknote engraver would: one set of level lines that swell where the
 * picture is dark and thin out where it is light. The lines never change. The picture they carry does.
 * It is one small shader, with no 3D library behind it.
 */

/** A photo from public/photos: its useful range of tone, and the part that must stay in frame. */
export interface Plate {
  /** Darkest and lightest values worth drawing, from 0 to 1. */
  tone: [black: number, white: number];
  /** Centre of interest, from the top left. */
  focus: [x: number, y: number];
  /** Height of interest in a wide frame, where the middle of the photo wouldn't explain it. */
  wide?: number;
}

export const PLATES = {
  travel: { tone: [.02, .86], focus: [.5, .53], wide: .37 },
  hospitality: { tone: [.02, .9], focus: [.52, .56], wide: .35 },
  manufacturing: { tone: [.05, .62], focus: [.46, .66] },
  legal: { tone: [.05, .52], focus: [.5, .42] },
  logistics: { tone: [.08, .6], focus: [.45, .62] },
  insurance: { tone: [.02, .88], focus: [.55, .5] },
  education: { tone: [.03, .86], focus: [.5, .52] },
  'consumer-goods': { tone: [.2, .7], focus: [.55, .66] },
  partner: { tone: [.03, .72], focus: [.6, .44] },
  'topic-business': { tone: [.02, .9], focus: [.5, .5] },
  'topic-chips': { tone: [.04, .6], focus: [.5, .5] },
  'topic-models': { tone: [.02, .9], focus: [.5, .5] },
  'topic-policy': { tone: [.04, .6], focus: [.45, .5] },
  'topic-research': { tone: [.02, .6], focus: [.5, .5] },
} satisfies Record<string, Plate>;

export type PlateName = keyof typeof PLATES;

/** Everything one frame needs. Lengths are in device pixels. */
export interface View {
  from: PlateName;
  to: PlateName;
  /** 0 shows `from`, 1 shows `to`. */
  mix: number;
  /** 0 is a blank sheet, 1 is fully drawn. */
  drawn: number;
  /** 0 is the engraving, 1 is the photograph. */
  real: number;
  /** The part of the canvas the photo must cover. */
  frame: { x: number; y: number; width: number; height: number };
  /** Where the longest lines end, and how far the others stop short of it. A negative length opens the right side. */
  taper: { start: number; length: number };
  pitch: number;
  night: boolean;
  /** Sideways travel of near parts against far ones. */
  lean: number;
  touch: { x: number; y: number; strength: number };
  time: number;
}

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec4 uFitA, uFitB;
uniform vec3 uToneA, uToneB;
uniform vec2 uSize, uTaper, uSizeA, uSizeB;
uniform vec3 uTouch, uInk;
uniform float uTop, uPitch, uMix, uDrawn, uReal, uNight, uLean, uTime;
out vec4 color;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

/* Smooth curves through a very small copy of the photo. Plain filtering leaves visible corners in the lines. */
float soft(sampler2D photo, vec2 uv, vec2 size) {
  vec2 grid = max(vec2(1.), floor(size / 32.));
  vec2 st = uv * grid - .5;
  vec2 cell = floor(st), f = st - cell;
  vec2 g = 1. - f, f3 = f * f * f, g3 = g * g * g;
  vec2 w0 = g3 / 6., w3 = f3 / 6.;
  vec2 w1 = (4. - 6. * f * f + 3. * f3) / 6.;
  vec2 w2 = 1. - w0 - w1 - w3;
  vec2 low = w0 + w1, high = w2 + w3;
  vec2 a = (cell - .5 + w1 / low) / grid, b = (cell + 1.5 + w3 / high) / grid;
  return low.y * (low.x * textureLod(photo, a, 5.).r + high.x * textureLod(photo, vec2(b.x, a.y), 5.).r)
    + high.y * (low.x * textureLod(photo, vec2(a.x, b.y), 5.).r + high.x * textureLod(photo, b, 5.).r);
}

float tone(sampler2D photo, vec2 uv, vec3 range, float spread) {
  float value = (textureLod(photo, uv, 1.).r + textureLod(photo, uv + vec2(0., spread), 1.).r + textureLod(photo, uv - vec2(0., spread), 1.).r) / 3.;
  return pow(clamp((value - range.x) / (range.y - range.x), 0., 1.), range.z);
}

/* 0 to 1 as a soft front crosses the sheet from left to right. */
float sweep(float amount, float across, float late, float softness) {
  return smoothstep(0., 1., (amount * (1. + softness + .3) - across - late * .3) / softness);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uTop - gl_FragCoord.y);
  float across = px.x / uSize.x;
  vec2 uvA = px * uFitA.xy + uFitA.zw, uvB = px * uFitB.xy + uFitB.zw;
  bool changing = uMix > 0.;

  /* Light parts of the photo rise, so the lines bend over them as over a coin. */
  float front = changing ? sweep(uMix, across, .5, .7) : 0.;
  float height = soft(uA, uvA, uSizeA);
  if (changing) height = mix(height, soft(uB, uvB, uSizeB), front);
  float passing = sin(front * 3.14159265);
  float relief = (height - .4) * 2.1
    + passing * .85 * sin(across * 13. - uTime * 2.2)
    + (1. - smoothstep(0., 1., uDrawn)) * .5 * sin(across * 7. + uTime * 1.6);
  vec2 reach = (px - uTouch.xy) / (uPitch * 21.);
  relief += uTouch.z * exp(-dot(reach, reach)) * 2.3;
  float still = 1. - uReal;
  float shift = relief * uPitch * still;

  float y = px.y + shift;
  float row = floor(y / uPitch), cell = y / uPitch - row;
  float late = hash(row + 3.);
  /* The tone is read at the line, not at the pixel, so an edge stays clean along its whole length. */
  float centre = (row + .5 + (cell < .5 ? -.24 : .24)) * uPitch - shift;
  vec2 lean = vec2((height - .45) * uLean, 0.);
  vec2 atA = (vec2(px.x, centre) + lean) * uFitA.xy + uFitA.zw;
  float light = tone(uA, atA, uToneA, uPitch * .16 * uFitA.y);
  float pinch = 1.;
  if (changing) {
    float m = sweep(uMix, across, late, .42);
    vec2 atB = (vec2(px.x, centre) + lean) * uFitB.xy + uFitB.zw;
    light = mix(light, tone(uB, atB, uToneB, uPitch * .16 * uFitB.y), m);
    pinch = 1. - .8 * sin(m * 3.14159265);
  }

  float weight = uNight > .5 ? light : 1. - light;
  /* Lines first cross the sheet as hairlines, then swell into the picture. */
  float arrive = sweep(min(1., uDrawn * 1.7), across, late, .12);
  float swell = sweep(clamp(uDrawn * 1.6 - .6, 0., 1.), across, late, .55);
  weight = mix(.075, weight * pinch, swell) * arrive;

  /* The open edge is cut like a rule: every eighth line runs longest, then fourths, halves and singles. */
  float open = 1.;
  if (uTaper.y != 0.) {
    float span = abs(uTaper.y);
    float step8 = mod(row, 8.), step4 = mod(row, 4.), step2 = mod(row, 2.);
    float inset = step8 < .5 ? 0. : step4 < .5 ? .2 : step2 < .5 ? .42 : .62;
    float edge = ((px.x - uTaper.x) * sign(uTaper.y) - inset * span) / (span * (1.35 - inset));
    open = smoothstep(0., 1., edge);
    weight *= open;
  }

  float full = uReal > 0. ? sweep(uReal, across * .6, late, .6) : 0.;
  /* The photograph is still printed in lines: they almost touch, and run out at the same open edge. */
  float half_ = mix(clamp(weight * 1.02 - .01, 0., 1.), open * .9, full) * uPitch * .5;
  float cover = clamp(half_ - abs(cell - .5) * uPitch + .5, 0., 1.) * max(full * smoothstep(0., .06, open), smoothstep(.02, .08, weight));
  vec3 ink = uInk;
  if (full > 0.) {
    /* On ink, the darker photos are printed lighter, so they all carry. */
    vec2 white = mix(vec2(1.), vec2(uToneA.y, uToneB.y), uNight * .75);
    float value = min(1., textureLod(uA, uvA, 0.).r / white.x);
    if (changing) value = mix(value, min(1., textureLod(uB, uvB, 0.).r / white.y), sweep(uMix, across, late, .42));
    ink = mix(uInk, value * vec3(1., .992, .974), full);
  }
  color = vec4(ink * cover, cover);
}`;

export const INK = [17 / 255, 17 / 255, 15 / 255] as const;
export const CHALK = [241 / 255, 239 / 255, 231 / 255] as const;

interface Loaded { texture: WebGLTexture; width: number; height: number }

const UNIFORMS = ['uA', 'uB', 'uFitA', 'uFitB', 'uToneA', 'uToneB', 'uSize', 'uSizeA', 'uSizeB', 'uTaper', 'uTouch', 'uInk',
  'uTop', 'uPitch', 'uMix', 'uDrawn', 'uReal', 'uNight', 'uLean', 'uTime'] as const;

export const photoUrl = (name: PlateName) => `/photos/${name}.webp`;

/** Draws into its own canvas. Returns null without WebGL 2 or a graphics chip to run it, so the page can show the plain photo. */
export function createEngraver(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  /* Drawn by the processor instead, the lines would be slow and could stall the browser. */
  const chip = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|basic render/i.test(String(gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) for (const shader of gl.getAttachedShaders(program) ?? []) console.error(gl.getShaderInfoLog(shader));
    return null;
  }
  gl.useProgram(program);
  const at = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(program, name)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(at.uA, 0);
  gl.uniform1i(at.uB, 1);

  const loaded = new Map<PlateName, Loaded>();
  const loading = new Map<PlateName, Promise<void>>();

  function load(name: PlateName) {
    const waiting = loading.get(name);
    if (waiting) return waiting;
    const image = new Image();
    image.decoding = 'async';
    image.src = photoUrl(name);
    const ready = image.decode().then(() => {
      if (gl!.isContextLost()) throw new Error('The graphics context was lost');
      const texture = gl!.createTexture();
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
      /* The photos are grey, so one channel holds everything. */
      gl!.pixelStorei(gl!.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl!.NONE);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, gl!.RED, gl!.UNSIGNED_BYTE, image);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      loaded.set(name, { texture, width: image.naturalWidth, height: image.naturalHeight });
    });
    loading.set(name, ready);
    /* A download that failed may be tried again, but not at once. */
    ready.catch(() => window.setTimeout(() => loading.delete(name), 4000));
    return ready;
  }

  /* Scales and places a photo the way object-fit: cover does, keeping its centre of interest in view. */
  function fit(name: PlateName, { width, height }: Loaded, frame: View['frame']): [number, number, number, number] {
    const { focus: [focusX, middle], wide = middle }: Plate = PLATES[name];
    const focusY = frame.width > frame.height * 1.4 ? wide : middle;
    const scale = Math.max(frame.width / width, frame.height / height);
    const [w, h] = [width * scale, height * scale];
    const left = Math.min(frame.x, Math.max(frame.x + frame.width - w, frame.x + frame.width / 2 - focusX * w));
    const top = Math.min(frame.y, Math.max(frame.y + frame.height - h, frame.y + frame.height / 2 - focusY * h));
    return [1 / w, 1 / h, -left / w, -top / h];
  }

  return {
    canvas,
    load,
    has: (name: PlateName) => loaded.has(name),
    lost: () => gl.isContextLost(),
    /** Draws one frame into the top left of the canvas, which grows to fit the largest picture. */
    draw(view: View, width: number, height: number) {
      const a = loaded.get(view.from);
      const b = loaded.get(view.to);
      if (!a || !b) return;
      if (canvas.width < width) canvas.width = width;
      if (canvas.height < height) canvas.height = height;
      gl.viewport(0, canvas.height - height, width, height);
      gl.scissor(0, canvas.height - height, width, height);
      gl.enable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, a.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b.texture);
      const plates: [Plate, Plate] = [PLATES[view.from], PLATES[view.to]];
      gl.uniform4f(at.uFitA, ...fit(view.from, a, view.frame));
      gl.uniform4f(at.uFitB, ...fit(view.to, b, view.frame));
      const gamma = view.night ? 1.1 : .8;
      gl.uniform3f(at.uToneA, ...plates[0].tone, gamma);
      gl.uniform3f(at.uToneB, ...plates[1].tone, gamma);
      gl.uniform2f(at.uSizeA, a.width, a.height);
      gl.uniform2f(at.uSizeB, b.width, b.height);
      gl.uniform2f(at.uSize, width, height);
      gl.uniform2f(at.uTaper, view.taper.start, view.taper.length);
      gl.uniform3f(at.uTouch, view.touch.x, view.touch.y, view.touch.strength);
      gl.uniform3f(at.uInk, ...(view.night ? CHALK : INK));
      gl.uniform1f(at.uTop, canvas.height);
      gl.uniform1f(at.uPitch, view.pitch);
      gl.uniform1f(at.uMix, view.mix);
      gl.uniform1f(at.uDrawn, view.drawn);
      gl.uniform1f(at.uReal, view.real);
      gl.uniform1f(at.uNight, view.night ? 1 : 0);
      gl.uniform1f(at.uLean, view.lean);
      gl.uniform1f(at.uTime, view.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export type Engraver = NonNullable<ReturnType<typeof createEngraver>>;

export interface Layout {
  /** The area the photo covers, in CSS pixels. */
  frame: View['frame'];
  taper: View['taper'];
}

/** A picture that fills the canvas edge to edge. */
const whole = (width: number, height: number): Layout => ({ frame: { x: 0, y: 0, width, height }, taper: { start: 0, length: 0 } });

export interface PlateOptions {
  night?: boolean;
  /** Distance between lines, in CSS pixels. */
  pitch?: number | ((width: number) => number);
  layout?(width: number, height: number): Layout;
}

/** A whole number of device pixels keeps every line the same. */
const spacing = (pitch: NonNullable<PlateOptions['pitch']>, width: number, ratio: number) =>
  Math.max(3, Math.round((typeof pitch === 'number' ? pitch : pitch(width / ratio)) * ratio));

/*
 * One engraver draws every picture on the page and copies each to a canvas of its own. Browsers allow only a few
 * graphics contexts at a time and take back the oldest, which leaves a broken picture. A copy keeps what it shows.
 */
const users = new Set<Medium>();
let engraver: Engraver | null = null;
let able = true;

function press() {
  /* A lost context never draws again, but the browser may allow a new one. */
  if (engraver?.lost()) engraver = null;
  if (engraver || !able) return engraver;
  engraver = createEngraver(document.createElement('canvas'));
  able = !!engraver;
  /* A page kept for the Back button holds on to its pictures, and gives up the context that drew them. */
  window.addEventListener('pagehide', close);
  return engraver;
}

function close() {
  engraver?.dispose();
  engraver = null;
}

/** Photographs as something a stage can show, one at a time. Returns null where lines can't be drawn. */
export function engravings(canvas: HTMLCanvasElement, plates: readonly PlateName[], { night = false, pitch = 5, layout = whole }: PlateOptions): Medium | null {
  const context = canvas.getContext('2d');
  if (!context || !press()) return null;
  /* High-contrast themes replace the page's own colors, and the lines have to stand out from theirs. */
  const forced = window.matchMedia('(forced-colors: active)');
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const medium: Medium = {
    async load(index) {
      const drawer = press();
      if (!drawer) throw new Error('No graphics context');
      await drawer.load(plates[index]).catch(error => { if (!drawer.lost()) throw error; });
      /* If the context went while the photo was on its way, a new one starts again. */
      if (users.has(medium) && press() !== drawer) await medium.load(index);
    },
    draw({ from, to, ...moment }, width, height, ratio) {
      const drawer = press();
      const names = [plates[from], plates[to]];
      /* A new engraver needs its photos again. Until it has them, the picture stays as it was. */
      if (!drawer || !names.every(drawer.has)) return Promise.all([from, to].map(medium.load));
      const { frame, taper } = layout(width / ratio, height / ratio);
      drawer.draw({
        ...moment, night: forced.matches ? dark.matches : night, from: names[0], to: names[1],
        frame: { x: frame.x * ratio, y: frame.y * ratio, width: frame.width * ratio, height: frame.height * ratio },
        taper: { start: taper.start * ratio, length: taper.length * ratio },
        pitch: spacing(pitch, width, ratio),
      }, width, height);
      context.clearRect(0, 0, width, height);
      context.drawImage(drawer.canvas, 0, 0, width, height, 0, 0, width, height);
    },
    dispose() {
      users.delete(medium);
      if (!users.size) close();
    },
  };
  users.add(medium);
  return medium;
}
