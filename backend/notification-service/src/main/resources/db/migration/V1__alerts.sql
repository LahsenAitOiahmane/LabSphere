-- Alerts and their delivery (SCRUM-94). Owned entirely by svc_notification. Source entities
-- (plans, products, interventions...) are logical references; no cross-schema FK.
CREATE FUNCTION notification.forbid_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable notification record' USING ERRCODE = '23000';
END;
$$;

-- Inbox: every received domain event is processed exactly once, whatever its outcome.
CREATE TABLE notification.evenements_recus (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(80) NOT NULL,
    resultat VARCHAR(10) NOT NULL CHECK (resultat IN ('ALERTE','DOUBLON','IGNORE')),
    alerte_id BIGINT,
    recu_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER evenements_immutable BEFORE UPDATE OR DELETE ON notification.evenements_recus
    FOR EACH ROW EXECUTE FUNCTION notification.forbid_modification();

-- pole_code NULL means laboratory-wide (stock is shared by every pole).
CREATE TABLE notification.alertes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type VARCHAR(24) NOT NULL CHECK (type IN (
        'ETALONNAGE_J30','ETALONNAGE_EXPIRE','MAINTENANCE_J30','MAINTENANCE_DEPASSEE',
        'STOCK_FAIBLE','STOCK_CRITIQUE','PEREMPTION_PROCHE','PEREMPTION_DEPASSEE','PANNE',
        'NON_CONFORMITE')),
    niveau VARCHAR(6) NOT NULL CHECK (niveau IN ('ORANGE','ROUGE')),
    pole_code VARCHAR(10) CHECK (pole_code IS NULL OR pole_code ~ '^[A-Z0-9]+$'),
    entite_type VARCHAR(30) NOT NULL CHECK (btrim(entite_type) <> ''),
    entite_id BIGINT NOT NULL CHECK (entite_id > 0),
    message VARCHAR(400) NOT NULL CHECK (btrim(message) <> ''),
    cle_dedoublonnage VARCHAR(160) NOT NULL UNIQUE,
    statut VARCHAR(10) NOT NULL DEFAULT 'OUVERTE' CHECK (statut IN ('OUVERTE','ACQUITTEE')),
    acquittee_par VARCHAR(255),
    acquittee_le TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    creee_le TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((statut = 'ACQUITTEE') = (acquittee_par IS NOT NULL AND acquittee_le IS NOT NULL))
);
CREATE INDEX alertes_open_idx ON notification.alertes(statut, niveau, id);
CREATE INDEX alertes_pole_idx ON notification.alertes(pole_code, id);

-- E-mail opt-in. The address comes from the user's verified Keycloak token, never from input.
CREATE TABLE notification.abonnements (
    sujet VARCHAR(255) PRIMARY KEY,
    email VARCHAR(254) NOT NULL CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
    global_scope BOOLEAN NOT NULL,
    poles VARCHAR(400) NOT NULL CHECK (poles ~ '^([A-Z0-9]{1,10}(,[A-Z0-9]{1,10})*)?$'),
    actif BOOLEAN NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One delivery per alert and recipient: a redelivered event can never send twice.
CREATE TABLE notification.envois (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alerte_id BIGINT NOT NULL REFERENCES notification.alertes(id),
    sujet VARCHAR(255) NOT NULL,
    canal VARCHAR(8) NOT NULL DEFAULT 'EMAIL' CHECK (canal IN ('EMAIL')),
    destinataire VARCHAR(254) NOT NULL,
    statut VARCHAR(10) NOT NULL DEFAULT 'EN_ATTENTE'
        CHECK (statut IN ('EN_ATTENTE','ENVOYE','ECHEC')),
    tentatives INT NOT NULL DEFAULT 0 CHECK (tentatives >= 0),
    prochaine_tentative TIMESTAMPTZ NOT NULL DEFAULT now(),
    envoye_le TIMESTAMPTZ,
    derniere_erreur VARCHAR(40),
    cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (alerte_id, sujet, canal),
    CHECK ((statut = 'ENVOYE') = (envoye_le IS NOT NULL))
);
CREATE INDEX envois_due_idx ON notification.envois(prochaine_tentative) WHERE statut = 'EN_ATTENTE';

CREATE TABLE notification.audit_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor VARCHAR(255) NOT NULL,
    before_value JSONB,
    after_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON notification.audit_entries
    FOR EACH ROW EXECUTE FUNCTION notification.forbid_modification();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON notification.audit_entries
    FOR EACH STATEMENT EXECUTE FUNCTION notification.forbid_modification();
