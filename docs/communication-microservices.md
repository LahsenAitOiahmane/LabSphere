# Un conteneur par microservice, et comment ils communiquent

Chaque microservice LabSphere a **sa propre image et son propre conteneur**. Il
n'existe pas de conteneur « backend » qui les regroupe. Ce document montre qui
parle à qui, de quelle manière, et ce qui se passe quand l'un d'eux s'arrête.

- **Synchrone (REST)** : l'appelant attend la réponse, car il en a besoin pour
  continuer. Exemple : vérifier que l'appareil existe avant d'ouvrir une panne.
- **Asynchrone (RabbitMQ)** : l'émetteur annonce un fait et continue sans
  attendre. Exemple : « 2 pièces ont été utilisées ».

## 1. Vue d'ensemble

### Synchrone : les appels REST

```mermaid
flowchart TB
    web[Site React<br/>localhost:5173]
    gw[api-gateway<br/>:8080]
    subgraph services[Microservices : un conteneur chacun]
        cal[calibration-service<br/>:8084]
        mt[maintenance-service<br/>:8083]
        doc[document-service<br/>:8086]
        eq[equipment-service<br/>:8082]
        st[stock-service<br/>:8085]
        nt[notification-service<br/>:8087]
    end
    web -->|REST + jeton| gw
    gw ==>|relaie vers chacun des 6 services| services
    cal -->|certificat PDF ?| doc
    cal -->|appareil ?| eq
    mt -->|appareil ?| eq
    doc -->|appareil ?| eq
```

### Asynchrone : les événements RabbitMQ

```mermaid
flowchart LR
    mt[maintenance-service]
    cal[calibration-service]
    st[stock-service]
    q1[[RabbitMQ<br/>file pièces utilisées]]
    q2[[RabbitMQ<br/>file alertes]]
    st2[stock-service<br/>retire les pièces]
    nt[notification-service<br/>alerte, e-mail]

    mt -.->|PieceUsed| q1 -.-> st2
    mt -.->|panne, échéance de maintenance| q2
    cal -.->|échéance d'étalonnage, non-conformité| q2
    st -.->|stock bas, péremption| q2
    q2 -.-> nt
```

## 2. Les conteneurs

| Conteneur              | Port interne | Rôle                              | Schéma PostgreSQL | RabbitMQ         |
| ---------------------- | ------------ | --------------------------------- | ----------------- | ---------------- |
| `api-gateway`          | 8080         | porte d'entrée, contrôle du jeton | aucun             | non              |
| `equipment-service`    | 8082         | registre des appareils            | `equipment`       | non              |
| `maintenance-service`  | 8083         | plans et interventions            | `maintenance`     | publie           |
| `calibration-service`  | 8084         | étalonnages, non-conformités      | `calibration`     | publie           |
| `stock-service`        | 8085         | produits, lots, mouvements        | `stock`           | publie, consomme |
| `document-service`     | 8086         | fichiers versionnés               | `document`        | non              |
| `notification-service` | 8087         | alertes et e-mails                | `notification`    | consomme         |

S'y ajoutent les conteneurs d'infrastructure : PostgreSQL, RabbitMQ, Keycloak et
Redis (démarré, pas encore utilisé par le code).

- **Une seule porte d'entrée.** Seule la gateway publie un port sur le PC
  (`127.0.0.1:8080`). Les ports 8082 à 8087 n'existent que sur le réseau Docker.
- **Données séparées.** Un serveur PostgreSQL, mais un schéma et un compte par
  service. Aucun service ne lit les tables d'un autre.
- **Secrets séparés.** Chaque conteneur ne reçoit que ses propres mots de passe ;
  la gateway n'en reçoit aucun.
- **Adresses par nom.** Un service en appelle un autre par son nom de conteneur,
  par exemple `http://equipment-service:8082`. `localhost` désignerait le
  conteneur lui-même.

Fichiers : [`compose.apps.yaml`](../infra/local/compose.apps.yaml) décrit les 7
conteneurs. [`backend/Dockerfile`](../backend/Dockerfile) est une recette commune :
l'argument `MODULE` choisit le seul service compilé et livré dans l'image.

## 3. Communications synchrones (REST)

| Appelant              | Appelé              | Requête                                              | Quand                                                       | Si l'appelé ne répond pas            |
| --------------------- | ------------------- | ---------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------ |
| site React            | `api-gateway`       | `/api/v1/...`                                        | chaque action à l'écran                                     | erreur affichée                      |
| `api-gateway`         | les 6 services      | même chemin, relayé                                  | chaque appel autorisé                                       | `502`                                |
| `maintenance-service` | `equipment-service` | `GET /api/v1/equipments/{id}`                        | déclaration d'intervention, plan de maintenance             | `503` après 3 s                      |
| `calibration-service` | `equipment-service` | `GET /api/v1/equipments/{id}`                        | création d'un plan, d'un étalonnage ou d'une non-conformité | `503` après 3 s                      |
| `document-service`    | `equipment-service` | `GET /api/v1/equipments/{id}`                        | dépôt d'un document lié à un appareil                       | `503` après 3 s                      |
| `calibration-service` | `document-service`  | `GET /api/v1/documents/{id}` puis `.../{id}/content` | soumission d'un étalonnage : PDF et SHA-256 vérifiés        | `503` après 15 s au plus par lecture |

Le jeton de l'utilisateur est transmis à chaque appel. Le service appelé le
revérifie et applique ses propres droits (rôle et pôle) : passer par un autre
service ne donne aucun droit de plus.

**Pourquoi synchrone ?** La réponse décide de la suite. On ne peut pas ouvrir une
intervention sur un appareil inconnu ou archivé.

## 4. Communications asynchrones (RabbitMQ)

| Émetteur              | Événement                                                   | Exchange                       | File                               | Consommateur           | Effet                                           |
| --------------------- | ----------------------------------------------------------- | ------------------------------ | ---------------------------------- | ---------------------- | ----------------------------------------------- |
| `maintenance-service` | `PieceUsed.v1`                                              | `labsphere.maintenance.events` | `labsphere.stock.piece-used.v1`    | `stock-service`        | retire les pièces du stock                      |
| `maintenance-service` | `Intervention.DECLAREE.v1`                                  | `labsphere.maintenance.events` | `labsphere.notification.alerts.v1` | `notification-service` | alerte de panne si criticité élevée ou critique |
| `maintenance-service` | `MaintenancePlan.DUE_SOON.v1`, `MaintenancePlan.OVERDUE.v1` | `labsphere.maintenance.events` | `labsphere.notification.alerts.v1` | `notification-service` | maintenance proche ou en retard                 |
| `calibration-service` | `CalibrationPlan.DUE_SOON.v1`, `CalibrationPlan.EXPIRED.v1` | `labsphere.calibration.events` | `labsphere.notification.alerts.v1` | `notification-service` | étalonnage proche ou expiré                     |
| `calibration-service` | `NonConformite.OUVERTE.v1`                                  | `labsphere.calibration.events` | `labsphere.notification.alerts.v1` | `notification-service` | alerte de non-conformité                        |
| `stock-service`       | `StockSousSeuil.v1`                                         | `labsphere.stock.events`       | `labsphere.notification.alerts.v1` | `notification-service` | stock faible ou critique                        |
| `stock-service`       | `LotPeremption.SOON.v1`, `LotPeremption.EXPIRED.v1`         | `labsphere.stock.events`       | `labsphere.notification.alerts.v1` | `notification-service` | lot proche de la péremption ou périmé           |

**Pourquoi asynchrone ?** Le technicien doit pouvoir clôturer sa réparation même
si le stock ou les e-mails sont arrêtés. L'effet arrive quelques secondes après.

Trois protections évitent de perdre ou de compter deux fois un événement :

1. **Boîte d'envoi (outbox).** L'action métier et l'événement sont écrits dans la
   même transaction. L'événement est publié ensuite, et marqué publié seulement
   après confirmation de RabbitMQ.
2. **Déduplication.** Le consommateur note l'identifiant reçu. Le même message
   livré deux fois n'a qu'un seul effet.
3. **File des rejets.** Un message invalide, ou qui échoue trop souvent, part dans
   une file `.dead` pour être examiné, sans bloquer les suivants.

Le service équipements écrit aussi des événements dans sa boîte d'envoi, mais ils
**ne sont pas encore publiés** : aucun service ne les consomme aujourd'hui.

## 5. Exemple complet : une panne qui consomme 2 pièces

```mermaid
sequenceDiagram
    actor T as Technicien
    participant G as api-gateway
    participant M as maintenance-service
    participant E as equipment-service
    participant Q as RabbitMQ
    participant S as stock-service
    participant N as notification-service

    Note over T,E: Synchrone : on attend la réponse
    T->>G: déclarer une panne
    G->>M: POST /interventions
    M->>E: GET /equipments/12
    E-->>M: appareil trouvé, pôle Chimie
    M-->>G: 201 intervention créée
    G-->>T: confirmation

    Note over M,N: Asynchrone : personne n'attend
    M-)Q: Intervention.DECLAREE.v1
    Q-)N: alerte de panne (criticité élevée)

    T->>G: résoudre avec 2 pièces
    G->>M: POST /interventions/7/resolution
    M-->>G: 200 résolue
    G-->>T: confirmation immédiate
    M-)Q: PieceUsed.v1 (quantité 2)
    Q-)S: stock 5 → 3
    opt le stock passe sous le minimum
        S-)Q: StockSousSeuil.v1
        Q-)N: alerte de stock
    end
```

## 6. Que se passe-t-il si un conteneur s'arrête ?

| Conteneur arrêté       | Conséquence                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `stock-service`        | les réparations continuent ; les messages attendent et le stock se met à jour au redémarrage     |
| `notification-service` | tout le reste fonctionne ; les alertes sont créées au redémarrage                                |
| `document-service`     | pas de document ni de soumission d'étalonnage ; le reste fonctionne                              |
| `equipment-service`    | pas de nouvelle intervention ni de nouveau plan (`503`) ; les fiches existantes restent lisibles |
| RabbitMQ               | les actions réussissent ; les événements restent en base et partent à son retour                 |
| `api-gateway`          | plus rien n'est accessible depuis le site                                                        |

## 7. Lancer et démontrer

Windows, tout en une commande :

```powershell
powershell -ExecutionPolicy Bypass -File infra/local/start-all.ps1
```

Ou étape par étape (Linux/macOS : `python3` à la place de `py -3`) :

```powershell
py -3 infra/local/dev.py  --project labsphere-local-uca up      # PostgreSQL, RabbitMQ, Keycloak, Redis
py -3 infra/local/apps.py --project labsphere-local-uca up      # gateway + 6 microservices
py -3 infra/local/apps.py --project labsphere-local-uca status
py -3 infra/local/apps.py --project labsphere-local-uca logs stock-service
py -3 infra/local/apps.py --project labsphere-local-uca down    # toujours avant dev.py down
```

**Voir l'asynchrone en direct** (environ 2 minutes) :

1. `docker ps` montre un conteneur par service.
2. `docker stop labsphere-local-uca-apps-stock-service-1`
3. Dans le site, résoudre une intervention avec 2 pièces : l'action réussit.
4. Dans RabbitMQ (http://localhost:15672, compte `labsphere_admin`, mot de passe dans
   `.labsphere-local/labsphere-local-uca/secrets/rabbitmq_admin_password`), la file `labsphere.stock.piece-used.v1`
   contient 1 message en attente.
5. `docker start labsphere-local-uca-apps-stock-service-1` : la file se vide et le
   stock baisse de 2.

**Voir le synchrone** : arrêter `equipment-service` de la même façon, puis
déclarer une panne. La demande est refusée tout de suite avec `503`.
