"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { WindowShell } from "@/components/app/window-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useStore } from "@/lib/data/store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data, booting } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (!data && !booting) router.replace("/");
  }, [data, booting, router]);

  if (!data) {
    return (
      <div className="h-dvh p-0 lg:p-3">
        <div className="flex h-full overflow-hidden bg-window lg:rounded-[14px] lg:border">
          <div className="hidden w-[216px] space-y-2 border-r p-3 md:block">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-6" />
            ))}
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

  return <WindowShell>{children}</WindowShell>;
}
