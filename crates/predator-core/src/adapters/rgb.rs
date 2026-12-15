//! Legacy `acer-rgb` tooling, read-only. Keyboard writes go through `lighting`.
use crate::{
    errors::PredatorResult,
    process::{installed, run},
};
use std::{fs, os::unix::fs::FileTypeExt};

pub const ACER_RGB_DEVICE: &str = "/dev/acer-rgb";

pub fn executable() -> Option<&'static str> {
    ["/usr/bin/acer-rgb", "/usr/local/bin/acer-rgb"]
        .into_iter()
        .find(|p| installed(p))
}

pub fn device_available() -> bool {
    fs::metadata(ACER_RGB_DEVICE).is_ok_and(|m| m.file_type().is_char_device())
}

pub fn get_rgb_state() -> PredatorResult<String> {
    let program = executable().ok_or_else(|| anyhow::anyhow!("acer-rgb is unavailable"))?;
    anyhow::ensure!(
        device_available()
            && super::driver_runtime::systemd_unit_is_active("acer-rgbd.service") == Some(true),
        "RGB device or active daemon unconfirmed"
    );
    let state = run(program, &["GET"], 2)?;
    anyhow::ensure!(
        !state.is_empty() && state.len() <= 4096,
        "Invalid RGB state size"
    );
    Ok(state)
}
