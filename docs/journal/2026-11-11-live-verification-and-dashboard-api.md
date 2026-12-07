# Vérification sur la vraie pile locale et tableau de bord en données réelles

Date : 2026-11-11 (Africa/Casablanca). Branche : `sultan`. Auteur : Sultan, avec
un agent de code. **Rien n'a été poussé ni déployé** au moment de cette note.

## Pile démarrée sur le poste

| Élément                                              | Commande / port                                             | Résultat                      |
| ---------------------------------------------------- | ----------------------------------------------------------- | ----------------------------- |
| PostgreSQL, RabbitMQ, Redis, Keycloak                | `py -3 infra/local/dev.py --project labsphere-local-uca up` | `LOCAL_VERIFICATION_PASSED`   |
| Comptes de démonstration                             | `equipment_demo.prepare(Project('labsphere-local-uca'))`    | directeur + technicien CHIM   |
| Gateway, équipements, maintenance, étalonnage, stock | `java -jar …` sur 8080, 8082–8085                           | les 5 `/actuator/health` = UP |
| Frontend                                             | `npm run dev` sur 5173                                      | OK                            |

### Problème rencontré : Keycloak refusait de démarrer

Le volume PostgreSQL local existant (créé le 10 novembre) ne correspondait plus
aux secrets locaux (régénérés le 11) : `password authentication failed for user
"keycloak"`. Rien n'a été supprimé : la pile par défaut a été arrêtée (volumes
conservés) et une pile **isolée** `labsphere-local-uca` a été créée à côté,
avec ses propres secrets et volumes (option `--project` déjà prévue par
`dev.py`).

Deuxième piège : sous Windows, `*_SECRETS_DIR` doit finir par `/` (Spring
refuse un chemin terminé par `\`).

## Vérifications de bout en bout (vrais écrans Keycloak, vraies API, PostgreSQL)

- `node e2e/equipment.mjs` (existant) : `EQUIPMENT_BROWSER_PASSED`. Le script
  accepte maintenant `LABSPHERE_LOCAL_PROJECT` pour lire les mots de passe de la
  pile isolée.
- `node e2e/life-record.mjs` (nouveau) : crée un appareil, une panne
  (assignée, démarrée, résolue), un plan et une maintenance préventive, un
  étalonnage et une non-conformité, puis ouvre la fiche de vie depuis le
  registre et par son URL de QR : `LIFE_RECORD_E2E_PASSED`.
- Maintenance, étalonnages, stocks, équipements : ouverts connecté en
  directeur, aucun appel API en erreur, aucune alerte.

Règles métier découvertes et respectées par le test (elles viennent du
backend, ce ne sont pas des bugs) :

- une intervention ne peut pas être validée par la personne qui l'a réalisée
  (HTTP 403, séparation des tâches) ;
- une intervention préventive doit être rattachée à un plan (HTTP 400).

## Corrections issues de cet essai réel

- Fiche de vie : l'étalonnage et la qualité enregistrent l'identifiant
  technique du compte (UUID) au lieu d'un nom ; il n'est plus affiché.
- Une panne « Résolue » n'est plus affichée en rouge (seules les pannes
  ouvertes le sont) ; libellé « Intervention … ouverte ».

## Tableau de bord (SCRUM-95) en données réelles

- `dashboardApi.ts` calcule les indicateurs à partir des API de liste
  existantes : comptage du parc par pôle et état, interventions et coûts des
  12 derniers mois, conformité des étalonnages, plans à échéance sous 30 jours,
  produits sous le seuil et lots proches de la péremption.
- Accès réservé aux rôles DIRECTEUR et QUALITE (technicien : message de refus,
  aucun appel API) ; l'API reste l'autorité sur les pôles visibles.
- Aucun chiffre inventé : sans budget défini, sans appareil ou sans décision de
  conformité, l'indicateur affiche « — » / « Non évaluable ».
- Limites signalées à l'écran : sources indisponibles et calcul limité aux 100
  enregistrements les plus récents (pas encore d'API d'agrégation).
- Le jeu fictif reste disponible avec `?module=dashboard&demo=true`.
- Temps d'affichage mesuré (Edge, poste local) : 541 ms au premier
  chargement, ~200 ms ensuite (exigence : < 3 s).

## Validation

| Commande               | Résultat                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `npm run typecheck`    | OK                                                              |
| `npm run lint`         | OK                                                              |
| `npm run format:check` | OK                                                              |
| `npm test`             | 28 fichiers, 203 tests OK ; couverture 93,0 % / 89,4 % branches |
| `npm run build`        | OK                                                              |

La CI GitHub n'a pas encore tourné (rien n'est poussé). Les tests Java n'ont pas
été relancés : aucun fichier backend n'a été modifié.

## Limites restantes

- Pas d'API d'agrégation : au-delà de 100 interventions ou étalonnages, les
  indicateurs sont partiels (et le disent). À créer côté backend.
- Pas de budget de maintenance dans LabSphere.
- Le stock n'est pas rattaché à un pôle dans le contrat actuel : ses
  indicateurs portent sur tous les pôles.
- Données créées par les tests E2E sur la pile locale : appareils
  `CAC-CHIM-HPLC-00x`, `E2E Raman …` (pile locale uniquement).
