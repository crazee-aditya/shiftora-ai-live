import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

export interface StageScene {
  setProgress(progress: number): void;
  setPointer(x: number, y: number): void;
  setRunning(running: boolean): void;
  setStill(still: boolean): void;
  dispose(): void;
}

const motionQuery = '(prefers-reduced-motion: reduce)';
const prefersStill = () => window.matchMedia(motionQuery).matches;
const serverStill = () => true;
function watchMotion(notify: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

export function useReducedMotion() {
  return useSyncExternalStore(watchMotion, prefersStill, serverStill);
}

/* Asked before loading, so browsers without 3D support never download the scene. */
function supportsStage() {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!context;
  } catch {
    return false;
  }
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/*
 * Ties a pinned 3D stage to the [data-scene] blocks inside a page.
 * Progress is the scene index, with fractions while moving between scenes.
 * `load` must be a stable function. The copy is complete without it, so it may fail safely.
 */
export function useStage<T extends StageScene>(
  journey: RefObject<HTMLElement | null>,
  stage: RefObject<HTMLDivElement | null>,
  load: ((holder: HTMLDivElement) => Promise<T>) | null,
) {
  const active = useRef<T | null>(null);

  useEffect(() => {
    const root = journey.current;
    const holder = stage.current;
    if (!root || !holder) return;
    if (!load) {
      holder.dataset.part = 'start';
      root.style.setProperty('--stage-progress', '0');
      return;
    }
    delete root.dataset.globe;
    const reduced = window.matchMedia(motionQuery);
    const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));
    let disposed = false;
    let frame = 0;
    let visible = true;
    let anchors: [number, number][] = [];

    /* The scroll range over which each scene rests. The stage moves between these ranges. */
    const measure = () => {
      const view = window.innerHeight;
      anchors = blocks.map((block, index) => {
        const top = block.getBoundingClientRect().top + window.scrollY;
        if (index === 0) return [0, view * .08];
        const hold = Math.max(0, block.offsetHeight - view);
        return [top + hold * .3, top + hold * .7];
      });
      paint();
    };
    const position = () => {
      const y = window.scrollY;
      for (let index = anchors.length - 1; index >= 0; index -= 1) {
        const [start, end] = anchors[index];
        if (y < start) continue;
        const next = anchors[index + 1];
        return next && y > end ? index + clamp((y - end) / Math.max(1, next[0] - end)) : index;
      }
      return 0;
    };
    const paint = () => {
      frame = 0;
      const progress = reduced.matches ? 0 : position();
      active.current?.setProgress(progress);
      root.style.setProperty('--stage-progress', progress.toFixed(4));
      /* Lets a stage that scrolls with the page move from its opening to its closing place. */
      holder.dataset.part = progress > 1.05 ? 'end' : 'start';
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const sync = () => {
      active.current?.setStill(reduced.matches);
      active.current?.setRunning(visible && !document.hidden);
      schedule();
    };
    const pointer = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') active.current?.setPointer(event.clientX / window.innerWidth * 2 - 1, event.clientY / window.innerHeight * 2 - 1);
    };

    const resize = new ResizeObserver(measure);
    resize.observe(root);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(holder);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pointermove', pointer, { passive: true });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    measure();

    const ready = supportsStage() ? load(holder) : Promise.reject(new Error('3D is unavailable'));
    ready
      .then(scene => {
        if (disposed) {
          scene.dispose();
          return;
        }
        active.current = scene;
        holder.dataset.ready = 'true';
        measure();
        sync();
      })
      .catch(() => {
        if (disposed) return;
        root.dataset.globe = 'off';
        measure();
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', pointer);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      active.current?.dispose();
      active.current = null;
      delete holder.dataset.ready;
    };
  }, [journey, stage, load]);

  return active;
}
