import { useState } from 'react';
import './site-nav.css';

export type SitePage = 'home' | 'engagements' | 'insights' | 'careers' | 'none';

const LINKS: { page: SitePage; href: string; label: string }[] = [
  { page: 'engagements', href: '/engagements', label: 'Engagements' },
  { page: 'insights', href: '/insights', label: 'Insights' },
  { page: 'careers', href: '/careers', label: 'Careers' },
];

export function SiteNav({ active }: { active: SitePage }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <nav className="site-nav" aria-label="Primary navigation">
      <a className="contact-link" href="/contact">Contact ↗</a>
      <button type="button" aria-expanded={expanded} aria-controls="nav-items" onClick={() => setExpanded(!expanded)}>{expanded ? 'Close' : 'Menu'}</button>
      <div id="nav-items" data-expanded={expanded} onKeyDown={event => {
        if (event.key === 'Escape') {
          setExpanded(false);
          event.currentTarget.previousElementSibling?.closest('button')?.focus();
        }
      }}>
      <a href="/expertise">Expertise</a>
      {LINKS.map(({ page, href, label }) => (
        <a href={href} aria-current={page === active ? 'page' : undefined} key={page}>{label}</a>
      ))}
      <a className="menu-extra" href="/engineering-and-trust">Engineering &amp; trust</a>
      </div>
    </nav>
  );
}
