import type { ActionFeedback } from "../hooks/use-control-action/use-control-action.types";
import { describeTechnical, type TechnicalText } from "./technical-message.utils.ts";
import type { Translator } from "./translator.utils.ts";

export const describeFeedback = (
  i18n: Translator,
  feedback: ActionFeedback,
): TechnicalText => {
  return feedback.localized
    ? {
        text: i18n.t(feedback.localized.key, feedback.localized.params),
        original: null,
        isExact: true,
      }
    : describeTechnical(i18n, feedback.message);
};
