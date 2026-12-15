export type MeterTone = "accent" | "cyan" | "green" | "orange" | "red";

export interface MeterViewProps {
  label: string;
  value: string;
  // Null draws an empty track. The value then has to say why.
  percent: number | null;
  tone: MeterTone;
}
