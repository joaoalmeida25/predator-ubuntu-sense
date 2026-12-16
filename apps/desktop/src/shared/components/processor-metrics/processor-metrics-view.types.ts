import type { ProcessorMetrics } from "../../utils/processor-metrics.utils";
import type { MetricRingViewProps } from "../metric-ring/metric-ring-view.types";

export interface ProcessorMetricsViewProps {
  metrics: ProcessorMetrics;
  emptyMessage: string;
  // Color of the usage ring. CPU is violet, GPU is cyan.
  tone?: MetricRingViewProps["tone"];
}
