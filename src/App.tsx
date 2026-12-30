import LibraryPage from './pages/LibraryPage';
import { pages } from './library';
import EstateConcept from './concepts/EstateConcept';
import WorkOverview from './concepts/WorkOverview';
import PostQuantumMigration from './pages/PostQuantumMigration';
import { PRESS, SECURITY_CAPABILITY } from './content';
import CareersPage from './pages/CareersPage';
import InsightsPage from './pages/InsightsPage';
import PressPage from './pages/PressPage';
import NotFound from './pages/NotFound';

function resolvePath(route?: string): string {
  const raw = route ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  return raw.length > 1 ? raw.replace(/\/+$/, '') : raw || '/';
}

export default function App({ route }: { route?: string }) {
  const path = resolvePath(route);

  /* Each page's title is written into its HTML when the site is built (src/seo.ts). Don't set it again here. */
  if (path === '/') return <EstateConcept basePath="" />;
  if (path === '/engagements') return <WorkOverview />;
  if (path === SECURITY_CAPABILITY.path) return <PostQuantumMigration />;
  if (path === '/insights') return <InsightsPage />;
  if (path === '/careers') return <CareersPage concept="estate" basePath="" />;
  if (path === PRESS.path) return <PressPage />;
  const page = pages.find(entry => entry.path === path);
  if (page) return <LibraryPage page={page} />;
  return <NotFound />;
}
