# ADR-004 : canaux mobile PWA, Capacitor et React Native

Date : 2026-12-14. Statut : **proposé / expérimentation locale**, pas une
décision acceptée par le propriétaire. Aucune livraison Azure, aucun push.

## Contexte

Le cahier des charges décrit une plateforme web ; il ne demande pas d'application
mobile. Le frontend React 19/Vite est déjà responsive, bilingue FR/AR et branché
sur le gateway et Keycloak. Une app mobile est demandée comme extension pour la
démonstration sur un Samsung.

Trois besoins différents se mélangent :

1. installer rapidement l'existant sur un téléphone ;
2. produire un APK démontrable sans réécrire les écrans ;
3. disposer d'une base native pour de futurs parcours mobiles.

## Décision proposée

- **PWA** : ajouter un manifest, des icônes, un service worker de coque et les
  métadonnées iOS/Android au frontend existant. Aucune dépendance npm nouvelle.
- **Capacitor** : projet npm séparé dans `mobile/capacitor/`, qui embarque
  `frontend/dist` et génère Android/iOS à la demande.
- **React Native/Expo** : projet séparé dans `mobile/react-native/`, client natif
  en lecture pour les modules, authentification OIDC PKCE et stockage sécurisé.
- Les trois restent **hors CI** tant qu'ils ne sont pas acceptés ; les gardes
  web existantes ne sont ni modifiées ni affaiblies.

## Raisons

- La PWA et Capacitor réutilisent le code métier et l'accessibilité déjà testés.
- Un projet React Native séparé évite de casser le lockfile frontend ou de
  dupliquer des écrans dans le même build.
- Le téléphone ne doit jamais exposer les services : `adb reverse` ou réseau local
  uniquement.

## Conséquences

- Documentation dédiée, Keycloak à configurer par l'opérateur local.
- Pas de promesse de parité immédiate pour React Native.
- Une validation sur appareil réel et une revue de sécurité restent requises
  avant toute diffusion.
- Si l'encadrant refuse le hors-périmètre, les dossiers peuvent être retirés sans
  impact sur l'application web (rollback = suppression des ajouts).
