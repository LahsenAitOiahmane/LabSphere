import { useCallback, useState } from 'react';
import {
  documentFileProblem,
  listDocuments,
  uploadDocument,
} from './documentApi';
import { allPages } from './pagination';
import { useResource } from './useResource';
import { Field, ProblemPanel } from './ui';
import { t } from './i18n';

/** Only documents actually linked to this equipment can be selected; the API checks again. */
export function CertificatePicker({
  equipmentId,
  pole,
  value,
  onChange,
}: {
  equipmentId: number;
  pole: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const load = useCallback(
    (signal: AbortSignal) =>
      allPages(
        (page) =>
          listDocuments({ equipmentId, category: 'CERTIFICAT', page }, signal),
        signal,
      ),
    [equipmentId],
  );
  const documents = useResource(String(equipmentId), load);
  async function upload() {
    if (!file) return;
    const problem = documentFileProblem(file, ['application/pdf']);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await uploadDocument(
        file,
        { category: 'CERTIFICAT', equipmentId, pole },
        key,
      );
      onChange(String(result.id));
      documents.reload();
      setKey(crypto.randomUUID());
      setFile(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      {(error || documents.error) && (
        <ProblemPanel
          error={error || documents.error}
          onRetry={documents.reload}
        />
      )}
      <Field label={t('Certificat PDF')}>
        <select
          required
          value={value}
          disabled={busy || documents.busy}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{t('Choisir un certificat enregistré')}</option>
          {documents.data?.items
            .filter((d) => d.contentType === 'application/pdf')
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {t('Version')} {d.version}
              </option>
            ))}
        </select>
      </Field>
      <Field label={t('Téléverser un certificat PDF')}>
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setKey(crypto.randomUUID());
          }}
        />
      </Field>
      <button
        type="button"
        className="button button-secondary"
        disabled={busy || !file}
        onClick={() => void upload()}
      >
        {busy ? t('Enregistrement…') : t('Ajouter le certificat')}
      </button>
    </section>
  );
}
