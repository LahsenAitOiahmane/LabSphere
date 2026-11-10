-- Independent approval (#48 review, P2): remember who actually resolved an intervention so
-- that person can never validate it, even when a manager resolved on a technician's behalf.
--
-- Rollback-safe (expand only): the previous backend, which knows nothing about resolu_par,
-- keeps working after this migration. Nothing here requires the application to write the new
-- column; the database derives it from the status history every backend already writes.
ALTER TABLE maintenance.interventions ADD COLUMN resolu_par VARCHAR(255);

-- Backfill from the immutable status history: the author of the latest RESOLUE transition.
UPDATE maintenance.interventions i
SET resolu_par = (
    SELECT s.change_par FROM maintenance.intervention_statuts s
    WHERE s.intervention_id = i.id AND s.nouveau_statut = 'RESOLUE'
    ORDER BY s.id DESC LIMIT 1)
WHERE EXISTS (
    SELECT 1 FROM maintenance.intervention_statuts s
    WHERE s.intervention_id = i.id AND s.nouveau_statut = 'RESOLUE');

-- Every backend (old or new) records each transition in intervention_statuts. Keeping
-- resolu_par in step with the latest RESOLUE entry means an older backend that resolves an
-- intervention still leaves the correct resolver behind, and a later re-resolution never keeps
-- a stale one.
CREATE FUNCTION maintenance.record_resolver() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE maintenance.interventions
    SET resolu_par = NEW.change_par
    WHERE id = NEW.intervention_id AND resolu_par IS DISTINCT FROM NEW.change_par;
    RETURN NULL;
END;
$$;
CREATE TRIGGER statuts_record_resolver AFTER INSERT ON maintenance.intervention_statuts
    FOR EACH ROW WHEN (NEW.nouveau_statut = 'RESOLUE')
    EXECUTE FUNCTION maintenance.record_resolver();

-- Whoever resolved the work can never be the approver. NOT VALID: enforced for every new or
-- changed row without failing the deployment on a historical self-approval (the very case
-- this fixes); those rows stay visible for review. No NOT NULL rule on resolu_par, so rows
-- written by the previous backend are always accepted.
ALTER TABLE maintenance.interventions
    ADD CONSTRAINT interventions_independent_approval
        CHECK (valideur IS NULL OR resolu_par IS NULL OR valideur <> resolu_par) NOT VALID;
