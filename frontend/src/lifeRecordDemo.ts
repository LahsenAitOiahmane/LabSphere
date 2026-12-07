import type { Calibration, NonConformity } from './calibrationApi';
import { equipmentInput, type Equipment } from './equipmentApi';
import type { LifeRecord } from './lifeRecord';
import type { Intervention } from './maintenanceApi';

import { t } from './i18n';
/**
 * Fictitious life record used only with the explicit `demo=true` flag.
 *
 * It mirrors the structure of the paper « Fiche de vie » used at the CAC (a
 * chiller serviced every September) so the screen can be reviewed without
 * Keycloak or the gateway. Names and values are invented; never present them
 * as laboratory evidence.
 */

const equipment: Equipment = {
  ...equipmentInput(),
  id: 1,
  code: 'CAC-PHY-REF-002',
  name: t('Refroidisseur externe du diffractomètre DRX'),
  pole: 'PHY',
  type: 'REF',
  state: 'FONCTIONNEL',
  manufacturer: t('Fabricant démo'),
  model: t('Chiller 2000'),
  serialNumber: 'DEMO-0002',
  acquisitionDate: '2018-01-22',
  commissionedOn: '2018-03-12',
  warrantyUntil: '2020-03-12',
  location: t('Laboratoire DRX'),
  supplier: t('Fournisseur démo'),
  scientificOwner: t('Responsable scientifique démo'),
  technicalOwner: t('Technicien démo'),
  archived: false,
  version: 7,
  createdAt: '2026-10-20T09:00:00Z',
  updatedAt: '2026-11-03T15:30:00Z',
};

function intervention(
  id: number,
  patch: Partial<Intervention> & Pick<Intervention, 'createdAt' | 'type'>,
): Intervention {
  return {
    id,
    code: `INT-DEMO-${String(id).padStart(3, '0')}`,
    equipmentId: equipment.id,
    equipmentCode: equipment.code,
    pole: equipment.pole,
    planId: patch.type === 'PREVENTIVE' ? 1 : null,
    criticality: patch.type === 'PREVENTIVE' ? 'FAIBLE' : 'ELEVEE',
    status: 'VALIDEE',
    failureAt: null,
    description: t('Changement d’eau du refroidisseur.'),
    declaredBy: t('Technicien démo'),
    technician: t('Technicien démo'),
    validatedBy: t('Responsable de pôle démo'),
    resolvedBy: t('Technicien démo'),
    providerId: null,
    actionTaken: t('Vidange, rinçage et remplissage ; contrôle RAS.'),
    cost: null,
    downtimeHours: null,
    startedAt: patch.createdAt,
    endedAt: patch.createdAt,
    returnedToServiceAt: null,
    version: 4,
    updatedAt: patch.createdAt,
    ...patch,
  };
}

const interventions: Intervention[] = [
  intervention(1, { type: 'PREVENTIVE', createdAt: '2019-09-19T09:00:00Z' }),
  intervention(2, { type: 'PREVENTIVE', createdAt: '2020-09-24T09:00:00Z' }),
  intervention(3, { type: 'PREVENTIVE', createdAt: '2021-09-21T09:00:00Z' }),
  intervention(4, { type: 'PREVENTIVE', createdAt: '2022-09-14T09:00:00Z' }),
  intervention(5, {
    type: 'PREVENTIVE',
    createdAt: '2023-09-06T09:00:00Z',
    description: t(
      'Nettoyage du réservoir d’eau et changement d’eau du refroidisseur.',
    ),
  }),
  intervention(6, {
    type: 'CORRECTIVE',
    createdAt: '2024-03-04T08:20:00Z',
    failureAt: '2024-03-04T08:05:00Z',
    description: t(
      'Alarme de débit : la pompe de circulation ne démarre plus.',
    ),
    actionTaken: t(
      'Remplacement de la pompe de circulation et purge du circuit.',
    ),
    cost: 4200,
    downtimeHours: 52,
    returnedToServiceAt: '2024-03-06T12:10:00Z',
  }),
  intervention(7, { type: 'PREVENTIVE', createdAt: '2024-09-10T09:00:00Z' }),
  intervention(8, { type: 'PREVENTIVE', createdAt: '2025-09-09T09:00:00Z' }),
  intervention(9, {
    type: 'CORRECTIVE',
    createdAt: '2026-02-17T10:40:00Z',
    failureAt: '2026-02-17T10:15:00Z',
    description: t('Fuite au raccord de sortie vers le diffractomètre.'),
    actionTaken: t('Remplacement du raccord et du joint ; test de pression.'),
    cost: 1800,
    downtimeHours: 20,
    returnedToServiceAt: '2026-02-18T06:30:00Z',
  }),
  intervention(10, {
    type: 'PREVENTIVE',
    createdAt: '2026-09-08T09:00:00Z',
    cost: 350,
  }),
];

function calibration(
  id: number,
  patch: Partial<Calibration> & Pick<Calibration, 'calibrationDate'>,
): Calibration {
  return {
    id,
    code: `ETA-DEMO-${String(id).padStart(3, '0')}`,
    equipmentId: equipment.id,
    equipmentCode: equipment.code,
    pole: equipment.pole,
    planId: 1,
    standardId: 1,
    calibrationType: t('Vérification de température'),
    operator: t('Technicien démo'),
    status: 'VALIDE',
    conformity: 'CONFORME',
    globalUncertainty: 0.2,
    decidedBy: t('Cellule Qualité démo'),
    decidedAt: `${patch.calibrationDate}T15:00:00Z`,
    signatureHash: null,
    nextDate: null,
    certificateDocumentId: null,
    remarks: null,
    version: 3,
    createdAt: `${patch.calibrationDate}T09:00:00Z`,
    updatedAt: `${patch.calibrationDate}T15:00:00Z`,
    ...patch,
  };
}

const calibrations: Calibration[] = [
  calibration(1, { calibrationDate: '2024-10-02', nextDate: '2025-10-02' }),
  calibration(2, {
    calibrationDate: '2025-10-06',
    nextDate: '2025-11-06',
    status: 'NON_CONFORME',
    conformity: 'NON_CONFORME',
    remarks: t('Écart de +1,4 °C sur la consigne à 18 °C (tolérance ± 1 °C).'),
  }),
  calibration(3, {
    calibrationDate: '2025-11-04',
    nextDate: '2026-12-04',
    remarks: t('Vérification après réglage de la sonde : écart de +0,3 °C.'),
  }),
];

const nonConformities: NonConformity[] = [
  {
    id: 1,
    code: 'NC-DEMO-001',
    equipmentId: equipment.id,
    equipmentCode: equipment.code,
    pole: equipment.pole,
    calibrationId: 2,
    interventionId: null,
    origin: 'ETALONNAGE',
    gravity: 'MAJEURE',
    description: t(
      'Température de consigne hors tolérance lors de la vérification annuelle.',
    ),
    cause: t('Dérive de la sonde de température.'),
    impactAnalysis: t('Aucune analyse DRX réalisée pendant l’écart.'),
    status: 'CLOTUREE',
    openedBy: t('Cellule Qualité démo'),
    openedAt: '2025-10-07T08:30:00Z',
    closedBy: t('Cellule Qualité démo'),
    closedAt: '2025-11-05T10:00:00Z',
    version: 5,
    updatedAt: '2025-11-05T10:00:00Z',
  },
];

export function demoLifeRecord(id: number): LifeRecord {
  return {
    equipment: { ...equipment, id },
    interventions,
    calibrations,
    nonConformities,
    unavailable: [],
    truncated: false,
  };
}
