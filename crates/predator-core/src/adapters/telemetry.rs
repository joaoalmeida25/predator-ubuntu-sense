//! Read-only samples. A missing or malformed source affects only its own fields.
use crate::{
    domain::control::{FanReading, System, Telemetry},
    process::run,
};
use std::{
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    thread,
    time::Duration,
};

pub(super) fn read(path: impl AsRef<Path>) -> Option<String> {
    let mut text = String::new();
    File::open(path)
        .ok()?
        .take(65536)
        .read_to_string(&mut text)
        .ok()?;
    let value = text.trim();
    (!value.is_empty()).then(|| value.to_owned())
}

fn entries(path: impl AsRef<Path>) -> Vec<PathBuf> {
    let mut paths: Vec<_> = fs::read_dir(path)
        .into_iter()
        .flatten()
        .take(512)
        .filter_map(Result::ok)
        .map(|e| e.path())
        .collect();
    paths.sort();
    paths
}

fn field(text: &str, key: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let (name, value) = line.split_once(':')?;
        (name.trim() == key && !value.trim().is_empty()).then(|| value.trim().to_owned())
    })
}

fn memory(text: &str) -> (Option<u64>, Option<u64>) {
    let bytes = |key| {
        field(text, key)?
            .strip_suffix(" kB")?
            .trim()
            .parse::<u64>()
            .ok()?
            .checked_mul(1024)
    };
    let total = bytes("MemTotal").filter(|v| *v > 0);
    let used = total.and_then(|v| v.checked_sub(bytes("MemAvailable")?));
    (total, used)
}

fn storage(text: &str) -> Option<(u64, u64)> {
    let mut values = text.lines().nth(1)?.split_whitespace();
    let total: u64 = values.next()?.parse().ok()?;
    let available: u64 = values.next()?.parse().ok()?;
    (total > 0 && available <= total && values.next().is_none()).then_some((total, available))
}

fn cpu_ticks(text: &str) -> Option<(u64, u64)> {
    let mut values = text.lines().next()?.split_whitespace();
    if values.next()? != "cpu" {
        return None;
    }
    // guest and guest_nice are already included in user and nice.
    let mut ticks = [0u64; 8];
    for tick in &mut ticks {
        *tick = values.next()?.parse().ok()?;
    }
    let idle = ticks[3].checked_add(ticks[4])?;
    Some((ticks.into_iter().try_fold(0u64, u64::checked_add)?, idle))
}

fn cpu_usage((total, idle): (u64, u64), next: (u64, u64)) -> Option<f64> {
    let elapsed = next.0.checked_sub(total)?;
    let busy = elapsed.checked_sub(next.1.checked_sub(idle)?)?;
    (elapsed > 0).then(|| (busy as f64 / elapsed as f64) * 100.0)
}

fn percent(value: &str) -> Option<u8> {
    value.parse().ok().filter(|v| *v <= 100)
}

fn temperature(value: &str) -> Option<f64> {
    let milli: i32 = value.parse().ok()?;
    (-50_000..=150_000)
        .contains(&milli)
        .then(|| milli as f64 / 1000.0)
}

fn mains_online(states: &[Option<bool>]) -> Option<bool> {
    if states.contains(&Some(true)) {
        Some(true)
    } else if states.is_empty() || states.contains(&None) {
        None
    } else {
        Some(false)
    }
}

fn power_supplies(t: &mut Telemetry) {
    let mut mains = Vec::new();
    let Ok(entries) = fs::read_dir("/sys/class/power_supply") else {
        return;
    };
    let mut paths = Vec::new();
    for (index, entry) in entries.take(513).enumerate() {
        match entry {
            Ok(e) if index < 512 => paths.push(e.path()),
            _ => mains.push(None),
        }
    }
    paths.sort();
    for path in paths {
        if read(path.join("scope")).as_deref() == Some("Device") {
            continue;
        }
        match read(path.join("type")).as_deref() {
            Some("Battery") if t.battery_percent.is_none() => {
                if read(path.join("present")).as_deref() != Some("0") {
                    t.battery_percent = read(path.join("capacity")).and_then(|s| percent(&s));
                }
            }
            Some("Mains") => mains.push(match read(path.join("online")).as_deref() {
                Some("1") => Some(true),
                Some("0") => Some(false),
                _ => None,
            }),
            None => mains.push(None),
            _ => {}
        }
    }
    t.ac_connected = mains_online(&mains);
}

fn numbered(name: &str, prefix: &str) -> bool {
    name.strip_prefix(prefix)
        .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

fn sensors(t: &mut Telemetry, gpu: Option<&Path>) {
    for path in entries("/sys/class/hwmon") {
        let Some(id) = path.file_name().and_then(|s| s.to_str()) else {
            continue;
        };
        if !numbered(id, "hwmon") {
            continue;
        }
        let chip = read(path.join("name")).unwrap_or_else(|| id.to_owned());
        let cpu = matches!(chip.as_str(), "coretemp" | "k10temp" | "zenpower");
        let graphics =
            gpu.is_some_and(|g| fs::canonicalize(path.join("device")).as_deref().ok() == Some(g));
        if read(path.join("device/power/runtime_status")).as_deref() == Some("suspended") {
            continue;
        }
        for input in entries(&path) {
            let Some(key) = input
                .file_name()
                .and_then(|s| s.to_str())
                .and_then(|s| s.strip_suffix("_input"))
            else {
                continue;
            };
            if numbered(key, "fan") && t.fans.len() < 32 {
                let label = read(path.join(format!("{key}_label")))
                    .unwrap_or_else(|| format!("{chip} {key}"));
                t.fans.push(FanReading {
                    id: format!("{id}-{key}"),
                    label: label.chars().take(80).collect(),
                    rpm: read(&input).and_then(|s| s.parse().ok()),
                });
            } else if numbered(key, "temp") && (cpu || graphics) {
                let Some(value) = read(&input).and_then(|s| temperature(&s)) else {
                    continue;
                };
                if cpu {
                    t.cpu_temperature_c = Some(t.cpu_temperature_c.map_or(value, |v| v.max(value)));
                } else if key == "temp1" {
                    t.gpu_temperature_c = Some(value);
                }
            }
        }
    }
}

// Keep GPU fields on one physical device. Prefer the discrete NVIDIA adapter on hybrid laptops.
fn graphics(system: &mut System, t: &mut Telemetry) -> Option<PathBuf> {
    let mut devices: Vec<_> = entries("/sys/class/drm")
        .into_iter()
        .filter(|p| {
            p.file_name()
                .and_then(|s| s.to_str())
                .is_some_and(|s| numbered(s, "card"))
        })
        .filter_map(|p| fs::canonicalize(p.join("device")).ok())
        .collect();
    devices.sort_by_key(|p| match read(p.join("vendor")).as_deref() {
        Some("0x10de") => 0,
        Some("0x1002") => 1,
        _ => 2,
    });
    let device = devices.into_iter().next()?;
    if read(device.join("power/runtime_status")).as_deref() == Some("suspended") {
        return None;
    }
    system.gpu_model = read(device.join("product_name")).or_else(|| {
        let slot = device.file_name()?;
        field(
            &read(
                Path::new("/proc/driver/nvidia/gpus")
                    .join(slot)
                    .join("information"),
            )?,
            "Model",
        )
    });
    t.gpu_usage_percent = read(device.join("gpu_busy_percent")).and_then(|s| percent(&s));
    Some(device)
}

// Linuwu-Sense 4483b6c, C 5282–5286, 5387–5416, 5462–5479.
// Never mix the platform sensor with an unidentified, sleeping or second GPU.
fn acer_gpu_temperature(sys: &Path, system: &System, selected: &Path) -> Option<f64> {
    if system.model.as_deref()? != "Predator PHN16-73"
        || system.gpu_model.as_deref()? != "NVIDIA GeForce RTX 5070 Laptop GPU"
        || read(sys.join("class/dmi/id/sys_vendor"))? != "Acer"
        || read(selected.join("power/runtime_status"))? != "active"
    {
        return None;
    }
    let mut nvidia = None;
    for entry in fs::read_dir(sys.join("class/drm")).ok()? {
        let card = entry.ok()?.path();
        if !numbered(card.file_name()?.to_str()?, "card") {
            continue;
        }
        let device = card.join("device").canonicalize().ok()?;
        match read(device.join("vendor"))?.as_str() {
            "0x8086" => (),
            "0x10de" if nvidia.is_none() => nvidia = Some(device),
            _ => return None,
        }
    }
    let acer = sys.join("devices/platform/acer-wmi");
    let binding = sys.join("module/linuwu_sense/drivers/platform:acer-wmi/acer-wmi");
    if nvidia.as_deref()? != selected
        || binding.canonicalize().ok()? != acer
        || acer.join("predator_sense").canonicalize().ok()? != acer.join("predator_sense")
        || !matches!(fs::symlink_metadata(acer.join("nitro_sense")),Err(e) if e.kind()==std::io::ErrorKind::NotFound)
    {
        return None;
    }
    let mut devices = fs::read_dir(acer.join("hwmon")).ok()?;
    let path = devices.next()?.ok()?.path();
    let input = path.join("temp2_input");
    if devices.next().is_some()
        || !numbered(path.file_name()?.to_str()?, "hwmon")
        || path.canonicalize().ok()? != path
        || path.join("device").canonicalize().ok()? != acer
        || read(path.join("name"))? != "acer"
        || !fs::symlink_metadata(&input).ok()?.is_file()
    {
        return None;
    }
    temperature(&read(input)?).filter(|v| *v > 0.0 && v.fract() == 0.0)
}

/// Fresh mains state with the same conclusive-evidence rule as `sample`.
pub fn ac_connected() -> Option<bool> {
    power_state().1
}

/// Fresh battery capacity and mains state. Read-only.
pub fn power_state() -> (Option<u8>, Option<bool>) {
    let mut t = Telemetry::default();
    power_supplies(&mut t);
    (t.battery_percent, t.ac_connected)
}

pub fn sample() -> (System, Telemetry) {
    let ticks = || cpu_ticks(&read("/proc/stat")?);
    let start = ticks();
    let (memory_total_bytes, memory_used_bytes) = read("/proc/meminfo")
        .map(|s| memory(&s))
        .unwrap_or_default();
    let disk = run("/usr/bin/df", &["-B1", "--output=size,avail", "/"], 2)
        .ok()
        .and_then(|s| storage(&s));
    let mut system = System {
        model: read("/sys/class/dmi/id/product_name"),
        bios_version: read("/sys/class/dmi/id/bios_version"),
        kernel: read("/proc/sys/kernel/osrelease"),
        os_version: read("/etc/os-release")
            .or_else(|| read("/usr/lib/os-release"))
            .and_then(|s| {
                s.lines()
                    .find_map(|l| l.strip_prefix("PRETTY_NAME="))
                    .map(|s| s.trim_matches(['"', '\'']).to_owned())
                    .filter(|s| !s.is_empty())
            }),
        cpu_model: read("/proc/cpuinfo").and_then(|s| field(&s, "model name")),
        memory_total_bytes,
        memory_used_bytes,
        storage_total_bytes: disk.map(|d| d.0),
        storage_available_bytes: disk.map(|d| d.1),
        ..System::default()
    };
    let mut t = Telemetry::default();
    power_supplies(&mut t);
    let gpu = graphics(&mut system, &mut t);
    sensors(&mut t, gpu.as_deref());
    if t.gpu_temperature_c.is_none() {
        t.gpu_temperature_c = gpu
            .as_deref()
            .and_then(|g| acer_gpu_temperature(Path::new("/sys"), &system, g));
    }
    t.cpu_usage_percent = start.and_then(|before| {
        thread::sleep(Duration::from_millis(100));
        cpu_usage(before, ticks()?)
    });
    (system, t)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn acer_fallback_is_exact_and_unambiguous() {
        use std::os::unix::fs::symlink;
        let sys = std::env::temp_dir().join(format!("gpu-test-{}", std::process::id()));
        fs::create_dir(&sys).unwrap();
        let gpu = sys.join("devices/gpu");
        let acer = sys.join("devices/platform/acer-wmi");
        let chip = acer.join("hwmon/hwmon7");
        let binding = sys.join("module/linuwu_sense/drivers/platform:acer-wmi");
        for path in [
            &chip,
            &binding,
            &acer.join("predator_sense"),
            &gpu.join("power"),
            &sys.join("class/drm/card0"),
            &sys.join("class/dmi/id"),
        ] {
            fs::create_dir_all(path).unwrap();
        }
        symlink(&acer, binding.join("acer-wmi")).unwrap();
        symlink(&acer, chip.join("device")).unwrap();
        symlink(&gpu, sys.join("class/drm/card0/device")).unwrap();
        fs::write(gpu.join("vendor"), "0x10de").unwrap();
        fs::write(gpu.join("power/runtime_status"), "active").unwrap();
        fs::write(sys.join("class/dmi/id/sys_vendor"), "Acer").unwrap();
        fs::write(chip.join("name"), "acer").unwrap();
        fs::write(chip.join("temp1_input"), "56000").unwrap();
        fs::write(chip.join("temp3_input"), "52000").unwrap();
        let mut system = System {
            model: Some("Predator PHN16-73".into()),
            gpu_model: Some("NVIDIA GeForce RTX 5070 Laptop GPU".into()),
            ..System::default()
        };
        let sample = |s: &System| acer_gpu_temperature(&sys, s, &gpu);
        assert_eq!(sample(&system), None);
        for value in ["0", "151000", "bad", "47000"] {
            fs::write(chip.join("temp2_input"), value).unwrap();
            assert_eq!(sample(&system), (value == "47000").then_some(47.0));
        }
        system.model = Some("Predator PHN16-73-OTHER".into());
        assert_eq!(sample(&system), None);
        system.model = Some("Predator PHN16-73".into());
        fs::create_dir(acer.join("hwmon/hwmon8")).unwrap();
        assert_eq!(sample(&system), None);
        fs::remove_dir(acer.join("hwmon/hwmon8")).unwrap();
        fs::write(chip.join("name"), "acer-other").unwrap();
        assert_eq!(sample(&system), None);
        fs::write(chip.join("name"), "acer").unwrap();
        fs::create_dir(sys.join("class/drm/card1")).unwrap();
        symlink(&gpu, sys.join("class/drm/card1/device")).unwrap();
        assert_eq!(sample(&system), None);
        fs::remove_dir_all(sys).unwrap();
    }

    #[test]
    fn multiple_mains_need_conclusive_evidence() {
        let off = Some(false);
        let on = Some(true);
        assert_eq!(mains_online(&[]), None);
        assert_eq!(mains_online(&[None]), None);
        assert_eq!(mains_online(&[off, off]), off);
        assert_eq!(mains_online(&[off, None]), None);
        assert_eq!(mains_online(&[None, off]), None);
        assert_eq!(mains_online(&[off, None, on]), on);
        assert_eq!(mains_online(&[on, off, None]), on);
    }
    #[test]
    fn checked_units_and_bounds() {
        assert_eq!(
            memory("MemTotal: 100 kB\nMemAvailable: 25 kB"),
            (Some(102400), Some(76800))
        );
        assert_eq!(
            memory("MemTotal: 1 kB\nMemAvailable: 2 kB"),
            (Some(1024), None)
        );
        assert_eq!(storage("Size Avail\n100 70"), Some((100, 70)));
        assert_eq!(storage("Size Avail\n1 2"), None);
        assert_eq!(percent("101"), None);
        assert_eq!(temperature("48500"), Some(48.5));
        assert_eq!(temperature("NaN"), None);
        assert_eq!(temperature("2147483647"), None);
    }
    #[test]
    fn cpu_delta_excludes_guests_and_rejects_counter_resets() {
        assert_eq!(cpu_ticks("cpu 1 2 3 4 5 6 7 8 9 10"), Some((36, 9)));
        assert_eq!(cpu_usage((10, 5), (30, 10)), Some(75.0));
        assert_eq!(cpu_usage((10, 5), (10, 5)), None);
        assert_eq!(cpu_usage((10, 5), (11, 7)), None);
        assert_eq!(cpu_ticks("cpu 0 NaN"), None);
    }
}
