import { describe, expect, it } from 'vitest';
import {
  allowedModules,
  canAccess,
  homeModule,
  isRole,
  laboratoryRoles,
  primaryRole,
} from './permissions';

describe('role permissions', () => {
  it('gives each role the agreed menu', () => {
    expect(allowedModules(['DIRECTEUR'])).toEqual([
      'dashboard',
      'equipment',
      'maintenance',
      'calibration',
      'stock',
      'document',
      'notification',
      'audit',
      'health',
    ]);
    expect(allowedModules(['QUALITE'])).toEqual([
      'dashboard',
      'equipment',
      'maintenance',
      'calibration',
      'stock',
      'document',
      'notification',
      'audit',
    ]);
    for (const role of ['RESPONSABLE_POLE', 'TECHNICIEN']) {
      expect(allowedModules([role])).toEqual([
        'equipment',
        'maintenance',
        'calibration',
        'stock',
        'document',
        'notification',
      ]);
    }
    expect(allowedModules(['UTILISATEUR'])).toEqual([
      'equipment',
      'document',
      'notification',
    ]);
  });

  it('refuses unknown modules and accounts without a laboratory role', () => {
    expect(canAccess('admin', ['DIRECTEUR'])).toBe(false);
    expect(allowedModules(['offline_access', 'uma_authorization'])).toEqual([]);
    expect(primaryRole(['offline_access'])).toBeNull();
  });

  it('combines roles and picks the most senior one for display', () => {
    expect(allowedModules(['UTILISATEUR', 'TECHNICIEN'])).toContain('stock');
    expect(primaryRole(['TECHNICIEN', 'DIRECTEUR'])).toBe('DIRECTEUR');
    expect(laboratoryRoles(['offline_access', 'QUALITE'])).toEqual(['QUALITE']);
    expect(isRole('QUALITE')).toBe(true);
    expect(isRole('ADMIN')).toBe(false);
  });

  it('sends Direction and Quality to the dashboard, others to the register', () => {
    expect(homeModule(['DIRECTEUR'])).toBe('dashboard');
    expect(homeModule(['QUALITE'])).toBe('dashboard');
    expect(homeModule(['RESPONSABLE_POLE'])).toBe('equipment');
    expect(homeModule(['TECHNICIEN'])).toBe('equipment');
    expect(homeModule(['UTILISATEUR'])).toBe('equipment');
    expect(homeModule([])).toBe('equipment');
  });
});
