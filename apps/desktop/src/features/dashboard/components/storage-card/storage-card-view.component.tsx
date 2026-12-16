import type { CSSProperties, ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import styles from "./storage-card.module.css";
import type { StorageCardViewProps } from "./storage-card-view.types";

const getDonutStyle = (percent: number | null): CSSProperties =>
  ({
    "--storage-progress": `${Math.max(0, Math.min(percent ?? 0, 100))}%`,
  }) as CSSProperties;

export const StorageCardView = ({
  i18n,
  title,
  summary,
}: StorageCardViewProps): ReactElement => {
  return (
    <PanelCardView title={title} label={summary.total ?? undefined}>
      {summary.note ? <p className={styles.note}>{summary.note}</p> : null}

      {summary.drives.length > 0 ? (
        <ul className={styles.drives}>
          {summary.drives.map((drive) => (
            <li key={drive.id} className={styles.drive}>
              <span
                className={`${styles.donut} ${
                  drive.percent === null ? styles.donutUnknown : ""
                }`}
                style={getDonutStyle(drive.percent)}
                role="img"
                aria-label={`${drive.name}: ${drive.percentLabel}`}
              >
                <span aria-hidden="true">{drive.percentLabel}</span>
              </span>

              <div className={styles.body}>
                <h3 className={styles.name} title={drive.name}>
                  {drive.name}
                </h3>
                <p className={styles.capacity}>
                  {drive.isRootFallback
                    ? i18n.t("storage.rootVolume")
                    : i18n.t("storage.physical", {
                        size: drive.physicalCapacity,
                      })}
                  {drive.coverage === "partial" ? (
                    <span className={styles.badge}>
                      {i18n.t("storage.partial")}
                    </span>
                  ) : null}
                </p>
                <dl className={styles.macros}>
                  <div>
                    <dt>{i18n.t("storage.usedLabel")}</dt>
                    <dd>{drive.used}</dd>
                  </div>
                  <div>
                    <dt>{i18n.t("storage.freeLabel")}</dt>
                    <dd>{drive.free}</dd>
                  </div>
                </dl>
                {drive.measuredCapacity !== null &&
                drive.coverage === "partial" ? (
                  <p className={styles.coverage}>
                    {i18n.t("storage.measuredArea", {
                      size: drive.measuredCapacity,
                    })}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </PanelCardView>
  );
};
