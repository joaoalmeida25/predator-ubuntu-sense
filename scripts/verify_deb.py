"""Inspect the produced Debian control fields and data tar without extracting or executing it."""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import re
import subprocess
import tarfile
from xml.etree import ElementTree

CLI = "usr/bin/predatorctl"
HELPER = "usr/lib/predator-ubuntu-sense/predator-helper"
DESKTOP = "usr/bin/predator-ubuntu-sense-desktop"
POLICY = "usr/share/polkit-1/actions/com.predatorubuntu.sense.packaged.policy"
MODES = {CLI: 0o755, HELPER: 0o755, DESKTOP: 0o755, POLICY: 0o644}
PACKAGE = "predator-ubuntu-sense"
ARCHITECTURE = "amd64"
LIFECYCLE = Path(__file__).resolve().parents[1] / "packaging/debian/lifecycle.sh"
MAINTAINER_SCRIPTS = {"preinst", "postinst", "prerm", "postrm"}


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def verify_control(package, version, architecture, dependencies):
    require(package == PACKAGE, f"Unexpected package {package}")
    require(version == "1.0.0", f"Unexpected version {version}")
    require(architecture == ARCHITECTURE, f"Unexpected architecture {architecture}")
    groups = [re.sub(r"\s*\([^)]*\)", "", group).strip() for group in dependencies.split(",")]
    for dependency in ("pkexec", "polkitd", "util-linux", "libdbus-1-3", "libwebkit2gtk-4.1-0"):
        require(dependency in groups, f"Missing dependency {dependency}")
    require(any(group in ("libgtk-3-0", "libgtk-3-0t64", "libgtk-3-0t64 | libgtk-3-0")
                for group in groups), "Missing GTK dependency")


def verify_control_archive(archive):
    reviewed = LIFECYCLE.read_bytes()
    seen = set()
    for item in archive:
        name = str(PurePosixPath(item.name))
        require(item.name in (name, "./" + name, "./") and name not in seen,
                f"Ambiguous control archive entry {item.name}")
        seen.add(name)
        require(item.uid == item.gid == 0 and not item.mode & 0o7022,
                f"Unsafe control archive owner or mode {name}")
        if name == ".":
            require(item.isdir(), "Invalid control archive root")
            continue
        require(item.isreg(), f"Unexpected control archive entry type {name}")
        if name in MAINTAINER_SCRIPTS:
            require(item.mode == 0o755 and item.size == len(reviewed) and
                    archive.extractfile(item).read() == reviewed,
                    f"Invalid lifecycle script {name}")
        else:
            require(name in {"control", "md5sums"} and not item.mode & 0o111,
                    f"Unexpected control archive entry {name}")
    missing = (MAINTAINER_SCRIPTS | {"control"}) - seen
    require(not missing, f"Missing control archive entries {missing}")


def verify_policy(data):
    reviewed = Path(__file__).resolve().parents[1] / "apps/desktop/src-tauri" / Path(POLICY).name
    require(data == reviewed.read_bytes(), "Packaged policy differs from reviewed bytes")
    root = ElementTree.fromstring(data)
    actions = root.findall("action")
    expected_actions = {
        "com.predatorubuntu.sense.packaged": ("--contract-v2", "auth_admin"),
        "com.predatorubuntu.sense.packaged.desktop-session": ("--desktop-session-v1", "auth_admin"),
    }
    require(len(actions) == 2 and {action.get("id") for action in actions} == set(expected_actions),
            "Unexpected Polkit actions")
    for action in actions:
        marker, active = expected_actions[action.get("id")]
        annotations = {a.get("key"): a.text for a in action.findall("annotate")}
        require(len(action.findall("annotate")) == 2 and annotations == {
            "org.freedesktop.policykit.exec.path": "/" + HELPER,
            "org.freedesktop.policykit.exec.argv1": marker}, "Wrong helper annotations")
        for level, expected in (("active", active), ("inactive", "no"), ("any", "no")):
            require(action.findtext("defaults/allow_" + level) == expected, "Unsafe authorization defaults")


def verify_data(archive, expected_binaries=None):
    expected_binaries = expected_binaries or {}
    seen = set()
    launcher = False
    for item in archive:
        path = PurePosixPath(item.name)
        name = str(path)
        require(not path.is_absolute() and ".." not in path.parts and name not in seen,
                f"Ambiguous archive path {name}")
        seen.add(name)
        require(item.uid == item.gid == 0 and not item.mode & 0o6022, f"Unsafe owner or mode {name}")
        require(item.isreg() or item.isdir(), f"Unexpected link or special file {name}")
        require(not any(path.is_relative_to(prefix) for prefix in ("usr/local", "etc/polkit-1", "var")),
                f"Unexpected installer-owned protected or local path {name}")
        if item.isdir():
            require(item.mode & 0o555 == 0o555, f"Inaccessible directory {name}")
        if name in MODES:
            require(item.isreg() and item.size and item.mode == MODES[name], f"Invalid companion {name}")
        if name in expected_binaries:
            with archive.extractfile(item) as binary:
                digest = hashlib.file_digest(binary, "sha256").hexdigest()
            require(digest == expected_binaries[name], f"Build artifact differs: {name}")
        if name.startswith("usr/share/polkit-1/actions/"):
            require(name == POLICY, f"Unexpected policy {name}")
            verify_policy(archive.extractfile(item).read())
        if path.parent == PurePosixPath("usr/share/applications") and path.suffix == ".desktop":
            require(item.isreg() and item.mode & 0o444 == 0o444, "Unreadable launcher")
            text = archive.extractfile(item).read().decode()
            launcher |= any(line.split()[0] in ("Exec=" + Path(DESKTOP).name, "Exec=/" + DESKTOP)
                            for line in text.splitlines() if line.startswith("Exec="))
    require(not MODES.keys() - seen, f"Missing payload {MODES.keys() - seen}")
    require(launcher, "Missing or mismatched desktop launcher")


def expected_binary_digest(name, data):
    # Tauri 2.11.2 patches the unique tauri-utils bundle type marker
    # from UNK to DEB in its bundled desktop copy. Permit exactly this
    # deterministic transformation, then compare every byte by SHA-256.
    if name == DESKTOP:
        unknown = b"__TAURI_BUNDLE_TYPE_VAR_UNK"
        deb = b"__TAURI_BUNDLE_TYPE_VAR_DEB"
        require(data.count(unknown) + data.count(deb) == 1,
                "Ambiguous or missing Tauri bundle type marker")
        data = data.replace(unknown, deb, 1)
    return hashlib.sha256(data).hexdigest()


def verify(path, build_dir=None):
    expected = {} if build_dir is None else {
        name: expected_binary_digest(name, (build_dir / PurePosixPath(name).name).read_bytes())
        for name in (CLI, HELPER, DESKTOP)
    }
    def field(name):
        return subprocess.check_output(["dpkg-deb", "--field", path, name], text=True).strip()

    verify_control(field("Package"), field("Version"), field("Architecture"), field("Depends"))
    with subprocess.Popen(["dpkg-deb", "--ctrl-tarfile", path], stdout=subprocess.PIPE) as process:
        with tarfile.open(fileobj=process.stdout, mode="r|") as archive:
            verify_control_archive(archive)
        while process.stdout.read(65536):
            pass
        require(process.wait() == 0, "Cannot inspect Debian control archive")
    with subprocess.Popen(["dpkg-deb", "--fsys-tarfile", path], stdout=subprocess.PIPE) as process:
        with tarfile.open(fileobj=process.stdout, mode="r|") as archive:
            verify_data(archive, expected)
        while process.stdout.read(65536):
            pass
        require(process.wait() == 0, "Cannot inspect Debian payload")
    print(f"Checked archive {path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive")
    parser.add_argument("--build-dir", type=Path, help="Compare all three packaged binaries with this release build")
    args = parser.parse_args()
    verify(args.archive, args.build_dir)
