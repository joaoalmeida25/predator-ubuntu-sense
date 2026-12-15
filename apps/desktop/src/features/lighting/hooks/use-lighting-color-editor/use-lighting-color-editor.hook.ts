import { useState } from "react";

import { toHexColor } from "../../../../shared/utils/color.utils";
import { hexToHsv, hsvToHex } from "../../utils/lighting-color.utils";
import type {
  ColorEdit,
  UseLightingColorEditorResult,
} from "./use-lighting-color-editor.types";

export const useLightingColorEditor = (
  color: string,
  onColorChange: (color: string) => void,
): UseLightingColorEditorResult => {
  const [edit, setEdit] = useState<ColorEdit | null>(null);

  // Discard editor-only state when a new snapshot supplies a different draft color.
  if (edit && edit.color !== color) setEdit(null);

  const fromHex = (nextColor: string, hue = 0): ColorEdit => ({
    color: nextColor,
    hsv: hexToHsv(nextColor, hue),
    hexInput: nextColor.toUpperCase(),
  });
  const current = edit?.color === color ? edit : fromHex(color);
  const isHexInvalid = toHexColor(current.hexInput) === null;
  const vividHsv = { ...current.hsv, saturation: 100, value: 100 };
  const vividColor = hsvToHex(vividHsv);
  const canVivid = !isHexInvalid && hexToHsv(color).saturation > 0 && vividColor !== color;

  const update = (next: ColorEdit): void => {
    setEdit(next);
    if (next.color !== color) onColorChange(next.color);
  };

  return {
    color,
    hsv: current.hsv,
    hexInput: current.hexInput,
    isHexInvalid,
    canVivid,
    canUndoVivid: current.beforeVivid !== undefined && !isHexInvalid,
    onHexChange: (hexInput) => {
      const nextColor = toHexColor(hexInput);
      if (nextColor === color) setEdit({ ...current, hexInput });
      else if (nextColor) update({ ...fromHex(nextColor, current.hsv.hue), hexInput });
      else setEdit({ ...current, hexInput });
    },
    onHexBlur: () => {
      if (!isHexInvalid && current.hexInput !== color.toUpperCase()) {
        setEdit({ ...current, hexInput: color.toUpperCase() });
      }
    },
    onHsvChange: (channel, value) => {
      const hsv = { ...current.hsv, [channel]: value };
      const nextColor = hsvToHex(hsv);
      update({ color: nextColor, hsv, hexInput: nextColor.toUpperCase() });
    },
    onSwatch: (nextColor) => update(fromHex(nextColor, current.hsv.hue)),
    onVivid: () => {
      if (isHexInvalid) return;

      if (current.beforeVivid) {
        update({ ...current.beforeVivid, hexInput: current.beforeVivid.color.toUpperCase() });
      } else if (canVivid) {
        update({
          color: vividColor,
          hsv: vividHsv,
          hexInput: vividColor.toUpperCase(),
          beforeVivid: { color, hsv: current.hsv },
        });
      }
    },
  };
};
