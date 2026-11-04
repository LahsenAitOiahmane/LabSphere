# Sultan — terminer SCRUM-75 et SCRUM-78

## État réel

Attribution et critères confirmés par Sultan : SCRUM-75 et SCRUM-78.
SCRUM-75 exige navigation/URL, responsive et accessibilité testés ; SCRUM-78
exige filtres pôle/type/statut, état URL cohérent, pagination et contrats API/test.

Cette contribution ajoute une navigation conservée dans l’URL et synchronisée
avec l’historique du navigateur, ainsi qu’une recherche multicritère responsive
sur quatre exemples fictifs. La démonstration nécessite une activation explicite.
Elle ne contacte aucune API et ne constitue pas une livraison métier complète.

Complément : filtres, page et taille synchronisés dans l’URL, pagination de
démonstration, titre du document et focus du contenu lors du changement de module.
Le contrat proposé et les routes retenues sont décrits dans
`docs/contracts/equipment-search.md` ; leur compatibilité backend reste à valider.

## A. Vérifier les exigences

1. Ouvrir chaque ticket dans Jira.
2. Copier la description, les critères d’acceptation, les commentaires utiles et
   les liens des PR existantes.
3. Confirmer avec l’équipe ce qui appartient au frontend et au backend.
4. Vérifier les travaux déjà présents sur la branche distante `sultan` avant de
   synchroniser : la branche locale a été créée depuis la copie locale de main.
   Ne pas forcer un push si les historiques diffèrent.

## B. Tester l’interface

Dans PowerShell, arrêter d’abord le serveur Vite Windows éventuellement ouvert :

```powershell
cd C:\Users\USER\Desktop\DevSecOps\LabSphere\LabSphere\frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --strictPort
```

Ouvrir http://localhost:5173. Utiliser un environnement cohérent : éviter de
partager le même `node_modules` entre Windows et WSL.

Vérifications manuelles :

- Chaque module présente le bon titre et l’élément actif est identifiable.
- Après changement de module, recharger conserve le module sélectionné.
- Les boutons précédent/suivant du navigateur retrouvent les modules visités.
- Le lien Santé et le retour vers les modules fonctionnent.
- Dans Équipements, aucune donnée fictive ne s’affiche avant activation.
- Activer la démonstration, chercher `electronique` sans accent : un résultat.
- Combiner Chimie, HPLC et Fonctionnel : un résultat.
- Chercher une valeur inexistante : état vide explicite.
- Réinitialiser : quatre résultats. Désactiver : disparition des exemples.
- Contrôler à 360, 768 et 1440 pixels ; le tableau défile dans son conteneur.
- Parcourir avec Tab et Maj+Tab ; vérifier focus, libellés et lien d’évitement.

Ces vérifications visuelles restent à effectuer dans un vrai navigateur.
Un contrôle automatisé est fourni dans `build-config/frontend-browser-check.cjs`.
Il teste à 360, 768 et 1440 px la navigation, le clavier, les filtres, l’historique,
la pagination, le débordement horizontal et axe WCAG A/AA.

Installation isolée des outils facultatifs, sous Linux :

```bash
npm install --prefix /tmp/opencode/labsphere-browser-check --no-package-lock playwright @axe-core/playwright
/tmp/opencode/labsphere-browser-check/node_modules/.bin/playwright install chromium
NODE_PATH=/tmp/opencode/labsphere-browser-check/node_modules node build-config/frontend-browser-check.cjs
```

L’application doit tourner sur 5174 ; `LABSPHERE_PREVIEW_URL` permet de changer
cette adresse. Ces outils ne sont pas ajoutés aux dépendances de l’application
ni à la CI. Sur ce WSL, le lancement est bloqué par `libglib-2.0.so.0` absente.
Une exécution réussie d’axe ne remplace pas la revue visuelle ni un audit complet.

## C. Accord avec AA : SCRUM-76 et SCRUM-77

Demander un contrat validé pour :

- URL et méthode de recherche des équipements ;
- paramètres nom/code, pôle, type et état, avec leurs identifiants et valeurs ;
- combinaison des filtres, recherche avec/sans accents ;
- pagination, tri, limites et nombre total ;
- format exact de la réponse et des erreurs ;
- endpoints des listes de pôles, types et états ;
- authentification et autorisations par rôle/pôle ;
- disponibilité du routage gateway et configuration locale du proxy/CORS.

Aucune URL d’API métier n’est supposée implémentée par cette contribution.

## D. Intégration réelle de SCRUM-78

Une fois le contrat et l’authentification disponibles :

1. Ajouter un client HTTP typé utilisant le contrat validé.
2. Charger les référentiels réels pour les sélecteurs.
3. Envoyer recherche et filtres au serveur : ne pas filtrer seulement une page
   locale de résultats quand la base est paginée.
4. Gérer chargement, absence de résultats, erreurs réseau et reprise.
5. Distinguer session expirée (401) et accès interdit (403).
6. Annuler les requêtes obsolètes pour éviter que d’anciens résultats remplacent
   ceux de la recherche la plus récente.
7. Ajouter pagination et tests selon le contrat.
8. Tester le parcours réel avec gateway, Keycloak et PostgreSQL.
9. Ne jamais remplacer une erreur serveur par les exemples fictifs.

## E. Vérification avant livraison

Depuis frontend :

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run build
npm.cmd audit --audit-level=high
```

## F. Livraison à l’équipe

1. Examiner `git status` et `git diff` sur `sultan`.
2. Vérifier les critères Jira un par un ; documenter les dépendances bloquantes.
3. Faire des captures desktop/mobile, ajouter les résultats des tests.
4. Ajouter explicitement les fichiers de la contribution avec `git add`.
5. Créer un commit mentionnant SCRUM-75 et SCRUM-78.
6. Synchroniser prudemment avec les branches distantes, puis pousser sur sultan.
7. Ouvrir une PR vers main avec périmètre réalisé et travail restant.
8. Passer en revue selon le workflow de l’équipe ; demander la revue de Lahsen.
9. Passer Done uniquement après satisfaction des critères et acceptation.

Une PR préparatoire est possible dès maintenant, mais la recherche sur données
fictives ne suffit pas à déclarer SCRUM-78 terminé.

## Point Jira proposé après réception des critères

SCRUM-75 : navigation URL/historique, titre et focus implémentés et testés en
composants ; recette navigateur responsive/accessibilité préparée mais bloquée
sur WSL par une dépendance Chromium manquante. Revue et validation restantes.

SCRUM-78 : interface de filtres dynamiques, URL et pagination implémentées sur
adaptateur fictif explicite ; contrat proposé et tests ajoutés. Intégration réelle
en attente de validation du contrat et de disponibilité de SCRUM-76/77.
