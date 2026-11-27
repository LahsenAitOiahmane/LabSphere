// Parcours critique 2 (SCRUM-100) : panne -> intervention -> stock.
// Le directeur prépare un appareil et une pièce en stock (lot de 5). Le
// technicien déclare la panne. Le directeur l'assigne, le technicien la
// démarre et la résout en indiquant la pièce utilisée (2 unités). La
// maintenance publie « pièce utilisée » dans RabbitMQ ; le service stock la
// décompte une seule fois, et l'écran Stocks montre la sortie liée à
// l'intervention. Nécessite PIECE_USED_DELIVERY_ENABLED=true (start-all.ps1).
import console from 'node:console';
import process from 'node:process';
import {
  createEquipment,
  expect,
  idempotent,
  ifMatch,
  isoDay,
  openBrowser,
  session,
  base,
} from './support.mjs';

const browser = await openBrowser();
const stamp = Date.now();
try {
  const director = await session(browser, 'demo-equipment-director');
  const equipment = await createEquipment(director, `E2E Panne HPLC ${stamp}`);

  const reference = `E2E-POMPE-${stamp}`;
  const product = await director.must('product', 'POST', 'stock-products', {
    reference,
    name: 'Pompe HPLC E2E',
    type: 'PIECE_DETACHEE',
    unit: 'pièce',
    minimumStock: 1,
  });
  await director.must(
    'receipt',
    'POST',
    `stock-products/${product.id}/receipts`,
    {
      lotNumber: `LOT-${stamp}`,
      quantity: 5,
      receivedOn: isoDay(),
      expiresOn: isoDay(365),
      location: 'Magasin E2E',
    },
    idempotent(),
  );

  // The technician of the pole declares the failure.
  const technician = await session(browser, 'demo-equipment-technician');
  let failure = await technician.must(
    'declare failure',
    'POST',
    'interventions',
    {
      equipmentId: equipment.id,
      type: 'CORRECTIVE',
      criticality: 'ELEVEE',
      failureAt: new Date().toISOString(),
      description: 'E2E : la pompe ne délivre plus de débit.',
    },
    idempotent(),
  );
  failure = await director.must(
    'assign',
    'POST',
    `interventions/${failure.id}/assignment`,
    // The API identifies the assignee by Keycloak subject, as the UI asks.
    { technician: technician.subject },
    ifMatch(failure),
  );
  failure = await technician.must(
    'start',
    'POST',
    `interventions/${failure.id}/start`,
    undefined,
    ifMatch(failure),
  );
  failure = await technician.must(
    'resolve with part',
    'POST',
    `interventions/${failure.id}/resolution`,
    {
      actionTaken: 'E2E : pompe remplacée.',
      cost: 900,
      downtimeHours: 4,
      parts: [{ productId: product.id, quantity: 2 }],
    },
    ifMatch(failure),
  );
  // Separation of duties: another person (the director) validates.
  failure = await director.must(
    'validate',
    'POST',
    `interventions/${failure.id}/validation`,
    { comment: 'E2E : contrôle conforme.' },
    ifMatch(failure),
  );
  expect(failure.status).toBe('VALIDEE');

  // Stock is decremented asynchronously through RabbitMQ, exactly once.
  await expect
    .poll(
      async () =>
        (await director.must('product', 'GET', `stock-products/${product.id}`))
          .currentStock,
      { timeout: 60000, message: 'pièce décomptée via RabbitMQ' },
    )
    .toBe(3);
  const movements = await director.must(
    'movements',
    'GET',
    `stock-products/${product.id}/movements?page=1&size=50`,
  );
  const exits = movements.items.filter((entry) => entry.type === 'SORTIE');
  expect(exits).toHaveLength(1);
  expect(exits[0].interventionId).toBe(failure.id);

  // The same evidence, read in the interface.
  const page = director.page;
  await page.goto(`${base}/?module=stock`);
  await page.getByPlaceholder('Référence ou nom').fill(reference);
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
  await page.getByRole('button', { name: `Ouvrir ${reference}` }).click();
  await page.getByRole('tab', { name: /Mouvements/ }).click();
  const ledger = page.getByRole('table', {
    name: 'Ledger des mouvements du produit',
  });
  await expect(ledger.getByText(`n° ${failure.id}`)).toBeVisible();
  await expect(ledger.getByText('Sortie')).toBeVisible();

  // And in the appliance's life record.
  await page.goto(`${base}/?module=equipment&fiche=${equipment.id}`);
  await expect(page.getByText('Panne déclarée').first()).toBeVisible();
  await expect(page.getByText(failure.code).first()).toBeVisible();

  console.log(
    `BREAKDOWN_STOCK_E2E_PASSED ${failure.code}: stock 5 -> 3, sortie liée à l’intervention`,
  );
} catch (error) {
  console.error(`BREAKDOWN_STOCK_E2E_FAILED ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
