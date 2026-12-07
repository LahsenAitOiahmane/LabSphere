import { useEffect, useState } from 'react';
import {
  demoEquipmentPage,
  equipmentParameters,
  readEquipmentQuery,
  type EquipmentQuery,
} from './equipment';

import { t } from './i18n';
// Synthetic fixtures only: never used as a fallback for a failed API request.
const examples = [
  {
    code: 'DEMO-CHIM-RAMAN-001',
    name: t('Spectromètre Raman'),
    pole: t('Chimie'),
    type: t('Raman'),
    state: t('Fonctionnel'),
  },
  {
    code: 'DEMO-CHIM-HPLC-002',
    name: t('Chromatographe'),
    pole: t('Chimie'),
    type: 'HPLC',
    state: t('Maintenance'),
  },
  {
    code: 'DEMO-MICRO-SEM-003',
    name: t('Microscope électronique'),
    pole: t('Microscopie'),
    type: t('Microscope'),
    state: t('Hors service'),
  },
  {
    code: 'DEMO-CHIM-HPLC-004',
    name: t('Chromatographe secondaire'),
    pole: t('Chimie'),
    type: 'HPLC',
    state: t('Fonctionnel'),
  },
];

function readLocation() {
  const query = readEquipmentQuery(window.location.search);
  return { ...query, page: demoEquipmentPage(examples, query).page };
}

function writeLocation(query: EquipmentQuery, replace = false) {
  const url = new URL(window.location.href);
  for (const key of ['q', 'pole', 'type', 'status', 'page', 'size', 'demo'])
    url.searchParams.delete(key);
  equipmentParameters(query).forEach((value, key) =>
    url.searchParams.set(key, value),
  );
  if (query.demo) url.searchParams.set('demo', 'true');
  url.searchParams.set('module', 'equipment');
  if (replace) window.history.replaceState({}, '', url);
  else window.history.pushState({}, '', url);
}

export function EquipmentSearch() {
  const [filters, setFilters] = useState(readLocation);
  const { demo, q: query, pole, type, status: state } = filters;
  const result = demoEquipmentPage(examples, filters);
  const rows = result.items;

  useEffect(() => {
    writeLocation(readLocation(), true);
    function sync() {
      // Only normalize this page's URL, not another module's history entry.
      if (
        (new URLSearchParams(window.location.search).get('module') ??
          'equipment') !== 'equipment' ||
        window.location.pathname !== '/'
      )
        return;
      const next = readLocation();
      writeLocation(next, true);
      setFilters(next);
    }
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  function update(patch: Partial<EquipmentQuery>, replace = false) {
    const next = { ...filters, page: 1, ...patch };
    writeLocation(next, replace);
    setFilters(next);
  }

  function reset() {
    update({ q: '', pole: '', type: '', status: '' });
  }

  return (
    <section className="work-area" aria-labelledby="equipment-search-title">
      <h2 id="equipment-search-title">{t('Recherche des équipements')}</h2>
      <p>
        {t(
          'La recherche sur les données du laboratoire attend l’API équipements. Vous pouvez explorer les filtres avec quatre exemples fictifs.',
        )}
      </p>
      <label className="demo-toggle">
        <input
          type="checkbox"
          checked={demo}
          onChange={(event) => {
            update({
              demo: event.target.checked,
              q: '',
              pole: '',
              type: '',
              status: '',
            });
          }}
        />
        {t('Activer la démonstration — données fictives')}
      </label>
      {demo && (
        <>
          <p className="demo-notice">
            {t(
              'Démonstration uniquement : aucun résultat ne provient du laboratoire et aucune donnée n’est enregistrée.',
            )}
          </p>
          <form
            onSubmit={(event) => event.preventDefault()}
            aria-label={t('Filtres des équipements')}
          >
            <div className="equipment-filters">
              <label>
                {t('Rechercher par nom ou code')}
                <input
                  type="search"
                  value={query}
                  onChange={(event) => update({ q: event.target.value }, true)}
                />
              </label>
              <label>
                {t('Pôle')}
                <select
                  value={pole}
                  onChange={(event) => update({ pole: event.target.value })}
                >
                  <option value="">{t('Tous les pôles')}</option>
                  {pole && !examples.some((item) => item.pole === pole) && (
                    <option value={pole}>
                      {t('Pôle inconnu :')} {pole}
                    </option>
                  )}
                  {[...new Set(examples.map((item) => item.pole))].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                {t('Type')}
                <select
                  value={type}
                  onChange={(event) => update({ type: event.target.value })}
                >
                  <option value="">{t('Tous les types')}</option>
                  {type && !examples.some((item) => item.type === type) && (
                    <option value={type}>
                      {t('Type inconnu :')} {type}
                    </option>
                  )}
                  {[...new Set(examples.map((item) => item.type))].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                {t('État')}
                <select
                  value={state}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="">{t('Tous les états')}</option>
                  {state && !examples.some((item) => item.state === state) && (
                    <option value={state}>
                      {t('État inconnu :')} {state}
                    </option>
                  )}
                  {[...new Set(examples.map((item) => item.state))].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <button className="refresh-health" type="button" onClick={reset}>
              {t('Réinitialiser les filtres')}
            </button>
          </form>
          <p role="status">
            {t(
              '{total} résultat(s) de démonstration — page {page} sur {pages}',
              {
                total: result.total,
                page: result.page,
                pages: Math.max(1, Math.ceil(result.total / result.size)),
              },
            )}
          </p>
          <div
            className="equipment-pagination"
            role="group"
            aria-label={t('Pagination des équipements')}
          >
            <label>
              {t('Résultats par page')}
              <select
                value={filters.size}
                onChange={(event) =>
                  update({ size: Number(event.target.value) })
                }
              >
                {[2, 10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="refresh-health"
              type="button"
              disabled={result.page === 1}
              onClick={() => update({ page: result.page - 1 })}
            >
              {t('Page précédente')}
            </button>
            <button
              className="refresh-health"
              type="button"
              disabled={result.page * result.size >= result.total}
              onClick={() => update({ page: result.page + 1 })}
            >
              {t('Page suivante')}
            </button>
          </div>
          {rows.length === 0 ? (
            <p>
              {t(
                'Aucun équipement ne correspond. Modifiez ou réinitialisez les filtres.',
              )}
            </p>
          ) : (
            <div
              className="equipment-table-scroll"
              role="region"
              aria-label={t('Résultats des équipements')}
              tabIndex={0}
            >
              <table className="health-table">
                <caption>{t('Équipements fictifs de démonstration')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('Code')}</th>
                    <th scope="col">{t('Nom')}</th>
                    <th scope="col">{t('Pôle')}</th>
                    <th scope="col">{t('Type')}</th>
                    <th scope="col">{t('État')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.code}>
                      <th scope="row">{item.code}</th>
                      <td>{item.name}</td>
                      <td>{item.pole}</td>
                      <td>{item.type}</td>
                      <td>{item.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
