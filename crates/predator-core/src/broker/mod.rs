//! The connected desktop channel is inherited as standard input across exec.
//! Each datagram is a closed, versioned message. No address or credential is published.
pub mod identity;
pub mod install;
pub mod monitor;
pub mod transport;

use serde::{Deserialize, Serialize};

pub const ENTRY: &str = "--desktop-session-v1";
pub const VERSION: u8 = 1;
pub const TTL: std::time::Duration = std::time::Duration::from_secs(15 * 60);

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    pub version: u8,
    pub id: u64,
    pub body: Body,
}

impl Frame {
    pub fn new(id: u64, body: Body) -> Self {
        Self {
            version: VERSION,
            id,
            body,
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "kind", deny_unknown_fields)]
pub enum Body {
    Ready { gates: String },
    MonitorReady {},
    MonitorAck {},
    ReadPower {},
    Power { watts: Option<f64> },
    Write { operation: Routine },
    Begin {},
    BeginAck {},
    Verified {},
    VerifiedAck {},
    Complete { message: String },
    Refused { reason: String },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "control", deny_unknown_fields)]
pub enum Routine {
    Profile {
        profile: String,
        confirmed_profile: String,
    },
    FanAuto {},
    FanMax {},
    FanManual {
        cpu: u8,
        gpu: u8,
    },
    Keyboard {
        color: String,
        brightness: u8,
    },
    Lid {
        color: String,
        brightness: u8,
    },
    Zone {
        zone: u8,
        color: String,
        brightness: u8,
    },
    Effect {
        effect: String,
        color: String,
        brightness: u8,
        speed: u8,
        direction: u8,
    },
    BootSound {
        enabled: bool,
    },
    BacklightTimeout {
        enabled: bool,
    },
    LcdOverride {
        enabled: bool,
    },
    UsbCharging {
        level: u8,
    },
    Limiter {
        enabled: bool,
    },
    CalibrationStop {},
}
