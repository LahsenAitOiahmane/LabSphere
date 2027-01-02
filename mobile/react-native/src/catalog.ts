export type Module = {
  id: string;
  label: string;
  endpoint: string;
  hint: string;
};

/** Gateway paths use the same `/api/v1/` prefix as the web application. */
export const MODULES: Module[] = [
  {
    id: 'equipment',
    label: 'Équipements',
    endpoint: 'equipments?page=1&size=20&archived=false',
    hint: 'Registre et fiches de vie',
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    endpoint: 'interventions?page=1&size=20',
    hint: 'Interventions et plans',
  },
  {
    id: 'calibration',
    label: 'Étalonnage',
    endpoint: 'calibrations?page=1&size=20',
    hint: 'Mesures, décisions et certificats',
  },
  {
    id: 'stock',
    label: 'Stocks',
    endpoint: 'stock-products?page=1&size=20',
    hint: 'Produits, lots et mouvements',
  },
  {
    id: 'document',
    label: 'Documents',
    endpoint: 'documents?page=1&size=20',
    hint: 'Versions et certificats',
  },
  {
    id: 'notification',
    label: 'Alertes',
    endpoint: 'alerts?page=1&size=20',
    hint: 'Alertes et préférences',
  },
  {
    id: 'audit',
    label: 'Journal d’audit',
    endpoint: 'audit/equipment?page=1&size=20',
    hint: 'Traçabilité en lecture seule',
  },
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    endpoint: 'equipments?page=1&size=5&archived=false',
    hint: 'Aperçu rapide des équipements',
  },
];
