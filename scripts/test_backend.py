"""Synthetic, unprivileged fixtures only. No configuration entry points."""
import io
from hashlib import sha256
import os
from pathlib import Path
import stat
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace

import managed_config as config
import verify_deb as deb


class ConfigurationTests(unittest.TestCase):
    def test_model(self):
        for model in ["PHN16-73", "Predator\tPHN16-73\n", "A\u2003PHN16-73"]:
            self.assertTrue(config.reviewed_model(model))
        for model in ["OTHER", "", "PHN16-73-OTHER", "OTHER-PHN16-73", "A\x1cPHN16-73"]:
            self.assertFalse(config.reviewed_model(model))

    def test_permissions(self):
        for uid, mode, allowed in [(0, 0o755, True), (0, 0o775, False), (1, 0o755, False)]:
            info = SimpleNamespace(st_uid=uid, st_mode=stat.S_IFDIR | mode)
            self.assertEqual(config.protected(info, stat.S_ISDIR), allowed)
        link = SimpleNamespace(st_uid=0, st_mode=stat.S_IFLNK | 0o755)
        self.assertFalse(config.protected(link, stat.S_ISDIR))

    def test_helper_policy_guard(self):
        for mode, uid in [(stat.S_IFREG | 0o775, 0), (stat.S_IFREG | 0o755, 1),
                          (stat.S_IFLNK | 0o755, 0)]:
            info = SimpleNamespace(st_uid=uid, st_mode=mode, st_nlink=1)
            with patch.object(config, "existing", side_effect=[None, info]):
                with self.assertRaises(PermissionError):
                    config.check_helper()
        with patch.object(config, "existing", return_value=object()):
            with self.assertRaises(FileExistsError):
                config.check_helper()

    def test_rollback(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(config, "check_parents"):
            options, modules = Path(tmp) / "options", Path(tmp) / "modules"
            files = dict(zip((options, modules), config.BOOT.values()))
            with patch.object(config, "protected", side_effect=lambda m, kind: kind(m.st_mode)), \
                    patch.object(os, "fsync", side_effect=[None, None, OSError("directory sync"), None]):
                with self.assertRaises(OSError):
                    config.publish(files)
            self.assertFalse(options.exists() or modules.exists())
            modules.write_bytes(b"admin")
            with self.assertRaises(FileExistsError):
                config.publish(files)
            self.assertEqual(modules.read_bytes(), b"admin")
            self.assertFalse(options.exists())

    def test_legacy_removal(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(config, "check_parents") as parents:
            rule = Path(tmp) / "rule"
            parents.side_effect = PermissionError("inaccessible")
            with self.assertRaises(PermissionError):
                config.remove_matching(rule, config.LEGACY)
            parents.side_effect = None
            with patch.object(config, "protected", side_effect=lambda m, kind: kind(m.st_mode)):
                rule.symlink_to("missing")
                with self.assertRaises(PermissionError):
                    config.remove_matching(rule, config.LEGACY)
                self.assertTrue(rule.is_symlink())
                rule.unlink()
                rule.write_bytes(b"admin")
                with self.assertRaises(PermissionError):
                    config.remove_matching(rule, config.LEGACY)
                self.assertEqual(rule.read_bytes(), b"admin")
                rule.write_bytes(config.LEGACY)
                rule.chmod(0o644)
                config.remove_matching(rule, config.LEGACY)
                self.assertFalse(rule.exists())

    def test_legacy_rule_removal_never_restores_after_unlink(self):
        for failure in (OSError("EIO"), KeyboardInterrupt()):
            with self.subTest(failure=type(failure).__name__), \
                    tempfile.TemporaryDirectory() as tmp, \
                    patch.object(config, "check_parents"), \
                    patch.object(config, "protected", side_effect=lambda m, kind: kind(m.st_mode)):
                rule = Path(tmp) / "rule"
                rule.write_bytes(config.LEGACY)
                rule.chmod(0o644)
                with patch.object(config, "RULE", rule), \
                        patch.object(config, "sync_parent", side_effect=failure), \
                        patch.object(config, "publish") as restore:
                    with self.assertRaises(RuntimeError) as raised:
                        config.remove_matching(rule, config.LEGACY, retire=True)
                    restore.assert_not_called()
                self.assertFalse(rule.exists())
                self.assertIn("Installation interrupted", str(raised.exception))

    def test_remove_rule_action_retires(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(config, "check_parents"), \
                patch.object(config, "protected", side_effect=lambda m, kind: kind(m.st_mode)):
            rule = Path(tmp) / "rule"
            rule.write_bytes(config.LEGACY)
            rule.chmod(0o644)
            with patch.object(config, "RULE", rule), \
                    patch.object(os, "geteuid", return_value=0), \
                    patch.object(os, "umask"), \
                    patch.object(config, "sync_parent", side_effect=OSError("EIO")), \
                    patch.object(config, "publish") as restore:
                with self.assertRaises(RuntimeError):
                    config.main("remove-rule")
                restore.assert_not_called()
            self.assertFalse(rule.exists())


class MigrationTests(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.root = root = Path(tmp)
        self.enterContext(patch.multiple(
            config, STATE=root / "state", POLICY=root / config.POLICY.name,
            CLI=root / "predatorctl", HELPER=root / "predator-helper",
            RULE=root / "legacy.rules", PACKAGED=(root / "packaged",),
            BOOT=dict(zip([root / "options", root / "modules"], config.BOOT.values()))))
        self.enterContext(patch.object(config, "check_parents"))
        self.enterContext(patch.object(config, "protected", side_effect=lambda m, kind:
                                       kind(m.st_mode) and not m.st_mode & 0o022))
        self.private = config.STATE / "private"
        self.private.mkdir(parents=True)
        config.STATE.chmod(0o755)
        self.private.chmod(0o700)
        for name in ("backup", "v2"):
            (self.private / name).mkdir(mode=0o700)
        current = config.local_policy()
        # Reconstruct the historical single-action bytes before deriving the legacy fixture.
        historical = current.split(b'  <action id="com.predatorubuntu.sense.local.desktop-session">')[0] + b"</policyconfig>\n"
        historical = historical.replace(b'    <annotate key="org.freedesktop.policykit.exec.argv1">--contract-v2</annotate>\n', b"")
        old = (historical.replace(b"sense.local", b"sense.helper")
               .replace(b">no<", b">auth_admin<")
               .replace(b">auth_admin</allow_active>", b">auth_admin_keep</allow_active>"))
        self.assertEqual(sha256(old).hexdigest(), config.OLD_POLICY_SHA)
        self.original = {config.CLI: b"old cli", config.HELPER: b"old helper",
                         config.RULE: config.LEGACY, config.POLICY: old}
        for path, data in self.original.items():
            self.put(path, data, config.mode(path))
            self.put(self.private / "backup" / path.name, data, 0o600)
        self.put(self.private / "v2" / config.CLI.name, b"new cli", 0o600)
        self.put(self.private / "v2" / config.HELPER.name, b"new helper", 0o600)
        self.pins = [sha256(data).hexdigest() for data in
                     (b"old cli", b"old helper", b"new cli", b"new helper")]

    @staticmethod
    def put(path, data, mode):
        path.write_bytes(data)
        path.chmod(mode)

    def migrate(self):
        with config.idle_installation():
            config.migrate_local(self.pins)

    def test_joint_replacement_and_safe_policy(self):
        self.migrate()
        self.assertFalse(config.RULE.exists())
        self.assertEqual(config.CLI.read_bytes(), b"new cli")
        self.assertEqual(config.HELPER.read_bytes(), b"new helper")
        self.assertEqual(config.POLICY.read_bytes(), config.local_policy())
        self.assertEqual(config.local_policy().count(b"<allow_active>auth_admin_keep</allow_active>"), 0)
        self.assertIn(b'key="org.freedesktop.policykit.exec.argv1">--desktop-session-v1</annotate>', config.local_policy())
        self.assertIn(b"<allow_active>auth_admin</allow_active>", config.local_policy())

    def test_r6_policy_reconciles_only_with_verified_backups(self):
        r6 = (config.local_policy().replace(b".local.desktop-session", b".local.routine")
              .replace(b"Authorize this Predator desktop session", b"Adjust routine Predator hardware settings")
              .replace(b"Administrator authentication allows this desktop to adjust routine Predator settings and read CPU package power until the session ends",
                       b"Authenticate to adjust Predator settings temporarily")
              .replace(b"--desktop-session-v1", b"--routine-controls"))
        start = r6.index(b".local.routine")
        r6 = r6[:start] + r6[start:].replace(b">auth_admin<", b">auth_admin_keep<")
        self.assertEqual(sha256(r6).hexdigest(), config.R6_POLICY_SHA)
        self.put(config.POLICY, r6, 0o644)
        with self.assertRaises(PermissionError):
            self.migrate()
        config.RULE.unlink()
        self.put(self.private / "backup" / config.POLICY.name, r6, 0o600)
        self.migrate()
        self.assertEqual(config.POLICY.read_bytes(), config.local_policy())

    def test_conflicts_precede_any_change(self):
        for target in [*self.original, self.private / "v2" / config.CLI.name,
                       self.private / "backup" / config.POLICY.name]:
            previous = target.read_bytes()
            target.write_bytes(b"custom")
            with self.assertRaises(PermissionError):
                self.migrate()
            self.assertEqual(target.read_bytes(), b"custom")
            target.write_bytes(previous)
            self.assertEqual({p: p.read_bytes() for p in self.original}, self.original)
        for conflict in [config.PACKAGED[0], config.STATE / "mutation.pending"]:
            conflict.symlink_to("unknown")
            with self.assertRaises(FileExistsError):
                self.migrate()
            self.assertTrue(conflict.is_symlink())
            conflict.unlink()
        with config.idle_installation(), self.assertRaises(BlockingIOError):
            self.migrate()
        self.private.chmod(0o755)
        with self.assertRaises(PermissionError):
            self.migrate()
        self.assertEqual({p: p.read_bytes() for p in self.original}, self.original)

    def test_nonmatching_pins_and_aliases(self):
        with self.assertRaises(ValueError):
            config.migrate_local([])
        self.pins.reverse()
        with self.assertRaises(PermissionError):
            self.migrate()
        self.pins.reverse()
        os.link(config.HELPER, self.root / "alias")
        with self.assertRaises(PermissionError):
            self.migrate()
        self.assertEqual({p: p.read_bytes() for p in self.original}, self.original)

    def test_staging_failure_keeps_originals(self):
        with patch.object(os, "fsync", side_effect=[None, OSError("no space")]), self.assertRaises(OSError):
            self.migrate()
        self.assertEqual({p: p.read_bytes() for p in self.original}, self.original)

    def test_clean_pair_and_removal_validate_both_targets(self):
        with patch.object(config, "ROOT", self.root):
            release = self.root / "target" / "release"
            release.mkdir(parents=True)
            for path, data in self.original.items():
                path.unlink()
                if path in (config.CLI, config.HELPER):
                    self.put(release / path.name, data, 0o755)
            config.check_local_install()
            config.publish(config.local_pair())
            config.check_helper()
            config.CLI.write_bytes(b"custom")
            with self.assertRaises(PermissionError):
                config.transaction(config.local_pair(), {})
            self.assertEqual(config.HELPER.read_bytes(), self.original[config.HELPER])
            config.CLI.write_bytes(self.original[config.CLI])
            config.transaction(config.local_pair(), {})
            config.check_local_install()

    def test_failed_publication_quarantines_retired_privilege(self):
        link = os.link
        def fail(src, dest):
            if dest == config.CLI:
                raise OSError("late publish failure")
            link(src, dest)
        with patch.object(os, "link", side_effect=fail), self.assertRaises(RuntimeError):
            self.migrate()
        for path, original in self.original.items():
            self.assertFalse(path.exists())
            self.assertEqual((self.private / "backup" / path.name).read_bytes(), original)

    def test_boot_exact_pair_and_rollback(self):
        options, modules = config.BOOT
        self.put(options, config.OLD_OPTIONS, 0o644)
        self.put(modules, b"custom", 0o644)
        for install in (True, False):
            with self.assertRaises(PermissionError):
                config.boot_change(install)
            self.assertEqual(options.read_bytes(), config.OLD_OPTIONS)
        modules.write_bytes(config.BOOT[modules])
        link = os.link
        def fail_new(src, dest):
            if Path(src).read_bytes() == config.BOOT[options]:
                raise OSError("cannot publish")
            link(src, dest)
        with patch.object(os, "link", side_effect=fail_new), self.assertRaises(OSError):
            config.boot_change(True)
        self.assertEqual(options.read_bytes(), config.OLD_OPTIONS)
        config.boot_change(True)
        self.assertEqual(options.read_bytes(), b"options linuwu_sense predator_v4=1\n")
        config.boot_change(True)
        config.boot_change(False)
        self.assertFalse(modules.exists() or options.exists())
        config.boot_change(True)
        options.write_bytes(b"custom")
        with self.assertRaises(PermissionError):
            config.boot_change(False)
        self.assertEqual(modules.read_bytes(), config.BOOT[modules])
        options.write_bytes(config.OLD_OPTIONS)
        config.boot_change(False)
        self.assertFalse(modules.exists() or options.exists())


class PackageTests(unittest.TestCase):
    def test_control(self):
        deps = "pkexec, polkitd, util-linux, libdbus-1-3, libwebkit2gtk-4.1-0, libgtk-3-0t64 | libgtk-3-0"
        deb.verify_control(deb.PACKAGE, "1.0.0", deb.ARCHITECTURE, deps)
        with self.assertRaises(ValueError):
            deb.verify_control(deb.PACKAGE, "0.1.0", deb.ARCHITECTURE, deps)
        with self.assertRaises(ValueError):
            deb.verify_control(deb.PACKAGE, "1.0.0", deb.ARCHITECTURE, deps.replace("polkitd", "other"))
        with self.assertRaises(ValueError):
            deb.verify_control("unreviewed", "1.0.0", deb.ARCHITECTURE, deps)
        with self.assertRaises(ValueError):
            deb.verify_control(deb.PACKAGE, "1.0.0", "all", deps)

    def data(self, bad_mode=None, uid=0, wrong_path=False, mismatched=False):
        policy = (Path(__file__).resolve().parents[1] / "apps/desktop/src-tauri" / Path(deb.POLICY).name).read_bytes()
        if wrong_path:
            policy = policy.replace(b"predator-helper", b"wrong")
        stream = io.BytesIO()
        launcher = "usr/share/applications/app.desktop"
        with tarfile.open(fileobj=stream, mode="w") as archive:
            for name, mode in {**deb.MODES, launcher: 0o644}.items():
                item = tarfile.TarInfo("./" + name)
                item.uid = uid
                item.mode = bad_mode if name == deb.HELPER and bad_mode else mode
                data = {deb.POLICY: policy, launcher: b"Exec=predator-ubuntu-sense-desktop"}.get(name, b"fixture")
                item.size = len(data)
                archive.addfile(item, io.BytesIO(data))
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r|") as archive:
            from hashlib import sha256
            expected = {deb.CLI: sha256(b"wrong" if mismatched else b"fixture").hexdigest()}
            deb.verify_data(archive, expected)

    def test_desktop_bundle_marker(self):
        from hashlib import sha256
        unknown = b"__TAURI_BUNDLE_TYPE_VAR_UNK"
        deb_marker = b"__TAURI_BUNDLE_TYPE_VAR_DEB"
        before = b"elf-before" + unknown + b"elf-after"
        after = b"elf-before" + deb_marker + b"elf-after"
        digest = sha256(after).hexdigest()
        self.assertEqual(deb.expected_binary_digest(deb.DESKTOP, before), digest)
        self.assertEqual(deb.expected_binary_digest(deb.DESKTOP, after), digest)
        self.assertNotEqual(deb.expected_binary_digest(deb.DESKTOP, before + b"x"), digest)
        self.assertEqual(deb.expected_binary_digest(deb.CLI, before), sha256(before).hexdigest())
        for invalid in (b"missing", before + unknown, before + deb_marker):
            with self.assertRaises(ValueError):
                deb.expected_binary_digest(deb.DESKTOP, invalid)

    def test_archive(self):
        self.data()
        for invalid in [dict(bad_mode=0o775), dict(uid=1000), dict(wrong_path=True), dict(mismatched=True)]:
            with self.assertRaises(ValueError):
                self.data(**invalid)


if __name__ == "__main__":
    unittest.main()
