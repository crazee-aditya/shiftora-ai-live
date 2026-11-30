// Gathers recent stories from the approved feeds. Run it alone to see them:
//   node scripts/insights/collect.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { SOURCES } from './sources.mjs';

export const ISSUES = resolve(import.meta.dirname, '../../src/content/insights');
export const ARCHIVE = resolve(import.meta.dirname, '../../content-archive/insights');
const DAYS = 8;
const PER_SOURCE = 8;
const AGENT = { 'User-Agent': 'weekly-ai-brief/1.0' };

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: false, htmlEntities: false });
const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const text = (value) => (value && typeof value === 'object' ? String(value['#text'] ?? '') : String(value ?? ''));

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const decode = (value) => value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
  const point = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
  return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
});

export function plain(value) {
  /* Decoded twice because some feeds escape their HTML. */
  const strip = (part) => part.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
  return strip(decode(strip(decode(value)))).replace(/\s+/g, ' ').trim();
}

/* A story link must be HTTPS and on its own source's site. Tracking codes are removed. */
export function approvedUrl(value, host) {
  let url;
  try { url = new URL(value); } catch { return null; }
  const site = url.hostname.replace(/^www\./, '');
  if (url.protocol !== 'https:' || url.username || url.port || (site !== host && !site.endsWith(`.${host}`))) return null;
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|ref$|source$|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
  url.hash = '';
  return url.href;
}

export function publishedUrls() {
  const urls = new Set();
  for (const folder of [ISSUES, ARCHIVE]) {
    if (!existsSync(folder)) continue;
    for (const file of readdirSync(folder).filter((name) => name.endsWith('.json'))) {
      for (const story of JSON.parse(readFileSync(resolve(folder, file), 'utf8')).stories) urls.add(story.url);
    }
  }
  return urls;
}

async function readFeed({ name, feed, host }, since, now) {
  const response = await fetch(feed, { headers: AGENT, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const document = parser.parse(await response.text());
  const entries = [...list(document.rss?.channel?.item), ...list(document.feed?.entry)];
  return entries.flatMap((entry) => {
    const link = list(entry.link).map((item) => (item && typeof item === 'object' ? (!item['@rel'] || item['@rel'] === 'alternate' ? item['@href'] ?? item['#text'] : '') : item)).find(Boolean);
    const url = approvedUrl(decode(text(link)).trim(), host);
    const date = new Date(text(entry.pubDate ?? entry.published ?? entry['dc:date'] ?? entry.updated));
    const title = plain(text(entry.title));
    if (!url || !title || Number.isNaN(date.valueOf()) || date < since || date > now) return [];
    const summary = plain(text(entry.description ?? entry.summary ?? entry['content:encoded'] ?? entry.content));
    return [{ title, url, source: name, date: date.toISOString().slice(0, 10), summary: summary.slice(0, 700) }];
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, PER_SOURCE);
}

export async function collect(now = new Date()) {
  const since = new Date(now.valueOf() - DAYS * 86_400_000);
  const used = publishedUrls();
  const results = await Promise.allSettled(SOURCES.map((source) => readFeed(source, since, now)));
  results.forEach((result, index) => {
    if (result.status === 'rejected') console.warn(`Skipped ${SOURCES[index].name}: ${result.reason.message}`);
  });
  const seen = new Set();
  return results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    .filter(({ url }) => !used.has(url) && !seen.has(url) && seen.add(url))
    .map((story, index) => ({ id: `s${String(index + 1).padStart(2, '0')}`, ...story }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stories = await collect();
  for (const { id, date, source, title, url } of stories) console.log(`${id} ${date} ${source} | ${title}\n    ${url}`);
  console.log(`${stories.length} stories`);
}
