import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './gateway';
import { StockPage } from './StockPage';
import {
  adjustStock,
  consumeStock,
  expiringLots,
  getProduct,
  listProducts,
  productLots,
  productMovements,
  receiveStock,
  type Lot,
  type Movement,
  type Page,
  type Product,
} from './stockApi';

vi.mock('./AuthGate', () => ({
  AuthGate: ({ children }: { children: (roles: string[]) => unknown }) =>
    children(['DIRECTEUR']),
}));

vi.mock('./stockApi', () => ({
  listProducts: vi.fn(),
  getProduct: vi.fn(),
  productLots: vi.fn(),
  productMovements: vi.fn(),
  expiringLots: vi.fn(),
  receiveStock: vi.fn(),
  consumeStock: vi.fn(),
  adjustStock: vi.fn(),
}));

const product: Product = {
  id: 2,
  reference: 'CHIM-ACN-001',
  name: 'Acétonitrile HPLC',
  type: 'CHIMIQUE',
  unit: 'L',
  manufacturerReference: 'ACN-99',
  location: 'Armoire A1',
  minimumStock: 2,
  currentStock: 1.5,
  level: 'FAIBLE',
  chemical: {
    formula: 'CH3CN',
    casNumber: '75-05-8',
    hazardPictograms: 'GHS02,GHS07',
    storageClass: 'Inflammable',
    incompatibilities: 'Oxydants forts',
    safetyDataSheetId: 12,
  },
  active: true,
  version: 4,
  createdAt: '2026-01-02T10:00:00',
  updatedAt: '2026-11-01T10:00:00',
};

const lot: Lot = {
  id: 7,
  productId: 2,
  lotNumber: 'LOT-2026-07',
  receivedOn: '2026-10-01',
  expiresOn: '2026-12-01',
  initialQuantity: 2,
  available: 1.5,
  location: 'Armoire A1',
};

const movement: Movement = {
  id: 15,
  productId: 2,
  lotId: 7,
  type: 'ENTREE',
  quantity: 2,
  balanceAfter: 2,
  reason: 'Réception initiale',
  interventionId: null,
  actor: 'tech-1',
  at: '2026-10-01T09:00:00',
};

function page<T>(items: T[], total = items.length): Page<T> {
  return { items, total, page: 1, size: 20 };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listProducts).mockResolvedValue(page([product]));
  vi.mocked(expiringLots).mockResolvedValue([lot]);
  vi.mocked(getProduct).mockResolvedValue(product);
  vi.mocked(productLots).mockResolvedValue([lot]);
  vi.mocked(productMovements).mockResolvedValue(
    page([
      movement,
      {
        ...movement,
        id: 16,
        type: 'SORTIE',
        quantity: -1,
        balanceAfter: 1,
        reason: 'Pièce utilisée',
        interventionId: 42,
      },
    ]),
  );
  vi.mocked(receiveStock).mockResolvedValue({
    product,
    movements: [movement],
    applied: true,
  });
  vi.mocked(consumeStock).mockResolvedValue({
    product,
    movements: [movement],
    applied: true,
  });
  vi.mocked(adjustStock).mockResolvedValue({
    product,
    movements: [movement],
    applied: false,
  });
});

describe('StockPage', () => {
  it('shows the loading skeleton then the connected catalogue', async () => {
    let resolve!: (value: Page<Product>) => void;
    vi.mocked(listProducts).mockReturnValue(
      new Promise((res) => {
        resolve = res;
      }),
    );
    render(<StockPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement des produits',
    );
    resolve(page([product]));
    expect(await screen.findByText('Acétonitrile HPLC')).toBeInTheDocument();
    expect(screen.getByText('CAS 75-05-8')).toBeInTheDocument();
    expect(screen.getByText('Faible')).toBeInTheDocument();
  });

  it('explains empty results and lets the user reset filters', async () => {
    vi.mocked(listProducts).mockResolvedValue(page([], 0));
    render(<StockPage />);
    expect(
      await screen.findByRole('heading', {
        name: 'Aucun produit pour ces filtres',
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    );
    expect(listProducts).toHaveBeenCalled();
  });

  it('renders permission errors without product data', async () => {
    vi.mocked(listProducts).mockRejectedValue(
      new ApiError('Stock interdit', { status: 403 }),
    );
    render(<StockPage />);
    expect(
      await screen.findByRole('heading', { name: 'Accès non autorisé' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Stock interdit')).toBeInTheDocument();
    expect(screen.queryByText('Acétonitrile HPLC')).not.toBeInTheDocument();
  });

  it('opens the product drawer, switches to the ledger and receives a lot', async () => {
    render(<StockPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CHIM-ACN-001' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'Acétonitrile HPLC' }),
    ).toBeInTheDocument();
    expect(screen.getByText('LOT-2026-07')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /^Mouvements/ }));
    expect(screen.getByText('Réception initiale')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
    // A part used by an intervention shows which intervention consumed it.
    expect(screen.getByText('n° 42')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Réceptionner un lot/ }),
    );
    fireEvent.change(screen.getByLabelText('Numéro de lot'), {
      target: { value: 'LOT-2026-08' },
    });
    fireEvent.change(screen.getByLabelText('Quantité (L)'), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Réceptionner' }));
    await waitFor(() =>
      expect(receiveStock).toHaveBeenCalledWith(
        2,
        expect.objectContaining({ lotNumber: 'LOT-2026-08', quantity: 3 }),
      ),
    );
    expect(await screen.findByText('Lot réceptionné.')).toBeInTheDocument();
  });

  it('lists lots approaching expiry in the dedicated tab', async () => {
    render(<StockPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Lots à échéance' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Lots à échéance sous 30 jours',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('LOT-2026-07')).toBeInTheDocument();
  });

  it('applies catalogue filters and paginates products', async () => {
    vi.mocked(listProducts).mockResolvedValue(page([product], 45));
    render(<StockPage />);
    await screen.findByText('Acétonitrile HPLC');

    fireEvent.change(screen.getByLabelText('Recherche'), {
      target: { value: 'acé' },
    });
    fireEvent.change(screen.getByLabelText('Type'), {
      target: { value: 'CHIMIQUE' },
    });
    fireEvent.click(screen.getByLabelText('Sous le minimum uniquement'));
    fireEvent.change(screen.getByLabelText('Par page'), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          q: 'acé',
          type: 'CHIMIQUE',
          belowMinimum: true,
          size: 10,
          page: 1,
        }),
        expect.anything(),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything(),
      ),
    );
  });

  it('records a consumption linked to an intervention', async () => {
    render(<StockPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CHIM-ACN-001' }),
    );
    await screen.findByRole('dialog', { name: 'Acétonitrile HPLC' });

    fireEvent.click(screen.getByRole('button', { name: 'Consommer' }));
    fireEvent.change(screen.getByLabelText('Quantité (L)'), {
      target: { value: '0.5' },
    });
    fireEvent.change(screen.getByLabelText('Intervention liée (optionnel)'), {
      target: { value: '9' },
    });
    fireEvent.change(screen.getByLabelText('Motif'), {
      target: { value: 'Prélèvement analytique' },
    });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Consommer' }).at(-1)!,
    );

    await waitFor(() =>
      expect(consumeStock).toHaveBeenCalledWith(2, {
        quantity: 0.5,
        reason: 'Prélèvement analytique',
        interventionId: 9,
      }),
    );
    expect(
      await screen.findByText('Consommation enregistrée.'),
    ).toBeInTheDocument();
  });

  it('adjusts a lot and explains idempotent replays', async () => {
    render(<StockPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CHIM-ACN-001' }),
    );
    await screen.findByRole('dialog', { name: 'Acétonitrile HPLC' });

    fireEvent.click(screen.getByRole('button', { name: 'Ajuster un lot' }));
    fireEvent.change(screen.getByLabelText('Lot'), {
      target: { value: '7' },
    });
    fireEvent.change(screen.getByLabelText('Delta signé'), {
      target: { value: '-0.2' },
    });
    fireEvent.change(screen.getByLabelText('Motif'), {
      target: { value: 'Casse de flacon' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajuster' }));

    await waitFor(() =>
      expect(adjustStock).toHaveBeenCalledWith(2, {
        lotId: 7,
        delta: -0.2,
        reason: 'Casse de flacon',
      }),
    );
    expect(await screen.findByText(/Rejeu idempotent/)).toBeInTheDocument();
  });
});
