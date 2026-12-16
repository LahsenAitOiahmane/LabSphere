// Local end-to-end check of the public page and the role-based workspace.
// Signs in with each of the five local demo accounts (real Keycloak screens),
// checks the side menu and the role shown in the user menu, then signs out.
// Run infra/local/role_demo.py first. No token or password is printed.
import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import process from 'node:process';

const project = process.env.LABSPHERE_LOCAL_PROJECT || 'labsphere-local';
const shots = process.env.E2E_SCREENSHOT_DIR;
const base = 'http://localhost:5173';

const ALL = [
  'Tableau de bord',
  'Équipements',
  'Maintenance',
  'Étalonnages et qualité',
  'Stocks',
  'Documents',
  'Alertes',
  'Journal d’audit',
];
// Pole managers and technicians: no dashboard and no audit journal.
const OPERATIONS = ALL.slice(1, -1);
const accounts = [
  {
    user: 'demo-equipment-director',
    role: 'Directeur',
    home: 'Tableau de bord',
    menu: ALL,
    health: true,
  },
  {
    user: 'demo-quality',
    role: 'Qualité',
    home: 'Tableau de bord',
    menu: ALL,
    health: false,
  },
  {
    user: 'demo-pole-manager',
    role: 'Responsable de pôle',
    home: 'Équipements',
    menu: OPERATIONS,
    health: false,
  },
  {
    user: 'demo-equipment-technician',
    role: 'Technicien',
    home: 'Équipements',
    menu: OPERATIONS,
    health: false,
  },
  {
    user: 'demo-user',
    role: 'Utilisateur',
    home: 'Équipements',
    menu: ['Équipements', 'Documents', 'Alertes'],
    health: false,
  },
];

const browser = await chromium.launch({
  channel: process.env.E2E_BROWSER_CHANNEL || 'chromium',
});

try {
  for (const account of accounts) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    // 1. Public presentation: no menu, a sign-in button.
    await page.goto(base);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Le suivi des équipements du laboratoire',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Modules du laboratoire' }),
    ).toHaveCount(0);
    if (shots && account === accounts[0]) {
      await page.screenshot({ path: `${shots}/roles-landing.png` });
    }

    // 2. Real Keycloak sign-in.
    await page
      .getByRole('button', { name: 'Se connecter', exact: true })
      .click();
    await page.locator('#username').fill(account.user);
    const password = await readFile(
      new URL(
        `../../.labsphere-local/${project}/equipment-demo/${account.user}_password`,
        import.meta.url,
      ),
      'utf8',
    );
    await page.locator('#password').fill(password.trim());
    await page.locator('#kc-login').click();

    // 3. The workspace shows only this role's modules.
    const nav = page.getByRole('navigation', {
      name: 'Modules du laboratoire',
    });
    await expect(nav).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: account.home }),
    ).toBeVisible();
    const items = await nav.getByRole('button').allTextContents();
    expect(items.map((text) => text.trim())).toEqual(account.menu);
    await expect(
      page.getByRole('link', { name: 'Santé de la plateforme' }),
    ).toHaveCount(account.health ? 1 : 0);
    const trigger = page.getByRole('button', { name: /^Compte :/ });
    await expect(trigger).toHaveAccessibleName(
      new RegExp(`, ${account.role}$`),
    );
    if (shots) {
      await page.screenshot({
        path: `${shots}/roles-${account.user}.png`,
      });
    }

    // 4. A module outside the role is refused, even typed by hand.
    if (!account.menu.includes('Tableau de bord')) {
      await page.goto(`${base}/?module=dashboard`);
      await expect(
        page.getByRole('heading', { name: 'Accès non autorisé' }),
      ).toBeVisible();
    }

    // 5. Sign out from the user menu, back to the public page.
    await page.getByRole('button', { name: /^Compte :/ }).click();
    await page
      .getByRole('button', { name: 'Se déconnecter', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Se connecter', exact: true }),
    ).toBeVisible();
    console.log(`ROLE_OK ${account.role}: ${items.length} module(s)`);
    await context.close();
  }
  console.log('ROLES_E2E_PASSED');
} catch (error) {
  console.error(`ROLES_E2E_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
