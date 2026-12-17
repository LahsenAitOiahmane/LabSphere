import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const session = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
  signIn: vi.fn(),
  signInOffline: vi.fn(),
  signOut: vi.fn(),
  retry: vi.fn(),
}));

vi.mock('./useSession', () => ({ useSession: () => session.current }));
vi.mock('./EquipmentWorkspace', () => ({
  EquipmentWorkspace: () => <p>Registre connecté</p>,
}));
vi.mock('./DashboardPage', () => ({
  DashboardPage: () => <h1>Tableau de bord</h1>,
}));
vi.mock('./HealthPage', () => ({
  HealthPage: () => <h1>Santé de la plateforme</h1>,
}));

function signedIn(roles: string[], name = 'Compte de test', poles = ['CHIM']) {
  session.current = {
    status: 'authenticated',
    roles,
    profile: { username: 'test', name, poles },
    signIn: session.signIn,
    signOut: session.signOut,
    retry: session.retry,
  };
}

function visitor(status: 'loading' | 'anonymous' | 'error') {
  session.current = {
    status,
    roles: [],
    profile: null,
    ...(status === 'error' ? { error: 'Connexion indisponible.' } : {}),
    signIn: session.signIn,
    signOut: session.signOut,
    retry: session.retry,
  };
}

function menu() {
  return within(
    screen.getByRole('navigation', { name: 'Modules du laboratoire' }),
  )
    .getAllByRole('button')
    .map((button) => button.textContent);
}

beforeEach(() => {
  vi.clearAllMocks();
  signedIn(['DIRECTEUR']);
});

afterEach(() => window.history.replaceState({}, '', '/'));

describe('before signing in', () => {
  it('shows the public presentation without the side menu', () => {
    visitor('anonymous');
    render(<App />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Le suivi des équipements du laboratoire',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Modules du laboratoire' }),
    ).not.toBeInTheDocument();
    expect(document.title).toBe('Suivi des équipements du CAC · LabSphere');
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(session.signIn).toHaveBeenCalled();
  });

  it('keeps a shared module link on the presentation until sign-in', () => {
    visitor('anonymous');
    window.history.replaceState({}, '', '/?module=stock');
    render(<App />);
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Stocks' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  });

  it('shows a short loading screen, then reports identity outages', () => {
    visitor('loading');
    const { unmount } = render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement de LabSphere',
    );
    unmount();
    visitor('error');
    render(<App />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Connexion indisponible.',
    );
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    expect(session.retry).toHaveBeenCalled();
  });

  it('keeps the platform health page public', () => {
    visitor('anonymous');
    window.history.replaceState({}, '', '/health');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Santé de la plateforme' }),
    ).toBeInTheDocument();
  });
});

describe('menu by role', () => {
  it('gives the director every module and opens the dashboard first', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tableau de bord' }),
    ).toBeInTheDocument();
    expect(menu()).toEqual([
      'Tableau de bord',
      'Équipements',
      'Maintenance',
      'Étalonnages et qualité',
      'Stocks',
      'Documents',
      'Alertes',
      'Journal d’audit',
    ]);
    expect(
      screen.getByRole('link', { name: 'Santé de la plateforme' }),
    ).toBeInTheDocument();
  });

  it('limits a technician to the operational modules of the pole', () => {
    signedIn(['TECHNICIEN'], 'Youssef Amrani');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
    expect(menu()).toEqual([
      'Équipements',
      'Maintenance',
      'Étalonnages et qualité',
      'Stocks',
      'Documents',
      'Alertes',
    ]);
    expect(screen.queryByText('Pilotage')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Santé de la plateforme' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Compte : Youssef Amrani, Technicien',
      }),
    ).toBeInTheDocument();
  });

  it('gives a simple user read-only modules only', () => {
    signedIn(['UTILISATEUR']);
    render(<App />);
    expect(menu()).toEqual(['Équipements', 'Documents', 'Alertes']);
  });

  it('refuses a module outside the role and offers the way back', () => {
    signedIn(['TECHNICIEN']);
    window.history.replaceState({}, '', '/?module=dashboard');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Accès non autorisé' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/rôle Technicien/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Revenir à mon espace' }),
    );
    expect(new URLSearchParams(window.location.search).get('module')).toBe(
      'equipment',
    );
  });

  it('explains an account without any laboratory role', () => {
    signedIn(['offline_access']);
    render(<App />);
    expect(screen.getByText(/pas encore de rôle LabSphere/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Revenir à mon espace' }),
    ).not.toBeInTheDocument();
  });

  it('signs out from the user menu', () => {
    signedIn(['QUALITE'], 'Nadia Qualité');
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Compte : Nadia Qualité, Qualité' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(session.signOut).toHaveBeenCalled();
  });

  it('sends the logo back to the role home', () => {
    window.history.replaceState({}, '', '/?module=stock');
    render(<App />);
    fireEvent.click(screen.getAllByRole('link', { name: /LabSphere/ })[0]);
    expect(new URLSearchParams(window.location.search).get('module')).toBe(
      'dashboard',
    );
  });
});

describe('signed-in navigation', () => {
  it('keeps navigation in the URL and responds to browser history', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Stocks' }));
    expect(new URLSearchParams(window.location.search).get('module')).toBe(
      'stock',
    );
    expect(document.getElementById('content')).toHaveFocus();
    expect(document.title).toBe('Stocks · LabSphere');
    window.history.replaceState({}, '', '/?module=maintenance');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Maintenance' }),
    ).toBeInTheDocument();
    window.history.replaceState({}, '', '/?module=unknown');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tableau de bord' }),
    ).toBeInTheDocument();
  });

  it('opens the connected equipment workspace', () => {
    window.history.replaceState({}, '', '/?module=equipment');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Registre connecté')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Aller au contenu' }),
    ).toHaveAttribute('href', '#content');
  });

  it('shows the health page inside the director workspace', () => {
    window.history.replaceState({}, '', '/health');
    render(<App />);
    expect(
      screen.getByRole('link', { name: 'Santé de la plateforme' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('lets the director open every module', () => {
    render(<App />);
    for (const name of [
      'Maintenance',
      'Étalonnages et qualité',
      'Stocks',
      'Documents',
      'Alertes',
      'Équipements',
    ]) {
      const button = screen.getByRole('button', { name });
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-current', 'page');
      expect(
        screen.getByRole('heading', { level: 1, name }),
      ).toBeInTheDocument();
    }
  });
});

describe('demonstration mode', () => {
  it('opens every screen with fictitious data, without signing in', () => {
    visitor('anonymous');
    window.history.replaceState({}, '', '/?module=equipment&demo=true');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Recherche des équipements' }),
    ).toBeInTheDocument();
    expect(menu()).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: 'Stocks' }));
    expect(window.location.search).toContain('demo=true');
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Compte : Visiteur démonstration, Directeur',
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Quitter la démonstration' }),
    ).toBeInTheDocument();
  });
});

describe('offline mode', () => {
  it('offers the local demonstration sign-in on the landing screen', () => {
    session.current = {
      status: 'anonymous',
      roles: [],
      profile: null,
      offline: true,
      signIn: session.signIn,
      signInOffline: session.signInOffline,
      signOut: session.signOut,
      retry: session.retry,
    };
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Mode hors ligne' }),
    ).toBeInTheDocument();
  });

  it('labels the workspace and keeps mock screens available', () => {
    session.current = {
      status: 'authenticated',
      roles: ['DIRECTEUR'],
      profile: { username: 'demo', name: 'demo', poles: [] },
      offline: true,
      signIn: session.signIn,
      signInOffline: session.signInOffline,
      signOut: session.signOut,
      retry: session.retry,
    };
    render(<App />);
    expect(
      screen.getByText('Hors ligne — données fictives'),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Mode hors ligne');
    expect(screen.getByText('demo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Équipements/ }));
    expect(
      screen.getByRole('heading', { name: 'Équipements' }),
    ).toBeInTheDocument();
  });
});
