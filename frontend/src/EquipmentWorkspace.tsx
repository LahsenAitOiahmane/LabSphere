import { useEffect, useState } from 'react';
import { initializeIdentity, login, roles } from './auth';
import { Icon } from './Icon';
import { readRegisterQuery, registerUrl } from './registerQuery';
import {
  api,
  equipmentInput,
  references,
  states,
  type Equipment,
  type EquipmentInput,
  type Page,
  type Reference,
} from './equipmentApi';

import { t } from './i18n';
const labels = {
  FONCTIONNEL: t('Fonctionnel'),
  EN_MAINTENANCE: t('En maintenance'),
  HORS_SERVICE: t('Hors service'),
  REFORME: t('Réformé'),
};
const optionalFields = [
  ['manufacturer', t('Fabricant'), 'text'],
  ['model', t('Modèle'), 'text'],
  ['serialNumber', t('Numéro de série'), 'text'],
  ['location', t('Localisation'), 'text'],
  ['supplier', t('Fournisseur'), 'text'],
  ['scientificOwner', t('Responsable scientifique'), 'text'],
  ['technicalOwner', t('Responsable technique'), 'text'],
  ['acquisitionDate', t('Date d’acquisition'), 'date'],
  ['commissionedOn', t('Date de mise en service'), 'date'],
  ['warrantyUntil', t('Fin de garantie'), 'date'],
] as const;

export function EquipmentWorkspace({
  onOpenRecord,
}: {
  onOpenRecord?: (id: number) => void;
} = {}) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    initializeIdentity()
      .then((value) => {
        if (active) setAuthenticated(value);
      })
      .catch(() => {
        if (active)
          setError(
            t(
              'Connexion indisponible. Réessayez dans quelques instants puis rechargez la page.',
            ),
          );
      });
    return () => {
      active = false;
    };
  }, []);
  function signIn() {
    void login().catch(() =>
      setError(t('Impossible de démarrer la connexion.')),
    );
  }
  return (
    <section
      className="work-area live-equipment"
      aria-label={t('Registre connecté')}
    >
      {error && <p role="alert">{error}</p>}
      {authenticated === null && !error && (
        <p role="status">{t('Vérification de la connexion…')}</p>
      )}
      {authenticated === false && (
        <div className="auth-gate">
          <span className="auth-icon" aria-hidden="true">
            <Icon name="shield" />
          </span>
          <h3>{t('Connexion requise')}</h3>
          <p>
            {t(
              'Connectez-vous pour consulter le registre. Vous ne verrez que les équipements de votre pôle et de votre rôle.',
            )}
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={signIn}
          >
            {t('Se connecter')}
          </button>
        </div>
      )}{' '}
      {authenticated && (
        <Register userRoles={roles()} onOpenRecord={onOpenRecord} />
      )}
      <p className="demo-link">
        <a href="/?module=equipment&demo=true">
          {t('Voir uniquement les exemples fictifs')}
        </a>
      </p>
    </section>
  );
}

export function Register({
  userRoles,
  onOpenRecord,
}: {
  userRoles: string[];
  onOpenRecord?: (id: number) => void;
}) {
  const director = userRoles.includes('DIRECTEUR');
  const canWrite = director || userRoles.includes('RESPONSABLE_POLE');
  const [catalogs, setCatalogs] = useState<{
    poles: Reference[];
    types: Reference[];
  }>({ poles: [], types: [] });
  const [filters, setFilters] = useState(() =>
    readRegisterQuery(window.location.search),
  );
  const [draft, setDraft] = useState(filters);
  const [result, setResult] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<{
    item?: Equipment;
    key: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  function refresh() {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }
  function search(next: typeof filters) {
    const url = registerUrl(next);
    if (url.href !== window.location.href)
      window.history.pushState({}, '', url);
    setLoading(true);
    setError('');
    setDraft(next);
    setFilters(next);
  }

  useEffect(() => {
    function restore() {
      const next = readRegisterQuery(window.location.search);
      setFilters(next);
      setDraft(next);
      setLoading(true);
      setError('');
      setEditor(null);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    const query = new URLSearchParams({
      ...filters,
      archived: String(filters.archived),
      page: String(filters.page),
      size: String(filters.size),
    });
    Promise.all([
      api<Page>('equipments?' + query, { signal: abort.signal }),
      references('poles', abort.signal),
      references('types', abort.signal),
    ])
      .then(([page, poles, types]) => {
        if (!abort.signal.aborted) {
          setResult(page);
          setCatalogs({ poles, types });
        }
      })
      .catch((reason: unknown) => {
        if (!abort.signal.aborted) {
          setResult(null);
          setError(
            reason instanceof Error
              ? reason.message
              : t('Chargement impossible.'),
          );
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [filters, revision]);

  async function edit(id: number) {
    setError('');
    setBusy(true);
    try {
      setEditor({
        item: await api<Equipment>(`equipments/${id}`),
        key: crypto.randomUUID(),
      });
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function archive(item: Equipment) {
    if (
      !window.confirm(
        `Archiver définitivement la fiche ${item.code} ? Elle restera consultable dans les archives.`,
      )
    )
      return;
    setError('');
    setBusy(true);
    try {
      await api(`equipments/${item.id}`, {
        method: 'DELETE',
        headers: { 'If-Match': `"${item.version}"` },
      });
      setNotice(t('Équipement archivé.'));
      refresh();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="register-overview" aria-label={t('Vue du registre')}>
        <div>
          <span className="overview-icon">
            <Icon name="equipment" />
          </span>
          <span>
            <small>{t('Équipements filtrés')}</small>
            <strong>{loading || !result ? '—' : result.total}</strong>
          </span>
        </div>
        <div>
          <span className="overview-icon">
            <Icon name="stock" />
          </span>
          <span>
            <small>{t('Pôles accessibles')}</small>
            <strong>{loading ? '—' : catalogs.poles.length}</strong>
          </span>
        </div>
        <div>
          <span className="overview-icon">
            <Icon name="shield" />
          </span>
          <span>
            <small>{t('Votre accès au registre')}</small>
            <strong className="access-level">
              {director
                ? t('Direction')
                : canWrite
                  ? t('Responsable de pôle')
                  : t('Lecture seule')}
            </strong>
          </span>
        </div>
      </div>
      <form
        className="equipment-filters"
        onSubmit={(event) => {
          event.preventDefault();
          search({
            ...draft,
            page: 1,
          });
        }}
      >
        <label>
          {t('Nom ou code')}
          <input
            name="q"
            maxLength={150}
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </label>
        <label>
          {t('Pôle')}
          <select
            name="pole"
            value={draft.pole}
            onChange={(event) =>
              setDraft({ ...draft, pole: event.target.value })
            }
          >
            <option value="">{t('Tous les pôles autorisés')}</option>
            {draft.pole &&
              !catalogs.poles.some((entry) => entry.code === draft.pole) && (
                <option value={draft.pole}>
                  {draft.pole} {t('(non disponible)')}
                </option>
              )}
            {catalogs.poles.map((entry) => (
              <option key={entry.id} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Type')}
          <select
            name="type"
            value={draft.type}
            onChange={(event) =>
              setDraft({ ...draft, type: event.target.value })
            }
          >
            <option value="">{t('Tous les types')}</option>
            {draft.type &&
              !catalogs.types.some((entry) => entry.code === draft.type) && (
                <option value={draft.type}>
                  {draft.type} {t('(non disponible)')}
                </option>
              )}
            {catalogs.types.map((entry) => (
              <option key={entry.id} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('État')}
          <select
            name="status"
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value })
            }
          >
            <option value="">{t('Tous les états')}</option>
            {draft.status &&
              !states.some((state) => state === draft.status) && (
                <option value={draft.status}>
                  {draft.status} {t('(inconnu)')}
                </option>
              )}
            {states.map((state) => (
              <option key={state} value={state}>
                {labels[state]}
              </option>
            ))}
          </select>
        </label>
        {director && (
          <label>
            <input
              type="checkbox"
              name="archived"
              checked={draft.archived}
              onChange={(event) =>
                setDraft({ ...draft, archived: event.target.checked })
              }
            />{' '}
            {t('Archives uniquement')}
          </label>
        )}
        <label>
          {t('Résultats par page')}
          <select
            name="size"
            value={draft.size}
            onChange={(event) =>
              setDraft({ ...draft, size: Number(event.target.value) })
            }
          >
            {[2, 10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={loading}>
          {t('Rechercher')}
        </button>
      </form>
      <div className="equipment-actions register-actions">
        <button type="button" onClick={refresh} disabled={loading}>
          {t('Actualiser')}
        </button>
        {canWrite && (
          <button
            type="button"
            onClick={() => setEditor({ key: crypto.randomUUID() })}
          >
            <span aria-hidden="true">＋</span> {t('Créer un équipement')}
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">{t('Chargement des équipements…')}</p>}
      {!loading && result && (
        <>
          <p>
            {t('{total} équipement(s) — page {page}', {
              total: result.total,
              page: result.page,
            })}
          </p>
          <div className="table-scroll">
            <table>
              <caption>{t('Équipements accessibles à votre compte')}</caption>
              <thead>
                <tr>
                  <th>{t('Code')}</th>
                  <th>{t('Nom')}</th>
                  <th>{t('Pôle')}</th>
                  <th>{t('État')}</th>
                  <th>{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="equipment-code">{item.code}</span>
                    </td>
                    <td>
                      <strong className="equipment-name">{item.name}</strong>
                    </td>
                    <td>
                      <span className="pole-tag">{item.pole}</span>
                    </td>
                    <td>
                      <span
                        className={`state-badge state-${item.state.toLowerCase()}`}
                      >
                        {labels[item.state]}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          void edit(item.id);
                        }}
                      >
                        {t('Ouvrir')} {item.code}
                      </button>
                      {onOpenRecord && (
                        <button
                          type="button"
                          onClick={() => onOpenRecord(item.id)}
                        >
                          {t('Fiche de vie')} {item.code}
                        </button>
                      )}
                      {director &&
                        !item.archived &&
                        item.state === 'REFORME' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              void archive(item);
                            }}
                          >
                            {t('Archiver')} {item.code}
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.total === 0 && (
            <p>{t('Aucun équipement pour ces filtres.')}</p>
          )}
          <div className="equipment-actions">
            <button
              type="button"
              disabled={result.page <= 1}
              onClick={() => search({ ...filters, page: result.page - 1 })}
            >
              {t('Précédent')}
            </button>
            <button
              type="button"
              disabled={result.page * result.size >= result.total}
              onClick={() => search({ ...filters, page: result.page + 1 })}
            >
              {t('Suivant')}
            </button>
          </div>
        </>
      )}
      {editor && (
        <EquipmentForm
          key={editor.key}
          item={editor.item}
          requestKey={editor.key}
          catalogs={catalogs}
          writable={canWrite && !editor.item?.archived}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setNotice(t('Fiche enregistrée dans PostgreSQL.'));
            refresh();
          }}
        />
      )}
      {director && <ReferenceForm onSaved={refresh} />}
    </>
  );
}

function EquipmentForm({
  item,
  requestKey,
  catalogs,
  writable,
  onClose,
  onSaved,
}: {
  item?: Equipment;
  requestKey: string;
  catalogs: { poles: Reference[]; types: Reference[] };
  writable: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<EquipmentInput>(() => equipmentInput(item));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Preserve the key only while retrying the same payload after a network error.
  const [key, setKey] = useState(requestKey);
  function update(patch: Partial<EquipmentInput>) {
    setForm({ ...form, ...patch });
    setKey(crypto.randomUUID());
  }
  return (
    <form
      className="equipment-editor"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        void api(item ? `equipments/${item.id}` : 'equipments', {
          method: item ? 'PUT' : 'POST',
          body: JSON.stringify(form),
          headers: item
            ? { 'If-Match': `"${item.version}"` }
            : { 'Idempotency-Key': key },
        })
          .then(onSaved)
          .catch((reason: Error) => setError(reason.message))
          .finally(() => setBusy(false));
      }}
    >
      <h3>
        {item ? t('Fiche {code}', { code: item.code }) : t('Nouvel équipement')}
      </h3>
      {item && (
        <p>
          {t('Version')} {item.version} —{' '}
          {item.archived ? t('Archivé') : t('Actif')}
        </p>
      )}
      <fieldset disabled={!writable || busy}>
        <legend>{t('Informations de l’équipement')}</legend>
        <label>
          {t('Nom')}
          <input
            required
            maxLength={150}
            value={form.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </label>
        <label>
          {t('Pôle de la fiche')}
          <select
            required
            disabled={!!item}
            value={form.pole}
            onChange={(event) => update({ pole: event.target.value })}
          >
            <option value="">{t('Choisir un pôle')}</option>
            {catalogs.poles.map((entry) => (
              <option key={entry.id} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Type de la fiche')}
          <select
            required
            disabled={!!item}
            value={form.type}
            onChange={(event) => update({ type: event.target.value })}
          >
            <option value="">{t('Choisir un type')}</option>
            {catalogs.types.map((entry) => (
              <option key={entry.id} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('État de la fiche')}
          <select
            value={form.status}
            onChange={(event) =>
              update({ status: event.target.value as EquipmentInput['status'] })
            }
          >
            {states.map((state) => (
              <option key={state} value={state}>
                {labels[state]}
              </option>
            ))}
          </select>
        </label>
        {optionalFields.map(([name, label, type]) => (
          <label key={name}>
            {label}
            <input
              type={type}
              maxLength={
                ['manufacturer', 'model', 'serialNumber'].includes(name)
                  ? 120
                  : 255
              }
              value={form[name] ?? ''}
              onChange={(event) =>
                update({ [name]: event.target.value || null })
              }
            />
          </label>
        ))}
        <label>
          {t('Prix d’achat (vide si masqué)')}
          <input
            type="number"
            min="0"
            max="9999999999.99"
            step="0.01"
            value={form.purchasePrice ?? ''}
            onChange={(event) =>
              update({
                purchasePrice:
                  event.target.value === '' ? null : Number(event.target.value),
              })
            }
          />
        </label>
      </fieldset>
      <p>
        {t(
          'Le code, le pôle et le type restent fixes après création. Pour réformer : passer d’abord par « Hors service ».',
        )}
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="equipment-actions">
        {writable && (
          <button disabled={busy} type="submit">
            {t('Enregistrer')}
          </button>
        )}
        <button type="button" disabled={busy} onClick={onClose}>
          {t('Fermer la fiche')}
        </button>
      </div>
    </form>
  );
}

function ReferenceForm({ onSaved }: { onSaved: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <details>
      <summary>{t('Administrer les pôles et types (Direction)')}</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          setBusy(true);
          setMessage('');
          void api(`equipment-references/${String(data.get('catalog'))}`, {
            method: 'POST',
            body: JSON.stringify({
              code: data.get('code'),
              name: data.get('name'),
            }),
          })
            .then(() => {
              setMessage(t('Référentiel créé.'));
              form.reset();
              onSaved();
            })
            .catch((reason: Error) => setMessage(reason.message))
            .finally(() => setBusy(false));
        }}
      >
        <label>
          {t('Catalogue')}
          <select name="catalog">
            <option value="poles">{t('Pôles')}</option>
            <option value="types">{t('Types')}</option>
          </select>
        </label>
        <label>
          {t('Code du référentiel')}
          <input name="code" required pattern="[A-Z0-9]{1,10}" maxLength={10} />
        </label>
        <label>
          {t('Nom du référentiel')}
          <input name="name" required maxLength={120} />
        </label>
        <button disabled={busy} type="submit">
          {t('Ajouter au référentiel')}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
