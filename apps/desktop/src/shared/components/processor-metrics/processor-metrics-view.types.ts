import type { ProcessorMetrics } from "../../utils/processor-metrics.utils";

export interface ProcessorMetricsViewProps {
  metrics: ProcessorMetrics;
  emptyMessage: string;
}
