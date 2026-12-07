// SCRUM-108: the language selector switches the whole interface to Arabic,
// right to left. Opens every screen in Arabic and fails if French words are
// still visible (data typed by users, codes and product names excepted).
//   node e2e/arabic.mjs
/* global document, window, NodeFilter -- code run inside the page */
import console from 'node:console';
import { mkdirSync } from 'node:fs';
import process from 'node:process';
import { base, expect, openBrowser, session } from './support.mjs';

const shots = process.env.E2E_SCREENSHOT_DIR;
if (shots) mkdirSync(shots, { recursive: true });

/** Words allowed to stay in Latin letters: names, codes, units, standards. */
const LATIN_OK = new Set(
  (
    'LabSphere CAC UCA Keycloak PostgreSQL RabbitMQ OIDC HTTPS HTTP API QR CSV ' +
    'MTTR MTBF FEFO CAPA HPLC ETag OpenAPI SHA MAD Ctrl Esc ISO IEC Azure DRX ' +
    'RMN MEB CHIM PHYS BIO MAT SPEC MICRO Chiller MHz PDF mocks documentApi sub ' +
    'gateway CAS Raman'
  ).split(' '),
);

/** Visible texts, placeholders and labels that still contain French words. */
async function frenchLeftovers(page) {
  return page.evaluate(
    (allowed) => {
      const FRENCH =
        /\b(le|la|les|des|du|de|un|une|et|ou|pour|sur|avec|aucun|aucune|dans|par|au|aux|est|sont|vous|votre|vos)\b|[éèêàùçôîû]/i;
      const found = new Set();
      const consider = (text, where) => {
        const value = text
          .replace(/https?:\/\/\S+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!value || !/[A-Za-zÀ-ÿ]{3,}/.test(value)) return;
        const words = value.match(/[A-Za-zÀ-ÿ’'-]{3,}/g) ?? [];
        const latin = words.filter(
          (word) =>
            !allowed.includes(word) &&
            !/^[A-ZÀ-Ü0-9-]+$/.test(word) && // codes such as CAC-CHIM-HPLC-001
            !/^E2E/.test(word),
        );
        if (latin.length >= 2 || (latin.length && FRENCH.test(latin.join(' '))))
          found.add(`${where}: ${value.slice(0, 120)}`);
      };
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const element = node.parentElement;
        if (
          !element ||
          element.closest('script,style,code,kbd,.language-switch,[lang="fr"]')
        )
          continue;
        // Test records created by the other journeys keep their French text.
        if (/E2E/.test(node.textContent ?? '')) continue;
        if (!element.checkVisibility?.()) continue;
        // Rows of laboratory data come from the database, typed by people.
        if (element.closest('td')) continue;
        consider(node.textContent ?? '', 'texte');
      }
      for (const element of document.querySelectorAll(
        '[aria-label],[placeholder],[title]',
      )) {
        if (element.closest('td,.language-switch')) continue;
        for (const name of ['aria-label', 'placeholder', 'title'])
          if (element.hasAttribute(name))
            consider(element.getAttribute(name) ?? '', name);
      }
      return [...found];
    },
    [...LATIN_OK],
  );
}

const browser = await openBrowser();
const problems = [];
try {
  // 1. Public page: the selector switches to Arabic and remembers it.
  const visitor = await browser.newContext({ locale: 'fr-FR' });
  const page = await visitor.newPage();
  await page.goto(base);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(
    page.getByRole('button', { name: 'تسجيل الدخول', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  for (const item of await frenchLeftovers(page))
    problems.push(`accueil — ${item}`);
  if (shots) await page.screenshot({ path: `${shots}/ar-accueil.png` });
  await page.getByRole('button', { name: 'Français' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await visitor.close();

  // 2. Every module of the director, in Arabic.
  const director = await session(browser, 'demo-equipment-director');
  await director.context.addInitScript(() =>
    window.localStorage.setItem('labsphere.lang', 'ar'),
  );
  const d = director.page;
  const screens = [
    ['dashboard', 'لوحة القيادة'],
    ['equipment', 'المعدات'],
    ['maintenance', 'الصيانة'],
    ['calibration', 'المعايرة والجودة'],
    ['stock', 'المخزون'],
    ['document', 'الوثائق'],
    ['notification', 'التنبيهات'],
  ];
  for (const [module, heading] of screens) {
    await d.goto(`${base}/?module=${module}`);
    await expect(d.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(
      d.getByRole('heading', { level: 1, name: heading }),
    ).toBeVisible({ timeout: 20000 });
    await d.waitForTimeout(1200); // live data and charts
    for (const item of await frenchLeftovers(d))
      problems.push(`${module} — ${item}`);
    if (shots)
      await d.screenshot({ path: `${shots}/ar-${module}.png`, fullPage: true });
  }

  // 3. A life record and the platform health page.
  const fleet = await director.must(
    'equipments',
    'GET',
    'equipments?archived=false&page=1&size=1',
  );
  if (fleet.items[0]) {
    await d.goto(`${base}/?module=equipment&fiche=${fleet.items[0].id}`);
    await expect(
      d.getByRole('heading', { name: 'التسلسل الزمني' }),
    ).toBeVisible({
      timeout: 20000,
    });
    for (const item of await frenchLeftovers(d))
      problems.push(`fiche de vie — ${item}`);
    if (shots)
      await d.screenshot({
        path: `${shots}/ar-fiche-de-vie.png`,
        fullPage: true,
      });
  }

  if (problems.length) {
    console.log(problems.join('\n'));
    throw new Error(`${problems.length} texte(s) encore en français`);
  }
  console.log('ARABIC_RTL_E2E_PASSED');
} catch (error) {
  console.error(`ARABIC_RTL_E2E_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
