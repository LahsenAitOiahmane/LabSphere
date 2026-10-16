"""Offline regressions for installed systemd sandbox/configuration boundaries."""

import configparser
from pathlib import Path, PurePosixPath
import shlex
import unittest


ROOT = Path(__file__).resolve().parent


class ServiceConfigurationTest(unittest.TestCase):
    def setUp(self):
        unit = configparser.ConfigParser(interpolation=None)
        unit.read(ROOT / "labsphere-delivery.service", encoding="utf-8")
        self.service = unit["Service"]

    def test_docker_and_buildx_state_stay_inside_the_only_writable_directory(self):
        environment = dict(item.split("=", 1) for item in shlex.split(self.service["Environment"]))
        expected = {
            "DOCKER_CONFIG": "/srv/labsphere/delivery/docker-config",
            "BUILDX_CONFIG": "/srv/labsphere/delivery/docker-config/buildx",
        }
        self.assertEqual(environment, expected)
        writable = PurePosixPath(self.service["ReadWritePaths"])
        for value in environment.values():
            self.assertTrue(PurePosixPath(value).is_relative_to(writable))
            self.assertNotIn("/root", value)

    def test_fix_does_not_weaken_sandbox_or_change_installed_entrypoint(self):
        self.assertEqual(self.service["ProtectHome"], "true")
        self.assertEqual(self.service["ProtectSystem"], "strict")
        self.assertEqual(self.service["ReadWritePaths"], "/srv/labsphere/delivery")
        self.assertEqual(self.service["NoNewPrivileges"], "true")
        self.assertEqual(self.service["UMask"], "0077")
        self.assertEqual(self.service["ReadOnlyPaths"], "/etc/labsphere-delivery")
        self.assertEqual(self.service["ExecStart"], "/usr/bin/python3 -B /opt/labsphere-delivery/delivery.py")

    def test_installer_provisions_the_same_private_paths_and_rejects_symlinks(self):
        installer = (ROOT / "install.sh").read_text(encoding="utf-8")
        for name, path in (
            ("DOCKER_CONFIG", "/srv/labsphere/delivery/docker-config"),
            ("BUILDX_CONFIG", "/srv/labsphere/delivery/docker-config/buildx"),
        ):
            self.assertIn("export " + name + "=" + path, installer)
        self.assertIn('[[ ! -L $target ]]', installer)
        self.assertIn('[[ -d $target && $(stat -c', installer)
        self.assertIn('install -d -o root -g root -m 0700 "$target"', installer)
        self.assertIn('ensure_private_dir "$directory"', installer)
        self.assertIn('case "$service_state" in', installer)
        self.assertIn('inactive|failed|unknown) ;;', installer)


if __name__ == "__main__":
    unittest.main()
