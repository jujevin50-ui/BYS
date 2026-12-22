"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { WindowShell } from "@/components/app/window-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { MyfxbookProvider } from "@/lib/myfxbook/provider";
import { useStore } from "@/lib/data/store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data, booting } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (!data && !booting) router.replace("/");
  }, [data, booting, router]);

  if (!data) {
    return (
      <div className="h-app p-0 lg:p-3">
        <div className="flex h-full flex-col overflow-hidden bg-window lg:rounded-[14px] lg:border">
          <div className="hidden h-[68px] items-center justify-between px-6 md:flex">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-11 w-[520px] rounded-2xl" />
            <Skeleton className="h-9 w-48 rounded-2xl" />
          </div>
          <div className="flex-1 space-y-4 p-8">
            <Skeleton className="h-7 w-48" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <MyfxbookProvider>
      <WindowShell>{children}</WindowShell>
    </MyfxbookProvider>
  );
}
