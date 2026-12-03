import { LineSegments, Mesh, PerspectiveCamera, Points, Scene, WebGLRenderer, type Camera, type Material, type Object3D } from 'three';
import type { StageScene } from './useStage';

/* What a scene needs to draw one frame. Sizes are in scene units at the centre plane. */
export interface StageView {
  halfWidth: number;
  halfHeight: number;
  /** Device pixels per scene unit, and per CSS pixel. */
  pixels: number;
  ratio: number;
  progress: number;
  pointerX: number;
  pointerY: number;
  still: boolean;
}

/*
 * Follows the scroll position like a weight on a spring that never overshoots.
 * It gathers speed and settles, so a wheel's separate steps become one movement.
 */
export function createFollower(rate = 13) {
  let speed = 0;
  return (value: number, target: number, delta: number) => {
    const fade = Math.exp(-rate * delta);
    const gap = value - target;
    const pull = (speed + rate * gap) * delta;
    speed = (speed - rate * pull) * fade;
    return target + (gap + pull) * fade;
  };
}

/*
 * Trades sharpness for smooth movement on slower devices, in steps small enough to pass unnoticed.
 * If a step doesn't help, the delay isn't the drawing (a capped frame rate, or a busy processor),
 * so sharpness is restored and left alone.
 */
export function createPacer(apply: (quality: number) => void) {
  let quality = 1;
  let slow = 0;
  let usual = 0;
  let settled = false;
  let trial: { from: number; before: number; total: number; frames: number } | null = null;
  return {
    get quality() { return quality; },
    /* Gaps over 0.12s are a paused tab, not a slow one. */
    frame(elapsed: number) {
      if (settled || elapsed <= 0 || elapsed > .12) return;
      if (trial) {
        trial.frames += 1;
        if (trial.frames > 6) trial.total += elapsed;
        if (trial.frames < 46) return;
        if (trial.total / 40 > trial.before * .9) {
          quality = trial.from;
          settled = true;
          apply(quality);
        }
        trial = null;
        return;
      }
      usual = usual ? usual + (elapsed - usual) * .08 : elapsed;
      slow = Math.max(0, slow + (elapsed > .024 ? 1 : -1));
      if (slow > 45 && quality > .56) {
        trial = { from: quality, before: usual, total: 0, frames: 0 };
        quality = Math.max(.55, quality * .86);
        slow = 0;
        apply(quality);
      }
    },
  };
}

/*
 * Prepares a scene's shaders without holding up the page, and resolves once they are ready.
 * Unlike three's own compileAsync, it stops quietly if the scene is thrown away while it waits.
 */
export function prepare(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const waiting = renderer.compile(scene, camera);
  return new Promise<void>(resolve => {
    const check = () => {
      for (const material of waiting) {
        const { currentProgram: program } = renderer.properties.get(material) as { currentProgram?: { isReady(): boolean } };
        if (!program || program.isReady()) waiting.delete(material);
      }
      if (waiting.size) setTimeout(check, 10);
      else resolve();
    };
    check();
  });
}

/*
 * Draws everything once into a single pixel, hidden parts included, so shaders and shapes
 * reach the graphics chip before they are needed. Without it, each part stutters as it first appears.
 */
export function warmUp(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const hidden: Object3D[] = [];
  scene.traverse(object => { if (!object.visible) { hidden.push(object); object.visible = true; } });
  renderer.setScissor(0, 0, 1, 1);
  renderer.setScissorTest(true);
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  for (const object of hidden) object.visible = false;
}

/* The canvas, sizing, pacing and cleanup shared by the galaxy and line scenes. */
export function createLoop(holder: HTMLElement, light: boolean) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  holder.append(renderer.domElement);
  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, .1, 120);
  camera.position.z = 10;
  const view: StageView = { halfWidth: 1, halfHeight: 1, pixels: 1, ratio: 1, progress: -1, pointerX: 0, pointerY: 0, still: false };
  const pointer = { x: 0, y: 0 };
  const follow = createFollower();
  let draw: (delta: number) => void = () => undefined;
  let target = 0;
  let running = false;
  let frame = 0;
  let previous = 0;

  const render = (delta: number) => {
    if (view.still) view.progress = 0;
    else if (view.progress < 0) view.progress = target;
    else view.progress = follow(view.progress, target, delta);
    const ease = 1 - Math.exp(-delta * 4);
    view.pointerX += (pointer.x - view.pointerX) * ease;
    view.pointerY += (pointer.y - view.pointerY) * ease;
    draw(delta);
    renderer.render(scene, camera);
  };
  const resize = () => {
    const width = Math.max(1, holder.clientWidth);
    const height = Math.max(1, holder.clientHeight);
    renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, light ? 1.75 : 2) * pacer.quality));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    view.halfHeight = camera.position.z * Math.tan(camera.fov * Math.PI / 360);
    view.halfWidth = view.halfHeight * camera.aspect;
    view.ratio = renderer.getPixelRatio();
    view.pixels = height * view.ratio / (view.halfHeight * 2);
    /* Resizing clears the canvas, so redraw before the browser can show it empty. */
    render(0);
  };
  const pacer = createPacer(resize);
  const tick = (stamp: number) => {
    frame = requestAnimationFrame(tick);
    const elapsed = previous ? (stamp - previous) / 1000 : 0;
    previous = stamp;
    pacer.frame(elapsed);
    render(Math.min(.1, elapsed));
  };
  const update = () => {
    const moving = running && !view.still;
    if (moving && !frame) {
      previous = 0;
      frame = requestAnimationFrame(tick);
    } else if (!moving) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (view.still) render(0);
    }
  };
  const observer = new ResizeObserver(resize);

  const controls: StageScene = {
    setProgress(value) { target = value; },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setRunning(value) { running = value; update(); },
    setStill(value) { view.still = value; update(); },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse(object => {
        if (!(object instanceof Mesh || object instanceof LineSegments || object instanceof Points)) return;
        object.geometry.dispose();
        (object.material as Material).dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  return {
    renderer, scene, camera, view, dispose: controls.dispose,
    start(next: (delta: number) => void) {
      draw = next;
      observer.observe(holder);
      resize();
      return controls;
    },
  };
}
