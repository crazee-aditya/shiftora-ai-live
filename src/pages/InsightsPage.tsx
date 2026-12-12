import { useRef } from 'react';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { ReadingList } from './LibraryPage';
import { notes } from '../library';
import { SiteNav } from '../components/SiteNav';
import { useStage } from '../concepts/useStage';
import { HOME_CONTACT, INSIGHTS } from '../content';
import { ISSUES, TOPIC_NAMES, longDate, type Issue } from './insights';
import { NewsletterForm } from './NewsletterForm';
import { StoryArt } from './StoryArt';
import '../concepts/estate.css';
import '../concepts/work-overview.css';
import './insights.css';

const loadInsights = (holder: HTMLDivElement) => import('../concepts/insightsScene').then(({ createInsights }) => createInsights(holder, holder.parentElement?.querySelector<HTMLElement>('[data-keep-clear]') ?? null));

function Stories({ issue }: { issue: Issue }) {
  return (
    <div className="stories">
      {issue.stories.map((story, index) => (
        <article className="story" key={story.url}>
          <div className="story__picture">
            <StoryArt story={story} eager={index === 0} repeat={issue.stories.slice(0, index).some(({ topic }) => topic === story.topic)} />
          </div>
          <div className="story__text">
            <p className="story__meta"><span>{TOPIC_NAMES[story.topic]}</span><time dateTime={story.published}>{longDate(story.published)}</time></p>
            <h3><a href={story.url} target="_blank" rel="noopener noreferrer">{story.title}</a></h3>
            <p>{story.summary}</p>
            <p className="story__why"><strong>Why it matters</strong> {story.why}</p>
            <p className="story__source" aria-hidden="true">Read the original from {story.source}<DirectionalArrow /></p>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function InsightsPage() {
  const journey = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useStage(journey, stage, loadInsights);
  const [latest, ...earlier] = ISSUES;

  return (
    <div className="estate-page work-page insights-page">
      <a className="estate-skip" href="#main-content">Skip to content</a>
      <header className="estate-header">
        <a className="estate-wordmark" href="/" aria-label="Shiftora home">shiftora</a>
        <SiteNav active="insights" />
      </header>
      <main id="main-content" tabIndex={-1}>
        <div ref={journey} className="space-journey">
          <div ref={stage} className="space-stage" aria-hidden="true" />
          <div className="space-copy">
            <section className="insights-hero" data-scene="opening" aria-labelledby="insights-title">
              <div className="insights-hero__text" data-keep-clear="">
                <h1 className="space-title" id="insights-title">
                  <span>{INSIGHTS.title[0]}</span>{' '}<span>{INSIGHTS.title[1]}</span>
                </h1>
                <p>{INSIGHTS.body}</p>
                <div className="insights-hero__links">
                  <a href="#notes">{INSIGHTS.jump}<span aria-hidden="true">↓</span></a>
                  <a href="#subscribe">{INSIGHTS.subscribe}<span aria-hidden="true">↓</span></a>
                </div>
              </div>
            </section>

            <div id="notes"><ReadingList items={notes} title="Engineering notes" /></div>
            {latest && (
              <section className="issue" id={`issue-${latest.date}`} aria-labelledby="latest-title">
                <header className="issue__header" data-scene="reading">
                  <time dateTime={latest.date}>{longDate(latest.date)}</time>
                  <h2 id="latest-title">{latest.title}</h2>
                  <p>{latest.intro}</p>
                </header>
                <Stories issue={latest} />
                <p className="issue__note">{INSIGHTS.note}</p>
              </section>
            )}

            <section className="newsletter" id="subscribe" aria-labelledby="newsletter-title">
              <div>
                <h2 id="newsletter-title">{INSIGHTS.newsletter.title}</h2>
                <p>{INSIGHTS.newsletter.body}</p>
              </div>
              <NewsletterForm />
            </section>

            {earlier.length > 0 && (
              <section className="earlier" aria-labelledby="earlier-title">
                <h2 id="earlier-title">{INSIGHTS.earlier}</h2>
                {earlier.map(issue => (
                  <details id={`issue-${issue.date}`} key={issue.date}>
                    <summary><time dateTime={issue.date}>{longDate(issue.date)}</time><span>{issue.title}</span></summary>
                    <ul>
                      {issue.stories.map(story => (
                        <li key={story.url}><a href={story.url} target="_blank" rel="noopener noreferrer">{story.title}</a><p>{story.brief}</p></li>
                      ))}
                    </ul>
                  </details>
                ))}
              </section>
            )}
          </div>
        </div>
      </main>
      <footer className="estate-footer">
        <a href="/careers">Careers<DirectionalArrow /></a>
        <a className="estate-footer__email" href="mailto:info@shiftora.ai">info@shiftora.ai</a>
        <a href={HOME_CONTACT.href} target="_blank" rel="noopener noreferrer">{HOME_CONTACT.action}<DirectionalArrow /></a>
      </footer>
    </div>
  );
}
