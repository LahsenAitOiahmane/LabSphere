// Captures the user-guide screenshots (docs/guide-utilisateur/*.jpg) from the
// running local stack, after `npm run test:e2e:all` has created sample data.
//   node e2e/guide-screenshots.mjs
/* global window -- code run inside the page */
import console from 'node:console';
import { URL, fileURLToPath } from 'node:url';
import process from 'node:process';
import { base, expect, openBrowser, session } from './support.mjs';

const out = fileURLToPath(
  new URL('../../docs/guide-utilisateur/', import.meta.url),
);
const shot = (page, name) =>
  page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 78 });

const browser = await openBrowser();
try {
  // 1-2. Public page and sign-in, as a visitor.
  const visitor = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'fr-FR',
  });
  const page = await visitor.newPage();
  await page.goto(base);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, '01-page-publique');
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.locator('#username').waitFor();
  await shot(page, '02-connexion');
  await visitor.close();

  // 3. The technician's reduced menu.
  const technician = await session(browser, 'demo-equipment-technician');
  await technician.page.goto(`${base}/?module=equipment`);
  await technician.page.getByText('équipement(s) — page').waitFor();
  await shot(technician.page, '03-menu-technicien');

  // 4-6, 9-10. Director screens.
  const director = await session(browser, 'demo-equipment-director');
  const d = director.page;
  await d.goto(`${base}/?module=equipment`);
  await d.getByText('équipement(s) — page').waitFor();
  await shot(d, '04-equipements');

  const lifeRecords = await director.must(
    'equipments',
    'GET',
    'equipments?q=E2E%20Fiche%20de%20vie&archived=false&page=1&size=10',
  );
  const record = lifeRecords.items.at(-1) ?? lifeRecords.items[0];
  await d.goto(`${base}/?module=equipment&fiche=${record.id}`);
  await d.getByRole('heading', { name: 'Chronologie' }).waitFor();
  await d.waitForTimeout(600);
  await shot(d, '05-fiche-de-vie');

  await d.goto(`${base}/?module=maintenance`);
  await d.getByRole('table').first().waitFor();
  await shot(d, '06-maintenance');

  const pumps = await director.must(
    'products',
    'GET',
    'stock-products?q=E2E-POMPE&page=1&size=50',
  );
  // A pump that went through a repair: 5 received, 2 used, 3 left.
  pumps.items = pumps.items.filter((item) => item.currentStock === 3);
  await d.goto(`${base}/?module=stock`);
  await d.getByPlaceholder('Référence ou nom').fill(pumps.items[0].reference);
  await d.getByRole('button', { name: 'Filtrer', exact: true }).click();
  await d
    .getByRole('button', { name: `Ouvrir ${pumps.items[0].reference}` })
    .click();
  await d.getByRole('tab', { name: /Mouvements/ }).click();
  await d.waitForTimeout(500);
  await shot(d, '09-stocks');

  await d.goto(`${base}/?module=dashboard`);
  await d.getByLabel('Indicateurs clés').waitFor();
  await d.waitForTimeout(800);
  await shot(d, '10-tableau-de-bord');

  // 7-8. Quality: calibrations and a non-conformity with its CAPA plan.
  const quality = await session(browser, 'demo-quality');
  const q = quality.page;
  await q.goto(`${base}/?module=calibration`);
  await q.getByRole('table').first().waitFor();
  await shot(q, '07-etalonnages');
  const ncs = await quality.must(
    'non-conformities',
    'GET',
    'non-conformities?status=CLOTUREE&page=1&size=1',
  );
  await q.getByRole('tab', { name: /Non-conformités/ }).click();
  await q.getByRole('button', { name: `Ouvrir ${ncs.items[0].code}` }).click();
  await q
    .getByRole('dialog')
    .getByText('Actions correctives et préventives')
    .waitFor();
  await q.waitForTimeout(500);
  await shot(q, '08-non-conformite');

  // 11-13. Documents, alerts and audit journal, as the director.
  await d.goto(`${base}/?module=document`);
  await d.getByRole('heading', { level: 1, name: 'Documents' }).waitFor();
  await d.waitForTimeout(800);
  await shot(d, '11-documents');
  await d.goto(`${base}/?module=notification`);
  await d.getByRole('heading', { level: 1, name: 'Alertes' }).waitFor();
  await d.waitForTimeout(800);
  await shot(d, '12-alertes');
  await d.goto(`${base}/?module=audit`);
  await d.getByRole('heading', { level: 1, name: 'Journal d’audit' }).waitFor();
  await d.getByRole('table').first().waitFor();
  await shot(d, '13-audit');

  // 14. The same dashboard in Arabic, right to left.
  await d.evaluate(() => window.localStorage.setItem('labsphere.lang', 'ar'));
  await d.goto(`${base}/?module=dashboard`);
  await d.getByLabel('المؤشرات الرئيسية').waitFor();
  await d.waitForTimeout(800);
  await shot(d, '14-arabe');
  await d.evaluate(() => window.localStorage.setItem('labsphere.lang', 'fr'));

  console.log('GUIDE_SCREENSHOTS_SAVED 14 images');
} catch (error) {
  console.error(`GUIDE_SCREENSHOTS_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
