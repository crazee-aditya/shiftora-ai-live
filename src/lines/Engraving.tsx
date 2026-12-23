import { useEffect, useRef } from 'react';
import { engravings, photoUrl, type Layout, type PlateName } from './engraver';
import { createStage, type Stage } from './stage';

/* Matches the width in case-opening.css where the words move above the picture. */
const COMPACT = '(max-width: 53.75em)';

/**
 * A photograph drawn in ruled lines, which settle into the photo itself. The lines run out toward the words on the left.
 * The plain photo is in the page too, and shows wherever the lines can't be drawn.
 */
export function Engraving({ plate }: { plate: PlateName }) {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = holder.current;
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compact = window.matchMedia(COMPACT);
    const layout = (width: number, height: number): Layout => ({
      frame: { x: 0, y: 0, width, height },
      taper: compact.matches ? { start: 0, length: 0 } : { start: .02 * width, length: .34 * width },
    });
    let stage: Stage | null = null;
    let inView = false;
    const giveWay = () => {
      stage?.dispose();
      stage = null;
      root.dataset.lines = 'off';
    };
    stage = createStage(root, canvas => engravings(canvas, [plate], { night: true, layout }), {
      count: 1, settles: true, onReady: () => { root.dataset.lines = 'on'; }, onFail: giveWay,
    });
    if (!stage) giveWay();

    const sync = () => {
      stage?.setStill(reduced.matches);
      stage?.setVisible(inView && !document.hidden);
    };
    const watch = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
    watch.observe(root);
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const box = root.getBoundingClientRect();
      stage?.setPointer(event.clientX - box.left, event.clientY - box.top, true);
    };
    const leave = () => stage?.setPointer(0, 0, false);
    root.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    sync();

    return () => {
      watch.disconnect();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      stage?.dispose();
      delete root.dataset.lines;
    };
  }, [plate]);

  return (
    <div ref={holder} className="engraving" aria-hidden="true">
      <img className="engraving__photo" src={photoUrl(plate)} alt="" decoding="async" {...{ fetchpriority: 'high' }} />
    </div>
  );
}
