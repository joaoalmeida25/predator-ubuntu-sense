//! GPU MUX: diagnostics only.
//!
//! No reviewed source documents a PHN16-73 GPU MUX interface with defined
//! semantics. Linuwu-Sense `lcd_override` reduces panel latency and ghosting.
//! It is panel overdrive and is not evidence of a MUX. This project therefore
//! sends nothing: no firmware attribute, `acpi_call`, raw WMI or EC access,
//! debugfs or `vga_switcheroo`. The only reading is which GPU's DRM device
//! currently owns the connected internal panel connector.

use serde::{Deserialize, Serialize};

pub const MUX_UNSUPPORTED: &str = "No documented GPU MUX interface exists for PHN16-73, so switching is not offered. LCD override is panel overdrive and does not switch GPUs. The panel route is a read-only observation.";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PanelRoute {
    /// The internal panel connector belongs to the Intel device.
    Integrated,
    /// The internal panel connector belongs to the NVIDIA device.
    Discrete,
}

impl PanelRoute {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Integrated => "integrated",
            Self::Discrete => "discrete",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "integrated" => Some(Self::Integrated),
            "discrete" => Some(Self::Discrete),
            _ => None,
        }
    }
}

/// One internal panel connector as read from sysfs.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PanelConnector {
    /// PCI vendor of the owning DRM device, as in `0x8086`.
    pub vendor: Option<String>,
    pub connected: bool,
}

/// Exactly one connected internal panel on a known vendor, otherwise unknown.
/// AMD is ambiguous between integrated and discrete parts and stays unknown.
pub fn route(connectors: &[PanelConnector]) -> Option<PanelRoute> {
    let mut connected = connectors.iter().filter(|c| c.connected);
    let only = connected.next()?;
    if connected.next().is_some() {
        return None;
    }
    match only.vendor.as_deref() {
        Some("0x8086") => Some(PanelRoute::Integrated),
        Some("0x10de") => Some(PanelRoute::Discrete),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn panel(vendor: &str, connected: bool) -> PanelConnector {
        PanelConnector {
            vendor: Some(vendor.into()),
            connected,
        }
    }

    #[test]
    fn route_needs_one_connected_known_panel() {
        assert_eq!(
            route(&[panel("0x8086", true), panel("0x10de", false)]),
            Some(PanelRoute::Integrated)
        );
        assert_eq!(
            route(&[panel("0x8086", false), panel("0x10de", true)]),
            Some(PanelRoute::Discrete)
        );
        assert_eq!(route(&[]), None);
        assert_eq!(route(&[panel("0x8086", false)]), None);
        assert_eq!(route(&[panel("0x1002", true)]), None);
        assert_eq!(route(&[panel("0x8086", true), panel("0x10de", true)]), None);
        assert_eq!(
            route(&[PanelConnector {
                vendor: None,
                connected: true
            }]),
            None
        );
        assert_eq!(PanelRoute::parse("discrete"), Some(PanelRoute::Discrete));
        assert_eq!(PanelRoute::parse("hybrid"), None);
    }
}
