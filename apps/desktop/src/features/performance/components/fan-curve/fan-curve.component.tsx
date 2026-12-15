import type { ReactElement } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { FanCurvePoint } from "../../../../shared/types/fan-curve.type";
import { useFanCurve } from "../../hooks/use-fan-curve/use-fan-curve.hook";
import { FanCurveView } from "./fan-curve-view.component";

interface FanCurvePanelProps {
  capability: Capability;
}

const sides = [
  { id: "cpu", label: "curve.cpu" },
  { id: "gpu", label: "curve.gpu" },
] as const;

export const FanCurvePanel = ({
  capability,
}: FanCurvePanelProps): ReactElement => {
  const { pendingAction, snapshotState, i18n } = useControlCenter();
  const { updatePolicy, preview, curveState, updatePoint, addPoint, removePoint, reload, save } =
    useFanCurve();

  return (
    <FanCurveView
      i18n={i18n}
      capability={capability}
      previewCapability={snapshotState.data?.capabilities.fanCurvePreview}
      onPreview={() => void preview()}
      policyFields={curveState.data ? ([
        ["hysteresisC", "curve.hysteresis", 1, 10],
        ["minDwellSeconds", "curve.dwell", 5, 300],
        ["staleAfterSeconds", "curve.staleAfter", 2, 30],
        ["maxTemperatureC", "curve.maximum", 75, 95],
      ] as const).map(([key, label, min, max]) => ({
        label: i18n.t(label), min, max, value: curveState.data?.policy[key] ?? min,
        onChange: (value) => updatePolicy(key, value),
      })) : []}
      columns={sides.map((side) => ({
        ...side,
        label: i18n.t(side.label),
        points: curveState.data?.[side.id] ?? [],
        onPointChange: (index: number, change: Partial<FanCurvePoint>) =>
          updatePoint(side.id, index, change),
        onAdd: () => addPoint(side.id),
        onRemove: (index: number) => removePoint(side.id, index),
      }))}
      errorMessage={curveState.error}
      isSaveDisabled={
        curveState.status !== "success" || pendingAction !== null
      }
      onSave={() => void save()}
      onReload={() => void reload()}
    />
  );
};
