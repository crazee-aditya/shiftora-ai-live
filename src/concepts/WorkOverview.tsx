import { useRef, useState } from 'react';
import { cases } from '../library';
import { SiteNav } from '../components/SiteNav';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { APPLICATION_RECORDS, APPLICATIONS, HOME_CONTACT, SECURITY_CAPABILITY } from '../content';
import { useReducedMotion, useStage } from './useStage';
import './estate.css';
import './work-overview.css';

const loadGalaxy = (holder: HTMLDivElement) => import('./galaxyScene').then(({ createGalaxy }) => createGalaxy(holder));

export default function WorkOverview() {
  const journey = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(-1);
  const still = useReducedMotion();
  useStage(journey, stage, still ? null : loadGalaxy);

  return (
    <div className="estate-page work-page">
      <a className="estate-skip" href="#main-content">Skip to content</a>
      <header className="estate-header">
        <a className="estate-wordmark" href="/" aria-label="Shiftora home">shiftora</a>
        <SiteNav active="engagements" />
      </header>
      <main id="main-content" tabIndex={-1}>
        <div ref={journey} className="space-journey">
          <div ref={stage} className="space-stage space-stage--galaxy" aria-hidden="true" />
          <div className="space-copy">
            <section className="space-hero" data-scene="earth" aria-labelledby="work-title">
              <div className="space-hero__frame">
                <h1 className="space-title" id="work-title">
                  <span>{APPLICATIONS.title[0]}</span>{' '}<span>{APPLICATIONS.title[1]}</span>
                </h1>
                <p>{APPLICATIONS.body}</p>
                <div className="work-shortcuts">
                  <a href="#impact">{APPLICATIONS.jump}<span aria-hidden="true">↓</span></a>
                </div>
              </div>
            </section>

            <section className="work-overview" id="impact" aria-labelledby="impact-title">
              <div className="work-overview__arrival" data-scene="galaxy">
                <h2 className="space-title" id="impact-title">
                  <span>{APPLICATIONS.indexTitle[0]}</span>{' '}<span>{APPLICATIONS.indexTitle[1]}</span>
                </h2>
              </div>
              <ul className="work-overview__cards">
                {APPLICATION_RECORDS.map((record, index) => (
                  <li className="work-card" data-open={open === index} key={record.industry}>
                    <div className="work-card__face">
                      <img src={`/photos/${record.photo}.webp`} alt="" width="900" height="1200" loading="lazy" decoding="async" />
                      <p>{record.industry}</p>
                      <h3>
                        <button type="button" aria-expanded={open === index} aria-controls={`work-detail-${index}`} onClick={() => setOpen(open === index ? -1 : index)}>
                          {record.title}<span className="work-card__mark" aria-hidden="true" />
                        </button>
                      </h3>
                    </div>
                    <div className="work-card__detail" id={`work-detail-${index}`}>
                      <p>{record.body}<br /><a href={cases[index].path}>Read the case study ↗</a></p>
                    </div>
                  </li>
                ))}
                <li className="work-capability">
                  <img src="/photos/topic-chips.webp" alt="" width="1200" height="800" loading="lazy" decoding="async" />
                  <div className="work-capability__heading">
                    <p>{SECURITY_CAPABILITY.label}<span className="work-capability__new">New</span></p>
                    <h3><a href={SECURITY_CAPABILITY.path}>{SECURITY_CAPABILITY.title}</a></h3>
                  </div>
                  <div className="work-capability__copy">
                    <p className="work-capability__body">{SECURITY_CAPABILITY.body}</p>
                    <p className="work-capability__reference">
                      {SECURITY_CAPABILITY.statement.summary}{' '}
                      <a href={SECURITY_CAPABILITY.statement.href} target="_blank" rel="noopener noreferrer">
                        {SECURITY_CAPABILITY.statement.label}<DirectionalArrow />
                      </a>
                    </p>
                  </div>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </main>
      <footer className="estate-footer">
        <a href="/careers">Careers<DirectionalArrow /></a>
        <a className="estate-footer__email" href="mailto:info@shiftora.ai">info@shiftora.ai</a>
        <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">{HOME_CONTACT.action}<DirectionalArrow /></a>
      </footer>
    </div>
  );
}
