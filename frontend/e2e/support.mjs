// Shared helpers for the local end-to-end journeys (SCRUM-100).
// Real Keycloak sign-in through the browser, then API calls with the token the
// browser itself sent to the gateway. No password or token is ever printed.
import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { URLSearchParams, URL } from 'node:url';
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

  /** Sends one file as multipart/form-data, like the Documents screen does. */
  async function upload(label, path, file, headers = {}) {
    const response = await context.request.fetch(`${base}/api/v1/${path}`, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        Accept: 'application/json, application/problem+json',
        ...headers,
      },
      multipart: { file },
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (![200, 201].includes(response.status()))
      throw new Error(
        `${label}: HTTP ${response.status()} ${data?.detail ?? data?.title ?? ''}`,
      );
    return data;
  }

  /** Downloads raw bytes and the integrity header of a document version. */
  async function download(path) {
    const response = await context.request.fetch(`${base}/api/v1/${path}`, {
      headers: { Authorization: authorization },
    });
    if (response.status() !== 200)
      throw new Error(`download ${path}: HTTP ${response.status()}`);
    return {
      bytes: await response.body(),
      sha256: response.headers()['x-content-sha256'],
    };
  }

  return { context, page, call, must, subject, upload, download };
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

/** A small but real PDF file (the service checks the %PDF- signature). */
export function pdf(name, text) {
  return {
    name,
    mimeType: 'application/pdf',
    buffer: Buffer.from(
      `%PDF-1.7
% LabSphere E2E
${text}
%%EOF
`,
      'utf8',
    ),
  };
}

/** Uploads a calibration certificate PDF linked to the equipment and its pole. */
export async function uploadCertificate(person, equipment, text) {
  const query = new URLSearchParams({
    category: 'CERTIFICAT',
    pole: equipment.poleCode ?? equipment.pole,
    equipmentId: String(equipment.id),
  });
  return person.upload(
    'certificate upload',
    `documents?${query}`,
    pdf(`certificat-${equipment.code}.pdf`, text),
    idempotent(),
  );
}

export { expect };
