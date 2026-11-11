import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { useSession } from './useSession';

vi.mock('./useSession', () => ({ useSession: vi.fn() }));
vi.mock('./EquipmentWorkspace', () => ({
  EquipmentWorkspace: () => <p>Registre connecté</p>,
}));

const session = vi.mocked(useSession);
const signIn = vi.fn();
const signOut = vi.fn();
const retry = vi.fn();
const originalMatchMedia = window.matchMedia;

const authenticated = {
  status: 'authenticated' as const,
  roles: ['LABORATORY_MANAGER'],
  signIn,
  signOut,
  retry,
};

const anonymous = {
  status: 'anonymous' as const,
  roles: [],
  signIn,
  signOut,
  retry,
};

function useMobileViewport() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(max-width: 860px)',
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  session.mockReturnValue(authenticated);
});

afterEach(() => {
  window.history.replaceState({}, '', '/');
  window.matchMedia = originalMatchMedia;
  document.body.style.overflow = '';
});

describe('LabSphere development shell', () => {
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
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
  });

  it('returns from the health register to the requested module safely', () => {
    window.history.replaceState({}, '', '/?module=stock');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Stocks' }),
    ).toBeInTheDocument();
  });

  it('opens the connected equipment workspace', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Registre connecté')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Aller au contenu' }),
    ).toHaveAttribute('href', '#content');
  });

  it('keeps synthetic examples explicitly selectable', () => {
    window.history.replaceState({}, '', '/?demo=true');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Recherche des équipements' }),
    ).toBeInTheDocument();
  });

  it('lets the team inspect every planned module', () => {
    render(<App />);
    const modules = [
      'Maintenance',
      'Étalonnages et qualité',
      'Stocks',
      'Documents',
      'Alertes',
      'Équipements',
    ];
    for (const name of modules) {
      const button = screen.getByRole('button', { name });
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-current', 'page');
      expect(
        screen.getByRole('heading', { level: 1, name }),
      ).toBeInTheDocument();
    }
  });

  it('lets an authenticated user sign out from the sidebar', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(signOut).toHaveBeenCalled();
  });

  it('hides the navigation and command palette before authentication', () => {
    session.mockReturnValue(anonymous);
    render(<App />);

    expect(document.getElementById('primary-navigation')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Ouvrir la navigation' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ouvrir la palette de commandes' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Stocks' }),
    ).not.toBeInTheDocument();

    const signInButtons = screen.getAllByRole('button', {
      name: 'Se connecter',
    });
    expect(signInButtons.length).toBeGreaterThan(0);
    fireEvent.click(signInButtons[0]);
    expect(signIn).toHaveBeenCalled();
  });

  it('closes the mobile drawer with its X and with Escape', () => {
    useMobileViewport();
    render(<App />);

    const menu = screen.getByRole('button', { name: 'Ouvrir la navigation' });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    const close = screen.getByRole('button', { name: 'Fermer le menu' });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    expect(document.getElementById('primary-navigation')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(document.getElementById('primary-navigation')).toHaveAttribute(
      'inert',
    );

    fireEvent.click(menu);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});
