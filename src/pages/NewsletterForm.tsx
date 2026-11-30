import { useId, useState } from 'react';
import { INSIGHTS, NEWSLETTER_ACTION } from '../content';

/*
 * Buttondown's own sign-up form. It needs only the newsletter's public username, so no key is used.
 * It must stay an ordinary form, never fetch: Buttondown may show a spam check or an error to fix.
 * Buttondown then emails the reader to confirm.
 */
export function NewsletterForm() {
  const id = useId();
  const [opened, setOpened] = useState(false);

  return (
    <form className="newsletter__form" action={NEWSLETTER_ACTION} method="post" target="_blank" onSubmit={() => setOpened(true)}>
      <label htmlFor={`${id}-email`}>Email address</label>
      <div className="newsletter__row">
        <input
          id={`${id}-email`} name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254}
          placeholder="you@company.com" aria-describedby={`${id}-note ${id}-status`}
        />
        <input type="hidden" name="embed" value="1" />
        <button type="submit">{INSIGHTS.newsletter.action}</button>
      </div>
      <p id={`${id}-note`}>{INSIGHTS.newsletter.note}</p>
      <p className="newsletter__status" id={`${id}-status`} role="status">{opened ? INSIGHTS.newsletter.opened : ''}</p>
    </form>
  );
}
