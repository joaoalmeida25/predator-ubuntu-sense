import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { MetricRingViewProps } from "../../../../shared/components/metric-ring/metric-ring-view.types";
import type { OptionGroupOption } from "../../../../shared/components/option-group/option-group-view.types";
import type { Capability } from "../../../../shared/types/control-snapshot.type";

export interface PowerSettingItem {
  id: string;
  title: string;
  description: string;
  stateLabel: string;
  capability: Capability;
  options: OptionGroupOption[];
  isDisabled: boolean;
  onSelect: (optionId: string) => void;
}

export interface PowerViewProps {
  i18n: Translator;
  calibration: {
    capability: Capability;
    running: boolean | null;
    confirmed: boolean;
    isPending: boolean;
    disabled: boolean;
    onConfirm: (confirmed: boolean) => void;
    onRequest: () => void;
  };
  batteryMetric: MetricRingViewProps;
  acLabel: string;
  settings: PowerSettingItem[];
}
