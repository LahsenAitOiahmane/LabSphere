// Optional local browser verification. Install tools outside the repository and
// provide NODE_PATH; see docs/SULTAN-SCRUM-75-78.md. No live API is assumed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

async function main() {
  const browser = await chromium.launch({ executablePath: chromium.executablePath() });
  const origin = process.env.LABSPHERE_PREVIEW_URL || 'http://localhost:5174';
  try {
    for (const width of [360, 768, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin);
      await page.getByRole('heading', { level: 1, name: 'Équipements' }).waitFor();
      await page.keyboard.press('Tab');
      assert.equal(await page.locator(':focus').textContent(), 'Aller au contenu');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator(':focus').getAttribute('id'), 'content');
      for (const name of ['Maintenance', 'Étalonnages et qualité', 'Stocks', 'Documents', 'Alertes', 'Équipements']) {
        await page.getByRole('button', { name, exact: true }).click();
        await page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
        assert.equal(await page.locator(':focus').getAttribute('id'), 'content');
      }
      await page.getByRole('checkbox').check();
      await page.getByLabel('Résultats par page').selectOption('2');
      await page.getByRole('button', { name: 'Page suivante' }).click();
      assert.match(await page.getByRole('status').textContent(), /page 2 sur 2/);
      await page.reload();
      await page.getByText('DEMO-MICRO-SEM-003', { exact: true }).waitFor();
      await page.getByLabel('Pôle', { exact: true }).selectOption('Chimie');
      assert.equal(new URL(page.url()).searchParams.get('page'), '1');
      await page.goBack();
      await page.getByText('DEMO-MICRO-SEM-003', { exact: true }).waitFor();
      assert.match(await page.getByRole('status').textContent(), /page 2 sur 2/);
      await page.goForward();
      assert.equal(await page.getByLabel('Pôle', { exact: true }).inputValue(), 'Chimie');
      await page.getByLabel('Type', { exact: true }).selectOption('HPLC');
      await page.getByLabel('État', { exact: true }).selectOption('Fonctionnel');
      assert.match(await page.getByRole('status').textContent(), /1 résultat/);
      await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `horizontal page overflow at ${width}px`);
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      assert.deepEqual(audit.violations.map(({ id, nodes }) => ({ id, count: nodes.length })), []);
      await page.screenshot({ path: `/tmp/opencode/labsphere-equipment-${width}.png`, fullPage: true });
      await page.getByRole('link', { name: 'Santé de la plateforme' }).click();
      await page.getByRole('heading', { level: 1, name: 'Santé de la plateforme' }).waitFor();
      await page.getByRole('link', { name: 'Stocks', exact: true }).click();
      await page.getByRole('heading', { level: 1, name: 'Stocks' }).waitFor();
      await page.reload();
      await page.getByRole('heading', { level: 1, name: 'Stocks' }).waitFor();
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px: navigation, keyboard skip/focus, reload/history, filters, pagination, overflow, axe WCAG A/AA; no page errors`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
