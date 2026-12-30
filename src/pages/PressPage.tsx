import { useRef } from 'react';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { SiteNav } from '../components/SiteNav';
import { useHeaderGround } from '../components/useHeaderGround';
import { HOME_CONTACT, PRESS } from '../content';
import { longDate } from './insights';
import '../concepts/estate.css';
import './press.css';

const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

/** Published coverage. Reached by its address and through search, not from the home page or the navigation. */
export default function PressPage() {
  const header = useRef<HTMLElement>(null);
  useHeaderGround(header);

  return (
    <div className="estate-page press-page">
      <a className="estate-skip" href="#main-content">Skip to content</a>
      <header ref={header} className="estate-header" data-ground="night">
        <a className="estate-wordmark" href="/" aria-label="Shiftora home">shiftora</a>
        <SiteNav active="none" />
      </header>
      <main id="main-content" tabIndex={-1}>
        <div className="press-front" data-ground="night">
          <header className="press-intro">
            <h1>{PRESS.title}</h1>
            <p>{PRESS.body}</p>
          </header>
          {PRESS.lead.map(item => (
            <article className="press-lead" key={item.href}>
              <h2 className="press-lead__outlet"><span>{item.outlet}</span></h2>
              <div className="press-lead__text">
                <ul className="press-lead__facts">
                  <li><strong>{item.kind}</strong></li>
                  {'byline' in item && <li>By {item.byline}</li>}
                  <li><time dateTime={item.date}>{longDate(item.date)}</time></li>
                </ul>
                <div>
                  <h3><a href={item.href} target="_blank" rel="noopener noreferrer">{item.title}<NewTab /></a></h3>
                  <p className="press-lead__note">{item.note}</p>
                  <p className="press-lead__go" aria-hidden="true"><span>Read it at {item.outlet}</span><DirectionalArrow /></p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <section className="press-more" data-ground="paper" aria-labelledby="press-more">
          <header>
            <h2 id="press-more">{PRESS.more.title}</h2>
            <p>{PRESS.more.body}</p>
          </header>
          <ul>
            {PRESS.more.items.map(item => (
              <li key={item.href}>
                <p className="press-more__outlet">{item.outlet}</p>
                <div>
                  <h3><a href={item.href} target="_blank" rel="noopener noreferrer">{item.title}<NewTab /></a></h3>
                  <p className="press-more__kind">{item.kind}</p>
                </div>
                <time dateTime={item.date}>{longDate(item.date)}</time>
                <DirectionalArrow />
              </li>
            ))}
          </ul>
        </section>

        <section className="press-contact" data-ground="night" aria-labelledby="press-contact">
          <div>
            <h2 id="press-contact">{PRESS.contact.title}</h2>
            <p>{PRESS.contact.body}</p>
          </div>
          <a href="mailto:info@shiftora.ai?subject=Press">info@shiftora.ai</a>
        </section>
      </main>
      <footer className="estate-footer" data-ground="night">
        <a href="/engagements">Engagements<DirectionalArrow /></a>
        <a href="/insights">Insights<DirectionalArrow /></a>
        <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">{HOME_CONTACT.action}<DirectionalArrow /></a>
      </footer>
    </div>
  );
}
