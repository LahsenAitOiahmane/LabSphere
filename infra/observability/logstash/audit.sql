SELECT 'audit' AS source_kind, entries.* FROM (
  SELECT 'equipment-' || id AS event_id, 'equipment-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM created_at) * 1000)::bigint AS epoch_ms
  FROM equipment.audit_entries
  UNION ALL
  SELECT 'maintenance-' || id AS event_id, 'maintenance-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM created_at) * 1000)::bigint AS epoch_ms
  FROM maintenance.audit_entries
  UNION ALL
  SELECT 'calibration-' || id AS event_id, 'calibration-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM created_at) * 1000)::bigint AS epoch_ms
  FROM calibration.audit_entries
  UNION ALL
  SELECT 'stock-' || id AS event_id, 'stock-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM created_at) * 1000)::bigint AS epoch_ms
  FROM stock.audit_entries
  UNION ALL
  SELECT 'document-' || id AS event_id, 'document-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM occurred_at) * 1000)::bigint AS epoch_ms
  FROM document.audit_entries
  UNION ALL
  SELECT 'notification-' || id AS event_id, 'notification-service' AS service, entity_type, entity_id, action, actor AS actor_id,
         (extract(epoch FROM created_at) * 1000)::bigint AS epoch_ms
  FROM notification.audit_entries
) AS entries
WHERE epoch_ms > :sql_last_value - 5000
ORDER BY epoch_ms
