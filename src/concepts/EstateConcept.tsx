import { SiteNav } from '../components/SiteNav';
import { DirectionalArrow } from '../components/DirectionalArrow';
import GlobeJourney from './GlobeJourney';
import './estate.css';

export default function EstateConcept({ basePath = '/concepts/estate' }: { basePath?: string }) {
  const homeHref = basePath || '/';
  const engagementsHref = `${basePath}/engagements`;
  const careersHref = `${basePath}/careers`;
  return (
    <div className="estate-page">
      <a className="estate-skip" href="#estate-main">Skip to content</a>
      <header className="estate-header">
        <a className="estate-wordmark" href={homeHref} aria-label="Shiftora home">shiftora</a>
        <SiteNav active="home" />
      </header>
      <main id="estate-main" tabIndex={-1}>
        <GlobeJourney engagementsHref={engagementsHref} />
      </main>
      <footer className="estate-footer">
        <a href={careersHref}>Careers<DirectionalArrow /></a>
        <a className="estate-footer__email" href="mailto:info@shiftora.ai">info@shiftora.ai</a>
        <a href="https://cal.com/shiftora.ai/30min" target="_blank" rel="noopener noreferrer">Request appointment<DirectionalArrow /></a>
      </footer>
    </div>
  );
}
