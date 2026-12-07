# Déploiement du service stock, maintenance V2 et preuve via la gateway

Tickets : SCRUM-90, SCRUM-91 (stock), SCRUM-76 (routes gateway), SCRUM-83 (approbation
indépendante, maintenance V2).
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
| maintenance-service | `V2__intervention_resolver.sql` | `maintenance` / `svc_maintenance` | colonne `resolu_par`, trigger qui la tient à jour depuis l’historique, contrainte « le résolveur n’est jamais l’approbateur » |

\* append-only, protégées par trigger (UPDATE/DELETE refusés). Flyway au démarrage avec le
rôle dédié, `create-schemas=false`, `clean-disabled=true`, aucun exemple métier. Le schéma et
le rôle **existent déjà** (`infra/compose/postgres/init.sh`). Vérifier sans rejouer le bootstrap :

```sql
SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'stock'; -- svc_stock
```

Sauvegarde vérifiée avant le premier démarrage ; toute évolution future du stock est une V2.

### Maintenance V2 — compatible retour arrière

V2 est **purement additive** (expand only) ; l’ancienne version du backend (V1 seule) continue
de fonctionner après son passage :

- `resolu_par` est nullable et l’ancien backend ne l’écrit jamais ;
- le trigger `statuts_record_resolver` la renseigne à chaque entrée `RESOLUE` de
  `intervention_statuts`, que tous les backends écrivent déjà : après un retour arrière, le
  résolveur reste juste ;
- la contrainte `interventions_independent_approval` est `NOT VALID` (les lignes historiques ne
  bloquent pas le déploiement) et ne refuse que l’auto-approbation, c.-à-d. le défaut corrigé ;
- au redémarrage, l’ancien backend ignore la migration « future » V2 (comportement Flyway par
  défaut `ignoreMigrationPatterns=*:future`).

`MigrationRollbackTest` (CI) le prouve sur un vrai PostgreSQL 16 : V1, intervention en cours,
V2, puis l’ancien backend démarre (validation Flyway réussie), résout l’intervention avec ses
propres requêtes, se voit refuser l’auto-approbation sans modification, et un autre responsable
valide. Contrôle après déploiement :

```sql
SELECT version, success FROM maintenance.flyway_schema_history ORDER BY installed_rank; -- 1, 2
SELECT count(*) FROM maintenance.interventions
WHERE statut IN ('RESOLUE','VALIDEE') AND resolu_par IS NULL;                          -- 0
SELECT id, code FROM maintenance.interventions WHERE valideur = resolu_par;            -- historique à revoir
```

Note : si une base locale a exécuté la première version de V2 (avant cette correction), la
recréer (`dev.py`) — la somme de contrôle Flyway a changé. Aucune base Azure n’est concernée.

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
| `/api/v1/stock-lots/expiring` | GET |

Un contrôle automatique vérifie que les 40 chemins des contrats OpenAPI maintenance, étalonnage
et stock sont tous routés ; tout autre chemin répond 404 sans atteindre un service.

**Événements de maintenance : jamais publics.** `PieceUsed.v1` n’a pas de route HTTP : ni la
gateway ni stock-service ne l’exposent. Seul le consommateur d’événements interne (RabbitMQ,
suivi séparément) appellera le cas d’usage `MovementService.applyPieceUsed`. La consommation
manuelle reste disponible (`…/consumptions`).

## 5. Preuves qu’une requête authentifiée traverse la gateway

1. **`AuthenticatedGatewayTest` (CI, sans décodeur simulé)** : jeton signé RSA vérifié contre
   un JWKS ; issuer, audience `labsphere-api`, expiration et rôle realm contrôlés, puis appel
   relayé avec le jeton de l’appelant. Signature étrangère, mauvais issuer, mauvaise audience,
   jeton expiré ou illisible → 401 ; rôle inconnu → 403 ; rien n’atteint le service. Un
   technicien authentifié qui envoie un faux `PieceUsed` (`/api/v1/stock-events/piece-used`,
   variantes de casse, slash final, `;param`) est refusé et rien n’atteint stock-service, alors
   que sa consommation manuelle est bien relayée.
2. **`DomainRoutesTest` (CI)** : chacune des 41 routes maintenance/étalonnage/stock atteint
   uniquement son service ; cookies non relayés ; chemins inconnus ou traversée refusés et
   jamais relayés. `EquipmentProxyTest` (#49) reste inchangé hormis l’origine stock.
3. **Services** : stock revalide le jeton ; tests sans jeton, mauvais rôle (technicien sur le
   catalogue → 403, utilisateur sur une consommation → 403) ; faux événement de maintenance
   envoyé directement à stock-service par un technicien, un responsable ou le directeur → 404,
   aucun mouvement ni changement de stock.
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
4. Contrôler Flyway V1 dans `stock` et V2 dans `maintenance` (requêtes §1), la readiness de
   stock-service et de maintenance-service, puis avec un compte réel :
   `GET /api/v1/stock-products` 200, sans jeton 401, création d’un produit par un responsable
   201, refus pour un technicien 403.

Retour arrière : manifeste/images précédents via la procédure opérateur ; les tables restent en
place (pas de Flyway clean, DROP SCHEMA ni suppression de volume). Maintenance V2 n’a pas à
être annulée : l’ancien backend fonctionne avec (§1).

## 7. Suites de la revue #48

Approbation indépendante de l’intervention : traitée dans cette PR (maintenance V2, §1).
Restent dans des PR distinctes : panne critique → feu rouge (SCRUM-87), certificat PDF de bout
en bout (document-service), livraison des alertes et consommateur `PieceUsed`
(notification-service, RabbitMQ).
