import { describe, expect, it } from 'vitest';
import { MAX_DOCUMENT_BYTES, documentFileProblem } from './documentApi';

const file = (size: number, type: string) =>
  new File([new Uint8Array(size)], 'proof', { type });

describe('documentFileProblem', () => {
  it('accepts the types and size the document service accepts', () => {
    for (const type of [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'text/plain',
    ])
      expect(documentFileProblem(file(10, type))).toBeNull();
    expect(
      documentFileProblem(file(MAX_DOCUMENT_BYTES, 'application/pdf')),
    ).toBeNull();
  });

  it('refuses empty, oversized and unsupported files before sending them', () => {
    expect(documentFileProblem(file(0, 'application/pdf'))).toBe(
      'Le fichier est vide.',
    );
    expect(
      documentFileProblem(file(MAX_DOCUMENT_BYTES + 1, 'application/pdf')),
    ).toBe('Fichier trop volumineux : 10 Mio maximum.');
    expect(documentFileProblem(file(10, 'application/zip'))).toBe(
      'Type de fichier non accepté : PDF, PNG, JPEG ou texte.',
    );
    expect(
      documentFileProblem(file(10, 'image/png'), ['application/pdf']),
    ).toBe('Seul un fichier PDF est accepté.');
  });
});
