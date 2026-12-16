"""Unprivileged fixtures for Debian maintainer scripts and control archives."""
import fcntl
import io
import os
from pathlib import Path
import shlex
import subprocess
import tarfile
import tempfile
import unittest

import verify_deb as deb


class ControlArchiveTests(unittest.TestCase):
    def verify_archive(self, entries):
        stream = io.BytesIO()
        with tarfile.open(fileobj=stream, mode="w") as archive:
            for name, mode, data in entries:
                item = tarfile.TarInfo("./" + name)
                item.mode = mode
                item.size = len(data)
                archive.addfile(item, io.BytesIO(data))
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r|") as archive:
            deb.verify_control_archive(archive)

    def test_only_exact_reviewed_maintainer_scripts(self):
        reviewed = deb.LIFECYCLE.read_bytes()
        entries = [("control", 0o644, b"fixture")]
        entries.extend((name, 0o755, reviewed) for name in sorted(deb.MAINTAINER_SCRIPTS))
        self.verify_archive(entries)

        modified = ("preinst", 0o755, reviewed.replace(b"exit 1", b"exit 0", 1))
        for invalid in (
            entries + [("config", 0o755, reviewed)],
            entries + [("control", 0o644, b"duplicate")],
            entries[:-1],
            [item for item in entries if item[0] != "preinst"] + [modified],
            [item for item in entries if item[0] != "prerm"] + [("prerm", 0o644, reviewed)],
        ):
            with self.subTest(entries=[(name, mode) for name, mode, _ in invalid]):
                with self.assertRaises(ValueError):
                    self.verify_archive(invalid)


@unittest.skipIf(os.geteuid() == 0, "Run shell fixtures as an unprivileged user")
class LifecycleFixtures(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix="predator-deb-test-", dir="/tmp")
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.state = self.root / "var/lib/predator-ubuntu-sense"
        self.private = self.state / "private"
        self.proc = self.root / "proc"
        self.wrong_owner = self.root / "wrong-owner"
        self.state.parent.mkdir(parents=True)
        for ancestor in (self.root / "var", self.state.parent):
            ancestor.chmod(0o755)
        (self.proc / "self").mkdir(parents=True)
        (self.proc / "self/stat").touch()
        for tree in ("usr/local/bin", "usr/share/polkit-1/actions", "etc/polkit-1/rules.d"):
            (self.root / tree).mkdir(parents=True)

        # Run a transformed fixture only. Every write and local-path lookup is
        # below the temporary directory. The real procfs FD is read-only for
        # checking the lock; the process table itself is a fixture.
        uid, gid = os.geteuid(), os.getegid()
        quoted = shlex.quote(str(self.root))
        source = deb.LIFECYCLE.read_text()
        substitutions = {
            "state=/var/lib/predator-ubuntu-sense": f"state={quoted}/var/lib/predator-ubuntu-sense",
            "proc=/proc": f"proc={quoted}/proc",
            '"$proc/self/fd/9"': '"/proc/self/fd/9"',
            "for directory in / /var /var/lib; do": (
                f"for directory in {quoted} {quoted}/var {quoted}/var/lib; do"
            ),
            'parent=/\n': f"parent={quoted}\n",
            '[ "$(id -u)" = 0 ]': f'[ "$(id -u)" = {uid} ]',
            '[ "${metadata%%:*}" = 0 ]': f'[ "${{metadata%%:*}}" = {uid} ]',
            '"0:0:$2"': f'"{uid}:{gid}:$2"',
            "chown 0:0": f"chown {uid}:{gid}",
        }
        for original, replacement in substitutions.items():
            self.assertEqual(source.count(original), 1, original)
            source = source.replace(original, replacement, 1)
        source = source.replace("export PATH LC_ALL\n", f"""export PATH LC_ALL
stat() {{
    if [ "$1" = -fc ] && [ "$2" = %t ] && [ "$4" = "$proc" ]; then
        printf '%s\\n' 9fa0
    elif [ "$2" = %u:%g:%a ] && [ "$4" = "$private" ] && [ -e {quoted}/wrong-owner ]; then
        printf '%s\\n' '0:0:700'
    else
        command stat "$@"
    fi
}}
sync() {{
    if {{ [ "$#" -eq 3 ] && [ -e {quoted}/fail-before-publish ]; }} ||
       {{ [ "$#" -eq 2 ] && [ -e {quoted}/fail-after-publish ]; }}; then
        return 1
    fi
    command sync "$@"
}}
""", 1)
        self.fixture = self.root / "lifecycle-fixture.sh"
        self.fixture.write_text(source)

    def call(self, role, *arguments, succeeds=True, message=None):
        result = subprocess.run(
            ["/bin/sh", str(self.fixture), *arguments],
            cwd=self.root, env={"DPKG_MAINTSCRIPT_NAME": role},
            capture_output=True, text=True, timeout=10, check=False,
        )
        self.assertEqual(result.returncode == 0, succeeds, result.stderr)
        if message is not None:
            self.assertIn(message, result.stderr)

    def install(self):
        self.call("preinst", "install")
        self.call("postinst", "configure")

    def test_clean_install_reinstall_upgrade_and_downgrade_keep_inodes(self):
        self.install()
        for path, mode in ((self.state, 0o755), (self.private, 0o700)):
            stat = path.stat()
            self.assertEqual(stat.st_mode & 0o7777, mode)
            self.assertEqual((stat.st_uid, stat.st_gid), (os.geteuid(), os.getegid()))
        before = [path.stat().st_ino for path in (self.state, self.private)]
        self.install()
        for old, new in (("1.0.0", "1.0.0"), ("1.0.0", "1.0.1"), ("1.0.1", "1.0.0")):
            self.call("prerm", "upgrade", new)
            self.call("preinst", "upgrade", old, new)
            self.call("postrm", "upgrade", new)
            self.call("postinst", "configure", old)
        self.call("preinst", "install", "1.0.0", "1.0.0")
        self.assertEqual(before, [path.stat().st_ino for path in (self.state, self.private)])

    def test_provisioning_failure_and_retry(self):
        fault = self.root / "fail-before-publish"
        fault.touch()
        self.call("preinst", "install", succeeds=False, message="Cannot sync staged state")
        self.assertFalse(self.state.exists())
        self.assertEqual(list(self.state.parent.iterdir()), [])
        fault.unlink()
        fault = self.root / "fail-after-publish"
        fault.touch()
        self.call("preinst", "install", succeeds=False, message="Cannot sync the published state")
        before = [path.stat().st_ino for path in (self.state, self.private)]
        fault.unlink()
        self.install()
        self.assertEqual(before, [path.stat().st_ino for path in (self.state, self.private)])

    def test_local_installation_paths_and_dangling_symlinks(self):
        names = (
            "usr/local/bin/predatorctl",
            "usr/local/bin/predator-helper",
            "usr/local/bin/predator-ubuntu-sense-desktop",
            "usr/share/polkit-1/actions/com.predatorubuntu.sense.policy",
            "etc/polkit-1/rules.d/49-predator-ubuntu-sense.rules",
        )
        for name in names:
            path = self.root / name
            with self.subTest(name=name):
                path.write_text("local")
                self.call("preinst", "install", succeeds=False, message="Local installation conflict")
                self.assertEqual(path.read_text(), "local")
                path.unlink()
                path.symlink_to(self.root / "missing")
                self.call("preinst", "install", succeeds=False, message="Local installation conflict")
                self.assertTrue(path.is_symlink())
                path.unlink()
        self.assertFalse(self.state.exists())

    def test_refuses_absent_upgrade_and_partial_state(self):
        self.call("preinst", "upgrade", "1.0.0", "1.0.1", succeeds=False, message="state is missing")
        self.call("preinst", "install", "1.0.0", "1.0.1", succeeds=False, message="state is missing")
        self.call("postinst", "configure", succeeds=False, message="state is missing")
        self.assertFalse(self.state.exists())
        self.state.mkdir(mode=0o755)
        self.state.chmod(0o755)
        self.call("preinst", "install", succeeds=False, message="invalid state directory")
        self.assertFalse(self.private.exists())

    def test_refuses_unsafe_ancestors_modes_owner_and_symlinks(self):
        self.state.parent.chmod(0o777)
        self.call("preinst", "install", succeeds=False, message="Untrusted state ancestor")
        self.state.parent.chmod(0o755)
        self.state.symlink_to(self.root / "missing")
        self.call("preinst", "install", succeeds=False, message="invalid state directory")
        self.assertTrue(self.state.is_symlink())
        self.state.unlink()
        self.install()
        self.private.chmod(0o755)
        self.call("preinst", "install", succeeds=False, message="Unexpected owner or mode")
        self.assertEqual(self.private.stat().st_mode & 0o7777, 0o755)
        self.private.chmod(0o700)
        self.wrong_owner.touch()
        self.call("preinst", "install", succeeds=False, message="Unexpected owner or mode")
        self.wrong_owner.unlink()
        self.private.rmdir()
        self.private.symlink_to(self.root / "missing")
        self.call("prerm", "remove", succeeds=False, message="invalid state directory")
        self.assertTrue(self.private.is_symlink())

    def test_pending_and_lock_block_install_upgrade_and_removal(self):
        self.install()
        guarded = (
            ("preinst", "install"), ("preinst", "upgrade", "1.0.0", "1.0.1"),
            ("prerm", "remove"), ("prerm", "deconfigure", "in-favour", "other", "1"),
            ("prerm", "failed-upgrade", "1.0.0", "1.0.1"),
            ("postrm", "failed-upgrade", "1.0.0", "1.0.1"), ("postrm", "purge"),
        )
        for directory in (self.state, self.private):
            marker = directory / "mutation.pending"
            marker.symlink_to(self.root / "missing")
            for operation in guarded:
                self.call(*operation, succeeds=False, message="Protected pending state")
            self.assertTrue(marker.is_symlink())
            marker.unlink()
        descriptor = os.open(self.private, os.O_RDONLY | os.O_DIRECTORY)
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
            for operation in guarded:
                self.call(*operation, succeeds=False, message="helper lock is busy")
        finally:
            os.close(descriptor)

    def test_active_and_unknown_processes_refuse_maintenance(self):
        self.install()
        process = self.proc / "123"
        process.mkdir()
        record = process / "stat"
        record.write_text("123 (predator-ubuntu) S 1 1 1 0 0 0\n")
        for operation in (("preinst", "upgrade", "1.0.0", "1.0.1"), ("prerm", "remove")):
            self.call(*operation, succeeds=False, message="Active client")
        record.write_text("123 (renamed) S 1 1 1 0 0 0\n")
        self.call("prerm", "remove", succeeds=False, message="Cannot inspect executable")
        (process / "exe").symlink_to(self.root / "predator-helper (deleted)")
        self.call("prerm", "remove", succeeds=False, message="Active client")

    def test_removal_purge_and_abort_preserve_state(self):
        aborts = (
            ("postinst", "abort-install"), ("postinst", "abort-upgrade", "1.0.1"),
            ("postinst", "abort-remove"), ("postinst", "abort-deconfigure", "in-favour", "other", "1"),
            ("postrm", "abort-install"), ("postrm", "abort-upgrade", "1.0.0", "1.0.1"),
        )
        for operation in aborts:
            self.call(*operation)
        self.assertFalse(self.state.exists())
        self.install()
        contents = self.private / "admin-diagnostics"
        contents.write_bytes(b"preserve")
        before = [path.stat().st_ino for path in (self.state, self.private, contents)]
        self.call("prerm", "remove")
        self.call("postrm", "remove")
        self.call("postrm", "purge")
        marker = self.state / "mutation.pending"
        marker.write_bytes(b"evidence")
        for operation in aborts:
            self.call(*operation)
        self.assertEqual(before, [path.stat().st_ino for path in (self.state, self.private, contents)])
        self.assertEqual(contents.read_bytes(), b"preserve")
        self.assertEqual(marker.read_bytes(), b"evidence")


if __name__ == "__main__":
    unittest.main()
