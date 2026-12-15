import { useId } from "react";

const S = "M66 34 C59 23 35 23 33 38 C31 53 72 51 72 69 C72 86 44 88 35 78";
const J = "M84 24 L84 76 C84 97 57 101 47 86";

/** Monogramme SJ : le S (violet) passe devant le J (turquoise). */
export function SjLogo({ size = 24, s = "currentColor", j = "currentColor", className }: { size?: number; s?: string; j?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="16 16 88 88" width={size} height={size} fill="none" className={className} aria-hidden>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
        <rect width="120" height="120" fill="#fff" />
        <path d={S} stroke="#000" strokeWidth="21" strokeLinecap="round" />
      </mask>
      <path d={J} stroke={j} strokeWidth="11" strokeLinecap="round" mask={`url(#${id})`} />
      <path d={S} stroke={s} strokeWidth="11" strokeLinecap="round" />
    </svg>
  );
}
