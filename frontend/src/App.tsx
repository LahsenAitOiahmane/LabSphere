import { useEffect, useState } from 'react';
import { EquipmentSearch } from './EquipmentSearch';
import { fr } from './i18n/fr';
import { HealthPage } from './HealthPage';
import { EquipmentWorkspace } from './EquipmentWorkspace';
import { Icon } from './Icon';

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
  const demo =
    new URLSearchParams(window.location.search).get('demo') === 'true';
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
            <Icon name="calibration" />
          </span>
          {fr.brand}
        </div>
        <p className="institution">{fr.institution}</p>
        <p className="nav-label">ESPACE LABORATOIRE</p>
        <nav aria-label={fr.navigation}>
          {fr.modules.map((entry) =>
            healthPage ? (
              <a key={entry.id} href={`/?module=${entry.id}`}>
                <Icon name={entry.id} />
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
                <Icon name={entry.id} />
                {entry.name}
              </button>
            ),
          )}
          <a href="/health" aria-current={healthPage ? 'page' : undefined}>
            <Icon name="health" />
            Santé de la plateforme
          </a>
        </nav>
        <div className="sidebar-footer">
          <span className="lab-avatar">CU</span>
          <div>
            <strong>CAC · UCA</strong>
            <span>Espace de travail du laboratoire</span>
          </div>
        </div>
      </aside>
      <main id="content" tabIndex={-1}>
        <header className="workspace-header">
          <span className="breadcrumb">
            Espace de travail <span aria-hidden="true">/</span>{' '}
            <strong>
              {healthPage ? 'Santé de la plateforme' : module.name}
            </strong>
          </span>
          <span className="environment">{fr.environment}</span>
        </header>
        <div className="workspace">
          {healthPage ? (
            <HealthPage />
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">LABSPHERE / GESTION DU LABORATOIRE</p>
                  <h1>{module.name}</h1>
                  <p className="page-description">{module.detail}</p>
                </div>
                <span className="heading-emblem">
                  <Icon name={selected} />
                </span>
              </div>
              {(selected !== 'equipment' || demo) && (
                <section className="status-rail" aria-label={fr.connection}>
                  <span className="status-symbol" aria-hidden="true">
                    !
                  </span>
                  <div>
                    <h2>{fr.connection}</h2>
                    <p>{fr.connectionDetail}</p>
                  </div>
                </section>
              )}
              {selected === 'equipment' ? (
                demo ? (
                  <EquipmentSearch />
                ) : (
                  <EquipmentWorkspace />
                )
              ) : (
                <section className="work-area" aria-labelledby="module-status">
                  <div className="register-lines" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="module-icon">
                    <Icon name={selected} />
                  </span>
                  <h2 id="module-status">{fr.emptyTitle}</h2>
                  <p>{fr.emptyDescription}</p>
                  <a className="module-link" href="/?module=equipment">
                    Accéder au registre équipements <Icon name="arrow" />
                  </a>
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
