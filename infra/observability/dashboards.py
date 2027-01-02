"""Kibana objects as code: one data view, a saved search and two dashboards."""

import json

DATASETS = ("labsphere.identity", "labsphere.identity_admin", "labsphere.audit",
            "labsphere.access", "labsphere.heartbeat", "labsphere.app", "labsphere.host", "labsphere.parse_failure")
DATA_VIEW = "labsphere-logs"
LAYER = "layer1"
LOGIN = 'event.dataset : "labsphere.identity" and event.action : "login"'
AUDIT = 'event.dataset : "labsphere.audit"'
ACCESS = 'event.dataset : "labsphere.access"'
GATEWAY = ACCESS + ' and service.name : "api-gateway"'


def count(label, kql=None):
    column = {"label": label, "customLabel": True, "dataType": "number", "operationType": "count",
              "isBucketed": False, "scale": "ratio", "sourceField": "___records___",
              "params": {"emptyAsNull": False}}
    if kql:
        column["filter"] = {"language": "kuery", "query": kql}
    return column


def metric(operation, field, label, **params):
    return {"label": label, "customLabel": True, "dataType": "number", "operationType": operation,
            "isBucketed": False, "scale": "ratio", "sourceField": field, "params": params}


def over_time():
    return {"label": "Heure", "customLabel": True, "dataType": "date", "operationType": "date_histogram",
            "isBucketed": True, "scale": "interval", "sourceField": "@timestamp",
            "params": {"interval": "auto", "includeEmptyRows": True, "dropPartials": False}}


def top(field, label, order_by="value", size=10, number=False):
    return {"label": label, "customLabel": True, "dataType": "number" if number else "string",
            "operationType": "terms", "isBucketed": True, "scale": "ordinal", "sourceField": field,
            "params": {"size": size, "orderBy": {"type": "column", "columnId": order_by},
                       "orderDirection": "desc", "otherBucket": False, "missingBucket": False}}


def latest(field, label, kind="string"):
    return {"label": label, "customLabel": True, "dataType": kind, "operationType": "last_value",
            "isBucketed": False, "scale": "ordinal", "sourceField": field,
            "params": {"sortField": "@timestamp"},
            "filter": {"language": "kuery", "query": f"{field}: *"}}


def lens(identifier, title, kind, columns, visualization, query):
    return {
        "type": "lens", "id": identifier, "typeMigrationVersion": "8.9.0",
        "attributes": {
            "title": title, "visualizationType": kind,
            "state": {
                "visualization": visualization, "filters": [], "internalReferences": [],
                "adHocDataViews": {}, "query": {"language": "kuery", "query": query},
                "datasourceStates": {"formBased": {"layers": {LAYER: {
                    "columnOrder": list(columns), "columns": columns, "incompleteColumns": {}}}}},
            },
        },
        "references": [{"type": "index-pattern", "id": DATA_VIEW,
                        "name": f"indexpattern-datasource-layer-{LAYER}"}],
    }


def number(identifier, title, column, query, color):
    return lens(identifier, title, "lnsMetric", {"value": column},
                {"layerId": LAYER, "layerType": "data", "metricAccessor": "value", "color": color}, query)


def chart(identifier, title, series, columns, query, colors, x="x", split=None):
    values = [name for name in columns if name not in (x, split)]
    layer = {"layerId": LAYER, "layerType": "data", "seriesType": series, "xAccessor": x,
             "accessors": values, "position": "top", "showGridlines": False,
             "yConfig": [{"forAccessor": name, "color": color} for name, color in zip(values, colors)]}
    if split:
        layer["splitAccessor"] = split
    return lens(identifier, title, "lnsXY", columns, {
        "legend": {"isVisible": bool(split) or len(values) > 1, "position": "bottom"},
        "valueLabels": "hide", "preferredSeriesType": series, "layers": [layer],
        "axisTitlesVisibilitySettings": {"x": False, "yLeft": False, "yRight": False}}, query)


def table(identifier, title, columns, query, **widths):
    return lens(identifier, title, "lnsDatatable", columns, {
        "layerId": LAYER, "layerType": "data",
        "columns": [{"columnId": name, **({"width": widths[name]} if name in widths else {})}
                    for name in columns]}, query)


def dashboard(identifier, title, description, panels):
    """panels: (object id, type, x, y, width, height) on Kibana's 48-column grid."""
    references, layout = [], []
    for index, (target, kind, x, y, width, height) in enumerate(panels, start=1):
        name = f"panel_{index}"
        references.append({"type": kind, "id": target, "name": f"{index}:{name}"})
        layout.append({"type": kind, "panelIndex": str(index), "panelRefName": name,
                       "gridData": {"x": x, "y": y, "w": width, "h": height, "i": str(index)},
                       # Number tiles already show their own label.
                       "embeddableConfig": {"enhancements": {}, "hidePanelTitles": height <= TILE}})
    return {
        "type": "dashboard", "id": identifier, "typeMigrationVersion": "8.9.0",
        "attributes": {
            "title": title, "description": description, "version": 1,
            "timeRestore": True, "timeFrom": "now-24h", "timeTo": "now",
            "refreshInterval": {"pause": False, "value": 30000},
            "optionsJSON": json.dumps({"useMargins": True, "hidePanelTitles": False}),
            "panelsJSON": json.dumps(layout),
            "kibanaSavedObjectMeta": {"searchSourceJSON": json.dumps(
                {"query": {"language": "kuery", "query": ""}, "filter": []})},
        },
        "references": references,
    }


def saved_search(identifier, title, columns, query):
    return {
        "type": "search", "id": identifier, "typeMigrationVersion": "8.0.0",
        "attributes": {
            "title": title, "description": "", "columns": columns, "rowHeight": 1, "sort": [["@timestamp", "desc"]],
            "kibanaSavedObjectMeta": {"searchSourceJSON": json.dumps({
                "query": {"language": "kuery", "query": query}, "filter": [],
                "indexRefName": "kibanaSavedObjectMeta.searchSourceJSON.index"})},
        },
        "references": [{"type": "index-pattern", "id": DATA_VIEW,
                        "name": "kibanaSavedObjectMeta.searchSourceJSON.index"}],
    }


TILE = 6  # height of a number tile
GREEN, RED, BLUE, ORANGE = "#1b7f5c", "#c0392b", "#1f6feb", "#d97706"


def build():
    view = {"type": "index-pattern", "id": DATA_VIEW, "typeMigrationVersion": "8.0.0",
            "attributes": {"title": "logs-labsphere.*", "name": "LabSphere : tous les journaux",
                           "timeFieldName": "@timestamp"}, "references": []}
    activity = [
        number("ls-logins", "Connexions réussies", count("Connexions réussies"),
               LOGIN + ' and event.outcome : "success"', GREEN),
        number("ls-login-failures", "Connexions refusées", count("Connexions refusées"),
               LOGIN + ' and event.outcome : "failure"', RED),
        number("ls-active-users", "Utilisateurs actifs",
               metric("unique_count", "user.name", "Utilisateurs actifs"),
               f'({LOGIN} and event.outcome : "success") or {AUDIT}', BLUE),
        number("ls-changes", "Modifications métier", count("Modifications métier"), AUDIT, ORANGE),
        chart("ls-logins-time", "Connexions dans le temps", "bar_stacked", {
            "x": over_time(),
            "ok": count("Réussies", 'event.outcome : "success"'),
            "ko": count("Refusées", 'event.outcome : "failure"')}, LOGIN, (GREEN, RED)),
        chart("ls-top-users", "Modifications par utilisateur", "bar_horizontal_stacked", {
            "x": top("user.name", "Utilisateur"), "split": top("service.name", "Service", size=6),
            "value": count("Modifications")}, AUDIT, (), split="split"),
        chart("ls-actions", "Actions métier dans le temps", "bar_stacked", {
            "split": top("event.action", "Action", size=8), "x": over_time(),
            "value": count("Actions")}, AUDIT, (), split="split"),
        table("ls-user-summary", "Résumé par utilisateur", {
            "user": top("user.name", "Utilisateur", order_by="total", size=20),
            "total": count("Événements"),
            "ok": count("Connexions", LOGIN + ' and event.outcome : "success"'),
            "ko": count("Échecs", LOGIN + ' and event.outcome : "failure"'),
            "changes": count("Modifications", AUDIT),
            "last": latest("@timestamp", "Dernière activité", "date")},
            'event.dataset : ("labsphere.identity" or "labsphere.audit")',
            user=190, total=90, ok=90, ko=75, changes=105, last=190),
        saved_search("ls-journal", "Qui a fait quoi",
                     ["user.name", "event.action", "labsphere.entity_type", "labsphere.entity_id",
                      "service.name"], AUDIT),
    ]
    security = [
        number("ls-requests", "Requêtes reçues", count("Requêtes reçues"), GATEWAY, BLUE),
        number("ls-denied", "Accès refusés (401/403)", count("Accès refusés"),
               GATEWAY + " and http.response.status_code : (401 or 403)", RED),
        number("ls-injections", "Tentatives d'injection", count("Tentatives d'injection"),
               GATEWAY + " and labsphere.suspicion : *", ORANGE),
        number("ls-latency", "Temps de réponse p95 (ms)",
               metric("percentile", "labsphere.duration_ms", "Temps de réponse p95 (ms)", percentile=95), GATEWAY, GREEN),
        chart("ls-http-time", "Réponses HTTP dans le temps", "bar_stacked", {
            "x": over_time(),
            "ok": count("2xx / 3xx", "http.response.status_code < 400"),
            "denied": count("401 / 403", "http.response.status_code : (401 or 403)"),
            "client": count("Autres 4xx", "http.response.status_code >= 400 and http.response.status_code < 500"
                            " and not http.response.status_code : (401 or 403)"),
            "server": count("5xx", "http.response.status_code >= 500")},
            GATEWAY, (GREEN, ORANGE, BLUE, RED)),
        chart("ls-log-levels", "Avertissements et erreurs par service", "bar_horizontal_stacked", {
            "x": top("service.name", "Service"), "split": top("log.level", "Niveau", size=4),
            "value": count("Lignes")},
            'event.dataset : "labsphere.app" and log.level : ("WARN" or "ERROR")', (), split="split"),
        table("ls-denied-table", "Requêtes refusées ou suspectes", {
            "path": top("url.path", "Chemin", size=15),
            "value": count("Requêtes"),
            "status": latest("http.response.status_code", "Dernier code", "number"),
            "kind": latest("labsphere.suspicion", "Motif suspect"),
            "last": latest("@timestamp", "Dernière fois", "date")},
            GATEWAY + " and (http.response.status_code >= 400 or labsphere.suspicion : *)"),
        saved_search("ls-admin-journal", "Administration Keycloak et SSH",
                     ["event.dataset", "user.name", "event.action", "event.outcome",
                      "labsphere.entity_type", "user.target.name", "source.ip"],
                     'event.dataset : ("labsphere.identity_admin" or "labsphere.host")'),
    ]
    return [view, *activity, *security,
            dashboard("labsphere-activite", "LabSphere : activité des utilisateurs",
                      "Connexions Keycloak et journal d'audit des six services.", [
                          ("ls-logins", "lens", 0, 0, 12, 6), ("ls-login-failures", "lens", 12, 0, 12, 6),
                          ("ls-active-users", "lens", 24, 0, 12, 6), ("ls-changes", "lens", 36, 0, 12, 6),
                          ("ls-logins-time", "lens", 0, 6, 24, 12), ("ls-actions", "lens", 24, 6, 24, 12),
                          ("ls-top-users", "lens", 0, 18, 24, 13), ("ls-user-summary", "lens", 24, 18, 24, 13),
                          ("ls-journal", "search", 0, 31, 48, 15)]),
            dashboard("labsphere-securite", "LabSphere : sécurité et santé",
                      "Accès HTTP à la passerelle, erreurs des services, administration et SSH.", [
                          ("ls-requests", "lens", 0, 0, 12, 6), ("ls-denied", "lens", 12, 0, 12, 6),
                          ("ls-injections", "lens", 24, 0, 12, 6), ("ls-latency", "lens", 36, 0, 12, 6),
                          ("ls-http-time", "lens", 0, 6, 28, 13), ("ls-log-levels", "lens", 28, 6, 20, 13),
                          ("ls-denied-table", "lens", 0, 19, 48, 12),
                          ("ls-admin-journal", "search", 0, 31, 48, 14)])]
