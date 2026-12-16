CREATE FUNCTION document.forbid_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable document record' USING ERRCODE='23000'; END; $$;

CREATE TABLE document.documents (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(24) NOT NULL CHECK(category IN ('CERTIFICAT','MANUEL','FACTURE','FDS','RAPPORT','AUTRE')),
  pole_code VARCHAR(10) NOT NULL,
  equipment_id BIGINT CHECK(equipment_id > 0),
  archived BOOLEAN NOT NULL DEFAULT false,
  current_version INTEGER NOT NULL DEFAULT 1,
  revision BIGINT NOT NULL DEFAULT 0,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  idempotency_key UUID NOT NULL UNIQUE,
  request_hash VARCHAR(64) NOT NULL
);
CREATE INDEX documents_scope ON document.documents(pole_code,archived,id);
CREATE TABLE document.versions (
  document_id BIGINT NOT NULL REFERENCES document.documents(id),
  version INTEGER NOT NULL CHECK(version>0),
  storage_key UUID NOT NULL UNIQUE,
  content_type VARCHAR(80) NOT NULL,
  size_bytes BIGINT NOT NULL CHECK(size_bytes>0 AND size_bytes<=10485760),
  sha256 VARCHAR(64) NOT NULL,
  filename VARCHAR(180) NOT NULL,
  uploaded_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(document_id,version)
);
CREATE TRIGGER versions_immutable BEFORE UPDATE OR DELETE ON document.versions FOR EACH ROW EXECUTE FUNCTION document.forbid_modification();
CREATE TRIGGER versions_no_truncate BEFORE TRUNCATE ON document.versions FOR EACH STATEMENT EXECUTE FUNCTION document.forbid_modification();
CREATE TABLE document.audit_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entity_type VARCHAR(40) NOT NULL DEFAULT 'Document',
  entity_id BIGINT NOT NULL,
  action VARCHAR(32) NOT NULL,
  before_data JSONB,
  after_data JSONB,
  actor VARCHAR(255) NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON document.audit_entries FOR EACH ROW EXECUTE FUNCTION document.forbid_modification();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON document.audit_entries FOR EACH STATEMENT EXECUTE FUNCTION document.forbid_modification();
