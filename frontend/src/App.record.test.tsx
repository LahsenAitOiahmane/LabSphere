import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { Register } from './EquipmentWorkspace';
import { api, equipmentInput, references } from './equipmentApi';

const session = vi.hoisted(() => ({
  current: {
    status: 'authenticated',
    roles: ['DIRECTEUR'],
    profile: { username: 'test', name: 'Compte de test', poles: [] },
    signIn: () => {},
    signOut: () => {},
    retry: () => {},
  },
}));
vi.mock('./useSession', () => ({ useSession: () => session.current }));
vi.mock('./DashboardPage', () => ({
  DashboardPage: () => <h1>Tableau de bord</h1>,
}));
vi.mock('./EquipmentWorkspace', async (original) => ({
  ...(await original<typeof import('./EquipmentWorkspace')>()),
  EquipmentWorkspace: ({
    onOpenRecord,
  }: {
    onOpenRecord?: (id: number) => void;
  }) => (
    <button type="button" onClick={() => onOpenRecord?.(7)}>
      Fiche de vie CAC-TEST-007
    </button>
  ),
}));
vi.mock('./LifeRecordPage', () => ({
  LifeRecordPage: ({
    id,
    demo,
    onBack,
  }: {
    id: number;
    demo: boolean;
    onBack: () => void;
  }) => (
    <section>
      <h1>
        Fiche {id} {demo ? 'démo' : 'réelle'}
      </h1>
      <button type="button" onClick={onBack}>
        Retour au registre
      </button>
    </section>
  ),
}));
vi.mock('./equipmentApi', async (original) => ({
  ...(await original<typeof import('./equipmentApi')>()),
  api: vi.fn(),
  references: vi.fn(),
}));

afterEach(() => window.history.replaceState({}, '', '/'));

describe('life record routing', () => {
  it('opens the record addressed by a scanned QR link', () => {
    window.history.replaceState({}, '', '/?module=equipment&fiche=42');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fiche 42 réelle' }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Fiche de vie · LabSphere');
  });

  it('ignores an invalid record identifier', () => {
    window.history.replaceState({}, '', '/?module=equipment&fiche=abc');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
  });

  it('opens a record from the register, keeps it in the URL and returns', () => {
    window.history.replaceState({}, '', '/?module=equipment');
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Fiche de vie CAC-TEST-007' }),
    );
    expect(new URLSearchParams(window.location.search).get('fiche')).toBe('7');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Fiche 7 réelle',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retour au registre' }));
    expect(new URLSearchParams(window.location.search).has('fiche')).toBe(
      false,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
    window.history.replaceState({}, '', '/?module=equipment&fiche=7');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Fiche 7 réelle',
    );
  });

  it('offers the fictitious record from the demo register and the palette', () => {
    window.history.replaceState({}, '', '/?module=equipment&demo=true');
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Voir une fiche de vie d’exemple' }),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Fiche 1 démo',
    );
    expect(window.location.search).toContain('demo=true');
    fireEvent.click(screen.getByRole('button', { name: 'Retour au registre' }));
    expect(window.location.search).toContain('demo=true');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.click(
      screen.getByText('Exemple fictif — fiche de vie et étiquette QR'),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Fiche 1 démo',
    );
  });
});

describe('register link to the life record', () => {
  it('adds a life-record action per equipment only when a handler exists', async () => {
    const item = {
      ...equipmentInput(),
      id: 3,
      code: 'CAC-CHIM-RAMAN-001',
      name: 'Raman',
      pole: 'CHIM',
      type: 'RAMAN',
      state: 'FONCTIONNEL',
      archived: false,
      version: 1,
      createdAt: '',
      updatedAt: '',
    };
    vi.mocked(references).mockResolvedValue([]);
    vi.mocked(api).mockResolvedValue({
      items: [item],
      page: 1,
      total: 1,
      size: 10,
    });
    const onOpenRecord = vi.fn();
    const { unmount } = render(
      <Register userRoles={['TECHNICIEN']} onOpenRecord={onOpenRecord} />,
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Fiche de vie CAC-CHIM-RAMAN-001',
      }),
    );
    expect(onOpenRecord).toHaveBeenCalledWith(3);
    unmount();
    render(<Register userRoles={['TECHNICIEN']} />);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Ouvrir CAC-CHIM-RAMAN-001' }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('button', { name: /Fiche de vie/ }),
    ).not.toBeInTheDocument();
  });
});
