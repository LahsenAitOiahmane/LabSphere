# Interface bilingue français / arabe, de droite à gauche (SCRUM-108)

Date : 2026-12-01 (Africa/Casablanca). Branche : `sultan`.

## Critère du ticket

« Given le sélecteur de langue dans la Navbar When l'utilisateur choisit Arabe
Then toute l'interface bascule en arabe avec disposition Right-to-Left (RTL). »

## Ce qui a été livré

- **Sélecteur FR / ع** dans la barre du haut de l'espace connecté, sur la page
  publique et sur la page de santé (`LanguageSwitch.tsx`). Le choix est gardé
  dans le navigateur (`localStorage`, clé `labsphere.lang`).
- **Bascule complète** : `<html lang="ar" dir="rtl">`, police arabe (Segoe UI /
  Noto Sans Arabic), menu à droite, panneaux latéraux qui s'ouvrent à gauche,
  flèches et icônes directionnelles retournées (`rtl.css`, classe `flip-rtl`).
- **Traductions** : 880 textes, rangés par module dans `src/i18n/ar-*.ts`.
  Le français reste la langue source : chaque texte visible passe par `t()`.
- **Dates et nombres** dans la langue choisie (`ar-MA`, chiffres latins) :
  les mois s'affichent en arabe marocain (يوليوز، دجنبر).
- Ce qui reste volontairement en caractères latins : les codes
  (`CAC-CHIM-HPLC-001`, `CAL-2026-…`), les unités et sigles (MAD, MTTR, FEFO,
  QR, CSV), et les données saisies par les utilisateurs (noms d'appareils,
  descriptions), qui restent dans la langue où elles ont été écrites.
- Les graphiques gardent le temps de gauche à droite, comme les rapports de
  laboratoire imprimés.

## Choix techniques

- Changer de langue **recharge la page** : la session Keycloak est conservée
  (connexion SSO), et les libellés calculés une seule fois au chargement
  (rôles, statuts, gravités) sont eux aussi traduits. Aucune bibliothèque
  ajoutée.
- `src/i18n/i18n.test.ts` lit le code source et échoue si un texte passé à
  `t()` n'a pas de traduction, si une variable `{…}` est perdue, ou si une
  traduction ne sert plus.
- Les valeurs techniques (types des maquettes, sources du tableau de bord)
  restent en français dans le code et sont traduites à l'affichage.

## Vérification

| Contrôle                                   | Résultat                                      |
| ------------------------------------------ | --------------------------------------------- |
| typecheck, lint, format, build             | OK                                            |
| Vitest (couverture)                        | 33 fichiers, 238 tests OK ; couverture 94,3 % |
| `e2e/arabic.mjs` sur la pile locale (Edge) | `ARABIC_RTL_E2E_PASSED`                       |
| `npm run test:e2e:all` (français + arabe)  | **8/8 parcours réussis**                      |

`e2e/arabic.mjs` clique sur « العربية » depuis la page publique, vérifie
`dir="rtl"` et la mémorisation après rechargement, puis ouvre en arabe le
tableau de bord, les équipements, la maintenance, les étalonnages, les stocks,
les documents, les alertes et une fiche de vie. Il échoue si un texte, une
étiquette d'accessibilité ou un champ contient encore des mots français (hors
codes, sigles, adresses et données de test).

## Limites

- La page de connexion Keycloak reste en français : sa traduction se règle
  dans le realm (internationalisation Keycloak), côté infrastructure.
- Les messages d'erreur renvoyés tels quels par un service (champ `detail`
  d'une erreur RFC 7807) restent dans la langue du service.
