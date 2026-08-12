import type { Metadata } from "next";
import { CitizenZDashboard } from "./citizenz-dashboard";
import snapshot from "./data/snapshot.json";

export const metadata: Metadata = {
  title: "CitizenZ OS",
  description: "市民 Z 的个人工作流系统",
};

export default function Home() {
  return <CitizenZDashboard snapshot={snapshot} />;
}
