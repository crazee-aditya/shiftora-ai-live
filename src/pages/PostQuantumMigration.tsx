import { SiteNav } from '../components/SiteNav';
import { HOME_CONTACT, SECURITY_CAPABILITY as service } from '../content';
import './post-quantum.css';

export default function PostQuantumMigration() {
  return (
    <div className="estate-page pqc-page">
      <a className="estate-skip" href="#main-content">Skip to content</a>
      <header className="estate-header">
        <a className="estate-wordmark" href="/" aria-label="Shiftora home">shiftora</a>
        <SiteNav active="none" />
      </header>
      <main id="main-content" tabIndex={-1}>
        <article>
          <header className="pqc-intro">
            <nav aria-label="Breadcrumb"><a href="/engagements">Engagements</a><span aria-hidden="true"> / </span>{service.label}</nav>
            <h1>{service.service}</h1>
            <p>{service.description}</p>
          </header>
          <div className="pqc-reading">
            {service.sections.map(section => (
              <section key={section.title}><h2>{section.title}</h2><p>{section.body}</p></section>
            ))}
            <section>
              <h2>{service.worksheet.title}</h2>
              <p>{service.worksheet.intro}</p>
              <ul>{service.worksheet.rows.map(row => (
                <li key={row.title}><strong>{row.title}.</strong> {row.body}</li>
              ))}</ul>
            </section>
            <section>
              <h2>Discuss a migration pilot</h2>
              <p>{service.body}</p>
              <a href={HOME_CONTACT.href}>Talk to Shiftora about PQC migration</a>
            </section>
            <section>
              <h2>Sources</h2>
              <p>{service.statement.summary}</p>
              <ul>{[...service.sources, service.statement].map(source => (
                <li key={source.href}><a href={source.href}>{source.label}</a></li>
              ))}</ul>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
