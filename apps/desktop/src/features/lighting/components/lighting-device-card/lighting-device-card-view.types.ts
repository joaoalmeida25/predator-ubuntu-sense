import type { Capability } from "../../../../shared/types/control-snapshot.type";

export interface LightingDeviceCardViewProps {
  probeOnly: boolean;
  probeCapability: Capability | null;
  onProbe: () => void;
  label: string;
  isSupported: boolean;
  unavailableReason: string | null;
  currentColor: string | null;
  currentColorLabel: string;
  currentBrightnessLabel: string;
  draftColor: string;
  draftBrightness: number;
  isDisabled: boolean;
  isPending: boolean;
  onColorChange: (color: string) => void;
  onBrightnessChange: (brightness: number) => void;
  onApply: () => void;
}
