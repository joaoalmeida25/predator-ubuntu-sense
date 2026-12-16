//! Read-only samples. A missing or malformed source affects only its own fields.
use crate::{
    domain::control::{FanReading, System, Telemetry},
    process::{installed, run},
};
use std::{
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    thread,
    time::{Duration, Instant},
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
        let status = read(path.join("device/power/runtime_status"));
        if matches!(
            status.as_deref(),
            Some("suspended" | "suspending" | "resuming")
        ) || (graphics && status.as_deref() != Some("active"))
        {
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
                } else if key == "temp1" && t.gpu_temperature_c.is_none() {
                    t.gpu_temperature_c = Some(value);
                }
            }
        }
    }
}

fn pci_address(slot: &str) -> Option<String> {
    let (domain, bdf) = slot.split_once(':')?;
    let domain = match domain.len() {
        8 => domain.strip_prefix("0000")?,
        4 => domain,
        _ => return None,
    };
    if !domain.bytes().all(|b| b.is_ascii_hexdigit())
        || bdf.len() != 7
        || !bdf.bytes().enumerate().all(|(i, b)| match i {
            2 => b == b':',
            5 => b == b'.',
            3 => matches!(b, b'0' | b'1'),
            6 => matches!(b, b'0'..=b'7'),
            _ => b.is_ascii_hexdigit(),
        })
    {
        return None;
    }
    Some(format!("{domain}:{bdf}").to_ascii_lowercase())
}

// nvidia-smi isolates NVML and its driver calls in a bounded child process.
// Query exactly one PCI address and verify the returned address before merging.
fn nvidia_row(slot: &str, csv: &str, system: &mut System, t: &mut Telemetry) -> Option<()> {
    let mut lines = csv.lines();
    let fields: Vec<_> = lines.next()?.split(',').map(str::trim).collect();
    let [bus, temp, busy, total, used, power, core, mem, name] = fields.as_slice() else {
        return None;
    };
    if lines.next().is_some() || pci_address(bus)? != pci_address(slot)? {
        return None;
    }
    let number = |v: &str| v.parse::<f64>().ok().filter(|n| n.is_finite());
    let mib = |v: &str| v.parse::<u64>().ok()?.checked_mul(1024 * 1024);
    if name.starts_with("NVIDIA ") && name.len() <= 128 && !name.chars().any(char::is_control) {
        system.gpu_model = Some(name.to_string());
    }
    t.gpu_temperature_c = number(temp).filter(|n| (-50.0..=150.0).contains(n));
    t.gpu_usage_percent = percent(busy).or(t.gpu_usage_percent);
    t.gpu_memory_total_bytes = mib(total).filter(|n| *n > 0);
    t.gpu_memory_used_bytes =
        mib(used).filter(|n| t.gpu_memory_total_bytes.is_some_and(|total| *n <= total));
    t.gpu_power_watts = number(power);
    t.gpu_core_clock_mhz = number(core);
    t.gpu_memory_clock_mhz = number(mem);
    Some(())
}

fn select_gpu(pci: &Path) -> Option<(PathBuf, bool)> {
    // Enumerating PCI display controllers excludes virtual DisplayLink cards.
    let mut devices = vec![];
    for (i, entry) in fs::read_dir(pci).ok()?.enumerate() {
        if i >= 512 {
            return None;
        }
        let path = entry.ok()?.path();
        if !read(path.join("class")).is_some_and(|s| s.starts_with("0x03")) {
            continue;
        }
        let rank = match read(path.join("vendor")).as_deref() {
            Some("0x10de") => 0,
            Some("0x1002") => 1,
            Some("0x8086") => 2,
            _ => continue,
        };
        devices.push((rank, path));
    }
    devices.sort();
    let (rank, path) = devices.first()?;
    let device = path.canonicalize().ok()?;
    if read(device.join("power/runtime_status")).as_deref() != Some("active") {
        return None;
    }
    Some((
        device,
        *rank == 0 && devices.iter().filter(|(r, _)| *r == 0).count() == 1,
    ))
}

fn graphics(system: &mut System, t: &mut Telemetry) -> Option<PathBuf> {
    let (device, unique_nvidia) = select_gpu(Path::new("/sys/bus/pci/devices"))?;
    let slot = pci_address(device.file_name()?.to_str()?)?;
    let active = || read(device.join("power/runtime_status")).as_deref() == Some("active");
    system.gpu_model = read(device.join("product_name"));
    t.gpu_usage_percent = read(device.join("gpu_busy_percent")).and_then(|s| percent(&s));
    if unique_nvidia {
        let smi = "/usr/bin/nvidia-smi";
        // Driver initialization may touch additional NVIDIA adapters.
        if installed(smi) && active() {
            const QUERY: &str = concat!(
                "--query-gpu=pci.bus_id,temperature.gpu,utilization.gpu,",
                "memory.total,memory.used,power.draw,",
                "clocks.current.graphics,clocks.current.memory,name"
            );
            if let Ok(csv) = run(
                smi,
                &["--id", &slot, QUERY, "--format=csv,noheader,nounits"],
                2,
            ) {
                nvidia_row(&slot, &csv, system, t);
            }
        }
        if system.gpu_model.is_none() && active() {
            system.gpu_model = read(
                Path::new("/proc/driver/nvidia/gpus")
                    .join(slot)
                    .join("information"),
            )
            .and_then(|s| field(&s, "Model"));
        }
    }
    Some(device)
}

fn frequency(khz: &str, max: &str) -> Option<f64> {
    let value = khz.parse::<u64>().ok()?;
    let max = max.parse::<u64>().ok()?;
    (value > 0 && value <= max && max <= 50_000_000).then_some(value as f64 / 1000.0)
}

fn cpu_frequency() -> Option<f64> {
    // Arithmetic mean of readable CPU policies, in MHz.
    let values: Vec<_> = entries("/sys/devices/system/cpu/cpufreq")
        .into_iter()
        .filter_map(|p| {
            if !numbered(p.file_name()?.to_str()?, "policy") {
                return None;
            }
            frequency(
                &read(p.join("scaling_cur_freq"))?,
                &read(p.join("cpuinfo_max_freq"))?,
            )
        })
        .collect();
    (!values.is_empty()).then(|| values.iter().sum::<f64>() / values.len() as f64)
}

fn package_energy() -> Option<(u64, u64, Instant)> {
    use std::os::unix::fs::MetadataExt;
    if fs::metadata("/proc/self").ok()?.uid() == 0 {
        return None;
    }
    let path = Path::new("/sys/class/powercap/intel-rapl:0");
    if read(path.join("name"))? != "package-0" {
        return None;
    }
    let max = read(path.join("max_energy_range_uj"))?.parse().ok()?;
    let value = read(path.join("energy_uj"))?.parse().ok()?;
    Some((value, max, Instant::now()))
}

fn watts(
    (a, limit, start): (u64, u64, Instant),
    (b, max, end): (u64, u64, Instant),
) -> Option<f64> {
    average_watts(
        (a, limit, start),
        (b, max, end),
        Duration::from_millis(50)..=Duration::from_millis(500),
        2000.0,
    )
}

fn average_watts(
    (a, limit, start): (u64, u64, Instant),
    (b, max, end): (u64, u64, Instant),
    interval: std::ops::RangeInclusive<Duration>,
    ceiling: f64,
) -> Option<f64> {
    let dt = end.checked_duration_since(start)?;
    if max != limit || a >= max || b >= max || !interval.contains(&dt) {
        return None;
    }
    let watts = b.checked_sub(a)? as f64 / 1e6 / dt.as_secs_f64();
    (watts.is_finite() && watts <= ceiling).then_some(watts)
}

// A broker owns its baseline. Replacing the zone or closing the connection
// discards it. Neither the timestamp nor the counter is part of the protocol.
#[derive(Clone, Copy)]
struct EnergyReading {
    zone: (u64, u64),
    counter: (u64, u64, Instant),
}

#[derive(Default)]
pub struct PackagePower {
    attempted: Option<Instant>,
    previous: Option<EnergyReading>,
    aggregate: Option<f64>,
}

impl PackagePower {
    pub fn sample(&mut self) {
        self.update(Instant::now(), trusted_energy);
    }

    fn update(&mut self, now: Instant, read: impl FnOnce() -> Option<EnergyReading>) {
        if self
            .attempted
            .is_some_and(|last| now.saturating_duration_since(last) < Duration::from_secs(1))
        {
            return;
        }
        self.attempted = Some(now);
        let before = self.previous.take();
        self.previous = read().filter(|r| {
            r.counter.0 < r.counter.1
                && r.counter
                    .2
                    .checked_duration_since(now)
                    .is_some_and(|lag| lag <= Duration::from_millis(250))
        });
        self.aggregate = before.zip(self.previous).and_then(|(a, b)| {
            // If a full range fits in the elapsed interval at the ceiling, an
            // apparently increasing reading could conceal a wrap.
            if a.zone != b.zone
                || b.counter
                    .2
                    .checked_duration_since(a.counter.2)?
                    .as_secs_f64()
                    * 500e6
                    >= b.counter.1 as f64
            {
                return None;
            }
            average_watts(
                a.counter,
                b.counter,
                Duration::from_secs(1)..=Duration::from_secs(3),
                500.0,
            )
        });
    }

    pub fn watts(&self, now: Instant) -> Option<f64> {
        (now.checked_duration_since(self.previous?.counter.2)? <= Duration::from_secs(2))
            .then_some(self.aggregate)?
    }
}

fn trusted_energy() -> Option<EnergyReading> {
    energy_at(
        Path::new("/sys/class/powercap/intel-rapl:0"),
        Path::new("/sys/devices/virtual/powercap/intel-rapl/intel-rapl:0"),
    )
}

fn energy_at(alias: &Path, path: &Path) -> Option<EnergyReading> {
    use std::{
        ffi::CStr,
        os::{
            fd::{AsRawFd, FromRawFd},
            unix::fs::{MetadataExt, OpenOptionsExt},
        },
    };
    if alias.canonicalize().ok()? != path || path.canonicalize().ok()? != path {
        return None;
    }
    let zone = File::options()
        .read(true)
        .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW)
        .open(path)
        .ok()?;
    let meta = zone.metadata().ok()?;
    let attribute = |key: &CStr| -> Option<String> {
        // The open directory pins one kernel zone across all three attributes.
        let fd = unsafe {
            libc::openat(
                zone.as_raw_fd(),
                key.as_ptr(),
                libc::O_RDONLY | libc::O_NONBLOCK | libc::O_CLOEXEC | libc::O_NOFOLLOW,
            )
        };
        if fd < 0 {
            return None;
        }
        let file = unsafe { File::from_raw_fd(fd) };
        let m = file.metadata().ok()?;
        let mut stat = std::mem::MaybeUninit::uninit();
        if unsafe { libc::fstatfs(fd, stat.as_mut_ptr()) } != 0
            || unsafe { stat.assume_init() }.f_type != libc::SYSFS_MAGIC
            || m.dev() != meta.dev()
            || !m.is_file()
            || m.uid() != 0
            || m.gid() != 0
            || m.mode() & 0o022 != 0
        {
            return None;
        }
        let mut raw = String::new();
        file.take(32).read_to_string(&mut raw).ok()?;
        if raw.len() >= 32 {
            return None;
        }
        Some(raw.strip_suffix('\n').unwrap_or(&raw).to_owned())
    };
    if attribute(c"name")? != "package-0" {
        return None;
    }
    let counter = |key| {
        let s = attribute(key)?;
        s.bytes()
            .all(|b| b.is_ascii_digit())
            .then(|| s.parse::<u64>().ok())?
    };
    let range = counter(c"max_energy_range_uj")?;
    let value = counter(c"energy_uj")?;
    Some(EnergyReading {
        zone: (meta.dev(), meta.ino()),
        counter: (value, range, Instant::now()),
    })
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
        // Only an identified non-PCI EVDI device is exempt. Unknown
        // controllers and unreadable PCI vendor attributes stay ambiguous.
        if device.file_name()?.to_str()?.starts_with("evdi.")
            && !device.join("vendor").try_exists().ok()?
            && device.join("driver").canonicalize().ok()?.file_name()? == "evdi"
        {
            continue;
        }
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
    t.cpu_frequency_mhz = cpu_frequency();
    let gpu = thread::scope(|scope| {
        let inventory = scope.spawn(super::storage::inventory);
        let gpu = graphics(&mut system, &mut t);
        (system.storage_physical_total_bytes, system.storage_devices) =
            inventory.join().unwrap_or_default();
        gpu
    });
    sensors(&mut t, gpu.as_deref());
    if t.gpu_temperature_c.is_none() {
        t.gpu_temperature_c = gpu
            .as_deref()
            .and_then(|g| acer_gpu_temperature(Path::new("/sys"), &system, g));
    }
    let ticks = || cpu_ticks(&read("/proc/stat")?);
    let start = ticks();
    let energy = package_energy();
    if start.is_some() || energy.is_some() {
        thread::sleep(Duration::from_millis(100));
        t.cpu_power_watts = energy.and_then(|before| watts(before, package_energy()?));
        t.cpu_usage_percent = start.and_then(|before| cpu_usage(before, ticks()?));
    }
    (system, t)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn synthetic_tree_and_other_aliases_cannot_supply_privileged_power() {
        use std::os::unix::fs::symlink;
        let dir = std::env::temp_dir().join(format!("r7-package-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let zone = dir.join("intel-rapl:0");
        fs::create_dir(&zone).unwrap();
        let alias = dir.join("alias");
        symlink(&zone, &alias).unwrap();
        for (key, value) in [
            ("name", "package-0"),
            ("energy_uj", "42"),
            ("max_energy_range_uj", "9000"),
        ] {
            fs::write(zone.join(key), value).unwrap();
        }
        assert!(energy_at(&alias, &zone).is_none());
        assert!(energy_at(&alias, &dir).is_none());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn broker_package_power_cadence_freshness_and_counter_discontinuities() {
        let now = Instant::now();
        let at = |seconds| now + Duration::from_secs(seconds);
        let range = 1_000_000_000;
        let counter = |value, range, ts| {
            Some(EnergyReading {
                zone: (1, 2),
                counter: (value, range, ts),
            })
        };
        let mut power = PackagePower::default();
        assert_eq!(power.watts(now), None);
        power.update(now, || counter(10, range, now));
        power.update(now + Duration::from_millis(999), || panic!("over-sampled"));
        power.update(at(1), || counter(20_000_010, range, at(1)));
        assert_eq!(power.watts(at(1)), Some(20.0));
        assert_eq!(power.watts(at(4)), None);
        power.update(at(4), || counter(21, range, at(4)));
        assert_eq!(power.watts(at(4)), None);
        power.update(at(5), || counter(42, range + 1, at(5)));
        assert_eq!(power.watts(at(5)), None);
        power.update(at(6), || counter(600_000_042, range + 1, at(6)));
        assert_eq!(power.watts(at(6)), None);
        power.update(at(7), || None);
        power.update(at(7), || panic!("unsupported source retried early"));
        power.update(at(8), || counter(1, 0, at(8)));
        assert_eq!(power.watts(at(8)), None);
        power.update(at(9), || counter(2, range, at(9)));
        assert_eq!(power.watts(at(9)), None);
        power.update(at(14), || counter(3, range, at(14)));
        assert_eq!(power.watts(at(14)), None);
        power.update(at(15), || {
            Some(EnergyReading {
                zone: (1, 3),
                counter: (4, range, at(15)),
            })
        });
        assert_eq!(power.watts(at(15)), None);
        power.update(at(16), || counter(7, range, at(17)));
        assert_eq!(power.watts(at(17)), None);
    }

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
        let evdi = sys.join("devices/platform/evdi.0");
        let driver = sys.join("bus/platform/drivers/evdi");
        fs::create_dir_all(&driver).unwrap();
        fs::create_dir_all(&evdi).unwrap();
        symlink(driver, evdi.join("driver")).unwrap();
        fs::create_dir(sys.join("class/drm/card2")).unwrap();
        symlink(evdi, sys.join("class/drm/card2/device")).unwrap();
        assert_eq!(sample(&system), Some(47.0));
        fs::write(gpu.join("power/runtime_status"), "suspended").unwrap();
        assert_eq!(sample(&system), None);
        fs::write(gpu.join("power/runtime_status"), "active").unwrap();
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
    fn suspended_discrete_gpu_never_falls_through_to_intel() {
        let root = std::env::temp_dir().join(format!("pci-sample-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let gpu = root.join("0000:02:00.0");
        for (path, vendor) in [
            (root.join("0000:00:02.0"), "0x8086"),
            (gpu.clone(), "0x10de"),
        ] {
            fs::create_dir_all(path.join("power")).unwrap();
            fs::write(path.join("class"), "0x030000").unwrap();
            fs::write(path.join("vendor"), vendor).unwrap();
            fs::write(path.join("power/runtime_status"), "active").unwrap();
        }
        assert_eq!(select_gpu(&root), Some((gpu.canonicalize().unwrap(), true)));
        for status in ["suspended", "suspending", "unknown"] {
            fs::write(gpu.join("power/runtime_status"), status).unwrap();
            assert_eq!(select_gpu(&root), None);
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn nvml_cli_is_pci_scoped_and_channels_are_independent() {
        let row="00000000:02:00.0, 48.38, 0, 8151, 62, 7.99, 577, 810, NVIDIA GeForce RTX 5070 Laptop GPU";
        let mut s = System::default();
        let mut t = Telemetry::default();
        let slot = "0000:02:00.0";
        assert!(nvidia_row("0000:00:02.0", row, &mut s, &mut t).is_none());
        assert!(nvidia_row(slot, &format!("{row}\n{row}"), &mut s, &mut t).is_none());
        assert!(t.gpu_usage_percent.is_none());
        nvidia_row(slot, row, &mut s, &mut t).unwrap();
        assert_eq!(t.gpu_memory_total_bytes, Some(8151u64 << 20));
        assert_eq!(t.gpu_memory_used_bytes, Some(62u64 << 20));
        assert_eq!(t.gpu_usage_percent, Some(0));
        assert_eq!(t.gpu_power_watts, Some(7.99));
        assert_eq!(t.gpu_temperature_c, Some(48.38));
        nvidia_row(
            slot,
            &row.replace("7.99", "N/A").replace("62,", "99999,"),
            &mut s,
            &mut t,
        )
        .unwrap();
        assert_eq!(t.gpu_power_watts, None);
        assert_eq!(t.gpu_memory_used_bytes, None);
        assert_eq!(t.gpu_core_clock_mhz, Some(577.0));
        assert_eq!(t.gpu_memory_clock_mhz, Some(810.0));
    }

    #[test]
    fn cpu_units_and_rapl_resets() {
        assert_eq!(frequency("1899755", "5100000"), Some(1899.755));
        assert_eq!(frequency("5100001", "5100000"), None);
        let now = Instant::now();
        let later = now + Duration::from_millis(100);
        let start = (100, 10_000_000, now);
        assert_eq!(watts(start, (1_000_100, start.1, later)), Some(10.0));
        for sample in [(1, start.1, later), (110, 999, later), (110, start.1, now)] {
            assert_eq!(watts(start, sample), None);
        }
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
