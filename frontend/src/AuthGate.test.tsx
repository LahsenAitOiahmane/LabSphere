import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGate } from './AuthGate';
import { useSession } from './useSession';

vi.mock('./useSession', () => ({ useSession: vi.fn() }));

const session = vi.mocked(useSession);
const signIn = vi.fn();
const retry = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AuthGate', () => {
  it('shows a polite loading state while Keycloak initializes', () => {
    session.mockReturnValue({
      status: 'loading',
      profile: null,
      roles: [],
      signIn,
      signInOffline: vi.fn(),
      signOut: vi.fn(),
      retry,
    });
    render(
      <AuthGate moduleName="Maintenance">{() => <p>Contenu</p>}</AuthGate>,
    );
    expect(screen.getByText(/Vérification de la session/)).toBeInTheDocument();
    expect(screen.queryByText('Contenu')).not.toBeInTheDocument();
  });

  it('blocks anonymous visitors and starts the OIDC flow', () => {
    session.mockReturnValue({
      status: 'anonymous',
      profile: null,
      roles: [],
      signIn,
      signInOffline: vi.fn(),
      signOut: vi.fn(),
      retry,
    });
    render(<AuthGate moduleName="Stocks">{() => <p>Contenu</p>}</AuthGate>);
    expect(
      screen.getByRole('heading', { name: 'Connexion requise' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/accéder au module Stocks/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /Se connecter à LabSphere/ }),
    );
    expect(signIn).toHaveBeenCalled();
    expect(screen.queryByText('Contenu')).not.toBeInTheDocument();
  });

  it('offers a retry when identity is unavailable', () => {
    session.mockReturnValue({
      status: 'error',
      profile: null,
      roles: [],
      error: 'Keycloak indisponible',
      signIn,
      signInOffline: vi.fn(),
      signOut: vi.fn(),
      retry,
    });
    render(<AuthGate moduleName="Stocks">{() => <p>Contenu</p>}</AuthGate>);
    expect(screen.getByText('Keycloak indisponible')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    expect(retry).toHaveBeenCalled();
  });

  it('passes realm roles to the authenticated workspace', () => {
    session.mockReturnValue({
      status: 'authenticated',
      profile: null,
      roles: ['DIRECTEUR', 'TECHNICIEN'],
      signIn,
      signInOffline: vi.fn(),
      signOut: vi.fn(),
      retry,
    });
    render(
      <AuthGate moduleName="Stocks">
        {(roles) => <p>Rôles : {roles.join(', ')}</p>}
      </AuthGate>,
    );
    expect(
      screen.getByText('Rôles : DIRECTEUR, TECHNICIEN'),
    ).toBeInTheDocument();
  });
});
