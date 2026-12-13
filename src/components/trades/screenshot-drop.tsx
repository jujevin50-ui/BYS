"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fileToCompressedDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

/** Zone de dépôt : glisser-déposer, clic ou coller (⌘V). */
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

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        void handle(item.getAsFile());
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handle]);

  if (value) {
    return (
      <div className="group relative overflow-hidden rounded-lg border bg-muted">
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
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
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
      <span className="text-[13px] font-medium">Dépose ta capture ici</span>
      <span className="text-[11px] text-muted-foreground">ou clique pour choisir · ⌘V pour coller</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handle(e.target.files?.[0])}
      />
    </button>
  );
}
