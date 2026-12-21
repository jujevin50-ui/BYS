"use client";

import { RefreshLogo } from "./refresh-logo";

/** Barre simple pour mobile (la barre de menu centrée y est masquée). L'enregistrement est automatique (et ⌘S). */
export function MobileTopBar() {
  return (
    <header className="flex h-12 shrink-0 items-center border-b bg-window px-3 md:hidden">
      <RefreshLogo size={22} className="-ml-1.5 gap-1.5 text-[15px]" />
    </header>
  );
}
