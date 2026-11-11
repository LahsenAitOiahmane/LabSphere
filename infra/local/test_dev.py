"""Local bootstrap safety tests. All filesystem writes use disposable fixtures."""

import contextlib
import io
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import dev
import ci_persistence


class LocalDevTests(unittest.TestCase):
    def setUp(self):
        self.fixture = tempfile.TemporaryDirectory(prefix="labsphere-bootstrap-test-")
        self.addCleanup(self.fixture.cleanup)
        self.repo = Path(self.fixture.name)
        (self.repo / "infra" / "local").mkdir(parents=True)
        if os.name == "nt":
            # Avoid altering temporary fixture ACLs. A separate real init exercises
            # the Windows ACL path; CI exercises POSIX permissions without mocking.
            privacy = patch.object(dev, "protect_path")
            privacy.start()
            self.addCleanup(privacy.stop)

    def project(self, suffix=""):
        return dev.Project("labsphere-local" + suffix, self.repo)

    def test_project_namespace_rejects_vm_and_arbitrary_names(self):
        for name in ("labsphere-dev", "main", "../labsphere-local", "labsphere-local/evil",
                     "labsphere-local-", "labsphere-local-A", "labsphere-local" + "x" * 80):
            with self.subTest(name=name), self.assertRaises(dev.LocalError):
                dev.validate_project(name)
        self.assertEqual(dev.validate_project("labsphere-local-ci-123-1"), "labsphere-local-ci-123-1")

    def test_credentials_are_random_valid_unique_and_not_printed(self):
        project = self.project()
        capture = io.StringIO()
        with contextlib.redirect_stdout(capture):
            project.initialize()
        values = [path.read_bytes() for path in project.secret_dir.iterdir()]
        self.assertEqual(len(values), len(dev.SECRET_NAMES + dev.APP_AMQP_SECRETS))
        self.assertEqual(len(set(values)), len(values))
        for value in values:
            self.assertRegex(value, rb"^[0-9a-f]{64}\n$")
            self.assertNotIn(value.decode().strip(), capture.getvalue())

    def test_reinitialization_preserves_existing_credentials(self):
        project = self.project()
        project.initialize()
        before = {p.name: p.read_bytes() for p in project.secret_dir.iterdir()}
        project.initialize()
        self.assertEqual(before, {p.name: p.read_bytes() for p in project.secret_dir.iterdir()})

    def test_projects_do_not_share_credentials_or_state(self):
        one, two = self.project("-one"), self.project("-two")
        one.initialize()
        two.initialize()
        self.assertNotEqual(one.secret_dir, two.secret_dir)
        self.assertNotEqual((one.secret_dir / dev.SECRET_NAMES[0]).read_bytes(),
                            (two.secret_dir / dev.SECRET_NAMES[0]).read_bytes())

    @unittest.skipIf(os.name == "nt", "POSIX modes; Windows real init uses explicit DACLs")
    def test_directory_is_private_but_container_secret_file_is_readable(self):
        project = self.project()
        project.initialize()
        self.assertEqual(stat.S_IMODE(project.secret_dir.stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE(project.runtime.stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE((project.secret_dir / dev.SECRET_NAMES[0]).stat().st_mode), 0o444)

    def test_invalid_existing_secret_is_not_overwritten(self):
        project = self.project()
        project.initialize()
        path = project.secret_dir / dev.SECRET_NAMES[0]
        path.chmod(0o600)
        path.write_text("invalid-fixture", encoding="ascii")
        with self.assertRaisesRegex(dev.LocalError, "refusing overwrite"):
            project.initialize()
        self.assertEqual(path.read_text(), "invalid-fixture")

    def test_unknown_secret_file_is_preserved_and_refused(self):
        project = self.project()
        project.initialize()
        unknown = project.secret_dir / "unrelated-fixture"
        unknown.write_text("do not remove")
        with self.assertRaisesRegex(dev.LocalError, "Unexpected files"):
            project.initialize()
        self.assertEqual(unknown.read_text(), "do not remove")

    def test_marker_cannot_select_another_project(self):
        project = self.project()
        project.initialize()
        (project.runtime / "project.json").write_text(json.dumps({"version": 1, "project": "labsphere-dev"}))
        with self.assertRaisesRegex(dev.LocalError, "marker"):
            project.check_marker()

    @unittest.skipIf(os.name == "nt", "Creating symlinks requires extra Windows privilege")
    def test_runtime_symlink_is_refused_without_touching_target(self):
        outside = self.repo / "untouched"
        outside.mkdir()
        (self.repo / ".labsphere-local").symlink_to(outside, target_is_directory=True)
        with self.assertRaisesRegex(dev.LocalError, "symlink"):
            self.project().initialize()
        self.assertEqual(list(outside.iterdir()), [])

    @unittest.skipIf(os.name == "nt", "POSIX link fixture")
    def test_secret_hardlink_is_refused(self):
        project = self.project()
        project.initialize()
        os.link(project.secret_dir / dev.SECRET_NAMES[0], self.repo / "fixture-link")
        with self.assertRaisesRegex(dev.LocalError, "unlinked"):
            project.initialize()

    def test_port_overrides_are_numeric_unique_and_allowlisted(self):
        path = self.repo / "ports.env"
        path.write_text("LABSPHERE_LOCAL_POSTGRES_PORT=25432\n")
        self.assertEqual(dev.read_ports(path, {})["LABSPHERE_LOCAL_POSTGRES_PORT"], "25432")
        for text in ("POSTGRES_PASSWORD=not-accepted", "COMPOSE_FILE=evil", "missing-equals",
                     "LABSPHERE_LOCAL_POSTGRES_PORT=22", "LABSPHERE_LOCAL_POSTGRES_PORT=hello",
                     "LABSPHERE_LOCAL_POSTGRES_PORT=16379", "LABSPHERE_LOCAL_POSTGRES_PORT=65536"):
            path.write_text(text)
            with self.subTest(text=text), self.assertRaises(dev.LocalError):
                dev.read_ports(path, {})

    def test_remote_docker_host_is_refused_before_any_command(self):
        project = self.project()
        project.docker = "docker"
        with patch.dict(os.environ, {"DOCKER_HOST": "ssh://vm.example"}), patch.object(dev, "run") as command:
            with self.assertRaisesRegex(dev.LocalError, "DOCKER_HOST"):
                project.select_docker()
            command.assert_not_called()

    def test_remote_context_is_refused(self):
        project = self.project()
        project.docker = "docker"
        results = [subprocess.CompletedProcess([], 0, "remote-context\n", ""),
                   subprocess.CompletedProcess([], 0, json.dumps([{"Endpoints": {"docker": {"Host": "tcp://vm:2376"}}}]), "")]
        with patch.dict(os.environ, {"DOCKER_HOST": ""}), patch.object(dev, "run", side_effect=results):
            with self.assertRaisesRegex(dev.LocalError, "Remote Docker context"):
                project.select_docker()

    def test_compose_command_is_pinned_and_ambient_compose_settings_removed(self):
        project = self.project()
        project.context, project.docker = "desktop-linux", "docker"
        with patch.dict(os.environ, {"COMPOSE_FILE": "evil.yaml", "COMPOSE_PROJECT_NAME": "labsphere-dev"}):
            with patch.object(dev, "run", return_value=subprocess.CompletedProcess([], 0, "", "")) as command:
                project.compose("down")
                argv = command.call_args.args[0]
                env = command.call_args.kwargs["env"]
        self.assertIn("labsphere-local", argv)
        self.assertIn(str(project.local / "compose.yaml"), argv)
        self.assertIn("--env-file", argv)
        self.assertNotIn("--volumes", argv)
        self.assertNotIn("-v", argv)
        self.assertNotIn("COMPOSE_FILE", env)
        self.assertNotIn("COMPOSE_PROJECT_NAME", env)
        self.assertEqual(env["LABSPHERE_LOCAL_SECRETS_DIR"], str(project.secret_dir.resolve()))

    def test_unowned_existing_project_resource_is_refused(self):
        project = self.project()
        project.initialize()
        results = [subprocess.CompletedProcess([], 0, "fixture-container\n", ""),
                   subprocess.CompletedProcess([], 0, "{}", "")]
        with patch.object(project, "docker_call", side_effect=results):
            with self.assertRaisesRegex(dev.LocalError, "not helper-owned"):
                project.check_owned_resources()

    def test_compose_ps_array_and_ndjson_supported(self):
        self.assertEqual(len(dev.decode_objects('[{"Service":"one"},{"Service":"two"}]')), 2)
        self.assertEqual(len(dev.decode_objects('{"Service":"one"}\n{"Service":"two"}')), 2)
        self.assertEqual(dev.decode_objects(""), [])

    def config_model(self, project):
        return {
            "name": project.name,
            "services": {name: {"image": "fixture@sha256:fixed", "labels": dev.LABELS.copy(),
                                "ports": [{"host_ip": "127.0.0.1", "target": 1234, "published": "1234"}]}
                         for name in dev.SERVICES},
            "secrets": {name: {"file": str(project.secret_dir / name)} for name in dev.SECRET_NAMES},
            "volumes": {"database": {"name": project.name + "_database"}},
            "networks": {"local": {"name": project.name + "_local"}},
        }

    def test_normalized_config_is_checked_before_startup(self):
        project = self.project()
        model = self.config_model(project)
        with patch.object(project, "compose", return_value=subprocess.CompletedProcess([], 0, json.dumps(model), "")):
            self.assertEqual(project.check_config()["name"], project.name)

    @unittest.skipIf(os.name == "nt", "Creating symlinks requires extra Windows privilege")
    def test_config_cannot_follow_secret_symlink_outside_project(self):
        project = self.project()
        project.secret_dir.mkdir(parents=True)
        target = self.repo / "outside-fixture"
        target.write_text("not-a-credential")
        (project.secret_dir / dev.SECRET_NAMES[0]).symlink_to(target)
        model = self.config_model(project)
        with patch.object(project, "compose", return_value=subprocess.CompletedProcess([], 0, json.dumps(model), "")):
            with self.assertRaisesRegex(dev.LocalError, "symlink"):
                project.check_config()

    def test_persistence_probe_is_not_a_general_developer_database_write(self):
        for project, enabled in (("labsphere-local", "true"), ("labsphere-dev", "true"),
                                 ("labsphere-local-ci-123-1", "false")):
            with self.subTest(project=project, enabled=enabled), patch.dict(os.environ, {"GITHUB_ACTIONS": enabled}):
                with self.assertRaisesRegex(dev.LocalError, "restricted"):
                    ci_persistence.check_ci_scope(project)
        with patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
            ci_persistence.check_ci_scope("labsphere-local-ci-123-1")

    def test_public_ports_remote_secrets_external_resources_and_unsafe_binds_refused(self):
        project = self.project()
        for mutation in ("port", "secret", "volume", "network", "bind", "privileged", "name"):
            model = self.config_model(project)
            if mutation == "port":
                model["services"]["postgres"]["ports"][0]["host_ip"] = "0.0.0.0"
            elif mutation == "secret":
                model["secrets"][dev.SECRET_NAMES[0]]["file"] = "/srv/labsphere/config/secrets/password"
            elif mutation in ("volume", "network"):
                model[mutation + "s"]["database" if mutation == "volume" else "local"]["external"] = True
            elif mutation == "bind":
                model["services"]["postgres"]["volumes"] = [{"type": "bind", "source": "/", "read_only": False}]
            elif mutation == "privileged":
                model["services"]["postgres"]["privileged"] = True
            else:
                model["name"] = "labsphere-dev"
            with self.subTest(mutation=mutation), patch.object(
                project, "compose", return_value=subprocess.CompletedProcess([], 0, json.dumps(model), "")
            ), self.assertRaises(dev.LocalError):
                project.check_config()

    def test_failed_subprocess_does_not_echo_sensitive_output(self):
        result = subprocess.CompletedProcess([], 1, "synthetic-sensitive-fixture", "synthetic-sensitive-fixture")
        with patch.object(subprocess, "run", return_value=result):
            with self.assertRaises(dev.LocalError) as failure:
                dev.run(["fake-tool"])
        self.assertNotIn("synthetic-sensitive-fixture", str(failure.exception))

    def test_redirect_is_refused_even_for_authenticated_request(self):
        with self.assertRaisesRegex(dev.LocalError, "redirect"):
            dev.NoRedirect().redirect_request(None, None, 302, "", {}, "http://not-local/")

    def test_dependency_images_match_operator_pins_without_modifying_operator_stack(self):
        operator = (dev.REPO / "infra/compose/compose.yaml").read_text()
        local = (dev.LOCAL / "compose.yaml").read_text()
        image_pattern = r"^\s+image:\s*(\S+)\s*$"
        self.assertEqual(sorted(re.findall(image_pattern, operator, re.MULTILINE)),
                         sorted(re.findall(image_pattern, local, re.MULTILINE)))
        self.assertNotIn("/srv/labsphere", local)
        self.assertNotIn("container_name:", local)


if __name__ == "__main__":
    unittest.main()
