import { useEffect, useRef } from 'react';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { HOME_ABOUT, HOME_CONTACT, HOME_FIRM, HOME_IMPACT } from '../content';
import PartnerSection from './PartnerSection';
import OpeningMandate from './OpeningMandate';
import { useReducedMotion, useStage } from './useStage';
import './globe-journey.css';

const loadGlobe = (holder: HTMLDivElement) => import('./globeScene').then(({ createGlobe }) => createGlobe(holder));

export default function GlobeJourney({ engagementsHref }: { engagementsHref: string }) {
  const journey = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useStage(journey, stage, still ? null : loadGlobe);
  useEffect(() => {
    const root = journey.current;
    const hero = root?.querySelector<HTMLElement>('.opening-mandate');
    const title = hero?.querySelector('h1');
    const lede = hero?.querySelector('.opening-intro');
    if (!root || !hero || !title || !lede) return;
    // Allow enough room beneath the actual mobile copy when it wraps or the reader enlarges the font.
    const align = () => {
      if (!window.matchMedia('(max-width:700px),(max-aspect-ratio:17/20)').matches) return;
      const bottom = lede.getBoundingClientRect().bottom - hero.getBoundingClientRect().top;
      root.style.setProperty('--hero-copy-end', `${bottom}px`);
    };
    const observer = new ResizeObserver(align);
    observer.observe(hero);
    observer.observe(title);
    observer.observe(lede);
    align();
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={journey} className="globe-journey">
      <div ref={stage} className="globe-stage" aria-hidden="true">
        <div className="globe-stage__frame">
          <img className="globe-stage__poster" src="/orbit/daylight.webp" alt="" width="1000" height="1000" {...{ fetchpriority: 'high' }} />
        </div>
      </div>
      <div className="globe-journey__copy">
        <OpeningMandate />

        <section className="globe-scene" id="estate-firm" data-scene="about" aria-labelledby="home-about">
          <h2 id="home-about">{HOME_ABOUT.title}</h2>
          <p>{HOME_ABOUT.body}</p>
          <div className="inline-links"><a href="/engagements/travel-visa-platform">Inside a visa platform ↗</a></div>
        </section>

        <section className="globe-scene globe-scene--firm" data-scene="firm" aria-labelledby="home-firm">
          <h2 id="home-firm">{HOME_FIRM.title}</h2>
          <p>{HOME_FIRM.body}</p>
          <dl>
            {HOME_FIRM.skills.map(({ title, body }) => (
              <div key={title}><dt>{title}</dt><dd>{body}</dd></div>
            ))}
          </dl>
          <div className="inline-links"><a href="/expertise">Expertise ↗</a><a href="/engineering-and-trust">Engineering &amp; trust ↗</a></div>
        </section>

        <section className="globe-scene" data-scene="work" aria-labelledby="home-impact">
          <h2 id="home-impact">{HOME_IMPACT.title}</h2>
          <a className="globe-action" href={engagementsHref}>{HOME_IMPACT.action}<DirectionalArrow /></a>
        </section>

        <PartnerSection />

        <section className="globe-contact" data-scene="contact" aria-labelledby="home-contact">
          <h2 id="home-contact">{HOME_CONTACT.title}</h2>
          <a href="/contact">Send a project brief<DirectionalArrow /></a>
          <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">{HOME_CONTACT.action}<DirectionalArrow /></a>
        </section>
      </div>
    </div>
  );
}
