-- Owned entirely by svc_equipment. No public/cross-service objects or demo seed data.
CREATE TABLE equipment.poles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(10) NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]+$'),
    nom VARCHAR(120) NOT NULL CHECK (btrim(nom) <> '')
);
CREATE TABLE equipment.types_equipements (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]+$'),
    nom VARCHAR(120) NOT NULL CHECK (btrim(nom) <> '')
);
CREATE TABLE equipment.code_sequences (
    prefixe VARCHAR(40) PRIMARY KEY,
    dernier_numero BIGINT NOT NULL CHECK (dernier_numero > 0)
);
CREATE TABLE equipment.equipements (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code_interne VARCHAR(80) NOT NULL UNIQUE,
    nom VARCHAR(150) NOT NULL CHECK (btrim(nom) <> ''),
    pole_id BIGINT NOT NULL REFERENCES equipment.poles(id),
    type_id BIGINT NOT NULL REFERENCES equipment.types_equipements(id),
    etat VARCHAR(20) NOT NULL CHECK (etat IN ('FONCTIONNEL','EN_MAINTENANCE','HORS_SERVICE','REFORME')),
    fabricant VARCHAR(120), modele VARCHAR(120), numero_serie VARCHAR(120),
    date_acquisition DATE, date_mise_en_service DATE, fin_garantie DATE,
    prix_dh NUMERIC(12,2) CHECK (prix_dh >= 0),
    localisation VARCHAR(255), fournisseur VARCHAR(255),
    responsable_scientifique VARCHAR(255), technicien_responsable VARCHAR(255),
    search_text TEXT NOT NULL,
    archive BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (fabricant, modele, numero_serie),
    CHECK (date_mise_en_service >= date_acquisition),
    CHECK (fin_garantie >= date_acquisition),
    CHECK (NOT archive OR etat = 'REFORME')
);
CREATE INDEX equipements_pole_etat_idx ON equipment.equipements(pole_id, etat, id) WHERE NOT archive;
CREATE INDEX equipements_type_idx ON equipment.equipements(type_id, id) WHERE NOT archive;

CREATE TABLE equipment.audit_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor VARCHAR(255) NOT NULL,
    before_value JSONB,
    after_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE FUNCTION equipment.forbid_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable audit record' USING ERRCODE = '23000';
END;
$$;
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON equipment.audit_entries
    FOR EACH ROW EXECUTE FUNCTION equipment.forbid_audit_mutation();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON equipment.audit_entries
    FOR EACH STATEMENT EXECUTE FUNCTION equipment.forbid_audit_mutation();

CREATE TABLE equipment.outbox_events (
    id UUID PRIMARY KEY,
    aggregate_type VARCHAR(60) NOT NULL,
    aggregate_id BIGINT NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_pending_idx ON equipment.outbox_events(created_at) WHERE published_at IS NULL;
CREATE TABLE equipment.creation_requests (
    actor VARCHAR(255) NOT NULL,
    request_key UUID NOT NULL,
    request_value JSONB NOT NULL,
    response_value JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (actor, request_key)
);
