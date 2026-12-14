"use client";

import { PageHeader } from "@/components/app/page-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { useTrackRecord } from "@/lib/data/store";
import { PERIOD_LABELS } from "@/lib/types";

export default function DashboardPage() {
  const { data, period, trader } = useTrackRecord();
  const who = trader === "all" ? `${data.traders[0].name} & ${data.traders[1].name}` : data.traders.find((t) => t.id === trader)!.name;
  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${who} · ${PERIOD_LABELS[period]}`} />
      <DashboardView />
    </>
  );
}
