/**
 * Deterministic fixtures served by `api()` while the offline demonstration
 * session is active. Shapes mirror the gateway contracts so the existing
 * screens render without a second offline UI. Nothing here is real laboratory
 * evidence and every write is refused.
 */

import { t } from './i18n';
import { OFFLINE_READ_ONLY } from './offline';

type Paged<T> = { items: T[]; total: number; page: number; size: number };

type Intervention = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  planId: number | null;
  type: 'PREVENTIVE' | 'CORRECTIVE';
  criticality: 'CRITIQUE' | 'ELEVEE' | 'MOYENNE' | 'FAIBLE';
  status:
    | 'DECLAREE'
    | 'PRISE_EN_CHARGE'
    | 'EN_COURS'
    | 'RESOLUE'
    | 'VALIDEE'
    | 'ANNULEE';
  failureAt: string | null;
  description: string;
  declaredBy: string;
  technician: string | null;
  validatedBy: string | null;
  resolvedBy: string | null;
  providerId: number | null;
  actionTaken: string | null;
  cost: number | null;
  downtimeHours: number | null;
  startedAt: string | null;
  endedAt: string | null;
  returnedToServiceAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

type MaintenancePlan = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  label: string;
  frequencyDays: number;
  lastDate: string | null;
  nextDate: string;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

type Calibration = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  planId: number | null;
  standardId: number | null;
  calibrationType: string;
  calibrationDate: string;
  operator: string;
  status: 'BROUILLON' | 'SAISI' | 'EN_VALIDATION' | 'VALIDE' | 'NON_CONFORME';
  conformity: 'CONFORME' | 'NON_CONFORME' | 'NON_EVALUE';
  globalUncertainty: number | null;
  decidedBy: string | null;
  decidedAt: string | null;
  signatureHash: string | null;
  nextDate: string | null;
  certificateDocumentId: number | null;
  remarks: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

type CalibrationPlan = {
  id: number;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  calibrationType: string;
  parameter: string;
  standardId: number | null;
  tolerance: number;
  unit: string | null;
  periodicityDays: number;
  nextDueDate: string;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

type NonConformity = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  calibrationId: number | null;
  interventionId: number | null;
  origin: 'ETALONNAGE' | 'VERIFICATION' | 'MAINTENANCE' | 'AUDIT' | 'AUTRE';
  gravity: 'MINEURE' | 'MAJEURE' | 'CRITIQUE';
  description: string;
  cause: string | null;
  impactAnalysis: string | null;
  status:
    'OUVERTE' | 'EN_ANALYSE' | 'ACTIONS_EN_COURS' | 'VERIFICATION' | 'CLOTUREE';
  openedBy: string;
  openedAt: string;
  closedBy: string | null;
  closedAt: string | null;
  version: number;
  updatedAt: string;
};

type Product = {
  id: number;
  reference: string;
  name: string;
  type: 'CHIMIQUE' | 'CONSOMMABLE' | 'PIECE_DETACHEE';
  unit: string;
  manufacturerReference: string | null;
  location: string | null;
  minimumStock: number;
  currentStock: number;
  level: 'NORMAL' | 'FAIBLE' | 'CRITIQUE';
  chemical: {
    formula: string | null;
    casNumber: string | null;
    hazardPictograms: string | null;
    storageClass: string | null;
    incompatibilities: string | null;
    safetyDataSheetId: number | null;
  } | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

type Lot = {
  id: number;
  productId: number;
  lotNumber: string;
  receivedOn: string;
  expiresOn: string | null;
  initialQuantity: number;
  available: number;
  location: string | null;
};

type Movement = {
  id: number;
  productId: number;
  lotId: number | null;
  type: 'ENTREE' | 'SORTIE' | 'AJUSTEMENT';
  quantity: number;
  balanceAfter: number;
  reason: string | null;
  interventionId: number | null;
  actor: string;
  at: string;
};

const AT = '2026-11-11T09:00:00.000Z';

const interventions: Intervention[] = [
  {
    id: 1,
    code: 'INT-DEMO-001',
    equipmentId: 1,
    equipmentCode: 'DEMO-CHIM-RAMAN-001',
    pole: 'CHIM',
    planId: null,
    type: 'CORRECTIVE',
    criticality: 'ELEVEE',
    status: 'EN_COURS',
    failureAt: '2026-11-09T08:15:00.000Z',
    description: t(
      'Dérive du signal observée lors du contrôle quotidien du spectromètre Raman.',
    ),
    declaredBy: 'demo-equipment-technician',
    technician: 'demo-equipment-technician',
    validatedBy: null,
    resolvedBy: null,
    providerId: null,
    actionTaken: null,
    cost: null,
    downtimeHours: null,
    startedAt: '2026-11-09T10:00:00.000Z',
    endedAt: null,
    returnedToServiceAt: null,
    version: 1,
    createdAt: '2026-11-09T08:20:00.000Z',
    updatedAt: '2026-11-09T10:00:00.000Z',
  },
  {
    id: 2,
    code: 'INT-DEMO-002',
    equipmentId: 2,
    equipmentCode: 'DEMO-CHIM-HPLC-002',
    pole: 'CHIM',
    planId: 1,
    type: 'PREVENTIVE',
    criticality: 'MOYENNE',
    status: 'RESOLUE',
    failureAt: null,
    description: t(
      'Maintenance préventive trimestrielle : purge des lignes et remplacement des joints.',
    ),
    declaredBy: 'demo-equipment-technician',
    technician: 'demo-equipment-technician',
    validatedBy: null,
    resolvedBy: 'demo-equipment-technician',
    providerId: null,
    actionTaken: t('Joints remplacés, purge et test de fuite conformes.'),
    cost: 120,
    downtimeHours: 3,
    startedAt: '2026-11-05T08:00:00.000Z',
    endedAt: '2026-11-05T11:00:00.000Z',
    returnedToServiceAt: '2026-11-05T11:30:00.000Z',
    version: 2,
    createdAt: '2026-11-04T16:00:00.000Z',
    updatedAt: '2026-11-05T11:30:00.000Z',
  },
  {
    id: 3,
    code: 'INT-DEMO-003',
    equipmentId: 3,
    equipmentCode: 'DEMO-MICRO-SEM-003',
    pole: 'MICRO',
    planId: null,
    type: 'CORRECTIVE',
    criticality: 'CRITIQUE',
    status: 'VALIDEE',
    failureAt: '2026-10-28T13:45:00.000Z',
    description: t(
      'Camera du microscope électronique indisponible après une coupure secteur.',
    ),
    declaredBy: 'demo-pole-manager',
    technician: 'demo-equipment-technician',
    validatedBy: 'demo-pole-manager',
    resolvedBy: 'demo-equipment-technician',
    providerId: null,
    actionTaken: t(
      'Alimentation stabilisée remplacée et calibration rapide effectuée.',
    ),
    cost: 640,
    downtimeHours: 26,
    startedAt: '2026-10-29T08:00:00.000Z',
    endedAt: '2026-10-30T10:00:00.000Z',
    returnedToServiceAt: '2026-10-30T14:00:00.000Z',
    version: 3,
    createdAt: '2026-10-28T14:00:00.000Z',
    updatedAt: '2026-10-30T14:00:00.000Z',
  },
];

const plans: MaintenancePlan[] = [
  {
    id: 1,
    code: 'MP-DEMO-001',
    equipmentId: 2,
    equipmentCode: 'DEMO-CHIM-HPLC-002',
    pole: 'CHIM',
    label: t('Entretien trimestriel HPLC'),
    frequencyDays: 90,
    lastDate: '2026-11-05',
    nextDate: '2027-02-03',
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
  {
    id: 2,
    code: 'MP-DEMO-002',
    equipmentId: 1,
    equipmentCode: 'DEMO-CHIM-RAMAN-001',
    pole: 'CHIM',
    label: t('Contrôle annuel du laser Raman'),
    frequencyDays: 365,
    lastDate: '2026-06-12',
    nextDate: '2027-06-12',
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
];

const calibrations: Calibration[] = [
  {
    id: 1,
    code: 'CAL-DEMO-001',
    equipmentId: 1,
    equipmentCode: 'DEMO-CHIM-RAMAN-001',
    pole: 'CHIM',
    planId: 1,
    standardId: 1,
    calibrationType: t('Étalonnage spectral'),
    calibrationDate: '2026-11-04',
    operator: 'demo-quality',
    status: 'VALIDE',
    conformity: 'CONFORME',
    globalUncertainty: 0.4,
    decidedBy: 'demo-quality',
    decidedAt: '2026-11-05T09:30:00.000Z',
    signatureHash: 'demo-signature-001',
    nextDate: '2027-11-04',
    certificateDocumentId: 1,
    remarks: null,
    version: 2,
    createdAt: AT,
    updatedAt: '2026-11-05T09:30:00.000Z',
  },
  {
    id: 2,
    code: 'CAL-DEMO-002',
    equipmentId: 2,
    equipmentCode: 'DEMO-CHIM-HPLC-002',
    pole: 'CHIM',
    planId: 2,
    standardId: 2,
    calibrationType: t('Vérification des débits'),
    calibrationDate: '2026-11-06',
    operator: 'demo-equipment-technician',
    status: 'EN_VALIDATION',
    conformity: 'NON_EVALUE',
    globalUncertainty: null,
    decidedBy: null,
    decidedAt: null,
    signatureHash: null,
    nextDate: null,
    certificateDocumentId: null,
    remarks: t('En attente de la décision qualité.'),
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
  {
    id: 3,
    code: 'CAL-DEMO-003',
    equipmentId: 3,
    equipmentCode: 'DEMO-MICRO-SEM-003',
    pole: 'MICRO',
    planId: null,
    standardId: null,
    calibrationType: t('Contrôle magnétique'),
    calibrationDate: '2026-10-20',
    operator: 'demo-quality',
    status: 'NON_CONFORME',
    conformity: 'NON_CONFORME',
    globalUncertainty: 1.2,
    decidedBy: 'demo-quality',
    decidedAt: '2026-10-22T10:00:00.000Z',
    signatureHash: 'demo-signature-003',
    nextDate: null,
    certificateDocumentId: null,
    remarks: t('Une non-conformité a été ouverte.'),
    version: 2,
    createdAt: AT,
    updatedAt: '2026-10-22T10:00:00.000Z',
  },
];

const calibrationPlans: CalibrationPlan[] = [
  {
    id: 1,
    equipmentId: 1,
    equipmentCode: 'DEMO-CHIM-RAMAN-001',
    pole: 'CHIM',
    calibrationType: t('Étalonnage spectral'),
    parameter: t('Décalage spectral'),
    standardId: 1,
    tolerance: 2,
    unit: 'cm-1',
    periodicityDays: 365,
    nextDueDate: '2027-11-04',
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
  {
    id: 2,
    equipmentId: 2,
    equipmentCode: 'DEMO-CHIM-HPLC-002',
    pole: 'CHIM',
    calibrationType: t('Vérification des débits'),
    parameter: t('Débit'),
    standardId: 2,
    tolerance: 0.05,
    unit: 'mL/min',
    periodicityDays: 180,
    nextDueDate: '2027-05-06',
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
];

const nonConformities: NonConformity[] = [
  {
    id: 1,
    code: 'NC-DEMO-001',
    equipmentId: 3,
    equipmentCode: 'DEMO-MICRO-SEM-003',
    pole: 'MICRO',
    calibrationId: 3,
    interventionId: 3,
    origin: 'ETALONNAGE',
    gravity: 'MAJEURE',
    description: t(
      'Écart de mesure supérieur à la tolérance sur le contrôle magnétique.',
    ),
    cause: t('Alimentation instable.'),
    impactAnalysis: t(
      'Résultats du 21 au 28 octobre à réévaluer avant toute publication.',
    ),
    status: 'ACTIONS_EN_COURS',
    openedBy: 'demo-quality',
    openedAt: '2026-10-22T10:15:00.000Z',
    closedBy: null,
    closedAt: null,
    version: 2,
    updatedAt: '2026-10-29T08:00:00.000Z',
  },
  {
    id: 2,
    code: 'NC-DEMO-002',
    equipmentId: 2,
    equipmentCode: 'DEMO-CHIM-HPLC-002',
    pole: 'CHIM',
    calibrationId: null,
    interventionId: 2,
    origin: 'MAINTENANCE',
    gravity: 'MINEURE',
    description: t('Joint usé détecté lors de la maintenance préventive.'),
    cause: t('Usure normale.'),
    impactAnalysis: null,
    status: 'CLOTUREE',
    openedBy: 'demo-equipment-technician',
    openedAt: '2026-11-05T09:00:00.000Z',
    closedBy: 'demo-quality',
    closedAt: '2026-11-06T09:00:00.000Z',
    version: 3,
    updatedAt: '2026-11-06T09:00:00.000Z',
  },
];

const products: Product[] = [
  {
    id: 1,
    reference: 'CHIM-ACN-001',
    name: t('Acétonitrile HPLC'),
    type: 'CHIMIQUE',
    unit: 'L',
    manufacturerReference: 'ACN-HPLC-2.5L',
    location: 'Armoire solvants · CHIM',
    minimumStock: 4,
    currentStock: 2,
    level: 'CRITIQUE',
    chemical: {
      formula: 'C2H3N',
      casNumber: '75-05-8',
      hazardPictograms: 'GHS02,GHS07',
      storageClass: t('Inflammable'),
      incompatibilities: t('Oxydants forts'),
      safetyDataSheetId: 1,
    },
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
  {
    id: 2,
    reference: 'CON-GANT-002',
    name: t('Gants nitrile taille M'),
    type: 'CONSOMMABLE',
    unit: 'boîte',
    manufacturerReference: null,
    location: 'Sas consommables',
    minimumStock: 10,
    currentStock: 8,
    level: 'FAIBLE',
    chemical: null,
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
  {
    id: 3,
    reference: 'PDR-JOINT-003',
    name: t('Kit de joints HPLC'),
    type: 'PIECE_DETACHEE',
    unit: 'kit',
    manufacturerReference: 'HPLC-SEAL-KIT',
    location: 'Atelier technique',
    minimumStock: 2,
    currentStock: 6,
    level: 'NORMAL',
    chemical: null,
    active: true,
    version: 1,
    createdAt: AT,
    updatedAt: AT,
  },
];

const lots: Lot[] = [
  {
    id: 1,
    productId: 1,
    lotNumber: 'LOT-ACN-2026-11',
    receivedOn: '2026-10-15',
    expiresOn: '2027-04-15',
    initialQuantity: 2.5,
    available: 2,
    location: 'Armoire solvants · CHIM',
  },
  {
    id: 2,
    productId: 2,
    lotNumber: 'LOT-GANT-2026-09',
    receivedOn: '2026-09-01',
    expiresOn: '2027-09-01',
    initialQuantity: 20,
    available: 8,
    location: 'Sas consommables',
  },
];

const movements: Movement[] = [
  {
    id: 1,
    productId: 1,
    lotId: 1,
    type: 'SORTIE',
    quantity: 0.5,
    balanceAfter: 2,
    reason: t('Préparation analytique'),
    interventionId: null,
    actor: 'demo-equipment-technician',
    at: '2026-11-08T10:30:00.000Z',
  },
];

function split(path: string) {
  const [pathname, query = ''] = path.split('?');
  return { pathname: pathname.replace(/^\/+|\/+$/g, ''), query };
}

function pageOf<T>(items: T[], query: string): Paged<T> {
  const params = new URLSearchParams(query);
  const size = Math.max(1, Number(params.get('size')) || 20);
  const page = Math.max(1, Number(params.get('page')) || 1);
  return {
    items: items.slice((page - 1) * size, page * size),
    total: items.length,
    page,
    size,
  };
}

function reading() {
  throw new Error(OFFLINE_READ_ONLY);
}

function route(path: string): unknown {
  const { pathname, query } = split(path);
  const params = new URLSearchParams(query);
  const parts = pathname.split('/');
  const [resource, id, action] = parts;

  if (resource === 'interventions') {
    if (id && action === 'history')
      return [
        {
          from: 'DECLAREE',
          to: 'EN_COURS',
          by: 'demo-equipment-technician',
          at: '2026-11-09T10:00:00.000Z',
          comment: null,
        },
      ];
    if (id && action === 'parts') return [];
    if (id) return interventions.find((item) => item.id === Number(id)) ?? null;
    const status = params.get('status');
    const pole = params.get('pole');
    return pageOf(
      interventions.filter(
        (item) =>
          (!status || item.status === status) && (!pole || item.pole === pole),
      ),
      query,
    );
  }

  if (resource === 'maintenance-plans') return pageOf(plans, query);

  if (resource === 'calibrations') {
    if (id && action === 'measures')
      return [
        {
          parameter: t('Décalage spectral'),
          referenceValue: 100,
          measuredValue: 100.4,
          deviation: 0.4,
          tolerance: 2,
          unit: 'cm-1',
          uncertainty: 0.2,
          conforming: true,
        },
      ];
    if (id && action === 'signature')
      return {
        code: 'CAL-DEMO-001',
        signatureHash: 'demo-signature-001',
        valid: true,
      };
    if (id) return calibrations.find((item) => item.id === Number(id)) ?? null;
    const status = params.get('status');
    const pole = params.get('pole');
    return pageOf(
      calibrations.filter(
        (item) =>
          (!status || item.status === status) && (!pole || item.pole === pole),
      ),
      query,
    );
  }

  if (resource === 'calibration-plans') return pageOf(calibrationPlans, query);

  if (resource === 'non-conformities') {
    if (id && action === 'actions')
      return [
        {
          id: 1,
          nonConformityId: 1,
          type: 'CORRECTIVE',
          description: t('Remplacer l’alimentation stabilisée.'),
          responsible: 'demo-equipment-technician',
          dueDate: '2026-11-15',
          done: true,
          doneBy: 'demo-equipment-technician',
          doneAt: '2026-10-29T08:00:00.000Z',
        },
      ];
    if (id)
      return nonConformities.find((item) => item.id === Number(id)) ?? null;
    const status = params.get('status');
    const pole = params.get('pole');
    return pageOf(
      nonConformities.filter(
        (item) =>
          (!status || item.status === status) && (!pole || item.pole === pole),
      ),
      query,
    );
  }

  if (resource === 'stock-products') {
    if (id && action === 'lots')
      return lots.filter((item) => item.productId === Number(id));
    if (id && action === 'movements')
      return pageOf(
        movements.filter((item) => item.productId === Number(id)),
        query,
      );
    if (id) return products.find((item) => item.id === Number(id)) ?? null;
    const search = (params.get('q') ?? '').toLowerCase();
    const type = params.get('type');
    const below = params.get('belowMinimum') === 'true';
    return pageOf(
      products.filter(
        (item) =>
          (!search ||
            item.name.toLowerCase().includes(search) ||
            item.reference.toLowerCase().includes(search)) &&
          (!type || item.type === type) &&
          (!below || item.level !== 'NORMAL'),
      ),
      query,
    );
  }

  if (resource === 'stock-lots' && id === 'expiring') return lots;

  if (resource === 'documents')
    return pageOf(
      [
        {
          id: 1,
          name: t('Certificat de démonstration — spectromètre Raman'),
          category: 'CERTIFICAT',
          pole: 'CHIM',
          equipmentId: 1,
          archived: false,
          version: 3,
          revision: 2,
          contentType: 'application/pdf',
          size: 240_000,
          sha256: '0'.repeat(64),
          createdBy: 'demo-quality',
          createdAt: AT,
          updatedAt: AT,
        },
      ],
      query,
    );

  if (resource === 'alerts')
    return pageOf(
      [
        {
          id: 1,
          type: 'STOCK_BELOW_MINIMUM',
          level: 'ROUGE',
          pole: 'CHIM',
          entityType: 'PRODUCT',
          entityId: 1,
          message: t('Acétonitrile sous le seuil de réapprovisionnement.'),
          status: 'OUVERTE',
          acknowledgedBy: null,
          acknowledgedAt: null,
          version: 1,
          createdAt: AT,
        },
      ],
      query,
    );

  if (resource === 'notification-preferences')
    return id === 'digest'
      ? { weeklyDigest: false }
      : { email: false, address: null };

  if (resource === 'equipment-references')
    return id === 'poles'
      ? [
          { id: 1, code: 'CHIM', name: t('Chimie') },
          { id: 2, code: 'MICRO', name: t('Microscopie') },
        ]
      : [
          { id: 1, code: 'SPECTRO', name: t('Spectrométrie') },
          { id: 2, code: 'CHROMATO', name: t('Chromatographie') },
        ];

  if (resource === 'equipments') return pageOf([], query);

  if (resource === 'audit') return pageOf([], query);

  throw new Error(t('Cette fonction n’est pas disponible en mode hors ligne.'));
}

/** Serves a mock response for a relative `/api/v1/` path. */
export async function offlineApi<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (method !== 'GET') {
    reading();
  }
  return route(path) as T;
}
