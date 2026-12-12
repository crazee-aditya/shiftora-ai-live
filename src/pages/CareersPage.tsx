import { useRef } from 'react';
import { BrandFooter, BrandHeader } from '../components/BrandFrame';
import { DirectionalArrow } from '../components/DirectionalArrow';
import { CAREERS_PEOPLE } from '../content';
import type { ConceptId } from '../concepts/conceptData';
import { useStage } from '../concepts/useStage';
import '../concepts/careers-stage.css';

const loadCareers = (holder: HTMLDivElement) => import('../concepts/careersScene').then(({ createCareers }) => createCareers(holder, holder.parentElement?.querySelector<HTMLElement>('[data-keep-clear]') ?? null));

export default function CareersPage({ concept, basePath }: { concept?: ConceptId; basePath?: string } = {}) {
  const main = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useStage(main, stage, loadCareers);

  return (
    <div className="careers-page" data-concept={concept}>
      <BrandHeader active="careers" concept={concept} basePath={basePath} />
      <main ref={main} className="careers-page__main" id="main-content" tabIndex={-1}>
        <p className="page-kicker">The firm</p>
        <div ref={stage} className="careers-stage" aria-hidden="true" />
        <div className="careers-page__composition">
          <h1>Careers</h1>
          <div className="careers-page__body" data-keep-clear="">
            <p>
              Appointment to Shiftora is reserved for people of uncommon judgment and technical
              depth—those fit to be entrusted with work on which institutions depend.
            </p>
            <div className="careers-page__apply">
              <span>Email to apply</span>
              <a href="mailto:info@shiftora.ai">
                info@shiftora.ai
                <DirectionalArrow />
              </a>
            </div>
          </div>
        </div>
      </main>
      <section className="careers-people" aria-labelledby="careers-people">
        <div className="careers-people__text">
          <h2 id="careers-people">{CAREERS_PEOPLE.title}</h2>
          <p className="careers-people__lead">{CAREERS_PEOPLE.lead}</p>
          <p>{CAREERS_PEOPLE.body}</p>
          <p>On a project, you might sit with a planner to trace a stockout, rebuild the decision from historical orders and explain where your forecast went wrong.</p>
        </div>
        <div>
          <dl>
            {CAREERS_PEOPLE.roles.map(({ title, body }) => (
              <div key={title}><dt>{title}</dt><dd>{body}</dd></div>
            ))}
          </dl>
          <div className="careers-people__apply">
            <h3>{CAREERS_PEOPLE.apply.title}</h3>
            <p>{CAREERS_PEOPLE.apply.body}</p>
            <a href="mailto:info@shiftora.ai?subject=Application%20to%20Shiftora">info@shiftora.ai<DirectionalArrow /></a>
          </div>
        </div>
      </section>
      <BrandFooter active="careers" concept={concept} basePath={basePath} />
    </div>
  );
}
