import { useRef } from 'react';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { HOME_ABOUT, HOME_CONTACT, HOME_FIRM, HOME_IMPACT } from '../content';
import PartnerSection from './PartnerSection';
import OpeningMandate from './OpeningMandate';
import { useStage } from './useStage';
import './globe-journey.css';

const loadGlobe = (holder: HTMLDivElement) => import('./globeScene').then(({ createGlobe }) => createGlobe(holder));

export default function GlobeJourney({ engagementsHref }: { engagementsHref: string }) {
  const journey = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useStage(journey, stage, loadGlobe);

  return (
    <div ref={journey} className="globe-journey">
      <div ref={stage} className="globe-stage" aria-hidden="true">
        {/* The first frame, drawn in the page itself. The canvas replaces it once ready. */}
        <picture>
          <source media="(max-width:700px),(max-aspect-ratio:17/20)" srcSet="/globe-outline-small.svg 1x, /globe-outline-small-fine.svg 2x" />
          <img className="globe-stage__poster" src="/globe-outline.svg" srcSet="/globe-outline.svg 1x, /globe-outline-fine.svg 2x" alt="" />
        </picture>
      </div>
      <div className="globe-journey__copy">
        <OpeningMandate />

        <section className="globe-scene" id="estate-firm" data-scene="about" aria-labelledby="home-about">
          <h2 id="home-about">{HOME_ABOUT.title}</h2>
          <p>{HOME_ABOUT.body}</p>
        </section>

        <section className="globe-scene globe-scene--firm" data-scene="firm" aria-labelledby="home-firm">
          <h2 id="home-firm">{HOME_FIRM.title}</h2>
          <p>{HOME_FIRM.body}</p>
          <dl>
            {HOME_FIRM.skills.map(({ title, body }) => (
              <div key={title}><dt>{title}</dt><dd>{body}</dd></div>
            ))}
          </dl>
        </section>

        <section className="globe-scene" data-scene="work" aria-labelledby="home-impact">
          <h2 id="home-impact">{HOME_IMPACT.title}</h2>
          <a className="globe-action" href={engagementsHref}>{HOME_IMPACT.action}<DirectionalArrow /></a>
        </section>

        <PartnerSection />

        <section className="globe-contact" data-scene="contact" aria-labelledby="home-contact">
          <h2 id="home-contact">{HOME_CONTACT.title}</h2>
          <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">{HOME_CONTACT.action}<DirectionalArrow /></a>
        </section>
      </div>
    </div>
  );
}
