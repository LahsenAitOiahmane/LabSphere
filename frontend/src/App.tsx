import { useEffect, useState } from 'react';
import { EquipmentSearch } from './EquipmentSearch';
import { fr } from './i18n/fr';
import { HealthPage } from './HealthPage';

export function App() {
  const [selected, setSelected] = useState<string>(
    () =>
      fr.modules.find(
        (entry) =>
          entry.id ===
          new URLSearchParams(window.location.search).get('module'),
      )?.id ?? 'equipment',
  );
  const [pathname, setPathname] = useState(window.location.pathname);
  const healthPage = pathname.replace(/\/$/, '') === '/health';
  const module = fr.modules.find((entry) => entry.id === selected)!;

  useEffect(() => {
    function syncModule() {
      setPathname(window.location.pathname);
      const id = new URLSearchParams(window.location.search).get('module');
      setSelected(
        fr.modules.find((entry) => entry.id === id)?.id ?? 'equipment',
      );
    }
    window.addEventListener('popstate', syncModule);
    return () => window.removeEventListener('popstate', syncModule);
  }, []);

  useEffect(() => {
    document.title = `${healthPage ? 'Santé de la plateforme' : module.name} · LabSphere`;
  }, [healthPage, module.name]);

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
          {fr.modules.map((entry) =>
            healthPage ? (
              <a key={entry.id} href={`/?module=${entry.id}`}>
                {entry.name}
              </a>
            ) : (
              <button
                key={entry.id}
                type="button"
                aria-current={selected === entry.id ? 'page' : undefined}
                onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.set('module', entry.id);
                  window.history.pushState({}, '', url);
                  setSelected(entry.id);
                  document.getElementById('content')?.focus();
                }}
              >
                {entry.name}
              </button>
            ),
          )}
          <a href="/health" aria-current={healthPage ? 'page' : undefined}>
            Santé de la plateforme
          </a>
        </nav>
        <p className="sidebar-footer">{fr.footer}</p>
      </aside>
      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <span>{fr.title}</span>
          <span className="environment">{fr.environment}</span>
        </header>
        <div className="workspace">
          {healthPage ? (
            <HealthPage />
          ) : (
            <>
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
              {selected === 'equipment' ? (
                <EquipmentSearch />
              ) : (
                <section className="work-area" aria-labelledby="module-status">
                  <div className="register-lines" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <h2 id="module-status">{fr.emptyTitle}</h2>
                  <p>{fr.emptyDescription}</p>
                </section>
              )}
              <section className="next-step">
                <h2>{fr.next}</h2>
                <p>{fr.nextDetail}</p>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
