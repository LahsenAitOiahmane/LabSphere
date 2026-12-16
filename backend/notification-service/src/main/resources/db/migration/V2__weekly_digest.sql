ALTER TABLE notification.abonnements ADD COLUMN weekly_digest BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE notification.weekly_digest (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject VARCHAR(255) NOT NULL REFERENCES notification.abonnements(sujet),
  week_start DATE NOT NULL,
  recipient VARCHAR(254) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','SENT','FAILED','CANCELLED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  UNIQUE(subject,week_start)
);
CREATE INDEX weekly_digest_pending ON notification.weekly_digest(retry_at) WHERE status='PENDING';
