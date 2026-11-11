#!/usr/bin/env python3
"""Exercise both services and a real broker in the disposable CI project."""

import argparse
import json
import os
import subprocess
import sys
import time
import uuid

import dev
from ci_persistence import check_ci_scope

sys.path.insert(0, str(dev.REPO / "infra" / "compose" / "rabbitmq"))
import provision_piece_used as topology


def wait_for(label, check, processes):
    until = time.monotonic() + 75
    while time.monotonic() < until:
        dev.require(all(p.poll() is None for p in processes), f"{label}: a service exited")
        try:
            if check():
                return
        except dev.LocalError:
            pass
        time.sleep(1)
    raise dev.LocalError(f"{label}: timed out")


def start(project, domain, port):
    pg = project.ports["LABSPHERE_LOCAL_POSTGRES_PORT"]
    keycloak = project.ports["LABSPHERE_LOCAL_KEYCLOAK_PORT"]
    prefix = domain.upper()
    env = {**os.environ,
           "PORT": str(port), "SERVER_ADDRESS": "127.0.0.1",
           f"{prefix}_DB_URL": f"jdbc:postgresql://127.0.0.1:{pg}/cac?currentSchema={domain}",
           f"{prefix}_SECRETS_DIR": str(project.secret_dir) + "/",
           "OIDC_ISSUER_URI": f"http://127.0.0.1:{keycloak}/realms/cac",
           "OIDC_JWK_SET_URI": f"http://127.0.0.1:{keycloak}/realms/cac/protocol/openid-connect/certs",
           "PIECE_USED_DELIVERY_ENABLED": "true", "RABBITMQ_HOST": "127.0.0.1",
           "RABBITMQ_PORT": project.ports["LABSPHERE_LOCAL_AMQP_PORT"]}
    jar = project.repo / "backend" / f"{domain}-service" / "target" / f"{domain}-service-0.1.0-SNAPSHOT.jar"
    dev.require(jar.is_file(), f"Missing {domain} test JAR")
    return subprocess.Popen(["java", "-jar", str(jar)], env=env, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL)


def scenario(project, management, credential, processes):
    def sql(query):
        return project.sql("cac", query)

    product = int(sql("""
        INSERT INTO stock.produits_stock(reference,nom,type,stock_min,stock_actuel,search_text)
        VALUES ('CI-PIECE-USED','CI fixture','PIECE_DETACHEE',2,5,'ci fixture') RETURNING id
        """).splitlines()[0])
    sql(f"""
        INSERT INTO stock.lots_stock(produit_id,numero_lot,date_reception,quantite_initiale,quantite_disponible)
        VALUES ({product},'CI-LOT',current_date,5,5)
        """)

    def add_event(quantity):
        event_id = str(uuid.uuid4())
        payload = json.dumps({"id": event_id, "schemaVersion": 1, "producer": "maintenance-service",
                              "actor": "ci-fixture", "interventionId": 1,
                              "productId": product, "quantity": quantity})
        sql(f"""
            INSERT INTO maintenance.outbox_events(id,aggregate_type,aggregate_id,event_type,payload)
            VALUES ('{event_id}','Intervention',1,'PieceUsed.v1','{payload}'::jsonb)
            """)
        return event_id

    def published(event_id):
        return sql(f"SELECT published_at IS NOT NULL FROM maintenance.outbox_events WHERE id='{event_id}'") == "t"

    def inbox(event_id):
        return sql(f"SELECT count(*) FROM stock.evenements_traites WHERE event_id='{event_id}'")

    def queue_count(queue):
        return dev.http_json(management, f"/api/queues/{topology.VHOST}/{queue}", credential).get("messages", 0)

    event = add_event(4)
    wait_for("confirmed delivery and stock inbox", lambda: published(event) and inbox(event) == "1", processes)
    sql(f"UPDATE maintenance.outbox_events SET published_at=NULL WHERE id='{event}'")
    wait_for("confirmed duplicate delivery", lambda: published(event), processes)
    rejected = add_event(9)
    wait_for("unusable event routed to dead-letter queue",
             lambda: published(rejected) and queue_count(topology.DEAD_QUEUE) == 1, processes)
    dev.require(inbox(rejected) == "0", "Rejected event wrote an inbox record")
    dev.require(sql(f"SELECT stock_actuel FROM stock.produits_stock WHERE id={product}") == "1.000",
                "Stock was not deducted exactly once")
    dev.require(sql(f"SELECT count(*) FROM stock.mouvements_stock WHERE produit_id={product}") == "1",
                "Duplicate part-use event wrote an extra movement")
    dev.require(sql(f"SELECT count(*) FROM stock.outbox_events WHERE aggregate_id={product} "
                    "AND event_type='StockSousSeuil.v1'") == "1", "Low-stock record missing or duplicated")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    args = parser.parse_args()
    processes = []
    try:
        check_ci_scope(args.project)
        project = dev.Project(args.project)
        project.select_docker()
        project.check_marker()
        project.check_owned_resources()
        project.check_config()
        management = int(project.ports["LABSPHERE_LOCAL_RABBITMQ_PORT"])
        password = (project.secret_dir / "rabbitmq_admin_password").read_text().strip()
        topology.provision(topology.broker(management, password), project.secret_dir, 0o600)
        for domain, port in (("stock", 18885), ("maintenance", 18883)):
            processes.append(start(project, domain, port))
            wait_for(f"{domain} readiness",
                     lambda: dev.http_json(port, "/actuator/health/readiness")["status"] == "UP", processes)
        scenario(project, management, "labsphere_admin:" + password, processes)
        print("PIECE_USED_BROKER_FLOW_PASSED: confirmed, applied once, threshold recorded, dead-letter verified")
        return 0
    except (dev.LocalError, OSError, ValueError, KeyError, RuntimeError) as error:
        print(str(error) if type(error) in (dev.LocalError, RuntimeError) else "Piece-use broker check failed",
              file=sys.stderr)
        return 1
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


if __name__ == "__main__":
    raise SystemExit(main())
