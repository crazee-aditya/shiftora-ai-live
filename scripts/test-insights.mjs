// Offline checks for the weekly brief and the sign-up form. Nothing is sent anywhere.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ISSUES, approvedUrl, plain } from './insights/collect.mjs';
import { checkIssue } from './insights/generate.mjs';
import { emailFor, latestIssue } from './insights/send.mjs';
import { SOURCES, TOPICS } from './insights/sources.mjs';

// Links
assert.equal(approvedUrl('https://news.mit.edu/a?utm_source=x&id=1#top', 'news.mit.edu'), 'https://news.mit.edu/a?id=1');
assert.equal(approvedUrl('https://www.nist.gov/a', 'nist.gov'), 'https://www.nist.gov/a');
for (const bad of ['http://news.mit.edu/a', 'https://news.mit.edu.evil.com/a', 'https://evilnews.mit.edu.co/a', 'javascript:alert(1)', 'https://user@news.mit.edu/a', 'nonsense']) {
  assert.equal(approvedUrl(bad, 'news.mit.edu'), null, bad);
}
assert.equal(plain('&lt;p&gt;Tom &amp;amp; Jo&lt;/p&gt;<script>bad()</script> it&#8217;s'), 'Tom & Jo it’s');

// Every published issue: known topics, approved links, no repeats.
const seen = new Set();
for (const file of readdirSync(ISSUES).filter((name) => name.endsWith('.json'))) {
  const issue = JSON.parse(readFileSync(resolve(ISSUES, file), 'utf8'));
  assert.equal(`${issue.date}.json`, file);
  for (const story of issue.stories) {
    const source = SOURCES.find(({ name }) => name === story.source);
    assert.equal(approvedUrl(story.url, source?.host), story.url);
    assert.ok(TOPICS.includes(story.topic) && !seen.has(story.url));
    seen.add(story.url);
  }
}

// Problems that must stop an issue.
const good = latestIssue();
const material = new Map(good.stories.map((story) => [story.url, `${Object.values(story).join(' ')} ${good.intro}`]));
checkIssue(good, material);
const change = (edit) => { const copy = structuredClone(good); edit(copy); return () => checkIssue(copy, material); };
assert.throws(change((issue) => { issue.stories[1].summary += ' It improved results by 97%.'; }), /97/);
assert.throws(change((issue) => { issue.stories[0].url = 'https://example.com/a'; }), /not approved/);
assert.throws(change((issue) => { issue.stories[0].why += ' See https://example.com'; }), /link/);
assert.throws(change((issue) => { issue.stories[0].topic = 'gossip'; }), /Unknown topic/);
assert.throws(change((issue) => { issue.stories[1] = issue.stories[0]; }), /repeated/);
assert.throws(change((issue) => { issue.stories.length = 2; }), /Expected/);

const email = emailFor(good);
assert.equal(email.metadata.issue, good.date);
assert.ok(good.stories.every(({ url }) => email.body.includes(url)));

// Sign-ups go straight to Buttondown's public form. The site may send forms nowhere else.
const root = resolve(import.meta.dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
assert.match(read('src/content.ts'), /'https:\/\/buttondown\.com\/api\/emails\/embed-subscribe\/shiftora'/);
assert.ok(!/fetch\(/.test(read('src/pages/NewsletterForm.tsx')), 'Buttondown requires an ordinary form.');
for (const file of ['public/serve.json', 'scripts/site-policy.mjs']) assert.match(read(file), /form-action 'self' https:\/\/buttondown\.com;/);

console.log('Verified the weekly brief checks, newsletter email and sign-up form.');
