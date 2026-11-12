// Uses only the local demo accounts; leaves synthetic equipment archived for inspection.
import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import process from 'node:process';

const browser = await chromium.launch({
  channel: process.env.E2E_BROWSER_CHANNEL || 'chromium',
});
const context = await browser.newContext();
const page = await context.newPage();
page.setDefaultTimeout(30000);
const name = `E2E Raman ${Date.now()}`;
async function signIn(username) {
  await page.goto('http://localhost:5173/?module=equipment');
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.locator('#username').fill(username);
  const password = await readFile(
    new URL(
      `../../.labsphere-local/${process.env.LABSPHERE_LOCAL_PROJECT || 'labsphere-local'}/equipment-demo/${username}_password`,
      import.meta.url,
    ),
    'utf8',
  );
  await page.locator('#password').fill(password.trim());
  await page.locator('#kc-login').click();
  await expect(
    page.getByRole('button', { name: 'Actualiser', exact: true }),
  ).toBeEnabled();
}
async function signOut() {
  // Signing out lives in the shared user menu (top right).
  await page.getByRole('button', { name: /^Compte :/ }).click();
  await page
    .getByRole('button', { name: 'Se déconnecter', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Se connecter', exact: true }),
  ).toBeVisible();
}
async function catalog(kind, code, label) {
  await page
    .getByText('Administrer les pôles et types (Direction)', { exact: true })
    .click();
  await page.locator('select[name="catalog"]').selectOption(kind);
  await page.getByLabel('Code du référentiel').fill(code);
  await page.getByLabel('Nom du référentiel').fill(label);
  const response = page.waitForResponse(
    (r) =>
      r.url().includes(`/equipment-references/${kind}`) &&
      r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Ajouter au référentiel' }).click();
  expect([201, 409]).toContain((await response).status());
  await page
    .getByText('Administrer les pôles et types (Direction)', { exact: true })
    .click();
}
try {
  await signIn('demo-equipment-director');
  await catalog('poles', 'CHIM', 'Chimie');
  await catalog('types', 'RAMAN', 'Spectromètre Raman');
  await page.getByRole('button', { name: 'Créer un équipement' }).click();
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await page.getByLabel('Pôle de la fiche').selectOption('CHIM');
  await page.getByLabel('Type de la fiche').selectOption('RAMAN');
  await page
    .getByLabel('Localisation', { exact: true })
    .fill('Salle de démonstration');
  await page.getByLabel('Prix d’achat (vide si masqué)').fill('1200');
  const createdResponse = page.waitForResponse(
    (r) => r.url().endsWith('/equipments') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  const created = await createdResponse;
  expect(created.status()).toBe(201);
  const item = await created.json();
  await expect(
    page.getByText('Fiche enregistrée dans PostgreSQL.'),
  ).toBeVisible();
  await page.reload();
  await page.getByLabel('Nom ou code').fill(name);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp('q=' + encodeURIComponent(name).replaceAll('%20', '\\+')),
  );
  const sharedUrl = page.url();
  await page.reload();
  await expect(page.getByLabel('Nom ou code')).toHaveValue(name);
  await expect(
    page.getByRole('button', { name: `Ouvrir ${item.code}`, exact: true }),
  ).toBeVisible();
  await page.getByLabel('Nom ou code').fill('No such E2E equipment');
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await expect(
    page.getByText('Aucun équipement pour ces filtres.'),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Nom ou code')).toHaveValue(name);
  await expect(
    page.getByRole('button', { name: `Ouvrir ${item.code}`, exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel('Nom ou code')).toHaveValue(
    'No such E2E equipment',
  );
  await expect(
    page.getByText('Aucun équipement pour ces filtres.'),
  ).toBeVisible();
  await page.goto(sharedUrl);
  await expect(page.getByLabel('Nom ou code')).toHaveValue(name);
  await page
    .getByRole('button', { name: `Ouvrir ${item.code}`, exact: true })
    .click();
  await expect(page.getByLabel('Localisation', { exact: true })).toHaveValue(
    'Salle de démonstration',
  );
  await page.getByRole('button', { name: 'Fermer la fiche' }).click();
  await signOut();
  await signIn('demo-equipment-technician');
  await expect(
    page.getByRole('button', { name: 'Créer un équipement' }),
  ).toHaveCount(0);
  await page.getByLabel('Nom ou code').fill(name);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await page
    .getByRole('button', { name: `Ouvrir ${item.code}`, exact: true })
    .click();
  await expect(page.getByLabel('Nom', { exact: true })).toBeDisabled();
  await expect(page.getByLabel('Prix d’achat (vide si masqué)')).toHaveValue(
    '',
  );
  await signOut();
  await signIn('demo-equipment-director');
  await page.getByLabel('Nom ou code').fill(name);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  for (const state of ['HORS_SERVICE', 'REFORME']) {
    await page
      .getByRole('button', { name: `Ouvrir ${item.code}`, exact: true })
      .click();
    await page.getByLabel('État de la fiche').selectOption(state);
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Fermer la fiche' }),
    ).toHaveCount(0);
  }
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('button', { name: `Archiver ${item.code}`, exact: true })
    .click();
  await expect(page.getByText('Équipement archivé.')).toBeVisible();
  await page.getByLabel('Archives uniquement').check();
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await expect(
    page.getByRole('button', { name: `Ouvrir ${item.code}`, exact: true }),
  ).toBeVisible();
  console.log(
    'EQUIPMENT_BROWSER_PASSED: PKCE login, catalogs, create, persisted reload, shared URL, back/forward, scoped read/price masking, update, archive.',
  );
} finally {
  await context.close();
  await browser.close();
}
