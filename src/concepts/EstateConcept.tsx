import { useRef } from 'react';
import { EndSlide } from '../components/EndSlide';
import { SiteNav } from '../components/SiteNav';
import { useHeaderGround } from '../components/useHeaderGround';
import GlobeJourney from './GlobeJourney';
import './estate.css';

export default function EstateConcept({ basePath = '/concepts/estate' }: { basePath?: string }) {
  const homeHref = basePath || '/';
  const engagementsHref = `${basePath}/engagements`;
  const header = useRef<HTMLElement>(null);
  useHeaderGround(header);
  return (
    <div className="estate-page">
      <a className="estate-skip" href="#estate-main">Skip to content</a>
      <header ref={header} className="estate-header" data-ground="paper">
        <a className="estate-wordmark" href={homeHref} aria-label="Shiftora home">shiftora</a>
        <SiteNav active="home" />
      </header>
      <main id="estate-main" tabIndex={-1} data-ground="paper">
        <GlobeJourney engagementsHref={engagementsHref} />
      </main>
      <EndSlide />
    </div>
  );
}
