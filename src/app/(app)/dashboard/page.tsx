"use client";

import { PageHeader } from "@/components/app/page-header";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { useTrackRecord } from "@/lib/data/store";
import { PERIOD_LABELS } from "@/lib/types";

export default function DashboardPage() {
  const { data, period } = useTrackRecord();
  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${data.traders[0].name} & ${data.traders[1].name} · ${PERIOD_LABELS[period]}`} />
      <DashboardView />
    </>
  );
}
