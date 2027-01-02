import { useState } from 'react';
import { FEATURED } from '../content';
import './featured-in.css';

/* The row is drawn three times so it can run on without a gap, on screens up to about 4,500px wide. */
const COPIES = [0, 1, 2];

/** The outlets that have covered Shiftora, moving past in a band. It waits under the pointer and can be paused. */
export function FeaturedIn() {
  const [paused, setPaused] = useState(false);
  return (
    <section className="featured-in" aria-labelledby="home-featured">
      <h2 id="home-featured">{FEATURED.title}</h2>
      <button type="button" onClick={() => setPaused(!paused)}>
        {paused ? 'Play' : 'Pause'}<span className="sr-only"> the moving logos</span>
      </button>
      <div className="featured-in__window" data-paused={paused}>
        {COPIES.map(copy => (
          <ul key={copy} aria-hidden={copy > 0 || undefined}>
            {FEATURED.outlets.map(({ name, logo, width, height }) => (
              <li key={name}><img src={logo} alt={copy ? '' : name} width={width} height={height} decoding="async" /></li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
