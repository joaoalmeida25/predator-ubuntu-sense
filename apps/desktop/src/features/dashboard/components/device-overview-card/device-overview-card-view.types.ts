// Values come straight from the control snapshot; unknown ones are explicit.
export interface DeviceOverviewSpec {
  label: string;
  value: string;
}

export interface DeviceOverviewCardViewProps {
  title: string;
  deviceImageUrl: string;
  name: string;
  specs: DeviceOverviewSpec[];
}
