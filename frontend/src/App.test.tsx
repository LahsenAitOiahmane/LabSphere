import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(() => window.history.replaceState({}, '', '/'));

describe('LabSphere development shell', () => {
  it('returns from the health register to the requested module safely', () => {
    window.history.replaceState({}, '', '/?module=stock');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Stocks' }),
    ).toBeInTheDocument();
  });
  it('opens the equipment workspace without pretending the API is connected', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Équipements' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Connexion API non configurée' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Aller au contenu' }),
    ).toHaveAttribute('href', '#content');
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
});
