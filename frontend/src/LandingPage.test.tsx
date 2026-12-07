import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('explains the platform and offers sign-in without any data or menu', () => {
    const onSignIn = vi.fn();
    render(<LandingPage onSignIn={onSignIn} />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Le suivi des équipements du laboratoire',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Modules du laboratoire' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Se connecter à LabSphere/ }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Accéder à mon espace' }),
    );
    expect(onSignIn).toHaveBeenCalledTimes(3);
  });

  it('presents the eight modules as information only', () => {
    render(<LandingPage onSignIn={vi.fn()} />);
    const modules = within(screen.getByRole('region', { name: 'Modules' }));
    expect(modules.getAllByRole('article')).toHaveLength(8);
    expect(modules.queryAllByRole('button')).toHaveLength(0);
  });

  it('describes what each of the five roles can open', () => {
    render(<LandingPage onSignIn={vi.fn()} />);
    const roles = within(
      screen.getByRole('region', { name: 'Un espace adapté à chaque rôle' }),
    );
    for (const label of [
      'Directeur',
      'Qualité',
      'Responsable de pôle',
      'Technicien',
      'Utilisateur',
    ]) {
      expect(roles.getByRole('heading', { name: label })).toBeInTheDocument();
    }
    const user = roles.getByRole('list', {
      name: 'Modules accessibles au rôle Utilisateur',
    });
    expect(within(user).getAllByRole('listitem')).toHaveLength(3);
    const director = roles.getByRole('list', {
      name: 'Modules accessibles au rôle Directeur',
    });
    expect(director).toHaveTextContent('Tableau de bord');
  });

  it('reports an identity outage with a retry and disables sign-in while busy', () => {
    const onRetry = vi.fn();
    render(
      <LandingPage
        onSignIn={vi.fn()}
        busy
        error="Connexion indisponible."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Connexion indisponible.',
    );
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeDisabled();
  });
});
