pub mod battery;
pub mod device_settings;
pub mod diagnostics;
pub mod driver_runtime;
pub mod ene_rgb;
pub mod fan;
pub mod gpu_mux;
pub mod hotkey;
pub mod lighting;
pub mod performance;
pub mod recovery;
pub mod rgb;
pub mod sense;
pub mod snapshot;
mod storage;
pub mod telemetry;

// Keep transport eligibility separate from whether metadata discovery completed.
#[derive(Debug)]
pub(super) enum HidDiscoveryError {
    Absent,
    Node(std::io::ErrorKind),
}

impl std::fmt::Display for HidDiscoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Absent => write!(f, "No matching sysfs HID identity found."),
            Self::Node(kind) => write!(
                f,
                "Matching sysfs HID identity seen. Node metadata unavailable ({kind})."
            ),
        }
    }
}
impl std::error::Error for HidDiscoveryError {}

fn node_metadata(path: impl AsRef<std::path::Path>) -> anyhow::Result<std::fs::Metadata> {
    Ok(std::fs::symlink_metadata(path).map_err(|e| HidDiscoveryError::Node(e.kind()))?)
}

fn hid_presence<T>(result: &anyhow::Result<T>) -> Option<bool> {
    match result {
        Ok(_) => Some(true),
        Err(error)
            if matches!(
                error.downcast_ref::<HidDiscoveryError>(),
                Some(HidDiscoveryError::Absent)
            ) =>
        {
            Some(false)
        }
        Err(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sysfs_identity_alone_never_means_ready() {
        assert_eq!(hid_presence(&Ok(())), Some(true));
        let absent: anyhow::Result<()> = Err(HidDiscoveryError::Absent.into());
        assert_eq!(hid_presence(&absent), Some(false));
        for kind in [
            std::io::ErrorKind::NotFound,
            std::io::ErrorKind::PermissionDenied,
        ] {
            let error: anyhow::Result<()> = Err(HidDiscoveryError::Node(kind).into());
            assert_eq!(hid_presence(&error), None);
            assert!(error.unwrap_err().to_string().contains("identity seen"));
        }
        assert_eq!(hid_presence::<()>(&Err(anyhow::anyhow!("duplicate"))), None);
    }
}
