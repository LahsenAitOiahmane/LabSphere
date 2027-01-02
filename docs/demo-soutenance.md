# Dossier de démonstration — soutenance LabSphere

Pour l'équipe (Sultan, Anas, Mohamed, Lahsen). Démonstration sur le PC de
référence (Sultan), pile locale complète. Durée visée : environ 15 minutes de
démonstration, puis les questions.

## 1. Préparer la machine (la veille, puis 30 minutes avant)

1. Docker Desktop démarré, aucun autre projet sur les ports 8080 et 8081.
2. Démarrer tout :
   `powershell -ExecutionPolicy Bypass -File infra/local/start-all.ps1`
   Attendre « Tout est prêt : http://localhost:5173 ».
3. Vérifier en une commande que tout fonctionne (créer aussi des données
   réalistes) : dans `frontend`, `npm.cmd run test:e2e:all` → **8/8**.
4. Ouvrir dans Edge, chacun dans une fenêtre InPrivate séparée :
   `http://localhost:5173` (toujours `localhost`, jamais `127.0.0.1`).
5. Garder ouverts : la boîte e-mail de test `http://localhost:8025`, la PR
   fusionnée sur GitHub (onglet _Checks_ vert) et le tableau Jira.
6. Les mots de passe des comptes de démonstration sont dans
   `.labsphere-local\labsphere-local-uca\equipment-demo\<compte>_password` :
   les ouvrir dans l'éditeur, **jamais** à l'écran pendant la soutenance.

## 2. Scénario (dans l'ordre)

| #   | Qui présente | Compte                      | Ce qu'on montre                                                                                                                                                                   | La phrase clé                                                                  |
| --- | ------------ | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Sultan       | aucun                       | Page publique, puis **ع** : toute l'interface passe en arabe, de droite à gauche ; retour en **FR**                                                                               | « Interface bilingue, sans bibliothèque, testée automatiquement. »             |
| 2   | Sultan       | `demo-user`                 | Connexion Keycloak ; menu réduit à Équipements, Documents, Alertes ; tenter `?module=dashboard` → accès refusé                                                                    | « Le menu suit le rôle, mais c'est le serveur qui décide. »                    |
| 3   | Sultan       | `demo-equipment-director`   | Registre : créer un équipement → code `CAC-CHIM-…-NNN` attribué automatiquement ; fiche de vie et étiquette QR                                                                    | « Un code unique, même si deux personnes créent en même temps. »               |
| 4   | Anas         | `demo-equipment-technician` | Déclarer une **panne critique** sur cet appareil, la démarrer, la résoudre avec 2 pièces du stock                                                                                 | « Le réparateur ne peut pas valider son propre travail. »                      |
| 5   | Anas         | `demo-equipment-director`   | Valider l'intervention ; la fiche de vie passe au **rouge** pendant la panne puis se met à jour ; la panne apparaît dans **Alertes**                                              | « Les feux vert, orange, rouge sont calculés, jamais saisis. »                 |
| 6   | Mohamed      | `demo-equipment-director`   | **Stocks** : le produit est passé de 5 à 3, la sortie est liée au n° d'intervention ; ledger immuable, allocation FEFO                                                            | « La maintenance prévient le stock par RabbitMQ, une seule fois. »             |
| 7   | Anas         | `demo-quality`              | **Étalonnage** : mesures hors tolérance, téléverser le **certificat PDF**, déclarer non conforme → décision signée, empreinte vérifiée, fiche **NC-AAAA-NNN** ouverte toute seule | « La décision est signée et liée à la version exacte du certificat. »          |
| 8   | Anas         | `demo-quality`              | CAPA : analyse, action corrective avec échéance, clôture                                                                                                                          | « Rien n'est clôturé sans vérification de l'efficacité. »                      |
| 9   | Mohamed      | `demo-quality`              | **Journal d'audit** : choisir le service, voir qui a fait quoi, **avant / après**, exporter en CSV                                                                                | « Le journal est en écriture seule : on ne peut ni le modifier ni l'effacer. » |
| 10  | Sultan       | `demo-equipment-director`   | **Tableau de bord** : 4 indicateurs avec leur feu, priorités, export CSV ouvert dans Excel                                                                                        | « Si une donnée manque, l'écran le dit au lieu d'inventer un chiffre. »        |
| 11  | Lahsen       | —                           | GitHub : PR avec les contrôles verts (tests, couverture ≥ 80 %, SpotBugs, Semgrep, Gitleaks, Trivy) ; scan ZAP ; Kibana avec une règle de détection                               | « Aucune fusion dans `main` sans tous les contrôles verts. »                   |

À vérifier lors de la répétition : le passage au **rouge** pendant la panne
(étape 5) dépend de la tâche d'Anas (SCRUM-87). Tant qu'elle n'est pas
fusionnée, montrer la panne dans _Alertes_ et dans la fiche de vie.

Astuce : à l'étape 4, utiliser le produit et l'équipement créés juste avant,
pour que toute la salle suive le même appareil de bout en bout.

## 3. Si quelque chose ne marche pas

| Problème                                   | Réaction                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Page blanche                               | Relancer le site : dans `frontend`, `npm.cmd run dev -- --strictPort --force`                                |
| La connexion boucle                        | Vérifier l'adresse : `localhost`, pas `127.0.0.1`                                                            |
| Un service ne répond pas                   | `stop-all.ps1` puis `start-all.ps1` (les données sont conservées)                                            |
| Plus le temps de faire le parcours en live | Montrer les captures du [guide utilisateur](guide-utilisateur/README.md) et le résultat `ALL_E2E_PASSED` 8/8 |

## 4. Matrice exigences → livraison → preuve

| Exigence du cahier des charges           | Livré                                                                                      | Preuve                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| M1 Équipements, code `CAC-PÔLE-TYPE-NNN` | Registre, droits par pôle, archivage, référentiels                                         | `e2e/equipment.mjs`, `EquipmentApiTest`                                     |
| M2 Fiche de vie                          | Chronologie complète, MTBF/MTTR, coût cumulé, QR, impression                               | `e2e/life-record.mjs`                                                       |
| M3 Maintenance                           | Préventif et correctif, criticité, séparation des tâches, alertes J-30 / dépassé           | `e2e/breakdown-stock.mjs`, `InterventionApiTest`, `AlertEventPublisherTest` |
| M4 Étalonnage                            | Mesures, écart, certificat PDF versionné, décision signée                                  | `e2e/calibration.mjs` (certificat v1 figé après une v2)                     |
| M5 Stocks, lien intervention → stock     | Lots, FEFO, ledger immuable, sortie automatique par RabbitMQ                               | `e2e/breakdown-stock.mjs` (stock 5 → 3)                                     |
| M6 Qualité, CAPA                         | Non-conformité automatique, analyse, actions, vérification, clôture                        | `e2e/capa.mjs`                                                              |
| M7 Tableau de bord                       | 4 KPI avec feux, priorités, export CSV                                                     | `e2e/dashboard-export.mjs`                                                  |
| M8 Administration, journal d'audit       | 5 rôles Keycloak, audit en lecture seule dans les 6 services                               | `e2e/roles.mjs`, `DocumentAuditTest`, `NotificationDigestAuditTest`         |
| Documents                                | Versions immuables, SHA-256, 10 Mio, PDF/PNG/JPEG/texte                                    | `DocumentApiTest`, `DocumentContractTest`                                   |
| Notifications                            | Alertes par événements, acquittement, e-mails, résumé hebdomadaire                         | `AlertEventListenerTest`, `NotificationDigestAuditTest`                     |
| 6 microservices + gateway                | equipment, maintenance, calibration, stock, document, notification ; un schéma par service | [architecture C4](architecture-c4.md), `mvnw clean verify` (145 tests)      |
| DevSecOps                                | CI : tests, couverture ≥ 80 %, SpotBugs, Semgrep, Gitleaks, Trivy ; ZAP                    | onglet _Checks_ des PR #66 et #68                                           |
| SIEM / ELK                               | Collecte des journaux et 12 règles de détection                                            | [SIEM local](../infra/observability/README.md), `simulate.py` (SCRUM-97/98) |
| DAST, charge (k6), sauvegarde            | ZAP : 0 High ; 50 utilisateurs : p95 de 5 ms ; restauration identique, sur un PC           | [Contrôles locaux](../infra/security/README.md) (SCRUM-99/101/103)          |
| Interface bilingue                       | Français / arabe, de droite à gauche                                                       | `e2e/arabic.mjs`, `i18n.test.ts`                                            |

## 5. Ce qui a été écarté (priorisation MoSCoW)

Écarté volontairement pour tenir les délais, et annoncé comme tel :
inventaires, demandes d'achat, import Excel, exports PDF/XLSX natifs (l'export
CSV s'ouvre dans Excel et la fiche de vie s'imprime), indicateur « réparer ou
remplacer », Kubernetes, test de charge, supervision Prometheus/Grafana. Les
tickets Jira correspondants portent le label « hors-périmètre ».

Phrase à dire : « Nous avons priorisé les exigences _Must_ du cahier des
charges ; le reste est documenté et prêt à être repris. »
