# Jira completion plan — 7 December 2026

Date: Africa/Casablanca. Jira project: SCRUM / LabSphere.

## Verified baseline and scope

GitHub PR #66 is merged, main is `255605008334a1c98804b69b18214c3341f7e332`; PR #57 is closed without merging. This changes the earlier review's proposed PR sequence. Notification code from the closed PR remains reference material; it is not implemented on main merely because its isolated tests passed.

Lahsen reports the Azure trial expired and the VM is no longer available. No cloud connection, provisioning, spend or application-code change was made in this task. The current target is development and acceptance on PCs, including Sultan's reference machine. Outstanding implementation is assigned to Lahsen under the accepted owner workflow; completed contributions retain their historical assignees.

## Working view

[Open the active project plan](https://lahsenaitoihmane.atlassian.net/issues/?jql=project%20%3D%20SCRUM%20AND%20(labels%20IS%20EMPTY%20OR%20labels%20NOT%20IN%20(%22hors-perimetre-actif%22))%20ORDER%20BY%20Rank%20ASC).

JQL:

```jql
project = SCRUM AND (labels IS EMPTY OR labels NOT IN ("hors-perimetre-actif")) ORDER BY Rank ASC
```

The `hors-perimetre-actif` label excludes obsolete planning entries. They were moved to the backlog and clearly marked, not erased or counted as delivered. The connected tools do not expose Jira issue deletion/archive, and this project has no Cancelled status; reversible exclusion preserves the evidence and avoids false Done transitions.

## Validation decisions

| Issue | Decision | Evidence and remaining scope |
| --- | --- | --- |
| SCRUM-81 | Done | Immutable audit writes and migration triggers in the four implemented business services. Audit browsing/search/export is separately tracked in143; future services need their own audit. |
| SCRUM-83 | Done | Corrective workflow, version checks and independent validation/resolver constraint implemented; reviewed source, tests and accepted CI. A fresh integrated local run remains139. |
| SCRUM-89 | Done | Product catalogue/lots/threshold logic and low-stock/expiry event generation in the outbox. Actual delivery of those events to users remains140/142/94. |
| SCRUM-85 | Keep Done | Measurement and conformity calculations implemented; real certificate linkage remains86. |
| SCRUM-82 | To Do | Plans and idempotent deadline signals exist; real notification delivery is missing. |
| SCRUM-86 | To Do | Current tests use a numeric certificate ID without a real uploaded/versioned PDF. |
| SCRUM-87 | Reopen To Do | Unified status omits maintenance critical-breakdown facts. Earlier review comments and source agree on the gap. |
| SCRUM-92 | To Do, retarget local | Only bootstrap exists; implement persistence/storage contract first. Remove obsolete active MinIO label; Blob is an optional future adapter. |
| SCRUM-99 | Reopen To Do | TLS was delivered historically, but its own description/comments say ZAP remains unproven. Keep the final DAST/security work open. |
| SCRUM-103 | To Do, retarget local | A complete independent encrypted backup/restore has not been demonstrated; old same-disk dumps do not meet this criterion. |
| SCRUM-113 | To Do, excluded | Recent Done was not supported by Terraform/import/plan evidence. Existing-Azure adoption has no current target. |

Source review used the accepted PR66 head `8f964a4b0d83bc49d7aad82911f3c214be09bafe`, service code/tests/migrations, previous review journals and Jira criteria/comments. The previous review independently ran 238 frontend tests and 41 targeted Java tests; GitHub exact-head CI was inspected. Sultan's eight E2E journeys are author evidence. This reconciliation did not rerun the full Docker stack, inspect a live Azure VM or assert full final acceptance.

Historical Done entries (including Azure109/110/120, delivery79 and documentation102) retain their dated meaning; they do not assert a live cloud service or completion of future features. Comments on67 and79 explain the current policy/delivery follow-ups. Security fixes136/137 were attached to foundation epic58.

## New work and placement

| Key | Scope | Status at verification | Sprint |
| --- | --- | --- | --- |
| [SCRUM-138](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-138) | Réconcilier Jira avec main fusionné et ordonner la finalisation locale | Done | S0 - Cadrage et fondations |
| [SCRUM-139](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-139) | Valider main fusionné sur une pile locale propre | In Progress | S0 - Cadrage et fondations |
| [SCRUM-140](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-140) | Implémenter notification-service : API, RabbitMQ fiable et préférences | To Do | S5 - Documents et tableau de bord |
| [SCRUM-141](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-141) | Connecter la page Documents aux API réelles sans données simulées | To Do | S5 - Documents et tableau de bord |
| [SCRUM-142](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-142) | Connecter la page Alertes aux notifications réelles | To Do | S5 - Documents et tableau de bord |
| [SCRUM-143](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-143) | Consulter, rechercher et exporter le journal d'audit immuable | To Do | S2 - Fiche de vie et maintenance |
| [SCRUM-144](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-144) | Rendre complets les historiques et agrégats au-delà de 100 lignes | To Do | S5 - Documents et tableau de bord |
| [SCRUM-145](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-145) | Administrer les référentiels et sélectionner les techniciens par identité lisible | To Do | S1 - Identite et equipements |
| [SCRUM-146](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-146) | Réaliser les inventaires de stock et leur rapprochement audité | To Do | S4 - Stocks |
| [SCRUM-147](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-147) | Compléter demandes d'achat et compatibilité pièces-équipements | To Do | S4 - Stocks |
| [SCRUM-148](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-148) | Démarrer localement les six microservices, stockage documents et SMTP de test | To Do | S0 - Cadrage et fondations |
| [SCRUM-149](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-149) | Valider les parcours réels Documents, Alertes, certificats et audit | To Do | S7 - Recette et cloture |
| [SCRUM-150](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-150) | Actualiser README, OpenAPI, guides et dossier de démonstration finale | To Do | S7 - Recette et cloture |
| [SCRUM-151](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-151) | Finaliser builds portables, contrôles sécurité et politique de livraison | To Do | S0 - Cadrage et fondations |
| [SCRUM-152](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-152) | Préparer et démontrer un déploiement Kubernetes local reproductible | To Do | S7 - Recette et cloture |
| [SCRUM-153](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-153) | Ajouter métriques, tableaux de supervision et alertes d'exploitation locales | To Do | S6 - Securite et observabilite |
| [SCRUM-154](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-154) | Valider la matrice finale des exigences CAC et des preuves de livraison | To Do | S7 - Recette et cloture |

Every new ticket has a scope, acceptance criteria, owner, parent epic, sprint and journal/test expectation. SCRUM-138 is the completed administrative reconciliation itself, not a new product feature. SCRUM-139 is In Progress for the actual baseline inspection/preparation already begun; its runtime acceptance is still outstanding. Other new implementation tickets remain To Do. Final active-plan counts are50 Done,33 To Do and9 In Progress (eight partial epics and139); these are ticket counts, not a project-completion percentage.

## Existing unfinished requirements retained

| Key | Current title | Status |
| --- | --- | --- |
| [SCRUM-82](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-82) | Finaliser les alertes préventives J-30/dépassées de bout en bout | To Do |
| [SCRUM-86](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-86) | Relier un certificat PDF versionné réel à la décision d'étalonnage | To Do |
| [SCRUM-87](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-87) | Moteur de statut tricolore unifie (Vert / Orange / Rouge) | To Do |
| [SCRUM-92](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-92) | Implémenter document-service versionné avec stockage local persistant | To Do |
| [SCRUM-93](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-93) | Indicateurs par appareil : calcul automatique MTBF, MTTR et cout cumule | To Do |
| [SCRUM-94](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-94) | Notifications e-mail locales et résumé hebdomadaire des échéances | To Do |
| [SCRUM-96](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-96) | Exports PDF/XLSX et fiche de vie imprimable sur données complètes | To Do |
| [SCRUM-97](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-97) | Déployer et valider la collecte de logs ELK en environnement local | To Do |
| [SCRUM-98](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-98) | Configuration des regles de detection SIEM prioritaires (UC-01, 02, 04, 08, 09) | To Do |
| [SCRUM-99](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-99) | Valider le durcissement OIDC/HTTP et le scan DAST ZAP local | To Do |
| [SCRUM-101](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-101) | Tests de charge k6 (50 utilisateurs simultanes, p95 < 500 ms) | To Do |
| [SCRUM-103](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-103) | Tester une restauration locale complète depuis une sauvegarde chiffrée indépendante | To Do |
| [SCRUM-104](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-104) | Import initial Excel/CSV du parc d'equipements avec rapport d'erreurs | To Do |
| [SCRUM-105](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-105) | Indicateur d'aide a la decision reparer ou remplacer | To Do |
| [SCRUM-106](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-106) | Fiche de donnees de securite (FDS) et pictogrammes lies aux produits chimiques | To Do |
| [SCRUM-121](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-121) | Diagnostiquer les timeouts de démarrage Vitest sur le poste Windows natif | To Do |
| [SCRUM-125](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-125) | Remplacer les comptes et rôles de test par les identités CAC validées avant production | To Do |

These are retained requirements, not automatically discarded because cloud credits ended. Inventory146, purchase/compatibility147 and local Kubernetes152 explicitly require confirming the final requirements before implementing optional details. Requirement154 records accepted scope decisions; it must not silently remove promised deliverables.

## Execution order

1. Complete139: integrate accepted main into lahsen preserving local work, build and test the current baseline, run the existing eight journeys on a Docker-capable local machine.
2. Implement92 (Documents) and140 (Notifications), reusing only compatible code from closed57. Preserve PieceUsed publisher/consumer/configuration and per-service secrets.
3. Complete local startup148 and real screens141/142, email94, PDF certificate86 and FDS106. Verify storage, role/pole checks, idempotent events and restart behavior.
4. Finish preventive alerts82, critical-maintenance status87, audit143, administration145, complete histories144, exact metrics93, exports96, import104 and the retained stock/decision requirements.
5. Finish security/observability97/98/99/153 and build/delivery151, then integrated journeys149, load101, independent restore103 and final guides150. Keep154's requirement-to-proof matrix current from the start.

There are28 explicit Blocks links. Main links include139→92/140;92→141/86/106/148;140→142/94/148;144→93/96;93→105;148→149/97/101/103;97→98;149/101/99/103→150. Requirement154 gates146/147/152.

## Sprints and dates

Existing S0–S7 names, historical dates and lifecycle states were preserved. Their goals were rewritten around actual remaining scope. S0 remains active; no sprint was irreversibly closed or future sprint started. The October dates are stale and explicitly require a new calendar rather than an invented delivery commitment. Jira sprint membership here organizes work by theme; it is not proof that a future sprint has started.

Epic61/62/63/64 now show In Progress because substantial implementations already exist. They are not Done while integration criteria remain. Epic65 remains To Do. Only the current preparation139 is an active implementation-level task after138 is completed; the plan does not pretend all33 remaining To Do entries are being developed simultaneously.

## Excluded entries

- SCRUM-4
- SCRUM-6
- SCRUM-7
- SCRUM-8
- SCRUM-9
- SCRUM-10
- SCRUM-11
- SCRUM-12
- SCRUM-13
- SCRUM-14
- SCRUM-113
- SCRUM-114
- SCRUM-118
- SCRUM-119

These14 entries cover the empty SCRUM-4, nine duplicate historical epics6–14, old Azure import/budget/SSH requests113/118/119 and the disposable automation fixture114. Restore by removing exclusion labels/title prefix and explicitly replanning; do not mark them delivered as a shortcut.

## Evidence, rollback and limits

- Before snapshot: `docs/reports/2026-12-07-jira-before-reconciliation.json`.
- Journal and final after snapshot accompany this report.
- The before snapshot preserves89 issues' descriptions, assignees, parents, labels, statuses and sprint fields. No secret or token was exported.
- To undo an individual field change, compare the before/after snapshots and restore only the intended fields through Jira. Preserve subsequent teammate edits. Sprint dates/names were not changed. Newly created tickets can be excluded rather than deleting their history.
- Use the Jira link IDs in the after snapshot to remove a dependency manually if scope changes. Comments are dated evidence and can be superseded.
- No application branch sync, code implementation, CI policy change, dependency merge, runtime build or cloud operation happened during this reconciliation.

