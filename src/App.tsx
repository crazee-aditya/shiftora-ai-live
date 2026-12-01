import EstateConcept from './concepts/EstateConcept';
import EngagementDetail from './concepts/EngagementDetail';
import WorkOverview from './concepts/WorkOverview';
import CareersPage from './pages/CareersPage';
import InsightsPage from './pages/InsightsPage';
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
  if (path.startsWith('/engagements/')) return <EngagementDetail slug={path.slice('/engagements/'.length)} concept="estate" basePath="" />;
  if (path === '/insights') return <InsightsPage />;
  if (path === '/careers') return <CareersPage concept="estate" basePath="" />;
  return <NotFound />;
}
