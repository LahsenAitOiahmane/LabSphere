import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Boxes, FlaskConical } from 'lucide-react';
import { CommandPalette, type CommandItem } from './CommandPalette';

const navigate = vi.fn();
const onClose = vi.fn();
const items: CommandItem[] = [
  {
    id: 'equipment',
    label: 'Équipements',
    detail: 'Registre et fiches de vie',
    group: 'Module',
    icon: FlaskConical,
    run: navigate,
  },
  {
    id: 'stock',
    label: 'Stocks',
    detail: 'Produits, lots et mouvements',
    group: 'Module',
    icon: Boxes,
    run: vi.fn(),
  },
];

beforeEach(() => vi.clearAllMocks());

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir la palette
      </button>
      <CommandPalette
        open={open}
        items={items}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

describe('CommandPalette', () => {
  it('stays closed until requested', () => {
    render(<CommandPalette open={false} items={items} onClose={onClose} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('filters, navigates with the keyboard and runs the active action', async () => {
    render(<CommandPalette open items={items} onClose={onClose} />);
    const input = screen.getByRole('textbox', {
      name: 'Rechercher un module ou une action',
    });
    await waitFor(() => expect(input).toHaveFocus());

    fireEvent.change(input, { target: { value: 'stock' } });
    expect(screen.getByRole('option', { name: /Stocks/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.queryByRole('option', { name: /Équipements/ }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(items[1].run).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows an empty result hint and supports pointer selection', async () => {
    render(<CommandPalette open items={items} onClose={onClose} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'introuvable' } });
    expect(screen.getByText(/Aucun résultat/)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'équip' } });
    fireEvent.click(screen.getByRole('option', { name: /Équipements/ }));
    expect(navigate).toHaveBeenCalled();
  });

  it('closes with Escape', async () => {
    render(<CommandPalette open items={items} onClose={onClose} />);
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('traps Tab and restores focus to the trigger after Escape', async () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Ouvrir la palette' });
    trigger.focus();
    fireEvent.click(trigger);
    const input = screen.getByRole('textbox');
    await waitFor(() => expect(input).toHaveFocus());

    const options = screen.getAllByRole('option');
    options[options.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(input).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
  });
});
