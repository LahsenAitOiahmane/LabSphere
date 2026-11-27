// Shared helpers for the local end-to-end journeys (SCRUM-100).
// Real Keycloak sign-in through the browser, then API calls with the token the
// browser itself sent to the gateway. No password or token is ever printed.
import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { Buffer } from 'node:buffer';
import process from 'node:process';

export const base = 'http://localhost:5173';
const project = process.env.LABSPHERE_LOCAL_PROJECT || 'labsphere-local';

export async function openBrowser() {
  const browser = await chromium.launch({
    channel: process.env.E2E_BROWSER_CHANNEL || 'chromium',
  });
  return browser;
}

/** One browser context per person, with the token captured for API calls. */
export async function session(browser, username) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'fr-FR',
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  let authorization;
  page.on('request', (request) => {
    const header = request.headers().authorization;
    if (header && request.url().includes('/api/v1/')) authorization = header;
  });

  await page.goto(`${base}/?module=equipment`);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.locator('#username').fill(username);
  const password = await readFile(
    new URL(
      `../../.labsphere-local/${project}/equipment-demo/${username}_password`,
      import.meta.url,
    ),
    'utf8',
  );
  await page.locator('#password').fill(password.trim());
  await page.locator('#kc-login').click();
  await expect(
    page.getByRole('navigation', { name: 'Modules du laboratoire' }),
  ).toBeVisible();
  await expect
    .poll(() => Boolean(authorization), { timeout: 30000 })
    .toBe(true);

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
    return { status: response.status(), data: text ? JSON.parse(text) : null };
  }

  /** Calls the API and fails with the server's own message otherwise. */
  async function must(label, method, path, body, headers, accepted) {
    const result = await call(method, path, body, headers);
    if (!(accepted ?? [200, 201, 204]).includes(result.status)) {
      throw new Error(
        `${label}: HTTP ${result.status} ${result.data?.detail ?? result.data?.title ?? ''}`,
      );
    }
    return result.data;
  }

  // Keycloak subject of this person, read from the token payload (never printed).
  // Maintenance assigns interventions to this identifier.
  const subject = JSON.parse(
    Buffer.from(authorization.split('.')[1], 'base64url').toString('utf8'),
  ).sub;

  return { context, page, call, must, subject };
}

export const ifMatch = (entity) => ({ 'If-Match': `"${entity.version}"` });
export const idempotent = () => ({ 'Idempotency-Key': randomUUID() });

export function isoDay(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return date.toISOString().slice(0, 10);
}

/** A synthetic CHIM / HPLC appliance, created by the director. */
export async function createEquipment(director, name) {
  await director.must(
    'pole',
    'POST',
    'equipment-references/poles',
    { code: 'CHIM', name: 'Chimie' },
    {},
    [201, 409],
  );
  await director.must(
    'type',
    'POST',
    'equipment-references/types',
    { code: 'HPLC', name: 'Chromatographe HPLC' },
    {},
    [201, 409],
  );
  return director.must(
    'equipment',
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
      warrantyUntil: null,
      purchasePrice: 1000,
      location: 'Salle E2E',
      supplier: 'Fournisseur E2E',
      scientificOwner: null,
      technicalOwner: 'Technicien E2E',
    },
    idempotent(),
  );
}

export { expect };
