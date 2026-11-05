# Comprendre et montrer le registre équipements

Pour préparer l’environnement Azure avec Lahsen :
[migrations, secrets, OIDC public et gateway](equipment-deployment.md).

## Ce que l’équipe livre

Le registre est le carnet d’identité des appareils du laboratoire. Il permet de
créer une fiche, la retrouver, modifier ses informations et archiver un appareil
réformé. Exemple : un spectromètre Raman du pôle Chimie reçoit automatiquement le
code `CAC-CHIM-RAMAN-001`. Le prochain reçoit `002`, même si deux personnes créent
des fiches simultanément.

```text
Navigateur React :5173 → proxy local Vite → gateway Java :8080
                                              ↓
                                service équipements Java :8082
                                              ↓
                           PostgreSQL Docker :15432 / schéma equipment

Connexion : navigateur ↔ Keycloak Docker :8081 (code d’autorisation + PKCE)
```

La gateway et le service vérifient chacun le jeton. Le navigateur conserve les
jetons en mémoire ; aucun mot de passe utilisateur ne passe par le microservice.
Les rôles déterminent les actions et les pôles accessibles. Le compte technicien
de démonstration lit uniquement CHIM, sans prix d’achat. Le directeur peut créer,
modifier, administrer les référentiels et consulter les archives.

Le service sépare les contrôleurs HTTP, les cas d’utilisation, les règles métier
et le stockage SQL. Une mutation enregistre ensemble la fiche, son audit et un
événement à publier plus tard. Le journal permet de retrouver les modifications.
La publication RabbitMQ de ces événements est un incrément distinct.

## Lancer sur Windows PowerShell

Depuis la racine du dépôt (celle contenant `mvnw.cmd`). Prérequis : Docker Desktop
Linux, Python >=3.12, Node >=22.12 et **JDK 21**. `java -version` doit afficher 21
avant Maven. Installer/sélectionner un JDK 21 si le terminal affiche Java 25.

```powershell
py -3 infra/local/dev.py up
py -3 infra/local/equipment_demo.py
.\mvnw.cmd -B -ntp -pl backend/api-gateway,backend/equipment-service -am verify
```

Le script de démonstration configure l’audience et les pôles sur le realm local
existant et crée deux comptes synthétiques. Il préserve les mots de passe au
second lancement, refuse un compte préexistant non identifié comme démo et ne
se connecte à aucun environnement distant. Il n’insère aucun équipement.

**Terminal 1**, à la racine :

```powershell
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

**Terminal 2**, à la racine :

```powershell
java -jar backend/api-gateway/target/api-gateway-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

**Terminal 3**, à la racine :

```powershell
cd frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --strictPort
```

Ouvrir **http://localhost:5173/** (utiliser localhost pour les redirections OIDC).
Si 5173 est occupé par votre serveur Vite déjà ouvert, utilisez ce serveur ; après
modification de configuration, redémarrez-le dans son terminal avec Ctrl+C.
Arrêter les programmes Java avant de reconstruire leurs JAR, particulièrement
sur un disque Windows. Ctrl+C arrête un serveur sans supprimer les données.

Sur Linux/WSL : `python3`, `bash ./mvnw` et `npm` remplacent les commandes Windows.
Le JDK portable de cette session est `/tmp/opencode/labsphere-java/jdk-21.0.13+9` ;
ce chemin n’existe pas automatiquement chez les autres développeurs.

## Démonstration en dix minutes

1. Cliquer **Se connecter**, utilisateur `demo-equipment-director`.
   Lire son mot de passe localement dans
   `.labsphere-local/labsphere-local/equipment-demo/demo-equipment-director_password`.
2. Ouvrir **Administrer les pôles et types**. Créer le pôle `CHIM` / `Chimie` et le
   type `RAMAN` / `Spectromètre Raman`. S’ils existent, ne pas les recréer.
3. **Créer un équipement** : nom `Raman de démonstration`, pôle CHIM, type RAMAN,
   état Fonctionnel, localisation Salle 12, prix 1200. Enregistrer.
4. La table affiche le code généré. Recharger la page : la fiche reste en base.
5. Rechercher `Raman`, ouvrir la fiche, modifier la localisation, enregistrer.
6. Passer à **Hors service**, enregistrer, puis **Réformé**, enregistrer.
7. Cliquer **Archiver**, confirmer. Cocher **Archives uniquement** et rechercher :
   la fiche est toujours conservée, en lecture seule.
8. Créer une autre fiche active, se déconnecter puis utiliser
   `demo-equipment-technician` (mot de passe dans le fichier homonyme `_password`).
   Les fiches CHIM sont lisibles, le prix est masqué, les commandes d’écriture sont
   absentes. Le backend contrôle ces droits même si on contourne les boutons.

Si deux personnes ouvrent la même version, la deuxième modification reçoit un
conflit : fermer et rouvrir la fiche, puis refaire la modification. Cela évite de
perdre le travail de la première personne. Un nouvel envoi inchangé après une
erreur réseau conserve sa clé de création pour éviter un doublon.

`/?demo=true` donne accès aux anciens exemples fictifs, explicitement séparés.
Une panne de l’API affiche une erreur et ne remplace jamais les résultats réels
par des exemples.

## Vérifier

- http://localhost:8082/actuator/health : service et base, `status: UP`.
- http://localhost:8080/actuator/health : gateway, `status: UP`.
- Sans jeton, `/api/v1/equipments` répond 401 : c’est attendu.
- `py -3 infra/local/dev.py verify` : dépendances Docker et isolation PostgreSQL.
- `npm.cmd test` dans frontend : tests React/API/auth et couverture.
- `npm.cmd run build` : vérification TypeScript et compilation du site.

Test navigateur reproductible, les trois serveurs et comptes de démo étant prêts :

```powershell
cd frontend
npx.cmd playwright install chromium
npm.cmd run test:e2e:local
```

Si Edge est déjà installé sous Windows, il peut remplacer le téléchargement Chromium :
`$env:E2E_BROWSER_CHANNEL='msedge'`, puis `npm.cmd run test:e2e:local`.
Le parcours de cette contribution a été exécuté avec Edge sous Windows.

Ce test utilise les vrais écrans Keycloak, les vraies API et PostgreSQL local. Il
crée une fiche `E2E Raman ...`, vérifie les droits et l’archive pour inspection.
Il peut créer CHIM/RAMAN s’ils sont absents. Aucun jeton ou mot de passe n’est
imprimé. Le test utilise les ports locaux par défaut.

## Message pour la Pull Request

> Cette contribution livre le registre équipements : API Java/PostgreSQL,
> recherche paginée, création et modification de fiches, codes automatiques,
> archivage logique, droits par rôle/pôle, audit transactionnel, protection contre
> les doublons et les écrasements concurrents. Le frontend React passe par la
> gateway et utilise Keycloak avec PKCE. Un script prépare deux comptes locaux et
> un test navigateur permet de reproduire le parcours. Les autres domaines métier
> restent à développer ; les événements outbox sont stockés mais pas encore
> publiés vers RabbitMQ.

Ce périmètre ne comprend pas QR/imports, fiche de vie interservices, normalisation
des fournisseurs/localisations, audit chaîné ou déploiement Azure. MFA Directeur/
Qualité reste une exigence de configuration avant mise en production ; les
comptes de démo locaux n’imposent pas encore ce parcours.

Le push se fait sur `sultan`, puis une PR vers `main`. Les fichiers secrets sous
`.labsphere-local/`, `node_modules` et `target` sont ignorés ; ne pas les forcer.
La CI doit valider la contribution avant fusion. Aucun push ni déploiement n’est
effectué par le script local de démonstration.
