// Emails the latest issue through Buttondown, once, after it is live on the site.
//   node scripts/insights/send.mjs --dry-run   Print the email. Nothing is sent.
//   node scripts/insights/send.mjs             Send it. Needs BUTTONDOWN_API_KEY.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { ISSUES } from './collect.mjs';

const API = 'https://api.buttondown.com/v1';
const PAGE = 'https://www.shiftora.ai/insights';
const escape = (value) => value.replace(/([\\`*_{}[\]()#+|~<>])/g, '\\$1');

export function latestIssue() {
  const file = readdirSync(ISSUES).filter((name) => name.endsWith('.json')).sort().at(-1);
  if (!file) throw new Error('There is no issue to send.');
  return JSON.parse(readFileSync(resolve(ISSUES, file), 'utf8'));
}

export function emailFor(issue) {
  const stories = issue.stories.map(({ title, brief, source, url }) =>
    `**[${escape(title)}](${url})**\n\n${escape(brief)} *${escape(source)}*`);
  return {
    subject: issue.title,
    body: [
      '<!-- buttondown-editor-mode: plaintext -->',
      escape(issue.intro),
      ...stories,
      `[Read the full brief](${PAGE}#issue-${issue.date})`,
      'Written with AI each week from the sources linked above. From Shiftora, your AI partner.',
    ].join('\n\n'),
    metadata: { issue: issue.date },
    status: 'about_to_send',
  };
}

async function waitUntilLive(issue) {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      const response = await fetch(`${PAGE}?check=${Date.now()}`, { signal: AbortSignal.timeout(15_000) });
      if (response.ok && (await response.text()).includes(`id="issue-${issue.date}"`)) return;
    } catch { /* The site may be restarting. */ }
    await wait(30_000);
  }
  throw new Error('The issue did not appear on the site within 15 minutes, so no email was sent.');
}

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Authorization: `Token ${process.env.BUTTONDOWN_API_KEY}`, 'Content-Type': 'application/json', ...options.headers },
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Buttondown returned ${response.status}${data.code ? ` (${data.code})` : ''}.`);
  return data;
}

async function main() {
  const issue = latestIssue();
  const email = emailFor(issue);
  if (process.argv.includes('--dry-run')) {
    console.log(`Subject: ${email.subject}\n\n${email.body}`);
    return;
  }
  if (!process.env.BUTTONDOWN_API_KEY) throw new Error('BUTTONDOWN_API_KEY is not set.');
  const age = Date.now() - Date.parse(`${issue.date}T00:00:00Z`);
  if (age > 3 * 86_400_000) throw new Error(`The latest issue is from ${issue.date}, which is too old to send.`);

  const alreadySent = async () => {
    const found = await request(`/emails?subject=${encodeURIComponent(email.subject)}`);
    return (found.results ?? []).some(({ metadata, status }) => metadata?.issue === issue.date && status !== 'deleted');
  };
  if (await alreadySent()) {
    console.log(`The ${issue.date} issue is already in Buttondown. Nothing was sent.`);
    return;
  }
  await waitUntilLive(issue);
  if (await alreadySent()) return;
  /* Never retried automatically: an unclear response could still mean the email was sent. */
  await request('/emails', {
    method: 'POST',
    /* Buttondown asks for this header the first time each key sends through its API. */
    headers: { 'X-Buttondown-Live-Dangerously': 'true' },
    body: JSON.stringify(email),
  });
  console.log(`Sent the ${issue.date} issue to Buttondown.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
