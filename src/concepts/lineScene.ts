import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, LineSegments, NormalBlending, ShaderMaterial, Vector2, Vector4 } from 'three';
import { createLoop, type StageView } from './stageLoop';
import type { StageScene } from './useStage';

/*
 * One set of lines that redraws itself as three forms, in a loop.
 * Every form uses the same lines, so each one unwinds into the next.
 */

export type Point = [number, number, number];
/** line and along both run from 0 to 1. */
export type Form = (line: number, along: number) => Point;

interface Options {
  forms: [Form, Form, Form];
  /** The form shown, complete and still, when reduced motion is on. */
  stillForm: number;
  ink: string;
  strength: number;
  glow?: boolean;
  /** Words the lines must never cross. They fade out before reaching this element. */
  keepClear?: HTMLElement | null;
  place(root: Group, view: StageView, time: number): number | void;
}

const HOLD = 3.6;
const CHANGE = 2.8;
export const smooth = (value: number) => value * value * (3 - 2 * value);

function lineGeometry(forms: Form[], lines: number, steps: number) {
  const points = forms.map(() => [] as number[]);
  const place: number[] = [];
  for (let l = 0; l < lines; l += 1) {
    const line = (l + .5) / lines;
    for (let s = 0; s < steps; s += 1) {
      for (const along of [s / steps, (s + 1) / steps]) {
        forms.forEach((form, i) => points[i].push(...form(line, along)));
        place.push(line, along);
      }
    }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(points[0], 3))
    .setAttribute('aSecond', new Float32BufferAttribute(points[1], 3))
    .setAttribute('aThird', new Float32BufferAttribute(points[2], 3))
    .setAttribute('aPlace', new Float32BufferAttribute(place, 2));
}

const VERTEX = /* glsl */`
  attribute vec3 aSecond, aThird;
  attribute vec2 aPlace;
  uniform float uFrom, uTo, uMix, uTime, uAspect;
  uniform vec2 uPointer;
  varying float vNear, vAlong, vLine, vMove;
  vec3 form(float index) { return index < .5 ? position : index < 1.5 ? aSecond : aThird; }
  void main() {
    /* Lines leave one after another, swing wide, and settle into the next form. */
    float t = clamp(uMix * 1.7 - aPlace.x * .7, 0., 1.);
    t = t * t * (3. - 2. * t);
    vec3 p = mix(form(uFrom), form(uTo), t);
    float move = sin(t * 3.14159265);
    float turn = move * (1.5 + aPlace.x * 1.6);
    p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
    p *= 1. + move * .2;
    p.y += move * .16 * sin(aPlace.y * 12.566 + uTime * 1.4 + aPlace.x * 9.);
    p += .006 * sin(uTime * .9 + aPlace.x * 26. + vec3(0., 2., 4.));

    vec4 view = modelViewMatrix * vec4(p, 1.);
    vec4 middle = modelViewMatrix * vec4(0., 0., 0., 1.);
    float size = length(modelMatrix[0].xyz);
    vNear = (view.z - middle.z) / size;
    vAlong = aPlace.y; vLine = aPlace.x; vMove = move;
    gl_Position = projectionMatrix * view;

    /* The lines part around the cursor. */
    vec2 away = gl_Position.xy / gl_Position.w - uPointer;
    away.x *= uAspect;
    float reach = length(away);
    vec2 push = away / max(reach, .001) * exp(-reach * reach * 22.) * .085;
    gl_Position.xy += vec2(push.x / uAspect, push.y) * gl_Position.w;
  }`;
const FRAGMENT = /* glsl */`
  precision highp float;
  varying float vNear, vAlong, vLine, vMove;
  uniform vec3 uInk;
  uniform float uDraw, uTime, uStrength, uSoft, uGlow;
  uniform vec4 uKeep;
  void main() {
    if (fract(vAlong + vLine * 3.) > uDraw) discard;
    float near = mix(.1, .85, smoothstep(-.35, .55, vNear));
    float trace = pow(fract(vAlong - uTime * .11 + vLine * 2.3), 18.);
    /* Nothing is drawn over the words, however far the lines swing or the cursor pushes them. */
    vec2 p = gl_FragCoord.xy;
    float gap = max(max(uKeep.x - p.x, p.x - uKeep.z), max(uKeep.y - p.y, p.y - uKeep.w));
    float clear = smoothstep(uSoft * .25, uSoft, gap);
    vec3 color = mix(uInk, vec3(1., .72, .42), trace * uGlow);
    gl_FragColor = vec4(color, (near + trace * (.6 + uGlow) + vMove * .08) * uStrength * clear);
    #include <colorspace_fragment>
  }`;

export function createLines(holder: HTMLElement, { forms, stillForm, ink, strength, glow = false, keepClear, place }: Options): StageScene {
  const light = Math.min(window.innerWidth, window.innerHeight) < 600;
  const { scene, view, start } = createLoop(holder, light);
  const uniforms = {
    uFrom: { value: 0 }, uTo: { value: 1 }, uMix: { value: 0 }, uTime: { value: 0 }, uDraw: { value: 0 }, uAspect: { value: 1 },
    uPointer: { value: new Vector2(9, 9) }, uInk: { value: new Color(ink) }, uStrength: { value: strength },
    uKeep: { value: new Vector4(-9e4, -9e4, -8e4, -8e4) }, uSoft: { value: 1 }, uGlow: { value: glow ? 1 : 0 },
  };
  const lines = new LineSegments(lineGeometry(forms, light ? 58 : 84, light ? 130 : 200), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false,
    blending: glow ? AdditiveBlending : NormalBlending,
  }));
  lines.frustumCulled = false;
  const root = new Group();
  root.add(lines);
  scene.add(root);
  let time = 0;

  return start(delta => {
    time += delta;
    const { still, ratio } = view;
    const cycle = time / (HOLD + CHANGE);
    const step = Math.floor(cycle);
    uniforms.uTime.value = time;
    uniforms.uFrom.value = still ? stillForm : step % 3;
    uniforms.uTo.value = still ? stillForm : (step + 1) % 3;
    uniforms.uMix.value = still ? 0 : Math.max(0, (cycle - step) * (HOLD + CHANGE) - HOLD) / CHANGE;
    uniforms.uDraw.value = still ? 1.01 : smooth(Math.min(1, time / 2.6)) * 1.01;
    uniforms.uAspect.value = view.halfWidth / view.halfHeight;

    const bounds = holder.getBoundingClientRect();
    if (view.pointerX || view.pointerY) {
      uniforms.uPointer.value.set(
        ((view.pointerX + 1) / 2 * window.innerWidth - bounds.left) / bounds.width * 2 - 1,
        1 - ((view.pointerY + 1) / 2 * window.innerHeight - bounds.top) / bounds.height * 2,
      );
    }
    if (keepClear) {
      const words = keepClear.getBoundingClientRect();
      uniforms.uKeep.value.set(words.left - bounds.left, bounds.bottom - words.bottom, words.right - bounds.left, bounds.bottom - words.top).multiplyScalar(ratio);
      uniforms.uSoft.value = 70 * ratio;
    }
    uniforms.uStrength.value = strength * (place(root, view, time) ?? 1);
  });
}
