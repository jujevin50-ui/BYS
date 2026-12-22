import { cn } from "@/lib/utils";

/** Score du setup : barre neutre + valeur sur le maximum possible. */
export function ScoreBar({ score, max, ratio, className }: { score: number; max: number; ratio: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center align-middle gap-2 tabular", className)} title={`Score ${score} sur ${max} (${Math.round(ratio * 100)} %)`}>
      <span aria-hidden className="h-[3px] w-12 overflow-hidden rounded-full bg-foreground/10">
        <span className="block h-full rounded-full bg-foreground/60" style={{ width: `${ratio * 100}%` }} />
      </span>
      <span className="text-[12px]">
        {score}/{max}
      </span>
    </span>
  );
}
