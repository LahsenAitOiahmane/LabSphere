// Parcours critique 4 (SCRUM-100) : export du tableau de bord.
// Le directeur ouvre le tableau de bord (données réelles), clique
// « Exporter (CSV) » et obtient un fichier lisible dans Excel dont les
// indicateurs correspondent à ceux affichés. Un technicien n'a pas accès.
import console from 'node:console';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { base, expect, openBrowser, session } from './support.mjs';

const browser = await openBrowser();
try {
  const director = await session(browser, 'demo-equipment-director');
  const page = director.page;
  await page.goto(`${base}/?module=dashboard`);
  const kpis = page.getByLabel('Indicateurs clés');
  await expect(kpis).toBeVisible();
  const availability = (
    await kpis
      .getByRole('article')
      .filter({ hasText: 'Disponibilité du parc' })
      .locator('.kpi-value')
      .innerText()
  )
    .replace(/\s|%/g, '')
    .trim();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter (CSV)' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^labsphere-tableau-de-bord-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  const lines = csv.slice(1).split('\r\n');
  expect(lines[0]).toBe('LabSphere — tableau de bord');
  expect(lines).toContain('Source;Données en direct (API LabSphere)');
  expect(lines).toContain('Indicateur;Valeur;Détail;Feu');
  const row = lines.find((line) =>
    line.startsWith('Disponibilité du parc (%);'),
  );
  expect(row?.split(';')[1]).toBe(availability);
  expect(lines).toContain('Mois;Préventives;Correctives;Coût (MAD)');

  // The export belongs to the dashboard, which a technician cannot open.
  const technician = await session(browser, 'demo-equipment-technician');
  await technician.page.goto(`${base}/?module=dashboard`);
  await expect(
    technician.page.getByRole('heading', { name: 'Accès non autorisé' }),
  ).toBeVisible();
  await expect(
    technician.page.getByRole('button', { name: 'Exporter (CSV)' }),
  ).toHaveCount(0);

  console.log(
    `DASHBOARD_EXPORT_E2E_PASSED ${download.suggestedFilename()} (${lines.length} lignes)`,
  );
} catch (error) {
  console.error(`DASHBOARD_EXPORT_E2E_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
