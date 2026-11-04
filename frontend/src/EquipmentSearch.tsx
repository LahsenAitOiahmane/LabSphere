import { useEffect, useState } from 'react';
import {
  demoEquipmentPage,
  equipmentParameters,
  readEquipmentQuery,
  type EquipmentQuery,
} from './equipment';

// Synthetic fixtures only: never used as a fallback for a failed API request.
const examples = [
  {
    code: 'DEMO-CHIM-RAMAN-001',
    name: 'Spectromètre Raman',
    pole: 'Chimie',
    type: 'Raman',
    state: 'Fonctionnel',
  },
  {
    code: 'DEMO-CHIM-HPLC-002',
    name: 'Chromatographe',
    pole: 'Chimie',
    type: 'HPLC',
    state: 'Maintenance',
  },
  {
    code: 'DEMO-MICRO-SEM-003',
    name: 'Microscope électronique',
    pole: 'Microscopie',
    type: 'Microscope',
    state: 'Hors service',
  },
  {
    code: 'DEMO-CHIM-HPLC-004',
    name: 'Chromatographe secondaire',
    pole: 'Chimie',
    type: 'HPLC',
    state: 'Fonctionnel',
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
      <h2 id="equipment-search-title">Recherche des équipements</h2>
      <p>
        La recherche sur les données du laboratoire attend l’API équipements.
        Vous pouvez explorer les filtres avec quatre exemples fictifs.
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
        Activer la démonstration — données fictives
      </label>
      {demo && (
        <>
          <p className="demo-notice">
            Démonstration uniquement : aucun résultat ne provient du laboratoire
            et aucune donnée n’est enregistrée.
          </p>
          <form
            onSubmit={(event) => event.preventDefault()}
            aria-label="Filtres des équipements"
          >
            <div className="equipment-filters">
              <label>
                Rechercher par nom ou code
                <input
                  type="search"
                  value={query}
                  onChange={(event) => update({ q: event.target.value }, true)}
                />
              </label>
              <label>
                Pôle
                <select
                  value={pole}
                  onChange={(event) => update({ pole: event.target.value })}
                >
                  <option value="">Tous les pôles</option>
                  {pole && !examples.some((item) => item.pole === pole) && (
                    <option value={pole}>Pôle inconnu : {pole}</option>
                  )}
                  {[...new Set(examples.map((item) => item.pole))].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Type
                <select
                  value={type}
                  onChange={(event) => update({ type: event.target.value })}
                >
                  <option value="">Tous les types</option>
                  {type && !examples.some((item) => item.type === type) && (
                    <option value={type}>Type inconnu : {type}</option>
                  )}
                  {[...new Set(examples.map((item) => item.type))].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                État
                <select
                  value={state}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="">Tous les états</option>
                  {state && !examples.some((item) => item.state === state) && (
                    <option value={state}>État inconnu : {state}</option>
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
              Réinitialiser les filtres
            </button>
          </form>
          <p role="status">
            {result.total} résultat(s) de démonstration — page {result.page} sur{' '}
            {Math.max(1, Math.ceil(result.total / result.size))}
          </p>
          <div
            className="equipment-pagination"
            role="group"
            aria-label="Pagination des équipements"
          >
            <label>
              Résultats par page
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
              Page précédente
            </button>
            <button
              className="refresh-health"
              type="button"
              disabled={result.page * result.size >= result.total}
              onClick={() => update({ page: result.page + 1 })}
            >
              Page suivante
            </button>
          </div>
          {rows.length === 0 ? (
            <p>
              Aucun équipement ne correspond. Modifiez ou réinitialisez les
              filtres.
            </p>
          ) : (
            <div
              className="equipment-table-scroll"
              role="region"
              aria-label="Résultats des équipements"
              tabIndex={0}
            >
              <table className="health-table">
                <caption>Équipements fictifs de démonstration</caption>
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Nom</th>
                    <th scope="col">Pôle</th>
                    <th scope="col">Type</th>
                    <th scope="col">État</th>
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
