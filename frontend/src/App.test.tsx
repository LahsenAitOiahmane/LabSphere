import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('./EquipmentWorkspace', () => ({
  EquipmentWorkspace: () => <p>Registre connecté</p>,
}));

vi.mock('./OverviewPage', () => ({
  OverviewPage: () => <h1>Vue d’ensemble</h1>,
}));

afterEach(() => window.history.replaceState({}, '', '/'));

describe('LabSphere development shell', () => {
  it('shows the redesigned overview at the public root', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Vue d’ensemble' }),
    ).toBeInTheDocument();
  });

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
});
