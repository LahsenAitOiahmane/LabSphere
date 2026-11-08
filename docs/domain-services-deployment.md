# Déploiement des services maintenance, étalonnage et stock

Tickets : SCRUM-82, SCRUM-83 (maintenance), SCRUM-85, SCRUM-86, SCRUM-87 (étalonnage,
qualité, statut tricolore), SCRUM-90, SCRUM-91 (stock), SCRUM-76 (routes gateway).
Même format que [la préparation équipements](equipment-deployment.md). Cette PR contient
le code **et** le câblage : migrations, secrets, URL internes, routes gateway et preuves.
Aucune PR préalable n’est nécessaire ; seule l’installation du contrôleur de livraison
sur la VM reste une action opérateur (§5).

## 1. Migrations de base de données

Chaque service applique **sa** migration Flyway au démarrage, avec son rôle PostgreSQL
dédié, dans **son** schéma (`create-schemas=false`, `clean-disabled=true`). Aucune clé
étrangère ni requête ne traverse un schéma ; aucun exemple métier n’est inséré.

| Service | Migration | Schéma / rôle | Contenu principal |
|---|---|---|---|
| maintenance-service | `V1__maintenance_workflow.sql` | `maintenance` / `svc_maintenance` | prestataires, plans, interventions, pièces*, historique de statuts*, alertes de plan, audit*, outbox, idempotence |
| calibration-service | `V1__calibration_quality.sql` | `calibration` / `svc_calibration` | étalons, plans, étalonnages, mesures (écart/conformité générés, figées après envoi), NC, actions, statuts tricolores, audit*, outbox |
| stock-service | `V1__stock_ledger.sql` | `stock` / `svc_stock` | produits, données chimiques, lots, mouvements*, inbox d’événements, idempotence, alertes de lot, audit*, outbox |

\* tables append-only protégées par trigger (UPDATE/DELETE refusés).

Les schémas et rôles **existent déjà** : `infra/compose/postgres/init.sh` les a créés
au premier démarrage du volume (boucle sur les six services). Sur la base Azure, vérifier
leur présence et leur propriétaire **sans rejouer** le bootstrap ni recréer le volume :

```sql
SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace
WHERE nspname IN ('maintenance','calibration','stock');   -- propriétaires svc_<schéma>
```

Faire une sauvegarde vérifiée avant le premier démarrage (première migration). Ne jamais
modifier une migration appliquée : toute évolution est une V2.

## 2. Noms des secrets

Fichiers déjà générés sur la VM par `infra/scripts/deploy-dev-dependencies.sh`, montés en
lecture seule, **un seul par service** (vérifié par `test_delivery.py`) :

| Secret Compose | Fichier hôte | Monté dans | Lu par |
|---|---|---|---|
| `maintenance_db_password` | `/srv/labsphere/config/secrets/maintenance_db_password` | `/run/secrets/` | maintenance-service |
| `calibration_db_password` | `/srv/labsphere/config/secrets/calibration_db_password` | `/run/secrets/` | calibration-service |
| `stock_db_password` | `/srv/labsphere/config/secrets/stock_db_password` | `/run/secrets/` | stock-service |
| `equipment_db_password` | inchangé | `/run/secrets/` | equipment-service |

Chaque service lit son secret par `configtree` (`<SERVICE>_SECRETS_DIR=/run/secrets/`).
Vérifier sans l’imprimer qu’il correspond au mot de passe du rôle et qu’il est lisible
par l’UID 10001. La gateway, document et notification ne reçoivent **aucun** secret.

## 3. Paramètres et URL internes

| Conteneur | Variables ajoutées (fixes, dans `delivery.py`) |
|---|---|
| maintenance-service | `MAINTENANCE_DB_URL=jdbc:postgresql://postgres:5432/cac?currentSchema=maintenance`, `MAINTENANCE_DB_USER=svc_maintenance`, `MAINTENANCE_SECRETS_DIR=/run/secrets/`, `EQUIPMENT_SERVICE_URL=http://equipment-service:8080` |
| calibration-service | `CALIBRATION_DB_URL=…currentSchema=calibration`, `CALIBRATION_DB_USER=svc_calibration`, `CALIBRATION_SECRETS_DIR=/run/secrets/`, `EQUIPMENT_SERVICE_URL=http://equipment-service:8080` |
| stock-service | `STOCK_DB_URL=…currentSchema=stock`, `STOCK_DB_USER=svc_stock`, `STOCK_SECRETS_DIR=/run/secrets/` |
| api-gateway | `EQUIPMENT_SERVICE_URL=http://equipment-service:8080`, `MAINTENANCE_SERVICE_URL=http://maintenance-service:8080`, `CALIBRATION_SERVICE_URL=http://calibration-service:8080`, `STOCK_SERVICE_URL=http://stock-service:8080` |

Les issuer/JWK/audience OIDC restent ceux de tous les backends (inchangés). Les ports
hôtes restent en loopback (8083/8084/8085). Les URL sont des origines HTTP fixes, validées
au démarrage (pas d’identifiant, de chemin ni de query) ; aucune n’est fournie par l’appelant.

Appels de service à service : maintenance et étalonnage interrogent **l’API**
équipements (`GET /api/v1/equipments/{id}`) avec **le jeton de l’appelant**, pour vérifier
l’équipement et son pôle ; délai 3 s, pas de redirection, 403/404 → « inaccessible »,
autre erreur → 503. Aucune lecture SQL inter-schéma.

## 4. Routes de la gateway

Liste blanche explicite (`DomainProxy`) ; tout autre chemin répond 404 sans atteindre un
service. Méthodes GET/POST/PUT/DELETE ; mêmes limites que les équipements (requête 64 Kio,
réponse 2 Mio, délais 3 s/10 s, redirections refusées, en-têtes relayés : Authorization,
Content-Type, Accept, If-Match, Idempotency-Key ; cookies jamais relayés).

| Préfixe | Upstream | Chemins |
|---|---|---|
| `/api/v1/interventions` | maintenance | racine, `/{id}`, `/{id}/assignment|start|resolution|validation|rejection|cancellation|history|parts` |
| `/api/v1/maintenance-plans`, `/maintenance-providers` | maintenance | racine, `/{id}` |
| `/api/v1/calibrations` | calibration | racine, `/{id}`, `/{id}/measures|submission|decision|signature` |
| `/api/v1/calibration-plans`, `/calibration-standards` | calibration | racine, `/{id}` |
| `/api/v1/non-conformities` | calibration | racine, `/{id}`, `/{id}/analysis|actions|treatment|verification-request|verification`, `/{id}/actions/{actionId}/completion` |
| `/api/v1/equipment-status/{equipmentId}` | calibration | lecture du feu tricolore |
| `/api/v1/stock-products` | stock | racine, `/{id}`, `/{id}/lots|movements|receipts|consumptions|adjustments` |
| `/api/v1/stock-events/piece-used`, `/stock-lots/expiring` | stock | — |

Les identifiants sont numériques (`[0-9]+`). Un contrôle automatique a vérifié que les
41 chemins des trois contrats OpenAPI sont tous routés. L’edge `/api/` reste same-origin.

## 5. Preuves qu’une requête authentifiée traverse la gateway

1. **CI, sans décodeur simulé** — `AuthenticatedGatewayTest` : un jeton signé RSA (comme
   Keycloak) est vérifié par la gateway contre un endpoint JWKS ; issuer, audience
   `labsphere-api`, expiration et rôle realm sont contrôlés, puis l’appel est relayé avec le
   jeton de l’appelant. Signature étrangère, mauvais issuer, mauvaise audience, jeton expiré
   ou illisible → 401 ; rôle inconnu → 403 ; dans tous ces cas **rien n’atteint le service**.
2. **CI, routage** — `DomainProxyTest` : chacune des 42 routes atteint son seul service,
   Authorization/Idempotency-Key relayés, cookies non relayés, chemins inconnus → 404.
3. **Services** — chaque service revalide le jeton et applique rôle/pôle
   (tests sans jeton, mauvais rôle, mauvais pôle/IDOR dans chaque module).
4. **Bout en bout réel en local** — `infra/local/gateway_proof.py` (ci-dessous) : vrai
   Keycloak, vraie gateway, vrais services et PostgreSQL. Imprime seulement les statuts et
   se termine par `GATEWAY_PROOF_PASSED`. Le résultat est joint à la PR.
5. **Après déploiement sur la VM** — même parcours via `https://<vm>/api/...` (§7).

## 6. Exécuter la preuve locale (Windows PowerShell)

```powershell
py -3 infra/local/dev.py up
py -3 infra/local/equipment_demo.py
.\mvnw.cmd -B -ntp -DskipTests -pl backend/api-gateway,backend/equipment-service,backend/maintenance-service,backend/calibration-service,backend/stock-service -am package
```

Cinq terminaux à la racine (arrêter Java avant de reconstruire les JAR) :

```powershell
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
java -jar backend/maintenance-service/target/maintenance-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
java -jar backend/calibration-service/target/calibration-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
java -jar backend/stock-service/target/stock-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
java -jar backend/api-gateway/target/api-gateway-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

Puis : `py -3 infra/local/gateway_proof.py`

Le script crée (une seule fois) un client local `labsphere-local-proof` marqué comme lui
appartenant, mot de passe autorisé **uniquement** sur ce client local, pour les deux comptes
synthétiques de démonstration ; le client navigateur reste PKCE. Il ne cible jamais Azure,
n’imprime ni jeton ni mot de passe, et crée des fiches synthétiques « Gateway proof ».
Il vérifie : sans jeton → 401 ; jeton altéré → 401 ; équipement créé ; intervention
déclarée (gateway → maintenance → équipements avec le jeton relayé) ; plan d’étalonnage et
feu ORANGE ; produit et réception de stock ; technicien refusé sur le catalogue → 403 ;
route inconnue → 404.

## 7. Séquence de mise en service (avec Lahsen)

1. Revue et CI du commit exact (quatre jobs).
2. Suspendre le timer de livraison et attendre la fin de l’exécution en cours.
3. Installer le contrôleur `delivery.py` revu (procédure `infra/delivery/README.md`) :
   fusionner la PR ne remplace pas le contrôleur root installé.
4. Vérifier schémas/rôles (§1) et secrets (§2) sans les imprimer, puis relancer la livraison.
5. Contrôler l’historique Flyway V1 de chaque schéma, la readiness des quatre conteneurs,
   puis avec un compte réel : `GET /api/v1/interventions` 200, sans jeton 401, création
   d’une intervention sur un équipement existant 201, `GET /api/v1/equipment-status/{id}` 200,
   `GET /api/v1/stock-products` 200.

## 8. Retour arrière

Revenir au manifeste/images acceptés précédemment via la procédure opérateur. Les tables V1
restent en place (un rollback d’image ne supprime pas une migration) ; pas de Flyway clean,
DROP SCHEMA ni suppression de volume. Les services sans câblage n’ont aucun utilisateur.
