import { enUS } from "../i18n/en-us.dictionary.ts";
import { englishTranslator, type Translator } from "../i18n/translator.utils.ts";
import type { RuntimeState } from "../types/control-snapshot.type";
import { getProfileLabel } from "./profile-label.utils.ts";

// Covers an unknown status and a possible earlier pending operation. It never
// states that a write happened or that none did.
export const HOLD_BANNER_GUIDANCE = enUS["hold.guidance"];

// Returns a canonical message. It is translated only when displayed.
export const holdMessage = (runtime: RuntimeState): string | null => {
  if (runtime.holdStatus === "held") {
    return "Hardware writes are held. See Settings for administrator recovery steps.";
  }
  return runtime.holdStatus === "clear" && runtime.mutationHold === false
    ? null
    : "Hardware hold status unknown. An administrator must verify the protected state, pending requests and any earlier operation.";
};

export const confirmProfile = (
  id: string,
  ask: (message: string) => boolean,
  i18n: Translator = englishTranslator,
): string | null =>
  ask(i18n.t("profile.confirm", { profile: getProfileLabel(id, undefined, i18n) })) ? id : null;
