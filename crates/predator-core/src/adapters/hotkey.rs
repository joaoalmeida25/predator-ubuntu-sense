//! Read-only consumer for one report from one device. See `domain::hotkey`.
//!
//! Discovery reads metadata only. The reader opens the exact hidraw node
//! read-only and nonblocking, never sends a report, never grabs, and keeps
//! nothing it reads except the yes/no result of the exact match. It is
//! compiled out of reach unless `candidate-hotkeys` is enabled, and the
//! session must already have read access to that node. This project installs
//! no rule granting it. See docs/backend-automation.md.

use super::{driver_runtime::reviewed_model, telemetry::read};
use crate::{
    domain::{
        gate::{Gates, GATED},
        hotkey::{classify, match_hid_id, HotkeyEvent},
    },
    errors::PredatorResult,
};
use anyhow::{bail, ensure};
use std::{fs, path::Path};

pub const WMI_HOTKEYS_NAME: &str = "Acer WMI hotkeys";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HotkeyDevice {
    pub node: String,
    pub bus: String,
    rdev: u64,
    inode: u64,
}

fn hid_id(uevent: &str) -> PredatorResult<Option<String>> {
    let mut id = None;
    for line in uevent.split('\n') {
        if let Some(value) = line.strip_prefix("HID_ID=") {
            ensure!(id.replace(value).is_none(), "Duplicate HID_ID");
        }
    }
    ensure!(id.is_some_and(|s| !s.is_empty()), "Missing HID_ID");
    Ok(id.and_then(match_hid_id).map(str::to_owned))
}

/// Metadata only. Requires the reviewed model and exactly one matching node.
pub fn discover() -> PredatorResult<HotkeyDevice> {
    platform::discover()
}

/// Whether the WMI hotkey input device exists. Its key mapping is a gap, so
/// nothing consumes it. Reads names only.
pub fn wmi_hotkeys_present() -> bool {
    fs::read_dir("/sys/class/input")
        .into_iter()
        .flatten()
        .take(512)
        .flatten()
        .any(|entry| {
            let name = entry.file_name();
            name.to_str().is_some_and(|n| n.starts_with("input"))
                && read(entry.path().join("name")).as_deref() == Some(WMI_HOTKEYS_NAME)
        })
}

fn matches_raw_info(bus: &str, info: [u8; 8]) -> bool {
    let [a, b, c, d, ..] = info;
    u32::from_str_radix(bus, 16).ok() == Some(u32::from_le_bytes([a, b, c, d]))
        && info[4..] == [0x25, 0x10, 0x4b, 0x17]
}

/// Metadata-only permission check. Opening still checks the actual descriptor.
pub(super) fn readable(device: &HotkeyDevice) -> bool {
    platform::readable(device)
}

pub struct ModeKeyReader {
    file: fs::File,
    pub device: HotkeyDevice,
}

impl ModeKeyReader {
    /// Opens the node read-only. Gated at build time.
    pub fn open() -> PredatorResult<Self> {
        ensure!(Gates::compiled().hotkeys, GATED);
        let device = discover()?;
        ensure!(
            readable(&device),
            "Existing unprivileged read access to the mode key node is required."
        );
        let file = platform::open(&device)?;
        Ok(Self { file, device })
    }

    /// Drains at most 32 pending reports without blocking. Returns whether the
    /// exact mode key report was among them. Other bytes are overwritten.
    pub fn poll(&mut self) -> PredatorResult<Option<HotkeyEvent>> {
        use std::io::{ErrorKind, Read};
        let mut buffer = [0u8; 64];
        let mut found = None;
        for _ in 0..32 {
            match self.file.read(&mut buffer) {
                Ok(0) => bail!("Hotkey device closed."),
                Ok(n) => found = found.or(classify(&buffer[..n])),
                Err(e) if e.kind() == ErrorKind::WouldBlock => break,
                Err(e) if e.kind() == ErrorKind::Interrupted => continue,
                Err(e) => return Err(e.into()),
            }
            buffer.fill(0);
        }
        buffer.fill(0);
        Ok(found)
    }
}

#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
mod platform {
    use super::*;
    use std::{
        fs::OpenOptions,
        os::unix::fs::{FileTypeExt, MetadataExt, OpenOptionsExt},
    };

    // Linux x86_64 open(2) flags.
    const O_NOFOLLOW: i32 = 0x20000;
    const O_NONBLOCK: i32 = 0x800;

    pub(super) fn discover() -> PredatorResult<HotkeyDevice> {
        let product = fs::read_to_string("/sys/class/dmi/id/product_name")?;
        ensure!(
            reviewed_model(&product),
            "Mode key support is restricted to PHN16-73."
        );
        let mut found = None;
        for (index, entry) in fs::read_dir("/sys/class/hidraw")?.enumerate() {
            ensure!(index < 256, "Cannot establish unique HID identity");
            let entry = entry?;
            let name = entry.file_name();
            let Some(name) = name.to_str() else { continue };
            let Some(index) = name
                .strip_prefix("hidraw")
                .and_then(|s| s.parse::<u32>().ok())
            else {
                continue;
            };
            ensure!(
                name == format!("hidraw{index}"),
                "Noncanonical hidraw index"
            );
            let sys = entry.path();
            let Some(bus) = hid_id(&fs::read_to_string(sys.join("device/uevent"))?)? else {
                continue;
            };
            ensure!(found.is_none(), "Multiple Acer EC HID devices");
            let node = format!("/dev/hidraw{index}");
            let meta = super::super::node_metadata(&node)?;
            ensure!(
                meta.file_type().is_char_device(),
                "Expected a hidraw character device"
            );
            let dev = u32::try_from(meta.rdev())?;
            let major = (dev >> 8) & 0xfff;
            let minor = (dev & 0xff) | ((dev >> 12) & 0xfff00);
            ensure!(
                fs::read_to_string(sys.join("dev"))? == format!("{major}:{minor}\n"),
                "hidraw device mismatch"
            );
            found = Some(HotkeyDevice {
                node,
                bus,
                rdev: meta.rdev(),
                inode: meta.ino(),
            });
        }
        found.ok_or_else(|| super::super::HidDiscoveryError::Absent.into())
    }

    pub(super) fn readable(device: &HotkeyDevice) -> bool {
        unsafe extern "C" {
            fn access(path: *const std::ffi::c_char, mode: i32) -> i32;
            fn getuid() -> u32;
            fn geteuid() -> u32;
        }
        let Ok(path) = std::ffi::CString::new(device.node.as_str()) else {
            return false;
        };
        // SAFETY: stable NUL-terminated path, R_OK only. No device open.
        unsafe { getuid() != 0 && getuid() == geteuid() && access(path.as_ptr(), 4) == 0 }
    }

    pub(super) fn open(device: &HotkeyDevice) -> PredatorResult<fs::File> {
        use std::os::fd::AsRawFd;
        unsafe extern "C" {
            fn ioctl(fd: i32, request: std::ffi::c_ulong, ...) -> i32;
            fn geteuid() -> u32;
        }
        // SAFETY: geteuid takes no arguments.
        ensure!(
            unsafe { geteuid() } != 0,
            "Use an unprivileged session for observation."
        );
        let file = OpenOptions::new()
            .read(true)
            .custom_flags(O_NOFOLLOW | O_NONBLOCK)
            .open(Path::new(&device.node))?;
        let meta = file.metadata()?;
        ensure!(
            meta.file_type().is_char_device()
                && meta.rdev() == device.rdev
                && meta.ino() == device.inode,
            "Hotkey node changed before opening"
        );
        // Linux x86_64 HIDIOCGRAWINFO reads kernel metadata only.
        let mut info = [0u8; 8];
        // SAFETY: fd stays open and the ioctl encodes an eight-byte output.
        let result = unsafe { ioctl(file.as_raw_fd(), 0x8008_4803, info.as_mut_ptr()) };
        ensure!(
            result == 0 && matches_raw_info(&device.bus, info) && discover()? == *device,
            "Cannot confirm dedicated Acer EC HID identity"
        );
        Ok(file)
    }
}

#[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
mod platform {
    use super::*;

    pub(super) fn discover() -> PredatorResult<HotkeyDevice> {
        bail!("Mode key support requires x86_64 Linux")
    }

    pub(super) fn readable(_: &HotkeyDevice) -> bool {
        false
    }

    pub(super) fn open(_: &HotkeyDevice) -> PredatorResult<fs::File> {
        bail!("Mode key support requires x86_64 Linux")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn descriptor_identity_must_match_metadata() {
        let info = [24, 0, 0, 0, 0x25, 0x10, 0x4b, 0x17];
        assert!(matches_raw_info("0018", info));
        assert!(!matches_raw_info("0003", info));
        assert!(!matches_raw_info("0018", [24, 0, 0, 0, 0xf2, 12, 48, 81]));
    }

    #[test]
    fn uevent_identity_is_exact_and_unambiguous() {
        let valid = "DRIVER=hid-generic\nHID_ID=0018:00001025:0000174B\nHID_NAME=x\n";
        assert_eq!(hid_id(valid).unwrap().as_deref(), Some("0018"));
        assert_eq!(hid_id("HID_ID=0018:00000CF2:00005130\n").unwrap(), None);
        assert!(hid_id("").is_err());
        assert!(hid_id(&format!("{valid}HID_ID=0018:00001025:0000174B\n")).is_err());
    }
}
