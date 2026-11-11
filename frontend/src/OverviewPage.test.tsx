import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OverviewPage } from './OverviewPage';

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

describe('OverviewPage', () => {
  it('presents the evidence chain and opens the register', () => {
    const onNavigate = vi.fn();
    render(<OverviewPage onNavigate={onNavigate} />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Chaque instrument. Chaque preuve. Une seule sphère./,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Modules métier/)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ouvrir le registre/ }));
    expect(onNavigate).toHaveBeenCalledWith('equipment');
    fireEvent.click(
      screen.getByRole('button', {
        name: /Voir les interventions du jour/,
      }),
    );
    expect(onNavigate).toHaveBeenCalledWith('maintenance');
  });

  it('opens every module from the card grid and the final call to action', () => {
    const onNavigate = vi.fn();
    render(<OverviewPage onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: /^Stocks/ }));
    expect(onNavigate).toHaveBeenCalledWith('stock');
    fireEvent.click(
      screen.getByRole('button', { name: /Entrer dans le registre/ }),
    );
    expect(onNavigate).toHaveBeenCalledWith('equipment');
    fireEvent.click(
      screen.getByRole('button', { name: /Consulter les stocks/ }),
    );
    expect(onNavigate).toHaveBeenCalledWith('stock');
  });

  it('labels documents and alerts as explicit mocks', () => {
    render(<OverviewPage onNavigate={vi.fn()} />);
    expect(screen.getAllByText('Maquette')).toHaveLength(2);
    expect(
      screen.getByText(/Documents et Alertes sont des maquettes/),
    ).toBeInTheDocument();
  });
});
