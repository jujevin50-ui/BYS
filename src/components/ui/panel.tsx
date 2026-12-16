"use client";

import { HoldMenuItem } from "./hold-button";
import { MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";
import { cn } from "@/lib/utils";

export interface PanelMenuItem {
  label: string;
  onSelect: () => void;
  /** Action destructive : à maintenir */
  hold?: boolean;
}

/** Carte standard : titre, sous-titre, actions et menu « ··· ». */
export function Panel({
  title,
  subtitle,
  actions,
  menu,
  children,
  className,
  contentClassName,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  menu?: PanelMenuItem[];
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          {menu && menu.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Options"
                className="-mr-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <MoreHorizontal className="size-4" strokeWidth={1.75} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {menu.map((m) =>
                  m.hold ? (
                    <HoldMenuItem key={m.label} onConfirm={m.onSelect}>
                      {m.label}
                    </HoldMenuItem>
                  ) : (
                    <DropdownMenuItem key={m.label} onSelect={m.onSelect}>
                      {m.label}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>
      <CardContent className={cn("flex-1", contentClassName)}>{children}</CardContent>
    </Card>
  );
}
