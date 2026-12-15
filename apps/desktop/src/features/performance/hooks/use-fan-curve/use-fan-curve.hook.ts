import { useCallback, useEffect, useRef, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { previewFanCurve } from "../../../../shared/services/fan/preview-fan-curve/preview-fan-curve.service";
import { getFanCurve } from "../../../../shared/services/fan/get-fan-curve/get-fan-curve.service";
import { saveFanCurve } from "../../../../shared/services/fan/save-fan-curve/save-fan-curve.service";
import type { AsyncState } from "../../../../shared/types/async-state.type";
import type {
  FanCurve,
  FanCurvePoint,
} from "../../../../shared/types/fan-curve.type";
import { isStorageUncertainMessage } from "../../../../shared/utils/backend-error.utils";
import { getErrorMessage } from "../../../../shared/utils/error-message.utils";
import type {
  FanCurveSide,
  UseFanCurveResult,
} from "./use-fan-curve.types";

// Edits and saves the configuration only. It never writes to hardware.
export const useFanCurve = (): UseFanCurveResult => {
  const { runAction, i18n } = useControlCenter();
  const [curveState, setCurveState] = useState<AsyncState<FanCurve>>({
    status: "loading",
    data: null,
    error: null,
  });

  const generation = useRef(0);
  const reload = useCallback(async (): Promise<void> => {
    const ticket = ++generation.current;
    try {
      const data = await getFanCurve();
      if (ticket !== generation.current) return;
      setCurveState({ status: "success", data, error: null });
    } catch (error: unknown) {
      if (ticket !== generation.current) return;
      setCurveState({
        status: "error",
        data: null,
        error: getErrorMessage(error),
      });
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const changeSide = useCallback(
    (
      side: FanCurveSide,
      change: (points: FanCurvePoint[]) => FanCurvePoint[],
    ): void => {
      setCurveState((current) =>
        current.status === "success"
          ? {
              ...current,
              data: { ...current.data, [side]: change(current.data[side]) },
            }
          : current,
      );
    },
    [],
  );

  const updatePoint = useCallback(
    (
      side: FanCurveSide,
      index: number,
      change: Partial<FanCurvePoint>,
    ): void => {
      changeSide(side, (points) =>
        points.map((point, position) =>
          position === index ? { ...point, ...change } : point,
        ),
      );
    },
    [changeSide],
  );

  const addPoint = useCallback(
    (side: FanCurveSide): void => {
      changeSide(side, (points) => [
        ...points,
        { temperatureC: 90, percent: 100 },
      ]);
    },
    [changeSide],
  );

  const removePoint = useCallback(
    (side: FanCurveSide, index: number): void => {
      changeSide(side, (points) =>
        points.filter((_, position) => position !== index),
      );
    },
    [changeSide],
  );

  const save = useCallback(async (): Promise<void> => {
    const curve = curveState.data;

    if (!curve || curveState.status !== "success") {
      return;
    }

    await runAction({
      key: "fanCurve",
      isHardwareWrite: false,
      refreshAfter: false,
      action: async () => {
        try {
          return await saveFanCurve(curve);
        } catch (error: unknown) {
          const message = getErrorMessage(error);
          if (isStorageUncertainMessage(message)) {
            // Keep the draft visible, but require a fresh read before another save.
            setCurveState((current) => ({ ...current, status: "error", error: message }));
          }
          throw error;
        }
      },
      describe: () => ({
        tone: "success",
        message: "Fan curve saved. It does not control the fans.",
        localized: { key: "curve.saved" },
      }),
    });
  }, [curveState, runAction]);

  const updatePolicy: UseFanCurveResult["updatePolicy"] = (key, value) => {
    setCurveState((current) => current.status === "success" ? {
      ...current, data: { ...current.data, policy: { ...current.data.policy, [key]: value } },
    } : current);
  };

  const preview = async (): Promise<void> => {
    if (curveState.status !== "success") return;
    await runAction({
      key: "curvePreview", isHardwareWrite: false, refreshAfter: false,
      action: () => previewFanCurve(curveState.data),
      describe: ({ phase, proposed, reason }) => ({
        tone: proposed ? "success" : "error",
        message: proposed
          ? `Preview only · ${phase} (${reason}) · ${proposed.cpu === 0 && proposed.gpu === 0
            ? "automatic" : `CPU ${proposed.cpu}% GPU ${proposed.gpu}%`}. No write.`
          : "Preview halted. Review the hardware hold in Settings.",
        localized: proposed ? {
          key: "curve.previewResult",
          params: { value: proposed.cpu === 0 && proposed.gpu === 0
            ? { key: "common.automatic" }
            : i18n.t("performance.fanPair", { cpu: proposed.cpu, gpu: proposed.gpu }) },
        } : { key: "curve.previewHalted" },
      }),
    });
  };

  return { updatePolicy, preview, curveState, updatePoint, addPoint, removePoint, reload, save };
};
