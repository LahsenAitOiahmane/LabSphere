#!/usr/bin/env python3
"""Safety tests using disposable fixtures only; no Docker or live database calls."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('backup', Path(__file__).with_name('postgres-backup.py'))
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


class BackupSafetyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='labsphere-backup-unit-')
        self.root = Path(self.temp.name)
        self.root_patch = patch.object(backup, 'ROOT', self.root)
        self.root_patch.start()

    def tearDown(self):
        self.root_patch.stop()
        self.temp.cleanup()

    def fixture(self, index=1, verified=True):
        directory = self.root / f'20261015T000000Z-{index:08x}'
        directory.mkdir(mode=0o700)
        for name in backup.ARCHIVES:
            (directory / name).write_bytes(b'synthetic test fixture, not a backup')
        (directory / 'manifest.json').write_text(json.dumps({
            'format': 1, 'databases': list(backup.DATABASES), 'image_id': 'sha256:' + 'a' * 64}))
        (directory / 'checksums.json').write_text(json.dumps({
            name: hashlib.sha256((directory / name).read_bytes()).hexdigest()
            for name in backup.ARCHIVES + ('manifest.json',)}))
        if verified:
            (directory / 'verified.json').write_text('{"status":"passed"}')
        return directory

    def test_valid_manifest(self):
        self.assertEqual(backup.validate_set(self.fixture())['format'], 1)

    def test_corrupt_archive_rejected(self):
        directory = self.fixture()
        (directory / 'cac.dump').write_bytes(b'corruption')
        with self.assertRaises(RuntimeError):
            backup.validate_set(directory)

    def test_symlink_archive_rejected(self):
        directory = self.fixture()
        (directory / 'cac.dump').unlink()
        (directory / 'cac.dump').symlink_to(directory / 'keycloak.dump')
        with self.assertRaises(RuntimeError):
            backup.validate_set(directory)

    def test_broad_directory_permissions_rejected(self):
        directory = self.fixture()
        directory.chmod(0o755)
        with self.assertRaises(RuntimeError):
            backup.validate_set(directory)

    def test_path_outside_root_rejected(self):
        with self.assertRaises(RuntimeError):
            backup.validate_set(self.root.parent)

    def test_retains_seven_newest_verified_sets(self):
        sets = [self.fixture(i) for i in range(1, 10)]
        with contextlib.redirect_stdout(io.StringIO()):
            backup.prune()
        self.assertEqual([p.exists() for p in sets], [False, False] + [True] * 7)

    def test_unknown_files_and_unverified_sets_are_preserved(self):
        oldest = self.fixture(1)
        (oldest / 'operator-note.txt').write_text('preserve me')
        unverified = self.fixture(0, verified=False)
        for index in range(2, 10):
            self.fixture(index)
        with contextlib.redirect_stdout(io.StringIO()):
            backup.prune()
        self.assertTrue((oldest / 'operator-note.txt').is_file())
        self.assertTrue(unverified.is_dir())


if __name__ == '__main__':
    unittest.main()
