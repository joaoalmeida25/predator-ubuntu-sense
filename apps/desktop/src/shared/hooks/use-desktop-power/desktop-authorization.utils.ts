interface AuthorizationConditions {
  snapshot: "idle" | "loading" | "success" | "error";
  hardwareHold: string | null;
  pendingAction: string | null;
  active: boolean;
  busy: boolean;
  connecting: boolean;
}

export const desktopAuthorizationGates = ({
  snapshot,
  hardwareHold,
  pendingAction,
  active,
  busy,
  connecting,
}: AuthorizationConditions): { canAuthorize: boolean; canWrite: boolean; canUseExplicitAction: boolean } => {
  const ready = snapshot === "success" && hardwareHold === null &&
    pendingAction === null && !busy && !connecting;
  return { canAuthorize: ready && !active, canWrite: ready && active, canUseExplicitAction: ready };
};

export const createStartupAuthorization = (): {
  consume: () => void;
  shouldRequest: (snapshot: AuthorizationConditions["snapshot"], eligible: boolean) => boolean;
} => {
  let consumed = false;
  return {
    consume: () => { consumed = true; },
    shouldRequest: (snapshot, eligible) => {
      if (consumed || snapshot === "idle" || snapshot === "loading") return false;
      consumed = true;
      return snapshot === "success" && eligible;
    },
  };
};
