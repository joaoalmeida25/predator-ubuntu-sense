import { useState, type ReactElement } from "react";

import { Dashboard } from "../features/dashboard/components/dashboard/dashboard.component";
import { Lighting } from "../features/lighting/components/lighting/lighting.component";
import { Performance } from "../features/performance/components/performance/performance.component";
import { Power } from "../features/power/components/power/power.component";
import { Presets } from "../features/presets/components/presets/presets.component";
import { Settings } from "../features/settings/components/settings/settings.component";
import { ControlCenterProvider } from "../shared/context/control-center/control-center.context";
import { AppLayout } from "./components/app-layout/app-layout.component";
import type { AppPageId } from "./app.types";

export const App = (): ReactElement => {
  const [activePage, setActivePage] = useState<AppPageId>("dashboard");

  return (
    <ControlCenterProvider>
      <AppLayout activePage={activePage} onPageChange={setActivePage}>
        {activePage === "dashboard" ? <Dashboard /> : null}
        {activePage === "performance" ? <Performance /> : null}
        <Lighting isActive={activePage === "lighting"} />
        {activePage === "power" ? <Power /> : null}
        {activePage === "presets" ? <Presets /> : null}
        {activePage === "settings" ? <Settings /> : null}
      </AppLayout>
    </ControlCenterProvider>
  );
};
