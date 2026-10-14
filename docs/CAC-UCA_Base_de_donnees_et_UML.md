# CAC-UCA — Schéma de base de données et modélisation UML

> Plateforme de gestion des équipements, stocks, maintenances et étalonnages — Centre d'Analyses et de Caractérisation (UCA)
> Version 1.0 — Octobre 2026
> Les diagrammes sont en **Mermaid** : ils s'affichent dans GitHub, GitLab, VS Code (extension Markdown Preview Mermaid), Obsidian et https://mermaid.live

---

## Sommaire

1. Conventions et principes
2. Vue d'ensemble : un schéma PostgreSQL par microservice
3. Modèles entité-association (ERD) par schéma
4. Références logiques entre services
5. Modélisation UML (classes, états, séquence, cas d'utilisation, activité)
6. Énumérations (valeurs autorisées)
7. Règles d'intégrité, triggers et index
8. Script SQL complet (DDL PostgreSQL 16)
9. Plan de migrations Flyway

---

## 1. Conventions et principes

| Règle | Détail |
|---|---|
| SGBD | PostgreSQL 16, **une base `cac`, un schéma par service** |
| Tables / colonnes | pluriel, `snake_case` |
| Clé primaire | `id BIGINT GENERATED ALWAYS AS IDENTITY` (jamais `INT`) |
| Clés étrangères | suffixe `_id` ; **FK physique seulement à l'intérieur d'un schéma** |
| Entre services | référence **logique** (`BIGINT` sans FK) + cohérence par API ou événement RabbitMQ |
| Horodatage | `created_at`, `updated_at` (`TIMESTAMPTZ`) sur les tables modifiables |
| Suppression | **logique** (`archive`, `actif`) ; un enregistrement validé n'est jamais supprimé |
| Correction | une correction crée une **nouvelle ligne liée** (`corrige_..._id`), pas de `UPDATE` sur les preuves |
| Authentification | **aucun mot de passe en base** : identité gérée par Keycloak, seule une copie de référence `utilisateurs_ref` existe |
| Montants | `NUMERIC(12,2)` en DH |
| Statut tricolore | **calculé**, jamais saisi (table `statuts_equipements`, simple cache du moteur de règles) |
| Codes métier | générés automatiquement, unicité garantie par `code_sequences` |

### Codification

| Objet | Format | Exemple |
|---|---|---|
| Équipement | `CAC-PÔLE-TYPE-NNN` | `CAC-CHIM-RAMAN-001` |
| Intervention | `INT-AAAA-NNNN` | `INT-2026-0001` |
| Étalonnage | `CAL-AAAA-TYPE-NNN` | `CAL-2026-RAMAN-001` |
| Maintenance préventive | `MAINT-AAAA-TYPE-NNN` | `MAINT-2026-UVVIS-003` |
| Non-conformité | `NC-AAAA-NNN` | `NC-2026-004` |

---

## 2. Vue d'ensemble : un schéma par microservice

```mermaid
flowchart LR
    subgraph PG["PostgreSQL 16 — base cac"]
        direction TB
        S1[("schema equipment<br/>referentiels, equipements,<br/>fiche de vie")]
        S2[("schema maintenance<br/>plans, interventions,<br/>prestataires")]
        S3[("schema calibration<br/>etalonnages, etalons,<br/>non-conformites, feux")]
        S4[("schema stock<br/>produits, lots,<br/>mouvements, inventaires")]
        S5[("schema document<br/>documents, versions")]
        S6[("schema notification<br/>alertes, envois")]
        S7[("schema audit<br/>audit_log immuable")]
    end
    KC[Keycloak<br/>identites et roles]
    MQ{{RabbitMQ<br/>evenements}}
    MINIO[(MinIO<br/>fichiers)]
    S5 -. "cle_minio" .-> MINIO
    S1 <-. "evenements" .-> MQ
    S2 <-. "evenements" .-> MQ
    S3 <-. "evenements" .-> MQ
    S4 <-. "evenements" .-> MQ
    S6 <-. "evenements" .-> MQ
    KC -. "keycloak_id" .-> S1
```

| Schéma | Service propriétaire | Contenu |
|---|---|---|
| `equipment` | equipment-service | pôles, localisations, fournisseurs, types, utilisateurs (référence), équipements, fiche de vie, paramètres |
| `maintenance` | maintenance-service | plans préventifs, interventions, pièces utilisées, historique de statuts, prestataires |
| `calibration` | calibration-service | étalons, plans, étalonnages, mesures, vérifications, non-conformités, actions, statut tricolore |
| `stock` | stock-service | produits, détails chimiques, lots, mouvements, compatibilités, inventaires, demandes d'achat |
| `document` | document-service | documents et versions (fichiers dans MinIO) |
| `notification` | notification-service | alertes, envois, préférences |
| `audit` | transversal | journal d'audit non modifiable, chaîné par hachage |

Chaque schéma contient aussi `outbox_events` (publication fiable des événements) ; `equipment`, `maintenance` et `calibration` contiennent `code_sequences`.

---

## 3. Modèles entité-association (ERD)

### 3.1 Schéma `equipment`

```mermaid
erDiagram
    POLES ||--o{ EQUIPEMENTS : "regroupe"
    LOCALISATIONS ||--o{ EQUIPEMENTS : "abrite"
    FOURNISSEURS ||--o{ EQUIPEMENTS : "fournit"
    TYPES_EQUIPEMENTS ||--o{ EQUIPEMENTS : "classe"
    UTILISATEURS_REF ||--o{ EQUIPEMENTS : "responsable scientifique"
    UTILISATEURS_REF ||--o{ EQUIPEMENTS : "technicien responsable"
    POLES ||--o{ UTILISATEURS_REF : "affecte"
    EQUIPEMENTS ||--o{ EQUIPEMENT_EVENEMENTS : "fiche de vie"
    EQUIPEMENT_EVENEMENTS ||--o| EQUIPEMENT_EVENEMENTS : "corrige"

    POLES {
        bigint id PK
        varchar code UK
        varchar nom
    }
    LOCALISATIONS {
        bigint id PK
        varchar batiment
        varchar salle
        varchar description
    }
    FOURNISSEURS {
        bigint id PK
        varchar nom
        varchar contact
        varchar email
        varchar telephone
        boolean actif
    }
    TYPES_EQUIPEMENTS {
        bigint id PK
        varchar code UK
        varchar nom
        int frequence_etalonnage_jours
        int frequence_maintenance_jours
    }
    UTILISATEURS_REF {
        bigint id PK
        uuid keycloak_id UK
        varchar nom
        varchar prenom
        varchar email UK
        varchar fonction
        varchar role
        bigint pole_id FK
        boolean actif
    }
    EQUIPEMENTS {
        bigint id PK
        varchar code_interne UK
        varchar nom
        varchar fabricant
        varchar modele
        varchar numero_serie
        bigint type_id FK
        bigint pole_id FK
        bigint localisation_id FK
        bigint fournisseur_id FK
        bigint responsable_scientifique_id FK
        bigint technicien_responsable_id FK
        date date_acquisition
        date date_mise_en_service
        date fin_garantie
        numeric prix_dh
        varchar etat
        varchar qr_token UK
        boolean archive
        timestamptz created_at
        timestamptz updated_at
        bigint version
    }
    EQUIPEMENT_EVENEMENTS {
        bigint id PK
        bigint equipement_id FK
        varchar type_evenement
        timestamptz date_evenement
        varchar titre
        text description
        varchar source_service
        bigint source_ref_id
        bigint corrige_evenement_id FK
        uuid cree_par
        timestamptz created_at
    }
    PARAMETRES {
        varchar cle PK
        varchar valeur
        varchar description
    }
    CODE_SEQUENCES {
        bigint id PK
        varchar type_objet
        int annee
        varchar prefixe
        bigint dernier_numero
    }
```

### 3.2 Schéma `maintenance`

```mermaid
erDiagram
    PRESTATAIRES ||--o{ INTERVENTIONS : "intervient"
    PLANS_MAINTENANCE ||--o{ INTERVENTIONS : "genere"
    INTERVENTIONS ||--o{ INTERVENTION_PIECES : "consomme"
    INTERVENTIONS ||--o{ INTERVENTION_STATUTS : "historique"

    PRESTATAIRES {
        bigint id PK
        varchar nom
        varchar contact
        varchar email
        varchar telephone
        varchar contrat_ref
        date date_fin_contrat
        boolean actif
    }
    PLANS_MAINTENANCE {
        bigint id PK
        varchar code UK
        bigint equipement_id "ref logique"
        varchar libelle
        int frequence_jours
        date derniere_date
        date prochaine_date
        bigint responsable_id "ref logique"
        bigint procedure_document_id "ref logique"
        boolean actif
        timestamptz created_at
        timestamptz updated_at
    }
    INTERVENTIONS {
        bigint id PK
        varchar code UK
        bigint equipement_id "ref logique"
        bigint plan_id FK
        varchar type
        varchar criticite
        varchar statut
        timestamptz date_panne
        text description
        bigint declarant_id "ref logique"
        bigint technicien_id "ref logique"
        bigint valideur_id "ref logique"
        bigint prestataire_id FK
        text action_realisee
        numeric cout_dh
        numeric duree_arret_heures
        timestamptz date_debut
        timestamptz date_fin
        timestamptz date_remise_service
        timestamptz created_at
        timestamptz updated_at
        bigint version
    }
    INTERVENTION_PIECES {
        bigint id PK
        bigint intervention_id FK
        bigint produit_id "ref logique stock"
        varchar reference_snapshot
        numeric quantite
    }
    INTERVENTION_STATUTS {
        bigint id PK
        bigint intervention_id FK
        varchar ancien_statut
        varchar nouveau_statut
        uuid change_par
        timestamptz change_le
        text commentaire
    }
```

### 3.3 Schéma `calibration`

```mermaid
erDiagram
    ETALONS ||--o{ PLANS_ETALONNAGE : "utilise"
    ETALONS ||--o{ ETALONNAGES : "reference"
    PLANS_ETALONNAGE ||--o{ ETALONNAGES : "planifie"
    ETALONNAGES ||--|{ ETALONNAGE_MESURES : "contient"
    ETALONNAGES ||--o{ NON_CONFORMITES : "peut declencher"
    NON_CONFORMITES ||--o{ ACTIONS_CORRECTIVES : "traitee par"
    STATUTS_EQUIPEMENTS ||--o| STATUTS_EQUIPEMENTS : "cache calcule"

    ETALONS {
        bigint id PK
        varchar reference UK
        varchar designation
        varchar fabricant
        varchar numero_certificat
        varchar organisme_etalonnage
        date date_validite
        boolean actif
    }
    PLANS_ETALONNAGE {
        bigint id PK
        bigint equipement_id "ref logique"
        varchar type_etalonnage
        varchar parametre
        bigint etalon_id FK
        numeric tolerance
        varchar unite
        int periodicite_jours
        date prochaine_echeance
        boolean actif
    }
    ETALONNAGES {
        bigint id PK
        varchar code UK
        bigint equipement_id "ref logique"
        bigint plan_id FK
        bigint etalon_id FK
        date date_etalonnage
        bigint operateur_id "ref logique"
        varchar statut
        varchar conformite
        numeric incertitude_globale
        bigint decision_par "ref logique"
        timestamptz decision_le
        varchar signature_hash
        date date_prochaine
        bigint certificat_document_id "ref logique"
        text remarques
        timestamptz created_at
        timestamptz updated_at
    }
    ETALONNAGE_MESURES {
        bigint id PK
        bigint etalonnage_id FK
        varchar parametre
        numeric valeur_reference
        numeric valeur_mesuree
        numeric ecart "calcule"
        numeric tolerance
        varchar unite
        numeric incertitude
        boolean conforme
    }
    VERIFICATIONS_INTERMEDIAIRES {
        bigint id PK
        varchar code UK
        bigint equipement_id "ref logique"
        date date_verification
        bigint operateur_id "ref logique"
        varchar resultat
        text observations
        bigint document_id "ref logique"
    }
    NON_CONFORMITES {
        bigint id PK
        varchar code UK
        bigint equipement_id "ref logique"
        bigint etalonnage_id FK
        bigint intervention_id "ref logique"
        varchar origine
        varchar gravite
        text description
        text cause
        text analyse_impact
        varchar statut
        bigint ouverte_par "ref logique"
        timestamptz ouverte_le
        timestamptz cloturee_le
    }
    ACTIONS_CORRECTIVES {
        bigint id PK
        bigint non_conformite_id FK
        varchar type
        text description
        bigint responsable_id "ref logique"
        date echeance
        varchar statut
        boolean efficacite_verifiee
        date date_verification
    }
    STATUTS_EQUIPEMENTS {
        bigint equipement_id PK
        varchar statut
        jsonb motifs
        timestamptz calcule_le
    }
```

### 3.4 Schéma `stock`

```mermaid
erDiagram
    PRODUITS_STOCK ||--o| PRODUITS_CHIMIQUES : "detail chimique"
    PRODUITS_STOCK ||--o{ LOTS_STOCK : "se decline en"
    PRODUITS_STOCK ||--o{ MOUVEMENTS_STOCK : "mouvemente"
    LOTS_STOCK ||--o{ MOUVEMENTS_STOCK : "concerne"
    PRODUITS_STOCK ||--o{ COMPATIBILITES_PIECES : "compatible avec"
    INVENTAIRES ||--|{ INVENTAIRE_LIGNES : "compte"
    PRODUITS_STOCK ||--o{ INVENTAIRE_LIGNES : "verifie"
    PRODUITS_STOCK ||--o{ DEMANDES_ACHAT : "reapprovisionne"

    PRODUITS_STOCK {
        bigint id PK
        varchar reference UK
        varchar nom
        varchar type
        varchar unite
        varchar reference_fabricant
        bigint fournisseur_id "ref logique"
        numeric stock_min
        numeric stock_actuel
        varchar emplacement
        boolean actif
        timestamptz created_at
        timestamptz updated_at
        bigint version
    }
    PRODUITS_CHIMIQUES {
        bigint produit_id PK
        varchar formule
        varchar numero_cas
        text pictogrammes_danger
        varchar classe_stockage
        text incompatibilites
        bigint fds_document_id "ref logique"
    }
    LOTS_STOCK {
        bigint id PK
        bigint produit_id FK
        varchar numero_lot
        date date_reception
        date date_peremption
        numeric quantite_initiale
        numeric quantite_disponible
        varchar emplacement
    }
    MOUVEMENTS_STOCK {
        bigint id PK
        bigint produit_id FK
        bigint lot_id FK
        varchar type
        numeric quantite
        numeric solde_apres
        varchar motif
        bigint intervention_id "ref logique"
        bigint utilisateur_id "ref logique"
        timestamptz date_mouvement
    }
    COMPATIBILITES_PIECES {
        bigint produit_id PK
        bigint equipement_id PK "ref logique"
    }
    INVENTAIRES {
        bigint id PK
        date date_inventaire
        varchar statut
        bigint responsable_id "ref logique"
    }
    INVENTAIRE_LIGNES {
        bigint id PK
        bigint inventaire_id FK
        bigint produit_id FK
        bigint lot_id FK
        numeric quantite_theorique
        numeric quantite_comptee
        numeric ecart
    }
    DEMANDES_ACHAT {
        bigint id PK
        bigint produit_id FK
        numeric quantite
        varchar statut
        bigint demandeur_id "ref logique"
        bigint valideur_id "ref logique"
        timestamptz created_at
    }
```

### 3.5 Schémas `document`, `notification` et `audit`

```mermaid
erDiagram
    DOCUMENTS ||--|{ DOCUMENT_VERSIONS : "versions"
    ALERTES ||--o{ NOTIFICATIONS_ENVOIS : "diffusee par"

    DOCUMENTS {
        bigint id PK
        varchar entite_type
        bigint entite_id "ref logique"
        varchar type_doc
        varchar titre
        bigint version_courante_id FK
        boolean archive
        timestamptz created_at
    }
    DOCUMENT_VERSIONS {
        bigint id PK
        bigint document_id FK
        int numero_version
        varchar nom_fichier
        varchar cle_minio UK
        varchar type_mime
        bigint taille_octets
        char hash_sha256
        varchar statut
        uuid depose_par
        timestamptz depose_le
    }
    ALERTES {
        bigint id PK
        varchar type
        varchar niveau
        varchar entite_type
        bigint entite_id "ref logique"
        varchar message
        varchar cle_dedoublonnage UK
        varchar statut
        timestamptz creee_le
        timestamptz resolue_le
    }
    NOTIFICATIONS_ENVOIS {
        bigint id PK
        bigint alerte_id FK
        uuid destinataire_keycloak_id
        varchar canal
        varchar sujet
        varchar statut
        int tentatives
        timestamptz envoye_le
        text erreur
    }
    PREFERENCES_NOTIFICATION {
        uuid utilisateur_keycloak_id PK
        varchar canal PK
        boolean actif
    }
    AUDIT_LOG {
        bigint id PK
        timestamptz horodatage
        uuid utilisateur_keycloak_id
        varchar role
        varchar service
        varchar action
        varchar entite
        bigint entite_id
        jsonb avant
        jsonb apres
        inet ip
        varchar trace_id
        char hash_precedent
        char hash
    }
```

---

## 4. Références logiques entre services

Aucune clé étrangère physique ne traverse un schéma. Chaque flèche ci-dessous est un `BIGINT` validé par appel d'API ou par événement.

```mermaid
flowchart LR
    EQ["equipment.equipements"]
    MA["maintenance.interventions<br/>maintenance.plans_maintenance"]
    CA["calibration.etalonnages<br/>calibration.plans_etalonnage<br/>calibration.non_conformites"]
    ST["stock.produits_stock<br/>stock.mouvements_stock"]
    DO["document.documents"]
    NO["notification.alertes"]
    MA -- "equipement_id" --> EQ
    CA -- "equipement_id" --> EQ
    ST -- "compatibilites_pieces.equipement_id" --> EQ
    MA -- "intervention_pieces.produit_id" --> ST
    ST -- "mouvements_stock.intervention_id" --> MA
    CA -- "certificat_document_id" --> DO
    MA -- "procedure_document_id" --> DO
    ST -- "fds_document_id" --> DO
    DO -- "entite_type + entite_id" --> EQ
    NO -- "entite_type + entite_id" --> EQ
    CA -- "intervention_id (NC)" --> MA
```

### Événements RabbitMQ (via `outbox_events`)

| Événement | Producteur | Consommateur | Effet |
|---|---|---|---|
| `PieceUtilisee` | maintenance | stock | décrémente le stock, crée un mouvement `SORTIE` |
| `StockSousSeuil` | stock | notification | alerte stock faible / critique |
| `InterventionCreee` / `InterventionCloturee` | maintenance | equipment, calibration | ligne de fiche de vie, recalcul du statut |
| `EtalonnageValide` | calibration | equipment, notification | fiche de vie, prochaine échéance |
| `EtalonnageNonConforme` | calibration | calibration, equipment | ouverture NC, blocage de l'équipement |
| `StatutEquipementChange` | calibration | notification, equipment | alerte vert / orange / rouge |
| `DocumentAjoute` | document | equipment | ligne de fiche de vie |

---

## 5. Modélisation UML

### 5.1 Diagramme de classes — domaine métier

```mermaid
classDiagram
    direction LR

    class Equipement {
        +Long id
        +String codeInterne
        +String nom
        +String fabricant
        +String modele
        +String numeroSerie
        +LocalDate dateAcquisition
        +LocalDate dateMiseEnService
        +BigDecimal prixDh
        +EtatEquipement etat
        +boolean archive
        +genererCode()
        +archiver()
        +calculerMtbf() Duration
        +calculerMttr() Duration
        +coutCumule() BigDecimal
    }
    class Pole {
        +Long id
        +String code
        +String nom
    }
    class TypeEquipement {
        +Long id
        +String code
        +int frequenceEtalonnageJours
    }
    class Localisation {
        +String batiment
        +String salle
    }
    class Fournisseur {
        +Long id
        +String nom
        +String contact
    }
    class Utilisateur {
        +UUID keycloakId
        +String nom
        +String email
        +Role role
    }
    class EvenementFicheVie {
        +Long id
        +TypeEvenement type
        +Instant dateEvenement
        +String titre
        +creerCorrection()
    }
    class PlanMaintenance {
        +String code
        +int frequenceJours
        +LocalDate prochaineDate
        +calculerProchaineDate()
        +estEnRetard() boolean
    }
    class Intervention {
        +String code
        +TypeIntervention type
        +Criticite criticite
        +StatutIntervention statut
        +BigDecimal coutDh
        +double dureeArretHeures
        +prendreEnCharge()
        +demarrer()
        +resoudre()
        +valider()
    }
    class InterventionPiece {
        +BigDecimal quantite
    }
    class Prestataire {
        +String nom
        +String contratRef
    }
    class PlanEtalonnage {
        +String parametre
        +BigDecimal tolerance
        +int periodiciteJours
        +LocalDate prochaineEcheance
    }
    class Etalonnage {
        +String code
        +StatutEtalonnage statut
        +Conformite conformite
        +LocalDate dateProchaine
        +calculerConformite()
        +signerDecision()
    }
    class MesureEtalonnage {
        +BigDecimal valeurReference
        +BigDecimal valeurMesuree
        +BigDecimal ecart
        +calculerEcart()
        +estConforme() boolean
    }
    class Etalon {
        +String reference
        +LocalDate dateValidite
        +estValide() boolean
    }
    class NonConformite {
        +String code
        +Gravite gravite
        +StatutNC statut
        +analyserImpact()
        +cloturer()
    }
    class ActionCorrective {
        +TypeAction type
        +LocalDate echeance
        +boolean efficaciteVerifiee
    }
    class StatutEquipement {
        +StatutTricolore statut
        +Map motifs
        +calculer(Equipement) StatutTricolore
    }
    class ProduitStock {
        +String reference
        +TypeProduit type
        +BigDecimal stockMin
        +BigDecimal stockActuel
        +decrementer(quantite)
        +estSousSeuil() boolean
    }
    class ProduitChimique {
        +String formule
        +String numeroCas
        +String classeStockage
    }
    class LotStock {
        +String numeroLot
        +LocalDate datePeremption
        +BigDecimal quantiteDisponible
        +estPerime() boolean
    }
    class MouvementStock {
        +TypeMouvement type
        +BigDecimal quantite
        +BigDecimal soldeApres
    }
    class Inventaire {
        +LocalDate dateInventaire
        +StatutInventaire statut
    }
    class Document {
        +TypeDocument type
        +String titre
        +ajouterVersion()
    }
    class VersionDocument {
        +int numeroVersion
        +String cleMinio
        +String hashSha256
    }
    class Alerte {
        +TypeAlerte type
        +NiveauAlerte niveau
        +StatutAlerte statut
        +acquitter()
    }
    class JournalAudit {
        +Instant horodatage
        +String action
        +JsonNode avant
        +JsonNode apres
        +String hash
    }

    Pole "1" --> "*" Equipement
    TypeEquipement "1" --> "*" Equipement
    Localisation "1" --> "*" Equipement
    Fournisseur "1" --> "*" Equipement
    Utilisateur "1" --> "*" Equipement : responsable
    Equipement "1" *-- "*" EvenementFicheVie
    Equipement "1" --> "*" PlanMaintenance
    Equipement "1" --> "*" Intervention
    Equipement "1" --> "*" PlanEtalonnage
    Equipement "1" --> "*" Etalonnage
    Equipement "1" --> "1" StatutEquipement
    Equipement "1" --> "*" Document
    PlanMaintenance "1" --> "*" Intervention
    Intervention "1" *-- "*" InterventionPiece
    Intervention "*" --> "0..1" Prestataire
    InterventionPiece "*" --> "1" ProduitStock
    PlanEtalonnage "*" --> "0..1" Etalon
    PlanEtalonnage "1" --> "*" Etalonnage
    Etalonnage "1" *-- "1..*" MesureEtalonnage
    Etalonnage "*" --> "0..1" Etalon
    Etalonnage "1" --> "*" NonConformite
    NonConformite "1" *-- "*" ActionCorrective
    ProduitStock <|-- ProduitChimique
    ProduitStock "1" *-- "*" LotStock
    ProduitStock "1" --> "*" MouvementStock
    Inventaire "1" *-- "*" ProduitStock : lignes
    Document "1" *-- "1..*" VersionDocument
    Alerte "*" --> "1" Equipement : concerne
```

### 5.2 Diagrammes d'états

**Intervention (workflow M3)**

```mermaid
stateDiagram-v2
    [*] --> Declaree
    Declaree --> PriseEnCharge : responsable de pole affecte un technicien
    PriseEnCharge --> EnCours : technicien demarre
    EnCours --> Resolue : action realisee, pieces saisies
    Resolue --> Validee : responsable de pole / Directeur valide
    Resolue --> EnCours : validation refusee
    Declaree --> Annulee : declaration erronee
    Validee --> [*]
    Annulee --> [*]
```

**Étalonnage (M4)**

```mermaid
stateDiagram-v2
    [*] --> Brouillon
    Brouillon --> Saisi : mesures enregistrees
    Saisi --> EnValidation : certificat joint
    EnValidation --> Valide : decision CONFORME signee (Qualite)
    EnValidation --> NonConforme : decision NON CONFORME
    NonConforme --> NCOuverte : blocage equipement + analyse d'impact
    Valide --> [*]
    NCOuverte --> [*]
```

**Non-conformité (M6)**

```mermaid
stateDiagram-v2
    [*] --> Ouverte
    Ouverte --> EnAnalyse : cause recherchee
    EnAnalyse --> ActionsEnCours : actions correctives definies
    ActionsEnCours --> Verification : actions terminees
    Verification --> Cloturee : efficacite verifiee
    Verification --> ActionsEnCours : action inefficace
    Cloturee --> [*]
```

**Équipement (état et statut tricolore)**

```mermaid
stateDiagram-v2
    [*] --> Fonctionnel
    Fonctionnel --> EnMaintenance : intervention ouverte
    EnMaintenance --> Fonctionnel : intervention validee
    Fonctionnel --> HorsService : panne critique ou NC bloquante
    EnMaintenance --> HorsService
    HorsService --> Fonctionnel : remise en service
    HorsService --> Reforme : decision de reforme
    Reforme --> [*] : archive, jamais supprime
```

### 5.3 Diagramme de séquence — pièce utilisée lors d'une intervention (EF-M5-06)

```mermaid
sequenceDiagram
    autonumber
    actor T as Technicien
    participant FE as Frontend React
    participant GW as API Gateway
    participant MS as maintenance-service
    participant MQ as RabbitMQ
    participant SS as stock-service
    participant NS as notification-service
    participant AU as audit

    T->>FE: Clôture l'intervention avec une pièce
    FE->>GW: PATCH /api/v1/interventions/{id} (JWT)
    GW->>GW: Valide le JWT et le rôle
    GW->>MS: Requête authentifiée
    MS->>MS: Enregistre intervention_pieces + statut Résolue
    MS->>MS: Écrit outbox_events (PieceUtilisee)
    MS-->>AU: Ligne d'audit (avant / après)
    MS-->>FE: 200 OK
    MS->>MQ: Publie PieceUtilisee
    MQ->>SS: Livre l'événement
    SS->>SS: Décrémente stock_actuel et crée mouvements_stock (SORTIE)
    alt stock_actuel <= stock_min
        SS->>MQ: Publie StockSousSeuil
        MQ->>NS: Livre l'événement
        NS->>NS: Crée l'alerte (orange ou rouge)
        NS-->>T: E-mail de réapprovisionnement
    end
```

### 5.4 Cas d'utilisation par profil

```mermaid
flowchart LR
    DIR([Directeur])
    QUA([Qualité])
    RP([Responsable de pôle])
    TEC([Technicien])
    UTI([Utilisateur])

    subgraph Plateforme CAC-UCA
        U1(Consulter les équipements)
        U2(Créer / modifier un équipement)
        U3(Déclarer une panne)
        U4(Saisir une intervention)
        U5(Valider une intervention)
        U6(Saisir un étalonnage)
        U7(Valider étalonnage et certificat)
        U8(Gérer les non-conformités)
        U9(Gérer les mouvements de stock)
        U10(Voir coûts et statistiques)
        U11(Administrer les comptes)
        U12(Consulter le journal d'audit)
    end

    UTI --> U1 & U3
    TEC --> U1 & U3 & U4 & U6 & U9
    RP --> U1 & U2 & U3 & U4 & U5 & U6 & U8 & U9 & U10
    QUA --> U1 & U3 & U6 & U7 & U8 & U10 & U12
    DIR --> U1 & U2 & U3 & U5 & U10 & U11 & U12
```

### 5.5 Diagramme d'activité — calcul du statut tricolore

Règle unifiée, seuil paramétrable `seuil_alerte_jours` (défaut 30).

```mermaid
flowchart TD
    A([Déclencheur : événement ou job quotidien]) --> B[Charger état, étalonnage, maintenance, stocks liés]
    B --> C{Hors service<br/>ou panne en cours ?}
    C -- oui --> R([ROUGE])
    C -- non --> D{Étalonnage expiré<br/>ou maintenance dépassée ?}
    D -- oui --> R
    D -- non --> E{Stock critique d'un<br/>consommable indispensable ?}
    E -- oui --> R
    E -- non --> F{Échéance étalonnage ou maintenance<br/>dans moins de 30 jours ?}
    F -- oui --> O([ORANGE])
    F -- non --> G{Maintenance programmée<br/>ou stock faible associé ?}
    G -- oui --> O
    G -- non --> V([VERT])
    R --> S[Enregistrer statuts_equipements + motifs]
    O --> S
    V --> S
    S --> T{Statut changé ?}
    T -- oui --> U[Publier StatutEquipementChange et créer l'alerte]
    T -- non --> W([Fin])
    U --> W
```

### 5.6 Diagramme de déploiement des données

```mermaid
flowchart TB
    subgraph VM["VM OCI Ampere A1 — Docker Compose"]
        direction TB
        subgraph SVC["Microservices Spring Boot"]
            equipment-service
            maintenance-service
            calibration-service
            stock-service
            document-service
            notification-service
        end
        PG[(PostgreSQL 16<br/>7 schemas)]
        MQ{{RabbitMQ}}
        MIN[(MinIO)]
        RED[(Redis)]
    end
    BK[(OCI Object Storage<br/>sauvegardes chiffrees)]
    equipment-service --> PG
    maintenance-service --> PG
    calibration-service --> PG
    stock-service --> PG
    document-service --> PG
    document-service --> MIN
    notification-service --> PG
    SVC <--> MQ
    SVC --> RED
    PG -- "pg_dump quotidien chiffre" --> BK
    MIN -- "sync chiffree" --> BK
```

---

## 6. Énumérations (valeurs autorisées)

| Énumération | Valeurs |
|---|---|
| `etat` (équipement) | `FONCTIONNEL`, `EN_MAINTENANCE`, `HORS_SERVICE`, `REFORME` |
| `statut` (tricolore) | `VERT`, `ORANGE`, `ROUGE` |
| `role` (RBAC) | `DIRECTEUR`, `QUALITE`, `RESPONSABLE_POLE`, `TECHNICIEN`, `UTILISATEUR` |
| `type_evenement` (fiche de vie) | `ACQUISITION`, `INSTALLATION`, `QUALIFICATION`, `ETALONNAGE`, `VERIFICATION`, `MAINTENANCE`, `PANNE`, `INTERVENTION`, `PIECE_REMPLACEE`, `CHANGEMENT_ETAT`, `DOCUMENT`, `CORRECTION` |
| `type` (intervention) | `PREVENTIVE`, `CORRECTIVE` |
| `criticite` | `CRITIQUE`, `ELEVEE`, `MOYENNE`, `FAIBLE` |
| `statut` (intervention) | `DECLAREE`, `PRISE_EN_CHARGE`, `EN_COURS`, `RESOLUE`, `VALIDEE`, `ANNULEE` |
| `statut` (étalonnage) | `BROUILLON`, `SAISI`, `EN_VALIDATION`, `VALIDE`, `NON_CONFORME` |
| `conformite` | `CONFORME`, `NON_CONFORME`, `NON_EVALUE` |
| `origine` (NC) | `ETALONNAGE`, `VERIFICATION`, `MAINTENANCE`, `AUDIT`, `AUTRE` |
| `gravite` (NC) | `MINEURE`, `MAJEURE`, `CRITIQUE` |
| `statut` (NC) | `OUVERTE`, `EN_ANALYSE`, `ACTIONS_EN_COURS`, `VERIFICATION`, `CLOTUREE` |
| `type` (action) | `CORRECTIVE`, `PREVENTIVE` |
| `type` (produit stock) | `CHIMIQUE`, `CONSOMMABLE`, `PIECE_DETACHEE` |
| `type` (mouvement) | `ENTREE`, `SORTIE`, `AJUSTEMENT` |
| `statut` (inventaire) | `EN_COURS`, `CLOS` |
| `statut` (demande d'achat) | `BROUILLON`, `SOUMISE`, `VALIDEE`, `REFUSEE`, `COMMANDEE`, `RECUE` |
| `type_doc` | `MANUEL`, `FACTURE`, `CERTIFICAT`, `SPECTRE`, `RAPPORT`, `PROCEDURE`, `FDS`, `AUTRE` |
| `type` (alerte) | `ETALONNAGE_J30`, `ETALONNAGE_EXPIRE`, `MAINTENANCE_J30`, `MAINTENANCE_DEPASSEE`, `STOCK_FAIBLE`, `STOCK_CRITIQUE`, `PEREMPTION_PROCHE`, `PEREMPTION_DEPASSEE`, `PANNE` |
| `niveau` (alerte) | `ORANGE`, `ROUGE` |
| `statut` (alerte) | `OUVERTE`, `ACQUITTEE`, `RESOLUE` |
| `canal` | `EMAIL`, `IN_APP`, `WEBHOOK` |
| `action` (audit) | `CREATE`, `UPDATE`, `ARCHIVE`, `VALIDATE`, `LOGIN`, `LOGOUT`, `EXPORT`, `ROLE_CHANGE` |

---

## 7. Règles d'intégrité, triggers et index

### 7.1 Règles métier portées par la base

| Règle | Mécanisme |
|---|---|
| Le journal d'audit et la fiche de vie sont **non modifiables** | trigger `forbid_modification` sur `UPDATE` et `DELETE` |
| Une correction de fiche de vie crée une nouvelle ligne liée | `corrige_evenement_id` (auto-référence) |
| Écart d'étalonnage calculé automatiquement | colonne générée `ecart = abs(valeur_mesuree - valeur_reference)` |
| Stock jamais négatif | `CHECK (stock_actuel >= 0)` et `CHECK (quantite_disponible >= 0)` |
| Un code métier est unique | `UNIQUE` + fonction `next_code()` atomique |
| Pas de doublon d'alerte active | `UNIQUE (cle_dedoublonnage)` |
| Un fichier ne peut pas être écrasé | nouvelle ligne `document_versions` par dépôt |
| Concurrence optimiste | colonne `version` (JPA `@Version`) sur équipements, interventions, produits |
| Chaîne d'audit vérifiable | `hash = sha256(hash_precedent || contenu)` calculé par l'application |

### 7.2 Index principaux

| Table | Index | Usage |
|---|---|---|
| `equipements` | `(pole_id, etat)`, `(type_id)`, `(responsable_scientifique_id)` | recherche multicritère |
| `equipement_evenements` | `(equipement_id, date_evenement DESC)` | chronologie de la fiche de vie |
| `interventions` | `(equipement_id, statut)`, `(technicien_id, statut)`, `(date_panne)` | tableaux de bord, MTBF / MTTR |
| `plans_maintenance` | `(prochaine_date) WHERE actif` | alertes J-30 |
| `plans_etalonnage` | `(prochaine_echeance) WHERE actif` | alertes J-30 |
| `etalonnages` | `(equipement_id, date_etalonnage DESC)` | dernier étalonnage |
| `lots_stock` | `(date_peremption) WHERE quantite_disponible > 0` | péremptions |
| `mouvements_stock` | `(produit_id, date_mouvement DESC)` | historique |
| `alertes` | `(statut, niveau)` | affichage des alertes ouvertes |
| `audit_log` | `(entite, entite_id)`, `(utilisateur_keycloak_id, horodatage)`, `(horodatage)` | enquête et SIEM |

---

## 8. Script SQL complet (DDL PostgreSQL 16)

> À découper en migrations Flyway (voir section 9). Les types énumérés sont des `VARCHAR` + `CHECK`, plus simples à faire évoluer qu'un `CREATE TYPE`.

### 8.1 Schémas et fonctions communes

```sql
CREATE SCHEMA IF NOT EXISTS equipment;
CREATE SCHEMA IF NOT EXISTS maintenance;
CREATE SCHEMA IF NOT EXISTS calibration;
CREATE SCHEMA IF NOT EXISTS stock;
CREATE SCHEMA IF NOT EXISTS document;
CREATE SCHEMA IF NOT EXISTS notification;
CREATE SCHEMA IF NOT EXISTS audit;

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.forbid_modification() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Enregistrement immuable : % interdit sur %.%',
        TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- Tables techniques présentes dans les services concernés
DO $$
DECLARE s text;
BEGIN
    FOREACH s IN ARRAY ARRAY['equipment','maintenance','calibration'] LOOP
        EXECUTE format($f$
            CREATE TABLE %I.code_sequences (
                id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                type_objet    VARCHAR(30) NOT NULL,
                annee         INT         NOT NULL DEFAULT 0,
                prefixe       VARCHAR(40) NOT NULL DEFAULT '',
                dernier_numero BIGINT     NOT NULL DEFAULT 0,
                UNIQUE (type_objet, annee, prefixe)
            )$f$, s);
        EXECUTE format($f$
            CREATE FUNCTION %I.next_code(p_type TEXT, p_annee INT, p_prefixe TEXT)
            RETURNS BIGINT AS $g$
                INSERT INTO %I.code_sequences (type_objet, annee, prefixe, dernier_numero)
                VALUES (p_type, p_annee, p_prefixe, 1)
                ON CONFLICT (type_objet, annee, prefixe)
                DO UPDATE SET dernier_numero = %I.code_sequences.dernier_numero + 1
                RETURNING dernier_numero;
            $g$ LANGUAGE sql$f$, s, s, s);
    END LOOP;

    FOREACH s IN ARRAY ARRAY['equipment','maintenance','calibration','stock','document','notification'] LOOP
        EXECUTE format($f$
            CREATE TABLE %I.outbox_events (
                id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                aggregate_type VARCHAR(60) NOT NULL,
                aggregate_id   BIGINT      NOT NULL,
                event_type     VARCHAR(80) NOT NULL,
                payload        JSONB       NOT NULL,
                created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
                published_at   TIMESTAMPTZ
            )$f$, s);
        EXECUTE format('CREATE INDEX ON %I.outbox_events (created_at) WHERE published_at IS NULL', s);
    END LOOP;
END $$;
```

### 8.2 Schéma `equipment`

```sql
CREATE TABLE equipment.poles (
    id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(10)  NOT NULL UNIQUE,
    nom  VARCHAR(120) NOT NULL
);

CREATE TABLE equipment.localisations (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batiment    VARCHAR(80) NOT NULL,
    salle       VARCHAR(80),
    description VARCHAR(255)
);

CREATE TABLE equipment.fournisseurs (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom       VARCHAR(150) NOT NULL,
    contact   VARCHAR(120),
    email     VARCHAR(160),
    telephone VARCHAR(40),
    actif     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE equipment.types_equipements (
    id                          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                        VARCHAR(20)  NOT NULL UNIQUE,
    nom                         VARCHAR(120) NOT NULL,
    frequence_etalonnage_jours  INT CHECK (frequence_etalonnage_jours > 0),
    frequence_maintenance_jours INT CHECK (frequence_maintenance_jours > 0)
);

-- Copie de référence : aucun mot de passe, l'identité vit dans Keycloak
CREATE TABLE equipment.utilisateurs_ref (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    keycloak_id UUID         NOT NULL UNIQUE,
    nom         VARCHAR(80)  NOT NULL,
    prenom      VARCHAR(80)  NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    fonction    VARCHAR(120),
    role        VARCHAR(20)  NOT NULL
        CHECK (role IN ('DIRECTEUR','QUALITE','RESPONSABLE_POLE','TECHNICIEN','UTILISATEUR')),
    pole_id     BIGINT REFERENCES equipment.poles(id),
    actif       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE equipment.equipements (
    id                          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code_interne                VARCHAR(40)  NOT NULL UNIQUE,   -- CAC-PÔLE-TYPE-NNN
    nom                         VARCHAR(150) NOT NULL,
    fabricant                   VARCHAR(120),
    modele                      VARCHAR(120),
    numero_serie                VARCHAR(120),
    type_id                     BIGINT NOT NULL REFERENCES equipment.types_equipements(id),
    pole_id                     BIGINT NOT NULL REFERENCES equipment.poles(id),
    localisation_id             BIGINT REFERENCES equipment.localisations(id),
    fournisseur_id              BIGINT REFERENCES equipment.fournisseurs(id),
    responsable_scientifique_id BIGINT REFERENCES equipment.utilisateurs_ref(id),
    technicien_responsable_id   BIGINT REFERENCES equipment.utilisateurs_ref(id),
    date_acquisition            DATE,
    date_mise_en_service        DATE,
    fin_garantie                DATE,
    prix_dh                     NUMERIC(12,2) CHECK (prix_dh >= 0),
    etat                        VARCHAR(20) NOT NULL DEFAULT 'FONCTIONNEL'
        CHECK (etat IN ('FONCTIONNEL','EN_MAINTENANCE','HORS_SERVICE','REFORME')),
    qr_token                    VARCHAR(64) UNIQUE,
    archive                     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                     BIGINT NOT NULL DEFAULT 0,
    UNIQUE (fabricant, modele, numero_serie)
);
CREATE INDEX ON equipment.equipements (pole_id, etat);
CREATE INDEX ON equipment.equipements (type_id);
CREATE INDEX ON equipment.equipements (responsable_scientifique_id);
CREATE TRIGGER trg_equipements_updated BEFORE UPDATE ON equipment.equipements
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Fiche de vie : append-only
CREATE TABLE equipment.equipement_evenements (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipement_id         BIGINT NOT NULL REFERENCES equipment.equipements(id),
    type_evenement        VARCHAR(30) NOT NULL
        CHECK (type_evenement IN ('ACQUISITION','INSTALLATION','QUALIFICATION','ETALONNAGE',
            'VERIFICATION','MAINTENANCE','PANNE','INTERVENTION','PIECE_REMPLACEE',
            'CHANGEMENT_ETAT','DOCUMENT','CORRECTION')),
    date_evenement        TIMESTAMPTZ NOT NULL,
    titre                 VARCHAR(200) NOT NULL,
    description           TEXT,
    source_service        VARCHAR(40),
    source_ref_id         BIGINT,
    corrige_evenement_id  BIGINT REFERENCES equipment.equipement_evenements(id),
    cree_par              UUID,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON equipment.equipement_evenements (equipement_id, date_evenement DESC);
CREATE TRIGGER trg_evenements_immuables
    BEFORE UPDATE OR DELETE ON equipment.equipement_evenements
    FOR EACH ROW EXECUTE FUNCTION public.forbid_modification();

CREATE TABLE equipment.parametres (
    cle         VARCHAR(60) PRIMARY KEY,
    valeur      VARCHAR(255) NOT NULL,
    description VARCHAR(255)
);
INSERT INTO equipment.parametres (cle, valeur, description) VALUES
    ('seuil_alerte_jours', '30', 'Seuil orange pour étalonnage et maintenance'),
    ('seuil_remplacement_pct', '60', 'Coût cumulé / valeur d''acquisition pour suggérer le remplacement');
```

### 8.3 Schéma `maintenance`

```sql
CREATE TABLE maintenance.prestataires (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom              VARCHAR(150) NOT NULL,
    contact          VARCHAR(120),
    email            VARCHAR(160),
    telephone        VARCHAR(40),
    contrat_ref      VARCHAR(80),
    date_fin_contrat DATE,
    actif            BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE maintenance.plans_maintenance (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                  VARCHAR(40) NOT NULL UNIQUE,            -- MAINT-AAAA-TYPE-NNN
    equipement_id         BIGINT NOT NULL,                        -- ref logique equipment
    libelle               VARCHAR(200) NOT NULL,
    frequence_jours       INT NOT NULL CHECK (frequence_jours > 0),
    derniere_date         DATE,
    prochaine_date        DATE NOT NULL,
    responsable_id        BIGINT,
    procedure_document_id BIGINT,                                 -- ref logique document
    actif                 BOOLEAN NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON maintenance.plans_maintenance (prochaine_date) WHERE actif;
CREATE INDEX ON maintenance.plans_maintenance (equipement_id);

CREATE TABLE maintenance.interventions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                VARCHAR(40) NOT NULL UNIQUE,              -- INT-AAAA-NNNN
    equipement_id       BIGINT NOT NULL,                          -- ref logique equipment
    plan_id             BIGINT REFERENCES maintenance.plans_maintenance(id),
    type                VARCHAR(12) NOT NULL CHECK (type IN ('PREVENTIVE','CORRECTIVE')),
    criticite           VARCHAR(10) NOT NULL DEFAULT 'MOYENNE'
        CHECK (criticite IN ('CRITIQUE','ELEVEE','MOYENNE','FAIBLE')),
    statut              VARCHAR(16) NOT NULL DEFAULT 'DECLAREE'
        CHECK (statut IN ('DECLAREE','PRISE_EN_CHARGE','EN_COURS','RESOLUE','VALIDEE','ANNULEE')),
    date_panne          TIMESTAMPTZ,
    description         TEXT NOT NULL,
    declarant_id        BIGINT,
    technicien_id       BIGINT,
    valideur_id         BIGINT,
    prestataire_id      BIGINT REFERENCES maintenance.prestataires(id),
    action_realisee     TEXT,
    cout_dh             NUMERIC(12,2) CHECK (cout_dh >= 0),
    duree_arret_heures  NUMERIC(8,2)  CHECK (duree_arret_heures >= 0),
    date_debut          TIMESTAMPTZ,
    date_fin            TIMESTAMPTZ,
    date_remise_service TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0,
    CHECK (date_fin IS NULL OR date_debut IS NULL OR date_fin >= date_debut)
);
CREATE INDEX ON maintenance.interventions (equipement_id, statut);
CREATE INDEX ON maintenance.interventions (technicien_id, statut);
CREATE INDEX ON maintenance.interventions (date_panne);

CREATE TABLE maintenance.intervention_pieces (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    intervention_id    BIGINT NOT NULL REFERENCES maintenance.interventions(id),
    produit_id         BIGINT NOT NULL,                           -- ref logique stock
    reference_snapshot VARCHAR(80),
    quantite           NUMERIC(12,3) NOT NULL CHECK (quantite > 0)
);

CREATE TABLE maintenance.intervention_statuts (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    intervention_id BIGINT NOT NULL REFERENCES maintenance.interventions(id),
    ancien_statut   VARCHAR(16),
    nouveau_statut  VARCHAR(16) NOT NULL,
    change_par      UUID,
    change_le       TIMESTAMPTZ NOT NULL DEFAULT now(),
    commentaire     TEXT
);
CREATE TRIGGER trg_statuts_immuables
    BEFORE UPDATE OR DELETE ON maintenance.intervention_statuts
    FOR EACH ROW EXECUTE FUNCTION public.forbid_modification();
```

### 8.4 Schéma `calibration`

```sql
CREATE TABLE calibration.etalons (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference            VARCHAR(60)  NOT NULL UNIQUE,
    designation          VARCHAR(200) NOT NULL,
    fabricant            VARCHAR(120),
    numero_certificat    VARCHAR(80),
    organisme_etalonnage VARCHAR(150),
    date_validite        DATE NOT NULL,
    actif                BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE calibration.plans_etalonnage (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipement_id      BIGINT NOT NULL,                           -- ref logique equipment
    type_etalonnage    VARCHAR(80)  NOT NULL,
    parametre          VARCHAR(120) NOT NULL,
    etalon_id          BIGINT REFERENCES calibration.etalons(id),
    tolerance          NUMERIC(14,6) NOT NULL CHECK (tolerance >= 0),
    unite              VARCHAR(20),
    periodicite_jours  INT NOT NULL CHECK (periodicite_jours > 0),
    prochaine_echeance DATE NOT NULL,
    actif              BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX ON calibration.plans_etalonnage (prochaine_echeance) WHERE actif;
CREATE INDEX ON calibration.plans_etalonnage (equipement_id);

CREATE TABLE calibration.etalonnages (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                   VARCHAR(40) NOT NULL UNIQUE,           -- CAL-AAAA-TYPE-NNN
    equipement_id          BIGINT NOT NULL,                       -- ref logique equipment
    plan_id                BIGINT REFERENCES calibration.plans_etalonnage(id),
    etalon_id              BIGINT REFERENCES calibration.etalons(id),
    date_etalonnage        DATE NOT NULL,
    operateur_id           BIGINT,
    statut                 VARCHAR(14) NOT NULL DEFAULT 'BROUILLON'
        CHECK (statut IN ('BROUILLON','SAISI','EN_VALIDATION','VALIDE','NON_CONFORME')),
    conformite             VARCHAR(12) NOT NULL DEFAULT 'NON_EVALUE'
        CHECK (conformite IN ('CONFORME','NON_CONFORME','NON_EVALUE')),
    incertitude_globale    NUMERIC(14,6),
    decision_par           BIGINT,
    decision_le            TIMESTAMPTZ,
    signature_hash         CHAR(64),
    date_prochaine         DATE,
    certificat_document_id BIGINT,                                -- ref logique document
    remarques              TEXT,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (statut NOT IN ('VALIDE','NON_CONFORME') OR decision_par IS NOT NULL)
);
CREATE INDEX ON calibration.etalonnages (equipement_id, date_etalonnage DESC);

CREATE TABLE calibration.etalonnage_mesures (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    etalonnage_id    BIGINT NOT NULL REFERENCES calibration.etalonnages(id),
    parametre        VARCHAR(120) NOT NULL,
    valeur_reference NUMERIC(18,6) NOT NULL,
    valeur_mesuree   NUMERIC(18,6) NOT NULL,
    ecart            NUMERIC(18,6) GENERATED ALWAYS AS (abs(valeur_mesuree - valeur_reference)) STORED,
    tolerance        NUMERIC(14,6) NOT NULL CHECK (tolerance >= 0),
    unite            VARCHAR(20),
    incertitude      NUMERIC(14,6),
    conforme         BOOLEAN GENERATED ALWAYS AS
        (abs(valeur_mesuree - valeur_reference) <= tolerance) STORED
);

CREATE TABLE calibration.verifications_intermediaires (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code              VARCHAR(40) NOT NULL UNIQUE,
    equipement_id     BIGINT NOT NULL,                            -- ref logique equipment
    date_verification DATE NOT NULL,
    operateur_id      BIGINT,
    resultat          VARCHAR(12) NOT NULL CHECK (resultat IN ('CONFORME','NON_CONFORME')),
    observations      TEXT,
    document_id       BIGINT                                      -- ref logique document
);

CREATE TABLE calibration.non_conformites (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(40) NOT NULL UNIQUE,                  -- NC-AAAA-NNN
    equipement_id   BIGINT NOT NULL,                              -- ref logique equipment
    etalonnage_id   BIGINT REFERENCES calibration.etalonnages(id),
    intervention_id BIGINT,                                       -- ref logique maintenance
    origine         VARCHAR(14) NOT NULL
        CHECK (origine IN ('ETALONNAGE','VERIFICATION','MAINTENANCE','AUDIT','AUTRE')),
    gravite         VARCHAR(10) NOT NULL CHECK (gravite IN ('MINEURE','MAJEURE','CRITIQUE')),
    description     TEXT NOT NULL,
    cause           TEXT,
    analyse_impact  TEXT,
    statut          VARCHAR(18) NOT NULL DEFAULT 'OUVERTE'
        CHECK (statut IN ('OUVERTE','EN_ANALYSE','ACTIONS_EN_COURS','VERIFICATION','CLOTUREE')),
    ouverte_par     BIGINT,
    ouverte_le      TIMESTAMPTZ NOT NULL DEFAULT now(),
    cloturee_le     TIMESTAMPTZ
);
CREATE INDEX ON calibration.non_conformites (equipement_id, statut);

CREATE TABLE calibration.actions_correctives (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    non_conformite_id   BIGINT NOT NULL REFERENCES calibration.non_conformites(id),
    type                VARCHAR(10) NOT NULL CHECK (type IN ('CORRECTIVE','PREVENTIVE')),
    description         TEXT NOT NULL,
    responsable_id      BIGINT,
    echeance            DATE,
    statut              VARCHAR(12) NOT NULL DEFAULT 'A_FAIRE'
        CHECK (statut IN ('A_FAIRE','EN_COURS','TERMINEE')),
    efficacite_verifiee BOOLEAN NOT NULL DEFAULT FALSE,
    date_verification   DATE
);

-- Cache du moteur de règles : toujours recalculé, jamais saisi
CREATE TABLE calibration.statuts_equipements (
    equipement_id BIGINT PRIMARY KEY,                             -- ref logique equipment
    statut        VARCHAR(6) NOT NULL CHECK (statut IN ('VERT','ORANGE','ROUGE')),
    motifs        JSONB NOT NULL DEFAULT '[]'::jsonb,
    calcule_le    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 8.5 Schéma `stock`

```sql
CREATE TABLE stock.produits_stock (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference           VARCHAR(60)  NOT NULL UNIQUE,
    nom                 VARCHAR(200) NOT NULL,
    type                VARCHAR(16)  NOT NULL
        CHECK (type IN ('CHIMIQUE','CONSOMMABLE','PIECE_DETACHEE')),
    unite               VARCHAR(20)  NOT NULL DEFAULT 'unite',
    reference_fabricant VARCHAR(80),
    fournisseur_id      BIGINT,                                   -- ref logique equipment
    stock_min           NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_min >= 0),
    stock_actuel        NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_actuel >= 0),
    emplacement         VARCHAR(120),
    actif               BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX ON stock.produits_stock (type) WHERE actif;

CREATE TABLE stock.produits_chimiques (
    produit_id          BIGINT PRIMARY KEY REFERENCES stock.produits_stock(id),
    formule             VARCHAR(80),
    numero_cas          VARCHAR(20),
    pictogrammes_danger TEXT,
    classe_stockage     VARCHAR(40),
    incompatibilites    TEXT,
    fds_document_id     BIGINT                                    -- ref logique document
);

CREATE TABLE stock.lots_stock (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id          BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    numero_lot          VARCHAR(60) NOT NULL,
    date_reception      DATE,
    date_peremption     DATE,
    quantite_initiale   NUMERIC(14,3) NOT NULL CHECK (quantite_initiale >= 0),
    quantite_disponible NUMERIC(14,3) NOT NULL CHECK (quantite_disponible >= 0),
    emplacement         VARCHAR(120),
    UNIQUE (produit_id, numero_lot)
);
CREATE INDEX ON stock.lots_stock (date_peremption) WHERE quantite_disponible > 0;

CREATE TABLE stock.mouvements_stock (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id      BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    lot_id          BIGINT REFERENCES stock.lots_stock(id),
    type            VARCHAR(10) NOT NULL CHECK (type IN ('ENTREE','SORTIE','AJUSTEMENT')),
    quantite        NUMERIC(14,3) NOT NULL CHECK (quantite <> 0),
    solde_apres     NUMERIC(14,3) NOT NULL CHECK (solde_apres >= 0),
    motif           VARCHAR(255),
    intervention_id BIGINT,                                       -- ref logique maintenance
    utilisateur_id  BIGINT,
    date_mouvement  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON stock.mouvements_stock (produit_id, date_mouvement DESC);
CREATE TRIGGER trg_mouvements_immuables
    BEFORE UPDATE OR DELETE ON stock.mouvements_stock
    FOR EACH ROW EXECUTE FUNCTION public.forbid_modification();

CREATE TABLE stock.compatibilites_pieces (
    produit_id    BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    equipement_id BIGINT NOT NULL,                                -- ref logique equipment
    PRIMARY KEY (produit_id, equipement_id)
);

CREATE TABLE stock.inventaires (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    date_inventaire DATE NOT NULL,
    statut          VARCHAR(10) NOT NULL DEFAULT 'EN_COURS' CHECK (statut IN ('EN_COURS','CLOS')),
    responsable_id  BIGINT
);

CREATE TABLE stock.inventaire_lignes (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inventaire_id      BIGINT NOT NULL REFERENCES stock.inventaires(id),
    produit_id         BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    lot_id             BIGINT REFERENCES stock.lots_stock(id),
    quantite_theorique NUMERIC(14,3) NOT NULL,
    quantite_comptee   NUMERIC(14,3),
    ecart              NUMERIC(14,3) GENERATED ALWAYS AS (quantite_comptee - quantite_theorique) STORED
);

CREATE TABLE stock.demandes_achat (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id   BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    quantite     NUMERIC(14,3) NOT NULL CHECK (quantite > 0),
    statut       VARCHAR(10) NOT NULL DEFAULT 'BROUILLON'
        CHECK (statut IN ('BROUILLON','SOUMISE','VALIDEE','REFUSEE','COMMANDEE','RECUE')),
    demandeur_id BIGINT,
    valideur_id  BIGINT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 8.6 Schémas `document`, `notification`, `audit`

```sql
CREATE TABLE document.documents (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entite_type        VARCHAR(30) NOT NULL,                      -- EQUIPEMENT, ETALONNAGE, PRODUIT...
    entite_id          BIGINT      NOT NULL,                      -- ref logique
    type_doc           VARCHAR(12) NOT NULL
        CHECK (type_doc IN ('MANUEL','FACTURE','CERTIFICAT','SPECTRE','RAPPORT','PROCEDURE','FDS','AUTRE')),
    titre              VARCHAR(200) NOT NULL,
    version_courante_id BIGINT,
    archive            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON document.documents (entite_type, entite_id);

CREATE TABLE document.document_versions (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id    BIGINT NOT NULL REFERENCES document.documents(id),
    numero_version INT    NOT NULL CHECK (numero_version > 0),
    nom_fichier    VARCHAR(255) NOT NULL,
    cle_minio      VARCHAR(400) NOT NULL UNIQUE,
    type_mime      VARCHAR(100) NOT NULL,
    taille_octets  BIGINT NOT NULL CHECK (taille_octets > 0),
    hash_sha256    CHAR(64) NOT NULL,
    statut         VARCHAR(10) NOT NULL DEFAULT 'ACTIF' CHECK (statut IN ('ACTIF','REMPLACE')),
    depose_par     UUID,
    depose_le      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (document_id, numero_version)
);
ALTER TABLE document.documents
    ADD CONSTRAINT fk_version_courante
    FOREIGN KEY (version_courante_id) REFERENCES document.document_versions(id)
    DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE notification.alertes (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type              VARCHAR(24) NOT NULL
        CHECK (type IN ('ETALONNAGE_J30','ETALONNAGE_EXPIRE','MAINTENANCE_J30','MAINTENANCE_DEPASSEE',
            'STOCK_FAIBLE','STOCK_CRITIQUE','PEREMPTION_PROCHE','PEREMPTION_DEPASSEE','PANNE')),
    niveau            VARCHAR(6)  NOT NULL CHECK (niveau IN ('ORANGE','ROUGE')),
    entite_type       VARCHAR(30) NOT NULL,
    entite_id         BIGINT      NOT NULL,                       -- ref logique
    message           VARCHAR(400) NOT NULL,
    cle_dedoublonnage VARCHAR(120) NOT NULL UNIQUE,
    statut            VARCHAR(10) NOT NULL DEFAULT 'OUVERTE'
        CHECK (statut IN ('OUVERTE','ACQUITTEE','RESOLUE')),
    creee_le          TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolue_le        TIMESTAMPTZ
);
CREATE INDEX ON notification.alertes (statut, niveau);

CREATE TABLE notification.notifications_envois (
    id                        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alerte_id                 BIGINT REFERENCES notification.alertes(id),
    destinataire_keycloak_id  UUID NOT NULL,
    canal                     VARCHAR(8) NOT NULL CHECK (canal IN ('EMAIL','IN_APP','WEBHOOK')),
    sujet                     VARCHAR(200),
    statut                    VARCHAR(10) NOT NULL DEFAULT 'EN_ATTENTE'
        CHECK (statut IN ('EN_ATTENTE','ENVOYE','ECHEC')),
    tentatives                INT NOT NULL DEFAULT 0,
    envoye_le                 TIMESTAMPTZ,
    erreur                    TEXT
);

CREATE TABLE notification.preferences_notification (
    utilisateur_keycloak_id UUID NOT NULL,
    canal                   VARCHAR(8) NOT NULL CHECK (canal IN ('EMAIL','IN_APP','WEBHOOK')),
    actif                   BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (utilisateur_keycloak_id, canal)
);

-- Journal d'audit non modifiable, chaîné par hachage
CREATE TABLE audit.audit_log (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    horodatage              TIMESTAMPTZ NOT NULL DEFAULT now(),
    utilisateur_keycloak_id UUID,
    role                    VARCHAR(20),
    service                 VARCHAR(40) NOT NULL,
    action                  VARCHAR(20) NOT NULL
        CHECK (action IN ('CREATE','UPDATE','ARCHIVE','VALIDATE','LOGIN','LOGOUT','EXPORT','ROLE_CHANGE')),
    entite                  VARCHAR(60) NOT NULL,
    entite_id               BIGINT,
    avant                   JSONB,
    apres                   JSONB,
    ip                      INET,
    trace_id                VARCHAR(64),
    hash_precedent          CHAR(64),
    hash                    CHAR(64) NOT NULL
);
CREATE INDEX ON audit.audit_log (entite, entite_id);
CREATE INDEX ON audit.audit_log (utilisateur_keycloak_id, horodatage);
CREATE INDEX ON audit.audit_log (horodatage);
CREATE TRIGGER trg_audit_immuable
    BEFORE UPDATE OR DELETE ON audit.audit_log
    FOR EACH ROW EXECUTE FUNCTION public.forbid_modification();
```

### 8.7 Rôles PostgreSQL (moindre privilège)

```sql
-- Un utilisateur applicatif par service : accès à son seul schéma
CREATE ROLE svc_equipment    LOGIN PASSWORD :'EQUIPMENT_DB_PASSWORD';
CREATE ROLE svc_maintenance  LOGIN PASSWORD :'MAINTENANCE_DB_PASSWORD';
CREATE ROLE svc_calibration  LOGIN PASSWORD :'CALIBRATION_DB_PASSWORD';
CREATE ROLE svc_stock        LOGIN PASSWORD :'STOCK_DB_PASSWORD';
CREATE ROLE svc_document     LOGIN PASSWORD :'DOCUMENT_DB_PASSWORD';
CREATE ROLE svc_notification LOGIN PASSWORD :'NOTIFICATION_DB_PASSWORD';

GRANT USAGE ON SCHEMA equipment   TO svc_equipment;
GRANT ALL   ON ALL TABLES IN SCHEMA equipment   TO svc_equipment;
-- idem pour chaque service avec son propre schéma

-- Tous les services peuvent ÉCRIRE dans audit (INSERT seulement), jamais lire ni modifier
GRANT USAGE ON SCHEMA audit TO svc_equipment, svc_maintenance, svc_calibration,
                               svc_stock, svc_document, svc_notification;
GRANT INSERT ON audit.audit_log TO svc_equipment, svc_maintenance, svc_calibration,
                                   svc_stock, svc_document, svc_notification;
```

> Les mots de passe passent par des variables d'environnement ou OCI Vault, jamais dans le dépôt.

---

## 9. Plan de migrations Flyway

| Fichier | Contenu |
|---|---|
| `V1__common_functions.sql` | schémas, `set_updated_at`, `forbid_modification` |
| `V2__equipment_referentiels.sql` | pôles, localisations, fournisseurs, types, utilisateurs_ref, paramètres |
| `V3__equipment_core.sql` | équipements, fiche de vie, `code_sequences` |
| `V4__maintenance.sql` | prestataires, plans, interventions, pièces, historique |
| `V5__calibration.sql` | étalons, plans, étalonnages, mesures, vérifications |
| `V6__quality_nc.sql` | non-conformités, actions correctives, statuts équipements |
| `V7__stock.sql` | produits, chimiques, lots, mouvements, compatibilités |
| `V8__stock_inventory.sql` | inventaires, demandes d'achat |
| `V9__document.sql` | documents et versions |
| `V10__notification.sql` | alertes, envois, préférences |
| `V11__audit.sql` | journal d'audit chaîné |
| `V12__outbox.sql` | tables `outbox_events` |
| `V13__roles_grants.sql` | rôles et droits par service |
| `V99__seed_dev.sql` | données de test (profil `dev` uniquement) |

Chaque microservice embarque **uniquement** les migrations de son schéma (`db/migration/<service>/`). Les tests d'intégration utilisent Testcontainers PostgreSQL 16 pour rejouer toutes les migrations.

---

*Fin du document — à garder synchronisé avec `docs/` du dépôt et à mettre à jour à chaque migration Flyway.*
