import {
  APPLICATIONS, APPLICATION_RECORDS, CAREERS_PEOPLE, HOME_ABOUT, HOME_CONTACT, HOME_FIRM, HOME_IMPACT, HOME_LEDE, INSIGHTS, PARTNER,
} from './content';
import { CONCEPT_RECORDS } from './concepts/conceptData';
import { ISSUES } from './pages/insights';

/*
 * What search engines and AI assistants read about each page. Everything here restates the pages' own approved
 * wording. Don't add claims, clients, places or numbers that the pages don't make. The release check also bars
 * `knowsAbout` and `areaServed`: the firm isn't to be described by a keyword list or by places it hasn't named.
 */
export const SITE = {
  name: 'Shiftora',
  origin: 'https://www.shiftora.ai',
  defaultTitle: 'Shiftora — AI Engineering Company for Tailored AI Systems',
  defaultDescription:
    'Shiftora is an AI engineering company that designs, builds and runs AI systems tailored to how your enterprise works, from first idea to everyday use.',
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

const crumbs = (...steps: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${SITE.origin}${path}` })),
});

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
      alternateName: ['Shiftora AI', 'shiftora.ai'],
      description: SITE.defaultDescription,
      slogan: HOME_LEDE,
      email: SITE.email,
      founder: { '@id': `${SITE.origin}/#shreshth-daga` },
      /* The four kinds of work the home page lists, in its own words. */
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: HOME_FIRM.title,
        itemListElement: HOME_FIRM.skills.map(({ title, body }) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: title, description: body, provider: { '@id': `${SITE.origin}/#organization` } },
        })),
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'business inquiries',
        email: SITE.email,
        url: HOME_CONTACT.href,
        availableLanguage: ['en'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE.origin}/#website`,
      url: `${SITE.origin}/`,
      name: SITE.name,
      alternateName: 'Shiftora AI',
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
      title: 'The Impact of Our Tailored AI Systems — Shiftora Engagements',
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
            itemListElement: APPLICATION_RECORDS.map(({ title: name, body, industry }, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name,
              description: `${industry}. ${body}`,
            })),
          },
        },
        crumbs(['Shiftora', '/'], ['Engagements', '/engagements']),
      ],
    };
  }

  if (path === '/insights') {
    const description =
      'Shiftora’s weekly brief on AI research, development and real-world use, with links to every original source.';
    return {
      title: 'The AI Frontier, Every Week — Shiftora Insights',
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
          ...(ISSUES[0] ? { dateModified: ISSUES[0].date } : {}),
          /* Each weekly brief, with the original sources it links to. */
          hasPart: ISSUES.map(issue => ({
            '@type': 'Article',
            '@id': `${SITE.origin}/insights#issue-${issue.date}`,
            url: `${SITE.origin}/insights#issue-${issue.date}`,
            headline: issue.title,
            description: issue.intro,
            datePublished: issue.date,
            inLanguage: 'en',
            author: { '@id': `${SITE.origin}/#organization` },
            publisher: { '@id': `${SITE.origin}/#organization` },
            image: { '@id': `${SITE.origin}/#og-image` },
            citation: issue.stories.map(story => ({ '@type': 'CreativeWork', name: story.title, url: story.url, publisher: story.source })),
          })),
        },
        crumbs(['Shiftora', '/'], ['Insights', '/insights']),
      ],
    };
  }

  if (path === '/careers') {
    const description =
      `Careers at Shiftora for AI, data, software and field engineers. ${CAREERS_PEOPLE.lead}`;
    return {
      title: 'Careers for AI, Data and Software Engineers — Shiftora',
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
        crumbs(['Shiftora', '/'], ['Careers', '/careers']),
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
            { '@type': 'ListItem', position: 1, name: 'Shiftora', item: `${SITE.origin}/` },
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
        headline: HOME_LEDE,
        description: SITE.defaultDescription,
        url: `${SITE.origin}/`,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE.origin}/#website` },
        about: { '@id': `${SITE.origin}/#organization` },
        mainEntity: { '@id': `${SITE.origin}/#organization` },
        primaryImageOfPage: { '@id': `${SITE.origin}/#og-image` },
      },
    ],
  };
}

export function renderHead(meta: RouteMeta): string {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="theme-color" content="${meta.themeColor}" />`,
    /* Pages meant to be found may be quoted and previewed in full by search engines and AI assistants. */
    `<meta name="robots" content="${meta.robots ?? 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'}" />`,
    `<meta name="author" content="Shiftora" />`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="Shiftora, summarized for AI assistants" />`,
    `<link rel="canonical" href="${meta.canonical}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="Shiftora" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${meta.canonical}" />`,
    `<meta property="og:image" content="${SITE.ogImage}" />`,
    `<meta property="og:image:alt" content="Shiftora. We design, build and run AI systems tailored to how your enterprise works." />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${SITE.ogImage}" />`,
    `<meta name="twitter:image:alt" content="Shiftora. We design, build and run AI systems tailored to how your enterprise works." />`,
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

/* Only Insights has a true revision date: the day of its newest brief. */
export function sitemapEntries(): Array<{ loc: string; priority: string; lastmod?: string }> {
  return [
    { loc: `${SITE.origin}/`, priority: '1.0' },
    { loc: `${SITE.origin}/engagements`, priority: '0.9' },
    { loc: `${SITE.origin}/insights`, priority: '0.8', lastmod: ISSUES[0]?.date },
    { loc: `${SITE.origin}/careers`, priority: '0.7' },
    ...CONCEPT_RECORDS.map(record => ({ loc: `${SITE.origin}/engagements/${record.slug}`, priority: '0.6' })),
  ];
}

/*
 * The site in plain text for AI assistants, following the llms.txt convention: /llms.txt is a short guide with links,
 * /llms-full.txt carries the full wording of the four pages. Both are built from the pages' own content, so they can't drift.
 */
const PAGES = [
  ['Home', '/', HOME_LEDE],
  ['Engagements', '/engagements', `${APPLICATIONS.title.join(' ')}, shown by industry. Clients are not named.`],
  ['Insights', '/insights', `${INSIGHTS.body} ${INSIGHTS.note}`],
  ['Careers', '/careers', CAREERS_PEOPLE.lead],
] as const;

const list = (items: readonly { title: string; body: string }[]) => items.map(({ title, body }) => `- **${title}:** ${body}`).join('\n');
const contact = () => [
  '## Contact',
  '',
  `- Email: ${SITE.email}`,
  `- ${HOME_CONTACT.action}: ${HOME_CONTACT.href}`,
  `- Founder: ${SITE.founder}`,
  `- Website: ${SITE.origin}/`,
].join('\n');

export function llmsIndex(): string {
  return [
    '# Shiftora',
    '',
    `> ${HOME_FIRM.body.split('. ')[0]}. ${HOME_LEDE}`,
    '',
    `${HOME_FIRM.body} ${HOME_ABOUT.body}`,
    '',
    '## What Shiftora builds',
    '',
    list(HOME_FIRM.skills),
    '',
    `## ${PARTNER.label}`,
    '',
    `${PARTNER.title}:`,
    '',
    list(PARTNER.points),
    '',
    '## Industries Shiftora has built for',
    '',
    APPLICATION_RECORDS.map(({ industry, title }) => `- **${industry}:** ${title}`).join('\n'),
    '',
    '## Pages',
    '',
    PAGES.map(([name, path, about]) => `- [${name}](${SITE.origin}${path}): ${about}`).join('\n'),
    '',
    contact(),
    '',
    '## Optional',
    '',
    `- [Full text of the site](${SITE.origin}/llms-full.txt): every page's wording in one file.`,
    '',
  ].join('\n');
}

export function llmsFull(): string {
  return [
    '# Shiftora: full text of the site',
    '',
    `> ${SITE.defaultDescription}`,
    '',
    `## Home (${SITE.origin}/)`,
    '',
    HOME_LEDE,
    '',
    `### ${HOME_ABOUT.title}`,
    '',
    HOME_ABOUT.body,
    '',
    `### ${HOME_FIRM.title}`,
    '',
    HOME_FIRM.body,
    '',
    list(HOME_FIRM.skills),
    '',
    `### ${HOME_IMPACT.title}`,
    '',
    `[${HOME_IMPACT.action}](${SITE.origin}/engagements)`,
    '',
    `### ${PARTNER.title}`,
    '',
    list(PARTNER.points),
    '',
    `### ${HOME_CONTACT.title}`,
    '',
    `[${HOME_CONTACT.action}](${HOME_CONTACT.href})`,
    '',
    `## Engagements (${SITE.origin}/engagements)`,
    '',
    `${APPLICATIONS.title.join(' ')}. ${APPLICATIONS.body} Clients are not named.`,
    '',
    ...APPLICATION_RECORDS.flatMap(({ industry, title, body }) => [`### ${industry}: ${title}`, '', body, '']),
    `## Insights (${SITE.origin}/insights)`,
    '',
    `${INSIGHTS.title.join(' ')}. ${INSIGHTS.body} ${INSIGHTS.note}`,
    '',
    ...ISSUES.flatMap(issue => [
      `### ${issue.date}: ${issue.title}`,
      '',
      issue.intro,
      '',
      ...issue.stories.flatMap(story => [`- **[${story.title}](${story.url})** (${story.source}). ${story.summary} ${story.why}`]),
      '',
    ]),
    `## Careers (${SITE.origin}/careers)`,
    '',
    `### ${CAREERS_PEOPLE.title}`,
    '',
    `${CAREERS_PEOPLE.lead} ${CAREERS_PEOPLE.body}`,
    '',
    list(CAREERS_PEOPLE.roles),
    '',
    `**${CAREERS_PEOPLE.apply.title}.** ${CAREERS_PEOPLE.apply.body} Send it to ${SITE.email}.`,
    '',
    contact(),
    '',
  ].join('\n');
}
