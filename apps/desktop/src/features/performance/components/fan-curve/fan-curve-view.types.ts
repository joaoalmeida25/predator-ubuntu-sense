import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { FanCurvePoint } from "../../../../shared/types/fan-curve.type";

export interface FanCurveColumn {
  id: string;
  label: string;
  points: FanCurvePoint[];
  onPointChange: (index: number, change: Partial<FanCurvePoint>) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

export interface FanCurveViewProps {
  i18n: Translator;
  capability: Capability;
  previewCapability: Capability | undefined;
  onPreview: () => void;
  policyFields: {
    label: string;
    min: number;
    max: number;
    value: number;
    onChange: (value: number) => void;
  }[];
  columns: FanCurveColumn[];
  errorMessage: string | null;
  isSaveDisabled: boolean;
  onSave: () => void;
  onReload: () => void;
}
