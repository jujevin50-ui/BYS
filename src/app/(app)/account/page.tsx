"use client";

import { AccountCard } from "@/components/account/account-card";
import { PageHeader } from "@/components/app/page-header";
import { useTrackRecord } from "@/lib/data/store";
import { cn } from "@/lib/utils";

export default function AccountPage() {
  const { data, trader } = useTrackRecord();
  const traders = trader === "all" ? data.traders : data.traders.filter((t) => t.id === trader);
  return (
    <>
      <PageHeader
        title={trader === "all" ? "Comptes" : "Compte"}
        subtitle="Capital, solde, risque et rendement"
        period={false}
      />
      <div className={cn("grid gap-4", traders.length > 1 ? "xl:grid-cols-2" : "mx-auto max-w-3xl")}>
        {traders.map((t) => (
          <AccountCard key={t.id} trader={t} />
        ))}
      </div>
    </>
  );
}
