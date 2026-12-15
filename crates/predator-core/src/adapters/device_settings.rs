//! Typed settings below the verified sense directory.
//!
//! `usb_charging` thresholds and `lcd_override` booleans follow the upstream
//! description at <https://github.com/0x7375646F/Linuwu-Sense>. They have not
//! been confirmed on the target machine. `battery_calibration` is deliberately
//! absent: it starts a long charge cycle that this application cannot supervise.

use super::sense::{self, Attribute};
use crate::{domain::control::USB_CHARGING_LEVELS, errors::PredatorResult};
use anyhow::Context;

pub fn get_boot_animation_sound() -> PredatorResult<bool> {
    read_bool(Attribute::BootAnimationSound)
}

pub fn set_boot_animation_sound(enabled: bool) -> PredatorResult<()> {
    set_bool(
        Attribute::BootAnimationSound,
        enabled,
        "boot animation sound",
    )
}

pub fn get_backlight_timeout() -> PredatorResult<bool> {
    read_bool(Attribute::BacklightTimeout)
}

pub fn set_backlight_timeout(enabled: bool) -> PredatorResult<()> {
    set_bool(Attribute::BacklightTimeout, enabled, "backlight timeout")
}

pub fn get_lcd_override() -> PredatorResult<bool> {
    read_bool(Attribute::LcdOverride)
}

pub fn set_lcd_override(enabled: bool) -> PredatorResult<()> {
    set_bool(Attribute::LcdOverride, enabled, "LCD override")
}

fn parse_usb_charging(value: &str) -> PredatorResult<u8> {
    USB_CHARGING_LEVELS
        .into_iter()
        .find(|level| level.to_string() == value)
        .ok_or_else(|| anyhow::anyhow!("Unrecognized usb_charging value."))
}

pub fn get_usb_charging() -> PredatorResult<u8> {
    parse_usb_charging(&sense::read(Attribute::UsbCharging)?)
}

pub fn set_usb_charging(level: u8) -> PredatorResult<()> {
    anyhow::ensure!(
        USB_CHARGING_LEVELS.contains(&level),
        "USB charging level must be 0, 10, 20 or 30."
    );
    apply_verified("USB charging", level, get_usb_charging, || {
        sense::write(Attribute::UsbCharging, &level.to_string())
    })
}

fn parse_bool(value: &str) -> PredatorResult<bool> {
    match value {
        "0" => Ok(false),
        "1" => Ok(true),
        invalid => anyhow::bail!("invalid boolean value '{invalid}'"),
    }
}

pub(super) fn read_bool(attribute: Attribute) -> PredatorResult<bool> {
    parse_bool(&sense::read(attribute)?)
}

pub(super) fn set_bool(attribute: Attribute, enabled: bool, label: &str) -> PredatorResult<()> {
    apply_verified(
        label,
        enabled,
        || read_bool(attribute),
        || sense::write(attribute, if enabled { "1" } else { "0" }),
    )
}

fn apply_verified<T: Eq + std::fmt::Display>(
    label: &str,
    expected: T,
    mut read: impl FnMut() -> PredatorResult<T>,
    write: impl FnOnce() -> PredatorResult<()>,
) -> PredatorResult<()> {
    let before = read().with_context(|| format!("Cannot read initial {label} state."))?;
    write().with_context(|| format!("Unverified {label} request from {before} to {expected}."))?;
    let current = read().with_context(|| {
        format!("Missing {label} readback after request from {before} to {expected}.")
    })?;
    anyhow::ensure!(current == expected,
        "{label} readback mismatch. Prior {before}, requested {expected}, driver reports {current}."
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn driver_readback_must_match_without_retry() {
        for (after, ok) in [(Some(30), true), (Some(10), false), (None, false)] {
            let mut samples = [Some(10), after].into_iter();
            let mut writes = 0;
            let result = apply_verified(
                "USB",
                30,
                || samples.next().unwrap().context("missing"),
                || {
                    writes += 1;
                    Ok(())
                },
            );
            assert_eq!(result.is_ok(), ok);
            assert_eq!(writes, 1);
        }
        assert!(
            apply_verified("test", true, || anyhow::bail!("unavailable"), || panic!()).is_err()
        );
    }

    #[test]
    fn only_documented_values_parse() {
        assert_eq!(parse_usb_charging("20").unwrap(), 20);
        for value in ["", "1", "020", "40", "-10"] {
            assert!(parse_usb_charging(value).is_err(), "{value:?}");
        }
        assert!(!parse_bool("0").unwrap() && parse_bool("1").unwrap());
        assert!(parse_bool("2").is_err());
    }
}
