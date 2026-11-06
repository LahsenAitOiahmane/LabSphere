# Service équipements — premier incrément fonctionnel

Ce service fournit le registre des équipements : création, lecture, remplacement,
archivage logique, recherche paginée, codes automatiques et référentiels pôles/types.
Il utilise Java 21, Spring Boot 4, PostgreSQL 16 et Flyway.

Contrat versionné : [OpenAPI 3.1](src/main/resources/openapi/equipment-api.yaml).
Parcours navigateur et explication pour l’équipe : [guide de démonstration](../../docs/equipment-demo.md).
Ce code constitue une contribution locale ; le déploiement Azure existant et les
autres branches ne sont pas supposés l’exécuter.

## Architecture

```text
HTTP + JWT → contrôleurs/DTO → EquipmentService → domaine pur
                                     ↓
                               EquipmentStore (port)
                                     ↓
                              JdbcEquipmentStore
                                     ↓
                     PostgreSQL, schéma equipment uniquement
```

- `domain/` : données, validation, états et règles d’archivage, sans Spring/JPA.
- `application/` : cas d’utilisation, transactions, permissions et port de stockage.
- `adapter/in/web/` : DTO, traduction JWT, API et erreurs Problem Details.
- `adapter/out/persistence/` : SQL paramétré, séquences, audit et outbox.
- `db/migration/` : migration initiale, sans données de démonstration.

Le choix JDBC conserve le domaine indépendant et permet d’exprimer explicitement
l’allocation atomique des codes PostgreSQL et les comparaisons de version.
Les suppressions physiques ne sont pas exposées par l’API.

## Démarrage local

Depuis la racine du dépôt, avec Docker Desktop Linux démarré et Java 21 installé :

```powershell
py -3 infra/local/dev.py doctor
py -3 infra/local/dev.py up
.\mvnw.cmd -B -ntp clean verify
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

Linux/WSL : remplacer `py -3` par `python3` et `.\mvnw.cmd` par `bash ./mvnw`.
Le JDK portable utilisé pour cette contribution, s’il est toujours présent, est
`/tmp/opencode/labsphere-java/jdk-21.0.13+9`. Il n’est pas installé globalement.

La configuration locale lit le secret généré `equipment_db_password` via configtree
dans `.labsphere-local/labsphere-local/secrets/` (chemin relatif au lancement).
Ne pas utiliser le compte administrateur PostgreSQL pour l’application.

| Variable | Valeur par défaut / usage |
| --- | --- |
| `EQUIPMENT_DB_URL` | `jdbc:postgresql://localhost:15432/cac?currentSchema=equipment` |
| `EQUIPMENT_DB_USER` | `svc_equipment` |
| `EQUIPMENT_DB_PASSWORD` | Surcharge facultative du secret configtree |
| `EQUIPMENT_SECRETS_DIR` | Répertoire configtree, avec `/` final ; `/run/secrets/` en conteneur |
| `OIDC_ISSUER_URI` | `http://localhost:8081/realms/cac` |
| `OIDC_AUDIENCE` | `labsphere-api` |
| `OIDC_JWK_SET_URI` | Optionnel, URL interne des clés ; ne change pas l’émetteur attendu |
| `PORT` | `8082` |

Flyway exige que le schéma existe déjà, ce que fait `infra/local/dev.py up` sur
une base neuve. Il crée les tables avec leur compte propriétaire. Pas de `ddl-auto`,
de reset de volume ni de baseline automatique sur un schéma inconnu.

Santé : http://localhost:8082/actuator/health. Ce JSON n’est pas une interface
graphique. Les requêtes métier nécessitent un JWT ; aucun profil permit-all.

## Identité et droits

Le token doit être signé par l’émetteur configuré, non expiré, avec l’audience
`labsphere-api`, un `sub` et les rôles Keycloak dans `realm_access.roles`.

| Profil | Lecture | Création/modification | Archivage/référentiels |
| --- | --- | --- | --- |
| DIRECTEUR | Tous les pôles, y compris archives | Tous les pôles | Oui |
| QUALITE | Tous les pôles actifs | Non | Non |
| RESPONSABLE_POLE | Pôles autorisés | Pôles autorisés | Non |
| TECHNICIEN / UTILISATEUR | Pôles autorisés, prix masqué | Non | Non |

Pour les trois profils limités, un mapper Keycloak administré doit émettre
`pole_codes: ["CHIM", "ELEC"]`. Les codes viennent d’une attribution administrateur,
jamais d’un champ modifiable par l’utilisateur. Une claim absente/malformée ne
donne aucun accès local. Un équipement d’un autre pôle répond 404 ; une recherche
explicitement demandée sur un pôle interdit répond 403. Le filtrage et le comptage
sont faits dans SQL avant pagination. Les prix sont masqués hors Direction,
Qualité et Responsables de pôle.

Le realm source fournit les mappers d’audience et de pôles. Sur un realm local
déjà importé, `python3 infra/local/equipment_demo.py` les applique et crée deux
comptes synthétiques. Les attributs de pôles sont réservés à l’administrateur.
La politique MFA Directeur/Qualité relève également de la
configuration Keycloak ; ces endpoints n’ajoutent pas de vérification `amr`.
Les libellés de responsables dans une fiche ne donnent jamais de permissions.

## Essai de l’API (Postman ou client HTTP)

Utiliser un **access token** obtenu par le parcours OIDC autorisé ; ne pas utiliser
un ID token ni activer le password grant pour contourner l’authentification.
Ajouter `Authorization: Bearer <access-token>` et `Content-Type: application/json`.

1. Avec DIRECTEUR, `POST /api/v1/equipment-references/poles` :

```json
{"code":"CHIM","name":"Chimie"}
```

2. `POST /api/v1/equipment-references/types` :

```json
{"code":"RAMAN","name":"Spectromètre Raman"}
```

3. `POST /api/v1/equipments`, avec un UUID dans `Idempotency-Key` :

```json
{
  "name": "Raman NanoSP",
  "pole": "CHIM",
  "type": "RAMAN",
  "status": "FONCTIONNEL",
  "manufacturer": "SOL Instruments",
  "model": "NanoSP",
  "serialNumber": "EXEMPLE-001",
  "acquisitionDate": "2026-10-01",
  "commissionedOn": "2026-10-10",
  "purchasePrice": 125000.00,
  "location": "Bâtiment A, salle 12"
}
```

Réponse : 201, `Location`, `ETag: "0"`, identifiant et code généré
`CAC-CHIM-RAMAN-001` si c’est le premier de cette catégorie. Même clé et même
demande normalisée rejouent le résultat initial ; autre contenu avec cette clé : 409.
L’idempotence est limitée au sujet JWT et enregistrée dans la transaction.

4. `GET /api/v1/equipments?pole=CHIM&type=RAMAN&status=FONCTIONNEL&q=raman&page=1&size=10`.

Réponse `{items,total,page,size}` ; noms/code insensibles à la casse et aux accents,
caractères SQL `%`/`_` traités littéralement, tri stable par identifiant croissant,
page à partir de 1 et taille maximale 100. Une page trop éloignée revient à la
dernière page. Les libellés frontend doivent être associés aux codes des catalogues.
Les catalogues acceptent aussi `page`/`size` (défaut 1/100) et renvoient un tableau ;
charger les pages suivantes jusqu’à une page courte/vide.

5. `GET /api/v1/equipments/{id}` fournit la fiche et son ETag.
6. `PUT /api/v1/equipments/{id}`, avec `If-Match` égal à l’ETag, remplace la fiche.
   Les champs facultatifs omis deviennent null. Le code, le pôle et le type sont
   immuables dans cet incrément ; une mutation concurrente répond 409.
7. Passer un appareil hors service puis réformé avant
   `DELETE /api/v1/equipments/{id}` avec l’ETag courant : 204 et archivage logique.

Transitions : FONCTIONNEL ↔ EN_MAINTENANCE ; chacun peut devenir HORS_SERVICE ;
HORS_SERVICE → FONCTIONNEL ou REFORME ; REFORME est terminal. Une transition
interdite répond 422. Le maintien du même état est autorisé.

## Fiabilité et preuves

Création/modification/archivage écrivent dans la même transaction : fiche,
audit avant/après et événement outbox. La création écrit aussi son résultat
d’idempotence. Le code est alloué par UPSERT atomique, pas par `MAX(id)+1`.
L’unicité fabricant/modèle/numéro de série est contrôlée par PostgreSQL quand
les trois champs sont renseignés. Le code n’est pas réutilisé après archivage.

Tests : domaine, MockMvc, migrations PostgreSQL 16 vierge/rejouée, compte non
superutilisateur, refus d’accès au schéma stock, concurrence, audit immuable,
contrat OpenAPI/DTO et parcours HTTP avec de vrais JWT signés et un serveur JWKS
temporaire. Ce dernier teste la cryptographie sans prétendre valider Keycloak.

Les tests PostgreSQL utilisent Zonky uniquement en portée test : un vrai processus
PostgreSQL 16 éphémère, sans Docker, sans H2, sans connexion à vos données locales.
Exécuter Maven comme utilisateur normal (initdb refuse root). Linux x86_64 est la
plateforme de validation ; la dépendance inclut aussi les binaires Windows/macOS x64,
sans résultat de test revendiqué sur ces plateformes.

```bash
bash ./mvnw -B -ntp clean verify
python3 -B -m unittest discover -s infra/delivery -p 'test_*.py'
```

Les exclusions SpotBugs ajoutées sont limitées aux constructeurs d’injection
`EI_EXPOSE_REP2`, avec justification : ce sont des collaborateurs Spring partagés,
pas des données utilisateur exposées. Les autres règles et le seuil de couverture
80% restent actifs.

## Frontières de cet incrément

- La cible UML contient des référentiels dédiés localisations/fournisseurs et
  utilisateurs. Ici, seuls pôles/types sont normalisés ; localisation/fournisseur/
  responsables sont des **libellés instantanés**, sans gestion des identités.
  Leur normalisation future exige une migration expand/backfill/contract et une
  évolution explicite du DTO, pas une réécriture de V1.
- Le journal local append-only n’est pas la future fiche de vie multservices,
  ni l’audit transversal chaîné par hachage. Le propriétaire du schéma reste
  administrateur de ses objets ; ce journal n’est pas une preuve anti-administrateur.
- L’outbox persiste des événements `Equipment.CREATE.v1`, `UPDATE.v1`, `ARCHIVE.v1`.
  Leur publication RabbitMQ, retry et consommation ne sont pas implémentées.
- QR, imports, indicateurs, documents et événements de maintenance/étalonnage
  appartiennent aux incréments suivants.
- Le frontend connecté utilise Keycloak et les routes équipements de la gateway.
  Le mode d’exemples fictifs reste disponible uniquement via `/?demo=true`.
  Voir le guide de démonstration pour le lancement des trois programmes.

## Livraison Azure

Le manifeste source ajoute exclusivement le secret `equipment_db_password` au
service équipements et l’adresse interne PostgreSQL. Le Dockerfile de construction
exécute maintenant les tests comme utilisateur non root.
Le contrôleur de livraison installé sur la VM ne se remplace pas automatiquement :
son adoption requiert la procédure opérateur existante, avant livraison de ce JAR.
Aucun changement sur la VM n’est effectué par cette contribution. Vérifier les
permissions de lecture du fichier monté pour UID 10001 et valider le runtime en
environnement de développement après revue. V1 reste additive ; ne pas supprimer
le volume ou exécuter Flyway clean pour revenir à l’ancien JAR.
