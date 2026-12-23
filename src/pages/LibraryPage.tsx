import { useEffect, useRef, useState } from 'react';
import { SiteNav } from '../components/SiteNav';
import { useHeaderGround } from '../components/useHeaderGround';
import { HOME_CONTACT, SECURITY_CAPABILITY } from '../content';
import { cases, notes, capabilities, contact, expertise, trust, type Page } from '../library';
import { CaseOpening } from './CaseOpening';
import './library.css';

export function ReadingList({items, title}: {items: Page[]; title: string}) {
  return <section className="reading-list">
    <h2>{title}</h2>
    <div>{items.map(item => <a key={item.path} href={item.path}>{item.title}</a>)}</div>
  </section>;
}

function AnalyticsChoice() {
  const [enabled, setEnabled] = useState(false);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    try {
      setAvailable(navigator.doNotTrack !== '1' && !Reflect.get(navigator, 'globalPrivacyControl'));
      setEnabled(localStorage.getItem('measureVisits') === 'yes');
    } catch { setAvailable(false); }
  }, []);
  function change(checked: boolean) {
    try {
      if (checked) localStorage.setItem('measureVisits', 'yes');
      else {
        localStorage.removeItem('measureVisits');
        localStorage.removeItem('visitId');
      }
      setEnabled(checked);
    } catch { setAvailable(false); }
  }
  return <section id="measurement" className="journal-section">
    <h2>Site measurement</h2>
    <div><p>We measure page visits, sources, reading time and interactions for up to 90 days. We use session storage for the traffic source. Optional repeat-visit counting adds a random browser identifier. You can clear it here.</p>
      {available ? <label className="measure-choice"><input type="checkbox" checked={enabled} onChange={e => change(e.target.checked)} /> Count repeat visits from this browser</label> : <p>Repeat counting is unavailable in this browser.</p>}
    </div>
  </section>;
}

function Booking() {
  return <section className="booking">
    <div><h2>Explore AI opportunities with Shiftora</h2>
      <p>In 30 minutes, we’ll look at your current process, where it breaks down and what a focused first pilot could test.</p>
      <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">Schedule a conversation</a>
    </div>
    <div><h2>Send a brief</h2>
      <p>Prefer email? Tell us who does the work today, what tools they use and what a better outcome would look like.</p>
      <a href="mailto:info@shiftora.ai?subject=Project%20brief&body=Current%20process%3A%0A%0ASystems%20involved%3A%0A%0ADesired%20outcome%3A">info@shiftora.ai</a>
    </div>
  </section>;
}

export default function LibraryPage({page}: {page: Page}) {
  const isCase = cases.includes(page);
  const isNote = notes.includes(page);
  const parent = isCase ? '/engagements' : isNote ? '/insights' : capabilities.includes(page) ? '/expertise' : '/';
  const parentLabel = isCase ? 'Engagements' : isNote ? 'Insights' : parent === '/' ? 'Shiftora' : 'Expertise';
  const header = useRef<HTMLElement>(null);
  useHeaderGround(header);
  return <div className={isCase ? 'estate-page journal journal--case' : 'estate-page journal'}>
    <a className="estate-skip" href="#main-content">Skip to content</a>
    <header ref={header} className="estate-header" data-ground={isCase ? 'night' : 'paper'}>
      <a className="estate-wordmark" href="/" aria-label="Shiftora home">shiftora</a>
      <SiteNav active={isCase ? 'engagements' : isNote ? 'insights' : 'none'} />
    </header>
    <main id="main-content" tabIndex={-1}>
      <article>
        {isCase ? <CaseOpening page={page} /> : <header className="journal-intro">
          <div><a href={parent}>{parentLabel}</a> / {page.category}</div>
          <h1>{page.title}</h1>
          <p>{page.intro}</p>
        </header>}
        <div className="journal-body" data-ground="paper">
        {page === expertise && <>
          <ReadingList items={capabilities} title="Capabilities" />
          <div className="inline-links"><a href={SECURITY_CAPABILITY.path}>Post-quantum cryptography migration</a><a href={trust.path}>Engineering & trust</a></div>
        </>}
        {page.sections.map(([heading, body]) => <section key={heading} className="journal-section">
          <h2>{heading}</h2><p>{body}</p>
        </section>)}
        {isNote && <ReadingList title="Further reading" items={notes.filter(note => note !== page).slice(0,2)} />}
        {page === trust && <AnalyticsChoice />}
        {page === contact ? <Booking /> : <div className="journal-close">
          <h2>What would you like to change?</h2>
          <div className="inline-links"><a href="/contact">Discuss a project</a><a href={HOME_CONTACT.href}>Book 30 minutes</a></div>
        </div>}
        </div>
      </article>
    </main>
    <footer className="estate-footer">
      <a href="/expertise">Expertise</a>
      <a href="/engineering-and-trust">Engineering & trust</a>
    </footer>
  </div>;
}
