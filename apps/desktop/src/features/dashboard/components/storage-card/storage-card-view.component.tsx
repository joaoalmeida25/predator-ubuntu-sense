import type { ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import styles from "./storage-card.module.css";
import type { StorageCardViewProps } from "./storage-card-view.types";

export const StorageCardView = ({
  title,
  emptyVolumesMessage,
  summary,
}: StorageCardViewProps): ReactElement => {
  return (
    <PanelCardView title={title} label={summary.total ?? undefined}>
      {summary.note ? <p className={styles.note}>{summary.note}</p> : null}

      {summary.drives.length > 0 ? (
        // Focusable so the keyboard can scroll a long list.
        <div
          className={styles.drives}
          role="region"
          aria-label={title}
          tabIndex={0}
        >
          {summary.drives.map((drive) => (
            <section key={drive.id} className={styles.drive}>
              <h3 className={styles.driveHeader}>
                <span title={drive.name}>{drive.name}</span>
                <strong>{drive.capacity}</strong>
              </h3>

              {drive.volumes.length > 0 ? (
                <ul className={styles.volumes}>
                  {drive.volumes.map((volume) => (
                    <li key={volume.id} className={styles.volume}>
                      <div className={styles.row}>
                        <span className={styles.name} title={volume.name}>
                          {volume.name}
                        </span>
                        <strong>{volume.capacity}</strong>
                      </div>
                      {volume.percent !== null ? (
                        <span className={styles.track} aria-hidden="true">
                          <span
                            className={styles.fill}
                            style={{ width: `${volume.percent}%` }}
                          />
                        </span>
                      ) : null}
                      <div className={styles.details}>
                        <span className={styles.name} title={volume.location}>
                          {volume.location}
                        </span>
                        {volume.usage !== null || volume.percentLabel !== null ? (
                          <span>
                            {[volume.usage, volume.percentLabel]
                              .filter((part) => part !== null)
                              .join(" · ")}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.note}>{emptyVolumesMessage}</p>
              )}
            </section>
          ))}
        </div>
      ) : null}
    </PanelCardView>
  );
};
