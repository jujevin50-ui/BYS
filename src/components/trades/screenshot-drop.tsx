"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { fileToCompressedDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

/** Zone capture : un clic colle l'image du presse-papiers ; glisser-déposer ou fichier en secours. */
export function ScreenshotDrop({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Format non supporté", { description: "Dépose une image (PNG, JPG…)." });
        return;
      }
      onChange(await fileToCompressedDataUrl(file));
    },
    [onChange],
  );

  /** Clic : colle directement l'image du presse-papiers (capture copiée). */
  const pasteFromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await it.getType(type);
          await handle(new File([blob], "capture.png", { type }));
          return;
        }
      }
      toast("Aucune image dans le presse-papiers", { description: "Copie ta capture (⌘⇧4 / Win+Maj+S) puis clique à nouveau." });
    } catch {
      // Navigateur sans accès direct au presse-papiers : la zone reste sélectionnée, ⌘V colle ici
      toast("Appuie sur ⌘V / Ctrl+V pour coller la capture");
    }
  };

  // ⌘V uniquement dans la zone sélectionnée (pas dans toutes les zones de la page)
  const onPaste = (e: React.ClipboardEvent) => {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
    if (item) {
      e.preventDefault();
      e.stopPropagation();
      void handle(item.getAsFile());
    }
  };

  if (value) {
    return (
      <div tabIndex={0} onPaste={onPaste} title="⌘V pour remplacer" className="group relative overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value} alt="Capture du trade" className="max-h-56 w-full object-contain" />
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Trash2 className="size-3" /> Retirer
        </button>
      </div>
    );
  }

  return (
    <>
    <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handle(e.target.files?.[0])} />
    <button
      type="button"
      onClick={() => void pasteFromClipboard()}
      onPaste={onPaste}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void handle(e.dataTransfer.files?.[0]);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        over ? "border-primary bg-primary/5" : "border-input hover:bg-accent/50",
      )}
    >
      <ImagePlus className="size-6 text-muted-foreground" strokeWidth={1.5} />
      <span className="text-[13px] font-medium">Clique pour coller ta capture</span>
      <span className="text-[11px] text-muted-foreground">
        ou glisse une image ·{" "}
        <span
          role="link"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="underline hover:text-foreground"
        >
          choisir un fichier
        </span>
      </span>
    </button>
    </>
  );
}
