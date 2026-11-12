import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const session = vi.hoisted(() => ({
  current: {
    status: 'authenticated',
    roles: ['DIRECTEUR'],
    profile: { username: 'test', name: 'Compte de test', poles: [] },
    signIn: () => {},
    signOut: () => {},
    retry: () => {},
  },
}));
vi.mock('./useSession', () => ({ useSession: () => session.current }));
vi.mock('./DashboardPage', () => ({
  DashboardPage: () => <h1>Tableau de bord</h1>,
}));

const KEY = 'labsphere.sidebar.collapsed';

afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
});

function shell(container: HTMLElement) {
  return container.querySelector('.app-shell')!;
}

describe('collapsible sidebar', () => {
  it('collapses and expands from the button, keeping accessible labels', () => {
    const { container } = render(<App />);
    expect(shell(container)).not.toHaveClass('sidebar-collapsed');
    fireEvent.click(screen.getByRole('button', { name: 'Replier le menu' }));
    expect(shell(container)).toHaveClass('sidebar-collapsed');
    expect(window.localStorage.getItem(KEY)).toBe('true');
    // Labels stay in the accessible name and appear as tooltips.
    const stocks = screen.getByRole('button', { name: 'Stocks' });
    expect(stocks).toHaveAttribute('title', 'Stocks');
    fireEvent.click(screen.getByRole('button', { name: 'Déplier le menu' }));
    expect(shell(container)).not.toHaveClass('sidebar-collapsed');
    expect(window.localStorage.getItem(KEY)).toBe('false');
    expect(screen.getByRole('button', { name: 'Stocks' })).not.toHaveAttribute(
      'title',
    );
  });

  it('remembers the choice and toggles with Ctrl+B', () => {
    window.localStorage.setItem(KEY, 'true');
    const { container } = render(<App />);
    expect(shell(container)).toHaveClass('sidebar-collapsed');
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    expect(shell(container)).not.toHaveClass('sidebar-collapsed');
    fireEvent.keyDown(window, { key: 'b' });
    expect(shell(container)).not.toHaveClass('sidebar-collapsed');
  });

  it('still works when browser storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { container } = render(<App />);
    expect(shell(container)).not.toHaveClass('sidebar-collapsed');
    fireEvent.click(screen.getByRole('button', { name: 'Replier le menu' }));
    expect(shell(container)).toHaveClass('sidebar-collapsed');
  });

  it('groups the navigation without separators and shows the current page', () => {
    window.history.replaceState({}, '', '/?module=stock');
    render(<App />);
    expect(screen.getByText('Pilotage')).toBeInTheDocument();
    expect(screen.getByText('Laboratoire')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Fil d’Ariane' }),
    ).toHaveTextContent('LabSphereStocks');
  });
});
