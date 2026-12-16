import { useCallback, useState, type FormEvent } from 'react';
import {
  Archive,
  Download,
  FileText,
  History,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { roles } from './auth';
import { api, references, type Equipment, type Page } from './equipmentApi';
import {
  addDocumentVersion,
  archiveDocument,
  documentVersions,
  downloadDocument,
  DOCUMENT_CATEGORIES,
  listDocuments,
  uploadDocument,
  type DocumentItem,
  documentFileProblem,
} from './documentApi';
import {
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  ProblemPanel,
  StatusBadge,
  Toolbar,
  formatDate,
  formatNumber,
} from './ui';
import { useResource } from './useResource';
import { t } from './i18n';

const categoryNames: Record<string, string> = {
  CERTIFICAT: t('Certificat'),
  MANUEL: t('Manuel'),
  FACTURE: t('Facture'),
  FDS: t('Fiche de sécurité'),
  RAPPORT: t('Rapport'),
  AUTRE: t('Autre'),
};
export function DocumentsWorkspace() {
  const [q, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [uploadCategory, setUploadCategory] = useState('CERTIFICAT');
  const [pole, setPole] = useState('');
  const [equipment, setEquipment] = useState('');
  const [equipmentQuery, setEquipmentQuery] = useState('');
  const [selected, setSelected] = useState<DocumentItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [uploadKey, setUploadKey] = useState(() => crypto.randomUUID());
  const canWrite = roles().some((r) =>
    ['DIRECTEUR', 'QUALITE', 'RESPONSABLE_POLE', 'TECHNICIEN'].includes(r),
  );
  const load = useCallback(
    (signal: AbortSignal) =>
      listDocuments({ q, category, archived, page }, signal),
    [q, category, archived, page],
  );
  const listing = useResource(
    JSON.stringify({ q, category, archived, page }),
    load,
  );
  const loadPoles = useCallback(
    (signal: AbortSignal) => references('poles', signal),
    [],
  );
  const poles = useResource('document-poles', loadPoles);
  const loadEquipment = useCallback(
    (signal: AbortSignal) =>
      api<Page>(
        'equipments?size=20&page=1&archived=false&q=' +
          encodeURIComponent(equipmentQuery),
        { signal },
      ),
    [equipmentQuery],
  );
  const equipmentList = useResource(equipmentQuery, loadEquipment);
  const loadVersions = useCallback(
    (signal: AbortSignal) =>
      selected ? documentVersions(selected.id, signal) : Promise.resolve([]),
    [selected],
  );
  const versions = useResource(
    String(selected?.id ?? 0) + ':' + String(selected?.revision ?? 0),
    loadVersions,
  );

  async function mutate(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      await action();
      listing.reload();
      versions.reload();
      setNotice(message);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get('file');
    if (!(file instanceof File)) return;
    const problem = documentFileProblem(file);
    if (problem) {
      setNotice('');
      setError(new Error(problem));
      return;
    }
    await mutate(async () => {
      const result = await uploadDocument(
        file,
        {
          category: uploadCategory,
          pole,
          equipmentId: equipment ? Number(equipment) : undefined,
        },
        uploadKey,
      );
      setSelected(result);
      setUploadKey(crypto.randomUUID());
      form.reset();
    }, t('Document enregistré.'));
  }
  async function newVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get('file');
    if (!(file instanceof File) || !selected) return;
    const problem = documentFileProblem(file);
    if (problem) {
      setNotice('');
      setError(new Error(problem));
      return;
    }
    await mutate(
      async () => setSelected(await addDocumentVersion(selected, file)),
      t('Version enregistrée.'),
    );
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · DOCUMENTS')}
        title={t('Documents')}
        icon={FileText}
        description={t(
          'Conserver les versions, certificats et preuves associées aux équipements.',
        )}
        meta={
          <StatusBadge tone="success">{t('Données connectées')}</StatusBadge>
        }
      />
      {(error || listing.error) && (
        <ProblemPanel error={error || listing.error} onRetry={listing.reload} />
      )}
      {notice && (
        <p role="status" className="inline-notice">
          {notice}
        </p>
      )}
      <Toolbar>
        <Field label={t('Recherche')}>
          <input
            value={q}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <Field label={t('Catégorie')}>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t('Toutes les catégories')}</option>
            {DOCUMENT_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {t(categoryNames[value])}
              </option>
            ))}
          </select>
        </Field>
        <label>
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setArchived(e.target.checked);
              setPage(1);
            }}
          />
          {t('Archives')}
        </label>
        <button
          className="button button-secondary"
          disabled={listing.busy}
          onClick={listing.reload}
        >
          <RefreshCw size={16} />
          {t('Actualiser')}
        </button>
      </Toolbar>
      {canWrite && (
        <details className="panel">
          <summary>
            <Upload size={16} />
            {t('Ajouter un document')}
          </summary>
          {poles.error && (
            <ProblemPanel error={poles.error} onRetry={poles.reload} />
          )}
          {equipmentList.error && (
            <ProblemPanel
              error={equipmentList.error}
              onRetry={equipmentList.reload}
            />
          )}
          <form onSubmit={(event) => void upload(event)} className="form-grid">
            <Field label={t('Catégorie')}>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
              >
                {DOCUMENT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {t(categoryNames[value])}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Pôle')}>
              <select
                required
                value={pole}
                onChange={(e) => setPole(e.target.value)}
              >
                <option value="">{t('Choisir un pôle')}</option>
                {poles.data?.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Rechercher un équipement')}>
              <input
                value={equipmentQuery}
                onChange={(e) => setEquipmentQuery(e.target.value)}
              />
            </Field>
            <Field label={t('Équipement')}>
              <select
                value={equipment}
                onChange={(e) => {
                  setEquipment(e.target.value);
                  const found = equipmentList.data?.items.find(
                    (x: Equipment) => x.id === Number(e.target.value),
                  );
                  if (found) setPole(found.pole);
                }}
              >
                <option value="">{t('Aucun équipement associé')}</option>
                {equipmentList.data?.items.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.code} — {entry.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Fichier')}>
              <input
                name="file"
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.txt"
                onChange={() => setUploadKey(crypto.randomUUID())}
              />
            </Field>
            <p>{t('PDF, PNG, JPEG ou texte ; 10 Mio maximum.')}</p>
            <button
              className="button button-primary"
              disabled={busy || !pole}
              type="submit"
            >
              {busy ? t('Enregistrement…') : t('Enregistrer')}
            </button>
          </form>
        </details>
      )}
      {listing.busy ? (
        <p role="status">{t('Chargement…')}</p>
      ) : listing.data && listing.data.items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('Aucun document pour ces filtres')}
          description={t('Ajoutez un document ou modifiez les filtres.')}
        />
      ) : (
        listing.data && (
          <DataTable
            caption={t('Documents enregistrés')}
            head={
              <tr>
                <th>{t('Document')}</th>
                <th>{t('Catégorie')}</th>
                <th>{t('Pôle')}</th>
                <th>{t('Version')}</th>
                <th>{t('Mis à jour')}</th>
                <th>{t('Actions')}</th>
              </tr>
            }
          >
            {listing.data.items.map((entry) => (
              <tr key={entry.id}>
                <td>
                  <strong>{entry.name}</strong>
                  <small className="cell-detail">
                    {formatNumber(entry.size / 1024, 1)} {t('Ko')}
                  </small>
                </td>
                <td>{t(categoryNames[entry.category] ?? entry.category)}</td>
                <td>{entry.pole}</td>
                <td>{entry.version}</td>
                <td>{formatDate(entry.updatedAt)}</td>
                <td>
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() =>
                      void mutate(
                        () => downloadDocument(entry),
                        t('Téléchargement préparé.'),
                      )
                    }
                  >
                    <Download size={14} />
                    {t('Télécharger')}
                  </button>
                  <button
                    className="button button-secondary"
                    onClick={() => setSelected(entry)}
                  >
                    <History size={14} />
                    {t('Versions')}
                  </button>
                  {canWrite && !entry.archived && (
                    <button
                      className="button button-secondary"
                      disabled={busy}
                      onClick={() =>
                        void mutate(
                          () => archiveDocument(entry),
                          t('Document archivé.'),
                        )
                      }
                    >
                      <Archive size={14} />
                      {t('Archiver')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )
      )}
      <Pagination
        page={page}
        size={20}
        total={listing.data?.total ?? 0}
        onPage={setPage}
        busy={listing.busy || busy}
      />
      {selected && (
        <section className="panel" aria-label={t('Historique des versions')}>
          <h2>{selected.name}</h2>
          <button
            className="button button-secondary"
            onClick={() => setSelected(null)}
          >
            {t('Fermer')}
          </button>
          {versions.error && (
            <ProblemPanel error={versions.error} onRetry={versions.reload} />
          )}
          <ol>
            {versions.data?.map((version) => (
              <li key={version.version}>
                <strong>
                  {t('Version')} {version.version}
                </strong>{' '}
                · {formatDate(version.createdAt)} ·{' '}
                <code>{version.sha256}</code>
                <button
                  className="button button-secondary"
                  onClick={() =>
                    void mutate(
                      () =>
                        downloadDocument(
                          { id: selected.id, name: version.name },
                          version.version,
                        ),
                      t('Téléchargement préparé.'),
                    )
                  }
                >
                  {t('Télécharger')}
                </button>
              </li>
            ))}
          </ol>
          {canWrite && !selected.archived && (
            <form onSubmit={(event) => void newVersion(event)}>
              <Field label={t('Nouvelle version')}>
                <input
                  type="file"
                  name="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                />
              </Field>
              <button className="button button-primary" disabled={busy}>
                {t('Ajouter la version')}
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
