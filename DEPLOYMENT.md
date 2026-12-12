# Shiftora production handoff

## December 2026 release candidate

The candidate has 29 public routes. Check the generated sitemap and run the release checks before publishing. The September notes below describe the earlier release.

### Traffic reporting

- Use Node 22.13+ with built-in SQLite. Mount a writable Railway volume on a single instance and verify that RAILWAY_VOLUME_MOUNT_PATH points to it. Without a volume, redeploying can discard the history.
- Set TRAFFIC_PASSWORD in the service secret store. Visit /traffic over HTTPS as shiftora. Leave PREVIEW_TRAFFIC unset in production.
- For completed scheduling events, configure the Shiftora Cal.com event to send BOOKING_CREATED to https://www.shiftora.ai/booking-event with a signing secret matching CAL_WEBHOOK_SECRET. The count covers new bookings and does not subtract cancellations.
- Leave TRUST_GEO_HEADERS unset unless a trusted gateway replaces X-Visitor-Country and X-Visitor-City and prevents direct origin access.
- Reports cover events collected after installation. Keep personal information out of campaign labels. Keep local test databases out of production.

## September 2026 archive

**Checked:** 4 September 2026

## Production path

- The canonical site is `https://www.shiftora.ai/`; the apex domain redirects to `www`.
- `www.shiftora.ai` is served by the Railway `shiftora-website` project.
- GitHub repository `crazee-aditya/shiftora-ai-live` is the source of truth and deploys from `main`.
- The authenticated GitHub account has administrator access to the repository.
- The authenticated Railway account can access the production project.
- Previous public versions remain recoverable from Git history.

## Approved release

- The Firm, Engagements, and Careers pages are the complete public site.
- Careers is a role-agnostic invitation with applications directed to `info@shiftora.ai`; no specific
  openings or titles are published.
- The accepted 665 × 767 Codex rendering is the Firm-page visual master.
- Helvetica Neue is the explicit first family because it is the face rendered in that accepted view;
  Helvetica and Arial remain compatibility fallbacks on platforms without Helvetica Neue.
- Firm-page typography, measure, gutters, header proportions, and internal rhythm are locked from the
  master through 2560px.
- Page 01 contains exactly five restrained keyword underlines: strategy, systems, world governments,
  enterprises, and vantage.
- No physical-office location is published in the footer, structured data, crawler copy, or social
  artwork.

## Release verification

- Run `npm run verify:release` locally before publication. It covers the production build, dependency
  audit, typography policy, brand-asset provenance, browser behavior, and the complete visual matrix.
- Railway runs `npm run verify:deploy`, which repeats production-safe checks without requiring a
  desktop Chrome installation inside its build container.
- The latest local release verification passed with zero dependency vulnerabilities.
- The superseded `/mandates` and `/work`, `/blog`, and six article routes return
  explicit `410 Gone` responses rather than redirecting to unrelated pages.
- The branded unknown-route page returns a real `404` with `noindex, follow`.
- HTML, assets, redirects, retired routes, and malformed requests receive the configured cache and
  security policies.
