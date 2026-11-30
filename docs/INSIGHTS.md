# Weekly insights and newsletter

Every Monday at 08:00 in Dubai, a GitHub Actions job:

1. Collects the past eight days of stories from the feeds in `scripts/insights/sources.mjs`.
2. Asks Claude to choose the most important ones **by number**, so it cannot add its own links.
3. Reads each chosen article. If an article can't be read, the job uses the next one or leaves it out.
4. Asks Claude to write the brief, then checks its length, topics, links and formatting. Any number that isn't in that story's source stops the job. These checks cannot catch every mistake, so read each brief.
5. Runs the site's checks and publishes to `main`. Railway then updates the site.
6. Waits until the new issue is live, then emails it once through Buttondown.

If any step fails, nothing after it runs. The site keeps the latest 12 issues and moves older ones to `content-archive/`.

## Turn it on

Do this after the new site is live. Never put a key in the code, because this repository is public.

| Where | Name | Value |
|---|---|---|
| GitHub → Settings → Secrets and variables → Actions → **Secrets** | `ANTHROPIC_API_KEY` | A Claude API key |
| The same place | `BUTTONDOWN_API_KEY` | A Buttondown API key |
| GitHub → the same page → **Variables** | `INSIGHTS_ENABLED` | `true` to publish each week |
| The same place | `NEWSLETTER_ENABLED` | `true` to email each issue |

Adding the GitHub settings may need the repository owner. The job also needs permission to push to `main`.

In Buttondown, confirm the account's email, set the sender's name and address, and add Shiftora's postal address. Have someone check the privacy notice and email rules for the countries your readers are in before you collect sign-ups.

Start with `INSIGHTS_ENABLED` only, and read an issue or two on the site before turning on the newsletter. To run it by hand, open **Actions → Weekly insights → Run workflow**. To stop it, change either variable to `false`.

## Sign-ups

The form on `/insights` is Buttondown's official sign-up form, sent to the newsletter with the username `shiftora`. It needs no key on this computer or in Railway. Buttondown opens in a new tab, may show a spam check, and sends its own confirmation email.

If the username changes, update `NEWSLETTER_ACTION` in `src/content.ts`. The site's security policy lets forms go only to this site and buttondown.com.

`BUTTONDOWN_API_KEY` is needed only for sending the weekly email, and belongs only in GitHub's secrets.

## Try it safely

```bash
node scripts/insights/collect.mjs            # List this week's stories. Changes nothing.
node scripts/insights/send.mjs --dry-run     # Print the email. Sends nothing.
```

`node scripts/insights/generate.mjs` calls Claude, costs money and adds an issue file.

The topic pictures come from `public/photos`. Robotics stories, and stories whose topic photo is already used in that issue, get original line artwork. No images are taken from the articles.
