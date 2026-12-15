import type { LocalizedMessage } from "../../i18n/translator.utils";

export type FeedbackTone = "success" | "info" | "warning" | "error";

export interface ActionFeedback {
  tone: FeedbackTone;
  // Untranslated text from the backend or this app.
  message: string;
  // Replaces `message` on screen when the meaning is known exactly.
  localized?: LocalizedMessage;
}

export interface KeyedActionFeedback extends ActionFeedback {
  // The action that produced it, so a control can show its own result.
  actionKey: string;
}

export interface ControlActionRequest<TResult> {
  key: string;
  // Hardware writes are refused while an earlier write has an unknown outcome.
  isHardwareWrite: boolean;
  action: () => Promise<TResult>;
  describe: (result: TResult) => ActionFeedback;
  // Reports an unknown write outcome carried inside a successful response.
  findUncertainty?: (result: TResult) => string | null;
  // Runs after the refresh of an accepted action and compares the request with
  // the new reading. It only changes the feedback.
  confirm?: (result: TResult) => ActionFeedback | null;
  refreshAfter?: boolean;
}

export type RunControlAction = <TResult>(
  request: ControlActionRequest<TResult>,
) => Promise<TResult | null>;

export interface ControlActionState {
  pendingAction: string | null;
  feedback: KeyedActionFeedback | null;
  // Set once and never cleared by the UI.
  hardwareHold: string | null;
}

export interface UseControlActionResult extends ControlActionState {
  runAction: RunControlAction;
  dismissFeedback: () => void;
}
