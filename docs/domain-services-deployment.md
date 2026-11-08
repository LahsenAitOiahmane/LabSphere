# Déploiement du service stock et preuve via la gateway

Tickets : SCRUM-90, SCRUM-91 (stock), SCRUM-76 (routes gateway).
Maintenance et étalonnage (#48) sont déjà câblés sur Azure par #49
([journal](journal/2026-11-08-wire-maintenance-calibration-azure.md),
[revue](reviews/2026-11-08-pr48-backend-review.md)). Cette PR ajoute le service stock
**dans la même structure** : même proxy `DomainApiProxy`, même boucle de câblage de
`delivery.py`. Aucune PR préalable n’est nécessaire ; l’installation du contrôleur revu sur
la VM reste une action opérateur (§6).

## 1. Migration de base de données

| Service | Migration | Schéma / rôle | Contenu |
|---|---|---|---|
| stock-service | `V1__stock_ledger.sql` | `stock` / `svc_stock` | produits, données chimiques, lots, mouvements*, inbox d’événements, idempotence, alertes de lot, audit*, outbox |

\* append-only, protégées par trigger (UPDATE/DELETE refusés). Flyway au démarrage avec le
rôle dédié, `create-schemas=false`, `clean-disabled=true`, aucun exemple métier. Le schéma et
le rôle **existent déjà** (`infra/compose/postgres/init.sh`). Vérifier sans rejouer le bootstrap :

```sql
SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'stock'; -- svc_stock
```

Sauvegarde vérifiée avant le premier démarrage ; toute évolution future est une V2.

## 2. Secret

| Secret Compose | Fichier hôte | Monté dans | Lu par |
|---|---|---|---|
| `stock_db_password` | `/srv/labsphere/config/secrets/stock_db_password` (déjà généré par `deploy-dev-dependencies.sh`) | `/run/secrets/` | stock-service uniquement |

La gateway ne reçoit aucun secret. `test_delivery.py` vérifie qu’un service base de données ne
reçoit que **son** secret et que les autres n’en reçoivent aucun.

## 3. Paramètres et URL internes (ajoutés à `delivery.py`)

| Conteneur | Variables |
|---|---|
| stock-service | `STOCK_DB_URL=jdbc:postgresql://postgres:5432/cac?currentSchema=stock`, `STOCK_DB_USER=svc_stock`, `STOCK_SECRETS_DIR=/run/secrets/` (pas d’URL équipements : stock ne l’appelle pas) |
| api-gateway | `STOCK_SERVICE_URL=http://stock-service:8080` (en plus des URL équipements/maintenance/étalonnage de #49) |

Port hôte loopback 8085 ; readiness `/actuator/health/readiness` comme les autres backends.

## 4. Routes de la gateway (ajoutées à `DomainApiProxy`)

Même relais borné que les autres domaines (64 Kio, 2 Mio, délais 3 s/10 s, redirections refusées,
en-têtes Authorization/Content-Type/Accept/If-Match/Idempotency-Key, cookies jamais relayés).

| Chemins | Méthodes |
|---|---|
| `/api/v1/stock-products`, `/api/v1/stock-products/{id}` | GET, POST, PUT, DELETE |
| `/api/v1/stock-products/{id}/lots|movements|receipts|consumptions|adjustments` | GET, POST |
| `/api/v1/stock-events/piece-used` | POST |
| `/api/v1/stock-lots/expiring` | GET |

Un contrôle automatique vérifie que les 41 chemins des contrats OpenAPI maintenance, étalonnage
et stock sont tous routés ; tout autre chemin répond 404 sans atteindre un service.

## 5. Preuves qu’une requête authentifiée traverse la gateway

1. **`AuthenticatedGatewayTest` (CI, sans décodeur simulé)** : jeton signé RSA vérifié contre
   un JWKS ; issuer, audience `labsphere-api`, expiration et rôle realm contrôlés, puis appel
   relayé avec le jeton de l’appelant. Signature étrangère, mauvais issuer, mauvaise audience,
   jeton expiré ou illisible → 401 ; rôle inconnu → 403 ; rien n’atteint le service.
2. **`DomainRoutesTest` (CI)** : chacune des 42 routes maintenance/étalonnage/stock atteint
   uniquement son service ; cookies non relayés ; chemins inconnus ou traversée refusés et
   jamais relayés. `EquipmentProxyTest` (#49) reste inchangé hormis l’origine stock.
3. **Services** : stock revalide le jeton ; tests sans jeton, mauvais rôle (technicien sur le
   catalogue → 403, utilisateur sur une consommation → 403).
4. **Bout en bout réel en local** : `infra/local/gateway_proof.py` (vrai Keycloak, gateway,
   services, PostgreSQL) — imprime seulement les statuts, se termine par `GATEWAY_PROOF_PASSED`.

### Exécuter la preuve locale

```powershell
py -3 infra/local/dev.py up            # ou python3 depuis WSL
py -3 infra/local/equipment_demo.py
.\mvnw.cmd -B -ntp -DskipTests -pl "backend/api-gateway,backend/equipment-service,backend/maintenance-service,backend/calibration-service,backend/stock-service" -am package
```

Démarrer les cinq JAR (`java -jar backend/<module>/target/<module>-0.1.0-SNAPSHOT.jar
--server.address=127.0.0.1`), puis `py -3 infra/local/gateway_proof.py`. Le script crée un
client local `labsphere-local-proof` lui appartenant (mot de passe autorisé seulement sur ce
client local, pour les comptes synthétiques) ; le client navigateur reste PKCE. Il ne cible
jamais Azure et n’imprime ni jeton ni mot de passe. Il vérifie : sans jeton 401, jeton altéré
401, équipement créé, intervention déclarée (gateway → maintenance → équipements), plan
d’étalonnage et feu ORANGE, produit et réception de stock, technicien refusé sur le catalogue
403, route inconnue 404.

## 6. Mise en service (avec Lahsen)

1. Revue et CI du commit exact.
2. Suspendre le timer, installer le `delivery.py` revu (`infra/delivery/README.md`).
3. Vérifier schéma/rôle `stock` et le secret sans les imprimer, relancer la livraison.
4. Contrôler Flyway V1 dans `stock`, la readiness de stock-service, puis avec un compte réel :
   `GET /api/v1/stock-products` 200, sans jeton 401, création d’un produit par un responsable
   201, refus pour un technicien 403.

Retour arrière : manifeste/images précédents via la procédure opérateur ; la table V1 reste en
place (pas de Flyway clean, DROP SCHEMA ni suppression de volume).

## 7. Suites de la revue #48

Traitées dans des PR distinctes : approbation indépendante de l’intervention (résolveur
persistant), panne critique → feu rouge (SCRUM-87), certificat PDF de bout en bout
(document-service), livraison des alertes (notification-service, publication RabbitMQ).
