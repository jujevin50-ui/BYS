"use client";

import { AmountsToggle } from "./amounts-toggle";
import { RefreshLogo } from "./refresh-logo";
import { TraderSwitcher } from "./trader-switcher";

/** Barre du haut sur téléphone : logo, œil des montants et membre (les pages sont en bas). L'enregistrement est automatique (et ⌘S). */
export function MobileTopBar() {
  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between px-4 md:hidden">
      <RefreshLogo size={22} className="-ml-1.5 gap-1.5 text-[15px]" />
      <div className="flex items-center gap-1.5">
        <AmountsToggle />
        <TraderSwitcher />
      </div>
    </header>
  );
}
