//! The Linuwu-Sense attribute directory. Fixed candidates and attribute names
//! only, and the single write path for all of them.
//!
//! Interface reference: <https://github.com/0x7375646F/Linuwu-Sense>.
//! PHN16-73 reports that need `predator_v4=1`:
//! <https://github.com/0x7375646F/Linuwu-Sense/issues/126> and
//! <https://github.com/cleyton1986/predator-sense/issues/33>.

use super::driver_runtime::{reviewed_model, writable_attribute, LINUWU_SENSE_MODULE_PATH};
use crate::{
    domain::gate::{Gates, GATED},
    errors::PredatorResult,
};
use anyhow::Context;
use std::{
    fs::{self, File, OpenOptions},
    io::{ErrorKind, Read, Write},
    path::{Path, PathBuf},
};

const PREDATOR_DIR: &str = "/sys/devices/platform/acer-wmi/predator_sense";
const PREDATOR_DRIVER_DIR: &str =
    "/sys/module/linuwu_sense/drivers/platform:acer-wmi/acer-wmi/predator_sense";
pub(super) const NITRO_DIR: &str = "/sys/devices/platform/acer-wmi/nitro_sense";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Sense {
    Predator,
    Nitro,
}

impl Sense {
    fn dir(self) -> &'static str {
        match self {
            Self::Predator => PREDATOR_DIR,
            Self::Nitro => NITRO_DIR,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Attribute {
    BatteryLimiter,
    BootAnimationSound,
    BacklightTimeout,
    FanSpeed,
    LcdOverride,
    UsbCharging,
    /// High-impact. Only `adapters::battery` writes it, with its own gate.
    BatteryCalibration,
}

impl Attribute {
    const fn name(self) -> &'static str {
        match self {
            Self::BatteryLimiter => "battery_limiter",
            Self::BootAnimationSound => "boot_animation_sound",
            Self::BacklightTimeout => "backlight_timeout",
            Self::FanSpeed => "fan_speed",
            Self::LcdOverride => "lcd_override",
            Self::UsbCharging => "usb_charging",
            Self::BatteryCalibration => "battery_calibration",
        }
    }

    // Only the three original toggles are used on the Nitro path.
    const fn requires_predator(self) -> bool {
        matches!(
            self,
            Self::FanSpeed | Self::LcdOverride | Self::UsbCharging | Self::BatteryCalibration
        )
    }
}

fn probe(path: &str) -> PredatorResult<Option<PathBuf>> {
    match fs::canonicalize(path) {
        Ok(path) => Ok(Some(path)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => anyhow::bail!("Cannot verify the driver directory ({e})."),
    }
}

// Arguments are canonical locations, `None` when a candidate is absent.
fn select(
    module_loaded: bool,
    model: &str,
    predator: &[Option<PathBuf>],
    nitro: Option<PathBuf>,
) -> PredatorResult<Sense> {
    anyhow::ensure!(module_loaded, "linuwu_sense is not loaded.");
    anyhow::ensure!(
        predator
            .iter()
            .flatten()
            .all(|p| p.as_path() == Path::new(PREDATOR_DIR))
            && nitro.as_deref().is_none_or(|p| p == Path::new(NITRO_DIR)),
        "Driver directory identity could not be verified."
    );
    match (predator.iter().any(Option::is_some), nitro.is_some()) {
        (true, true) => anyhow::bail!("Conflicting predator_sense and nitro_sense directories."),
        (true, false) => {
            anyhow::ensure!(
                reviewed_model(model),
                "predator_sense control is restricted to PHN16-73."
            );
            Ok(Sense::Predator)
        }
        (false, true) => Ok(Sense::Nitro),
        (false, false) => anyhow::bail!("No predator_sense or nitro_sense directory."),
    }
}

pub fn resolve() -> PredatorResult<Sense> {
    select(
        Path::new(LINUWU_SENSE_MODULE_PATH).exists(),
        &fs::read_to_string("/sys/class/dmi/id/product_name").unwrap_or_default(),
        &[probe(PREDATOR_DIR)?, probe(PREDATOR_DRIVER_DIR)?],
        probe(NITRO_DIR)?,
    )
}

/// Presence only. It says nothing about identity, model or conflicts.
pub fn predator_present() -> bool {
    Path::new(PREDATOR_DIR).exists() || Path::new(PREDATOR_DRIVER_DIR).exists()
}

fn locate(attribute: Attribute) -> PredatorResult<(Sense, String)> {
    let sense = resolve()?;
    anyhow::ensure!(
        sense == Sense::Predator || !attribute.requires_predator(),
        "This attribute is supported only under predator_sense."
    );
    Ok((sense, format!("{}/{}", sense.dir(), attribute.name())))
}

pub(super) fn read(attribute: Attribute) -> PredatorResult<String> {
    let (_, path) = locate(attribute)?;
    let mut text = String::new();
    File::open(path)
        .and_then(|file| file.take(65).read_to_string(&mut text))
        .with_context(|| format!("Cannot read driver attribute {}.", attribute.name()))?;
    anyhow::ensure!(
        text.len() <= 64,
        "Oversized driver attribute {}.",
        attribute.name()
    );
    Ok(text.trim().to_owned())
}

// The Nitro toggles predate the gates and keep their original behavior.
fn gate_open(sense: Sense, attribute: Attribute, gates: Gates) -> bool {
    match attribute {
        Attribute::FanSpeed => gates.fan,
        // Never opened by the general settings gate.
        Attribute::BatteryCalibration => gates.battery_calibration,
        _ => sense == Sense::Nitro || gates.settings,
    }
}

fn writable_path(attribute: Attribute) -> PredatorResult<String> {
    let (sense, path) = locate(attribute)?;
    anyhow::ensure!(writable_attribute(&path), "Driver attribute is read-only.");
    anyhow::ensure!(gate_open(sense, attribute, Gates::compiled()), GATED);
    Ok(path)
}

/// Read-only preflight for capability reporting, the CLI and the helper.
pub fn ensure_writable(attribute: Attribute) -> PredatorResult<()> {
    writable_path(attribute).map(|_| ())
}

/// Only typed adapters call this, from the helper inside the lifecycle guard.
pub(super) fn write(attribute: Attribute, value: &str) -> PredatorResult<()> {
    let path = writable_path(attribute)?;
    let mut file = OpenOptions::new()
        .write(true)
        .open(path)
        .with_context(|| format!("Cannot open {} for writing.", attribute.name()))?;
    write_once(&mut file, value)
        .with_context(|| format!("Driver write unverified for {}.", attribute.name()))
}

// Each sysfs write is a separate request. Never send a partial suffix as
// another command. The caller retains its lifecycle marker on any error.
fn write_once(file: &mut impl Write, value: &str) -> PredatorResult<()> {
    let line = format!("{value}\n");
    anyhow::ensure!(
        file.write(line.as_bytes())? == line.len(),
        "Incomplete attribute write."
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn short_attribute_write_never_retries() {
        struct Short(usize);
        impl Write for Short {
            fn write(&mut self, _: &[u8]) -> std::io::Result<usize> {
                self.0 += 1;
                Ok(1)
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        let mut sink = Short(0);
        assert!(write_once(&mut sink, "30").is_err());
        assert_eq!(sink.0, 1);
        let mut bytes = Vec::new();
        write_once(&mut bytes, "0").unwrap();
        assert_eq!(bytes, b"0\n");
    }

    #[test]
    fn selection_rejects_conflicts_foreign_paths_and_other_models() {
        let predator = Some(PathBuf::from(PREDATOR_DIR));
        let nitro = Some(PathBuf::from(NITRO_DIR));
        let other = Some(PathBuf::from("/tmp/predator_sense"));
        let model = "Predator PHN16-73";
        // Both predator candidates name the same directory.
        assert_eq!(
            select(true, model, &[predator.clone(), predator.clone()], None).unwrap(),
            Sense::Predator
        );
        assert_eq!(
            select(true, "Nitro", &[None, None], nitro.clone()).unwrap(),
            Sense::Nitro
        );
        assert!(select(false, model, &[predator.clone(), None], None).is_err());
        assert!(select(true, model, &[predator.clone(), None], nitro).is_err());
        assert!(select(true, model, &[predator.clone(), other.clone()], None).is_err());
        assert!(select(true, model, &[None, None], other).is_err());
        assert!(select(true, "Predator PHN16-72", &[predator, None], None).is_err());
        assert!(select(true, model, &[None, None], None).is_err());
    }

    #[test]
    fn new_writes_stay_closed_without_their_gate() {
        for attribute in [
            Attribute::BatteryLimiter,
            Attribute::FanSpeed,
            Attribute::LcdOverride,
            Attribute::UsbCharging,
            Attribute::BatteryCalibration,
        ] {
            assert!(!gate_open(Sense::Predator, attribute, Gates::NONE));
            assert!(gate_open(Sense::Predator, attribute, Gates::ALL));
        }
        assert!(gate_open(
            Sense::Nitro,
            Attribute::BootAnimationSound,
            Gates::NONE
        ));
        // The general settings gate never opens calibration.
        let settings_only = Gates {
            settings: true,
            ..Gates::NONE
        };
        assert!(!gate_open(
            Sense::Predator,
            Attribute::BatteryCalibration,
            settings_only
        ));
        assert!(Attribute::BatteryCalibration.requires_predator());
    }
}
