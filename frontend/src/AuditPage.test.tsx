import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditPage } from './AuditPage';
import { api } from './gateway';

vi.mock('./gateway', async (original) => ({
  ...(await original<typeof import('./gateway')>()),
  api: vi.fn(),
}));
vi.mock('./auth', () => ({ subject: () => null, roles: () => ['DIRECTEUR'] }));

const entry = {
  id: 9,
  service: 'equipment',
  entityType: 'Equipment',
  entityId: 47,
  action: 'CREATE',
  actor: '8d704ab4-ccbf-41c6-bdae-48f64ba954d9',
  occurredAt: '2026-12-07T21:25:00Z',
  before: null,
  after: { code: 'CAC-CHIM-HPLC-047' },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api).mockResolvedValue({
    items: [entry, { ...entry, id: 10, action: 'TRANSITION_X' }],
    total: 2,
    page: 1,
    size: 20,
    snapshot: 10,
  });
});

describe('AuditPage', () => {
  it('shows readable services, actions, resources and people', async () => {
    render(<AuditPage />);
    expect(await screen.findByText('Création')).toBeInTheDocument();
    // An unknown action code is shown as recorded, never hidden.
    expect(screen.getByText('TRANSITION_X')).toBeInTheDocument();
    expect(screen.getAllByText('Équipement #47')).toHaveLength(2);
    expect(screen.getAllByText('Compte 8d704ab4')).toHaveLength(2);
    expect(
      screen.getByRole('option', { name: 'Étalonnages et qualité' }),
    ).toHaveValue('calibration');
    expect(api).toHaveBeenCalledWith(
      expect.stringMatching(/^audit\/equipment\?page=1&size=20/),
      expect.anything(),
    );
  });

  it('reads another service and shows the change detail', async () => {
    render(<AuditPage />);
    fireEvent.change(await screen.findByLabelText('Service'), {
      target: { value: 'document' },
    });
    await waitFor(() =>
      expect(api).toHaveBeenLastCalledWith(
        expect.stringMatching(/^audit\/document\?/),
        expect.anything(),
      ),
    );
    fireEvent.click(
      (await screen.findAllByRole('button', { name: 'Avant / après' }))[0],
    );
    expect(screen.getByText(/CAC-CHIM-HPLC-047/)).toBeInTheDocument();
  });
});
