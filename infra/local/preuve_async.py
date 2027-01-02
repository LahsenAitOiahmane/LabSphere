"""Preuve asynchrone : une panne consomme 2 pièces pendant que stock-service est arrêté."""
import datetime, json, subprocess, sys, time, uuid
sys.path.insert(0, "infra/local")
from dev import LocalError, Project, require
from equipment_demo import Identity
import gateway_proof as proof

NAME = "labsphere-local-uca"
STOCK = NAME + "-apps-stock-service-1"
QUEUE = "labsphere.stock.piece-used.v1"


def docker(*args):
    done = subprocess.run(["docker", *args], capture_output=True, text=True)
    require(done.returncode == 0, "docker " + args[0] + " : " + done.stderr.strip()[:200])
    return done.stdout


def waiting():
    rows = docker("exec", NAME + "-rabbitmq-1", "rabbitmqctl", "-q", "list_queues",
                  "-p", "labsphere", "name", "messages")
    return next(int(r.split()[1]) for r in rows.splitlines() if r.split()[:1] == [QUEUE])


def wait(label, test, seconds=120):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if test():
            return
        time.sleep(2)
    raise LocalError("Délai dépassé : " + label)


def main():
    project = Project(NAME)
    project.check_marker()
    identity = Identity(project)
    proof.ensure_proof_client(identity, json.loads(
        (project.repo / "infra/compose/keycloak/cac-realm.json").read_text()))
    user = "demo-equipment-director"
    password = (project.runtime / "equipment-demo" / (user + "_password")).read_text().strip()
    gateway, tag = proof.Gateway(), uuid.uuid4().hex[:6].upper()

    def call(method, path, body=None, item=None, retry=False):
        headers = {"If-Match": '"%d"' % item["version"]} if item else {"Idempotency-Key": str(uuid.uuid4())}
        token = proof.user_token(identity.base, user, password)
        status, data = gateway.call(method, "/api/v1/" + path, token, body, headers)
        if retry and status >= 500:
            return None
        require(status in (200, 201), f"{method} {path} : HTTP {status}")
        return data

    for kind, code in (("poles", "PROOF"), ("types", "PRF")):
        token = proof.user_token(identity.base, user, password)
        gateway.call("POST", "/api/v1/equipment-references/" + kind, token, {"code": code, "name": "Gateway proof"})
    device = call("POST", "equipments", {"name": "Preuve async " + tag, "pole": "PROOF", "type": "PRF",
                                         "status": "FONCTIONNEL"})
    product = call("POST", "stock-products", {"reference": "ASYNC-" + tag, "name": "Pompe " + tag,
                                              "type": "PIECE_DETACHEE", "minimumStock": "1"})
    path = "stock-products/%d" % product["id"]
    call("POST", path + "/receipts", {"lotNumber": "L-" + tag, "quantity": "5",
                                      "receivedOn": (datetime.date.today() - datetime.timedelta(1)).isoformat()})
    print("1. Stock de départ :", call("GET", path)["currentStock"])
    panne = call("POST", "interventions", {"equipmentId": device["id"], "type": "CORRECTIVE",
                                           "description": "Preuve async " + tag})
    step = "interventions/%d/" % panne["id"]
    panne = call("POST", step + "assignment", {"technician": user}, panne)
    panne = call("POST", step + "start", None, panne)
    docker("stop", STOCK)
    print("2. stock-service est ARRÊTÉ")
    try:
        panne = call("POST", step + "resolution", {"actionTaken": "Pompe remplacée", "parts": [
            {"productId": product["id"], "quantity": 2}]}, panne)
        print("3. Réparation enregistrée quand même :", panne["status"])
        wait("message en file", lambda: waiting() >= 1, 60)
        print("4. Messages en attente dans RabbitMQ :", waiting())
    finally:
        docker("start", STOCK)
    print("5. stock-service est redémarré")

    def consumed():
        data = call("GET", path, retry=True)
        return data is not None and float(data["currentStock"]) == 3
    wait("stock mis à jour", consumed)
    print("6. Stock final :", call("GET", path)["currentStock"], "| messages en attente :", waiting())
    print("PREUVE_ASYNCHRONE_REUSSIE")


if __name__ == "__main__":
    try:
        main()
    except (LocalError, OSError, ValueError, KeyError) as error:
        raise SystemExit("ECHEC : " + str(error))
