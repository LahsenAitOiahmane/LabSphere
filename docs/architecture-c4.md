# Dossier d'architecture LabSphere (modèle C4)

Le modèle C4 décrit un logiciel en zoomant par niveaux, comme une carte :
**1. Contexte** (qui utilise le système), **2. Conteneurs** (les programmes qui
tournent), **3. Composants** (l'intérieur d'un programme). Ce dossier décrit ce
qui existe dans le code au 1er décembre 2026 ; ce qui est prévu mais pas encore
réalisé est tracé en pointillés et signalé « prévu ».

Les choix détaillés et leurs raisons sont dans [docs/strategy](strategy/README.md)
et les décisions d'architecture dans [docs/adr](adr).

## Niveau 1 — Contexte

```mermaid
flowchart TB
    dir[Direction du CAC]
    qual[Responsable Qualité]
    resp[Responsable de pôle]
    tech[Technicien]
    user[Utilisateur du laboratoire]
    ls[[LabSphere<br/>gestion des équipements, maintenances,<br/>étalonnages, non-conformités et stocks]]
    kc[(Keycloak<br/>identités, rôles, MFA)]
    blob[(Azure Blob Storage<br/>documents — prévu)]
    mail[Messagerie e-mail<br/>alertes — prévu]

    dir & qual & resp & tech & user -->|navigateur HTTPS| ls
    ls -->|connexion OIDC + PKCE| kc
    ls -.->|certificats, notices| blob
    ls -.->|échéances| mail
```

| Acteur              | Ce qu'il fait dans LabSphere                                                    |
| ------------------- | ------------------------------------------------------------------------------- |
| Direction           | voit tout, crée et archive les équipements, tableau de bord, valide les travaux |
| Qualité             | décide la conformité des étalonnages (signée), pilote les non-conformités/CAPA  |
| Responsable de pôle | gère les équipements, interventions et stocks de son pôle                       |
| Technicien          | déclare et répare les pannes, saisit les mesures, consomme des pièces           |
| Utilisateur         | consulte les équipements de son pôle                                            |

## Niveau 2 — Conteneurs

```mermaid
flowchart TB
    browser[Navigateur]
    subgraph vm[Machine LabSphere — PC local ou VM Azure]
        edge[Nginx HTTPS<br/>VM Azure uniquement]
        spa[Site React 19 / TypeScript<br/>Vite en local, :5173]
        gw[API gateway<br/>Spring Boot 4, :8080<br/>vérifie le jeton, relaie /api]
        eq[equipment-service :8082<br/>registre, références]
        mt[maintenance-service :8083<br/>plans, interventions]
        cal[calibration-service :8084<br/>étalonnages, NC/CAPA, feux]
        st[stock-service :8085<br/>produits, lots, mouvements]
        doc[document-service<br/>squelette — prévu]
        notif[notification-service<br/>squelette — prévu]
        kc[Keycloak 26 :8081<br/>realm cac]
        pg[(PostgreSQL 16<br/>un schéma par service)]
        mq[[RabbitMQ<br/>événements]]
        redis[(Redis<br/>démarré, pas encore utilisé)]
    end

    browser --> edge --> spa
    browser -->|local| spa
    spa -->|/api + jeton| gw
    spa -->|OIDC| kc
    gw --> eq & mt & cal & st
    mt -->|REST : l'appareil existe ?| eq
    cal -->|REST : l'appareil existe ?| eq
    mt -->|PieceUsed.v1| mq -->|décompte| st
    eq & mt & cal & st --> pg
    doc -.-> pg
    notif -.-> mq
```

Règles qui tiennent ensemble les conteneurs :

- **Le navigateur ne parle qu'à la gateway.** Elle vérifie le jeton Keycloak,
  puis chaque service le revérifie (rôle et pôle) : un écran masqué n'ouvre
  jamais un droit.
- **Une base de données, un schéma par service**, avec un compte SQL par
  service. Aucun service ne lit le schéma d'un autre : ils se parlent par REST
  ou par événement.
- **Événement « pièce utilisée »** : la maintenance écrit l'intervention et
  l'événement dans la même transaction (boîte d'envoi), puis le publie ; le
  stock l'applique une seule fois par identifiant, en retirant d'abord le lot
  qui expire le plus tôt (FEFO). Exemple : 2 pièces utilisées, le stock passe de
  5 à 3, même si le message arrive deux fois.
- **Écritures concurrentes** : chaque fiche porte une version (ETag). Une
  modification sur une version périmée est refusée (`409`).
- Le contrat de toutes les adresses est dans [docs/api](api/README.md).

## Niveau 3 — Composants (exemple : maintenance-service)

Les 4 services métier ont la même organisation « hexagonale » : le métier au
centre, sans dépendance technique ; les adaptateurs autour.

```mermaid
flowchart LR
    subgraph in[Adaptateurs entrants]
        ic[InterventionController]
        pc[PlanController]
        prc[ProviderController]
        job[DeadlineJob<br/>tâche planifiée]
    end
    subgraph app[Application — cas d'utilisation]
        is[InterventionService]
        ps[PlanService]
        prs[ProviderService]
    end
    subgraph dom[Domaine — règles métier]
        wf[Cycle DECLAREE → PRISE_EN_CHARGE →<br/>EN_COURS → RESOLUE → VALIDEE]
        sep[Séparation des tâches :<br/>le réparateur ne valide pas]
    end
    subgraph out[Adaptateurs sortants]
        store[JdbcMaintenanceStore<br/>PostgreSQL]
        eqd[HttpEquipmentDirectory<br/>REST vers équipements]
        pub[PieceUsedPublisher<br/>RabbitMQ]
    end
    ic --> is
    pc --> ps
    prc --> prs
    job --> ps
    is --> wf & sep
    is --> store & eqd & pub
    ps & prs --> store
```

| Dossier du code       | Rôle                                                      |
| --------------------- | --------------------------------------------------------- |
| `adapter/in/web`      | contrôleurs HTTP, DTO, traduction des erreurs en RFC 7807 |
| `adapter/in/schedule` | tâches planifiées (échéances des plans)                   |
| `application`         | cas d'utilisation et ports (interfaces vers l'extérieur)  |
| `domain`              | règles métier pures, testées sans base ni réseau          |
| `adapter/out/*`       | base de données, appels REST, messages RabbitMQ           |

Le site React suit le même principe : un fichier d'appel par module
(`equipmentApi.ts`, `maintenanceApi.ts`…), les règles de rôles dans
`permissions.ts`, et les écrans qui n'appellent jamais le réseau directement.

## Déploiement

| Environnement | Comment                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Poste local   | conteneurs via `infra/local/dev.py`, services Java et Vite lancés par `start-all.ps1` ([guide d'installation](guide-installation.md))                       |
| VM Azure      | Nginx HTTPS devant le site et la gateway (`infra/edge`), dépendances en Docker Compose (`infra/compose`), sauvegarde PostgreSQL planifiée (`infra/systemd`) |
| Livraison     | GitHub Actions : 4 contrôles obligatoires (backend, frontend, sécurité plateforme, secrets) ; fusion dans `main` par l'équipe d'intégration                 |

Sur la VM, seuls les ports 80/443 sont publics : la base, RabbitMQ, Redis et
les consoles d'administration restent sur l'adresse interne. Détails :
[infra/edge/README.md](../infra/edge/README.md),
[sauvegarde et restauration](azure/postgres-backup-runbook.md).

## Écarts connus entre le prévu et le réalisé

| Élément prévu                                 | État au 1er décembre 2026                                    |
| --------------------------------------------- | ------------------------------------------------------------ |
| document-service (pièces jointes, Azure Blob) | squelette sans API ; l'écran Documents est une maquette      |
| notification-service (alertes, e-mails)       | squelette sans API ; l'écran Alertes est une maquette        |
| Publication des événements équipements        | boîte d'envoi écrite en base, pas encore publiée             |
| Journal d'audit consultable                   | tables d'audit écrites, pas d'API de lecture (SCRUM-81)      |
| Redis                                         | démarré avec les dépendances, pas encore utilisé par le code |
