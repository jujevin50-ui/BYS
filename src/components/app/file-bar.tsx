"use client";

import { RefreshLogo } from "./refresh-logo";
import { TraderSwitcher } from "./trader-switcher";

/** Barre du haut sur téléphone : logo et membre (les pages sont en bas). L'enregistrement est automatique (et ⌘S). */
export function MobileTopBar() {
  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between bg-background px-4 md:hidden">
      <RefreshLogo size={22} className="-ml-1.5 gap-1.5 text-[15px]" />
      <TraderSwitcher />
    </header>
  );
}
