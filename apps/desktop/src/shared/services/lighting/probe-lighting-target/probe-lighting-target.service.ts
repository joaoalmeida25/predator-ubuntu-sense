import { invoke } from "@tauri-apps/api/core";
import type { ActionResult } from "../../../types/action-result.type";

export const probeLightingTarget = (target: "lid" | "button"): Promise<ActionResult> =>
  invoke<ActionResult>("probe_lighting_target", { target });
