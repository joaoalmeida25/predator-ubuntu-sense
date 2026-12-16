import type { ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import styles from "./device-overview-card.module.css";
import type { DeviceOverviewCardViewProps } from "./device-overview-card-view.types";

export const DeviceOverviewCardView = ({
  title,
  deviceImageUrl,
  name,
  specs,
}: DeviceOverviewCardViewProps): ReactElement => {
  return (
    <PanelCardView title={title}>
      <div className={styles.content}>
        <img className={styles.deviceImage} src={deviceImageUrl} alt="" />
        <div className={styles.info}>
          <strong className={styles.name}>{name}</strong>

          <dl className={styles.specList}>
            {specs.map((spec) => (
              <div key={spec.label}>
                <dt>{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </PanelCardView>
  );
};
