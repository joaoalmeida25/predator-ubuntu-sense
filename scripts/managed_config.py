"""Fixed local configuration operations. Run only from a reviewed checkout."""
from contextlib import ExitStack, contextmanager
import fcntl
from hashlib import sha256
import os
from pathlib import Path
import stat
import sys
import tempfile

RULE = Path("/etc/polkit-1/rules.d/49-predator-ubuntu-sense.rules")
LEGACY = b'''polkit.addRule(function(action, subject) {
  if (
    action.id == "com.predatorubuntu.sense.helper" &&
    subject.local &&
    subject.active &&
    subject.isInGroup("predator-sense")
  ) {
    return polkit.Result.YES;
  }
});
'''
POLICY = Path("/usr/share/polkit-1/actions/com.predatorubuntu.sense.policy")
HELPER = Path("/usr/local/bin/predator-helper")
CLI = HELPER.with_name("predatorctl")
ROOT = Path(__file__).resolve().parents[1]
STATE = Path("/var/lib/predator-ubuntu-sense")
PACKAGED = (Path("/usr/bin/predatorctl"), Path("/usr/bin/predator-ubuntu-sense-desktop"),
            Path("/usr/lib/predator-ubuntu-sense"),
            POLICY.with_name("com.predatorubuntu.sense.packaged.policy"))
# Byte identities from 312cdc5 and the reviewed local lifecycle-v2 policy.
OLD_POLICY_SHA = "77631721965b15102fd9cfc1d8d65adfc9b5027bb0ff92c0d6881019f0f41a52"
R6_POLICY_SHA = "d7f1a6e33405fab2462634ee690682a591974d513200180306fadaa726e03619"
POLICY_SHA = "7e600936cea81fbce044e49fa6817cbb07fea354c806eca8997ca12e0e728f74"
OLD_OPTIONS = b"options linuwu_sense predator_v4=1 enable_all=1\n"
BOOT = {
    Path("/etc/modprobe.d/predator-ubuntu-sense.conf"):
        b"options linuwu_sense predator_v4=1\n",
    Path("/etc/modules-load.d/predator-ubuntu-sense.conf"): b"linuwu_sense\n",
}


def reviewed_model(text):
    # Python also splits on U+001C through U+001F. Rust split_whitespace does not.
    return "PHN16-73" in text.translate(dict.fromkeys(range(28, 32), "_")).split()


def protected(info, kind):
    return info.st_uid == 0 and not info.st_mode & 0o022 and kind(info.st_mode)


def check_parents(path):
    for parent in reversed(path.parents):
        if not protected(parent.lstat(), stat.S_ISDIR):
            raise PermissionError(f"Untrusted directory {parent}")


def existing(path):
    check_parents(path)
    try:
        return path.lstat()
    except FileNotFoundError:
        return None


def require_absent(path):
    if existing(path) is not None:
        raise FileExistsError(f"Preserving {path}. Review the existing installation.")


def mode(path):
    return 0o755 if path in (CLI, HELPER) else 0o644


def verified(path, expected_mode, digest=None):
    info = existing(path)
    if (info is None or not protected(info, stat.S_ISREG) or info.st_nlink != 1
            or stat.S_IMODE(info.st_mode) != expected_mode
            or not 0 < info.st_size <= 128 * 1024 * 1024):
        raise PermissionError(f"Unverified managed file at {path}")
    data = path.read_bytes()
    if (not os.path.samestat(info, path.lstat()) or len(data) != info.st_size
            or (digest is not None and sha256(data).hexdigest() != digest)):
        raise PermissionError(f"Identity mismatch at {path}")
    return data


def sync_parent(path):
    directory = os.open(path.parent, os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def validate(path, data):
    if verified(path, mode(path)) != data:
        raise PermissionError(f"Preserving unknown content at {path}")


def transaction(old, new, *, retire=False):
    """Validate the entire set. Never replace an occupied name on publication."""
    for path, data in old.items():
        validate(path, data)
    for path in new.keys() - old.keys():
        require_absent(path)
    removed, created = {}, {}
    try:
        with ExitStack() as stack:
            staged = {}
            for path, data in new.items():
                output = stack.enter_context(tempfile.NamedTemporaryFile(dir=path.parent))
                output.write(data)
                output.flush()
                os.fchmod(output.fileno(), mode(path))
                os.fsync(output.fileno())
                staged[path] = output
            # No old name is retired until all replacements are complete on disk.
            for path, data in old.items():
                validate(path, data)
                path.unlink()
                removed[path] = data
                sync_parent(path)
            for path, output in staged.items():
                require_absent(path)
                info = os.fstat(output.fileno())
                os.link(output.name, path)
                created[path] = info
                output.close()
                sync_parent(path)
                validate(path, new[path])
    except BaseException as failure:
        errors = []
        for path, original in reversed(created.items()):
            try:
                if not os.path.samestat(original, path.lstat()):
                    raise PermissionError(f"Preserving replacement at {path}")
                validate(path, new[path])
                path.unlink()
                sync_parent(path)
            except OSError as error:
                errors.append(str(error))
        # Never reactivate a legacy helper, retained grant or passwordless rule.
        if removed and not retire and not errors:
            try:
                publish(removed)
            except (OSError, RuntimeError) as error:
                errors.append(str(error))
        if errors or (retire and removed):
            raise RuntimeError(f"Installation interrupted. Keep clients stopped. "
                               f"Review private backups before recovery. {errors}") from failure
        raise


def publish(files):
    transaction({}, files)


def remove_matching(path, expected, *, retire=False):
    if existing(path) is not None:
        transaction({path: expected}, {}, retire=retire)


@contextmanager
def idle_installation():
    for path in PACKAGED:
        require_absent(path)
    private = STATE / "private"
    for directory, permissions in ((STATE, 0o755), (private, 0o700)):
        info = existing(directory)
        if (info is None or not protected(info, stat.S_ISDIR)
                or stat.S_IMODE(info.st_mode) != permissions):
            raise PermissionError("Administrator must verify and provision protected state first.")
    lock = os.open(private, os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if not os.path.samestat(os.fstat(lock), info):
            raise PermissionError("State changed during preflight.")
        require_absent(STATE / "mutation.pending")
        yield
    finally:
        os.close(lock)


def local_policy():
    policy = (ROOT / "packaging" / "polkit" / POLICY.name).read_bytes()
    if sha256(policy).hexdigest() != POLICY_SHA:
        raise PermissionError("Unrecognized local policy.")
    return policy


def migrate_local(digests):
    # Four independently authenticated release digests, never learned from live files.
    if len(digests) != 4 or len(set(digests)) != 4:
        raise ValueError("Supply distinct audited old CLI/helper and new CLI/helper SHA-256 pins.")
    private = STATE / "private"
    old = {HELPER: verified(HELPER, 0o755, digests[1])}
    if existing(RULE) is not None:
        old[RULE] = LEGACY
    old[CLI] = verified(CLI, 0o755, digests[0])
    old[POLICY] = verified(POLICY, 0o644)
    if sha256(old[POLICY]).hexdigest() not in (OLD_POLICY_SHA, R6_POLICY_SHA):
        raise PermissionError("Preserving unrecognized predecessor policy.")
    for path, data in old.items():
        if verified(private / "backup" / path.name, 0o600) != data:
            raise PermissionError(f"Missing matching private backup for {path}")
    new = {POLICY: local_policy(),
           HELPER: verified(private / "v2" / HELPER.name, 0o600, digests[3]),
           CLI: verified(private / "v2" / CLI.name, 0o600, digests[2])}
    require_absent(STATE / "mutation.pending")
    transaction(old, new, retire=True)


def boot_change(install):
    options, modules = BOOT
    if existing(options) is None and existing(modules) is None:
        if install:
            publish(BOOT)
        return
    previous = verified(options, 0o644)
    if previous not in (OLD_OPTIONS, BOOT[options]):
        raise PermissionError("Unknown boot options. Both files preserved.")
    validate(modules, BOOT[modules])
    if not install:
        transaction({options: previous, modules: BOOT[modules]}, {})
    elif previous != BOOT[options]:
        transaction({options: previous}, {options: BOOT[options]})


def check_local_install():
    require_absent(RULE)
    require_absent(POLICY)
    require_absent(HELPER)
    require_absent(CLI)


def local_pair():
    pair = {}
    for target in (HELPER, CLI):
        source = ROOT / "target" / "release" / target.name
        info = source.lstat()
        # Cargo may hard-link its own output in target/release/deps.
        if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= 128 * 1024 * 1024:
            raise PermissionError(f"Invalid release file {source}")
        pair[target] = source.read_bytes()
    return pair


def check_helper():
    require_absent(RULE)
    verified(HELPER, 0o755)
    for target, data in local_pair().items():
        validate(target, data)


def main(action):
    if os.geteuid() != 0:
        raise PermissionError("Administrator privileges required for configuration.")
    os.umask(0o077)
    if action == "remove-rule":
        # The passwordless rule is legacy privilege: removal is irreversible retirement.
        remove_matching(RULE, LEGACY, retire=True)
        print("Review legacy predator-sense memberships separately with the administrator.")
        return
    if action in ("install-boot", "remove-boot"):
        if action == "install-boot" and not reviewed_model(
                Path("/sys/class/dmi/id/product_name").read_text(encoding="utf-8")):
            raise ValueError("The boot configuration requires an exact PHN16-73 model token.")
        boot_change(action == "install-boot")
        return
    with idle_installation():
        if action == "migrate-local":
            migrate_local(sys.argv[2:])
        elif action in ("install-local", "check-local"):
            check_local_install()
            if action == "install-local":
                publish(local_pair())
        elif action == "remove-local":
            require_absent(POLICY)
            require_absent(RULE)
            transaction(local_pair(), {})
        elif action == "install-policy":
            check_helper()
            publish({POLICY: local_policy()})
        elif action == "remove-policy":
            check_helper()
            remove_matching(POLICY, local_policy())
        else:
            raise ValueError("Unknown configuration operation.")


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except (OSError, ValueError, RuntimeError) as error:
        sys.exit(str(error))
