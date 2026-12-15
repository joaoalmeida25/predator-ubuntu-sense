import type { RuntimeState } from "../types/control-snapshot.type";
import { getProfileLabel } from "./profile-label.utils.ts";

// Covers an unknown status and a possible earlier pending operation. It never
// states that a write happened or that none did.
export const HOLD_BANNER_GUIDANCE =
  "Do not retry. The hold status may be unknown, or an earlier operation may still be pending or complete. This does not show that a write happened. Check Settings and request administrator review.";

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
): string | null =>
  ask(
    `Apply ${getProfileLabel(id)}? Quiet and Eco request Auto fans before the profile changes, even if the change fails. Keep AC connected. Confirm you are supervising cooling and can restore Auto independently.`,
  ) ? id : null;
