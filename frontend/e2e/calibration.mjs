// Parcours critique 3 (SCRUM-100) : étalonnage -> certificat -> feux.
// Le directeur planifie un étalonnage à échéance dans 10 jours : le tableau
// de bord de la Qualité l'affiche en ORANGE. L'étalonnage est saisi (mesures,
// certificat) et soumis. La Qualité ouvre l'étalonnage dans l'interface,
// clique « Déclarer conforme » : la décision est signée (empreinte vérifiée),
// le plan est reporté d'un an et la fiche de vie passe au VERT.
import console from 'node:console';
import process from 'node:process';
import {
  base,
  createEquipment,
  expect,
  idempotent,
  ifMatch,
  isoDay,
  openBrowser,
  session,
} from './support.mjs';

const browser = await openBrowser();
const stamp = Date.now();
const parameter = `Débit E2E ${stamp}`;
try {
  const director = await session(browser, 'demo-equipment-director');
  const equipment = await createEquipment(
    director,
    `E2E Étalonnage HPLC ${stamp}`,
  );
  const plan = await director.must('plan', 'POST', 'calibration-plans', {
    equipmentId: equipment.id,
    calibrationType: 'INTERNE',
    parameter,
    tolerance: 0.5,
    unit: 'mL/min',
    periodicityDays: 365,
    nextDueDate: isoDay(10),
  });

  let calibration = await director.must(
    'calibration',
    'POST',
    'calibrations',
    {
      equipmentId: equipment.id,
      planId: plan.id,
      calibrationType: 'INTERNE',
      calibrationDate: isoDay(),
      remarks: 'E2E : vérification annuelle du débit.',
    },
    idempotent(),
  );
  calibration = await director.must(
    'measures',
    'PUT',
    `calibrations/${calibration.id}/measures`,
    {
      measures: [
        {
          parameter,
          referenceValue: 1.0,
          measuredValue: 1.2,
          tolerance: 0.5,
          unit: 'mL/min',
          uncertainty: 0.05,
        },
      ],
      globalUncertainty: 0.05,
    },
    ifMatch(calibration),
  );
  calibration = await director.must(
    'submission with certificate',
    'POST',
    `calibrations/${calibration.id}/submission`,
    { certificateDocumentId: 1 },
    ifMatch(calibration),
  );
  expect(calibration.status).toBe('EN_VALIDATION');

  // Quality sees the deadline in orange before deciding.
  const quality = await session(browser, 'demo-quality');
  const page = quality.page;
  await page.goto(`${base}/?module=dashboard`);
  const priorities = page.getByRole('region', {
    name: 'À traiter en priorité',
  });
  const due = priorities.getByRole('listitem').filter({ hasText: parameter });
  await expect(due).toBeVisible();
  await expect(due.getByText('Orange', { exact: true })).toBeVisible();

  // Quality decides in the interface; the decision is signed.
  await page.goto(`${base}/?module=calibration`);
  await page
    .getByRole('button', { name: `Ouvrir ${calibration.code}` })
    .click();
  await page.getByRole('button', { name: /Déclarer conforme/ }).click();
  await expect(page.getByText('Décision CONFORME signée.')).toBeVisible();
  await expect(page.getByText('Empreinte vérifiée')).toBeVisible();

  const signature = await quality.must(
    'signature',
    'GET',
    `calibrations/${calibration.id}/signature`,
  );
  expect(signature.valid).toBe(true);

  // Feux: the plan moved one year ahead, the life record is green.
  await page.goto(`${base}/?module=dashboard`);
  await expect(
    page
      .getByRole('region', { name: 'À traiter en priorité' })
      .getByRole('listitem')
      .filter({ hasText: parameter }),
  ).toHaveCount(0);
  await page.goto(`${base}/?module=equipment&fiche=${equipment.id}`);
  const rail = page.getByRole('list', { name: 'Situation actuelle' });
  await expect(rail.getByText('Vert · à jour')).toBeVisible();
  await expect(page.getByText(calibration.code).first()).toBeVisible();

  console.log(
    `CALIBRATION_E2E_PASSED ${calibration.code}: orange -> décision signée -> vert`,
  );
} catch (error) {
  console.error(`CALIBRATION_E2E_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
