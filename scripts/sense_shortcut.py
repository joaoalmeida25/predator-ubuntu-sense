#!/usr/bin/python3 -I
"""Opt-in GNOME Wayland shortcut. Run as the logged-in user after approval.

Use install, status or remove. This never installs a service, accesses input
devices, or changes DAMX. Removal also works after a keyboard/build change.
"""
import argparse
import os
from pathlib import Path
import stat
import subprocess

SCHEMA = "org.gnome.settings-daemon.plugins.media-keys"
LIST = "custom-keybindings"
PREFIX = "/" + SCHEMA.replace(".", "/") + "/" + LIST + "/"
SLOT = PREFIX + "predator-ubuntu-sense/"
APP = "/usr/bin/predator-ubuntu-sense-desktop"
KEY = "XF86Presentation"
VALUES = {"name": "Predator Ubuntu Sense", "command": APP + " --sense-key", "binding": KEY}


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def check_mapping(entries):
    # XKB keycodes add 8 to Linux input codes. Require an unmodified,
    # unambiguous mapping in the compositor-provided Wayland keymap.
    require(entries and all(code == 425 + 8 and level == 0 for code, level in entries),
            "Expected only KEY_PRESENTATION (425) at level zero.")


def check_service(lines):
    # A stopped but enabled legacy service would compete again on reboot.
    require(sorted(lines) in (["ActiveState=inactive", "LoadState=loaded", "UnitFileState=disabled"],
                              ["ActiveState=inactive", "LoadState=masked", "UnitFileState=masked"],
                              ["ActiveState=inactive", "LoadState=not-found"],
                              ["ActiveState=inactive", "LoadState=not-found", "UnitFileState="]),
            "Resolve the DAMX key service conflict separately before installation.")


def check_install():
    import gi
    gi.require_version("Gtk", "3.0")
    gi.require_version("Gdk", "3.0")
    from gi.repository import Gdk, Gtk
    require("GNOME" in os.getenv("XDG_CURRENT_DESKTOP", "").split(":") and
            os.getenv("XDG_SESSION_TYPE") == "wayland", "GNOME Wayland required.")
    require(Path("/sys/class/dmi/id/product_name").read_text().strip() == "Predator PHN16-73",
            "Unreviewed model.")
    app = Path(APP)
    for path in [app, *app.parents]:
        meta = path.lstat()
        require(meta.st_uid == 0 and not meta.st_mode & 0o6022 and
                (stat.S_ISREG(meta.st_mode) and meta.st_nlink == 1 and
                 os.access(path, os.X_OK) if path == app else stat.S_ISDIR(meta.st_mode)),
                "Trusted packaged validation build required.")
    state = subprocess.run(
        ["/usr/bin/systemctl", "--system", "show", "--property=ActiveState,LoadState,UnitFileState",
         "nitro-key-detection.service"], capture_output=True, timeout=3, check=True,
        env={"LC_ALL": "C"}, text=True).stdout.splitlines()
    check_service(state)
    ready, _ = Gtk.init_check([])
    require(ready, "Cannot initialize the session display.")
    display = Gdk.Display.get_default()
    require(display and display.__gtype__.name == "GdkWaylandDisplay", "Wayland display required.")
    keymap = Gdk.Keymap.get_for_display(display)
    # Linux evdev keysyms occupy the XKB 0x10081000 range. Older GTK
    # tables can lack the symbolic name even when Mutter knows it.
    found, keys = keymap.get_entries_for_keyval(0x10081000 + 425)
    check_mapping([(k.keycode, k.level) for k in keys] if found else [])


def plan(action, paths, values, bindings):
    require(len(paths) <= 128 and len(paths) == len(set(paths)),
            "Ambiguous custom shortcut list.")
    mine = SLOT in paths
    if mine or any(values.values()):
        require(values == VALUES, "Different shortcut at project path. Left untouched.")
    if action == "install":
        require(not any(KEY.casefold() in b.casefold() for b in bindings),
                "Another custom shortcut uses this key.")
        require(mine or len(paths) < 128, "Custom shortcut list full.")
        return paths if mine else paths + [SLOT]
    if action == "remove":
        return [p for p in paths if p != SLOT]
    return paths


def main():
    global APP, VALUES
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install", "remove", "status"))
    parser.add_argument("--local", action="store_true",
                        help="Use the trusted /usr/local/bin installation.")
    args = parser.parse_args()
    action = args.action
    if args.local:
        APP = "/usr/local/bin/predator-ubuntu-sense-desktop"
        VALUES = {**VALUES, "command": APP + " --sense-key"}
    require(os.getuid() == os.geteuid() != 0, "Use an unprivileged user session.")
    if action == "install":
        check_install()
    from gi.repository import Gio
    parent = Gio.Settings.new(SCHEMA)
    paths = parent.get_strv(LIST)
    require(len(paths) <= 128 and all(p.startswith(PREFIX) and p.endswith("/") and
            "//" not in p for p in paths), "Unexpected shortcut paths.")

    def get(path):
        return Gio.Settings.new_with_path(SCHEMA + ".custom-keybinding", path)

    slot = get(SLOT)
    values = {key: slot.get_string(key) for key in VALUES}
    bindings = [get(p).get_string("binding") for p in paths if p != SLOT]
    updated = plan(action, paths, values, bindings)
    if action == "status":
        print("Configured, delivery unverified." if SLOT in paths else "Not configured.")
        return
    if action == "install" and values != VALUES:
        slot.delay()
        for key, value in VALUES.items():
            require(slot.set_string(key, value), "Shortcut settings locked.")
        slot.apply()
        Gio.Settings.sync()
        require(all(slot.get_string(k) == v for k, v in VALUES.items()), "Slot write failed.")
    if updated != paths:
        require(parent.get_strv(LIST) == paths and parent.set_strv(LIST, updated),
                "Shortcut list locked or changed. Inspect before retrying.")
        Gio.Settings.sync()
        require(parent.get_strv(LIST) == updated, "Shortcut list verification failed.")
    if action == "remove" and values == VALUES:
        require(SLOT not in parent.get_strv(LIST) and
                all(slot.get_string(k) == v for k, v in VALUES.items()), "Shortcut changed.")
        slot.delay()
        for key in VALUES:
            slot.reset(key)
        slot.apply()
        Gio.Settings.sync()
        require(not any(slot.get_string(k) for k in VALUES), "Shortcut reset failed.")


if __name__ == "__main__":
    main()
