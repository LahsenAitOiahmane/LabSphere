// SCRUM-88 : non-conformité et actions correctives (CAPA), dans l'interface.
// Critère : « Given un étalonnage non conforme When validé Then une fiche de
// non-conformité (NC-AAAA-NNN) avec plan d'action corrective et échéance est
// ouverte. » Le directeur saisit un étalonnage hors tolérance ; la Qualité le
// déclare non conforme ; la fiche NC s'ouvre automatiquement ; la Qualité
// analyse, ajoute une action corrective avec échéance, la termine, puis vérifie
// et clôture. La fiche de vie de l'appareil garde toute l'histoire.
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
  uploadCertificate,
} from './support.mjs';

const browser = await openBrowser();
const stamp = Date.now();
try {
  const director = await session(browser, 'demo-equipment-director');
  const equipment = await createEquipment(director, `E2E CAPA HPLC ${stamp}`);
  let calibration = await director.must(
    'calibration',
    'POST',
    'calibrations',
    {
      equipmentId: equipment.id,
      calibrationType: 'INTERNE',
      calibrationDate: isoDay(),
      remarks: 'E2E : débit hors tolérance attendu.',
    },
    idempotent(),
  );
  calibration = await director.must(
    'out-of-tolerance measures',
    'PUT',
    `calibrations/${calibration.id}/measures`,
    {
      measures: [
        {
          parameter: 'Débit',
          referenceValue: 1.0,
          measuredValue: 2.0,
          tolerance: 0.5,
          unit: 'mL/min',
          uncertainty: 0.05,
        },
      ],
      globalUncertainty: 0.05,
    },
    ifMatch(calibration),
  );
  // A real PDF certificate of this equipment, stored by the document service.
  const certificate = await uploadCertificate(
    director,
    equipment,
    `Certificat d'étalonnage ${stamp}`,
  );
  calibration = await director.must(
    'submission',
    'POST',
    `calibrations/${calibration.id}/submission`,
    { certificateDocumentId: certificate.id },
    ifMatch(calibration),
  );

  // Quality declares it non-conforming in the interface.
  const quality = await session(browser, 'demo-quality');
  const page = quality.page;
  await page.goto(`${base}/?module=calibration`);
  await page
    .getByRole('button', { name: `Ouvrir ${calibration.code}` })
    .click();
  await page.getByRole('button', { name: /Déclarer non conforme/ }).click();
  await expect(page.getByText('Décision NON CONFORME signée.')).toBeVisible();

  // The non-conformity record was opened automatically: NC-AAAA-NNN.
  const records = await quality.must(
    'non-conformities',
    'GET',
    `non-conformities?equipmentId=${equipment.id}&page=1&size=20`,
  );
  const nc = records.items.find(
    (entry) => entry.calibrationId === calibration.id,
  );
  expect(nc, 'fiche NC ouverte automatiquement').toBeTruthy();
  expect(nc.code).toMatch(/^NC-\d{4}-\d{3}$/);
  expect(nc.status).toBe('OUVERTE');
  expect(nc.origin).toBe('ETALONNAGE');

  // CAPA workflow, entirely in the interface.
  await page.goto(`${base}/?module=calibration`);
  await page.getByRole('tab', { name: /Non-conformités/ }).click();
  await page.getByRole('button', { name: `Ouvrir ${nc.code}` }).click();
  const drawer = page.getByRole('dialog');
  await drawer
    .getByRole('button', { name: 'Analyser la cause et l’impact' })
    .click();
  await drawer
    .getByLabel('Cause racine')
    .fill('E2E : sonde de débit encrassée.');
  await drawer
    .getByLabel('Analyse d’impact')
    .fill('E2E : aucune analyse rendue pendant l’écart.');
  await drawer.getByRole('button', { name: 'Enregistrer l’analyse' }).click();

  await drawer.getByRole('button', { name: /Ajouter une action/ }).click();
  await drawer.getByLabel('Responsable').fill('Responsable Chimie');
  await drawer.getByLabel('Échéance').fill(isoDay(15));
  await drawer
    .getByLabel('Description de l’action')
    .fill('E2E : nettoyer puis réétalonner la sonde de débit.');
  await drawer.getByRole('button', { name: 'Ajouter l’action' }).click();
  await expect(
    drawer.getByText('E2E : nettoyer puis réétalonner la sonde de débit.'),
  ).toBeVisible();

  await drawer.getByRole('button', { name: 'Démarrer le traitement' }).click();
  await drawer.getByRole('button', { name: 'Terminer' }).click();
  await expect(drawer.getByText('Terminée', { exact: true })).toBeVisible();
  await drawer
    .getByRole('button', { name: 'Demander la vérification' })
    .click();
  await drawer.getByRole('button', { name: /Vérifier et clôturer/ }).click();
  await expect(
    drawer.getByText('Non-conformité clôturée.', { exact: true }),
  ).toBeVisible();

  const closed = await quality.must(
    'closed record',
    'GET',
    `non-conformities/${nc.id}`,
  );
  expect(closed.status).toBe('CLOTUREE');
  const actions = await quality.must(
    'actions',
    'GET',
    `non-conformities/${nc.id}/actions`,
  );
  expect(actions).toHaveLength(1);
  expect(actions[0]).toMatchObject({ type: 'CORRECTIVE', done: true });
  expect(actions[0].dueDate).toBe(isoDay(15));

  // The life record keeps the whole story.
  await page.goto(`${base}/?module=equipment&fiche=${equipment.id}`);
  await expect(page.getByText('Non-conformité ouverte').first()).toBeVisible();
  await expect(page.getByText('Non-conformité clôturée').first()).toBeVisible();

  console.log(
    `CAPA_E2E_PASSED ${nc.code}: non conforme -> NC ouverte -> action avec échéance -> clôturée`,
  );
} catch (error) {
  console.error(
    `CAPA_E2E_FAILED ${error.message.split('\n').slice(0, 4).join(' | ')}`,
  );
  if (process.env.E2E_SCREENSHOT_DIR) {
    for (const [index, open] of browser.contexts().entries()) {
      for (const page of open.pages()) {
        await page
          .screenshot({
            path: `${process.env.E2E_SCREENSHOT_DIR}/capa-fail-${index}.png`,
          })
          .catch(() => {});
      }
    }
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
