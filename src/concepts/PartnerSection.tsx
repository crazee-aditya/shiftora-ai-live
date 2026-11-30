import { PARTNER } from '../content';
import './partner.css';

export default function PartnerSection() {
  return (
    <section className="partner" data-scene="partner" aria-labelledby="home-partner">
      <img className="partner__photo" src="/photos/partner.webp" alt="" width="900" height="1145" loading="lazy" decoding="async" />
      <div className="partner__text">
        <p className="partner__label">{PARTNER.label}</p>
        <h2 id="home-partner">{PARTNER.title}</h2>
        <div className="partner__list">
          {PARTNER.points.map(({ title, body }) => (
            <details key={title} {...{ name: 'partner' }}>
              <summary>{title}<span aria-hidden="true" /></summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
