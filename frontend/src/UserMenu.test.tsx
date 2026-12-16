import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UserMenu } from './UserMenu';

describe('UserMenu', () => {
  it('shows who is signed in, their role and pole, then signs out', () => {
    const onSignOut = vi.fn();
    render(
      <UserMenu
        name="Amina Benali"
        role="RESPONSABLE_POLE"
        poles={['CHIM']}
        onSignOut={onSignOut}
      />,
    );
    const trigger = screen.getByRole('button', {
      name: 'Compte : Amina Benali, Responsable de pôle',
    });
    expect(trigger).toHaveTextContent('AB');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('CHIM')).toBeInTheDocument();
    expect(screen.getByText(/son pôle/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(onSignOut).toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Se déconnecter' }),
    ).not.toBeInTheDocument();
  });

  it('closes with Escape or a click outside', () => {
    render(
      <>
        <p>Ailleurs</p>
        <UserMenu
          name="lahsen"
          role="DIRECTEUR"
          poles={[]}
          onSignOut={vi.fn()}
        />
      </>,
    );
    const trigger = screen.getByRole('button', { name: /Compte/ });
    fireEvent.click(trigger);
    expect(screen.getByText('Tous les pôles')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Tous les pôles')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByText('Ailleurs'));
    expect(screen.queryByText('Tous les pôles')).not.toBeInTheDocument();
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByText('Tous les pôles'));
    expect(screen.getByText('Tous les pôles')).toBeInTheDocument();
  });

  it('handles demonstration visitors and accounts without role or pole', () => {
    const { rerender } = render(
      <UserMenu
        name="Visiteur démonstration"
        role="DIRECTEUR"
        poles={[]}
        demo
        onSignOut={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Compte/ }));
    expect(
      screen.getByRole('button', { name: 'Quitter la démonstration' }),
    ).toBeInTheDocument();
    rerender(<UserMenu name="?" role={null} poles={[]} onSignOut={vi.fn()} />);
    expect(screen.getAllByText('Sans rôle').length).toBeGreaterThan(0);
    expect(screen.getByText('Aucun pôle attribué')).toBeInTheDocument();
    rerender(
      <UserMenu name="tech" role="TECHNICIEN" poles={[]} onSignOut={vi.fn()} />,
    );
    expect(screen.getByText('Aucun pôle attribué')).toBeInTheDocument();
  });
});
