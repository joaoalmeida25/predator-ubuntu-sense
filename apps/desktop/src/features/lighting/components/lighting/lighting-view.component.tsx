import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { LightingDeviceCardView } from "../lighting-device-card/lighting-device-card-view.component";
import styles from "./lighting.module.css";
import type { LightingViewProps } from "./lighting-view.types";

export const LightingView = ({
  capability,
  devices,
  rawState,
  keyboardEffects,
}: LightingViewProps): ReactElement => {
  return (
    <>
      {!capability.available ? (
        <CapabilityNoticeView reason={capability.reason} />
      ) : null}

      {devices.length > 0 ? (
        <div className={styles.grid}>
          {devices.map(({ id, ...device }) => (
            <LightingDeviceCardView key={id} {...device} />
          ))}
        </div>
      ) : (
        <p className={styles.empty}>No lighting devices reported.</p>
      )}

      {keyboardEffects}

      {rawState ? (
        <details className={styles.raw}>
          <summary>Reported lighting state</summary>
          <pre>{rawState}</pre>
        </details>
      ) : null}
    </>
  );
};
