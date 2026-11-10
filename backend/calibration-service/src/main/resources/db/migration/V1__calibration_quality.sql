-- Owned entirely by svc_calibration. Equipment, intervention and document ids are logical
-- references (no cross-schema FK). Pole/code are snapshots verified through the equipment
-- API. No demo seed data.
CREATE FUNCTION calibration.forbid_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable calibration record' USING ERRCODE = '23000';
END;
$$;

CREATE TABLE calibration.code_sequences (
    prefixe VARCHAR(40) PRIMARY KEY,
    dernier_numero BIGINT NOT NULL CHECK (dernier_numero > 0)
);

CREATE TABLE calibration.etalons (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference VARCHAR(60) NOT NULL UNIQUE CHECK (btrim(reference) <> ''),
    designation VARCHAR(200) NOT NULL CHECK (btrim(designation) <> ''),
    fabricant VARCHAR(120),
    numero_certificat VARCHAR(80),
    organisme_etalonnage VARCHAR(150),
    date_validite DATE NOT NULL,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE calibration.plans_etalonnage (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipement_id BIGINT NOT NULL CHECK (equipement_id > 0),
    equipement_code VARCHAR(80) NOT NULL,
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    type_etalonnage VARCHAR(20) NOT NULL CHECK (type_etalonnage ~ '^[A-Z0-9]+$'),
    parametre VARCHAR(120) NOT NULL CHECK (btrim(parametre) <> ''),
    etalon_id BIGINT REFERENCES calibration.etalons(id),
    tolerance NUMERIC(14,6) NOT NULL CHECK (tolerance >= 0),
    unite VARCHAR(20),
    periodicite_jours INT NOT NULL CHECK (periodicite_jours BETWEEN 1 AND 3650),
    prochaine_echeance DATE NOT NULL,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX plans_etalonnage_due_idx ON calibration.plans_etalonnage(prochaine_echeance) WHERE actif;
CREATE INDEX plans_etalonnage_equipment_idx ON calibration.plans_etalonnage(equipement_id);

CREATE TABLE calibration.etalonnages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    equipement_id BIGINT NOT NULL CHECK (equipement_id > 0),
    equipement_code VARCHAR(80) NOT NULL,
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    plan_id BIGINT REFERENCES calibration.plans_etalonnage(id),
    etalon_id BIGINT REFERENCES calibration.etalons(id),
    type_etalonnage VARCHAR(20) NOT NULL CHECK (type_etalonnage ~ '^[A-Z0-9]+$'),
    date_etalonnage DATE NOT NULL,
    operateur VARCHAR(255) NOT NULL,
    statut VARCHAR(14) NOT NULL DEFAULT 'BROUILLON'
        CHECK (statut IN ('BROUILLON','SAISI','EN_VALIDATION','VALIDE','NON_CONFORME')),
    conformite VARCHAR(12) NOT NULL DEFAULT 'NON_EVALUE'
        CHECK (conformite IN ('CONFORME','NON_CONFORME','NON_EVALUE')),
    incertitude_globale NUMERIC(14,6) CHECK (incertitude_globale >= 0),
    decision_par VARCHAR(255),
    decision_le TIMESTAMPTZ,
    signature_hash CHAR(64) CHECK (signature_hash ~ '^[0-9a-f]{64}$'),
    date_prochaine DATE,
    certificat_document_id BIGINT CHECK (certificat_document_id > 0),
    remarques TEXT,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (statut NOT IN ('VALIDE','NON_CONFORME')
        OR (decision_par IS NOT NULL AND decision_le IS NOT NULL AND signature_hash IS NOT NULL)),
    CHECK (statut IN ('BROUILLON','SAISI') OR certificat_document_id IS NOT NULL),
    CHECK (statut <> 'VALIDE' OR conformite = 'CONFORME'),
    CHECK (statut <> 'NON_CONFORME' OR conformite = 'NON_CONFORME'),
    CHECK (decision_par IS NULL OR decision_par <> operateur)
);
CREATE INDEX etalonnages_equipment_idx ON calibration.etalonnages(equipement_id, date_etalonnage DESC);
CREATE INDEX etalonnages_pole_idx ON calibration.etalonnages(pole_code, id);

CREATE TABLE calibration.etalonnage_mesures (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    etalonnage_id BIGINT NOT NULL REFERENCES calibration.etalonnages(id),
    parametre VARCHAR(120) NOT NULL CHECK (btrim(parametre) <> ''),
    valeur_reference NUMERIC(18,6) NOT NULL,
    valeur_mesuree NUMERIC(18,6) NOT NULL,
    ecart NUMERIC(18,6) GENERATED ALWAYS AS (abs(valeur_mesuree - valeur_reference)) STORED,
    tolerance NUMERIC(14,6) NOT NULL CHECK (tolerance >= 0),
    unite VARCHAR(20),
    incertitude NUMERIC(14,6) CHECK (incertitude >= 0),
    conforme BOOLEAN GENERATED ALWAYS AS (abs(valeur_mesuree - valeur_reference) <= tolerance) STORED
);
CREATE INDEX etalonnage_mesures_idx ON calibration.etalonnage_mesures(etalonnage_id, id);

-- Measures may be replaced while the calibration is a draft; afterwards they are evidence.
CREATE FUNCTION calibration.freeze_submitted_measures() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    parent_status VARCHAR(14);
BEGIN
    SELECT statut INTO parent_status FROM calibration.etalonnages
        WHERE id = COALESCE(NEW.etalonnage_id, OLD.etalonnage_id);
    IF parent_status NOT IN ('BROUILLON', 'SAISI') THEN
        RAISE EXCEPTION 'Submitted calibration measures are immutable' USING ERRCODE = '23000';
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER mesures_frozen BEFORE INSERT OR UPDATE OR DELETE ON calibration.etalonnage_mesures
    FOR EACH ROW EXECUTE FUNCTION calibration.freeze_submitted_measures();

CREATE TABLE calibration.non_conformites (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    equipement_id BIGINT NOT NULL CHECK (equipement_id > 0),
    equipement_code VARCHAR(80) NOT NULL,
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    etalonnage_id BIGINT REFERENCES calibration.etalonnages(id),
    intervention_id BIGINT CHECK (intervention_id > 0),
    origine VARCHAR(14) NOT NULL
        CHECK (origine IN ('ETALONNAGE','VERIFICATION','MAINTENANCE','AUDIT','AUTRE')),
    gravite VARCHAR(10) NOT NULL CHECK (gravite IN ('MINEURE','MAJEURE','CRITIQUE')),
    description TEXT NOT NULL CHECK (btrim(description) <> ''),
    cause TEXT,
    analyse_impact TEXT,
    statut VARCHAR(18) NOT NULL DEFAULT 'OUVERTE'
        CHECK (statut IN ('OUVERTE','EN_ANALYSE','ACTIONS_EN_COURS','VERIFICATION','CLOTUREE')),
    ouverte_par VARCHAR(255) NOT NULL,
    ouverte_le TIMESTAMPTZ NOT NULL DEFAULT now(),
    cloturee_par VARCHAR(255),
    cloturee_le TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (statut = 'OUVERTE' OR (cause IS NOT NULL AND analyse_impact IS NOT NULL)),
    CHECK ((statut = 'CLOTUREE') = (cloturee_le IS NOT NULL AND cloturee_par IS NOT NULL)),
    CHECK (origine <> 'ETALONNAGE' OR etalonnage_id IS NOT NULL)
);
CREATE INDEX non_conformites_equipment_idx ON calibration.non_conformites(equipement_id, statut);
CREATE INDEX non_conformites_pole_idx ON calibration.non_conformites(pole_code, id);

CREATE TABLE calibration.actions_correctives (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    non_conformite_id BIGINT NOT NULL REFERENCES calibration.non_conformites(id),
    type VARCHAR(10) NOT NULL CHECK (type IN ('CORRECTIVE','PREVENTIVE')),
    description TEXT NOT NULL CHECK (btrim(description) <> ''),
    responsable VARCHAR(255) NOT NULL,
    echeance DATE,
    statut VARCHAR(12) NOT NULL DEFAULT 'A_FAIRE' CHECK (statut IN ('A_FAIRE','TERMINEE')),
    terminee_par VARCHAR(255),
    terminee_le TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((statut = 'TERMINEE') = (terminee_le IS NOT NULL AND terminee_par IS NOT NULL))
);
CREATE INDEX actions_nc_idx ON calibration.actions_correctives(non_conformite_id, id);

-- Cache of the traffic-light engine: always recomputed, never entered by hand.
CREATE TABLE calibration.statuts_equipements (
    equipement_id BIGINT PRIMARY KEY CHECK (equipement_id > 0),
    pole_code VARCHAR(10) NOT NULL CHECK (pole_code ~ '^[A-Z0-9]+$'),
    statut VARCHAR(6) NOT NULL CHECK (statut IN ('VERT','ORANGE','ROUGE')),
    motifs JSONB NOT NULL DEFAULT '[]'::jsonb,
    calcule_le TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE calibration.plan_alertes (
    plan_id BIGINT NOT NULL REFERENCES calibration.plans_etalonnage(id),
    echeance DATE NOT NULL,
    nature VARCHAR(12) NOT NULL CHECK (nature IN ('DUE_SOON','EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (plan_id, echeance, nature)
);

CREATE TABLE calibration.audit_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor VARCHAR(255) NOT NULL,
    before_value JSONB,
    after_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON calibration.audit_entries
    FOR EACH ROW EXECUTE FUNCTION calibration.forbid_modification();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON calibration.audit_entries
    FOR EACH STATEMENT EXECUTE FUNCTION calibration.forbid_modification();

CREATE TABLE calibration.outbox_events (
    id UUID PRIMARY KEY,
    aggregate_type VARCHAR(60) NOT NULL,
    aggregate_id BIGINT NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_pending_idx ON calibration.outbox_events(created_at) WHERE published_at IS NULL;
