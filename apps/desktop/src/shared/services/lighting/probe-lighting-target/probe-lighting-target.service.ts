import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { ActionResult } from "../../../types/action-result.type";

export const probeLightingTarget = (target: "lid" | "button"): Promise<ActionResult> =>
  invoke<ActionResult>("probe_lighting_target", { target });
