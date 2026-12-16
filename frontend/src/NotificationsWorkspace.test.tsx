import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsWorkspace } from './NotificationsWorkspace';
import {
  acknowledgeAlert,
  digestPreference,
  listAlerts,
  notificationPreferences,
  updateDigestPreference,
  updateNotificationPreferences,
  type Alert,
} from './notificationApi';

let currentRoles = ['TECHNICIEN'];
vi.mock('./auth', () => ({ roles: () => currentRoles, subject: () => null }));
vi.mock('./notificationApi', () => ({
  acknowledgeAlert: vi.fn(),
  digestPreference: vi.fn(),
  listAlerts: vi.fn(),
  notificationPreferences: vi.fn(),
  updateDigestPreference: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}));

const alert = (overrides: Partial<Alert> = {}): Alert => ({
  id: 7,
  type: 'NON_CONFORMITE',
  level: 'ROUGE',
  pole: 'CHIM',
  entityType: 'NonConformity',
  entityId: 3,
  message: 'Non-conformité majeure ouverte : NC-2026-001 (équipement 4).',
  status: 'OUVERTE',
  acknowledgedBy: null,
  acknowledgedAt: null,
  version: 0,
  createdAt: '2026-12-01T10:00:00Z',
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  currentRoles = ['TECHNICIEN'];
  vi.mocked(listAlerts).mockResolvedValue({
    items: [alert()],
    total: 1,
    page: 1,
    size: 20,
  });
  vi.mocked(notificationPreferences).mockResolvedValue({
    email: true,
    address: 'tech@lab.example',
  });
  vi.mocked(digestPreference).mockResolvedValue({ weeklyDigest: true });
  vi.mocked(updateDigestPreference).mockResolvedValue({ weeklyDigest: false });
  vi.mocked(updateNotificationPreferences).mockResolvedValue({
    email: false,
    address: 'tech@lab.example',
  });
  vi.mocked(acknowledgeAlert).mockResolvedValue(alert({ status: 'ACQUITTEE' }));
});

describe('NotificationsWorkspace', () => {
  it('shows each alert with a readable type and the server message', async () => {
    render(<NotificationsWorkspace />);
    const item = (await screen.findByText(/NC-2026-001/)).closest('li')!;
    expect(within(item).getByText('Non-conformité')).toBeInTheDocument();
    expect(within(item).getByText(/NC-2026-001/)).toHaveAttribute('lang', 'fr');
    expect(within(item).getByText(/CHIM/)).toBeInTheDocument();
  });

  it('turns the weekly digest off once e-mail alerts are enabled', async () => {
    render(<NotificationsWorkspace />);
    const digest = await screen.findByRole('checkbox', {
      name: 'Recevoir le résumé hebdomadaire des échéances',
    });
    await waitFor(() => expect(digest).toBeEnabled());
    expect(digest).toBeChecked();
    expect(
      screen.getByText(
        'Un résumé par semaine, avec les alertes de la semaine précédente.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(digest);
    await waitFor(() =>
      expect(updateDigestPreference).toHaveBeenCalledWith(false),
    );
    await waitFor(() => expect(digestPreference).toHaveBeenCalledTimes(2));
  });

  it('keeps the weekly digest disabled without e-mail alerts', async () => {
    vi.mocked(notificationPreferences).mockResolvedValue({
      email: false,
      address: null,
    });
    render(<NotificationsWorkspace />);
    expect(
      await screen.findByText(
        'Disponible après activation des alertes par e-mail.',
      ),
    ).toBeInTheDocument();
    const digest = screen.getByRole('checkbox', {
      name: 'Recevoir le résumé hebdomadaire des échéances',
    });
    expect(digest).toBeDisabled();
    expect(digest).not.toBeChecked();
    expect(
      screen.getByText(
        'Une adresse vérifiée dans votre compte est nécessaire.',
      ),
    ).toBeInTheDocument();
  });

  it('lets the pole manager acknowledge an open alert', async () => {
    currentRoles = ['RESPONSABLE_POLE'];
    render(<NotificationsWorkspace />);
    fireEvent.click(await screen.findByRole('button', { name: /Acquitter/ }));
    await waitFor(() => expect(acknowledgeAlert).toHaveBeenCalledWith(alert()));
  });

  it('hides acknowledgement from technicians and simple users', async () => {
    for (const role of ['TECHNICIEN', 'UTILISATEUR']) {
      currentRoles = [role];
      const { unmount } = render(<NotificationsWorkspace />);
      await screen.findByText(/NC-2026-001/);
      expect(
        screen.queryByRole('button', { name: /Acquitter/ }),
      ).not.toBeInTheDocument();
      unmount();
    }
  });
});
