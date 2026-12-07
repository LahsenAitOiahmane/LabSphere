// Runs every local end-to-end journey in sequence and prints one summary.
// The four critical journeys of SCRUM-100, the role-based workspace and the
// Arabic right-to-left interface (SCRUM-108).
//   LABSPHERE_LOCAL_PROJECT=labsphere-local-uca E2E_BROWSER_CHANNEL=msedge \
//     npm run test:e2e:all
import { spawnSync } from 'node:child_process';
import console from 'node:console';
import process from 'node:process';

const journeys = [
  ['1. Équipement (registre, droits, archivage)', 'e2e/equipment.mjs'],
  ['1. Équipement (fiche de vie, QR)', 'e2e/life-record.mjs'],
  ['2. Panne -> intervention -> stock', 'e2e/breakdown-stock.mjs'],
  ['3. Étalonnage -> certificat -> feux', 'e2e/calibration.mjs'],
  ['3. Non-conformité -> actions correctives (CAPA)', 'e2e/capa.mjs'],
  ['4. Export du tableau de bord', 'e2e/dashboard-export.mjs'],
  ['Espace par rôle (5 rôles)', 'e2e/roles.mjs'],
  ['Interface arabe, de droite à gauche (SCRUM-108)', 'e2e/arabic.mjs'],
];

const results = [];
for (const [label, script] of journeys) {
  const run = spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: process.env,
  });
  const output = `${run.stdout}\n${run.stderr}`;
  const verdict =
    output
      .split('\n')
      .find((line) => /PASSED|FAILED/.test(line))
      ?.trim() ?? `exit ${run.status}`;
  results.push({ label, ok: run.status === 0, verdict });
  console.log(
    `${run.status === 0 ? 'OK   ' : 'ÉCHEC'} ${label}\n      ${verdict}`,
  );
}

const passed = results.filter((result) => result.ok).length;
console.log(`\n${passed}/${results.length} parcours réussis`);
if (passed === results.length) console.log('ALL_E2E_PASSED');
else process.exitCode = 1;
