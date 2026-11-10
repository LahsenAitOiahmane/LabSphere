-- Owned entirely by svc_stock. Intervention and document ids are logical references
-- (no cross-schema FK). No demo seed data.
CREATE FUNCTION stock.forbid_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable stock record' USING ERRCODE = '23000';
END;
$$;

CREATE TABLE stock.produits_stock (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference VARCHAR(60) NOT NULL UNIQUE CHECK (btrim(reference) <> ''),
    nom VARCHAR(200) NOT NULL CHECK (btrim(nom) <> ''),
    type VARCHAR(16) NOT NULL CHECK (type IN ('CHIMIQUE','CONSOMMABLE','PIECE_DETACHEE')),
    unite VARCHAR(20) NOT NULL DEFAULT 'unite',
    reference_fabricant VARCHAR(80),
    stock_min NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_min >= 0),
    stock_actuel NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_actuel >= 0),
    emplacement VARCHAR(120),
    search_text TEXT NOT NULL,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (actif OR stock_actuel = 0)
);
CREATE INDEX produits_type_idx ON stock.produits_stock(type, id) WHERE actif;
CREATE INDEX produits_low_idx ON stock.produits_stock(id) WHERE actif AND stock_actuel <= stock_min;

CREATE TABLE stock.produits_chimiques (
    produit_id BIGINT PRIMARY KEY REFERENCES stock.produits_stock(id),
    formule VARCHAR(80),
    numero_cas VARCHAR(20) CHECK (numero_cas IS NULL OR numero_cas ~ '^[0-9]{2,7}-[0-9]{2}-[0-9]$'),
    pictogrammes_danger VARCHAR(500),
    classe_stockage VARCHAR(40),
    incompatibilites TEXT,
    fds_document_id BIGINT CHECK (fds_document_id > 0)
);

CREATE TABLE stock.lots_stock (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    numero_lot VARCHAR(60) NOT NULL CHECK (btrim(numero_lot) <> ''),
    date_reception DATE NOT NULL,
    date_peremption DATE,
    quantite_initiale NUMERIC(14,3) NOT NULL CHECK (quantite_initiale > 0),
    quantite_disponible NUMERIC(14,3) NOT NULL CHECK (quantite_disponible >= 0),
    emplacement VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (produit_id, numero_lot),
    CHECK (date_peremption IS NULL OR date_peremption >= date_reception)
);
CREATE INDEX lots_fefo_idx ON stock.lots_stock(produit_id, date_peremption, date_reception, id)
    WHERE quantite_disponible > 0;
CREATE INDEX lots_expiry_idx ON stock.lots_stock(date_peremption) WHERE quantite_disponible > 0;

CREATE TABLE stock.mouvements_stock (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id BIGINT NOT NULL REFERENCES stock.produits_stock(id),
    lot_id BIGINT NOT NULL REFERENCES stock.lots_stock(id),
    type VARCHAR(10) NOT NULL CHECK (type IN ('ENTREE','SORTIE','AJUSTEMENT')),
    quantite NUMERIC(14,3) NOT NULL CHECK (quantite <> 0),
    solde_apres NUMERIC(14,3) NOT NULL CHECK (solde_apres >= 0),
    motif VARCHAR(255),
    intervention_id BIGINT CHECK (intervention_id > 0),
    utilisateur VARCHAR(255) NOT NULL,
    date_mouvement TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (type <> 'ENTREE' OR quantite > 0),
    CHECK (type <> 'SORTIE' OR quantite < 0),
    CHECK (type <> 'AJUSTEMENT' OR motif IS NOT NULL)
);
CREATE INDEX mouvements_produit_idx ON stock.mouvements_stock(produit_id, id DESC);
CREATE INDEX mouvements_intervention_idx ON stock.mouvements_stock(intervention_id)
    WHERE intervention_id IS NOT NULL;
CREATE TRIGGER mouvements_immuables BEFORE UPDATE OR DELETE ON stock.mouvements_stock
    FOR EACH ROW EXECUTE FUNCTION stock.forbid_modification();
CREATE TRIGGER mouvements_no_truncate BEFORE TRUNCATE ON stock.mouvements_stock
    FOR EACH STATEMENT EXECUTE FUNCTION stock.forbid_modification();

-- Inbox: each consumed event id (e.g. PieceUsed.v1) is applied exactly once.
CREATE TABLE stock.evenements_traites (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(80) NOT NULL,
    result_value JSONB NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Idempotency of retried HTTP commands, per caller and key.
CREATE TABLE stock.command_requests (
    actor VARCHAR(255) NOT NULL,
    request_key UUID NOT NULL,
    request_value JSONB NOT NULL,
    response_value JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (actor, request_key)
);

CREATE TABLE stock.lot_alertes (
    lot_id BIGINT NOT NULL REFERENCES stock.lots_stock(id),
    echeance DATE NOT NULL,
    nature VARCHAR(10) NOT NULL CHECK (nature IN ('SOON','EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (lot_id, echeance, nature)
);

CREATE TABLE stock.audit_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor VARCHAR(255) NOT NULL,
    before_value JSONB,
    after_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON stock.audit_entries
    FOR EACH ROW EXECUTE FUNCTION stock.forbid_modification();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON stock.audit_entries
    FOR EACH STATEMENT EXECUTE FUNCTION stock.forbid_modification();

CREATE TABLE stock.outbox_events (
    id UUID PRIMARY KEY,
    aggregate_type VARCHAR(60) NOT NULL,
    aggregate_id BIGINT NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_pending_idx ON stock.outbox_events(created_at) WHERE published_at IS NULL;
