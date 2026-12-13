import { cn } from "@/lib/utils";

/** État vide illustré (SVG inline, s'adapte au thème). */
export function EmptyState({
  title,
  description,
  action,
  className,
  compact,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "py-8" : "py-16", className)}>
      <svg
        width={compact ? 88 : 120}
        height={compact ? 60 : 82}
        viewBox="0 0 120 82"
        fill="none"
        aria-hidden
        className="mb-4 text-muted-foreground"
      >
        <rect x="8" y="10" width="104" height="64" rx="10" className="fill-muted" />
        <rect x="8.5" y="10.5" width="103" height="63" rx="9.5" stroke="currentColor" strokeOpacity=".15" />
        <path
          d="M20 58 C 34 56, 40 40, 52 44 S 70 30, 80 34 S 96 22, 102 20"
          stroke="hsl(var(--trader-b))"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 5"
        />
        <circle cx="102" cy="20" r="4" fill="hsl(var(--trader-a))" />
        <rect x="20" y="64" width="10" height="2" rx="1" fill="currentColor" fillOpacity=".2" />
        <rect x="36" y="64" width="10" height="2" rx="1" fill="currentColor" fillOpacity=".2" />
        <rect x="52" y="64" width="10" height="2" rx="1" fill="currentColor" fillOpacity=".2" />
      </svg>
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-xs text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
