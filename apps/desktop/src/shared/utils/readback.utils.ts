import type { ActionFeedback } from "../hooks/use-control-action/use-control-action.types";
import type { MessageKey } from "../i18n/en-us.dictionary.ts";
import type { MessageParams } from "../i18n/translator.utils.ts";

interface Readback<TValue> {
  // The accepted response, kept as the original message.
  message: string;
  name: MessageKey;
  requested: TValue;
  // Null or undefined when the new reading has no value for it.
  reported: TValue | null | undefined;
  format: (value: TValue) => MessageParams[string];
  isSame?: (requested: TValue, reported: TValue) => boolean;
}

// An accepted request is only called confirmed when a new reading agrees.
export const describeReadback = <TValue>({
  message,
  name,
  requested,
  reported,
  format,
  isSame = Object.is,
}: Readback<TValue>): ActionFeedback => {
  if (reported === null || reported === undefined) {
    return {
      tone: "warning",
      message,
      localized: { key: "feedback.unreadable", params: { name: { key: name } } },
    };
  }

  const isConfirmed = isSame(requested, reported);

  return {
    tone: isConfirmed ? "success" : "warning",
    message,
    localized: {
      key: isConfirmed ? "feedback.confirmed" : "feedback.different",
      params: { name: { key: name }, state: format(reported) },
    },
  };
};
