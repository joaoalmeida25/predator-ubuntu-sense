import type { Capability } from "../../../../shared/types/control-snapshot.type";

export interface FanControlViewProps {
  settingLabel: string;
  capability: Capability;
  minPercent: number;
  cpu: number;
  gpu: number;
  isDisabled: boolean;
  isPending: boolean;
  onCpuChange: (value: number) => void;
  onGpuChange: (value: number) => void;
  onApply: () => void;
}
