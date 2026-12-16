CREATE TABLE calibration.certificate_bindings (
  calibration_id BIGINT PRIMARY KEY REFERENCES calibration.etalonnages(id),
  document_id BIGINT NOT NULL CHECK(document_id>0),
  document_version INTEGER NOT NULL CHECK(document_version>0),
  sha256 VARCHAR(64) NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER certificate_binding_immutable BEFORE UPDATE OR DELETE ON calibration.certificate_bindings
  FOR EACH ROW EXECUTE FUNCTION calibration.forbid_modification();
CREATE TRIGGER certificate_binding_no_truncate BEFORE TRUNCATE ON calibration.certificate_bindings
  FOR EACH STATEMENT EXECUTE FUNCTION calibration.forbid_modification();
