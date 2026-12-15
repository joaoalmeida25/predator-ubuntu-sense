import type { ActionFeedback } from "../../hooks/use-control-action/use-control-action.types";

export interface ActionFeedbackViewProps {
  isPending: boolean;
  feedback: ActionFeedback | null;
  onDismiss: () => void;
}
