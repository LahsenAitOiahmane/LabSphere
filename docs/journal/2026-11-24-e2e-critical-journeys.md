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

Commande unique : `npm run test:e2e:all` (résumé `n/7 parcours réussis`).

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

| Contrôle                                  | Résultat                         |
| ----------------------------------------- | -------------------------------- |
| typecheck, lint, format, build            | OK                               |
| `vitest --coverage --testTimeout=30000`   | 231 tests OK ; couverture 94,3 % |
| `npm run test:e2e:all` sur la pile locale | 7/7 (section « Exécution »)      |

## Exécution (2026-11-27, pile locale complète, Edge)

`npm run test:e2e:all` : **7/7 parcours réussis** (`ALL_E2E_PASSED`).

| Parcours                            | Résultat                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------ |
| 1. Registre, droits, archivage      | `EQUIPMENT_BROWSER_PASSED`                                               |
| 1. Fiche de vie, QR                 | `LIFE_RECORD_E2E_PASSED`                                                 |
| 2. Panne → intervention → stock     | `BREAKDOWN_STOCK_E2E_PASSED` : stock 5 → 3, sortie liée à l'intervention |
| 3. Étalonnage → certificat → feux   | `CALIBRATION_E2E_PASSED` : orange → décision signée → vert               |
| 3. Non-conformité → CAPA (SCRUM-88) | `CAPA_E2E_PASSED` : NC-AAAA-NNN ouverte, action avec échéance, clôturée  |
| 4. Export du tableau de bord        | `DASHBOARD_EXPORT_E2E_PASSED`                                            |
| Espace par rôle (5 rôles)           | `ROLES_E2E_PASSED`                                                       |

Corrections faites pendant l'exécution :

- Le service maintenance assigne une intervention à **l'identifiant Keycloak**
  (sujet) du technicien, comme l'écran le demande (« Technicien
  (identifiant Keycloak) »). Le parcours lit ce sujet dans le jeton, sans
  l'afficher. Amélioration conseillée : choisir le technicien dans une liste
  par nom (nécessite une API d'annuaire).
- Les écrans Stocks, Maintenance et Étalonnages affichaient l'identifiant brut
  des personnes ; ils affichent maintenant « Vous » ou « Compte xxxxxxxx »
  (`formatPerson`).
- Un test du tableau de bord attendait le badge au lieu des indicateurs ; il
  pouvait échouer sur un poste chargé. Corrigé.

Avant de lancer la pile : arrêter les conteneurs d'autres projets qui occupent
8080/8081 (`start-all.ps1` affiche la commande). Après un `npm run build`,
redémarrer Vite avec `--force` (sinon « 504 Outdated Optimize Dep »).

## SCRUM-88 — non-conformités et CAPA

Critère : « Given un étalonnage non conforme When validé Then une fiche de
non-conformité (NC-AAAA-NNN) avec plan d'action corrective et échéance est
ouverte. » Vérifié de bout en bout par `e2e/capa.mjs` : décision « non
conforme » par la Qualité dans l'interface, fiche NC ouverte automatiquement
(origine Étalonnage, gravité Majeure), analyse, action corrective avec
échéance, traitement, vérification et clôture, visibles dans la fiche de vie.

## SCRUM-102 — documentation finale

| Livrable              | Fichier                                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| README                | `README.md` (liens vers les trois guides ci-dessous)                                                                                                            |
| Guide utilisateur     | `docs/guide-utilisateur/README.md` : 10 sections, 10 captures prises par `e2e/guide-screenshots.mjs`                                                            |
| Guide d'installation  | `docs/guide-installation.md` : prérequis, `start-all.ps1`/`stop-all.ps1`, comptes, démarrage manuel, dépannage                                                  |
| Documentation OpenAPI | `docs/api/` : contrat consolidé `labsphere-openapi.yaml` (43 chemins, 63 opérations) et page `index.html`                                                       |
| Architecture C4       | `docs/architecture-c4.md` : contexte, conteneurs, composants (maintenance-service), déploiement, écarts prévu/réalisé ; 3 diagrammes Mermaid rendus sans erreur |

Le contrat consolidé est généré par `docs/api/build_openapi.py` à partir des
fichiers OpenAPI des 4 services (déjà vérifiés par leurs tests de contrat) ;
`--check` signale un fichier périmé. Toutes les références `$ref` se
résolvent ; la page Swagger UI a été ouverte dans Edge (4 groupes affichés).
Écart relevé : `GET /api/v1/maintenance-providers/{id}` est implémenté et
relayé par la gateway mais absent du fichier OpenAPI de la maintenance.
