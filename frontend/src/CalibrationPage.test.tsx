import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './gateway';
import { CalibrationPage } from './CalibrationPage';
import { listDocuments, type DocumentItem } from './documentApi';
import {
  addCorrectiveAction,
  analyseNonConformity,
  calibrationMeasures,
  calibrationSignature,
  completeCorrectiveAction,
  decideCalibration,
  getCalibration,
  getNonConformity,
  listCalibrationPlans,
  listCalibrations,
  listNonConformities,
  nonConformityActions,
  recordMeasures,
  requestNonConformityVerification,
  startNonConformityActions,
  submitCalibration,
  verifyNonConformity,
  type Calibration,
  type CalibrationPlan,
  type Measure,
  type NonConformity,
  type Page,
} from './calibrationApi';

vi.mock('./AuthGate', () => ({
  AuthGate: ({ children }: { children: (roles: string[]) => unknown }) =>
    children(['QUALITE', 'DIRECTEUR']),
}));

vi.mock('./documentApi', () => ({
  listDocuments: vi.fn(),
  uploadDocument: vi.fn(),
  downloadDocument: vi.fn(),
}));
vi.mock('./calibrationApi', () => ({
  listCalibrations: vi.fn(),
  getCalibration: vi.fn(),
  calibrationMeasures: vi.fn(),
  calibrationSignature: vi.fn(),
  recordMeasures: vi.fn(),
  submitCalibration: vi.fn(),
  decideCalibration: vi.fn(),
  listCalibrationPlans: vi.fn(),
  listNonConformities: vi.fn(),
  getNonConformity: vi.fn(),
  nonConformityActions: vi.fn(),
  analyseNonConformity: vi.fn(),
  addCorrectiveAction: vi.fn(),
  completeCorrectiveAction: vi.fn(),
  startNonConformityActions: vi.fn(),
  requestNonConformityVerification: vi.fn(),
  verifyNonConformity: vi.fn(),
}));

const calibration: Calibration = {
  id: 5,
  code: 'CAL-2026-005',
  equipmentId: 4,
  equipmentCode: 'RAMAN-01',
  pole: 'CHIM',
  planId: 2,
  standardId: 1,
  calibrationType: 'RAMAN',
  calibrationDate: '2026-11-05',
  operator: 'tech-1',
  status: 'SAISI',
  conformity: 'NON_EVALUE',
  globalUncertainty: 0.05,
  decidedBy: null,
  decidedAt: null,
  signatureHash: null,
  nextDate: '2027-05-05',
  certificateDocumentId: null,
  remarks: 'Vérification annuelle.',
  version: 3,
  createdAt: '2026-11-05T09:00:00',
  updatedAt: '2026-11-05T10:00:00',
};

const measure: Measure = {
  parameter: 'Intensité Raman',
  referenceValue: 100,
  measuredValue: 100.1,
  deviation: 0.1,
  tolerance: 0.5,
  unit: 'u.a.',
  uncertainty: 0.02,
  conforming: true,
};

const nonConformity: NonConformity = {
  id: 8,
  code: 'NC-2026-008',
  equipmentId: 4,
  equipmentCode: 'RAMAN-01',
  pole: 'CHIM',
  calibrationId: 5,
  interventionId: null,
  origin: 'ETALONNAGE',
  gravity: 'MAJEURE',
  description: 'Dérive supérieure à la tolérance.',
  cause: 'Cause racine',
  impactAnalysis: 'Impact limité',
  status: 'EN_ANALYSE',
  openedBy: 'qualite',
  openedAt: '2026-11-06T08:00:00',
  closedBy: null,
  closedAt: null,
  version: 2,
  updatedAt: '2026-11-06T09:00:00',
};

const plan: CalibrationPlan = {
  id: 2,
  equipmentId: 4,
  equipmentCode: 'RAMAN-01',
  pole: 'CHIM',
  calibrationType: 'RAMAN',
  parameter: 'Intensité',
  standardId: 1,
  tolerance: 0.5,
  unit: 'u.a.',
  periodicityDays: 180,
  nextDueDate: '2027-05-05',
  active: true,
  version: 1,
  createdAt: '2026-01-01T08:00:00',
  updatedAt: '2026-01-01T08:00:00',
};

function page<T>(items: T[], total = items.length): Page<T> {
  return { items, total, page: 1, size: 20 };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listCalibrations).mockResolvedValue(page([calibration]));
  vi.mocked(getCalibration).mockResolvedValue(calibration);
  vi.mocked(calibrationMeasures).mockResolvedValue([measure]);
  vi.mocked(calibrationSignature).mockResolvedValue({
    code: calibration.code,
    signatureHash: 'abc123',
    valid: true,
  });
  vi.mocked(listNonConformities).mockResolvedValue(page([nonConformity]));
  vi.mocked(getNonConformity).mockResolvedValue(nonConformity);
  vi.mocked(nonConformityActions).mockResolvedValue([
    {
      id: 3,
      nonConformityId: 8,
      type: 'CORRECTIVE',
      description: 'Reformer le détecteur',
      responsible: 'qualite',
      dueDate: '2026-12-01',
      done: false,
      doneBy: null,
      doneAt: null,
    },
  ]);
  vi.mocked(listCalibrationPlans).mockResolvedValue(page([plan]));
  vi.mocked(recordMeasures).mockResolvedValue(calibration);
  vi.mocked(submitCalibration).mockResolvedValue({
    ...calibration,
    status: 'EN_VALIDATION',
  });
  vi.mocked(decideCalibration).mockResolvedValue({
    ...calibration,
    status: 'VALIDE',
    conformity: 'CONFORME',
  });
  vi.mocked(analyseNonConformity).mockResolvedValue({
    ...nonConformity,
    status: 'EN_ANALYSE',
    cause: 'Cause',
    impactAnalysis: 'Impact',
  });
  vi.mocked(addCorrectiveAction).mockResolvedValue({
    id: 4,
    nonConformityId: 8,
    type: 'PREVENTIVE',
    description: 'Ajouter un contrôle',
    responsible: 'qualite',
    dueDate: '2026-12-15',
    done: false,
    doneBy: null,
    doneAt: null,
  });
  vi.mocked(completeCorrectiveAction).mockResolvedValue({
    id: 3,
    nonConformityId: 8,
    type: 'CORRECTIVE',
    description: 'Reformer le détecteur',
    responsible: 'qualite',
    dueDate: '2026-12-01',
    done: true,
    doneBy: 'qualite',
    doneAt: '2026-11-09T10:00:00',
  });
  vi.mocked(startNonConformityActions).mockResolvedValue({
    ...nonConformity,
    status: 'ACTIONS_EN_COURS',
  });
  vi.mocked(requestNonConformityVerification).mockResolvedValue({
    ...nonConformity,
    status: 'VERIFICATION',
  });
  vi.mocked(verifyNonConformity).mockResolvedValue({
    ...nonConformity,
    status: 'CLOTUREE',
  });
});

function certificate(overrides: Partial<DocumentItem>): DocumentItem {
  return {
    id: 42,
    name: 'Certificat balance',
    category: 'CERTIFICAT',
    pole: 'CHIM',
    equipmentId: 9,
    archived: false,
    version: 2,
    revision: 2,
    contentType: 'application/pdf',
    size: 1024,
    sha256: 'a'.repeat(64),
    createdBy: 'demo',
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-02T10:00:00Z',
    ...overrides,
  };
}

describe('CalibrationPage', () => {
  it('shows the loading skeleton then the calibration register', async () => {
    let resolve!: (value: Page<Calibration>) => void;
    vi.mocked(listCalibrations).mockReturnValue(
      new Promise((res) => {
        resolve = res;
      }),
    );
    render(<CalibrationPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement des étalonnages',
    );
    resolve(page([calibration]));
    expect(await screen.findByText('CAL-2026-005')).toBeInTheDocument();
    expect(screen.getAllByText('Saisi').length).toBeGreaterThan(0);
    expect(screen.getByText('Non évalué')).toBeInTheDocument();
  });

  it('explains an empty register and permission failures', async () => {
    vi.mocked(listCalibrations).mockResolvedValueOnce(page([], 0));
    const { unmount } = render(<CalibrationPage />);
    expect(
      await screen.findByRole('heading', {
        name: 'Aucun étalonnage pour ces filtres',
      }),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(listCalibrations).mockRejectedValue(
      new ApiError('Qualité interdite', { status: 403 }),
    );
    render(<CalibrationPage />);
    expect(
      await screen.findByRole('heading', { name: 'Accès non autorisé' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Qualité interdite')).toBeInTheDocument();
  });

  it('opens a calibration, shows measures and records a new set', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CAL-2026-005' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'CAL-2026-005' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Intensité Raman')).toBeInTheDocument();
    expect(screen.getByText('Vérification annuelle.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Saisir les mesures/ }));
    expect(screen.getByLabelText('Paramètre 1')).toHaveValue('Intensité Raman');
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer les mesures' }),
    );
    await waitFor(() =>
      expect(recordMeasures).toHaveBeenCalledWith(
        5,
        3,
        [expect.objectContaining({ parameter: 'Intensité Raman' })],
        0.05,
      ),
    );
    expect(
      await screen.findByText('Mesures enregistrées.'),
    ).toBeInTheDocument();
  });

  it('signs a quality decision when the calibration is under validation', async () => {
    vi.mocked(listCalibrations).mockResolvedValue(
      page([{ ...calibration, status: 'EN_VALIDATION' }]),
    );
    vi.mocked(getCalibration).mockResolvedValue({
      ...calibration,
      status: 'EN_VALIDATION',
    });
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CAL-2026-005' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /Déclarer conforme/ }),
    );
    await waitFor(() =>
      expect(decideCalibration).toHaveBeenCalledWith(5, 3, 'CONFORME'),
    );
    expect(
      await screen.findByText('Décision CONFORME signée.'),
    ).toBeInTheDocument();
  });

  it('lists non-conformities and their CAPA actions', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    expect(await screen.findByText('NC-2026-008')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir NC-2026-008' }));
    expect(
      await screen.findByRole('dialog', { name: 'NC-2026-008' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Reformer le détecteur')).toBeInTheDocument();
    expect(screen.getAllByText('Majeure').length).toBeGreaterThan(0);
  });

  it('lists calibration control plans', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Plans de contrôle' }),
    );
    expect(await screen.findByText('Intensité')).toBeInTheDocument();
    expect(screen.getByText('Tous les 180 jours')).toBeInTheDocument();
  });

  it('applies calibration filters and paginates the register', async () => {
    vi.mocked(listCalibrations).mockResolvedValue(page([calibration], 45));
    render(<CalibrationPage />);
    await screen.findByText('CAL-2026-005');

    fireEvent.change(screen.getByLabelText('Statut'), {
      target: { value: 'EN_VALIDATION' },
    });
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'CHIM' },
    });
    fireEvent.change(screen.getByLabelText('Par page'), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listCalibrations).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'EN_VALIDATION',
          pole: 'CHIM',
          size: 10,
          page: 1,
        }),
        expect.anything(),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() =>
      expect(listCalibrations).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything(),
      ),
    );
  });

  it('submits a calibration with a PDF certificate of the equipment', async () => {
    vi.mocked(listDocuments).mockResolvedValue({
      items: [
        certificate({ id: 41, contentType: 'image/png' }),
        certificate({ id: 42 }),
      ],
      total: 2,
      page: 1,
      size: 20,
    });
    const saisi = { ...calibration, status: 'SAISI' as const };
    vi.mocked(listCalibrations).mockResolvedValue(page([saisi]));
    vi.mocked(getCalibration).mockResolvedValue(saisi);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CAL-2026-005' }),
    );
    await screen.findByRole('dialog', { name: 'CAL-2026-005' });
    fireEvent.click(
      screen.getByRole('button', { name: /Soumettre au contrôle qualité/ }),
    );
    const picker = screen.getByLabelText('Certificat PDF');
    await waitFor(() =>
      expect(
        screen.getByRole('option', { name: /Certificat balance · Version 2/ }),
      ).toBeInTheDocument(),
    );
    // Only PDF certificates linked to this equipment are offered.
    expect(within(picker).getAllByRole('option')).toHaveLength(2);
    expect(listDocuments).toHaveBeenCalledWith(
      { equipmentId: calibration.equipmentId, category: 'CERTIFICAT', page: 1 },
      expect.anything(),
    );
    fireEvent.change(picker, { target: { value: '42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }));
    await waitFor(() =>
      expect(submitCalibration).toHaveBeenCalledWith(5, 3, 42),
    );
    expect(
      await screen.findByText('Étalonnage soumis au contrôle qualité.'),
    ).toBeInTheDocument();
  });

  it('edits, adds and removes measurement points before saving', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CAL-2026-005' }),
    );
    await screen.findByRole('dialog', { name: 'CAL-2026-005' });
    fireEvent.click(screen.getByRole('button', { name: /Saisir les mesures/ }));

    fireEvent.change(screen.getByLabelText('Paramètre 1'), {
      target: { value: 'Débit' },
    });
    fireEvent.change(screen.getByLabelText('Valeur de référence 1'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Valeur mesurée 1'), {
      target: { value: '10.2' },
    });
    fireEvent.change(screen.getByLabelText('Tolérance 1'), {
      target: { value: '0.5' },
    });
    fireEvent.change(screen.getByLabelText('Unité 1'), {
      target: { value: 'mL/min' },
    });
    fireEvent.change(screen.getByLabelText('Incertitude 1'), {
      target: { value: '0.01' },
    });
    fireEvent.change(screen.getByLabelText('Incertitude globale (optionnel)'), {
      target: { value: '0.08' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un point' }));
    fireEvent.change(screen.getByLabelText('Paramètre 2'), {
      target: { value: 'Pression' },
    });
    fireEvent.change(screen.getByLabelText('Valeur de référence 2'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Valeur mesurée 2'), {
      target: { value: '5.1' },
    });
    fireEvent.change(screen.getByLabelText('Tolérance 2'), {
      target: { value: '0.2' },
    });
    fireEvent.change(screen.getByLabelText('Unité 2'), {
      target: { value: 'bar' },
    });
    fireEvent.change(screen.getByLabelText('Incertitude 2'), {
      target: { value: '0.02' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Supprimer la mesure 1' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer les mesures' }),
    );

    await waitFor(() =>
      expect(recordMeasures).toHaveBeenCalledWith(
        5,
        3,
        [
          {
            parameter: 'Pression',
            referenceValue: 5,
            measuredValue: 5.1,
            tolerance: 0.2,
            unit: 'bar',
            uncertainty: 0.02,
          },
        ],
        0.08,
      ),
    );
  });

  it('shows the signed decision fingerprint when available', async () => {
    const signed = {
      ...calibration,
      status: 'VALIDE' as const,
      signatureHash: 'abc123',
    };
    vi.mocked(listCalibrations).mockResolvedValue(page([signed]));
    vi.mocked(getCalibration).mockResolvedValue(signed);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir CAL-2026-005' }),
    );
    expect(await screen.findByText('abc123')).toBeInTheDocument();
    expect(screen.getByText('Empreinte vérifiée')).toBeInTheDocument();
  });

  it('filters non-conformities by status and pole', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    await screen.findByText('NC-2026-008');

    fireEvent.change(screen.getByLabelText('Statut'), {
      target: { value: 'EN_ANALYSE' },
    });
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'CHIM' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listNonConformities).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'EN_ANALYSE',
          pole: 'CHIM',
          page: 1,
        }),
        expect.anything(),
      ),
    );
  });

  it('records the root cause and impact analysis', async () => {
    const openNc = { ...nonConformity, status: 'OUVERTE' as const };
    vi.mocked(listNonConformities).mockResolvedValue(page([openNc]));
    vi.mocked(getNonConformity).mockResolvedValue(openNc);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir NC-2026-008' }),
    );
    await screen.findByRole('dialog', { name: 'NC-2026-008' });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Analyser la cause et l’impact',
      }),
    );
    fireEvent.change(screen.getByLabelText('Cause racine'), {
      target: { value: 'Dérive du détecteur' },
    });
    fireEvent.change(screen.getByLabelText('Analyse d’impact'), {
      target: { value: 'Résultats à recontrôler' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer l’analyse' }),
    );

    await waitFor(() =>
      expect(analyseNonConformity).toHaveBeenCalledWith(
        8,
        2,
        'Dérive du détecteur',
        'Résultats à recontrôler',
      ),
    );
    expect(await screen.findByText('Analyse enregistrée.')).toBeInTheDocument();
  });

  it('adds and completes a corrective action', async () => {
    const analysing = { ...nonConformity, status: 'EN_ANALYSE' as const };
    vi.mocked(listNonConformities).mockResolvedValue(page([analysing]));
    vi.mocked(getNonConformity).mockResolvedValue(analysing);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir NC-2026-008' }),
    );
    await screen.findByRole('dialog', { name: 'NC-2026-008' });

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une action' }));
    fireEvent.change(screen.getByLabelText('Type'), {
      target: { value: 'PREVENTIVE' },
    });
    fireEvent.change(screen.getByLabelText('Responsable'), {
      target: { value: 'qualite' },
    });
    fireEvent.change(screen.getByLabelText('Échéance'), {
      target: { value: '2026-12-15' },
    });
    fireEvent.change(screen.getByLabelText('Description de l’action'), {
      target: { value: 'Ajouter un contrôle mensuel' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’action' }));

    await waitFor(() =>
      expect(addCorrectiveAction).toHaveBeenCalledWith(8, {
        type: 'PREVENTIVE',
        description: 'Ajouter un contrôle mensuel',
        responsible: 'qualite',
        dueDate: '2026-12-15',
      }),
    );
    expect(await screen.findByText('Action ajoutée.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    await waitFor(() =>
      expect(completeCorrectiveAction).toHaveBeenCalledWith(8, 3),
    );
    expect(
      await screen.findByText('Action marquée comme terminée.'),
    ).toBeInTheDocument();
  });

  it('starts the treatment once actions exist', async () => {
    const analysing = { ...nonConformity, status: 'EN_ANALYSE' as const };
    vi.mocked(listNonConformities).mockResolvedValue(page([analysing]));
    vi.mocked(getNonConformity).mockResolvedValue(analysing);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir NC-2026-008' }),
    );
    await screen.findByRole('dialog', { name: 'NC-2026-008' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Démarrer le traitement' }),
    );
    await waitFor(() =>
      expect(startNonConformityActions).toHaveBeenCalledWith(8, 2),
    );
    expect(
      await screen.findByText('Traitement des actions démarré.'),
    ).toBeInTheDocument();
  });

  it('requests verification when every action is done', async () => {
    const verifying = {
      ...nonConformity,
      status: 'ACTIONS_EN_COURS' as const,
    };
    vi.mocked(listNonConformities).mockResolvedValue(page([verifying]));
    vi.mocked(getNonConformity).mockResolvedValue(verifying);
    vi.mocked(nonConformityActions).mockResolvedValue([
      {
        id: 3,
        nonConformityId: 8,
        type: 'CORRECTIVE',
        description: 'Reformer le détecteur',
        responsible: 'qualite',
        dueDate: '2026-12-01',
        done: true,
        doneBy: 'qualite',
        doneAt: '2026-11-09T10:00:00',
      },
    ]);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir NC-2026-008' }),
    );
    await screen.findByRole('dialog', { name: 'NC-2026-008' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Demander la vérification' }),
    );
    await waitFor(() =>
      expect(requestNonConformityVerification).toHaveBeenCalledWith(8, 2),
    );
    expect(
      await screen.findByText('Vérification demandée.'),
    ).toBeInTheDocument();
  });

  it('closes or rejects the effectiveness verification', async () => {
    const verifying = { ...nonConformity, status: 'VERIFICATION' as const };
    vi.mocked(listNonConformities).mockResolvedValue(page([verifying]));
    vi.mocked(getNonConformity).mockResolvedValue(verifying);
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Non-conformités' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir NC-2026-008' }),
    );
    await screen.findByRole('dialog', { name: 'NC-2026-008' });

    fireEvent.click(
      screen.getByRole('button', { name: 'Vérifier et clôturer' }),
    );
    await waitFor(() =>
      expect(verifyNonConformity).toHaveBeenCalledWith(8, 2, true),
    );
    expect(
      await screen.findByText('Non-conformité clôturée.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Juger inefficace' }));
    await waitFor(() =>
      expect(verifyNonConformity).toHaveBeenLastCalledWith(8, 2, false),
    );
  });

  it('filters control plans by pole and due date', async () => {
    render(<CalibrationPage />);
    fireEvent.click(
      await screen.findByRole('tab', { name: 'Plans de contrôle' }),
    );
    await screen.findByText('Intensité');

    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'CHIM' },
    });
    fireEvent.change(screen.getByLabelText('Échéance'), {
      target: { value: '7' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await waitFor(() =>
      expect(listCalibrationPlans).toHaveBeenLastCalledWith(
        expect.objectContaining({ pole: 'CHIM', dueWithinDays: 7, page: 1 }),
        expect.anything(),
      ),
    );
  });
});
