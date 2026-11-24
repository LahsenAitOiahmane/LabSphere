# Les 4 parcours critiques E2E (SCRUM-100)

Date : 2026-11-24 (Africa/Casablanca). Branche : `sultan`.

## Critère du ticket

« Given les 4 cas d'usage principaux (équipement/fiche de vie,
panne→intervention→stock, étalonnage→certificat→feux, export audit/dashboard)
When la suite Playwright tourne Then 100 % des tests passent. »

## Parcours

| #   | Parcours                       | Script                                                 | Ce qui est vérifié                                                                                                                                                                                                                 |
| --- | ------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Équipement / fiche de vie      | `e2e/equipment.mjs`, `e2e/life-record.mjs` (existants) | registre, droits, archivage ; chronologie et QR                                                                                                                                                                                    |
| 2   | Panne → intervention → stock   | `e2e/breakdown-stock.mjs` (nouveau)                    | lot de 5 pièces ; le technicien déclare, démarre et résout avec 2 pièces ; le directeur valide (séparation des tâches) ; RabbitMQ décompte le stock une seule fois (5 → 3) ; l'écran Stocks montre la sortie liée à l'intervention |
| 3   | Étalonnage → certificat → feux | `e2e/calibration.mjs` (nouveau)                        | plan à échéance dans 10 jours = **orange** au tableau de bord de la Qualité ; mesures + certificat + soumission ; la Qualité clique « Déclarer conforme » ; empreinte vérifiée ; plan reporté d'un an ; fiche de vie **verte**     |
| 4   | Export du tableau de bord      | `e2e/dashboard-export.mjs` (nouveau)                   | bouton « Exporter (CSV) » ; fichier lisible dans Excel (UTF-8, `;`) dont la disponibilité correspond à l'écran ; technicien refusé                                                                                                 |
| +   | Espace par rôle                | `e2e/roles.mjs` (existant)                             | menus des 5 rôles                                                                                                                                                                                                                  |

Commande unique : `npm run test:e2e:all` (résumé `n/6 parcours réussis`).

## Changements applicatifs nés du ticket

- **Export CSV du tableau de bord** (`dashboardCsv` dans `dashboardData.ts`,
  bouton dans `DashboardPage.tsx`) : indicateurs + feux, activité mensuelle,
  priorités ; séparateur `;`, virgule décimale, BOM UTF-8 pour Excel ;
  généré dans le navigateur, aucune donnée envoyée ailleurs.
- **Colonne « Intervention »** dans le ledger des mouvements de stock : on voit
  quelle intervention a consommé la pièce.
- `start-all.ps1` : active le flux RabbitMQ « pièce utilisée »
  (`provision_piece_used.py`, `PIECE_USED_DELIVERY_ENABLED=true`, comme la CI),
  détecte les ports pris par d'autres projets Docker et donne la commande
  `docker stop …` ; fichiers enregistrés en UTF-8 avec BOM (accents corrects
  sous Windows PowerShell 5.1).

## Limite

« Export audit » : aucun service n'expose encore le journal d'audit (les
tables d'audit existent côté équipements, sans API de lecture). L'export livré
est celui du tableau de bord ; l'export du journal d'audit nécessite d'abord
une API (module Administration, M8).

## Validation

| Contrôle                                  | Résultat                                      |
| ----------------------------------------- | --------------------------------------------- |
| typecheck, lint, format, build            | OK                                            |
| `vitest --coverage --testTimeout=30000`   | 31 fichiers, 229 tests OK ; couverture 94,3 % |
| `npm run test:e2e:all` sur la pile locale | voir la section « Exécution » ci-dessous      |

## Exécution

En attente : sur ce poste, deux conteneurs d'autres projets
(`webvulnscanner-web-1` sur 8080, `slsolutions-web-1` sur 8081) occupent les
ports de la passerelle et de Keycloak. Ils doivent être arrêtés par leur
propriétaire avant de lancer la pile LabSphere.
