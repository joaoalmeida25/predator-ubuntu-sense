import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { FanCurve, CurvePreview } from "../../../types/fan-curve.type";

export const previewFanCurve = (curve: FanCurve): Promise<CurvePreview> =>
  invoke<CurvePreview>("preview_fan_curve", { curve });
