import unittest
import sense_shortcut as shortcut


class ShortcutTests(unittest.TestCase):
    def test_only_unmodified_code_425(self):
        shortcut.check_mapping([(433, 0)])
        for entries in [[], [(425, 0)], [(433, 1)], [(433, 0), (434, 0)]]:
            with self.assertRaises(RuntimeError):
                shortcut.check_mapping(entries)

    def test_conflicting_service_does_not_get_replaced(self):
        shortcut.check_service(["ActiveState=inactive", "LoadState=loaded", "UnitFileState=disabled"])
        shortcut.check_service(["ActiveState=inactive", "LoadState=not-found"])
        for lines in [[], ["ActiveState=active", "LoadState=loaded", "UnitFileState=disabled"],
                      ["ActiveState=inactive", "LoadState=loaded", "UnitFileState=enabled"]]:
            with self.assertRaises(RuntimeError):
                shortcut.check_service(lines)

    def test_no_clobber_and_reversible(self):
        paths = [shortcut.PREFIX + "custom0/"]
        installed = shortcut.plan("install", paths, {}, ["<Control>a"])
        self.assertEqual(installed, paths + [shortcut.SLOT])
        self.assertEqual(shortcut.plan("install", installed, shortcut.VALUES, []), installed)
        self.assertEqual(shortcut.plan("remove", installed, shortcut.VALUES, []), paths)
        for action in ["install", "remove"]:
            with self.assertRaises(RuntimeError):
                shortcut.plan(action, installed, {"command": "other"}, [])
        with self.assertRaises(RuntimeError):
            shortcut.plan("install", paths, {}, [shortcut.KEY])


if __name__ == "__main__":
    unittest.main()
