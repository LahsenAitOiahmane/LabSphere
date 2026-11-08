-- Independent approval (#48 review, P2): remember who actually resolved an intervention so
-- that person can never validate it, even when a manager resolved on a technician's behalf.
ALTER TABLE maintenance.interventions ADD COLUMN resolu_par VARCHAR(255);

-- Backfill from the immutable status history: the author of the latest RESOLUE transition.
UPDATE maintenance.interventions i
SET resolu_par = (
    SELECT s.change_par FROM maintenance.intervention_statuts s
    WHERE s.intervention_id = i.id AND s.nouveau_statut = 'RESOLUE'
    ORDER BY s.id DESC LIMIT 1)
WHERE i.statut IN ('RESOLUE', 'VALIDEE') OR i.action_realisee IS NOT NULL;

-- NOT VALID: enforced for every new or changed row, without failing the deployment on a
-- historical self-approval (the very case this fixes); those rows stay visible for review.
ALTER TABLE maintenance.interventions
    ADD CONSTRAINT interventions_resolver_required
        CHECK (statut NOT IN ('RESOLUE', 'VALIDEE') OR resolu_par IS NOT NULL) NOT VALID,
    ADD CONSTRAINT interventions_independent_approval
        CHECK (valideur IS NULL OR resolu_par IS NULL OR valideur <> resolu_par) NOT VALID;
