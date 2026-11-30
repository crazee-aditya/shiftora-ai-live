import { APPLICATION_RECORDS } from './content';
import { CONCEPT_RECORDS } from './concepts/conceptData';

export const SITE = {
  name: 'Shiftora',
  origin: 'https://www.shiftora.ai',
  defaultTitle: 'Shiftora — Integrated Strategy and Systems Firm',
  defaultDescription:
    'Shiftora is an integrated strategy and systems firm operating across world governments and enterprises, from strategy through systems and operation.',
  ogImage: 'https://www.shiftora.ai/og-image.png',
  logo: 'https://www.shiftora.ai/logo-512.png',
  email: 'info@shiftora.ai',
  founder: 'Shreshth Daga',
};

export interface RouteMeta {
  title: string;
  description: string;
  canonical: string;
  ogType: string;
  themeColor: string;
  jsonLd: object[];
  robots?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const LOGO_NODE = {
  '@type': 'ImageObject',
  '@id': `${SITE.origin}/#logo`,
  url: SITE.logo,
  contentUrl: SITE.logo,
  width: 512,
  height: 512,
  caption: 'Shiftora',
};

const OG_IMAGE_NODE = {
  '@type': 'ImageObject',
  '@id': `${SITE.origin}/#og-image`,
  url: SITE.ogImage,
  contentUrl: SITE.ogImage,
  width: 1200,
  height: 630,
};

function organizationGraph(): object[] {
  return [
    LOGO_NODE,
    OG_IMAGE_NODE,
    {
      '@type': 'Person',
      '@id': `${SITE.origin}/#shreshth-daga`,
      name: SITE.founder,
      jobTitle: 'Founder',
      worksFor: { '@id': `${SITE.origin}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE.origin}/#organization`,
      name: SITE.name,
      url: `${SITE.origin}/`,
      logo: { '@id': `${SITE.origin}/#logo` },
      image: { '@id': `${SITE.origin}/#og-image` },
      description: SITE.defaultDescription,
      slogan: 'Shiftora brings the vantage to see the whole—and the means to make ambition executable.',
      email: SITE.email,
      founder: { '@id': `${SITE.origin}/#shreshth-daga` },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'business inquiries',
        email: SITE.email,
        availableLanguage: ['en'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE.origin}/#website`,
      url: `${SITE.origin}/`,
      name: SITE.name,
      description: SITE.defaultDescription,
      publisher: { '@id': `${SITE.origin}/#organization` },
      inLanguage: 'en',
    },
  ];
}

export function getRouteMeta(route: string): RouteMeta {
  const path = route.length > 1 ? route.replace(/\/+$/, '') : route;
  const engagementSlug = path.startsWith('/engagements/') ? path.slice('/engagements/'.length) : null;
  const engagement = engagementSlug ? CONCEPT_RECORDS.find(record => record.slug === engagementSlug) : null;

  if (path === '/404') {
    return {
      title: 'Page not found — Shiftora',
      description: 'The page you are looking for does not exist.',
      canonical: `${SITE.origin}/404`,
      ogType: 'website',
      themeColor: '#eeece5',
      jsonLd: [],
      robots: 'noindex, follow',
    };
  }

  if (path === '/engagements') {
    const description =
      'The impact of Shiftora’s tailored AI systems across travel, hospitality, manufacturing, legal, logistics, insurance, education and consumer goods.';
    return {
      title: 'Engagements — Shiftora',
      description,
      canonical: `${SITE.origin}/engagements`,
      ogType: 'website',
      themeColor: '#090a0a',
      jsonLd: [
        ...organizationGraph(),
        {
          '@type': 'CollectionPage',
          '@id': `${SITE.origin}/engagements#page`,
          name: 'The impact of our tailored AI systems',
          description,
          url: `${SITE.origin}/engagements`,
          isPartOf: { '@id': `${SITE.origin}/#website` },
          about: { '@id': `${SITE.origin}/#organization` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: APPLICATION_RECORDS.map(({ title: name }, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name,
            })),
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'The firm', item: `${SITE.origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Engagements',
              item: `${SITE.origin}/engagements`,
            },
          ],
        },
      ],
    };
  }

  if (path === '/insights') {
    const description =
      'Shiftora’s weekly brief on AI research, development and real-world use, with links to every original source.';
    return {
      title: 'Insights — Shiftora',
      description,
      canonical: `${SITE.origin}/insights`,
      ogType: 'website',
      themeColor: '#090a0a',
      jsonLd: [
        ...organizationGraph(),
        {
          '@type': 'CollectionPage',
          '@id': `${SITE.origin}/insights#page`,
          name: 'Shiftora Insights',
          description,
          url: `${SITE.origin}/insights`,
          isPartOf: { '@id': `${SITE.origin}/#website` },
          about: { '@id': `${SITE.origin}/#organization` },
        },
      ],
    };
  }

  if (path === '/careers') {
    const description =
      'Appointment to Shiftora is reserved for people of uncommon judgment and technical depth fit to be entrusted with work on which institutions depend.';
    return {
      title: 'Careers — Shiftora',
      description,
      canonical: `${SITE.origin}/careers`,
      ogType: 'website',
      themeColor: '#eeece5',
      jsonLd: [
        ...organizationGraph(),
        {
          '@type': 'WebPage',
          '@id': `${SITE.origin}/careers#page`,
          name: 'Careers at Shiftora',
          description,
          url: `${SITE.origin}/careers`,
          isPartOf: { '@id': `${SITE.origin}/#website` },
          about: { '@id': `${SITE.origin}/#organization` },
        },
      ],
    };
  }

  if (engagement) {
    const canonical = `${SITE.origin}/engagements/${engagement.slug}`;
    return {
      title: `${engagement.title} — Shiftora`,
      description: engagement.description,
      canonical,
      ogType: 'article',
      themeColor: '#eeece5',
      jsonLd: [
        ...organizationGraph(),
        {
          '@type': 'WebPage',
          '@id': `${canonical}#page`,
          name: engagement.title,
          description: engagement.description,
          url: canonical,
          isPartOf: { '@id': `${SITE.origin}/#website` },
          about: { '@id': `${SITE.origin}/#organization` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'The firm', item: `${SITE.origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Engagements', item: `${SITE.origin}/engagements` },
            { '@type': 'ListItem', position: 3, name: engagement.title, item: canonical },
          ],
        },
      ],
    };
  }

  return {
    title: SITE.defaultTitle,
    description: SITE.defaultDescription,
    canonical: `${SITE.origin}/`,
    ogType: 'website',
    themeColor: '#eeece5',
    jsonLd: [
      ...organizationGraph(),
      {
        '@type': 'AboutPage',
        '@id': `${SITE.origin}/#description`,
        name: 'Shiftora',
        description: SITE.defaultDescription,
        url: `${SITE.origin}/`,
        isPartOf: { '@id': `${SITE.origin}/#website` },
        about: { '@id': `${SITE.origin}/#organization` },
      },
    ],
  };
}

export function renderHead(meta: RouteMeta): string {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="theme-color" content="${meta.themeColor}" />`,
    meta.robots ? `<meta name="robots" content="${meta.robots}" />` : '',
    `<link rel="canonical" href="${meta.canonical}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="Shiftora" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${meta.canonical}" />`,
    `<meta property="og:image" content="${SITE.ogImage}" />`,
    `<meta property="og:image:alt" content="Shiftora — Every institution is governed twice." />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${SITE.ogImage}" />`,
    `<meta name="twitter:image:alt" content="Shiftora — Every institution is governed twice." />`,
  ];

  if (meta.jsonLd.length > 0) {
    const graph = { '@context': 'https://schema.org', '@graph': meta.jsonLd };
    tags.push(`<script type="application/ld+json">${JSON.stringify(graph)}</script>`);
  }

  return tags.filter(Boolean).join('\n    ');
}

export function allRoutes(): string[] {
  return ['/', '/engagements', '/insights', '/careers', ...CONCEPT_RECORDS.map(record => `/engagements/${record.slug}`)];
}

export function sitemapEntries(): Array<{ loc: string; priority: string }> {
  return [
    { loc: `${SITE.origin}/`, priority: '1.0' },
    { loc: `${SITE.origin}/engagements`, priority: '0.9' },
    { loc: `${SITE.origin}/insights`, priority: '0.8' },
    { loc: `${SITE.origin}/careers`, priority: '0.7' },
    ...CONCEPT_RECORDS.map(record => ({ loc: `${SITE.origin}/engagements/${record.slug}`, priority: '0.6' })),
  ];
}
