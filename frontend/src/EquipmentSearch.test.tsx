import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EquipmentSearch } from './EquipmentSearch';

afterEach(() => window.history.replaceState({}, '', '/'));

describe('Equipment search demonstration', () => {
  it('restores a shared URL, paginates, and restores history', () => {
    window.history.replaceState(
      {},
      '',
      '/?module=equipment&demo=true&size=2&page=2',
    );
    const view = render(<EquipmentSearch />);
    expect(screen.getByRole('status')).toHaveTextContent('page 2 sur 2');
    expect(screen.queryByText('DEMO-CHIM-RAMAN-001')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Page suivante' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Page précédente' }));
    expect(screen.getByText('DEMO-CHIM-RAMAN-001')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'Chimie' },
    });
    expect(new URLSearchParams(window.location.search).get('page')).toBe('1');
    expect(new URLSearchParams(window.location.search).get('pole')).toBe(
      'Chimie',
    );
    view.unmount();
    render(<EquipmentSearch />);
    expect(screen.getByLabelText('Pôle')).toHaveValue('Chimie');
    fireEvent.change(screen.getByLabelText('Résultats par page'), {
      target: { value: '10' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('3 résultat');
    window.history.replaceState(
      {},
      '',
      '/?module=equipment&demo=true&size=2&page=2',
    );
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.getByRole('status')).toHaveTextContent('page 2 sur 2');
    window.history.replaceState({}, '', '/?module=stock');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(window.location.search).toBe('?module=stock');
  });

  it('normalizes out-of-range pages and displays unknown URL filters honestly', () => {
    window.history.replaceState(
      {},
      '',
      '/?demo=true&page=999&pole=missing&type=missing&status=missing',
    );
    render(<EquipmentSearch />);
    expect(screen.getByRole('status')).toHaveTextContent('0 résultat');
    expect(new URLSearchParams(window.location.search).get('page')).toBe('1');
    expect(screen.getByLabelText('Pôle')).toHaveValue('missing');
    expect(screen.getByLabelText('Type')).toHaveValue('missing');
    expect(screen.getByLabelText('État')).toHaveValue('missing');
  });
  it('requires an explicit opt-in and clears filters when leaving demonstration', () => {
    render(<EquipmentSearch />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText('Rechercher par nom ou code'), {
      target: { value: '  ELECTRONIQUE ' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
    expect(screen.getByText('DEMO-MICRO-SEM-003')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('status')).toHaveTextContent('4 résultat');
  });

  it('combines all filters, handles no matches, and resets the results', () => {
    render(<EquipmentSearch />);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'Chimie' },
    });
    fireEvent.change(screen.getByLabelText('Type'), {
      target: { value: 'HPLC' },
    });
    fireEvent.change(screen.getByLabelText('État'), {
      target: { value: 'Fonctionnel' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
    expect(screen.getByText('DEMO-CHIM-HPLC-004')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Rechercher par nom ou code'), {
      target: { value: 'inexistant' },
    });
    fireEvent.submit(screen.getByRole('form'));
    expect(screen.getByRole('status')).toHaveTextContent('0 résultat');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('4 résultat');
  });
});
