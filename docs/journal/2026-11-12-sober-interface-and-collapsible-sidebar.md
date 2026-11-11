# Interface sobre et menu latéral repliable

Date : 2026-11-12 (Africa/Casablanca). Branche : `sultan`. Non poussé au moment
de cette note.

## Demande

Une interface plus professionnelle, claire et moderne, qui ne donne pas
l'impression d'avoir été générée ; un menu latéral qu'on peut replier et
déplier ; pas de séparateurs dans ce menu.

## Ce qui donnait un aspect « généré »

- Page d'accueil de type page marketing : titre en dégradé (« Une seule
  sphère »), orbites et étincelles animées, bandeau défilant, grille « bento »,
  slogans (« La preuve d'abord. Le bruit ensuite. »), section listant les
  bibliothèques d'animation utilisées.
- Sur-titres en majuscules espacées sur chaque page (« MODULE · MAINTENANCE »),
  icône inclinée à droite des titres, titres de 46 px très resserrés.
- Textes de 9 à 11 px, intitulés de tableaux en majuscules.
- Menu sombre avec logo lumineux en dégradé, carte « 4 services connectés »
  figée, séparateurs.

## Changements

- `frontend/src/theme.css` (nouveau, chargé en dernier) : palette neutre, un
  seul accent sarcelle, IBM Plex Sans partout, texte 13–14 px, bordures 1 px,
  rayons 8–10 px, ombres discrètes ; boutons, champs, onglets, tableaux,
  badges, cartes, tiroirs et écrans de connexion harmonisés.
- Menu latéral clair, groupé (Pilotage, Laboratoire, Suivi, Plateforme),
  **sans séparateur** ; bouton « Replier le menu » et raccourci **Ctrl+B** ;
  en mode replié, icônes seules avec info-bulle, libellés conservés pour les
  lecteurs d'écran ; préférence mémorisée dans le navigateur (le menu marche
  aussi si le stockage est bloqué). Sur mobile, le tiroir reste inchangé.
- Barre du haut : fil d'Ariane « LabSphere › page », recherche (Ctrl K),
  environnement, avatar.
- `PageHeader` : titre 24 px, une phrase de contexte, badges, actions ; plus de
  sur-titre ni d'icône inclinée (le fil d'Ariane donne le contexte).
- Page d'accueil réécrite : présentation factuelle du CAC, photo de
  laboratoire, liste des modules avec leur état réel (Connecté / Maquette),
  fonctionnement en 3 étapes, encart étiquette QR. Plus aucune animation
  décorative.
- Écrans « Connexion requise » sobres (modules et registre) ; titre en double
  retiré du registre.

## Validation

| Contrôle                                  | Résultat                                                   |
| ----------------------------------------- | ---------------------------------------------------------- |
| `npm run typecheck`, `lint`, `format`     | OK                                                         |
| `npm test`                                | 29 fichiers, 207 tests OK ; couverture 93,8 %              |
| `npm run build`                           | OK ; JS 607 kB (185 kB gzip), contre 780 kB (251 kB) avant |
| `e2e/equipment.mjs` (vraie pile locale)   | `EQUIPMENT_BROWSER_PASSED`                                 |
| `e2e/life-record.mjs` (vraie pile locale) | `LIFE_RECORD_E2E_PASSED`                                   |
| Captures 1440 px, menu replié, 390 px     | aucun débordement horizontal, aucune erreur JavaScript     |

## Limites

- Les anciennes feuilles `styles.css` et `design.css` restent en place ;
  `theme.css` les surcharge. Un nettoyage de ces fichiers est possible plus
  tard.
- `motion.tsx` (GSAP, Anime.js, Lenis) n'est plus utilisé par l'accueil ; il
  reste testé et peut être retiré dans un ticket séparé avec ses dépendances.
- Pas de thème sombre.

## Retour arrière

Retirer l'import de `theme.css` dans `main.tsx` et revenir aux versions
précédentes de `App.tsx`, `ui.tsx`, `OverviewPage.tsx`, `AuthGate.tsx`,
`EquipmentWorkspace.tsx`.

## Itération 2 : couleurs et photos

Retour de Sultan : la version sobre était trop blanche et trop neutre. Ajouts
dans `frontend/src/theme-color.css` (chargé après `theme.css`) :

- menu latéral vert laboratoire foncé, accent turquoise, toujours sans
  séparateur et repliable ;
- une couleur et une photographie par module (`data-module` sur la zone de
  travail) : bannière photo en tête de chaque page avec icône colorée ;
- accueil : grande bannière photo, chiffres clés factuels (7 modules,
  5 rôles, règle vert/orange/rouge, ISO/IEC 17025), cartes de modules
  illustrées, bande « Fonctionnement » colorée, encart QR sur photo ;
- écran « Connexion requise » avec photo.

Toujours sans texte en dégradé, halo, rotation ni animation décorative.
Validation identique : 207 tests OK, build OK, `EQUIPMENT_BROWSER_PASSED`,
`LIFE_RECORD_E2E_PASSED`.
