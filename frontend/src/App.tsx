import { useState } from 'react';
import { fr } from './i18n/fr';

export function App() {
  const [selected, setSelected] = useState<string>('equipment');
  const module = fr.modules.find((entry) => entry.id === selected)!;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">
        {fr.skip}
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            L
          </span>
          {fr.brand}
        </div>
        <p className="institution">{fr.institution}</p>
        <nav aria-label={fr.navigation}>
          {fr.modules.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-current={selected === entry.id ? 'page' : undefined}
              onClick={() => setSelected(entry.id)}
            >
              {entry.name}
            </button>
          ))}
        </nav>
        <p className="sidebar-footer">{fr.footer}</p>
      </aside>
      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <span>{fr.title}</span>
          <span className="environment">{fr.environment}</span>
        </header>
        <div className="workspace">
          <h1>{module.name}</h1>
          <p className="page-description">{module.detail}</p>
          <section className="status-rail" aria-label={fr.connection}>
            <span className="status-symbol" aria-hidden="true">
              !
            </span>
            <div>
              <h2>{fr.connection}</h2>
              <p>{fr.connectionDetail}</p>
            </div>
          </section>
          <section className="work-area" aria-labelledby="module-status">
            <div className="register-lines" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <h2 id="module-status">{fr.emptyTitle}</h2>
            <p>{fr.emptyDescription}</p>
          </section>
          <section className="next-step">
            <h2>{fr.next}</h2>
            <p>{fr.nextDetail}</p>
          </section>
        </div>
      </main>
    </div>
  );
}
