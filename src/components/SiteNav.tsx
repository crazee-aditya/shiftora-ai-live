import './site-nav.css';

export type SitePage = 'home' | 'engagements' | 'insights' | 'careers' | 'none';

const LINKS: { page: SitePage; href: string; label: string }[] = [
  { page: 'engagements', href: '/engagements', label: 'Engagements' },
  { page: 'insights', href: '/insights', label: 'Insights' },
  { page: 'careers', href: '/careers', label: 'Careers' },
];

export function SiteNav({ active }: { active: SitePage }) {
  return (
    <nav className="site-nav" aria-label="Primary navigation">
      {LINKS.map(({ page, href, label }) => (
        <a href={href} aria-current={page === active ? 'page' : undefined} key={page}>{label}</a>
      ))}
    </nav>
  );
}
