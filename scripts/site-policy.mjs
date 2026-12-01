export const RETIRED_PATHS = Object.freeze([
  '/mandates',
  '/work',
  '/blog',
  '/blog/custom-ai-vs-off-the-shelf-tools',
  '/blog/how-long-to-ship-a-custom-enterprise-ai-system',
  '/blog/predictive-crm-sales-team-operating-larger',
  '/blog/rebuilding-a-core-platform-without-breaking-it',
  '/blog/what-does-a-custom-enterprise-ai-engagement-cost',
  '/blog/what-is-an-ai-native-enterprise',
  // The seven engagement records from before the December 2026 site. Engagements is now one page of cards.
  '/engagements/command-across-a-sovereign-logistics-network',
  '/engagements/govern-passage-across-borders',
  '/engagements/place-a-legal-institution-s-memory-beside-every-decision',
  '/engagements/keep-frontier-intelligence-inside-the-institution',
  '/engagements/govern-the-making-of-a-city',
  '/engagements/make-capital-answer-to-strategy',
  '/engagements/put-live-judgment-inside-every-commercial-conversation',
]);

export const SITE_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://buttondown.com; upgrade-insecure-requests";

export const SITE_HSTS = 'max-age=31536000';

export const COMMON_SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': SITE_CSP,
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': SITE_HSTS,
});
