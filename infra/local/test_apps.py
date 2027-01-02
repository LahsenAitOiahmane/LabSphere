"""One container per microservice: isolation rules checked on the resolved Compose model."""

import contextlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import apps
import dev

DOMAINS = ("equipment", "maintenance", "calibration", "stock", "document", "notification")
BROKER_USERS = {"maintenance", "calibration", "stock", "notification"}
# caller -> services it may call over REST; see docs/communication-microservices.md
REST_CALLS = {
    "api-gateway": {f"{domain}-service" for domain in DOMAINS},
    "maintenance-service": {"equipment-service"},
    "calibration-service": {"equipment-service", "document-service"},
    "document-service": {"equipment-service"},
    "equipment-service": set(), "stock-service": set(), "notification-service": set(),
}


@unittest.skipUnless(shutil.which("docker"), "Docker CLI with Compose is required")
class AppsComposeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        env = {**os.environ, "LABSPHERE_LOCAL_PROJECT": "labsphere-local-test",
               "LABSPHERE_LOCAL_SECRETS_DIR": "/fixture/secrets",
               "LABSPHERE_LOCAL_DOCUMENTS_DIR": "/fixture/documents"}
        result = subprocess.run(
            ["docker", "compose", "-f", str(dev.LOCAL / "compose.apps.yaml"), "config", "--format", "json"],
            env=env, capture_output=True, text=True, check=True)
        cls.model = json.loads(result.stdout)
        cls.services = cls.model["services"]

    def test_each_service_has_its_own_container_and_image(self):
        self.assertEqual(set(self.services), set(apps.SERVICES))
        for name, service in self.services.items():
            self.assertEqual(service["build"]["args"], {"MODULE": name})
            self.assertEqual(service["image"], f"labsphere/{name}:local")
        self.assertEqual(len({s["environment"]["PORT"] for s in self.services.values()}), 7)

    def test_only_the_gateway_is_published_and_only_on_loopback(self):
        published = {name: service["ports"] for name, service in self.services.items() if service.get("ports")}
        self.assertEqual(set(published), {"api-gateway"})
        self.assertEqual([p["host_ip"] for p in published["api-gateway"]], ["127.0.0.1"])

    def test_each_service_receives_only_its_own_credentials(self):
        self.assertFalse(self.services["api-gateway"].get("secrets"))
        for domain in DOMAINS:
            expected = {f"{domain}_db_password"}
            if domain in BROKER_USERS:
                expected.add(f"{domain}_rabbitmq_password")
            service = self.services[f"{domain}-service"]
            self.assertEqual({s["source"] for s in service["secrets"]}, expected)
            self.assertIn(f"currentSchema={domain}", service["environment"][f"{domain.upper()}_DB_URL"])
            self.assertEqual("RABBITMQ_HOST" in service["environment"], domain in BROKER_USERS)

    def test_rest_targets_match_the_documented_calls_and_ports(self):
        for name, service in self.services.items():
            targets = set()
            for key, value in service["environment"].items():
                if key.endswith("_SERVICE_URL"):
                    host, port = re.fullmatch(r"http://([a-z-]+):(\d+)", value).groups()
                    self.assertEqual(port, self.services[host]["environment"]["PORT"])
                    targets.add(host)
            self.assertEqual(targets, REST_CALLS[name], name)

    def test_containers_are_hardened_and_checked(self):
        for name, service in self.services.items():
            with self.subTest(name=name):
                self.assertTrue(service["read_only"])
                self.assertEqual(service["user"], "10001:10001")
                self.assertEqual(service["cap_drop"], ["ALL"])
                self.assertIn("no-new-privileges:true", service["security_opt"])
                self.assertIn("/actuator/health/readiness", service["healthcheck"]["test"][-1])
                self.assertFalse(service.get("privileged"))
                for key, value in dev.LABELS.items():
                    self.assertEqual(service["labels"][key], value)


    def test_siem_log_option_only_adds_one_private_log_folder_per_service(self):
        env = {**os.environ, "LABSPHERE_LOCAL_PROJECT": "labsphere-local-test",
               "LABSPHERE_LOCAL_SECRETS_DIR": "/fixture/secrets",
               "LABSPHERE_LOCAL_DOCUMENTS_DIR": "/fixture/documents",
               "LABSPHERE_LOCAL_LOGS_DIR": "/fixture/logs"}
        result = subprocess.run(
            ["docker", "compose", "-f", str(dev.LOCAL / "compose.apps.yaml"),
             "-f", str(dev.LOCAL / "compose.siem-logs.yaml"), "config", "--format", "json"],
            env=env, capture_output=True, text=True, check=True)
        services = json.loads(result.stdout)["services"]
        self.assertEqual(set(services), set(apps.SERVICES))
        for name, service in services.items():
            with self.subTest(name=name):
                mounts = [v for v in service["volumes"] if v["target"] == "/logs"]
                self.assertEqual(len(mounts), 1)
                self.assertTrue(mounts[0]["source"].replace("\\", "/").endswith("/fixture/logs/" + name))
                self.assertTrue(service["environment"]["SERVER_TOMCAT_ACCESSLOG_PATTERN"].startswith(
                    '{"service":"$${spring.application.name}"'))
                for key, value in self.services[name].items():
                    if key not in ("environment", "volumes"):
                        self.assertEqual(service[key], value, key)
                self.assertLessEqual(self.services[name]["environment"].items(), service["environment"].items())


class AppsHelperTest(unittest.TestCase):
    def test_image_recipe_compiles_only_the_selected_service(self):
        recipe = (dev.REPO / "backend/Dockerfile").read_text(encoding="utf-8")
        self.assertIn('-pl "backend/${MODULE}" -am package', recipe)
        self.assertNotIn("COPY --chown=10001:10001 backend/ ", recipe)
        modules = re.findall(r"<module>(.+?)</module>", (dev.REPO / "pom.xml").read_text(encoding="utf-8"))
        for module in modules:
            self.assertRegex(recipe, rf"COPY --chown=10001:10001 {re.escape(module)}/")

    def test_apps_use_a_separate_compose_project_on_the_dependency_network(self):
        with tempfile.TemporaryDirectory() as directory:
            project = dev.Project("labsphere-local-test", Path(directory))
            helper = apps.Apps(project)
            self.assertEqual(helper.name, "labsphere-local-test-apps")
            self.assertEqual(helper.environment()["LABSPHERE_LOCAL_PROJECT"], "labsphere-local-test")

    def test_missing_dependencies_give_an_actionable_error(self):
        with tempfile.TemporaryDirectory() as directory:
            project = dev.Project("labsphere-local-test", Path(directory))
            errors = io.StringIO()
            with patch.object(apps.dev, "Project", return_value=project), \
                    contextlib.redirect_stderr(errors):
                self.assertEqual(apps.main(["status"]), 1)
            self.assertIn("start the dependencies first", errors.getvalue())


if __name__ == "__main__":
    unittest.main()
