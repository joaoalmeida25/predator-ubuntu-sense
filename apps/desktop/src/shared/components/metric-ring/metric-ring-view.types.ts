export interface MetricRingViewProps {
  label: string;
  value: string;
  detail?: string;
  percent: number | null;
  tone: "cyan" | "green" | "purple" | "orange" | "blue";
}
