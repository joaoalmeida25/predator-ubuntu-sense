import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { UseLightingColorEditorResult } from "../../hooks/use-lighting-color-editor/use-lighting-color-editor.types";

export interface LightingColorEditorViewProps extends UseLightingColorEditorResult {
  i18n: Translator;
  isDisabled: boolean;
}
