import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const home = readFileSync('dist/index.html', 'utf8');
const engagements = readFileSync('dist/engagements/index.html', 'utf8');
const insights = readFileSync('dist/insights/index.html', 'utf8');
const careers = readFileSync('dist/careers/index.html', 'utf8');
const servicePath = '/engagements/post-quantum-cryptography-migration';
const serviceUrl = 'https://www.shiftora.ai' + servicePath;
const press = readFileSync('dist/press/index.html', 'utf8');
const migration = readFileSync('dist' + servicePath + '/index.html', 'utf8');
const notFound = readFileSync('dist/404.html', 'utf8');
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const visibleHome = home.slice(home.indexOf('<body'));
const visibleEngagements = engagements.slice(engagements.indexOf('<body'));
const visibleCareers = careers.slice(careers.indexOf('<body'));
const visibleHomeText = visibleHome.replace(/<[^>]+>/g, '');
const visibleCareersText = visibleCareers.replace(/<[^>]+>/g, '');

function readSourceTree(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return readSourceTree(path);
      if (!/\.(?:ts|tsx|css)$/.test(entry.name)) return [];
      return [readFileSync(path, 'utf8')];
    })
    .join('\n');
}

const source = readSourceTree('src');

function count(document, pattern) {
  return document.match(pattern)?.length ?? 0;
}

function assertInOrder(document, phrases, label) {
  let previous = -1;
  for (const phrase of phrases) {
    const current = document.indexOf(phrase);
    if (current < 0 || current <= previous) {
      throw new Error(`Verification failed: ${label} is missing or out of order (${phrase}).`);
    }
    previous = current;
  }
}

function readPngSize(path) {
  const png = readFileSync(path);
  const signature = png.subarray(0, 8).toString('hex');
  if (signature !== '89504e470d0a1a0a') throw new Error(`${path} is not a PNG.`);
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

function assertJsonLd(document, label) {
  const match = document.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error(`Verification failed: ${label} has no JSON-LD graph.`);
  const value = JSON.parse(match[1]);
  if (value['@context'] !== 'https://schema.org' || !Array.isArray(value['@graph'])) {
    throw new Error(`Verification failed: ${label} JSON-LD graph is malformed.`);
  }
  return value['@graph'];
}

const expectedDefaultDescription =
  'Shiftora is an AI engineering company that designs, builds and runs AI systems tailored to how your enterprise works, from first idea to everyday use.';

const checks = [
  [home, '<title>Shiftora — AI Engineering Company for Tailored AI Systems</title>', 'home title'],
  [home, `<meta name="description" content="${expectedDefaultDescription}" />`, 'home description'],
  [home, '<meta name="theme-color" content="#eeece5" />', 'home browser color'],
  [home, 'href="#estate-main">Skip to content</a>', 'skip navigation'],
  [visibleHomeText, 'We design, build and run AI systems tailored to how your enterprise works.', 'home opening'],
  [visibleHomeText, 'Every enterprise works differently. Its systems should too.', 'home partnership'],
  [visibleHomeText, 'One team, from first idea to everyday use.', 'home firm'],
  [visibleHomeText, 'See what changes when the system fits.', 'home impact'],
  [visibleHomeText, 'Tell us how your business works.', 'home close'],
  [home, 'href="/engagements"', 'engagements navigation'],
  [home, 'href="/insights"', 'insights navigation'],
  [home, 'href="/careers"', 'careers navigation'],
  [home, 'href="https://cal.com/shiftora.ai/30min" target="_blank" rel="noopener noreferrer"><span>Book 30 minutes</span>', 'booking action'],
  [home, 'src="/orbit/daylight.webp"', 'first frame of the globe, visible before JavaScript starts'],
  [engagements, '<title>The Impact of Our Tailored AI Systems — Shiftora Engagements</title>', 'engagements title'],
  [engagements, '<meta name="theme-color" content="#090a0a" />', 'engagements browser color'],
  [engagements, 'The impact of our', 'engagements heading, first line'],
  [engagements, 'tailored AI systems', 'engagements heading, second line'],
  [engagements, 'How our tailored AI', 'engagements index heading'],
  [engagements, 'href="https://cal.com/shiftora.ai/30min" target="_blank" rel="noopener noreferrer">Request appointment', 'booking action'],
  [insights, '<title>Engineering Notes &amp; AI Research — Shiftora Insights</title>', 'insights title'],
  [insights, '<meta name="theme-color" content="#090a0a" />', 'insights browser color'],
  [insights, 'Engineering notes', 'insights heading'],
  [insights, 'Research brief written with AI from the linked sources.', 'insights disclosure'],
  [insights, 'action="https://buttondown.com/api/emails/embed-subscribe/shiftora"', 'newsletter sign-up form'],
  [careers, '<title>Careers for AI, Data and Software Engineers — Shiftora</title>', 'careers title'],
  [careers, '<meta name="theme-color" content="#eeece5" />', 'careers browser color'],
  [careers, '<h1>Careers</h1>', 'careers heading'],
  [visibleCareersText, 'Appointment to Shiftora is reserved for people of uncommon judgment and technical depth', 'careers opening'],
  [visibleCareersText, 'those fit to be entrusted with work on which institutions depend.', 'careers standard'],
  [visibleCareersText, 'Email to apply', 'careers application instruction'],
  [careers, 'href="mailto:info@shiftora.ai">info@shiftora.ai', 'careers application email'],
  [press, '<title>Shiftora in the Press — News Coverage and Sources</title>', 'press title'],
  [press, '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />', 'press indexing policy'],
  [press, '<link rel="canonical" href="https://www.shiftora.ai/press" />', 'press canonical address'],
  [press, '<h1>Shiftora in the press</h1>', 'press heading'],
  [notFound, '<title>Page not found — Shiftora</title>', '404 title'],
  [notFound, '<meta name="robots" content="noindex, follow" />', '404 indexing policy'],
  [notFound, 'href="/">Return to Shiftora', '404 route back to the home page'],
];

for (const [document, phrase, label] of checks) {
  if (!document.includes(phrase)) {
    throw new Error(`Verification failed: missing ${label} (${phrase})`);
  }
}

if (count(home, /data-scene="/g) !== 5) {
  throw new Error('Verification failed: the home page must contain exactly five passages for the globe to follow.');
}

if (visibleHome.includes('View engagements')) {
  throw new Error('Verification failed: the Firm footer must not repeat the Engagements navigation.');
}

for (const retiredPhrase of [
  'Custom Enterprise AI Systems',
  'make large enterprises AI-native',
  'Representative Shiftora mandates',
  'Fields of action',
  'Recover a stalled transformation',
  'Sovereign technology systems',
  'Available for engagements worldwide',
  'Carry a national priority into operation',
  'When strategic dependence becomes unacceptable',
  'Every institution is governed twice:',
  'Governments and enterprises may decide or be required to do more than they can presently carry out.',
  'Shiftora forms its own view and advises those who hold the relevant authority.',
  'We remain with the mandate through the work it requires.',
  'When the necessary capacity does not exist, we build it.',
  'Its domain is the architecture of government and enterprise:',
  'strategy, organization, capital, operations, data, and technology.',
  'An institution is sovereign when it can act at the scale of its responsibility.',
  'cal.com/shreshth-daga-rxfhkj',
  'We advise governments and enterprises on the decisions that determine their course.',
  'We build the systems that carry those decisions into effect.',
  'Its domain is the decisions that determine the course of governments and enterprises',
  'The measure of the work is an institution whose judgment is matched by its means.',
  'Shiftora advises the course, builds the capacity to carry it, and remains through operation until the intended result is in force.',
  'Its domain is the direction and capacity of government and enterprise.',
  'An institution is sovereign when its decisions command the means of action.',
  'Institutions equal to their ambition set the terms of what comes next.',
  'The final measure of leadership is an institution&#x27;s capacity to act.',
  'We advise the course, build the capacity to carry it, and remain through operation.',
  'The result is an institution capable of acting at the full scale of its ambition.',
  'Shiftora brings what institutions cannot create from within: the vantage to see the whole and the means to change it.',
  'The vantage to see the whole and the means to change it.',
  'Strategy at institutional scale demands the vantage to see the whole and the means to change it.',
  'Shiftora brings what is rarely generated internally: the vantage to see the whole and the means to change it.',
  'Shiftora brings what is rarely generated internally: the vantage to see the whole and the means to shape what comes next.',
  'Shiftora brings the vantage to see the whole—and the means to shape what comes next.',
  'Shiftora brings the vantage to see the whole—and the means to turn new capability into operational advantage.',
  'Selected systems built for public authority and enterprise.',
  'Only the architecture may be described here.',
  'obligations that survive the engagement',
  'Built for a government logistics institution',
  'Built the infrastructure for visa discovery',
  'Built a governed intelligence system',
  'Built private models and data infrastructure',
  'Built the operating system through which a major developer',
  'Built a decision system joining forecasts',
  'Built a real-time commercial system',
]) {
  if (home.includes(retiredPhrase) || engagements.includes(retiredPhrase) || insights.includes(retiredPhrase) || careers.includes(retiredPhrase) || source.includes(retiredPhrase)) {
    throw new Error(`Verification failed: retired positioning remains (${retiredPhrase})`);
  }
}

if (/"knowsAbout"/.test(`${home}\n${engagements}\n${careers}`)) {
  throw new Error('Verification failed: structured data must not reduce the firm to a service inventory.');
}

if (notFound.includes('aria-current="page"')) {
  throw new Error('Verification failed: the 404 must not identify itself as either public page.');
}

for (const [label, pattern] of [
  ['unsupported prestige', /\b(?:world[- ]class|best[- ]in[- ]class|preeminent|unmatched|industry[- ]leading|trusted by|most consequential)\b/i],
  ['generic promotional language', /\b(?:game[- ]changing|cutting[- ]edge|revolution(?:ary|ize|izing)|future[- ]proof|next[- ]generation|transformative solutions?|AI[- ]powered solutions?|bespoke digital solutions?|transformation journeys?|end[- ]to[- ]end transformation)\b/i],
  ['low-status audience suffix', /\b(?:firm|company|consultancy|agency)\s+for\s+(?:governments?|companies|enterprises|organizations?)\b/i],
  ['source-company signature language', /\b(?:machinery of execution|foundational layer|build to the mission|software that works|ontology of the enterprise|where new capability is required, we build it|dignified parts?|efficient parts?)\b/i],
  ['extended double-government metaphor', /\b(?:first|second|real|hidden|concealed) government of (?:an?|the) institution\b/i],
  ['regulated independence language', /\b(?:an |our )?independent view\b/i],
  ['non-American house style', /\b(?:programmes?|organisations?|prioritis(?:e|ed|es|ing)|labour|behaviours?|modelling|centres?)\b/i],
  ['AI-copy cliché', /\b(?:unlock|empower|leverage|harness|seamless|holistic|ever[- ]evolving|drive innovation)\b/i],
]) {
  if (pattern.test(`${home}\n${engagements}\n${careers}\n${press}`)) {
    throw new Error(`Verification failed: public copy contains ${label}.`);
  }
}

assertInOrder(
  visibleHomeText,
  [
    'We design, build and run AI systems tailored to how your enterprise works.',
    'Every enterprise works differently. Its systems should too.',
    'One team, from first idea to everyday use.',
    'See what changes when the system fits.',
    'Tell us how your business works.',
  ],
  'home argument',
);

const engagementTitles = [
  'One platform powering visas across borders',
  'Vision AI behind every guest arrival',
  'Demand intelligence for every product',
  'Sales intelligence at marketplace scale',
  'Autonomous review that learns on the job',
  'AI for the entire underwriting paper trail',
  'Support infrastructure built for scale',
  'A sales engine built on its own data',
];
const securityTitle = 'Preparing for post-quantum cryptography';
assertInOrder(visibleEngagements, [...engagementTitles, securityTitle], 'engagement order');
if (count(visibleEngagements, /<li class="work-capability">/g) !== 1) {
  throw new Error('Verification failed: expected one security capability after the eight case studies.');
}

if ([home, engagements, migration, insights, careers].some((page) => count(page, /<h1\b/g) !== 1)) {
  throw new Error('Verification failed: each public page must contain exactly one H1.');
}
if (count(engagements, /<li class="work-card"/g) !== engagementTitles.length) {
  throw new Error('Verification failed: Engagements must contain exactly eight cards.');
}
/* The work is described by industry only. Each anonymous case must have its own route. */
const caseCards = engagements.match(/<li class="work-card"[^]*?<\/li>/g) ?? [];
if (caseCards.some((card) => !card.includes('href="/engagements/'))) {
  throw new Error('Verification failed: Engagements cards need individual records.');
}
const securityCard = engagements.match(/<li class="work-capability">[^]*?<\/li>/)?.[0] ?? '';
assertInOrder(securityCard, ['Security engineering', '>New<', securityTitle, 'https://x.com/AnthropicAI/status/2128328091781226844', 'Read Anthropic’s statement on X'], 'security capability and source');

const homeGraph = assertJsonLd(home, 'description page');
const engagementsGraph = assertJsonLd(engagements, 'engagements page');
const careersGraph = assertJsonLd(careers, 'careers page');
const homeOrganization = homeGraph.find((node) => node['@type'] === 'Organization');
if (!homeOrganization || homeOrganization.description !== expectedDefaultDescription) {
  throw new Error('Verification failed: Organization description must match the approved home description.');
}
if (JSON.stringify(homeOrganization).includes('Worldwide')) {
  throw new Error('Verification failed: structured data contains an unsupported worldwide claim.');
}

const engagementsCollection = engagementsGraph.find((node) => node['@type'] === 'CollectionPage');
const engagementRecords = engagementsCollection?.mainEntity?.itemListElement;
if (
  !Array.isArray(engagementRecords) ||
  engagementRecords.length !== engagementTitles.length + 1 ||
  engagementRecords.at(-1)?.item?.['@type'] !== 'Service' ||
  engagementRecords.at(-1)?.name !== securityTitle
) {
  throw new Error('Verification failed: Engagements JSON-LD must contain eight case studies followed by the security service.');
}
if (
  engagementRecords.some(
    (record, index) =>
      record['@type'] !== 'ListItem' ||
      record.position !== index + 1 ||
      typeof record.name !== 'string' ||
      record.name.trim().length === 0,
  )
) {
  throw new Error('Verification failed: Engagements JSON-LD records must be named and sequential.');
}

const careersPage = careersGraph.find((node) => node['@type'] === 'WebPage' && node.name === 'Careers at Shiftora');
if (!careersPage || careersPage.url !== 'https://www.shiftora.ai/careers') {
  throw new Error('Verification failed: Careers JSON-LD page is missing or malformed.');
}

const expectedPaths = ['/', '/engagements', servicePath, '/insights', '/careers',
  '/contact', '/engineering-and-trust', '/expertise', '/press'];
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
if (new Set(locations).size !== locations.length || locations.length < 29 ||
    expectedPaths.some(path => !locations.includes('https://www.shiftora.ai' + path))) {
  throw new Error('Missing or duplicate public routes.');
}
for (const location of locations) {
  const path = new URL(location).pathname;
  const html = readFileSync('dist' + path + '/index.html', 'utf8');
  if (count(html, /<h1\b/g) !== 1 || !html.includes('rel="canonical" href="' + location + '"')) {
    throw new Error('Invalid heading or canonical for ' + path);
  }
  assertJsonLd(html, path);
  for (const [,link] of html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) {
    if (!locations.includes('https://www.shiftora.ai' + link)) throw new Error('Broken link ' + link);
    /* Press is found by its address and through search. No page, menu or footer links to it. */
    if (link === '/press') throw new Error('Unexpected link to /press on ' + path);
  }
}
const revisions = new Map([...sitemap.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map(match => [match[1], match[2]]));
const serviceGraph = assertJsonLd(migration, 'migration service');
const servicePage = serviceGraph.find(node => node['@type'] === 'WebPage');
const service = serviceGraph.find(node => node['@type'] === 'Service');
if (!servicePage?.dateModified || revisions.size !== 4 ||
    revisions.get(serviceUrl) !== servicePage.dateModified ||
    revisions.get('https://www.shiftora.ai/engagements') < servicePage.dateModified ||
    !insights.includes('"dateModified":"' + revisions.get('https://www.shiftora.ai/insights') + '"')) {
  throw new Error('Verification failed: sitemap dates must match the editorial updates.');
}
if (service?.url !== serviceUrl || service.provider?.['@id'] !== 'https://www.shiftora.ai/#organization' ||
    servicePage.mainEntity?.['@id'] !== service['@id'] ||
    !migration.includes('<link rel="canonical" href="' + serviceUrl + '"') ||
    !securityCard.includes('href="' + servicePath + '"') ||
    !migration.slice(migration.indexOf('<body')).includes('ML-KEM (FIPS 203)')) {
  throw new Error('Verification failed: service content, attribution, canonical URL or internal link is missing.');
}

/* Coverage is credited to its publishers. Times of India and Khaleej Times come first, and every piece says what it is. */
const pressBody = press.slice(press.indexOf('<body'));
assertInOrder(pressBody, [
  'Report citing Khaleej Times', 'https://timesofindia.indiatimes.com/',
  'Original reporting', 'https://www.khaleejtimes.com/',
  'More coverage', 'https://www.educationtimes.com/',
], 'lead coverage');
for (const [address, kind] of [
  ['https://www.educationtimes.com/', 'Its quotes also appear in Khaleej Times'],
  ['https://menafn.com/', 'Syndicated copy of the Khaleej Times article'],
  ['https://news.nakoda.ai/', 'Secondary report citing Khaleej Times'],
  ['https://emiratesspots.com/', 'Secondary report citing Khaleej Times'],
  ['https://menastandard.com/', 'AI-assisted summary citing Khaleej Times'],
  ['https://www.linkedin.com/feed/update/', 'LinkedIn post'],
]) {
  const row = pressBody.match(/<li>(?:(?!<li>)[^])*?<\/li>/g)?.find(item => item.includes('href="' + address));
  if (!row?.includes(kind)) throw new Error(`Verification failed: ${address} must be listed as “${kind}”.`);
}
const pressPage = assertJsonLd(press, 'press page').find(node => node['@type'] === 'CollectionPage');
const pressItems = pressPage?.mainEntity?.itemListElement ?? [];
if (pressPage?.dateModified !== revisions.get('https://www.shiftora.ai/press') || pressItems.length < 2 ||
    pressItems.some(({ item, position }, index) => position !== index + 1 || !item.name || !item.datePublished ||
      !item.publisher?.name || item.headline || !pressBody.includes(item.name))) {
  throw new Error('Verification failed: press structured data must match the coverage shown on the page.');
}
/* Not published when checked on December 29, 2026. Link to it only once it opens. */
if (press.includes('businessoctagon.com')) {
  throw new Error('Verification failed: the Business Octagon article was not available and must not be linked.');
}

/* The home page shows the logos of outlets that covered Shiftora, once each for screen readers and without links. */
const featured = home.match(/<section class="featured-in"[^]*?<\/section>/)?.[0] ?? '';
const logos = [...featured.matchAll(/<img src="(\/outlets\/[^"]+)" alt="([^"]+)"/g)];
if (!featured.includes('>Featured in</h2>') || logos.length !== 10 || new Set(logos.map(logo => logo[2])).size !== 10 ||
    featured.includes('<a ') || logos.some(([, file]) => !readFileSync('dist' + file).length)) {
  throw new Error('Verification failed: the home page must show each outlet\u2019s logo once, with its name and no link.');
}

/* The founder's age is never mentioned: not in copy, metadata, structured data or the text for AI assistants.
   Links out are left aside, because an outlet's own address can't be changed. */
const ageMention = /\b(?:teen\w*|adolescen\w*|youngest|\d{1,2}[- ]years?[- ]old|aged? \d{1,2}|at 1\d|young (?:founder|entrepreneur|man|person)s?)\b/i;
for (const file of [...locations.map(location => new URL(location).pathname + '/index.html'), '/404.html', '/llms.txt', '/llms-full.txt']) {
  const text = readFileSync('dist' + file, 'utf8').replace(/ href="https?:[^"]*"/g, '');
  const mention = text.match(ageMention);
  if (mention) throw new Error(`Verification failed: ${file} mentions an age (${mention[0]}).`);
}

/* A title set by script replaces the built one for every crawler that runs scripts. */
if (source.includes('document.title')) {
  throw new Error('Verification failed: page titles come from src/seo.ts at build time and must not be set again in the browser.');
}

/* What search engines and AI assistants are given must restate the pages, and only the pages. */
const llms = readFileSync('dist/llms.txt', 'utf8');
const llmsFull = readFileSync('dist/llms-full.txt', 'utf8');
const robots = readFileSync('dist/robots.txt', 'utf8');
for (const [document, phrase, label] of [
  [llms, serviceUrl, 'service discovery URL'],
  [llmsFull, serviceUrl, 'full service discovery URL'],
  [llms, '# Shiftora\n', 'llms.txt title'],
  [llms, 'We design, build and run AI systems tailored to how your enterprise works.', 'llms.txt summary'],
  [llms, '(https://www.shiftora.ai/llms-full.txt)', 'llms.txt link to the full text'],
  [llmsFull, 'One platform powering visas across borders', 'llms-full.txt engagements'],
  [llmsFull, 'Engineers who think clearly and build well.', 'llms-full.txt careers'],
  [llmsFull, 'Syndicated copy of the Khaleej Times article', 'llms-full.txt press'],
  [robots, 'Sitemap: https://www.shiftora.ai/sitemap.xml', 'robots.txt sitemap'],
  [home, '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />', 'home indexing policy'],
  [home, '<link rel="canonical" href="https://www.shiftora.ai/" />', 'home canonical address'],
]) {
  if (!document.includes(phrase)) throw new Error(`Verification failed: missing ${label} (${phrase})`);
}
for (const text of [llms, llmsFull, JSON.stringify(homeGraph)]) {
  if (/world governments|strategy and systems firm|governed twice/i.test(text)) {
    throw new Error('Verification failed: search and AI-assistant text still carries the retired description.');
  }
}
if (!Array.isArray(homeOrganization.hasOfferCatalog?.itemListElement) || homeOrganization.hasOfferCatalog.itemListElement.length !== 4) {
  throw new Error('Verification failed: Organization must list the four kinds of work shown on the home page.');
}
if (home.includes('"areaServed"') || engagements.includes('"areaServed"')) {
  throw new Error('Verification failed: office locations must not be inferred as an areaServed claim.');
}

const ogSize = readPngSize('dist/og-image.png');
const logoSize = readPngSize('dist/logo-512.png');
if (ogSize.width !== 1200 || ogSize.height !== 630) {
  throw new Error('Verification failed: social card must be 1200×630.');
}
if (logoSize.width !== 512 || logoSize.height !== 512) {
  throw new Error('Verification failed: organization logo must be 512×512.');
}

console.log('Verified the Shiftora public site: expanded sitemap, eight case studies and the post-quantum migration service.');
