import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type { MetricRingViewProps } from "../../../../shared/components/metric-ring/metric-ring-view.types";
import type { DeviceOverviewSpec } from "../device-overview-card/device-overview-card-view.types";

export interface DashboardViewProps {
  deviceName: string;
  deviceSubtitle: string;
  deviceSpecs: DeviceOverviewSpec[];
  metrics: MetricRingViewProps[];
  powerItems: DetailListItem[];
  fanItems: DetailListItem[];
  runtimeItems: DetailListItem[];
}
