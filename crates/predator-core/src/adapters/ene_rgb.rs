//! ENEK5130 lighting candidate. See docs/backend-ene-rgb.md for evidence and limits.
//! Only the gated lifecycle-v2 helper may dispatch. There is no state readback.

use crate::{domain::rgb::RgbColor, errors::PredatorResult};
use anyhow::{bail, ensure};

const PRODUCT: &str = "Predator PHN16-73";
const HID_ID: &str = "0018:00000CF2:00005130";
const HID_NAME: &str = "ENEK5130:00 0CF2:5130";

type Report = [u8; 11];

#[derive(Clone, Copy)]
struct A4Output {
    encoded: Report,
    requested: RgbColor,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
enum Target {
    Keyboard = 0x21,
    Lid = 0x83,
    Button = 0x65,
}

impl Target {
    fn accessory(name: &str) -> PredatorResult<Self> {
        match name {
            "lid" => Ok(Self::Lid),
            "button" => Ok(Self::Button),
            _ => bail!("Expected ENE target lid or button"),
        }
    }

    fn zones(self) -> u8 {
        match self {
            Self::Keyboard => 4,
            Self::Lid | Self::Button => 1,
        }
    }
}

const STATIC: u8 = 0x02;
const BREATHING: u8 = 0x04;
const NEON: u8 = 0x05;

pub fn static_report(zone: u8, color: RgbColor, brightness: u8) -> PredatorResult<[u8; 11]> {
    ensure!((1..=4).contains(&zone), "Expected keyboard zone 1–4");
    let mask = 1 << (zone - 1);
    report(Target::Keyboard, STATIC, color, brightness, 0, 0, mask)
}

pub fn keyboard_static_report(color: RgbColor, brightness: u8) -> PredatorResult<[u8; 11]> {
    report(Target::Keyboard, STATIC, color, brightness, 0, 0, 0x000f)
}

pub fn effect_report(
    effect: &str,
    color: RgbColor,
    brightness: u8,
    speed: u8,
    direction: u8,
) -> PredatorResult<[u8; 11]> {
    let mode = match effect {
        "breathing" => BREATHING,
        "neon" => NEON,
        "wave" => 0x07,
        "zoom" => 0x09,
        "meteor" => 0x0a,
        "twinkling" => 0x0b,
        _ => bail!("Unsupported keyboard effect"),
    };
    ensure!((1..=9).contains(&speed), "Expected effect speed 1–9");
    if effect == "wave" {
        ensure!(matches!(direction, 1 | 2), "Expected wave direction 1 or 2");
    } else {
        ensure!(direction == 0, "Only wave accepts a direction");
    }
    report(
        Target::Keyboard,
        mode,
        color,
        brightness,
        speed,
        direction,
        0x0f,
    )
}

fn report(
    target: Target,
    mode: u8,
    color: RgbColor,
    brightness: u8,
    speed: u8,
    direction: u8,
    mask: u16,
) -> PredatorResult<Report> {
    ensure!(target != Target::Button, "ENE button writes are blocked");
    ensure!(brightness <= 100, "Expected brightness 0–100");
    let RgbColor { r, g, b } = color;
    let [low, high] = mask.to_le_bytes();
    Ok([
        0xa4,
        target as u8,
        mode,
        brightness,
        speed,
        direction,
        r,
        g,
        b,
        low,
        high,
    ])
}

fn lid_static(color: RgbColor, brightness: u8) -> PredatorResult<Report> {
    // AN16S-61 protocol notes specify direction 1 for the single cover LED.
    report(Target::Lid, STATIC, color, brightness, 0, 1, 0x0001)
}

fn exact_model(product: &str) -> bool {
    product.strip_suffix('\n').unwrap_or(product) == PRODUCT
}

fn matches_ene(uevent: &str) -> PredatorResult<bool> {
    let mut id = None;
    let mut name = None;
    for line in uevent.split('\n') {
        if let Some(value) = line.strip_prefix("HID_ID=") {
            ensure!(id.replace(value).is_none(), "Duplicate HID_ID");
        } else if let Some(value) = line.strip_prefix("HID_NAME=") {
            ensure!(name.replace(value).is_none(), "Duplicate HID_NAME");
        }
    }
    ensure!(id.is_some_and(|s| !s.is_empty()), "Missing HID_ID");
    let matches_id = id == Some(HID_ID);
    ensure!(
        matches_id == (name == Some(HID_NAME)),
        "Conflicting ENE identity"
    );
    Ok(matches_id)
}

/// Check metadata only. Never open a hidraw device during discovery.
pub fn discover() -> PredatorResult<()> {
    platform::candidate().map(|_| ())
}

/// Dispatch a single zone. Success only acknowledges transport.
pub fn send_static(zone: u8, color: RgbColor, brightness: u8) -> PredatorResult<()> {
    dispatch(
        Target::Keyboard,
        Some(A4Output {
            encoded: static_report(zone, color, brightness)?,
            requested: color,
        }),
    )?;
    // Keep spacing between individual zone writes, including preset steps.
    std::thread::sleep(std::time::Duration::from_millis(20));
    Ok(())
}

/// Dispatch a single static report addressed to all four keyboard zones.
pub fn send_keyboard_static(color: RgbColor, brightness: u8) -> PredatorResult<()> {
    dispatch(
        Target::Keyboard,
        Some(A4Output {
            encoded: keyboard_static_report(color, brightness)?,
            requested: color,
        }),
    )
}

/// Dispatch one whole-keyboard effect. Success only acknowledges transport.
pub fn send_effect(
    effect: &str,
    color: RgbColor,
    brightness: u8,
    speed: u8,
    direction: u8,
) -> PredatorResult<()> {
    dispatch(
        Target::Keyboard,
        Some(A4Output {
            encoded: effect_report(effect, color, brightness, speed, direction)?,
            requested: color,
        }),
    )
}

/// Explicit privileged probe. A2 changes the selected target. Never use this
/// in metadata discovery, preflight or polling. Success only confirms a reply.
pub fn discover_target(target: &str) -> PredatorResult<()> {
    dispatch(Target::accessory(target)?, None)
}

/// A single lid zone. There is no PHN16-73 button static protocol evidence.
pub fn send_target_static(target: &str, color: RgbColor, brightness: u8) -> PredatorResult<()> {
    ensure!(
        Target::accessory(target)? == Target::Lid,
        "ENE button is probe-only"
    );
    dispatch(
        Target::Lid,
        Some(A4Output {
            encoded: lid_static(color, brightness)?,
            requested: color,
        }),
    )
}

/// A bitmap alone cannot establish safe animation on a single LED.
pub fn send_target_effect(
    target: &str,
    effect: &str,
    color: RgbColor,
    brightness: u8,
    speed: u8,
    direction: u8,
) -> PredatorResult<()> {
    let _ = (effect, color, brightness, speed, direction);
    ensure!(
        Target::accessory(target)? == Target::Lid,
        "ENE button is probe-only"
    );
    bail!("ENE lid animation blocked: no verified safe single-LED effect packet")
}

fn validation_enabled(candidate: bool, validation: Option<&str>) -> bool {
    candidate && validation == Some("1")
}

/// Pure helper preflight. No metadata access, open, selector or other I/O.
pub fn ensure_dispatch_ready() -> PredatorResult<()> {
    ensure!(
        validation_enabled(
            cfg!(feature = "candidate-lighting"),
            option_env!("PREDATOR_ENE_RGB_VALIDATION")
        ),
        "ENE lighting validation is disabled in this build"
    );
    Ok(())
}

fn dispatch(target: Target, output: Option<A4Output>) -> PredatorResult<()> {
    // Both interlocks apply even to a probe. The helper owns authorization
    // and the lifecycle lock for the entire exchange.
    ensure_target_ready(target)?;
    platform::dispatch(target, output)
}

fn ensure_target_ready(target: Target) -> PredatorResult<()> {
    ensure_dispatch_ready()?;
    ensure!(
        target == Target::Keyboard || cfg!(feature = "candidate-lighting-targets"),
        "ENE accessory validation is disabled in this build"
    );
    Ok(())
}

fn check_targets(list: Report, target: Target) -> PredatorResult<()> {
    ensure!(list[0] == 0xa1, "Expected ENE A1 target list");
    let count = usize::from(list[1]);
    ensure!((1..=3).contains(&count), "Invalid ENE target count");
    let ids = &list[2..2 + count];
    for (index, &id) in ids.iter().enumerate() {
        ensure!(
            [Target::Keyboard, Target::Lid, Target::Button]
                .iter()
                .any(|&known| known as u8 == id)
                && !ids[..index].contains(&id),
            "Unknown or duplicate ENE target"
        );
    }
    ensure!(
        list[2 + count..].iter().all(|&byte| byte == 0),
        "Unexpected data after ENE target list"
    );
    ensure!(ids.contains(&(target as u8)), "ENE target absent from A1");
    Ok(())
}

struct Capabilities {
    target: Target,
    modes: u32,
}

impl Capabilities {
    fn parse(target: Target, reply: Report) -> PredatorResult<Self> {
        ensure!(
            reply[0] == 0xa3 && reply[1] == target as u8,
            "Missing or mismatched ENE A3 response"
        );
        ensure!(reply[4] == target.zones(), "Unexpected ENE zone count");
        ensure!(reply[9..] == [0, 0], "Unexpected ENE A3 trailing data");
        let modes = u32::from_le_bytes([reply[5], reply[6], reply[7], reply[8]]);
        ensure!(modes != 0, "Empty ENE A3 mode bitmap");
        Ok(Self { target, modes })
    }

    fn check(&self, output: Report) -> PredatorResult<()> {
        ensure!(
            output[0] == 0xa4 && output[1] == self.target as u8,
            "ENE output target mismatch"
        );
        ensure!(output[3] <= 100, "Invalid ENE brightness");
        let (mode, speed, direction) = (output[2], output[4], output[5]);
        let mask = u16::from_le_bytes([output[9], output[10]]);
        let allowed = match (self.target, mode, speed, direction) {
            (Target::Keyboard, STATIC, 0, 0) => matches!(mask, 1 | 2 | 4 | 8 | 0x000f),
            (Target::Keyboard, BREATHING | NEON | 9 | 10 | 11, 1..=9, 0)
            | (Target::Keyboard, 7, 1..=9, 1 | 2) => mask == 0x000f,
            (Target::Lid, STATIC, 0, 1) => mask == 0x0001,
            _ => false,
        };
        ensure!(
            allowed,
            "Unsupported ENE target, mode, speed, direction or mask"
        );
        // Wire IDs are one-based. Only the bounded IDs above reach this shift.
        ensure!(
            self.modes & (1u32 << (mode - 1)) != 0,
            "Requested ENE mode absent from A3"
        );
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Feature {
    Targets,
    Select(Target),
    Capabilities,
    Apply(Report),
}

impl Feature {
    // PHN16-73 ENEK5130 report descriptor: numbered reports include the ID.
    fn len(self) -> usize {
        match self {
            Self::Targets => 5,
            Self::Select(_) => 2,
            Self::Capabilities => 9,
            Self::Apply(_) => 11,
        }
    }

    fn packet(self) -> Report {
        let mut bytes = [0; 11];
        match self {
            Self::Targets => bytes[0] = 0xa1,
            Self::Select(target) => {
                // A2 SET contains only the report ID and selected target.
                bytes[0] = 0xa2;
                bytes[1] = target as u8;
            }
            Self::Capabilities => bytes[0] = 0xa3,
            Self::Apply(output) => return output,
        }
        bytes
    }
}

// One open descriptor, no cached capabilities and no retry after any error.
fn exchange(
    target: Target,
    output: Option<Report>,
    mut transfer: impl FnMut(Feature) -> PredatorResult<(usize, Report)>,
) -> PredatorResult<()> {
    ensure!(
        target != Target::Button || output.is_none(),
        "ENE button is probe-only"
    );
    let mut complete = |feature: Feature| -> PredatorResult<Report> {
        let id = feature.packet()[0];
        let expected = feature.len();
        let (count, bytes) = transfer(feature).map_err(|error| {
            anyhow::anyhow!("ENE report {id:02X} failed (expected {expected} bytes): {error:#}")
        })?;
        ensure!(count == expected,
            "Incomplete ENE feature transfer: report {id:02X}, expected {expected}, returned {count}");
        Ok(bytes)
    };
    check_targets(complete(Feature::Targets)?, target)?;
    complete(Feature::Select(target))?;
    let caps = Capabilities::parse(target, complete(Feature::Capabilities)?)?;
    if let Some(output) = output {
        caps.check(output)?;
        complete(Feature::Apply(output))?;
    }
    Ok(())
}

#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
mod platform {
    use super::*;
    use std::{
        ffi::{c_int, c_ulong},
        fs::{self, File, Metadata, OpenOptions},
        io,
        os::{
            fd::AsRawFd,
            unix::fs::{FileTypeExt, MetadataExt, OpenOptionsExt},
        },
        path::PathBuf,
    };

    #[derive(PartialEq, Eq)]
    pub(super) struct Candidate {
        path: PathBuf,
        node: (u64, u64, u64),
    }

    fn node_id(meta: &Metadata) -> PredatorResult<(u64, u64, u64)> {
        ensure!(
            meta.file_type().is_char_device(),
            "Expected a hidraw character device"
        );
        Ok((meta.dev(), meta.ino(), meta.rdev()))
    }

    pub(super) fn candidate() -> PredatorResult<Candidate> {
        let product = fs::read_to_string("/sys/class/dmi/id/product_name")?;
        ensure!(
            exact_model(&product),
            "ENE keyboard requires Predator PHN16-73"
        );
        let mut found = None;
        for entry in fs::read_dir("/sys/class/hidraw")? {
            let entry = entry?;
            let name = entry.file_name();
            let index = name
                .to_str()
                .and_then(|s| s.strip_prefix("hidraw"))
                .and_then(|s| s.parse::<u32>().ok())
                .ok_or_else(|| anyhow::anyhow!("Invalid hidraw index"))?;
            let basename = format!("hidraw{index}");
            ensure!(
                name.to_str() == Some(basename.as_str()),
                "Noncanonical hidraw index"
            );
            let sys = entry.path();
            if !matches_ene(&fs::read_to_string(sys.join("device/uevent"))?)? {
                continue;
            }
            ensure!(found.is_none(), "Multiple ENE keyboards");
            let path = PathBuf::from("/dev").join(basename);
            let node = node_id(&super::super::node_metadata(&path)?)?;
            // Linux encodes the 12-bit major between the low and high minor bits.
            let dev = u32::try_from(node.2)?;
            let major = (dev >> 8) & 0xfff;
            let minor = (dev & 0xff) | ((dev >> 12) & 0xfff00);
            let expected = format!("{major}:{minor}\n");
            ensure!(
                fs::read_to_string(sys.join("dev"))? == expected,
                "hidraw device mismatch"
            );
            found = Some(Candidate { path, node });
        }
        found.ok_or_else(|| super::super::HidDiscoveryError::Absent.into())
    }

    // Linux x86_64 UAPI, <linux/hidraw.h>. RAWINFO and RAWNAME inspect kernel
    // identity on the open fd. Neither requests a feature report from the device.
    const HIDIOCGRAWINFO: c_ulong = 0x8008_4803;
    const HIDIOCGRAWNAME_256: c_ulong = 0x8100_4804;
    fn feature_ioctl(feature: Feature) -> c_ulong {
        let number = match feature {
            Feature::Targets | Feature::Capabilities => 0x07,
            Feature::Select(_) | Feature::Apply(_) => 0x06,
        };
        0xc000_4800 | ((feature.len() as c_ulong) << 16) | number
    }
    const O_NOFOLLOW: c_int = 0x20000;
    const O_NONBLOCK: c_int = 0x800;

    unsafe extern "C" {
        fn ioctl(fd: c_int, request: c_ulong, ...) -> c_int;
        fn geteuid() -> u32;
    }

    fn checked(result: c_int) -> io::Result<usize> {
        if result < 0 {
            Err(io::Error::last_os_error())
        } else {
            Ok(result as usize)
        }
    }

    fn revalidate(file: &File, original: &Candidate) -> PredatorResult<()> {
        ensure!(
            node_id(&file.metadata()?)? == original.node,
            "hidraw node changed"
        );
        let fd = file.as_raw_fd();
        let mut info = [0u8; 8];
        let mut name = [0u8; 256];
        // SAFETY: file owns fd throughout. Both writable buffers match the sizes
        // encoded in the requests. hidraw_devinfo is a native u32 and two u16s.
        let name_len = unsafe {
            checked(ioctl(fd, HIDIOCGRAWINFO, info.as_mut_ptr()))?;
            checked(ioctl(fd, HIDIOCGRAWNAME_256, name.as_mut_ptr()))?
        };
        ensure!(
            info == [0x18, 0, 0, 0, 0xf2, 0x0c, 0x30, 0x51]
                && name_len == HID_NAME.len() + 1
                && name.starts_with(HID_NAME.as_bytes())
                && name[HID_NAME.len()] == 0,
            "Unexpected open hidraw identity"
        );
        ensure!(
            candidate()? == *original,
            "ENE device changed during dispatch"
        );
        Ok(())
    }

    pub(super) fn dispatch(target: Target, output: Option<A4Output>) -> PredatorResult<()> {
        // SAFETY: Linux geteuid takes no arguments and returns a uid_t.
        ensure!(
            unsafe { geteuid() } == 0,
            "ENE requires the privileged helper"
        );
        let original = candidate()?;
        let file = OpenOptions::new()
            .read(true)
            .write(true)
            .custom_flags(O_NOFOLLOW | O_NONBLOCK)
            .open(&original.path)?;
        exchange(target, output.map(|report| report.encoded), |feature| {
            let request = feature_ioctl(feature);
            let mut packet = feature.packet();
            revalidate(&file, &original)?;
            if let (Feature::Apply(bytes), Some(report)) = (feature, output) {
                let RgbColor { r, g, b } = report.requested;
                crate::diagnostics::event(
                    "ene",
                    "a4_fields",
                    "start",
                    serde_json::json!({
                        "requestedRgb": [r, g, b],
                        "encodedBytes": bytes,
                        "target": bytes[1],
                        "mode": bytes[2],
                        "zoneMask": u16::from_le_bytes([bytes[9], bytes[10]]),
                        "brightness": bytes[3],
                        "speed": bytes[4],
                        "direction": bytes[5],
                    }),
                );
            }
            // SAFETY: file owns fd; the encoded length is bounded by the 11-byte buffer.
            // O_NONBLOCK cannot bound ioctl duration.
            let id = packet[0];
            crate::diagnostics::event(
                "ene",
                "feature_transfer",
                "start",
                serde_json::json!({"report": format!("{id:02X}"), "target": target as u8, "expectedBytes": feature.len()}),
            );
            let result = checked(unsafe { ioctl(file.as_raw_fd(), request, packet.as_mut_ptr()) });
            crate::diagnostics::event(
                "ene",
                "feature_transfer",
                if result.is_ok() { "result" } else { "error" },
                serde_json::json!({"report": format!("{id:02X}"), "target": target as u8, "expectedBytes": feature.len(), "returnedBytes": result.as_ref().ok(), "errno": result.as_ref().err().and_then(|e| e.raw_os_error())}),
            );
            Ok((result?, packet))
        })
    }
}

#[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
mod platform {
    use super::*;

    pub(super) fn candidate() -> PredatorResult<()> {
        bail!("ENE keyboard requires x86_64 Linux")
    }

    pub(super) fn dispatch(_: Target, _: Option<A4Output>) -> PredatorResult<()> {
        candidate()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RGB: RgbColor = RgbColor {
        r: 17,
        g: 34,
        b: 51,
    };

    // AN16S-61 observations from predator-sense issue 31, not PHN16-73.
    const TARGETS: Report = [0xa1, 3, 0x65, 0x21, 0x83, 0, 0, 0, 0, 0, 0];
    const KEYBOARD: Report = [0xa3, 0x21, 1, 9, 4, 0xfb, 7, 0, 0, 0, 0];
    const LID: Report = [0xa3, 0x83, 1, 5, 1, 0x1b, 0, 0, 0, 0, 0];
    const BUTTON: Report = [0xa3, 0x65, 1, 5, 1, 0x1b, 0, 0, 0, 0, 0];
    const LID_STATIC: Report = [0xa4, 0x83, 2, 100, 0, 1, 17, 34, 51, 1, 0];

    #[test]
    fn both_build_interlocks_are_required() {
        for flag in [None, Some("0"), Some("true"), Some("1 ")] {
            assert!(!validation_enabled(true, flag));
            assert!(!validation_enabled(false, flag));
        }
        let gates = crate::domain::gate::Gates::compiled();
        assert_eq!(
            ensure_target_ready(Target::Keyboard).is_ok(),
            gates.keyboard_sendable()
        );
        for target in [Target::Button, Target::Lid] {
            assert_eq!(
                ensure_target_ready(target).is_ok(),
                gates.targets_sendable()
            );
        }
        assert!(!validation_enabled(false, Some("1")));
        assert!(validation_enabled(true, Some("1")));
        assert_eq!(
            ensure_dispatch_ready().is_ok(),
            cfg!(feature = "candidate-lighting")
                && option_env!("PREDATOR_ENE_RGB_VALIDATION") == Some("1")
        );
    }

    #[test]
    fn a2_selects_only_the_requested_target_with_nine_padding_bytes() {
        for (target, id) in [
            (Target::Keyboard, 0x21),
            (Target::Lid, 0x83),
            (Target::Button, 0x65),
        ] {
            assert_eq!(
                Feature::Select(target).packet(),
                [0xa2, id, 0, 0, 0, 0, 0, 0, 0, 0, 0]
            );
        }
    }

    #[test]
    fn explicit_accessory_probes_end_at_a3() {
        for name in ["keyboard", "Lid", "lid ", "logo", "0x65", "all", ""] {
            assert!(Target::accessory(name).is_err());
        }
        for (name, reply) in [("lid", LID), ("button", BUTTON)] {
            let target = Target::accessory(name).unwrap();
            let mut trace = Vec::new();
            exchange(target, None, |feature| {
                trace.push(feature.packet());
                match feature {
                    Feature::Targets => Ok((feature.len(), TARGETS)),
                    Feature::Select(_) => Ok((feature.len(), feature.packet())),
                    Feature::Capabilities => Ok((feature.len(), reply)),
                    Feature::Apply(_) => panic!("probe sent A4"),
                }
            })
            .unwrap();
            assert_eq!(
                trace,
                [
                    [0xa1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [0xa2, reply[1], 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [0xa3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                ]
            );
        }
    }

    #[test]
    fn invalid_a1_never_selects() {
        for (index, value) in [
            (0, 0xa3),
            (1, 0),
            (1, 4),
            (1, 255),
            (1, 2),
            (2, 0x21),
            (2, 0),
            (3, 0xff),
            (10, 1),
        ] {
            let mut list = TARGETS;
            list[index] = value;
            assert!(exchange(Target::Lid, Some(LID_STATIC), |feature| {
                assert_eq!(feature, Feature::Targets);
                Ok((feature.len(), list))
            })
            .is_err());
        }
        let keyboard_only = [0xa1, 1, 0x21, 0, 0, 0, 0, 0, 0, 0, 0];
        assert!(check_targets(keyboard_only, Target::Keyboard).is_ok());
        assert!(check_targets(keyboard_only, Target::Lid).is_err());
    }

    #[test]
    fn each_write_requires_its_own_matching_advertisement() {
        let mut writes = 0;
        for (index, value) in [
            (0, 0xa3),
            (0, 0xa1),
            (1, 0x65),
            (4, 0),
            (4, 2),
            (5, 0),
            (5, 0x19),
            (9, 1),
            (10, 1),
        ] {
            let mut reply = LID;
            reply[index] = value;
            let mut trace = Vec::new();
            let result = exchange(Target::Lid, Some(LID_STATIC), |feature| {
                trace.push(feature);
                let bytes = match feature {
                    Feature::Targets => TARGETS,
                    Feature::Capabilities => reply,
                    Feature::Select(_) => feature.packet(),
                    Feature::Apply(packet) => {
                        writes += 1;
                        assert_eq!(packet, LID_STATIC);
                        packet
                    }
                };
                Ok((feature.len(), bytes))
            });
            assert_eq!(result.is_ok(), reply == LID);
            assert_eq!(
                trace[..3],
                [
                    Feature::Targets,
                    Feature::Select(Target::Lid),
                    Feature::Capabilities
                ]
            );
            assert_eq!(trace.len(), if reply == LID { 4 } else { 3 });
        }
        assert_eq!(writes, 1);
    }

    #[test]
    fn transport_failures_stop_at_the_failed_step() {
        for step in 1..=4 {
            for count in [None, Some(0), Some(1), Some(12)] {
                let mut calls = 0;
                let result = exchange(Target::Lid, Some(LID_STATIC), |feature| {
                    calls += 1;
                    let bytes = match feature {
                        Feature::Targets => TARGETS,
                        Feature::Capabilities => LID,
                        _ => feature.packet(),
                    };
                    if calls == step {
                        let Some(count) = count else {
                            bail!("transfer failed")
                        };
                        return Ok((count, bytes));
                    }
                    Ok((feature.len(), bytes))
                });
                assert!(result.is_err());
                assert_eq!(calls, step);
            }
        }
    }

    #[test]
    fn mode_bits_are_one_based_and_little_endian() {
        let keyboard = Capabilities::parse(Target::Keyboard, KEYBOARD).unwrap();
        assert_eq!(keyboard.modes, 0x07fb);
        keyboard.check(static_report(4, RGB, 50).unwrap()).unwrap();
        for effect in crate::domain::lighting::KEYBOARD_EFFECTS {
            let direction = if effect == "wave" { 1 } else { 0 };
            let output = effect_report(effect, RGB, 50, 1, direction).unwrap();
            keyboard.check(output).unwrap();
            let mut missing = KEYBOARD;
            missing[5 + usize::from((output[2] - 1) / 8)] &= !(1 << ((output[2] - 1) % 8));
            let caps = Capabilities::parse(Target::Keyboard, missing).unwrap();
            assert!(caps.check(output).is_err());
        }
        let mut high = LID;
        high[5..9].copy_from_slice(&[0, 0, 0x80, 1]);
        let caps = Capabilities::parse(Target::Lid, high).unwrap();
        assert_eq!(caps.modes, 0x0180_0000);
        assert!(caps.check(LID_STATIC).is_err());
    }

    #[test]
    fn single_bit_advertisements_distinguish_mode_ids_from_bit_offsets() {
        let mut reply = KEYBOARD;
        for (output, bytes, shifted) in [
            (static_report(1, RGB, 50).unwrap(), [2, 0], [4, 0]),
            (
                effect_report("zoom", RGB, 50, 1, 0).unwrap(),
                [0, 1],
                [0, 2],
            ),
        ] {
            for (bitmap, expected) in [(bytes, true), (shifted, false)] {
                reply[5..7].copy_from_slice(&bitmap);
                let caps = Capabilities::parse(Target::Keyboard, reply).unwrap();
                assert_eq!(caps.check(output).is_ok(), expected);
            }
        }
    }

    #[test]
    fn keyboard_rejects_wrong_zone_field_and_malformed_a4() {
        let mut reply = KEYBOARD;
        reply[3] = 4;
        reply[4] = 9;
        assert!(Capabilities::parse(Target::Keyboard, reply).is_err());
        let caps = Capabilities::parse(Target::Keyboard, KEYBOARD).unwrap();
        for (index, value) in [(2, 1), (3, 101), (4, 1), (5, 1), (9, 0), (9, 3), (10, 1)] {
            let mut invalid = static_report(1, RGB, 50).unwrap();
            invalid[index] = value;
            assert!(caps.check(invalid).is_err());
        }
        for (index, value) in [(4, 0), (4, 10), (5, 0), (5, 3), (9, 1), (10, 1)] {
            let mut invalid = effect_report("wave", RGB, 50, 1, 1).unwrap();
            invalid[index] = value;
            assert!(caps.check(invalid).is_err());
        }
    }

    #[test]
    fn lid_accepts_only_single_zone_static_with_direction_one() {
        let caps = Capabilities::parse(Target::Lid, LID).unwrap();
        assert_eq!(caps.modes, 0x1b);
        assert_eq!(lid_static(RGB, 100).unwrap(), LID_STATIC);
        assert!(lid_static(RGB, 101).is_err());
        caps.check(LID_STATIC).unwrap();
        for mode in [BREATHING, NEON] {
            let animated = [0xa4, 0x83, mode, 50, 1, 0, 17, 34, 51, 1, 0];
            assert!(caps.check(animated).is_err());
        }
        for (index, value) in [
            (0, 0xa2),
            (1, 0x21),
            (2, 0),
            (2, 1),
            (2, 255),
            (4, 1),
            (5, 0),
            (5, 2),
            (9, 0),
            (9, 2),
            (10, 1),
        ] {
            let mut invalid = LID_STATIC;
            invalid[index] = value;
            assert!(caps.check(invalid).is_err());
        }
    }

    #[test]
    fn button_bitmap_cannot_authorize_any_output() {
        let caps = Capabilities::parse(Target::Button, BUTTON).unwrap();
        for mode in [1, STATIC, BREATHING, NEON] {
            assert!(report(Target::Button, mode, RGB, 50, 0, 0, 1).is_err());
            let mut output = LID_STATIC;
            output[1] = 0x65;
            output[2] = mode;
            assert!(caps.check(output).is_err());
            assert!(exchange(Target::Button, Some(output), |_| panic!("device access")).is_err());
        }
    }

    #[test]
    fn static_uses_only_one_zone() {
        for (zone, mask) in [(1, 1), (2, 2), (3, 4), (4, 8)] {
            assert_eq!(
                static_report(zone, RGB, 100).unwrap(),
                [0xa4, 0x21, 2, 100, 0, 0, 17, 34, 51, mask, 0]
            );
        }
        assert!(static_report(1, RGB, 0).is_ok());
        for zone in [0, 5, 255] {
            assert!(static_report(zone, RGB, 10).is_err());
        }
        assert!(static_report(1, RGB, 101).is_err());
    }

    #[test]
    fn effect_bytes_and_directions() {
        for (effect, mode) in [
            ("breathing", 4),
            ("neon", 5),
            ("zoom", 9),
            ("meteor", 10),
            ("twinkling", 11),
        ] {
            assert_eq!(
                effect_report(effect, RGB, 0, 1, 0).unwrap(),
                [0xa4, 0x21, mode, 0, 1, 0, 17, 34, 51, 15, 0]
            );
            assert!(effect_report(effect, RGB, 50, 1, 1).is_err());
        }
        for direction in [1, 2] {
            assert_eq!(
                effect_report("wave", RGB, 100, 9, direction).unwrap(),
                [0xa4, 0x21, 7, 100, 9, direction, 17, 34, 51, 15, 0]
            );
        }
        for effect in ["static", "Wave", "wave ", "unknown"] {
            assert!(effect_report(effect, RGB, 50, 1, 0).is_err());
            assert!(effect_report(effect, RGB, 50, 1, 1).is_err());
        }
        for (brightness, speed, direction) in
            [(101, 1, 1), (1, 0, 1), (1, 10, 1), (1, 1, 0), (1, 1, 3)]
        {
            assert!(effect_report("wave", RGB, brightness, speed, direction).is_err());
        }
    }

    #[test]
    fn identity_requires_exact_unambiguous_metadata() {
        assert!(exact_model("Predator PHN16-73\n"));
        for product in [
            "PHN16-73",
            "Other PHN16-73",
            "Predator PHN16-73X",
            "Predator PHN16-73\n\n",
        ] {
            assert!(!exact_model(product));
        }
        let valid = "HID_NAME=ENEK5130:00 0CF2:5130\nHID_ID=0018:00000CF2:00005130\n";
        assert!(matches_ene(valid).unwrap());
        assert!(!matches_ene("HID_ID=0003:00001234:00005678\nHID_NAME=Mouse\n").unwrap());
        assert!(matches_ene("").is_err());
        assert!(matches_ene(&format!("HID_ID={HID_ID}\n")).is_err());
        assert!(matches_ene(&valid.replace("0018:", "0003:")).is_err());
        assert!(matches_ene(&valid.replace("5130:00", "5130:01")).is_err());
        assert!(matches_ene(&format!("{valid}HID_NAME={HID_NAME}\n")).is_err());
        assert!(matches_ene(&format!("{valid}HID_ID={HID_ID}\n")).is_err());
    }
}
