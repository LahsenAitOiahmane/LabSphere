# Documents and Notifications: mock scope and contract gap

> **Superseded (2026-12-07).** Both services now expose their OpenAPI contracts and the
> screens call the real API; notification-service also has a RabbitMQ consumer
> (`AlertEventListener`) feeding `AlertIntake`. This page is kept as the dated history of the
> mock phase, not as current documentation. See `docs/api/README.md`,
> `backend/notification-service/README.md` and `docs/mobile/README.md`.

Date 2026-11-10 (Africa/Casablanca).

## Status

`backend/document-service` and `backend/notification-service` currently contain
only their Spring Boot application class, package scaffolding, configuration and
bootstrap test. There is no controller, no OpenAPI document and no gateway route
for either module. The frontend therefore cannot claim a connected Documents or
Notifications workflow.

Until Sultan publishes the contracts, both screens use deterministic local
fixtures in `frontend/src/mocks.ts`. The interface labels them explicitly:

- a warning status badge in the page header;
- a `MockBanner` explaining that the service has no OpenAPI contract;
- metric labels that say “fictifs” / “exemples de statut”;
- no network request and no fallback to mock data when a real API fails.

The fixtures are **not** laboratory evidence and must not be used in a regulatory
record, an audit export or a demo described as live data.

## What is mocked

### Documents (`?module=document`)

| Field       | Example                                           | Notes                               |
| ----------- | ------------------------------------------------- | ----------------------------------- |
| `id`        | `DOC-MOCK-001`                                    | local identifier, not a backend key |
| `name`      | Certificat d’étalonnage — spectromètre Raman      | display title                       |
| `category`  | Certificat, Procédure, Fiche de sécurité, Rapport | proposed enum, not contractual      |
| `equipment` | `RAMAN-01`                                        | display code only                   |
| `version`   | `v3.2`                                            | proposed version label              |
| `updatedAt` | `2026-11-04`                                      | ISO date                            |
| `owner`     | Cellule Qualité                                   | display name                        |
| `status`    | Validé, En revue, Archivé                         | proposed workflow states            |

The screen supports text search over name/equipment/owner, category and status
filters, an empty-filter state, and a read-only table. There is no upload,
download, version history or approval action because those behaviours are not
defined by a contract.

### Notifications (`?module=notification`)

| Field      | Example                                  | Notes                  |
| ---------- | ---------------------------------------- | ---------------------- |
| `id`       | `NTF-MOCK-001`                           | local identifier       |
| `title`    | Étalonnage à échéance dans 7 jours       | display title          |
| `detail`   | …plan de contrôle du spectromètre Raman… | explanatory copy       |
| `module`   | Maintenance, Étalonnage, Stock, Qualité  | proposed source enum   |
| `severity` | Critique, À traiter, Information         | proposed priority enum |
| `dueAt`    | `2026-11-17`                             | ISO date               |
| `read`     | `false`                                  | local-only read state  |

The screen supports severity and module filters, an unread filter, a local
“mark as read” action, an empty-filter state, and a count of unread fixtures. The
read state is not persisted and is reset on reload.

## Why there is no API adapter yet

Adding an adapter would require guessing:

1. the resource names and whether documents are addressed by numeric ID, UUID or
   code;
2. the category/status/severity/module enums and their stable API codes;
3. whether notifications are per-user, per-role, per-pole or global;
4. pagination, sorting and filter parameter names;
5. read/unread mutation semantics and idempotency;
6. document upload/download authorization and virus-scanning flow;
7. blob storage URLs, retention, legal hold and audit requirements;
8. gateway route ownership and JWT audience.

Guessing these would create a false integration and a misleading test suite. The
mock layer is intentionally small so it can be deleted in one change.

## Proposed contract shape (not authoritative)

The proposal below follows the existing LabSphere list envelope
(`{ items, total, page, size }`) and the RFC 7807 error model. It is a starting
point for review with Sultan, not an accepted contract.

### Documents

```http
GET /api/v1/documents?q=raman&category=CERTIFICAT&status=VALIDE&page=1&size=20
```

```json
{
  "items": [
    {
      "id": 42,
      "code": "DOC-2026-0042",
      "name": "Certificat d’étalonnage — spectromètre Raman",
      "category": "CERTIFICAT",
      "equipmentId": 7,
      "equipmentCode": "RAMAN-01",
      "version": "3.2",
      "status": "VALIDE",
      "owner": "Cellule Qualité",
      "updatedAt": "2026-11-04T09:30:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "size": 20
}
```

Open questions: whether `code` is unique, whether versions are separate resources,
whether `owner` is a user ID or a display string, and whether download returns a
short-lived signed URL or streams through the gateway.

### Notifications

```http
GET /api/v1/notifications?severity=A_TRAITER&module=ETALONNAGE&read=false&page=1&size=20
```

```json
{
  "items": [
    {
      "id": 91,
      "code": "NTF-2026-0091",
      "title": "Étalonnage à échéance dans 7 jours",
      "detail": "Le plan de contrôle du spectromètre Raman arrive à échéance le 17 novembre 2026.",
      "module": "ETALONNAGE",
      "severity": "A_TRAITER",
      "dueAt": "2026-11-17",
      "read": false,
      "createdAt": "2026-11-10T08:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "size": 20
}
```

Open questions: whether notifications are generated from domain events, whether
the UI may mark them read, whether read state is shared across devices, and
whether an action link is a safe relative route or an arbitrary URL.

## Integration checklist

When the contracts are available:

1. Create `documentApi.ts` and `notificationApi.ts` using `gateway.ts`; do not
   call `fetch` directly.
2. Replace `mockDocuments` / `mockNotifications` imports with `useApiQuery` keys
   and abortable list calls.
3. Map API enum codes to French labels in the page, keeping the codes in the URL
   if filters become shareable.
4. Add loading skeletons, empty states, 403 permission panels, 404/409 handling
   and retry.
5. Remove `MockBanner`, the “Maquette” badge and the “fictif” metric labels only
   after the real API passes.
6. Update the overview coverage list from “Maquette” to “Connecté”.
7. Add adapter tests for pagination, filters, problem responses and permission
   errors; add component tests for the new states.
8. Update this document and the journal with the contract commit and test
   evidence.
9. Never merge mock and real records in the same table or metric.

## Current test coverage

`DocumentsPage.test.tsx` covers:

- the mock banner and the absence of network calls;
- document search, category/status filters and the filtered-empty state;
- notification severity/module/unread filters;
- local mark-as-read behaviour and unread count.

The fixtures themselves are covered through `mocks.ts` in the Vitest coverage
scope. No test asserts that these records exist in a backend.
