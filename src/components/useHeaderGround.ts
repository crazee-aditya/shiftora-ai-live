import { useEffect, type RefObject } from 'react';

/** Gives the header the ground, paper or night, of whichever [data-ground] section is passing beneath it. */
export function useHeaderGround(header: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const sections = [...document.querySelectorAll<HTMLElement>('main[data-ground], main [data-ground], footer[data-ground]')];
    let watcher: IntersectionObserver | undefined;
    const watch = () => {
      watcher?.disconnect();
      const line = Math.round(bar.offsetHeight / 2);
      const beneath = new Set<Element>();
      watcher = new IntersectionObserver(entries => {
        for (const { isIntersecting, target } of entries) beneath[isIntersecting ? 'add' : 'delete'](target);
        /* At the very top the header stands above the first section, and matches it. */
        const above = sections[0]?.getBoundingClientRect().top > line ? sections[0] : undefined;
        const section = sections.filter(each => beneath.has(each)).pop() ?? above;
        if (section) bar.dataset.ground = section.dataset.ground;
      }, { rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px` });
      sections.forEach(section => watcher!.observe(section));
    };
    watch();
    window.addEventListener('resize', watch);
    return () => {
      watcher?.disconnect();
      window.removeEventListener('resize', watch);
    };
  }, [header]);
}
