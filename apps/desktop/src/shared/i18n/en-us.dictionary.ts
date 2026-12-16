// The reference dictionary. Other languages must provide exactly these keys,
// which the `Dictionary` type enforces at build time.
export const enUS = {
  "common.notAvailable": "Not available",
  "common.notReported": "Nothing reported.",
  "common.yes": "Yes",
  "common.no": "No",
  "common.unknown": "Unknown",
  "common.on": "on",
  "common.off": "off",
  "common.enabled": "Enabled",
  "common.disabled": "Disabled",
  "common.available": "Available",
  "common.unavailable": "Unavailable",
  "common.automatic": "Automatic",
  "common.retry": "Retry",
  "common.retrying": "Retrying…",
  "common.refresh": "Refresh",
  "common.refreshing": "Refreshing…",
  "common.dismiss": "Dismiss",
  "common.cancel": "Cancel",
  "common.applying": "Applying…",
  "common.applied": "Applied",
  "common.saving": "Saving…",
  "common.readOnly": "Read only",
  "common.originalMessage": "Original message",
  "common.color": "Color",
  "common.brightness": "Brightness",

  "nav.label": "Primary navigation",
  "nav.dashboard": "Overview",
  "nav.performance": "Performance",
  "nav.lighting": "Lighting",
  "nav.power": "Power",
  "nav.presets": "Presets",
  "nav.settings": "Settings",

  "shell.status": "Application status",
  "shell.live": "Live data",
  "shell.stale": "Outdated data",
  "shell.offline": "No data",
  "shell.reading": "Reading…",
  "shell.device": "Current device",
  "shell.modelUnknown": "Model not available",
  "shell.osUnknown": "OS not available",
  "shell.profileUnknown": "Profile not available",

  "snapshot.error": "Unable to read the system state",
  "snapshot.stale":
    "Showing the last known values. Controls stay disabled until a read succeeds.",
  "snapshot.loading": "Reading system state…",

  "hold.title": "Hardware controls are locked.",
  "hold.guidance":
    "Do not retry. The hold status may be unknown, or an earlier operation may still be pending or complete. This does not show that a write happened. Check Settings and request administrator review.",

  "feedback.confirmed": "{name}: {state}. Confirmed by a new reading.",
  "feedback.different":
    "{name}: the request was accepted, but the system still reports {state}.",
  "feedback.unreadable":
    "{name}: the request was accepted, but the current state could not be read.",

  "dashboard.usedMemory": "Used memory",
  "profile.eco": "Eco",
  "profile.quiet": "Quiet",
  "profile.balanced": "Balanced",
  "profile.performance": "Performance",
  "profile.turbo": "Turbo",
  "lighting.raw": "Reported lighting state",
  "lighting.zonesEffects": "Zones and effects",
  "lighting.chooseZone": "Choose a zone",
  "lighting.chooseEffect": "Choose an effect",
  "presets.confirmApply": "Apply preset “{name}”?",
  "profile.confirm":
    "Apply {profile}? Quiet and Eco request Auto fans before the profile changes, even if the change fails. Keep AC connected. Confirm you are supervising cooling and can restore Auto independently.",
  "profile.eco.description": "Longer battery life and less noise.",
  "profile.quiet.description": "Quiet operation for light tasks.",
  "profile.balanced.description": "Balance between performance and noise.",
  "profile.performance.description": "More performance for demanding apps.",
  "profile.turbo.description": "Maximum performance for heavy workloads.",
  "profile.other.description": "Profile reported by the system.",

  "metric.temperature": "Temperature",
  "metric.load": "Load",
  "metric.frequency": "Frequency",
  "metric.power": "Power draw",
  "metric.cpuPowerBusy": "N/A · controls busy",
  "settings.controlsBusy": "Desktop controls are busy",
  "settings.controlsWaiting": "Waiting for administrator authorization…",
  "metric.cpuPowerLocked": "N/A · authorize desktop controls",
  "metric.cpuEnergyUnavailable": "N/A · package power reading unavailable",
  "settings.controlsActive": "Desktop controls authorized",
  "settings.controlsClosed": "Desktop controls require authorization",
  "settings.authorizeControls": "Authorize controls and CPU power",
  "metric.coreClock": "Core clock",
  "metric.memoryClock": "Memory clock",
  "metric.videoMemory": "Video memory",
  "metric.memory": "Memory",
  "metric.usedOfTotal": "{used} of {total}",
  "metric.battery": "Battery",

  "dashboard.description": "System information and live telemetry.",
  "dashboard.cpu": "Processor",
  "dashboard.gpu": "Graphics",
  "dashboard.device": "Device",
  "dashboard.energy": "Power and cooling",
  "dashboard.runtime": "Integration",
  "dashboard.system": "System",
  "dashboard.kernel": "Kernel",
  "dashboard.bios": "BIOS",
  "dashboard.totalMemory": "Installed memory",
  "dashboard.activeProfile": "Active profile",
  "dashboard.ac": "AC adapter",
  "dashboard.acConnected": "Connected",
  "dashboard.acDisconnected": "Disconnected",
  "dashboard.noFans": "No fans reported.",
  "dashboard.linuwu": "Linuwu module",
  "dashboard.loaded": "Loaded",
  "dashboard.notLoaded": "Not loaded",
  "dashboard.platformProfile": "Platform profile",
  "dashboard.senseInterface": "Sense interface",
  "dashboard.conflict": "Conflict",
  "dashboard.missing": "Missing",

  "storage.title": "Storage",
  "storage.total": "Total drive capacity: {total}",
  "storage.unknownDrive": "Unidentified drive",
  "storage.mounted": "Mounted",
  "storage.unmounted": "Not mounted",
  "storage.usage": "{used} used · {free} free",
  "storage.noVolumes": "No volumes reported on this drive.",
  "storage.physical": "Physical capacity {size}",
  "storage.partial": "Partial",
  "storage.measuredArea": "Measured area: {size}",
  "storage.usedLabel": "Used",
  "storage.freeLabel": "Free",
  "storage.rootVolume": "System volume",
  "storage.rootOnly":
    "Only the system volume is reported. The drive list is not available.",

  "performance.description":
    "Keep AC connected. Quiet and Eco request Auto fans before switching profiles.",
  "performance.profiles": "Performance profiles",
  "performance.noProfiles": "No performance profiles reported.",
  "performance.apply": "Apply the {profile} profile",
  "performance.applying": "Applying the {profile} profile",
  "performance.active": "The {profile} profile is active",
  "performance.load": "CPU and GPU",
  "performance.cooling": "Cooling",
  "performance.manual": "Manual speeds",
  "performance.fanSetting": "Driver setting",
  "performance.fanPair": "CPU {cpu}% · GPU {gpu}%",
  "performance.cpuFan": "CPU fan",
  "performance.gpuFan": "GPU fan",
  "performance.setManual": "Set manual speeds",
  "performance.manualWarning":
    "Manual speeds may persist. Prepare independent recovery first and return to Auto when finished. A hold also blocks Auto.",

  "fanMode.auto": "Auto",
  "fanMode.max": "Maximum",
  "fanMode.manual": "Manual",

  "curve.title": "Fan curve (configuration only)",
  "curve.help":
    "The saved curve does not control the fans. The preview evaluates one sample without changing speeds. Use 2 to 8 rising temperatures per fan, with speeds that never fall and end at 100%.",
  "curve.cpu": "CPU curve",
  "curve.gpu": "GPU curve",
  "curve.temperature": "°C",
  "curve.percent": "Fan %",
  "curve.remove": "Remove",
  "curve.add": "Add point",
  "curve.save": "Save curve",
  "curve.preview": "Preview one sample",
  "curve.reload": "Reload saved curve",
  "curve.hysteresis": "Hysteresis (°C)",
  "curve.dwell": "Minimum dwell (seconds)",
  "curve.staleAfter": "Sample expires after (seconds)",
  "curve.maximum": "Maximum temperature (°C)",
  "curve.saved": "Fan curve saved. It does not control the fans.",
  "curve.previewResult": "Preview only: {value}. Nothing was changed.",
  "curve.previewHalted":
    "Preview halted. Review the hardware hold in Settings.",

  "lighting.description":
    "Keyboard colors and effects, cover logo and device probes.",
  "lighting.unavailable": "Some lighting controls are unavailable",
  "lighting.keyboard": "Keyboard",
  "lighting.hardwareBrightness": "Hardware brightness",
  "lighting.hexColor": "Hex color (#RRGGBB)",
  "lighting.invalidHex": "Enter a color in #RRGGBB format.",
  "lighting.hue": "Hue",
  "lighting.saturation": "Saturation",
  "lighting.value": "Value",
  "lighting.vivid": "Vivid",
  "lighting.undoVivid": "Undo Vivid",
  "lighting.swatches": "Color swatches",
  "lighting.swatch.red": "Red",
  "lighting.swatch.green": "Green",
  "lighting.swatch.blue": "Blue",
  "lighting.swatch.white": "White",
  "lighting.swatch.cyan": "Cyan",
  "lighting.swatch.magenta": "Magenta",
  "lighting.swatch.yellow": "Yellow",
  "lighting.swatch.purple": "Purple",
  "lighting.mode": "Lighting type",
  "lighting.mode.static": "Single color",
  "lighting.mode.zones": "By zone",
  "lighting.mode.effects": "Effects",
  "lighting.zone": "Zone",
  "lighting.zoneName": "Zone {zone}",
  "lighting.effect": "Effect",
  "lighting.speed": "Speed",
  "lighting.direction": "Wave direction",
  "lighting.directionName": "Direction {direction}",
  "lighting.applyStatic": "Apply to the whole keyboard",
  "lighting.applyZone": "Apply to zone {zone}",
  "lighting.applyEffect": "Apply {effect}",
  "lighting.noZones": "No zones offered by this build.",
  "lighting.noEffects": "No effects offered by this build.",
  "lighting.noKeyboard": "No controllable keyboard reported.",
  "lighting.draftNote":
    "Preview of your selection. The device does not report its current lighting.",
  "lighting.cover": "Cover logo",
  "lighting.button": "Lighting button",
  "lighting.staticOnly": "Single color",
  "lighting.probeOnly": "Probe only",
  "lighting.applyTo": "Apply to {device}",
  "lighting.probe": "Probe {device}",
  "lighting.probeHelp":
    "The probe needs authorization. It selects the target and checks the reply, without sending a color.",
  "lighting.noDevices": "No lighting devices reported.",
  "lighting.lastRequested": "Last desktop request (unverified) · {color} · {brightness}",
  "lighting.currentUnknown": "Current lighting unknown",
  "lighting.accepted":
    "The device accepted the request. The visual result is not verified, so check the device.",

  "device.keyboard": "Keyboard",
  "device.lid": "Cover logo",
  "device.button": "Lighting button",

  "effect.breathing": "Breathing",
  "effect.neon": "Neon",
  "effect.wave": "Wave",
  "effect.zoom": "Zoom",
  "effect.meteor": "Meteor",
  "effect.twinkling": "Twinkling",

  "setting.performanceProfile": "Performance profile",
  "setting.fanMode": "Fan mode",
  "setting.batteryLimiter": "Battery limiter",
  "setting.batteryLimiter.description":
    "Limits charging to help preserve battery health.",
  "setting.bootSound": "Boot sound",
  "setting.bootSound.description":
    "Plays the firmware sound when the laptop starts.",
  "setting.backlightTimeout": "Keyboard backlight timeout",
  "setting.backlightTimeout.description":
    "Turns the keyboard backlight off when idle.",
  "setting.lcdOverride": "LCD overdrive",
  "setting.lcdOverride.description": "Firmware panel response setting.",
  "setting.usbCharging": "USB charging",
  "setting.usbCharging.description":
    "Charges USB devices while the laptop is off, down to a battery level.",

  "power.description": "Battery status and firmware power settings.",
  "power.currentState": "Current state",
  "power.pending": "Waiting for authorization and confirmation…",
  "power.usbLevel": "Until {level}%",
  "power.usbOff": "Off",
  "power.enable": "Enable",
  "power.disable": "Disable",
  "power.calibration": "Battery calibration",
  "power.calibration.running": "Running",
  "power.calibration.idle": "Idle",
  "power.calibration.help":
    "Keep AC connected for the full cycle. The app does not supervise it. Starting requires confirmed AC power and the limiter off.",
  "power.calibration.consent": "I understand and want to start a full cycle.",
  "power.calibration.start": "Start calibration",
  "power.calibration.stop": "Stop calibration",

  "presets.description": "Save groups of settings and apply them on demand.",
  "presets.saved": "Saved presets",
  "presets.new": "New preset",
  "presets.edit": "Edit preset",
  "presets.loading": "Loading presets…",
  "presets.empty": "No presets saved yet.",
  "presets.listStale":
    "This list may be out of date. Apply is disabled until it reloads.",
  "presets.unconfirmed":
    "The last preset change is unconfirmed. Saving and deleting are blocked until the list reloads.",
  "presets.apply": "Apply",
  "presets.applySupported": "Apply supported settings",
  "presets.applyNamed": "{action}: preset {name}",
  "presets.editAction": "Edit",
  "presets.editNamed": "Edit preset {name}",
  "presets.delete": "Delete",
  "presets.deleteNamed": "Delete preset {name}",
  "presets.deleting": "Deleting…",
  "presets.confirmDelete": "Confirm delete",
  "presets.changed": "Changed since you last viewed it.",
  "presets.reviewed": "I have reviewed it",
  "presets.reviewNamed": "Confirm review of preset {name}",
  "presets.partial":
    "Partially supported. Not currently available: {features}.",
  "presets.unsupported":
    "Nothing can be applied. Not currently available: {features}.",
  "presets.reminder": "Session reminder",
  "presets.reminderHelp":
    "Replaces the current reminder with this exact preset. Nothing is applied automatically. Login requires launch at login in Settings. Resume requires the app to stay open.",
  "presets.reminderLogin": "Login only",
  "presets.reminderResume": "Resume only",
  "presets.reminderBoth": "Both",
  "presets.lastApply": "Last apply",
  "presets.dismissReport": "Dismiss report",
  "presets.outcome.applied": "Applied",
  "presets.outcome.unsupported": "Unsupported",
  "presets.outcome.unknown": "Outcome unknown",
  "presets.outcome.skipped": "Skipped",
  "presets.outcome.failed": "Failed",
  "presets.name": "Name",
  "presets.save": "Save preset",
  "presets.clear": "Clear",
  "presets.cancelEdit": "Cancel editing",
  "presets.unchanged": "Don't change",
  "presets.notAvailable": "{value} (not currently available)",
  "presets.section.performance": "Performance and cooling",
  "presets.section.lighting": "Lighting",
  "presets.section.power": "Power",
  "presets.manualPair": "Manual pair",
  "presets.copyCurve": "Copy curve (configuration only)",
  "presets.keyboardEffect": "Keyboard effect",
  "presets.effectSpeed": "Effect speed",
  "presets.noteUnavailable": "Not currently available",
  "presets.noteWholeKeyboard": "Whole keyboard",
  "presets.zoneRow": "Keyboard zone {zone}",
  "presets.colorOf": "{name} color",
  "presets.brightnessOf": "{name} brightness",
  "presets.manualWarning":
    "Manual speeds may persist. Prepare independent recovery before applying.",
  "presets.error.name": "Enter a preset name.",
  "presets.error.length": "Use at most {limit} characters in the name.",
  "presets.error.control": "Remove control characters from the name.",
  "presets.error.fan": "Choose a fan mode, manual pair or stored curve.",
  "presets.error.lighting":
    "Choose static keyboard lighting, zones or one effect.",
  "presets.error.empty": "Choose at least one setting to change.",
  "presets.part.none": "No settings",
  "presets.part.profile": "Profile {profile}",
  "presets.part.fanMode": "Fan mode {mode}",
  "presets.part.light": "{name} {color} at {brightness}%",
  "presets.part.toggle": "{name} {state}",
  "presets.part.usb": "USB charging {level}%",
  "presets.part.manual":
    "Manual CPU {cpu}% GPU {gpu}%. May persist. Prepare independent recovery before applying.",
  "presets.part.curve": "Curve configuration only {curve}",
  "presets.part.effect":
    "Keyboard {effect} {color} at {brightness}%, speed {speed}, direction {direction}",
  "presets.curveSummary":
    "CPU {cpu} GPU {gpu} · hysteresis {hysteresis}°C, dwell {dwell}s, stale {stale}s, maximum {maximum}°C",

  "feature.profile": "performance profile",
  "feature.fanMode": "fan mode",
  "feature.fanManual": "manual fans",
  "feature.fanCurve": "curve (configuration only)",
  "feature.batteryLimiter": "battery limiter",
  "feature.bootSound": "boot sound",
  "feature.backlightTimeout": "backlight timeout",
  "feature.lcdOverride": "LCD overdrive",
  "feature.usbCharging": "USB charging",
  "feature.keyboard": "keyboard lighting",
  "feature.lid": "cover logo lighting",
  "feature.lighting": "{device} lighting",
  "feature.zone": "Zone {zone}",
  "feature.effect": "{effect} effect",

  "settings.description": "Preferences, session and diagnostics.",
  "settings.preferences": "Preferences",
  "settings.language": "Language",
  "settings.language.system": "System",
  "settings.interval": "Refresh interval (seconds)",
  "settings.intervalError": "Enter a whole number from {min} to {max}.",
  "settings.save": "Save preferences",
  "settings.saved": "Preferences saved.",
  "settings.session": "Session",
  "settings.launch": "Launch the app at login",
  "settings.launchHelp": "Launch only. No settings are applied.",
  "settings.launchDisabled": "Login launch is disabled in this build.",
  "settings.reminderHelp":
    "Approve a review reminder in Presets. Only profiles, limiter, boot sound and backlight timeout are eligible.",
  "settings.reminderDisabled": "Session reminders are disabled in this build.",
  "settings.reminderState":
    "{name} · Login reminder {login} · Resume reminder {resume} · Monitor {monitor}",
  "settings.reminderForget": "Forget approval and stop reminders",
  "settings.sessionReload": "Reload session state",
  "settings.about": "About",
  "settings.version": "Version",
  "settings.aboutText": "Unofficial control center for Acer Predator laptops.",
  "settings.recovery": "Recovery guidance",
  "settings.recoveryHeld":
    "Stop writes. Ask an administrator to verify the hold status and reconcile any pending request. Even automatic fan mode and calibration stop are blocked.",
  "settings.capabilities": "Capabilities",
  "settings.capabilitySummary": "{available} of {total} available",
  "settings.capabilityNote":
    "Available means the interface was found and allowed by this build. It is not proof of validation on this hardware.",
  "settings.advanced": "Advanced diagnostics",
  "settings.advancedHelp":
    "Reasons, integration state, original messages and the support report.",
  "settings.runtime": "Integration state",
  "settings.messages": "Messages",
  "settings.noMessages": "No diagnostics reported.",
  "settings.modeKey": "Mode key",
  "settings.modeKeyHelp":
    "Requires existing read access to the dedicated Acer EC device. Press the mode key during observation. No profile is requested.",
  "settings.observe": "Observe for 3 seconds",
  "settings.observing": "Listening for the mode key…",
  "settings.observed": "Mode key report observed. No action taken.",
  "settings.notObserved": "No matching report in three seconds.",
  "settings.report": "Diagnostics report",
  "settings.reportHelp":
    "The report keeps its original English text for support. Review it before sharing.",
  "settings.copy": "Copy report",
  "settings.copied": "Report copied.",
  "settings.copyFailed":
    "Copy failed. Select the report text below and copy it manually.",
  "settings.raw": "Raw status output",

  "capability.performanceProfile": "Performance profile",
  "capability.fanMode": "Fan mode",
  "capability.fanManual": "Manual fan speeds",
  "capability.fanCurve": "Fan curve control",
  "capability.fanCurvePreview": "Single-sample curve preview",
  "capability.lighting": "Keyboard lighting",
  "capability.lidLighting": "Cover logo color",
  "capability.lightingProbe": "Lighting device probes",
  "capability.batteryCalibration": "Battery calibration",
  "capability.gpuMux": "GPU MUX",
  "capability.modeKey": "Mode key observation",
  "capability.predatorSenseKey": "In-app PredatorSense key reader",
  "capability.batteryLimiter": "Battery limiter",
  "capability.bootSound": "Boot sound",
  "capability.backlightTimeout": "Keyboard backlight timeout",
  "capability.lcdOverride": "LCD overdrive",
  "capability.usbCharging": "USB charging",

  "runtime.internalPanelGpu": "Internal panel GPU",
  "runtime.integrated": "Integrated",
  "runtime.discrete": "Discrete",
  "runtime.holdStatus": "Hardware write hold",
  "runtime.hold.clear": "Clear",
  "runtime.hold.held": "Held",
  "runtime.platformProfileUsable": "Validated platform profile provider",
  "runtime.hotkeyDeviceAvailable": "Acer EC HID identity and node",
  "runtime.wmiHotkeysAvailable": "WMI hotkey metadata",
  "runtime.linuwuLoaded": "Linuwu module loaded",
  "runtime.platformProfileAvailable": "Platform profile interface",
  "runtime.nitroSenseAvailable": "NitroSense interface",
  "runtime.predatorSenseAvailable": "PredatorSense interface",
  "runtime.eneRgbAvailable": "ENE HID identity and node",
  "runtime.acerRgbAvailable": "Acer RGB tooling",
  "runtime.acerRgbDeviceAvailable": "Acer RGB device",
  "runtime.acerRgbdActive": "acer-rgbd service active",
  "runtime.damxDaemonActive": "DAMX daemon active",

  "tech.unknown": "The system returned a message this app does not recognize.",
  "tech.unsupported": "This feature is not supported on this system.",
  "tech.rejected": "The request was rejected. Nothing confirms a change.",
  "tech.hold.unresolved":
    "The outcome of an earlier hardware change is unknown. Stop changes and request administrator review.",
  "tech.hold.held":
    "Hardware writes are held. See Settings for administrator recovery steps.",
  "tech.hold.unknown":
    "The hardware hold status is unknown. An administrator must verify the protected state and any earlier operation.",
  "tech.hold.snapshot":
    "The hardware hold status is unknown because the system state could not be read.",
  "tech.gated":
    "Disabled in this build until it is validated on the hardware.",
  "tech.gatedLighting":
    "Lighting needs a validation build. It is disabled in this one.",
  "tech.driverMissing": "The required driver interface was not found.",
  "tech.driverConflict":
    "Two conflicting driver interfaces were found, so neither is used.",
  "tech.driverIdentity": "The driver interface could not be verified.",
  "tech.unreadable": "The current value could not be read or validated.",
  "tech.readOnly": "The driver offers this value as read-only.",
  "tech.predatorOnly":
    "The driver supports this only through the PredatorSense interface.",
  "tech.keyboardMissing":
    "The expected lighting controller was not confirmed.",
  "tech.buttonBlocked":
    "Lighting button changes are blocked. No safe command is verified for this model, so only the explicit probe is offered.",
  "tech.accessoryBlocked":
    "Button output and accessory animations are blocked. Lighting has no visual readback.",
  "tech.curveBlocked":
    "Automatic curve control is blocked. The driver has no documented safeguard to restore the fans after a crash, suspend or reboot.",
  "tech.curveAuthorization":
    "Automatic curve control is blocked. Every fan change needs administrator authorization.",
  "tech.gpuMux":
    "No documented GPU switching interface exists for this model. LCD overdrive does not switch GPUs.",
  "tech.predatorSenseKey":
    "GNOME Wayland handles app launch when the XF86Presentation shortcut is configured. Configuration and physical key delivery are verified separately.",
  "tech.modeKeyIdentity": "The mode key device was not confirmed.",
  "tech.modeKeyAccess": "This session cannot read the mode key device.",
  "tech.calibrationActive":
    "Limiter changes require the battery calibration to be confirmed as idle.",
  "tech.profileProvider":
    "The Acer profile provider, current profile or choices were not validated.",
  "tech.profileAc": "Profile changes require confirmed AC power.",
  "tech.profileAutoFans":
    "Confirm Auto fans first. Quiet and Eco request Auto before changing profiles.",
  "tech.preflight":
    "The setting became unavailable during the final check. Refresh before trying again.",
  "tech.authorization": "Authorization was cancelled or denied.",
  "tech.desktopSessionClosed": "Desktop authorization ended. Authorize the controls again to continue.",
  "tech.installation":
    "The installed components are missing or do not match. Install matching versions.",
  "tech.response": "The system service returned no usable response.",
  "tech.fanRange": "Manual fan speeds must be between {min}% and {max}%.",

  "tech.calibration.started":
    "Calibration accepted and reported as running. Keep AC connected until it finishes. The app does not supervise the cycle.",
  "tech.calibration.stopped": "Calibration reported as stopped.",
  "tech.calibration.unreadable": "The calibration state could not be read.",
  "tech.calibration.running": "Calibration is already running.",
  "tech.calibration.ac":
    "Calibration requires confirmed AC power for the whole cycle.",
  "tech.calibration.limiter": "Turn the battery limiter off first.",
  "tech.calibration.limiterUnknown":
    "The app cannot confirm that the battery limiter is off.",
  "tech.calibration.confirm": "Calibration requires explicit confirmation.",

  "tech.probed":
    "{device}: the controller answered the probe. No color was sent and no visual result is verified.",
  "tech.result.toggle": "{name}: {state}.",
  "tech.result.usb": "USB charging threshold: {level}%.",
  "tech.result.profile":
    "Profile changed to {profile}. The driver reports Auto fans. Verify cooling independently.",
  "tech.result.fan":
    "Driver fan setting: {mode} (CPU {cpu}%, GPU {gpu}%).",

  "tech.storage.permissions":
    "The app data folder has unsafe permissions. It must belong to your user, without write access for others.",
  "tech.storage.access": "The app data could not be accessed.",
  "tech.storage.directory": "The app data folder is invalid or was replaced.",
  "tech.storage.file":
    "A saved file is invalid or too large. The original was preserved.",
  "tech.storage.busy": "The app data is busy. Try again shortly.",
  "tech.storage.changed": "The app data changed while being read. Try again.",
  "tech.storage.uncertain":
    "The change may or may not have been saved. Reload and check before trying again.",
  "tech.storage.reloaded":
    "The change could not be confirmed. The preset list was reloaded. Check it before trying again.",
  "tech.storage.linked":
    "The save could not be confirmed, but a matching preset is stored and the editor now points to it.",
  "tech.storage.blocked":
    "The change could not be confirmed and the preset list could not be reloaded. Applying, saving and deleting are blocked until it is.",

  "tech.preset.stale":
    "The preset changed or was deleted. Reload and review it before continuing.",
  "tech.preset.staleNotice":
    "“{name}” changed or was deleted after it was listed. Nothing was applied. Review the reloaded list before applying.",
  "tech.preset.saved": "Preset “{name}” saved.",
  "tech.preset.savedNotReloaded":
    "Preset “{name}” was saved, but the list could not be reloaded. Applying is disabled until it is.",
  "tech.preset.deleted": "Preset deleted.",
  "tech.preset.deletedNotReloaded":
    "Preset deleted, but the list could not be reloaded. Applying is disabled until it is.",
  "tech.preset.duplicate":
    "An identical preset is already saved. Review the existing one.",
  "tech.preset.limit": "The limit of 100 presets was reached.",
  "tech.preset.missing": "The preset was not found. Reload the list.",
  "tech.preset.applied": "{count} of {total} changes applied.",
  "tech.preset.uncertain":
    "{count} of {total} changes confirmed. The outcome of the rest is unknown. Stop and request administrator review.",
  "tech.preset.unsupported":
    "Unavailable at the final check. No request was sent.",
  "tech.preset.skipped": "Skipped. No request was sent.",
  "tech.preset.skippedHold": "Skipped because an earlier change is unresolved.",
  "tech.preset.skippedAuthorization":
    "Skipped because authorization was cancelled or denied.",
  "tech.preset.skippedFailure":
    "Skipped because an earlier step failed. Review it before changing the fans.",
  "tech.preset.skippedCurve":
    "Skipped. The curve is stored for reference and does not control the fans.",

  "tech.session.saved": "Session preferences saved. No hardware changes.",
  "tech.session.login":
    "Login: nothing was changed. Review “{name}” in Presets and apply it if it is still appropriate.",
  "tech.session.resume":
    "Resume: nothing was changed. Review “{name}” in Presets and apply it if it is still appropriate.",
  "tech.session.skippedHold":
    "Session review skipped. The app cannot confirm that hardware writes are free of a hold.",
  "tech.session.skippedPreset":
    "Session review skipped. The approved preset is missing, changed or unavailable.",
  "tech.session.monitor":
    "Resume monitoring is off. Reopen the app to start a new session.",
  "tech.session.conflict":
    "The session choices changed or could not be read. Reload and review them.",
  "tech.session.approval":
    "Approval requires available settings and no hardware hold.",
  "tech.session.install":
    "Install a trusted build of the app before enabling launch at login.",
  "tech.session.otherEntry":
    "A different login entry was found and left untouched.",

  "tech.curve.limits":
    "Use hysteresis 1–10 °C, dwell 5–300 s, sample expiry 2–30 s and maximum temperature 75–95 °C.",
  "tech.curve.count": "Each curve needs {min} to {max} points.",
  "tech.curve.range":
    "Curve points must be between {minTemperature} and {maxTemperature} °C and between {minPercent}% and {maxPercent}%.",
  "tech.curve.order": "Temperatures must rise and fan speeds must not fall.",
  "tech.curve.last": "The last point must reach 100%.",

  "tech.diagnostic.linuwu": "The linuwu_sense module was not detected.",
  "tech.diagnostic.choices": "No platform profile choices were found.",
  "tech.diagnostic.damx": "The DAMX service state is unknown.",
  "tech.diagnostic.legacyRgb":
    "The legacy acer-rgb utility or device was not found.",
  "tech.diagnostic.legacyRgbService":
    "The legacy RGB service state is unknown.",
  "tech.diagnostic.fans": "No readable fan channels were found.",
  "tech.diagnostic.cpuTemperature": "CPU temperature unavailable.",
  "tech.diagnostic.gpuTemperature": "GPU temperature unavailable.",
  "tech.diagnostic.rootStorage": "System volume capacity unavailable.",
  "tech.diagnostic.calibrationAc":
    "Calibration reads as running without confirmed AC power. Reconnect AC or stop it explicitly.",

  "tech.recovery.stop":
    "Stop hardware requests from every app. Do not retry the failed request or apply a preset again.",
  "tech.recovery.record":
    "Record the error, feature, requested value, preset results and the time.",
  "tech.recovery.administrator":
    "Ask an administrator to follow the review in docs/backend-control.md. This app cannot clear the hold.",
  "tech.recovery.reopen":
    "After the documented review, reopen the app, refresh and make any further change as a new decision.",
  "tech.recovery.fanHeld":
    "The driver reports fans at CPU {cpu}% and GPU {gpu}%. The hold also blocks the return to Auto. The administrator should use the restoration procedure prepared before the session, then reconcile the hold.",
  "tech.recovery.fanUnreadable":
    "The fan setting cannot be read. Treat it as possibly manual until an administrator confirms otherwise.",
  "tech.recovery.fanRemains":
    "The {mode} fan setting (CPU {cpu}%, GPU {gpu}%) is active and unsupervised. Choose Auto to return control to the firmware.",
  "tech.recovery.calibration":
    "Battery calibration reports running. Keep AC connected until it finishes, or stop it explicitly.",
  "tech.recovery.calibrationHeld":
    "Stopping calibration also waits for the hold to be reconciled.",
};

export type MessageKey = keyof typeof enUS;
export type Dictionary = Readonly<Record<MessageKey, string>>;
