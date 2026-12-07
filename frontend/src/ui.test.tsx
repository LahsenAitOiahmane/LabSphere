import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FlaskConical, Wrench } from 'lucide-react';
import { ApiError } from './gateway';
import {
  CopyButton,
  DataTable,
  Drawer,
  EmptyState,
  Field,
  InlineNotice,
  MetricCard,
  MockBanner,
  PageHeader,
  Pagination,
  ProblemPanel,
  ProgressBar,
  SkeletonTable,
  StatusBadge,
  Tabs,
  Toolbar,
  cx,
  formatDate,
  formatDateTime,
  formatNumber,
  toneForCalibrationStatus,
  toneForGravity,
  toneForInterventionStatus,
  toneForLevel,
  toneForNcStatus,
  formatPerson,
} from './ui';

describe('formatters and tone maps', () => {
  it('formats French numbers and dates safely', () => {
    expect(formatNumber(1234.56, 2)).toMatch(/1\s?234,56/);
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(Number.NaN)).toBe('—');
    expect(formatDate('2026-11-10')).toContain('2026');
    expect(formatDate('not-a-date')).toBe('not-a-date');
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('2026-11-10T14:30:00')).toContain('2026');
    expect(formatDateTime('invalid')).toBe('invalid');
    expect(formatDateTime(undefined)).toBe('—');
  });

  it('maps every domain status to a visual tone', () => {
    expect(toneForLevel.CRITIQUE).toBe('danger');
    expect(toneForInterventionStatus.VALIDEE).toBe('success');
    expect(toneForCalibrationStatus.NON_CONFORME).toBe('danger');
    expect(toneForGravity.MAJEURE).toBe('warning');
    expect(toneForNcStatus.CLOTUREE).toBe('success');
    expect(cx('a', false, null, 'b')).toBe('a b');
  });
});

describe('shared UI primitives', () => {
  it('renders a page header with actions and metadata', () => {
    render(
      <PageHeader
        eyebrow="MODULE"
        title="Équipements"
        description="Registre"
        icon={FlaskConical}
        actions={<button type="button">Créer</button>}
        meta={<span>12 actifs</span>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Équipements',
    );
    expect(screen.getByText('12 actifs')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Créer' })).toBeInTheDocument();
  });

  it('renders status, metric, empty and mock building blocks', () => {
    render(
      <>
        <StatusBadge tone="success">Validé</StatusBadge>
        <StatusBadge tone="neutral" dot={false}>
          Archivé
        </StatusBadge>
        <MetricCard
          label="Produits"
          value={12}
          detail="Catalogue"
          icon={Wrench}
          tone="warning"
        />
        <EmptyState
          icon={FlaskConical}
          title="Aucun résultat"
          description="Élargissez les filtres."
          action={<button type="button">Réinitialiser</button>}
        />
        <MockBanner module="Documents" detail="Contrat absent." />
        <InlineNotice tone="danger">Erreur métier</InlineNotice>
        <ProgressBar value={15} max={10} label="Stock" />
      </>,
    );
    expect(screen.getByText('Validé')).toBeInTheDocument();
    expect(screen.getByText('Archivé')).toBeInTheDocument();
    expect(screen.getByText('Produits')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Aucun résultat' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Réinitialiser' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Documents · maquette explicitement fictive'),
    ).toBeInTheDocument();
    expect(screen.getByText('Erreur métier')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Stock' })).toHaveAttribute(
      'aria-valuenow',
      '15',
    );
  });

  it('renders skeleton and data tables with accessible captions', () => {
    render(
      <>
        <SkeletonTable columns={3} rows={2} label="Chargement" />
        <DataTable
          caption="Lignes"
          head={
            <tr>
              <th scope="col">Code</th>
            </tr>
          }
        >
          <tr>
            <td>EQ-1</td>
          </tr>
        </DataTable>
      </>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');
    expect(screen.getByRole('table', { name: 'Lignes' })).toBeInTheDocument();
    expect(screen.getByText('EQ-1')).toBeInTheDocument();
  });

  it('paginates results and exposes busy state', () => {
    const onPage = vi.fn();
    const { rerender } = render(
      <Pagination page={1} size={10} total={25} onPage={onPage} />,
    );
    expect(screen.getByText(/page 1 sur 3/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(onPage).toHaveBeenCalledWith(2);

    rerender(<Pagination page={2} size={10} total={25} onPage={onPage} busy />);
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();
  });

  it('switches tabs and renders fields with hints or errors', () => {
    const onChange = vi.fn();
    render(
      <>
        <Tabs
          label="Vues"
          active="a"
          onChange={onChange}
          tabs={[
            { id: 'a', label: 'Actifs', count: 3 },
            { id: 'b', label: 'Archivés' },
          ]}
        />
        <Field label="Nom" hint="Obligatoire">
          <input aria-label="Nom" />
        </Field>
        <Field label="Code" error="Code requis">
          <input aria-label="Code" />
        </Field>
        <Toolbar actions={<button type="button">Filtrer</button>}>
          <span>Filtres</span>
        </Toolbar>
      </>,
    );
    expect(screen.getByRole('tab', { name: 'Actifs 3' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Archivés' }));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(screen.getByText('Obligatoire')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Code requis');
    expect(screen.getByRole('button', { name: 'Filtrer' })).toBeInTheDocument();
  });

  it('copies trace identifiers to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    render(<CopyButton value="trace-123" label="Copier l’identifiant" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Copier l’identifiant trace-123' }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('trace-123'));
    expect(await screen.findByText('Copié')).toBeInTheDocument();
  });

  it('explains permission, session, field and trace failures', () => {
    const forbidden = new ApiError('Pôle interdit', {
      status: 403,
      traceId: 'trace-403',
      fieldErrors: { pole: 'Hors périmètre' },
    });
    render(<ProblemPanel error={forbidden} />);
    expect(
      screen.getByRole('heading', { name: 'Accès non autorisé' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pôle interdit')).toBeInTheDocument();
    expect(screen.getByText('Hors périmètre')).toBeInTheDocument();
    expect(screen.getByText('trace-403')).toBeInTheDocument();
  });

  it('offers a session reload or a retry action', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <ProblemPanel error={new ApiError('Expirée', { status: 401 })} />,
    );
    expect(
      screen.getByRole('heading', { name: 'Session expirée' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Recharger la session' }),
    ).toHaveAttribute('href', '/');

    rerender(<ProblemPanel error={new Error('Réseau')} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('traps focus in the drawer and closes with Escape or backdrop', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Drawer title="Fiche" subtitle="EQ-1" onClose={onClose}>
        <button type="button">Action</button>
      </Drawer>,
    );
    expect(screen.getByRole('dialog', { name: 'Fiche' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Fermer le panneau' }),
    ).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();

    rerender(
      <Drawer title="Fiche" onClose={onClose} wide>
        <button type="button">Action</button>
      </Drawer>,
    );
    fireEvent.mouseDown(document.querySelector('.drawer-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('formatPerson', () => {
  it('never shows a raw account identifier', async () => {
    const auth = await import('./auth');
    const me = vi.spyOn(auth, 'subject');
    me.mockReturnValue('8d704ab4-ccbf-41c6-bdae-48f64ba954d9');
    expect(formatPerson('8d704ab4-ccbf-41c6-bdae-48f64ba954d9')).toBe('Vous');
    expect(formatPerson('9d6880d9-6ad1-442f-803c-760eaeb1ec21')).toBe(
      'Compte 9d6880d9',
    );
    expect(formatPerson('Responsable Chimie')).toBe('Responsable Chimie');
    expect(formatPerson(null)).toBe('—');
    expect(formatPerson(undefined, 'Non assigné')).toBe('Non assigné');
    me.mockRestore();
  });
});
