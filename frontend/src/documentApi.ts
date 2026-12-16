import { accessToken } from './auth';
import { api, ApiError } from './gateway';

import { t } from './i18n';
export type DocumentItem = {
  id: number;
  name: string;
  category: string;
  pole: string;
  equipmentId: number | null;
  archived: boolean;
  version: number;
  revision: number;
  contentType: string;
  size: number;
  sha256: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
export type DocumentVersion = {
  version: number;
  name: string;
  contentType: string;
  size: number;
  sha256: string;
  uploadedBy: string;
  createdAt: string;
};
export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};
export const DOCUMENT_CATEGORIES = [
  'CERTIFICAT',
  'MANUEL',
  'FACTURE',
  'FDS',
  'RAPPORT',
  'AUTRE',
] as const;
/** Same bounds as document-service (DocumentFile.MAX_BYTES and accepted types). */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const DOCUMENT_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
];

/** Why a file cannot be sent, or null; checked before any upload. */
export function documentFileProblem(
  file: File,
  only: readonly string[] = DOCUMENT_TYPES,
): string | null {
  if (file.size === 0) return t('Le fichier est vide.');
  if (file.size > MAX_DOCUMENT_BYTES)
    return t('Fichier trop volumineux : 10 Mio maximum.');
  if (!only.includes(file.type))
    return only.length === 1
      ? t('Seul un fichier PDF est accepté.')
      : t('Type de fichier non accepté : PDF, PNG, JPEG ou texte.');
  return null;
}

export function listDocuments(
  filters: {
    q?: string;
    category?: string;
    equipmentId?: number;
    archived?: boolean;
    page?: number;
  },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    size: '20',
    page: String(filters.page ?? 1),
  });
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined) query.set(key, String(value));
  return api<Paged<DocumentItem>>('documents?' + query, { signal });
}
export function uploadDocument(
  file: File,
  metadata: {
    category: string;
    pole: string;
    equipmentId?: number;
  },
  idempotencyKey: string,
  signal?: AbortSignal,
) {
  const body = new FormData();
  body.set('file', file);
  body.set('category', metadata.category);
  body.set('pole', metadata.pole);
  if (metadata.equipmentId)
    body.set('equipmentId', String(metadata.equipmentId));
  return api<DocumentItem>('documents', {
    method: 'POST',
    body,
    signal,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}
export function addDocumentVersion(document: DocumentItem, file: File) {
  const body = new FormData();
  body.set('file', file);
  return api<DocumentItem>(`documents/${document.id}/versions`, {
    method: 'POST',
    body,
    headers: { 'If-Match': `"${document.revision}"` },
  });
}
export function archiveDocument(document: DocumentItem) {
  return api<DocumentItem>(`documents/${document.id}/archive`, {
    method: 'POST',
    headers: { 'If-Match': `"${document.revision}"` },
  });
}
export function documentVersions(id: number, signal?: AbortSignal) {
  return api<DocumentVersion[]>(`documents/${id}/versions`, { signal });
}
export async function downloadDocument(
  document: Pick<DocumentItem, 'id' | 'name'>,
  version?: number,
) {
  const token = await accessToken();
  const response = await fetch(
    `/api/v1/documents/${document.id}/content${version ? '?version=' + version : ''}`,
    {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
    },
  );
  if (!response.ok)
    throw new ApiError(t('Téléchargement impossible.'), {
      status: response.status,
    });
  const buffer = await response.arrayBuffer();
  const expected = response.headers.get('X-Content-SHA256');
  if (!expected || !/^[0-9a-f]{64}$/.test(expected))
    throw new Error(t('Preuve d’intégrité absente.'));
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)),
  )
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  if (actual !== expected)
    throw new Error(t('Intégrité du fichier non vérifiée.'));
  const blob = new Blob([buffer], {
    type: response.headers.get('Content-Type') ?? 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const link = globalThis.document.createElement('a');
  link.href = url;
  link.download = document.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
