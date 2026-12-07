import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocumentsPage, NotificationsPage } from './DocumentsPage';

describe('DocumentsPage mock', () => {
  it('labels the screen as fictitious and filters the local fixtures', () => {
    render(<DocumentsPage demo />);
    expect(
      screen.getByText(/Documents · maquette explicitement fictive/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Le service Documents n’expose encore que ses classes/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Documents fictifs de démonstration' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(5);
  });

  it('shows the empty state and resets every filter', () => {
    render(<DocumentsPage demo />);
    fireEvent.change(screen.getByLabelText('Recherche'), {
      target: { value: 'introuvable' },
    });
    expect(
      screen.getByRole('heading', {
        name: 'Aucun document fictif pour ces filtres',
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    );
    expect(
      screen.getByRole('table', { name: 'Documents fictifs de démonstration' }),
    ).toBeInTheDocument();
  });

  it('combines category and status filters', () => {
    render(<DocumentsPage demo />);
    fireEvent.change(screen.getByLabelText('Catégorie'), {
      target: { value: 'Rapport' },
    });
    expect(screen.getByText(/Rapport d’essai/)).toBeInTheDocument();
    expect(
      screen.queryByText(/Certificat d’étalonnage/),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Statut'), {
      target: { value: 'Validé' },
    });
    expect(
      screen.getByRole('heading', {
        name: 'Aucun document fictif pour ces filtres',
      }),
    ).toBeInTheDocument();
  });
});

describe('NotificationsPage mock', () => {
  it('labels alerts as local and toggles read state', () => {
    render(<NotificationsPage demo />);
    expect(
      screen.getByText(/Alertes · maquette explicitement fictive/),
    ).toBeInTheDocument();
    expect(screen.getByText('Non lues')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    const toggle = screen.getAllByRole('button', {
      name: 'Marquer comme lue',
    })[0];
    fireEvent.click(toggle);
    expect(
      screen.getAllByRole('button', { name: 'Marquer non lue' }).length,
    ).toBeGreaterThan(0);
  });

  it('filters unread alerts and resets the empty view', () => {
    render(<NotificationsPage demo />);
    fireEvent.change(screen.getByLabelText('Gravité'), {
      target: { value: 'Information' },
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByLabelText('Non lues uniquement'));
    expect(
      screen.getByRole('heading', {
        name: 'Aucune alerte fictive pour ces filtres',
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });
});
