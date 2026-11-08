-- Owned entirely by svc_maintenance. Equipment and stock identifiers are logical
-- references (no cross-schema FK). Pole/type/code are snapshots verified through
-- the equipment API when the record is created. No demo seed data.
CREATE FUNCTION maintenance.forbid_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable maintenance record' USING ERRCODE = '23000';
END;
$$;

CREATE TABLE maintenance.code_sequences (
    prefixe VARCHAR(40) PRIMARY KEY,
    dernier_numero BIGINT NOT NULL CHECK (dernier_numero > 0)
);

CREATE TABLE maintenance.prestataires (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(150) NOT NULL UNIQUE CHECK (btrim(nom) <> ''),
    contact VARCHAR(120),
    email VARCHAR(160) CHECK (email IS NULL OR email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
    telephone VARCHAR(40),
    contrat_ref VARCHAR(80),
    date_fin_contrat DATE,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE maintenance.plans_maintenance (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    equipement_id BIGINT NOT NULL CHECK (equipement_id > 0),
    equipement_code VARCHAR(80) NOT NULL,
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    libelle VARCHAR(200) NOT NULL CHECK (btrim(libelle) <> ''),
    frequence_jours INT NOT NULL CHECK (frequence_jours BETWEEN 1 AND 3650),
    derniere_date DATE,
    prochaine_date DATE NOT NULL,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (derniere_date IS NULL OR prochaine_date >= derniere_date)
);
CREATE INDEX plans_due_idx ON maintenance.plans_maintenance(prochaine_date) WHERE actif;
CREATE INDEX plans_equipment_idx ON maintenance.plans_maintenance(equipement_id);
CREATE INDEX plans_pole_idx ON maintenance.plans_maintenance(pole_code, id) WHERE actif;

CREATE TABLE maintenance.interventions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    equipement_id BIGINT NOT NULL CHECK (equipement_id > 0),
    equipement_code VARCHAR(80) NOT NULL,
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    plan_id BIGINT REFERENCES maintenance.plans_maintenance(id),
    type VARCHAR(12) NOT NULL CHECK (type IN ('PREVENTIVE','CORRECTIVE')),
    criticite VARCHAR(10) NOT NULL CHECK (criticite IN ('CRITIQUE','ELEVEE','MOYENNE','FAIBLE')),
    statut VARCHAR(16) NOT NULL DEFAULT 'DECLAREE'
        CHECK (statut IN ('DECLAREE','PRISE_EN_CHARGE','EN_COURS','RESOLUE','VALIDEE','ANNULEE')),
    date_panne TIMESTAMPTZ,
    description TEXT NOT NULL CHECK (btrim(description) <> ''),
    declarant VARCHAR(255) NOT NULL,
    technicien VARCHAR(255),
    valideur VARCHAR(255),
    prestataire_id BIGINT REFERENCES maintenance.prestataires(id),
    action_realisee TEXT,
    cout_dh NUMERIC(12,2) CHECK (cout_dh >= 0),
    duree_arret_heures NUMERIC(8,2) CHECK (duree_arret_heures >= 0),
    date_debut TIMESTAMPTZ,
    date_fin TIMESTAMPTZ,
    date_remise_service TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (date_fin IS NULL OR date_debut IS NULL OR date_fin >= date_debut),
    CHECK ((type = 'PREVENTIVE') = (plan_id IS NOT NULL)),
    CHECK (statut IN ('DECLAREE','ANNULEE') OR technicien IS NOT NULL),
    CHECK (statut NOT IN ('RESOLUE','VALIDEE') OR action_realisee IS NOT NULL),
    CHECK (statut <> 'VALIDEE' OR (valideur IS NOT NULL AND date_remise_service IS NOT NULL))
);
CREATE INDEX interventions_equipment_idx ON maintenance.interventions(equipement_id, statut);
CREATE INDEX interventions_technician_idx ON maintenance.interventions(technicien, statut);
CREATE INDEX interventions_pole_idx ON maintenance.interventions(pole_code, id);
CREATE INDEX interventions_failure_idx ON maintenance.interventions(date_panne);

CREATE TABLE maintenance.intervention_pieces (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    intervention_id BIGINT NOT NULL REFERENCES maintenance.interventions(id),
    produit_id BIGINT NOT NULL CHECK (produit_id > 0),
    reference_snapshot VARCHAR(80),
    quantite NUMERIC(12,3) NOT NULL CHECK (quantite > 0),
    event_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX intervention_pieces_idx ON maintenance.intervention_pieces(intervention_id);
CREATE TRIGGER pieces_immutable BEFORE UPDATE OR DELETE ON maintenance.intervention_pieces
    FOR EACH ROW EXECUTE FUNCTION maintenance.forbid_modification();

CREATE TABLE maintenance.intervention_statuts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    intervention_id BIGINT NOT NULL REFERENCES maintenance.interventions(id),
    ancien_statut VARCHAR(16),
    nouveau_statut VARCHAR(16) NOT NULL,
    change_par VARCHAR(255) NOT NULL,
    change_le TIMESTAMPTZ NOT NULL DEFAULT now(),
    commentaire TEXT
);
CREATE INDEX intervention_statuts_idx ON maintenance.intervention_statuts(intervention_id, id);
CREATE TRIGGER statuts_immutable BEFORE UPDATE OR DELETE ON maintenance.intervention_statuts
    FOR EACH ROW EXECUTE FUNCTION maintenance.forbid_modification();

-- One alert per plan, due date and kind: the deadline job is safe to rerun.
CREATE TABLE maintenance.plan_alertes (
    plan_id BIGINT NOT NULL REFERENCES maintenance.plans_maintenance(id),
    echeance DATE NOT NULL,
    nature VARCHAR(12) NOT NULL CHECK (nature IN ('DUE_SOON','OVERDUE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (plan_id, echeance, nature)
);

CREATE TABLE maintenance.audit_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor VARCHAR(255) NOT NULL,
    before_value JSONB,
    after_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON maintenance.audit_entries
    FOR EACH ROW EXECUTE FUNCTION maintenance.forbid_modification();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON maintenance.audit_entries
    FOR EACH STATEMENT EXECUTE FUNCTION maintenance.forbid_modification();

CREATE TABLE maintenance.outbox_events (
    id UUID PRIMARY KEY,
    aggregate_type VARCHAR(60) NOT NULL,
    aggregate_id BIGINT NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_pending_idx ON maintenance.outbox_events(created_at) WHERE published_at IS NULL;

CREATE TABLE maintenance.creation_requests (
    actor VARCHAR(255) NOT NULL,
    request_key UUID NOT NULL,
    request_value JSONB NOT NULL,
    response_value JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (actor, request_key)
);
