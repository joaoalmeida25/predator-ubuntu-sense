import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type { MeterViewProps } from "../../../../shared/components/meter/meter-view.types";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ProcessorMetrics } from "../../../../shared/utils/processor-metrics.utils";
import type { StorageSummary } from "../../utils/storage-summary.utils";
import type { DeviceOverviewSpec } from "../device-overview-card/device-overview-card-view.types";

export interface DashboardViewProps {
  i18n: Translator;
  deviceName: string;
  deviceSpecs: DeviceOverviewSpec[];
  cpu: ProcessorMetrics;
  gpu: ProcessorMetrics;
  memory: MeterViewProps;
  memoryItems: DetailListItem[];
  battery: MeterViewProps;
  powerItems: DetailListItem[];
  fanItems: DetailListItem[];
  runtimeItems: DetailListItem[];
  storage: StorageSummary;
}
