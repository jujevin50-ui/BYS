import { cn } from "@/lib/utils";

/** Groupe de réglages façon préférences système : titre + lignes libellé / contrôle. */
export function SettingsGroup({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-2", className)}>
      <div className="px-1">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="divide-y rounded-xl border bg-card shadow-soft">{children}</div>
    </section>
  );
}

export function SettingsRow({
  label,
  hint,
  children,
  stacked,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  /** Contrôle sous le libellé (listes, zones de texte) */
  stacked?: boolean;
}) {
  return (
    <div className={cn("px-4 py-3", stacked ? "space-y-2.5" : "flex flex-wrap items-center justify-between gap-x-6 gap-y-2")}>
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className={cn(!stacked && "flex shrink-0 items-center gap-2")}>{children}</div>
    </div>
  );
}
