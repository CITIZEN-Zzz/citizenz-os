import { CitizenZDashboard } from "./citizenz-dashboard";
import snapshot from "./data/snapshot.json";
import type { Snapshot } from "./dashboard-types";

export default function Home() {
  // The generated snapshot is validated by the export script before it reaches the app.
  return <CitizenZDashboard snapshot={snapshot as unknown as Snapshot} />;
}
