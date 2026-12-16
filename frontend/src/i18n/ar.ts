import { arCalibration } from './ar-calibration';
import { arCommon } from './ar-common';
import { arDashboard } from './ar-dashboard';
import { arEquipment } from './ar-equipment';
import { arIntegration } from './ar-integration';
import { arLanding } from './ar-landing';
import { arOperations } from './ar-operations';

/**
 * Arabic translations, keyed by the French text of the interface (SCRUM-108).
 * Placeholders such as {count} must be kept; i18n.test.ts checks every key.
 */
export const ar: Record<string, string> = {
  ...arCommon,
  ...arLanding,
  ...arEquipment,
  ...arOperations,
  ...arCalibration,
  ...arDashboard,
  ...arIntegration,
};
