// Local end-to-end check of the equipment life record (SCRUM-84/107/100).
// Uses only the local demo director account, the real Keycloak screens, the
// gateway and PostgreSQL. Seeds one synthetic appliance with a failure, a
// preventive maintenance, a calibration and a non-conformity, then reads its
// life record in the browser. No token or password is printed.
import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import process from 'node:process';

const project = process.env.LABSPHERE_LOCAL_PROJECT || 'labsphere-local';
const screenshot = process.env.E2E_SCREENSHOT;
const base = 'http://localhost:5173';
const browser = await chromium.launch({
  channel: process.env.E2E_BROWSER_CHANNEL || 'chromium',
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(30000);
const name = `E2E Fiche de vie ${Date.now()}`;

let authorization;
page.on('request', (request) => {
  const header = request.headers().authorization;
  if (header && request.url().includes('/api/v1/')) authorization = header;
});

async function call(method, path, body, headers = {}) {
  const response = await context.request.fetch(`${base}/api/v1/${path}`, {
    method,
    headers: {
      Authorization: authorization,
      Accept: 'application/json, application/problem+json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    data: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  return { status: response.status(), data };
}

async function must(label, promise, accepted = [200, 201, 204]) {
  const result = await promise;
  if (!accepted.includes(result.status)) {
    throw new Error(
      `${label}: HTTP ${result.status} ${result.data?.detail ?? result.data?.title ?? ''}`,
    );
  }
  return result.data;
}

const ifMatch = (entity) => ({ 'If-Match': `"${entity.version}"` });
const idempotent = () => ({ 'Idempotency-Key': randomUUID() });

try {
  await page.goto(`${base}/?module=equipment`);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.locator('#username').fill('demo-equipment-director');
  const password = await readFile(
    new URL(
      `../../.labsphere-local/${project}/equipment-demo/demo-equipment-director_password`,
      import.meta.url,
    ),
    'utf8',
  );
  await page.locator('#password').fill(password.trim());
  await page.locator('#kc-login').click();
  await expect(
    page.getByRole('button', { name: 'Actualiser', exact: true }),
  ).toBeEnabled();
  expect(authorization, 'gateway call carries a bearer token').toBeTruthy();

  await must(
    'pole',
    call('POST', 'equipment-references/poles', {
      code: 'CHIM',
      name: 'Chimie',
    }),
    [201, 409],
  );
  await must(
    'type',
    call('POST', 'equipment-references/types', {
      code: 'HPLC',
      name: 'Chromatographe HPLC',
    }),
    [201, 409],
  );
  const equipment = await must(
    'equipment',
    call(
      'POST',
      'equipments',
      {
        name,
        pole: 'CHIM',
        type: 'HPLC',
        status: 'FONCTIONNEL',
        manufacturer: 'Fabricant E2E',
        model: 'Modèle E2E',
        serialNumber: `E2E-${Date.now()}`,
        acquisitionDate: '2024-01-10',
        commissionedOn: '2024-02-01',
        warrantyUntil: '2026-02-01',
        purchasePrice: 1000,
        location: 'Salle E2E',
        supplier: 'Fournisseur E2E',
        scientificOwner: null,
        technicalOwner: 'Technicien E2E',
      },
      idempotent(),
    ),
  );

  let failure = await must(
    'declare failure',
    call(
      'POST',
      'interventions',
      {
        equipmentId: equipment.id,
        type: 'CORRECTIVE',
        criticality: 'ELEVEE',
        failureAt: '2026-06-02T08:00:00Z',
        description: 'E2E : la pompe ne démarre plus.',
      },
      idempotent(),
    ),
  );
  failure = await must(
    'assign',
    call(
      'POST',
      `interventions/${failure.id}/assignment`,
      { technician: 'demo-equipment-director' },
      ifMatch(failure),
    ),
  );
  failure = await must(
    'start',
    call(
      'POST',
      `interventions/${failure.id}/start`,
      undefined,
      ifMatch(failure),
    ),
  );
  failure = await must(
    'resolve',
    call(
      'POST',
      `interventions/${failure.id}/resolution`,
      { actionTaken: 'E2E : pompe remplacée.', cost: 1500, downtimeHours: 12 },
      ifMatch(failure),
    ),
  );
  // Validation needs a second person (separation of duties, enforced by the
  // API with HTTP 403), so the intervention deliberately stays « Résolue ».
  // A preventive intervention must come from a maintenance plan (HTTP 400).
  const plan = await must(
    'maintenance plan',
    call(
      'POST',
      'maintenance-plans',
      {
        equipmentId: equipment.id,
        label: 'E2E : entretien annuel',
        frequencyDays: 365,
        nextDate: '2027-06-01',
      },
      idempotent(),
    ),
  );
  const preventive = await must(
    'declare preventive',
    call(
      'POST',
      'interventions',
      {
        equipmentId: equipment.id,
        planId: plan.id,
        type: 'PREVENTIVE',
        criticality: 'FAIBLE',
        description: 'E2E : entretien annuel.',
      },
      idempotent(),
    ),
  );
  const calibration = await must(
    'calibration',
    call(
      'POST',
      'calibrations',
      {
        equipmentId: equipment.id,
        calibrationType: 'INTERNE',
        calibrationDate: '2026-09-15',
        remarks: 'E2E : vérification de débit.',
      },
      idempotent(),
    ),
  );
  const nonConformity = await must(
    'non-conformity',
    call(
      'POST',
      'non-conformities',
      {
        equipmentId: equipment.id,
        calibrationId: calibration.id,
        origin: 'ETALONNAGE',
        gravity: 'MAJEURE',
        description: 'E2E : débit hors tolérance.',
      },
      idempotent(),
    ),
  );

  // Read the record through the interface, starting from the register.
  await page.goto(`${base}/?module=equipment&q=${encodeURIComponent(name)}`);
  await page
    .getByRole('button', { name: `Fiche de vie ${equipment.code}` })
    .click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`fiche=${equipment.id}`));
  await expect(page.getByText('Mise en service').first()).toBeVisible();
  await expect(page.getByText('Panne déclarée').first()).toBeVisible();
  if (failure.returnedToServiceAt)
    await expect(page.getByText('Remise en service').first()).toBeVisible();
  await expect(page.getByText('Maintenance préventive').first()).toBeVisible();
  await expect(page.getByText('Non-conformité ouverte').first()).toBeVisible();
  for (const code of [
    failure.code,
    preventive.code,
    calibration.code,
    nonConformity.code,
  ]) {
    await expect(page.getByText(code, { exact: true }).first()).toBeVisible();
  }
  await expect(page.getByText(/Historique incomplet/)).toHaveCount(0);
  await expect(
    page.getByRole('img', {
      name: `QR code vers la fiche de vie ${equipment.code}`,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(`${base}/?module=equipment&fiche=${equipment.id}`),
  ).toBeVisible();

  // The address encoded in the QR opens the same record after a full reload.
  await page.goto(`${base}/?module=equipment&fiche=${equipment.id}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.getByRole('tab', { name: /Étalonnage/ }).click();
  await expect(page.getByText(calibration.code, { exact: true })).toBeVisible();
  if (screenshot) {
    await page.getByRole('tab', { name: /Tout/ }).click();
    await page.screenshot({ path: screenshot, fullPage: true });
  }
  console.log(`LIFE_RECORD_E2E_PASSED ${equipment.code}`);
} catch (error) {
  console.error(`LIFE_RECORD_E2E_FAILED ${error.message.split('\n')[0]}`);
  if (screenshot)
    await page.screenshot({ path: screenshot, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
