use super::{fan, sense, telemetry};
use crate::{
    domain::{fan::FanPair, performance::PerformanceProfile},
    errors::PredatorResult,
};
use anyhow::{ensure, Context};
use std::{fs, io::Write, os::unix::fs::MetadataExt, path::Path, str::FromStr};

pub const PLATFORM_PROFILE_PATH: &str = "/sys/firmware/acpi/platform_profile";
pub const PLATFORM_PROFILE_CHOICES_PATH: &str = "/sys/firmware/acpi/platform_profile_choices";

pub fn get_current_profile() -> PredatorResult<PerformanceProfile> {
    parse_profile(&fs::read_to_string(PLATFORM_PROFILE_PATH)?)
}

pub fn list_available_profiles() -> PredatorResult<Vec<PerformanceProfile>> {
    parse_choices(&fs::read_to_string(PLATFORM_PROFILE_CHOICES_PATH)?)
}

fn parse_profile(value: &str) -> PredatorResult<PerformanceProfile> {
    PerformanceProfile::from_str(value.strip_suffix('\n').unwrap_or(value))
        .map_err(anyhow::Error::msg)
}

fn parse_choices(value: &str) -> PredatorResult<Vec<PerformanceProfile>> {
    let mut profiles = Vec::new();
    for token in value.split_ascii_whitespace() {
        let profile = parse_profile(token)?;
        ensure!(!profiles.contains(&profile), "Duplicate platform profile");
        profiles.push(profile);
    }
    ensure!(!profiles.is_empty(), "No platform profile choices");
    Ok(profiles)
}

#[derive(Debug, PartialEq, Eq)]
struct Provider {
    current: PerformanceProfile,
    choices: Vec<PerformanceProfile>,
}

// Only the kernel class link may select the instance. Pin its canonical parent
// to the actual linuwu_sense binding and require agreement with the ACPI ABI.
fn provider(sys: &Path, owner: u32) -> PredatorResult<Provider> {
    let acer = sys.join("devices/platform/acer-wmi");
    let class = sys.join("class/platform-profile");
    for dir in [&acer, &class] {
        let m = fs::symlink_metadata(dir)?;
        ensure!(
            m.is_dir() && m.uid() == owner && m.mode() & 0o022 == 0 && dir.canonicalize()? == *dir,
            "Untrusted platform directory"
        );
    }
    ensure!(
        sys.join("module/linuwu_sense/drivers/platform:acer-wmi/acer-wmi")
            .canonicalize()?
            == acer,
        "Wrong Acer driver binding"
    );
    let mut entries = fs::read_dir(&class)?;
    let entry = entries
        .next()
        .context("Missing platform profile provider")??;
    ensure!(
        entries.next().is_none(),
        "Ambiguous platform profile providers"
    );
    let link = entry.path();
    let meta = fs::symlink_metadata(&link)?;
    ensure!(
        meta.is_symlink() && meta.uid() == owner && entry.file_name() == "platform-profile-0",
        "Unexpected provider link"
    );
    let target = link.canonicalize()?;
    ensure!(
        target == acer.join("platform-profile/platform-profile-0")
            || target == acer.join("platform-profile-0"),
        "Unexpected platform profile parent"
    );
    let read = |base: &Path, name: &str| -> PredatorResult<String> {
        let path = base.join(name);
        let m = fs::symlink_metadata(&path)?;
        ensure!(
            m.is_file()
                && m.uid() == owner
                && m.mode() & 0o022 == 0
                && path.canonicalize()? == path,
            "Untrusted platform attribute"
        );
        Ok(fs::read_to_string(path)?)
    };
    let acpi = sys.join("firmware/acpi");
    ensure!(
        matches!(read(&target, "name")?.as_str(), "acer-wmi" | "acer-wmi\n"),
        "Wrong provider name"
    );
    let current = parse_profile(&read(&target, "profile")?)?;
    let choices = parse_choices(&read(&target, "choices")?)?;
    ensure!(
        choices.contains(&current)
            && current == parse_profile(&read(&acpi, "platform_profile")?)?
            && choices == parse_choices(&read(&acpi, "platform_profile_choices")?)?,
        "Conflicting platform profile data"
    );
    Ok(Provider { current, choices })
}

fn verified_provider() -> PredatorResult<Provider> {
    ensure!(
        sense::resolve()? == sense::Sense::Predator,
        "Reviewed Predator interface required"
    );
    provider(Path::new("/sys"), 0)
}

pub(super) fn provider_ready() -> bool {
    verified_provider().is_ok()
}

fn preflight(
    state: &Provider,
    profile: PerformanceProfile,
    ac: Option<bool>,
    fans: Option<FanPair>,
) -> PredatorResult<()> {
    ensure!(
        state.choices.contains(&profile),
        "Profile is not offered by this provider"
    );
    ensure!(
        ac == Some(true),
        "Profile changes require confirmed AC power"
    );
    ensure!(
        fans == Some(FanPair::AUTO),
        "Confirm Auto fans first. Quiet and Eco request Auto before switching profiles."
    );
    Ok(())
}

fn before(profile: PerformanceProfile) -> PredatorResult<Provider> {
    let state = verified_provider()?;
    ensure!(
        super::driver_runtime::writable_attribute(PLATFORM_PROFILE_PATH),
        "Platform profile is read-only"
    );
    let fans = fan::get_fan_speed()?;
    preflight(&state, profile, telemetry::ac_connected(), Some(fans))?;
    Ok(state)
}

pub fn validate_profile(profile: PerformanceProfile) -> PredatorResult<()> {
    before(profile).map(|_| ())
}

// An error from the write itself may follow a successful Auto request.
// Sample both channels even then. Never compensate, retry or claim RPM verification.
fn apply(
    prior: Provider,
    profile: PerformanceProfile,
    write: impl FnOnce() -> PredatorResult<()>,
    readback: impl FnOnce() -> (
        PredatorResult<Provider>,
        PredatorResult<FanPair>,
        Option<bool>,
    ),
) -> PredatorResult<()> {
    let result = write();
    let (after, fans, ac) = readback();
    let observation = format!(
        "Prior {} with Auto fans. Requested {profile}. Profile {:?}, fan cache {:?}, AC {ac:?}.",
        prior.current,
        after.as_ref().ok().map(|s| s.current),
        fans.as_ref().ok()
    );
    result.with_context(|| format!("Profile write may have partially applied. {observation}"))?;
    let after = after.context(observation.clone())?;
    ensure!(
        after.current == profile
            && after.choices == prior.choices
            && fans.ok() == Some(FanPair::AUTO)
            && ac == Some(true),
        "Profile or fan outcome unverified. {observation}"
    );
    Ok(())
}

pub fn set_profile(profile: PerformanceProfile) -> PredatorResult<()> {
    apply(
        before(profile)?,
        profile,
        || {
            let request = format!("{profile}\n");
            let written = fs::OpenOptions::new()
                .write(true)
                .open(PLATFORM_PROFILE_PATH)?
                .write(request.as_bytes())?;
            ensure!(written == request.len(), "Short platform profile write");
            Ok(())
        },
        || {
            (
                verified_provider(),
                fan::get_fan_speed(),
                telemetry::ac_connected(),
            )
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;
    use PerformanceProfile::*;

    #[test]
    fn bound_provider_works_builtin_or_modular_only_with_consistent_attributes() {
        let sys = std::env::temp_dir().join(format!("profile-fixture-{}", std::process::id()));
        fs::create_dir(&sys).unwrap();
        let uid = fs::metadata(&sys).unwrap().uid();
        let read = || provider(&sys, uid);
        let class = sys.join("class/platform-profile");
        let acer = sys.join("devices/platform/acer-wmi");
        let binding = sys.join("module/linuwu_sense/drivers/platform:acer-wmi");
        let acpi = sys.join("firmware/acpi");
        let target = acer.join("platform-profile/platform-profile-0");
        for dir in [&class, &binding, &acpi, &target] {
            fs::create_dir_all(dir).unwrap();
        }
        symlink(&acer, binding.join("acer-wmi")).unwrap();
        let choices = "low-power quiet balanced balanced-performance performance\n";
        fs::write(acpi.join("platform_profile"), "quiet\n").unwrap();
        fs::write(acpi.join("platform_profile_choices"), choices).unwrap();
        fs::write(target.join("profile"), "quiet\n").unwrap();
        fs::write(target.join("choices"), choices).unwrap();
        fs::write(target.join("name"), "acer-wmi\n").unwrap();
        assert!(read().is_err());
        let link = class.join("platform-profile-0");
        symlink(&target, &link).unwrap();
        assert_eq!(read().unwrap().current, Quiet);
        fs::create_dir(sys.join("module/platform_profile")).unwrap();
        assert_eq!(read().unwrap().choices.len(), 5);
        assert!(provider(&sys, uid ^ 1).is_err());
        for (file, bad) in [
            ("name", "other"),
            ("choices", ""),
            ("choices", "quiet quiet"),
            ("choices", "quiet custom"),
            ("choices", "balanced"),
            ("profile", "custom"),
            ("profile", "balanced"),
        ] {
            let path = target.join(file);
            let original = fs::read(&path).unwrap();
            fs::write(&path, bad).unwrap();
            assert!(read().is_err());
            fs::write(path, original).unwrap();
        }
        symlink(&target, class.join("platform-profile-1")).unwrap();
        assert!(read().is_err());
        fs::remove_file(class.join("platform-profile-1")).unwrap();
        fs::remove_file(&link).unwrap();
        symlink(&acpi, &link).unwrap();
        assert!(read().is_err());
        fs::remove_dir_all(sys).unwrap();
    }

    fn state(current: PerformanceProfile) -> Provider {
        Provider {
            current,
            choices: vec![Quiet, LowPower, Balanced],
        }
    }
    #[test]
    fn every_choice_needs_ac_and_auto_before_dispatch() {
        for p in [Quiet, LowPower, Balanced, BalancedPerformance, Performance] {
            for ac in [Some(false), None, Some(true)] {
                for fans in [None, Some(FanPair::MAX), Some(FanPair::AUTO)] {
                    assert_eq!(
                        preflight(&state(Balanced), p, ac, fans).is_ok(),
                        ac == Some(true)
                            && fans == Some(FanPair::AUTO)
                            && matches!(p, Quiet | LowPower | Balanced)
                    );
                }
            }
        }
    }

    #[test]
    fn partial_profile_and_lost_readbacks_are_never_success() {
        for p in [Quiet, LowPower, Balanced] {
            for failure in 0..7 {
                let mut sampled = false;
                let result = apply(
                    state(Balanced),
                    p,
                    || {
                        ensure!(failure != 1, "Auto applied before profile error");
                        Ok(())
                    },
                    || {
                        sampled = true;
                        (
                            match failure {
                                2 => Err(anyhow::anyhow!("lost profile")),
                                3 => Ok(state(Performance)),
                                _ => Ok(state(p)),
                            },
                            match failure {
                                4 => Err(anyhow::anyhow!("lost fan")),
                                5 => Ok(FanPair::MAX),
                                _ => Ok(FanPair::AUTO),
                            },
                            (failure != 6).then_some(true),
                        )
                    },
                );
                assert!(sampled);
                assert_eq!(result.is_ok(), failure == 0);
            }
        }
    }
}
