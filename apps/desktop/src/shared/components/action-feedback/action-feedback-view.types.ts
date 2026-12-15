import type { ActionFeedback } from "../../hooks/use-control-action/use-control-action.types";
import type { Translator } from "../../i18n/translator.utils";

export interface ActionFeedbackViewProps {
  i18n: Translator;
  feedback: ActionFeedback;
  onDismiss: () => void;
}
