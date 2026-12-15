use std::{fmt, str::FromStr};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RgbColor {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl RgbColor {
    pub fn from_hex(hex: &str) -> Result<Self, String> {
        let value = hex.strip_prefix('#').unwrap_or(hex);

        if value.len() != 6 || !value.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(format!("invalid RGB hex color: {hex}"));
        }

        let r = u8::from_str_radix(&value[0..2], 16)
            .map_err(|_| format!("invalid red channel in color: {hex}"))?;
        let g = u8::from_str_radix(&value[2..4], 16)
            .map_err(|_| format!("invalid green channel in color: {hex}"))?;
        let b = u8::from_str_radix(&value[4..6], 16)
            .map_err(|_| format!("invalid blue channel in color: {hex}"))?;

        Ok(Self { r, g, b })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RgbDevice {
    Keyboard,
    Lid,
    Button,
}

impl RgbDevice {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Keyboard => "keyboard",
            Self::Lid => "lid",
            Self::Button => "button",
        }
    }
}

impl fmt::Display for RgbDevice {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.as_str())
    }
}

impl FromStr for RgbDevice {
    type Err = String;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "keyboard" => Ok(Self::Keyboard),
            "lid" => Ok(Self::Lid),
            "button" => Ok(Self::Button),
            invalid => Err(format!("unsupported RGB device: {invalid}")),
        }
    }
}

pub fn validate_lighting(
    device: &str,
    color: &str,
    brightness: u8,
) -> Result<(RgbDevice, RgbColor), String> {
    if brightness > 100 {
        return Err("Brightness must be between 0 and 100.".into());
    }
    Ok((device.parse()?, RgbColor::from_hex(color)?))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_ambiguous_or_malformed_targets() {
        for value in ["##112233", "aébbb", "11223", "+02200", "000000 "] {
            assert!(RgbColor::from_hex(value).is_err());
        }
        assert!(validate_lighting("all", "#ffffff", 10).is_err());
        assert!(validate_lighting("lid", "#ffffff", 101).is_err());
        assert!(validate_lighting("button", "#00fFAa", 0).is_ok());
    }
}
