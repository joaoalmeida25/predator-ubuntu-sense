//! Physical disks only. util-linux/libmount decodes mountinfo escapes and
//! reports all mounts in one record. No filesystem traversal or mounting.
use crate::{
    domain::control::{StorageDevice, StorageVolume},
    process::{installed, run},
};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{collections::HashSet, path::Path};

const LSBLK: &str = "/usr/bin/lsblk";
const COLUMNS: &str = "KNAME,PKNAME,MAJ:MIN,TYPE,SIZE,MODEL,PTUUID,PARTUUID,UUID,FSTYPE,LABEL,START,MOUNTPOINTS,FSSIZE,FSUSED,FSAVAIL";

fn field<'a>(row: &'a Value, key: &str) -> Option<&'a str> {
    row[key].as_str().map(str::trim).filter(|s| !s.is_empty())
}

fn bytes(row: &Value, key: &str) -> Option<u64> {
    row[key].as_u64().or_else(|| field(row, key)?.parse().ok())
}

fn id(kind: &str, namespace: &str, value: &str) -> String {
    let digest = Sha256::digest(format!("{kind}\0{namespace}\0{value}").as_bytes());
    format!("{kind}-{}", &format!("{digest:x}")[..32])
}

fn volume(row: &Value, parent: &str) -> Option<StorageVolume> {
    // Use partition start as a stable fallback across kernel renumbering.
    let offset = bytes(row, "start").map(|n| format!("start-{n}"));
    let identity = field(row, "partuuid")
        .or_else(|| field(row, "uuid"))
        .or(offset.as_deref())
        .or_else(|| (row["type"] == "disk").then_some("whole"))?;
    // Bind mounts share a device. Prefer /, then the shortest absolute mount.
    let mount_point = row["mountpoints"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .filter(|s| s.starts_with('/'))
        .min_by_key(|s| (s.len(), *s))
        .map(str::to_owned);
    let fs_size = mount_point
        .as_ref()
        .and_then(|_| bytes(row, "fssize"))
        .filter(|v| *v > 0);
    let used_bytes = fs_size.and_then(|_| bytes(row, "fsused"));
    let available_bytes = fs_size.and_then(|_| bytes(row, "fsavail"));
    Some(StorageVolume {
        id: id("vol", parent, identity),
        label: field(row, "label").map(str::to_owned),
        mount_point,
        total_bytes: fs_size.or_else(|| bytes(row, "size")),
        used_bytes,
        available_bytes,
        usage_percent: used_bytes
            .zip(fs_size)
            .map(|(u, t)| 100.0 * u as f64 / t as f64),
    })
}

fn parse(
    text: &str,
    physical: impl Fn(&str) -> Option<String>,
) -> Option<(Option<u64>, Vec<StorageDevice>)> {
    let data: Value = serde_json::from_str(text).ok()?;
    let rows = data["blockdevices"].as_array()?;
    if rows.len() > 512 {
        return None;
    }
    let mut seen = HashSet::new();
    let mut disks = Vec::new();
    let mut total = Some(0u64);
    for row in rows.iter().filter(|r| r["type"] == "disk") {
        let name = field(row, "kname")?;
        if !name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') {
            continue;
        }
        let Some(bus) = physical(name) else { continue };
        if !seen.insert(field(row, "maj:min")?) {
            continue;
        }
        let size = bytes(row, "size").filter(|s| *s > 0);
        total = total.and_then(|sum| sum.checked_add(size?));
        let identity = field(row, "ptuuid")
            .or_else(|| field(row, "uuid"))
            .unwrap_or(&bus);
        let disk_id = id("disk", "", identity);
        let mut volumes = vec![];
        for part in rows
            .iter()
            .filter(|p| p["type"] == "part" && field(p, "pkname") == Some(name))
        {
            if seen.insert(field(part, "maj:min")?) {
                volumes.push(volume(part, &disk_id)?);
            }
        }
        if volumes.is_empty()
            && (field(row, "fstype").is_some()
                || row["mountpoints"]
                    .as_array()
                    .is_some_and(|a| a.iter().any(Value::is_string)))
        {
            volumes.push(volume(row, &disk_id)?);
        }
        disks.push(StorageDevice {
            id: disk_id,
            model: field(row, "model").map(str::to_owned),
            total_bytes: size,
            volumes,
        });
    }
    Some((total.filter(|v| *v > 0), disks))
}

pub(super) fn inventory() -> (Option<u64>, Vec<StorageDevice>) {
    if !installed(LSBLK) {
        return Default::default();
    }
    run(
        LSBLK,
        &["--bytes", "--json", "--list", "--output", COLUMNS],
        2,
    )
    .ok()
    .and_then(|s| {
        parse(&s, |name| {
            let device = Path::new("/sys/class/block")
                .join(name)
                .join("device")
                .canonicalize()
                .ok()?;
            (device.starts_with("/sys/devices") && !device.starts_with("/sys/devices/virtual"))
                .then(|| device.to_string_lossy().into_owned())
        })
    })
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn five_disks_partitions_binds_and_unmounted_windows_volumes() {
        let mut rows = vec![];
        for (i, (name, size)) in [
            ("nvme0n1", 512),
            ("nvme1n1", 1024),
            ("sda", 1000),
            ("sdb", 1000),
            ("sdc", 128),
        ]
        .into_iter()
        .enumerate()
        {
            rows.push(json!({"type":"disk","kname":name,"size":size as u64 * 1_000_000_000,"maj:min":format!("8:{i}"),"ptuuid":format!("private-{i}")}));
        }
        rows.extend([
            json!({"type":"loop","kname":"loop0","size":42}),
            json!({"type":"disk","kname":"zram0","size":42}),
            json!({"type":"part","pkname":"nvme0n1","kname":"nvme0n1p1","start":2048,"maj:min":"9:0","mountpoints":["/bind","/"],"size":110,"fssize":"100","fsused":"65","fsavail":30}),
            json!({"type":"part","pkname":"nvme1n1","partuuid":"a","maj:min":"9:1","label":"SSD","size":70,"mountpoints":[null],"fsused":30}),
            json!({"type":"part","pkname":"nvme1n1","partuuid":"b","maj:min":"9:2","label":"GTA6","size":30}),
            json!({"type":"part","pkname":"sdc","partuuid":"d","maj:min":"9:3","fstype":"ntfs","mountpoints":["/media/SSD Ex"],"size":80})
        ]);
        rows.push(rows[7].clone());
        rows.push(rows[0].clone());
        let sample = |rows: &[Value]| {
            parse(&json!({"blockdevices":rows}).to_string(), |n| {
                (n != "zram0").then(|| n.to_owned())
            })
            .unwrap()
        };
        let (total, disks) = sample(&rows);
        assert_eq!(total, Some(3_664_000_000_000));
        assert_eq!(disks.len(), 5);
        assert_eq!(disks[0].volumes.len(), 1);
        assert_eq!(disks[0].volumes[0].mount_point.as_deref(), Some("/"));
        assert_eq!(disks[0].volumes[0].usage_percent, Some(65.0));
        assert_eq!(disks[1].volumes.len(), 2);
        assert!(disks[1].volumes[0].used_bytes.is_none());
        assert_eq!(
            disks[4].volumes[0].mount_point.as_deref(),
            Some("/media/SSD Ex")
        );
        assert!(!serde_json::to_string(&disks).unwrap().contains("private"));
        rows[2]["kname"] = json!("sdf");
        assert_eq!(sample(&rows).1[2].id, disks[2].id);
    }
}
