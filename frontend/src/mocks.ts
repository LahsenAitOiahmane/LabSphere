import { t } from './i18n'; /**
 * Fixtures for the Documents and Notifications modules.
 *
 * Both backend services only expose bootstrap classes today: no OpenAPI contract
 * exists, so these records are deliberately local, deterministic and labelled as
 * mock data in the interface. Replace this file with API adapters as soon as the
 * contracts are published; never present these records as laboratory evidence.
 */

export type MockDocument = {
  id: string;
  name: string;
  category: 'Certificat' | 'Procédure' | 'Fiche de sécurité' | 'Rapport';
  equipment: string;
  version: string;
  updatedAt: string;
  owner: string;
  status: 'Validé' | 'En revue' | 'Archivé';
};

export type MockNotification = {
  id: string;
  title: string;
  detail: string;
  module: 'Maintenance' | 'Étalonnage' | 'Stock' | 'Qualité';
  severity: 'Critique' | 'À traiter' | 'Information';
  dueAt: string;
  read: boolean;
};

export const mockDocuments: MockDocument[] = [
  {
    id: 'DOC-MOCK-001',
    name: t('Certificat d’étalonnage — spectromètre Raman'),
    category: 'Certificat',
    equipment: 'RAMAN-01',
    version: 'v3.2',
    updatedAt: '2026-11-04',
    owner: t('Cellule Qualité'),
    status: 'Validé',
  },
  {
    id: 'DOC-MOCK-002',
    name: t('Procédure de maintenance préventive — centrifugeuse'),
    category: 'Procédure',
    equipment: 'CENT-04',
    version: 'v1.8',
    updatedAt: '2026-10-28',
    owner: t('Atelier technique'),
    status: 'En revue',
  },
  {
    id: 'DOC-MOCK-003',
    name: t('Fiche de sécurité — acétonitrile'),
    category: 'Fiche de sécurité',
    equipment: 'CHIM-ACN',
    version: 'v5.0',
    updatedAt: '2026-09-16',
    owner: t('Responsable HSE'),
    status: 'Validé',
  },
  {
    id: 'DOC-MOCK-004',
    name: t('Rapport d’essai inter-laboratoires 2026'),
    category: 'Rapport',
    equipment: 'HPLC-02',
    version: 'v1.0',
    updatedAt: '2026-08-21',
    owner: t('Direction scientifique'),
    status: 'Archivé',
  },
];

export const mockNotifications: MockNotification[] = [
  {
    id: 'NTF-MOCK-001',
    title: t('Étalonnage à échéance dans 7 jours'),
    detail: t(
      'Le plan de contrôle du spectromètre Raman arrive à échéance le 17 novembre 2026.',
    ),
    module: 'Étalonnage',
    severity: 'À traiter',
    dueAt: '2026-11-17',
    read: false,
  },
  {
    id: 'NTF-MOCK-002',
    title: t('Stock sous le minimum'),
    detail: t(
      'Trois consommables sont sous leur seuil de réapprovisionnement dans le pôle Chimie.',
    ),
    module: 'Stock',
    severity: 'Critique',
    dueAt: '2026-11-11',
    read: false,
  },
  {
    id: 'NTF-MOCK-003',
    title: t('Intervention validée'),
    detail: t(
      'L’intervention corrective de la centrifugeuse a été validée par la responsable de pôle.',
    ),
    module: 'Maintenance',
    severity: 'Information',
    dueAt: '2026-11-08',
    read: true,
  },
  {
    id: 'NTF-MOCK-004',
    title: t('Action corrective en retard'),
    detail: t(
      'Une action du plan CAPA 2026-014 dépasse sa date d’échéance de deux jours.',
    ),
    module: 'Qualité',
    severity: 'À traiter',
    dueAt: '2026-11-06',
    read: true,
  },
];
