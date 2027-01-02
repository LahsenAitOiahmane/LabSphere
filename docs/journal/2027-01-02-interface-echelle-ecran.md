# Interface à l'échelle de l'écran — site web et application mobile

Date : 2027-01-02 (Africa/Casablanca). Branche : `mohamed`, à partir de
`7ef8309`. Aucune modification du backend, aucune dépendance ajoutée, aucun
déploiement.

## Demande et décisions

- L'utilisateur (MAITO / `mohamed`) demande une interface proportionnelle à
  l'écran : plus grande sur tablette, plus petite sur petit smartphone, pour
  l'application mobile **et** le site web.
- L'APK Capacitor embarque le site : une seule correction dans `frontend/`
  couvre les deux. Le companion React Native reçoit le même barème.
- L'échelle passe par la propriété CSS `zoom` et la variable `--ui-zoom`. Une
  première version par la balise viewport a été abandonnée (voir les défauts).

| Écran (plus petit côté de la fenêtre) | Échelle |
| --- | --- |
| 280 px | 0,8 |
| 320 px | 0,88 |
| 390 px (référence) | 1 |
| 768 px | 1,25 |
| 1024 px et plus (tactile) | 1,4 |
| Ordinateur, largeur de 1181 à 1439 px | 0,92 |
| Ordinateur, largeur dès 1800 / 2200 / 3000 px | 1,1 / 1,25 / 1,5 |

Entre deux paliers tactiles, l'échelle est interpolée.

## Fichiers ajoutés ou modifiés

### Frontend (`frontend/`)

- `src/screenScale.ts` + `src/screenScale.test.ts` : calcul de l'échelle des
  téléphones et tablettes ; rotation et pliables suivis, clavier virtuel ignoré.
- `src/scale.css` : paliers des ordinateurs, barres du haut compactes sur
  tablette et petit téléphone, zone de la barre d'état sur l'accueil.
- `src/design.css`, `src/styles.css`, `src/theme.css`, `src/theme-color.css` :
  unités `vh`/`dvh`/`vw` des éléments plein écran divisées par `--ui-zoom` ;
  mise en page intermédiaire appliquée à toutes les tablettes tactiles (aussi
  dans `src/dashboard.css` et `src/lifeRecord.css`).
- `src/charts.tsx`, `src/motion.tsx` : position du pointeur corrigée sous zoom.
- `src/useSession.ts` + test : `?demo=true` ne contacte plus Keycloak.
- `index.html`, `src/main.tsx`, `vite.config.ts` : échelle minimale du viewport,
  initialisation et périmètre de couverture.

### Mobile (`mobile/`)

- `react-native/src/scale.ts` et `react-native/src/screens.tsx` : styles
  calculés selon la taille de la fenêtre.
- `LabSphere.apk` : APK debug reconstruit (8 376 979 octets).

### Documentation

- `docs/mobile/README.md` : section « interface à l'échelle de l'écran ».
- `docs/mobile/installation-mobile.md` : essai du site sans serveur.

## Défauts trouvés et corrigés

| Défaut | Cause | Correction |
| --- | --- | --- |
| Page qui tremble sur iPad Mini dans Brave (132 redimensionnements en 1,5 s) | Brave falsifie `screen` et `outerWidth` à partir de la largeur de la page ; l'échelle écrite dans le viewport modifiait sa propre mesure | échelle en CSS, calculée depuis `innerWidth`/`innerHeight` : 0 redimensionnement |
| Page coupée à gauche sur petit téléphone après rechargement | zoom précédent conservé par le navigateur avec la version viewport | même correction |
| `?demo=true` aboutit à « Ce site est inaccessible » sans Keycloak | `check-sso` redirige avant l'affichage de la démonstration | pas d'initialisation OIDC en mode démonstration |
| Titre des bannières décalé à droite sur tablette | `align-items: flex-end` prioritaire sur la règle des petits écrans | `align-items: stretch` sous 860 px |
| Loupe superposée au texte de recherche (Documents) | `padding` écrasé par `.field input` | règle plus précise |
| Barre du haut qui déborde entre 861 et 1180 px | largeur minimale de la recherche et nom du compte | version compacte |
| Libellé « Budget » illisible sous la courbe | libellé dessiné avant la courbe | libellé au-dessus, avec contour blanc |

## Validation

| Contrôle | Résultat |
| --- | --- |
| `npm.cmd run typecheck` / `lint` / `format:check` | **OK** |
| `npm.cmd test` (Vitest) | **42 fichiers, 285 tests OK** ; couverture 93,92 % instructions, 89,74 % branches, 92,82 % fonctions, 94,45 % lignes |
| `npm.cmd run build` | **OK** |
| `npm.cmd audit --audit-level=high` | **ÉCHEC** : 2 vulnérabilités hautes (`ws`, `parse5`, dépendances indirectes) ; `package-lock.json` inchangé par cette tâche |
| `mobile/react-native` : `npm.cmd run typecheck` | **OK** |
| `python -B -m unittest discover -s build-config -p "test_*.py"` | **64 tests OK** |
| `.\gradlew.bat assembleDebug` | **BUILD SUCCESSFUL** |
| Chrome, 8 écrans de l'application, 16 tailles de 280 à 1920 px | aucun débordement |
| Brave, profils iPad Mini, iPad Pro 13, iPhone SE, Galaxy Z Fold 5 | stable, 0 redimensionnement |
| APK dans l'émulateur Android (téléphone, tablette, rotation) | affichage correct |

Le backend n'a pas été recompilé : aucun fichier Java n'est modifié.

## Sécurité et limites

- `?demo=true` n'affiche que des données fictives et ne donne aucun accès : le
  gateway et les services vérifient toujours les droits.
- Aucun secret lu, affiché ou commité.
- Non testé sur iPhone, iPad ou tablette réels ; aucun projet iOS n'est généré.
- React Native : vérification des types seulement, pas d'exécution.
- Les dernières retouches de la barre d'accueil ont été vérifiées dans Chrome,
  pas dans l'émulateur.
- L'interface arabe (RTL) et les formulaires n'ont pas été revus à toutes les
  tailles. Le thème de connexion Keycloak n'est pas modifié.
- L'étape `npm audit` de la CI restera rouge tant que `ws` et `parse5` ne sont
  pas mis à jour ; à traiter dans une tâche séparée.

## Rollback

Annuler le commit de cette tâche avec `git revert`. Aucune donnée, aucun schéma
et aucune configuration Keycloak ne sont concernés.
