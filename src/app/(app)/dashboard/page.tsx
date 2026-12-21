"use client";

import { PageHeader } from "@/components/app/page-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { useTrackRecord } from "@/lib/data/store";

export default function DashboardPage() {
  const { data, dashboardScope: scope } = useTrackRecord();
  const who = scope === "all" ? `${data.traders[0].name} & ${data.traders[1].name}` : data.traders.find((t) => t.id === scope)!.name;
  return (
    <>
      <PageHeader title="Dashboard" subtitle={who} scopeMenu accountMenu />
      <DashboardView scope={scope} />
    </>
  );
}
