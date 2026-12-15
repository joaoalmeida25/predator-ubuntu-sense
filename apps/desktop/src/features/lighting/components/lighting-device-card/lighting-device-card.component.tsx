import type { ReactElement } from "react";

import { useLightingColorEditor } from "../../hooks/use-lighting-color-editor/use-lighting-color-editor.hook";
import { LightingDeviceCardView } from "./lighting-device-card-view.component";
import type { LightingDeviceCardProps } from "./lighting-device-card-view.types";

export const LightingDeviceCard = ({
  draftColor,
  onColorChange,
  ...viewProps
}: LightingDeviceCardProps): ReactElement => {
  const colorEditor = useLightingColorEditor(draftColor, onColorChange);

  return <LightingDeviceCardView {...viewProps} colorEditor={colorEditor} />;
};
