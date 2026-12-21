"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { AccountCard } from "@/components/account/account-card";
import { AccountDialog } from "@/components/account/account-dialog";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";

export default function AccountPage() {
  const { data, trader, accountFilter } = useTrackRecord();
  const me = data.traders.find((t) => t.id === trader)!;
  const accounts = accountsOf(me);
  const shown = accountFilter === "all" ? accounts : accounts.filter((a) => a.id === accountFilter);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader
        title="Comptes"
        subtitle={`${accounts.length} compte${accounts.length > 1 ? "s" : ""} · ${me.name}`}
        period={false}
        accountMenu
        actions={
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus /> Compte
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-2">
        {shown.map((a) => (
          <AccountCard key={a.id} trader={me} accountId={a.id} />
        ))}
      </div>
      <AccountDialog trader={me} accountId="new" open={adding} onOpenChange={setAdding} />
    </>
  );
}
