//! Read-only panel route. See `domain::display` for why no MUX control exists.
//!
//! Reads `/sys/class/drm/cardN-eDP-M/status`, which reports the connector
//! state the DRM driver already holds. Devices in runtime suspend are skipped
//! so that the read never targets a sleeping GPU.

use super::telemetry::read;
use crate::domain::display::{route, PanelConnector, PanelRoute};
use std::{fs, path::Path};

fn internal_panel(name: &str) -> Option<&str> {
    // `card<N>-eDP-<M>`. Returns the `card<N>` prefix.
    let (card, connector) = name.split_once('-')?;
    let index = card.strip_prefix("card")?;
    let number = connector.strip_prefix("eDP-")?;
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    (digits(index) && digits(number)).then_some(card)
}

pub fn internal_panel_route() -> Option<PanelRoute> {
    let root = Path::new("/sys/class/drm");
    let mut connectors = Vec::new();
    for entry in fs::read_dir(root).ok()?.take(256).flatten() {
        let name = entry.file_name();
        let Some(card) = name.to_str().and_then(internal_panel) else {
            continue;
        };
        let device = root.join(card).join("device");
        if read(device.join("power/runtime_status")).as_deref() == Some("suspended") {
            continue;
        }
        connectors.push(PanelConnector {
            vendor: read(device.join("vendor")),
            connected: read(entry.path().join("status")).as_deref() == Some("connected"),
        });
    }
    route(&connectors)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_internal_panel_connectors() {
        assert_eq!(internal_panel("card1-eDP-1"), Some("card1"));
        assert_eq!(internal_panel("card0-eDP-12"), Some("card0"));
        for name in [
            "card1",
            "card1-HDMI-A-1",
            "card1-DP-1",
            "cardX-eDP-1",
            "card1-eDP-",
            "renderD128",
            "card-eDP-1",
        ] {
            assert_eq!(internal_panel(name), None, "{name}");
        }
    }
}
