# Fiche de vie et étiquette QR — SCRUM-84, SCRUM-107

Date : 2026-11-11 (Africa/Casablanca). Branche : `sultan`. Auteur : Sultan, avec
un agent de code. **Rien n'a été poussé ni déployé** au moment de cette note.

## Objectif

- SCRUM-84 : ouvrir la fiche de vie d'un appareil et voir tous ses événements
  (mise en service, pannes, maintenances, étalonnages) par ordre chronologique.
- SCRUM-107 : générer une étiquette imprimable dont le QR code contient l'URL
  directe de cette fiche.

## Ce qui a été fait

- `frontend/src/lifeRecord.ts` : lecture de `equipments/{id}` puis, par
  `equipmentId`, de `interventions`, `calibrations` et `non-conformities`
  (contrats déjà présents sur la gateway) ; fusion en une chronologie triée ;
  indicateurs (coût cumulé, indisponibilité, MTTR, MTBF, prochaine échéance
  d'étalonnage avec feu vert/orange/rouge).
- `frontend/src/LifeRecordPage.tsx` + `lifeRecord.css` : en-tête, rail
  « état → cause → prochaine échéance », 4 indicateurs, chronologie groupée par
  année avec filtres (Tout / Maintenance / Étalonnage / Qualité) et inversion de
  l'ordre, identité de l'appareil, étiquette QR, impression de la fiche ou de
  l'étiquette seule (62 mm).
- `frontend/src/QrCode.tsx` : QR vectoriel noir sur blanc avec zone de silence.
- Adresse partageable : `/?module=equipment&fiche=<id>` ; c'est elle que le QR
  encode. Navigation SPA (retour navigateur pris en charge).
- Registre : bouton « Fiche de vie <code> » sur chaque ligne.
- Démonstration : `/?module=equipment&fiche=1&demo=true` affiche un appareil
  fictif calqué sur la fiche de vie papier du CAC, avec bandeau « maquette ».

## Dépendance ajoutée

`qrcode-generator` 2.0.4 (MIT, aucune dépendance transitive), installée avec
`npx npm@11.21.0 install --save-exact --ignore-scripts` pour respecter le npm
déclaré : le lockfile ne gagne que 7 lignes. `npm audit --audit-level=high`
reste vert (les 13 avis « moderate » existaient déjà).

## Limites honnêtes

- **Non vérifié contre le vrai backend** : Docker/Keycloak/gateway n'étaient
  pas démarrés. Le chemin réel est couvert par des tests avec API simulées,
  pas par un essai de bout en bout. À faire avant de passer les tickets à Done.
- Si un service secondaire refuse l'accès ou ne répond pas, la fiche s'affiche
  quand même avec un avertissement « Historique incomplet ».
- 100 enregistrements au plus par module (taille de page maximale des API) ;
  un avis s'affiche au-delà.
- MTBF = âge depuis la mise en service / nombre de pannes ; MTTR = moyenne des
  indisponibilités saisies. Ce sont des indicateurs simples, à valider avec le
  CAC.
- Le QR encode l'origine du site ouvert : généré en local, il pointe vers le
  poste (un avertissement le rappelle). L'étiquette à coller doit être générée
  depuis la plateforme déployée.
- Les documents (certificats PDF) ne sont pas liés : le service Documents n'a
  pas encore de contrat.

## Validation (poste Windows, Node 22.12)

| Commande                       | Résultat                                                        |
| ------------------------------ | --------------------------------------------------------------- |
| `npm run typecheck`            | OK                                                              |
| `npm run lint`                 | OK                                                              |
| `npm run format:check`         | OK                                                              |
| `npm test`                     | 27 fichiers, 190 tests OK ; couverture 92,6 % / 88,5 % branches |
| `npm run build`                | OK (avertissement de taille de bundle déjà existant)            |
| `npm audit --audit-level=high` | OK                                                              |

Contrôle visuel par captures Edge à 1440 et 390 px (aucun débordement) et en
mode impression (fiche complète, étiquette seule). Le QR n'a pas été scanné avec
un téléphone.

## Retour arrière

Retirer la dépendance `qrcode-generator`, les fichiers `LifeRecord*`,
`lifeRecord*`, `QrCode.tsx`, `App.record.test.tsx`, l'état `fiche` dans
`App.tsx` et le bouton « Fiche de vie » de `EquipmentWorkspace.tsx`.

## Suite proposée

1. Essai de bout en bout avec Keycloak et les services locaux.
2. Lier les certificats quand le contrat Documents existera.
3. Impression de planches d'étiquettes pour plusieurs appareils.
