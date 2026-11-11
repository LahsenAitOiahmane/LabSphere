import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './gateway';
import { MaintenancePage } from './MaintenancePage';
import {
  assignIntervention,
  cancelIntervention,
  getIntervention,
  interventionHistory,
  interventionParts,
  listInterventions,
  listPlans,
  rejectIntervention,
  resolveIntervention,
  startIntervention,
  validateIntervention,
  type Intervention,
  type MaintenancePlan,
  type Page,
} from './maintenanceApi';

vi.mock('./AuthGate', () => ({
  AuthGate: ({ children }: { children: (roles: string[]) => unknown }) =>
    children(['DIRECTEUR']),
}));

vi.mock('./maintenanceApi', () => ({
  listInterventions: vi.fn(),
  listPlans: vi.fn(),
  getIntervention: vi.fn(),
  interventionHistory: vi.fn(),
  interventionParts: vi.fn(),
  assignIntervention: vi.fn(),
  startIntervention: vi.fn(),
  resolveIntervention: vi.fn(),
  validateIntervention: vi.fn(),
  rejectIntervention: vi.fn(),
  cancelIntervention: vi.fn(),
}));

const intervention: Intervention = {
  id: 1,
  code: 'INT-2026-001',
  equipmentId: 4,
  equipmentCode: 'RAMAN-01',
  pole: 'CHIM',
  planId: null,
  type: 'CORRECTIVE',
  criticality: 'CRITIQUE',
  status: 'DECLAREE',
  failureAt: '2026-11-09T09:00:00',
  description: 'Signal instable sur le détecteur.',
  declaredBy: 'tech-1',
  technician: null,
  validatedBy: null,
  resolvedBy: null,
  providerId: null,
  actionTaken: null,
  cost: null,
  downtimeHours: null,
  startedAt: null,
  endedAt: null,
  returnedToServiceAt: null,
  version: 2,
  createdAt: '2026-11-09T09:05:00',
  updatedAt: '2026-11-09T09:05:00',
};

const plan: MaintenancePlan = {
  id: 9,
  code: 'PLAN-001',
  equipmentId: 4,
  equipmentCode: 'RAMAN-01',
  pole: 'CHIM',
  label: 'Contrôle trimestriel',
  frequencyDays: 90,
  lastDate: '2026-08-01',
  nextDate: '2026-11-01',
  active: true,
  version: 1,
  createdAt: '2026-08-01T08:00:00',
  updatedAt: '2026-08-01T08:00:00',
};

function page<T>(items: T[], total = items.length): Page<T> {
  return { items, total, page: 1, size: 20 };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listInterventions).mockResolvedValue(page([intervention]));
  vi.mocked(listPlans).mockResolvedValue(page([plan]));
  vi.mocked(getIntervention).mockResolvedValue(intervention);
  vi.mocked(interventionHistory).mockResolvedValue([
    {
      from: null,
      to: 'DECLAREE',
      by: 'tech-1',
      at: '2026-11-09T09:05:00',
      comment: null,
    },
  ]);
  vi.mocked(interventionParts).mockResolvedValue([]);
  vi.mocked(assignIntervention).mockResolvedValue({
    ...intervention,
    status: 'PRISE_EN_CHARGE',
    version: 3,
  });
  vi.mocked(startIntervention).mockResolvedValue({
    ...intervention,
    status: 'EN_COURS',
    version: 4,
  });
  vi.mocked(resolveIntervention).mockResolvedValue({
    ...intervention,
    status: 'RESOLUE',
    version: 5,
  });
  vi.mocked(validateIntervention).mockResolvedValue({
    ...intervention,
    status: 'VALIDEE',
    version: 6,
  });
  vi.mocked(rejectIntervention).mockResolvedValue({
    ...intervention,
    status: 'EN_COURS',
    version: 6,
  });
  vi.mocked(cancelIntervention).mockResolvedValue({
    ...intervention,
    status: 'ANNULEE',
    version: 3,
  });
});

async function openIntervention(status: Intervention['status']) {
  const item = { ...intervention, status };
  vi.mocked(listInterventions).mockResolvedValue(page([item]));
  vi.mocked(getIntervention).mockResolvedValue(item);
  render(<MaintenancePage />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Ouvrir INT-2026-001' }),
  );
  await screen.findByRole('dialog', { name: 'INT-2026-001' });
}

describe('MaintenancePage', () => {
  it('shows a loading skeleton while interventions are fetched', async () => {
    let resolve!: (value: Page<Intervention>) => void;
    vi.mocked(listInterventions).mockReturnValue(
      new Promise((res) => {
        resolve = res;
      }),
    );
    render(<MaintenancePage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement des interventions',
    );
    resolve(page([intervention]));
    expect(await screen.findByText('INT-2026-001')).toBeInTheDocument();
  });

  it('renders the connected register with metrics and pagination', async () => {
    render(<MaintenancePage />);
    expect(await screen.findByText('INT-2026-001')).toBeInTheDocument();
    expect(screen.getByText('RAMAN-01')).toBeInTheDocument();
    expect(screen.getByText('Critique')).toBeInTheDocument();
    expect(screen.getAllByText('Déclarée').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Ouvrir INT-2026-001' }),
    ).toBeInTheDocument();
  });

  it('explains an empty result and lets the user reset filters', async () => {
    vi.mocked(listInterventions).mockResolvedValue(page([], 0));
    render(<MaintenancePage />);
    expect(
      await screen.findByRole('heading', {
        name: 'Aucune intervention pour ces filtres',
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    );
    expect(listInterventions).toHaveBeenCalled();
  });

  it('renders permission errors without leaking data', async () => {
    vi.mocked(listInterventions).mockRejectedValue(
      new ApiError('Pôle interdit', { status: 403, traceId: 'trace-1' }),
    );
    render(<MaintenancePage />);
    expect(
      await screen.findByRole('heading', { name: 'Accès non autorisé' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pôle interdit')).toBeInTheDocument();
    expect(screen.queryByText('INT-2026-001')).not.toBeInTheDocument();
  });

  it('opens a detail drawer and assigns a technician', async () => {
    render(<MaintenancePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir INT-2026-001' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'INT-2026-001' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Signal instable sur le détecteur.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Prendre en charge' }));
    fireEvent.change(
      screen.getByLabelText(/Technicien \(identifiant Keycloak\)/),
      { target: { value: 'tech-2' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Assigner' }));
    await waitFor(() =>
      expect(assignIntervention).toHaveBeenCalledWith(1, 2, 'tech-2', null),
    );
    expect(
      await screen.findByText('Intervention assignée.'),
    ).toBeInTheDocument();
  });

  it('switches to preventive plans', async () => {
    render(<MaintenancePage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Plans préventifs' }),
    );
    expect(await screen.findByText('PLAN-001')).toBeInTheDocument();
    expect(screen.getByText('Contrôle trimestriel')).toBeInTheDocument();
    expect(screen.getByText('Tous les 90 jours')).toBeInTheDocument();
  });

  it('applies intervention filters and paginates the register', async () => {
    vi.mocked(listInterventions).mockResolvedValue({
      ...page([intervention], 45),
    });
    render(<MaintenancePage />);
    await screen.findByText('INT-2026-001');

    fireEvent.change(screen.getByLabelText('Statut'), {
      target: { value: 'EN_COURS' },
    });
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'CHIM' },
    });
    fireEvent.click(screen.getByLabelText('Mes interventions assignées'));
    fireEvent.change(screen.getByLabelText('Par page'), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listInterventions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'EN_COURS',
          pole: 'CHIM',
          mine: true,
          size: 10,
          page: 1,
        }),
        expect.anything(),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() =>
      expect(listInterventions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything(),
      ),
    );
  });

  it('filters preventive plans by pole and due date', async () => {
    render(<MaintenancePage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Plans préventifs' }),
    );
    await screen.findByText('PLAN-001');

    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'CHIM' },
    });
    fireEvent.change(screen.getByLabelText('Échéance'), {
      target: { value: '7' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listPlans).toHaveBeenLastCalledWith(
        expect.objectContaining({ pole: 'CHIM', dueWithinDays: 7, page: 1 }),
        expect.anything(),
      ),
    );
  });

  it('starts an assigned intervention', async () => {
    await openIntervention('PRISE_EN_CHARGE');
    fireEvent.click(
      screen.getByRole('button', { name: 'Démarrer l’intervention' }),
    );
    await waitFor(() => expect(startIntervention).toHaveBeenCalledWith(1, 2));
    expect(
      await screen.findByText('Intervention démarrée.'),
    ).toBeInTheDocument();
  });

  it('resolves an intervention with cost, downtime and consumed parts', async () => {
    await openIntervention('EN_COURS');
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer la résolution' }),
    );
    fireEvent.change(screen.getByLabelText('Action réalisée'), {
      target: { value: 'Remplacement du détecteur' },
    });
    fireEvent.change(screen.getByLabelText('Coût (€)'), {
      target: { value: '120.5' },
    });
    fireEvent.change(screen.getByLabelText('Immobilisation (h)'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Identifiant produit 1'), {
      target: { value: '7' },
    });
    fireEvent.change(screen.getByLabelText('Référence 1'), {
      target: { value: 'LOT-7' },
    });
    fireEvent.change(screen.getByLabelText('Quantité 1'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une pièce' }));
    fireEvent.change(screen.getByLabelText('Identifiant produit 2'), {
      target: { value: '8' },
    });
    fireEvent.change(screen.getByLabelText('Référence 2'), {
      target: { value: 'LOT-8' },
    });
    fireEvent.change(screen.getByLabelText('Quantité 2'), {
      target: { value: '1' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Supprimer la pièce 1' }),
    );
    fireEvent.click(
      screen
        .getAllByRole('button', { name: 'Enregistrer la résolution' })
        .at(-1)!,
    );

    await waitFor(() =>
      expect(resolveIntervention).toHaveBeenCalledWith(1, 2, {
        actionTaken: 'Remplacement du détecteur',
        cost: 120.5,
        downtimeHours: 3,
        parts: [{ productId: 8, reference: 'LOT-8', quantity: 1 }],
      }),
    );
    expect(
      await screen.findByText('Résolution enregistrée.'),
    ).toBeInTheDocument();
  });

  it('validates a resolved intervention and lists consumed parts', async () => {
    vi.mocked(interventionParts).mockResolvedValue([
      {
        productId: 7,
        reference: 'LOT-7',
        quantity: 2,
        eventId: 'event-1',
        createdAt: '2026-11-09T12:00:00',
      },
    ]);
    await openIntervention('RESOLUE');
    expect(screen.getByText('LOT-7')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }));
    await waitFor(() =>
      expect(validateIntervention).toHaveBeenCalledWith(1, 2),
    );
    expect(
      await screen.findByText('Intervention validée.'),
    ).toBeInTheDocument();
  });

  it('rejects a resolution with a mandatory comment', async () => {
    await openIntervention('RESOLUE');
    fireEvent.click(
      screen.getByRole('button', { name: 'Refuser la validation' }),
    );
    fireEvent.change(screen.getByLabelText('Commentaire obligatoire'), {
      target: { value: 'Preuve insuffisante' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    await waitFor(() =>
      expect(rejectIntervention).toHaveBeenCalledWith(
        1,
        2,
        'Preuve insuffisante',
      ),
    );
    expect(await screen.findByText('Validation refusée.')).toBeInTheDocument();
  });

  it('cancels a declaration with a mandatory comment', async () => {
    await openIntervention('DECLAREE');
    fireEvent.click(
      screen.getByRole('button', { name: 'Annuler la déclaration' }),
    );
    fireEvent.change(screen.getByLabelText('Commentaire obligatoire'), {
      target: { value: 'Doublon de déclaration' },
    });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Annuler la déclaration' }).at(-1)!,
    );
    await waitFor(() =>
      expect(cancelIntervention).toHaveBeenCalledWith(
        1,
        2,
        'Doublon de déclaration',
      ),
    );
    expect(await screen.findByText('Déclaration annulée.')).toBeInTheDocument();
  });
});
