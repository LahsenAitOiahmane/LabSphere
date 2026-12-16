import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LifeRecordPage, LifeRecordView } from './LifeRecordPage';
import { QrCode, qrMatrix } from './QrCode';
import { loadLifeRecord } from './lifeRecord';
import { demoLifeRecord } from './lifeRecordDemo';

vi.mock('./AuthGate', () => ({
  AuthGate: ({ children }: { children: (roles: string[]) => unknown }) =>
    children(['TECHNICIEN']),
}));
vi.mock('./lifeRecord', async (original) => ({
  ...(await original<typeof import('./lifeRecord')>()),
  loadLifeRecord: vi.fn(),
}));

const demo = demoLifeRecord(1);
const now = new Date('2026-11-11T10:00:00Z');
const print = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  window.print = print;
});
afterEach(() => {
  delete document.body.dataset.print;
});

describe('QrCode', () => {
  it('encodes the value in a square matrix with finder patterns', () => {
    const matrix = qrMatrix('https://labsphere.example/?fiche=1');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
    expect(matrix[0].slice(0, 7).every(Boolean)).toBe(true);
    expect(qrMatrix('autre')).not.toEqual(matrix);
  });

  it('renders an accessible vector image', () => {
    render(<QrCode value="https://labsphere.example" label="QR de test" />);
    const image = screen.getByRole('img', { name: 'QR de test' });
    expect(image.querySelector('path')?.getAttribute('d')).toMatch(/^M4 4h1/);
  });
});

describe('demo life record', () => {
  it('shows the labelled example with its full chronology', async () => {
    const onBack = vi.fn();
    render(<LifeRecordPage id={1} demo onBack={onBack} />);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Refroidisseur externe du diffractomètre DRX',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Données fictives Fiche de vie'),
    ).toBeInTheDocument();
    expect(loadLifeRecord).not.toHaveBeenCalled();
    expect(screen.getByText(/19 événement\(s\)/)).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'QR code vers la fiche de vie CAC-PHY-REF-002',
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retour au registre/ }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe('LifeRecordView', () => {
  it('summarises the current situation and key figures', () => {
    render(<LifeRecordView record={demo} demo={false} now={now} />);
    const rail = within(
      screen.getByRole('list', { name: 'Situation actuelle' }),
    );
    expect(
      rail.getByText('Aucune intervention ni non-conformité ouverte'),
    ).toBeInTheDocument();
    expect(rail.getByText('Orange · sous 30 jours')).toBeInTheDocument();
    expect(screen.getByText('6 350 MAD')).toBeInTheDocument();
    expect(screen.getByText(/MTTR 36 h · MTBF/)).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Données fictives Fiche de vie'),
    ).not.toBeInTheDocument();
  });

  it('filters by module and reverses the order on request', () => {
    render(<LifeRecordView record={demo} demo={false} now={now} />);
    const titles = () =>
      screen
        .getAllByRole('listitem')
        .filter((item) => item.className.includes('lifeline-event'))
        .map((item) => within(item).getByRole('time').textContent);
    expect(titles()[0]).toBe('22 janv. 2018');
    const toggle = screen.getByRole('button', { name: 'Plus récent d’abord' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(titles()[0]).toBe('08 sept. 2026');

    fireEvent.click(screen.getByRole('tab', { name: 'Étalonnage 3' }));
    expect(screen.getByText(/3 événement\(s\)/)).toBeInTheDocument();
    expect(screen.queryByText('Panne déclarée')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Qualité 2' }));
    expect(screen.getByText('Non-conformité ouverte')).toBeInTheDocument();
  });

  it('prints the record or only the QR label, then restores the screen', () => {
    render(<LifeRecordView record={demo} demo={false} now={now} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Imprimer l’étiquette QR/ }),
    );
    expect(document.body.dataset.print).toBe('label');
    expect(print).toHaveBeenCalledOnce();
    fireEvent(window, new Event('afterprint'));
    expect(document.body.dataset.print).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: /Imprimer la fiche/ }));
    expect(document.body.dataset.print).toBe('record');
  });

  it('explains gaps, open work and overdue calibration without inventing data', () => {
    render(
      <LifeRecordView
        demo={false}
        now={new Date('2027-02-01')}
        record={{
          ...demo,
          equipment: {
            ...demo.equipment,
            state: 'EN_MAINTENANCE',
            archived: true,
            serialNumber: null,
          },
          interventions: [{ ...demo.interventions[8], status: 'EN_COURS' }],
          calibrations: [{ ...demo.calibrations[1], nextDate: '2026-12-04' }],
          unavailable: ['quality'],
          truncated: true,
        }}
      />,
    );
    expect(screen.getByText(/Historique incomplet/)).toHaveTextContent(
      'non-conformités',
    );
    expect(screen.getByText(/100 enregistrements/)).toBeInTheDocument();
    expect(
      screen.getByText('Intervention INT-DEMO-009 ouverte'),
    ).toBeInTheDocument();
    expect(screen.getByText('Rouge · dépassé')).toBeInTheDocument();
    expect(screen.getByText('Archivé')).toBeInTheDocument();
    expect(screen.getAllByText('Non conforme').length).toBeGreaterThan(0);
  });

  it('shows an explicit empty state for a new appliance', () => {
    render(
      <LifeRecordView
        demo={false}
        now={now}
        record={{
          ...demo,
          equipment: {
            ...demo.equipment,
            state: 'REFORME',
            acquisitionDate: null,
            commissionedOn: null,
          },
          interventions: [],
          calibrations: [
            {
              ...demo.calibrations[0],
              calibrationDate: 'invalide',
              conformity: 'NON_EVALUE',
              nextDate: null,
            },
          ],
          nonConformities: [
            { ...demo.nonConformities[0], status: 'OUVERTE', closedAt: null },
          ],
        }}
      />,
    );
    expect(screen.getByText('1 non-conformité(s) ouverte(s)')).toBeVisible();
    expect(screen.getByText('MTTR non mesurable')).toBeInTheDocument();
    expect(screen.getByText('Non planifiée')).toBeInTheDocument();
    expect(screen.getByText('Non évalué')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Maintenance 0' }));
    expect(screen.getByText('Aucun événement à afficher')).toBeInTheDocument();
    expect(screen.getByText(/Choisissez « Tout »/)).toBeInTheDocument();
  });

  it('describes an appliance with no history at all', () => {
    render(
      <LifeRecordView
        demo={false}
        now={now}
        record={{
          ...demo,
          equipment: {
            ...demo.equipment,
            state: 'HORS_SERVICE',
            acquisitionDate: null,
            commissionedOn: null,
          },
          interventions: [],
          calibrations: [],
          nonConformities: [],
        }}
      />,
    );
    expect(
      screen.getByText(/Aucune date de mise en service/),
    ).toBeInTheDocument();
    expect(screen.getByText('Aucun étalonnage enregistré')).toBeInTheDocument();
    expect(screen.getByText('Aucune échéance connue')).toBeInTheDocument();
  });
});

describe('connected life record', () => {
  it('loads the record through the gateway after authentication', async () => {
    vi.mocked(loadLifeRecord).mockResolvedValue({
      ...demo,
      equipment: { ...demo.equipment, id: 12, code: 'CAC-CHIM-HPLC-002' },
    });
    render(<LifeRecordPage id={12} demo={false} onBack={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement de la fiche de vie…',
    );
    expect(
      await screen.findByText('CAC-CHIM-HPLC-002', { selector: '.page-code' }),
    ).toBeInTheDocument();
    expect(vi.mocked(loadLifeRecord).mock.calls[0][0]).toBe(12);
    expect(screen.getByText(/fiche=12/)).toBeInTheDocument();
  });

  it('offers a retry when the record cannot be read', async () => {
    vi.mocked(loadLifeRecord)
      .mockRejectedValueOnce(new Error('Ressource introuvable.'))
      .mockResolvedValueOnce(demo);
    render(<LifeRecordPage id={404} demo={false} onBack={vi.fn()} />);
    expect(
      await screen.findByRole('heading', { name: 'Fiche de vie indisponible' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ressource introuvable.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: demo.equipment.name }),
      ).toBeInTheDocument(),
    );
  });
});
