import type { AsyncState } from "../../../../shared/types/async-state.type";
import type {
  FanCurve,
  FanCurvePoint, CurvePolicy,
} from "../../../../shared/types/fan-curve.type";

export type FanCurveSide = "cpu" | "gpu";

export interface UseFanCurveResult {
  curveState: AsyncState<FanCurve>;
  updatePolicy: (key: keyof CurvePolicy, value: number) => void;
  preview: () => Promise<void>;
  updatePoint: (
    side: FanCurveSide,
    index: number,
    change: Partial<FanCurvePoint>,
  ) => void;
  addPoint: (side: FanCurveSide) => void;
  removePoint: (side: FanCurveSide, index: number) => void;
  reload: () => Promise<void>;
  save: () => Promise<void>;
}
