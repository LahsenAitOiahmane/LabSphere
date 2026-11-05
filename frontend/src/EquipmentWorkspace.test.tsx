import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { EquipmentWorkspace, Register } from './EquipmentWorkspace';
import {
  api,
  references,
  equipmentInput,
  type Equipment,
} from './equipmentApi';
import { initializeIdentity, login, logout } from './auth';

vi.mock('./auth', () => ({
  initializeIdentity: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  roles: () => ['DIRECTEUR'],
}));
vi.mock('./equipmentApi', async (original) => ({
  ...(await original<typeof import('./equipmentApi')>()),
  api: vi.fn(),
  references: vi.fn(),
}));
const item = {
  ...equipmentInput(),
  id: 1,
  code: 'CAC-CHIM-RAMAN-001',
  name: 'Raman',
  pole: 'CHIM',
  type: 'RAMAN',
  state: 'FONCTIONNEL',
  archived: false,
  version: 3,
  createdAt: '',
  updatedAt: '',
} as Equipment;
const request = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
  vi.mocked(login).mockResolvedValue(undefined);
  vi.mocked(logout).mockResolvedValue(undefined);
  vi.mocked(initializeIdentity).mockResolvedValue(false);
  vi.mocked(references).mockImplementation(async (catalog) => [
    {
      id: 1,
      code: catalog === 'poles' ? 'CHIM' : 'RAMAN',
      name: catalog === 'poles' ? 'Chimie' : 'Raman',
    },
  ]);
  request.mockImplementation(async (path, options) => {
    if (options?.method) return undefined;
    if (path.startsWith('equipments?'))
      return { items: [item], page: 1, total: 1, size: 10 };
    return item;
  });
});

it('restores shared filters, archives and page size after remount and browser back/forward', async () => {
  const shared =
    '/?module=equipment&q=Raman&pole=CHIM&type=RAMAN&status=FONCTIONNEL&archived=true&page=2&size=25';
  window.history.replaceState({}, '', shared);
  request.mockImplementation(async (path) => {
    const query = new URLSearchParams(path.split('?')[1]);
    return {
      items: [item],
      total: 100,
      page: Number(query.get('page')),
      size: Number(query.get('size')),
    };
  });
  const view = render(<Register userRoles={['DIRECTEUR']} />);
  await screen.findByText('100 équipement(s) — page 2');
  expect(screen.getByLabelText('Nom ou code')).toHaveValue('Raman');
  expect(screen.getByLabelText('Pôle', { exact: true })).toHaveValue('CHIM');
  expect(screen.getByLabelText('Type', { exact: true })).toHaveValue('RAMAN');
  expect(screen.getByLabelText('État', { exact: true })).toHaveValue(
    'FONCTIONNEL',
  );
  expect(screen.getByLabelText('Archives uniquement')).toBeChecked();
  expect(screen.getByLabelText('Résultats par page')).toHaveValue('25');
  expect(request).toHaveBeenCalledWith(
    expect.stringContaining('archived=true'),
    expect.anything(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
  await screen.findByText('100 équipement(s) — page 3');
  expect(new URLSearchParams(window.location.search).get('page')).toBe('3');
  view.unmount();
  render(<Register userRoles={['DIRECTEUR']} />);
  await screen.findByText('100 équipement(s) — page 3');
  act(() => window.history.back());
  await screen.findByText('100 équipement(s) — page 2');
  act(() => window.history.forward());
  await screen.findByText('100 équipement(s) — page 3');
  fireEvent.change(screen.getByLabelText('Nom ou code'), {
    target: { value: 'Nouveau' },
  });
  fireEvent.change(screen.getByLabelText('Résultats par page'), {
    target: { value: '10' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
  await screen.findByText('100 équipement(s) — page 1');
  expect(new URLSearchParams(window.location.search).get('q')).toBe('Nouveau');
  expect(new URLSearchParams(window.location.search).get('module')).toBe(
    'equipment',
  );
  act(() => window.history.back());
  await screen.findByText('100 équipement(s) — page 3');
  expect(screen.getByLabelText('Nom ou code')).toHaveValue('Raman');
  expect(screen.getByLabelText('Résultats par page')).toHaveValue('25');
});

it('normalizes invalid pagination and keeps unavailable shared filters visible', async () => {
  window.history.replaceState(
    {},
    '',
    '/?pole=UNKNOWN&type=UNKNOWN&status=UNKNOWN&page=999999999999&size=-1',
  );
  render(<Register userRoles={['DIRECTEUR']} />);
  await loaded();
  expect(screen.getByLabelText('Pôle', { exact: true })).toHaveValue('UNKNOWN');
  expect(screen.getByLabelText('Type', { exact: true })).toHaveValue('UNKNOWN');
  expect(screen.getByLabelText('État', { exact: true })).toHaveValue('UNKNOWN');
  expect(request).toHaveBeenCalledWith(
    expect.stringMatching(/page=1.*size=10/),
    expect.anything(),
  );
  fireEvent.change(screen.getByLabelText('Pôle', { exact: true }), {
    target: { value: 'CHIM' },
  });
  fireEvent.change(screen.getByLabelText('Type', { exact: true }), {
    target: { value: 'RAMAN' },
  });
  fireEvent.change(screen.getByLabelText('État', { exact: true }), {
    target: { value: 'FONCTIONNEL' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining('pole=CHIM&type=RAMAN&status=FONCTIONNEL'),
      expect.anything(),
    ),
  );
});
async function loaded() {
  await screen.findByRole('button', { name: `Ouvrir ${item.code}` });
}

it('shows login, handles identity failures and offers reconnect/logout', async () => {
  const view = render(<EquipmentWorkspace />);
  fireEvent.click(await screen.findByRole('button', { name: 'Se connecter' }));
  expect(login).toHaveBeenCalled();
  vi.mocked(login).mockRejectedValueOnce(new Error());
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
  await screen.findByText('Impossible de démarrer la connexion.');
  view.unmount();
  vi.mocked(initializeIdentity).mockRejectedValueOnce(new Error());
  const failed = render(<EquipmentWorkspace />);
  await screen.findByText(/Connexion Keycloak indisponible/);
  failed.unmount();
  vi.mocked(initializeIdentity).mockResolvedValue(true);
  render(<EquipmentWorkspace />);
  await loaded();
  fireEvent.click(screen.getByRole('button', { name: 'Se reconnecter' }));
  vi.mocked(logout).mockRejectedValueOnce(new Error());
  fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
  await screen.findByText('Déconnexion indisponible. Réessayez.');
});

it('creates an equipment and keeps the same idempotency key for an unchanged retry', async () => {
  render(<Register userRoles={['DIRECTEUR']} />);
  await loaded();
  fireEvent.click(screen.getByRole('button', { name: 'Créer un équipement' }));
  fireEvent.change(screen.getByLabelText('Nom'), {
    target: { value: 'Nouveau' },
  });
  fireEvent.change(screen.getByLabelText('Pôle de la fiche'), {
    target: { value: 'CHIM' },
  });
  fireEvent.change(screen.getByLabelText('Type de la fiche'), {
    target: { value: 'RAMAN' },
  });
  fireEvent.change(screen.getByLabelText('Fabricant'), {
    target: { value: 'Fabricant' },
  });
  fireEvent.change(screen.getByLabelText('Prix d’achat (vide si masqué)'), {
    target: { value: '12.50' },
  });
  request.mockRejectedValueOnce(new Error('Réseau interrompu'));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByText('Réseau interrompu');
  const first = request.mock.calls.find(
    ([, options]) => options?.method === 'POST',
  )!;
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByText('Fiche enregistrée dans PostgreSQL.');
  const second = request.mock.calls.filter(
    ([, options]) => options?.method === 'POST',
  )[1];
  expect(second[1]?.headers).toEqual(first[1]?.headers);
  expect(JSON.parse(String(first[1]?.body))).toMatchObject({
    name: 'Nouveau',
    pole: 'CHIM',
    type: 'RAMAN',
    purchasePrice: 12.5,
  });
});

it('reads a fresh version, preserves immutable identity and submits an If-Match update', async () => {
  render(<Register userRoles={['RESPONSABLE_POLE']} />);
  await loaded();
  fireEvent.click(screen.getByRole('button', { name: `Ouvrir ${item.code}` }));
  await screen.findByText(`Fiche ${item.code}`);
  expect(screen.getByLabelText('Pôle de la fiche')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('État de la fiche'), {
    target: { value: 'HORS_SERVICE' },
  });
  fireEvent.change(screen.getByLabelText('Prix d’achat (vide si masqué)'), {
    target: { value: '' },
  });
  fireEvent.change(screen.getByLabelText('Fabricant'), {
    target: { value: '' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByText('Fiche enregistrée dans PostgreSQL.');
  expect(request).toHaveBeenCalledWith(
    'equipments/1',
    expect.objectContaining({ method: 'PUT', headers: { 'If-Match': '"3"' } }),
  );
});

it('provides read-only fiches for technicians and reports load/open failures', async () => {
  render(<Register userRoles={['TECHNICIEN']} />);
  await loaded();
  expect(
    screen.queryByRole('button', { name: 'Créer un équipement' }),
  ).not.toBeInTheDocument();
  request.mockRejectedValueOnce(new Error('Fiche inaccessible'));
  fireEvent.click(screen.getByRole('button', { name: `Ouvrir ${item.code}` }));
  await screen.findByText('Fiche inaccessible');
  fireEvent.click(screen.getByRole('button', { name: `Ouvrir ${item.code}` }));
  await screen.findByText(`Fiche ${item.code}`);
  expect(screen.getByLabelText('Nom')).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Enregistrer' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Fermer la fiche' }));
  request.mockRejectedValueOnce(new Error('API inaccessible'));
  fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
  await screen.findByText('API inaccessible');
  expect(
    screen.queryByRole('button', { name: `Ouvrir ${item.code}` }),
  ).not.toBeInTheDocument();
});

it('filters real results and navigates pages without substituting demo data', async () => {
  request.mockResolvedValue({ items: [], total: 21, page: 2, size: 10 });
  render(<Register userRoles={['DIRECTEUR']} />);
  await screen.findByText('21 équipement(s) — page 2');
  fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining('page=3'),
      expect.anything(),
    ),
  );
  await screen.findByText('21 équipement(s) — page 2');
  fireEvent.click(screen.getByRole('button', { name: 'Précédent' }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining('page=1'),
      expect.anything(),
    ),
  );
  await screen.findByText('21 équipement(s) — page 2');
  fireEvent.change(screen.getByLabelText('Nom ou code'), {
    target: { value: 'Raman' },
  });
  fireEvent.click(screen.getByLabelText('Archives uniquement'));
  request.mockResolvedValue({ items: [], total: 0, page: 1, size: 10 });
  fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
  await screen.findByText('Aucun équipement pour ces filtres.');
  expect(request).toHaveBeenCalledWith(
    expect.stringMatching(/q=Raman.*archived=true/),
    expect.anything(),
  );
});

it('confirms archival and surfaces a concurrency conflict', async () => {
  request.mockResolvedValue({
    items: [{ ...item, state: 'REFORME' }],
    total: 1,
    page: 1,
    size: 10,
  });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<Register userRoles={['DIRECTEUR']} />);
  await loaded();
  fireEvent.click(
    screen.getByRole('button', { name: `Archiver ${item.code}` }),
  );
  expect(
    request.mock.calls.some(([, options]) => options?.method === 'DELETE'),
  ).toBe(false);
  confirm.mockReturnValue(true);
  request.mockRejectedValueOnce(new Error('Conflit de version'));
  fireEvent.click(
    screen.getByRole('button', { name: `Archiver ${item.code}` }),
  );
  await screen.findByText('Conflit de version');
  fireEvent.click(
    screen.getByRole('button', { name: `Archiver ${item.code}` }),
  );
  await screen.findByText('Équipement archivé.');
  confirm.mockRestore();
});

it('creates a reference and reports duplicates', async () => {
  render(<Register userRoles={['DIRECTEUR']} />);
  await loaded();
  fireEvent.change(screen.getByLabelText('Code du référentiel'), {
    target: { value: 'ELEC' },
  });
  fireEvent.change(screen.getByLabelText('Nom du référentiel'), {
    target: { value: 'Électronique' },
  });
  request.mockRejectedValueOnce(new Error('Code déjà utilisé'));
  fireEvent.submit(
    screen
      .getByRole('button', { name: 'Ajouter au référentiel' })
      .closest('form')!,
  );
  await screen.findByText('Code déjà utilisé');
  fireEvent.submit(
    screen
      .getByRole('button', { name: 'Ajouter au référentiel' })
      .closest('form')!,
  );
  await screen.findByText('Référentiel créé.');
  expect(request).toHaveBeenCalledWith(
    'equipment-references/poles',
    expect.objectContaining({ method: 'POST' }),
  );
});
