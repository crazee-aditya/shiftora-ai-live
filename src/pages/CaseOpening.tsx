import type { Page } from '../library';
import type { PlateName } from '../lines/engraver';
import { Engraving } from '../lines/Engraving';
import './case-opening.css';

/** How a case study opens: its words on the left, its photograph in lines on the right. */
export function CaseOpening({ page }: { page: Page }) {
  return (
    <header className="case-opening" data-ground="night">
      <div className="case-opening__copy">
        <nav className="case-opening__trail" aria-label="Breadcrumb">
          <a href="/engagements">Engagements</a><span aria-hidden="true">/</span><span>{page.category}</span>
        </nav>
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
      </div>
      <div className="case-opening__picture"><Engraving plate={page.photo as PlateName} /></div>
    </header>
  );
}
