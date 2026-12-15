export interface ActionFeedback {
  tone: "success" | "error";
  message: string;
}

export interface ControlActionRequest<TResult> {
  key: string;
  // Hardware writes are refused while an earlier write has an unknown outcome.
  isHardwareWrite: boolean;
  action: () => Promise<TResult>;
  describe: (result: TResult) => ActionFeedback;
  // Reports an unknown write outcome carried inside a successful response.
  findUncertainty?: (result: TResult) => string | null;
  refreshAfter?: boolean;
}

export type RunControlAction = <TResult>(
  request: ControlActionRequest<TResult>,
) => Promise<TResult | null>;

export interface ControlActionState {
  pendingAction: string | null;
  feedback: ActionFeedback | null;
  // Set once and never cleared by the UI.
  hardwareHold: string | null;
}

export interface UseControlActionResult extends ControlActionState {
  runAction: RunControlAction;
  dismissFeedback: () => void;
}
