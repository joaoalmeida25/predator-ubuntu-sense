import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { ActionResult } from "../../../types/action-result.type";

export const setBatteryCalibration = (running: boolean, confirmation: "start-battery-calibration" | null): Promise<ActionResult> =>
  invoke<ActionResult>("set_battery_calibration", { running, confirmation });
