import { t } from './i18n'; /**
 * Which screens each laboratory role sees in the interface.
 *
 * This mirrors the authorization already enforced by the services
 * (EquipmentActor, MaintenanceActor, CalibrationActor, StockActor) and the
 * menu agreed with the team. It is a convenience layer only: hiding a menu
 * entry never replaces the server-side check, which still answers 403.
 */

export const ROLES = [
  'DIRECTEUR',
  'QUALITE',
  'RESPONSABLE_POLE',
  'TECHNICIEN',
  'UTILISATEUR',
] as const;

export type Role = (typeof ROLES)[number];

export type AppModule =
  | 'dashboard'
  | 'equipment'
  | 'maintenance'
  | 'calibration'
  | 'stock'
  | 'document'
  | 'notification'
  | 'audit'
  | 'health';

export const ROLE_LABELS: Record<Role, string> = {
  DIRECTEUR: t('Directeur'),
  QUALITE: t('Qualité'),
  RESPONSABLE_POLE: t('Responsable de pôle'),
  TECHNICIEN: t('Technicien'),
  UTILISATEUR: t('Utilisateur'),
};

/** Short, plain description used on the public page and in the user menu. */
export const ROLE_SUMMARIES: Record<Role, string> = {
  DIRECTEUR: t(
    'Pilote tout le centre : indicateurs, registre complet, archives et référentiels.',
  ),
  QUALITE: t(
    'Consulte tous les pôles, décide de la conformité des étalonnages et suit les non-conformités.',
  ),
  RESPONSABLE_POLE: t(
    'Gère les équipements, les interventions et les plans de son pôle.',
  ),
  TECHNICIEN: t(
    'Déclare et réalise les interventions, saisit les mesures et les sorties de stock de son pôle.',
  ),
  UTILISATEUR: t(
    'Consulte les équipements de son pôle, les documents et les alertes.',
  ),
};

const ALL: Role[] = [...ROLES];
const OPERATIONS: Role[] = [
  'DIRECTEUR',
  'QUALITE',
  'RESPONSABLE_POLE',
  'TECHNICIEN',
];

export const MODULE_ACCESS: Record<AppModule, Role[]> = {
  dashboard: ['DIRECTEUR', 'QUALITE'],
  equipment: ALL,
  maintenance: OPERATIONS,
  calibration: OPERATIONS,
  stock: OPERATIONS,
  document: ALL,
  notification: ALL,
  audit: ['DIRECTEUR', 'QUALITE'],
  health: ['DIRECTEUR'],
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** The laboratory roles of a token, ignoring Keycloak technical roles. */
export function laboratoryRoles(roles: readonly string[]): Role[] {
  return ROLES.filter((role) => roles.includes(role));
}

/** Highest role for display: a director who is also a technician is a director. */
export function primaryRole(roles: readonly string[]): Role | null {
  return laboratoryRoles(roles)[0] ?? null;
}

export function canAccess(module: string, roles: readonly string[]) {
  const allowed = MODULE_ACCESS[module as AppModule];
  return Boolean(allowed?.some((role) => roles.includes(role)));
}

export function allowedModules(roles: readonly string[]): AppModule[] {
  return (Object.keys(MODULE_ACCESS) as AppModule[]).filter((module) =>
    canAccess(module, roles),
  );
}

/** Where a person lands after signing in. */
export function homeModule(roles: readonly string[]): AppModule {
  return canAccess('dashboard', roles) ? 'dashboard' : 'equipment';
}
