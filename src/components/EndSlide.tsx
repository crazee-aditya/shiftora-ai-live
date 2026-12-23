import { HOME_CONTACT } from '../content';
import { DirectionalArrow } from './DirectionalArrow';
import './end-slide.css';

const LINKS: [href: string, label: string][] = [
  ['/engagements', 'Engagements'],
  ['/expertise', 'Expertise'],
  ['/engineering-and-trust', 'Engineering & trust'],
  ['/insights', 'Insights'],
  ['/careers', 'Careers'],
];

/** The last thing on the home page: the invitation, the way around the site, and the name drawn in lines. */
export function EndSlide() {
  return (
    <footer className="end-slide" data-ground="night">
      <section className="end-slide__invitation" aria-labelledby="home-contact">
        <h2 id="home-contact">{HOME_CONTACT.title}</h2>
        <div className="end-slide__actions">
          <a className="end-slide__button" href="/contact">Send a project brief<DirectionalArrow /></a>
          <a className="end-slide__booking" href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer"><span>Book 30 minutes</span><DirectionalArrow /></a>
        </div>
      </section>
      <nav className="end-slide__links" aria-label="Footer navigation">
        <ul>
          {LINKS.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}
          <li><a href="mailto:info@shiftora.ai">info@shiftora.ai</a></li>
        </ul>
      </nav>
      <p className="end-slide__name" aria-hidden="true"><span>shiftora</span></p>
    </footer>
  );
}
