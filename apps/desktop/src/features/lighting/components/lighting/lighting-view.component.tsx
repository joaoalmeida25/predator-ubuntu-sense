import type { ReactElement } from "react";

import { LightingDeviceCardView } from "../lighting-device-card/lighting-device-card-view.component";
import styles from "./lighting.module.css";
import type { LightingViewProps } from "./lighting-view.types";

export const LightingView = ({
  i18n,
  devices,
  rawState,
  keyboardEffects,
}: LightingViewProps): ReactElement => {
  return (
    <>
      {devices.length > 0 ? (
        <div className={styles.grid}>
          {devices.map((device) => (
            <LightingDeviceCardView key={device.id} i18n={i18n} {...device} />
          ))}
        </div>
      ) : (
        <p className={styles.empty}>{i18n.t("lighting.noDevices")}</p>
      )}

      {keyboardEffects}

      {rawState ? (
        <details className={styles.raw}>
          <summary>{i18n.t("lighting.raw")}</summary>
          <pre>{rawState}</pre>
        </details>
      ) : null}
    </>
  );
};
