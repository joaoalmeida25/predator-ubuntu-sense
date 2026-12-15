export type PowerSettingId =
  | "batteryLimiter"
  | "bootSound"
  | "backlightTimeout"
  | "lcdOverride";

export interface UsePowerControlsResult {
  confirmed: boolean;
  setConfirmed: (confirmed: boolean) => void;
  calibrate: (running: boolean) => Promise<void>;
  setPowerSetting: (
    settingId: PowerSettingId,
    enabled: boolean,
  ) => Promise<void>;
  setUsbChargingLevel: (level: number) => Promise<void>;
}
