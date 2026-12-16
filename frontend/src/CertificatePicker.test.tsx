import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CertificatePicker } from './CertificatePicker';
import { listDocuments, uploadDocument } from './documentApi';

vi.mock('./documentApi', async (original) => ({
  ...(await original<typeof import('./documentApi')>()),
  listDocuments: vi.fn(),
  uploadDocument: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listDocuments).mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    size: 20,
  });
});

function choose(name: string, size: number, type: string) {
  const input = screen.getByLabelText('Téléverser un certificat PDF');
  fireEvent.change(input, {
    target: { files: [new File([new Uint8Array(size)], name, { type })] },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Ajouter le certificat' }),
  );
}

describe('CertificatePicker', () => {
  it('never sends an oversized or non-PDF certificate', async () => {
    render(
      <CertificatePicker
        equipmentId={4}
        pole="CHIM"
        value=""
        onChange={vi.fn()}
      />,
    );
    choose('scan.pdf', 10 * 1024 * 1024 + 1, 'application/pdf');
    expect(
      await screen.findByText('Fichier trop volumineux : 10 Mio maximum.'),
    ).toBeInTheDocument();
    choose('photo.png', 100, 'image/png');
    expect(
      await screen.findByText('Seul un fichier PDF est accepté.'),
    ).toBeInTheDocument();
    expect(uploadDocument).not.toHaveBeenCalled();
  });

  it('uploads a valid PDF and selects it', async () => {
    const onChange = vi.fn();
    vi.mocked(uploadDocument).mockResolvedValue({ id: 51 } as never);
    render(
      <CertificatePicker
        equipmentId={4}
        pole="CHIM"
        value=""
        onChange={onChange}
      />,
    );
    choose('certificat.pdf', 100, 'application/pdf');
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('51'));
    expect(uploadDocument).toHaveBeenCalledWith(
      expect.any(File),
      { category: 'CERTIFICAT', equipmentId: 4, pole: 'CHIM' },
      expect.any(String),
    );
  });
});
