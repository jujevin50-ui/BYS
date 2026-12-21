"use client";

import { SjLogo } from "./logo";

/** Barre simple pour mobile (la barre de menu centrée y est masquée). L'enregistrement est automatique (et ⌘S). */
export function MobileTopBar() {
  return (
    <header className="flex h-12 shrink-0 items-center border-b bg-window px-3 md:hidden">
      <p className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight"><SjLogo size={22} />BYS</p>
    </header>
  );
}
