export type MetricRingTone = "cyan" | "green" | "purple" | "orange" | "blue";

// "disk" 84-110px, "hero" 120-160px, both fluid with the available width.
export type MetricRingSize = "disk" | "hero";

export interface RingGaugeViewProps {
  // Text in the center. Unknown readings show a neutral N/D label.
  value: string;
  // null means unknown: a visible track with no arc, never rendered as 0%.
  percent: number | null;
  tone: MetricRingTone;
  size?: MetricRingSize;
  ariaLabel?: string;
}

export interface MetricRingViewProps {
  label: string;
  value: string;
  detail?: string;
  percent: number | null;
  tone: MetricRingTone;
  size?: MetricRingSize;
}
