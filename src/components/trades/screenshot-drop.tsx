"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { fileToCompressedDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

/** Garde les images d'une liste de fichiers et les prépare ; prévient si rien n'est exploitable. */
async function readImages(files: Iterable<File | null>): Promise<string[]> {
  const all = [...files].filter((f): f is File => !!f);
  const images = all.filter((f) => f.type.startsWith("image/"));
  if (images.length < all.length) toast.error("Format non supporté", { description: "Dépose une image (PNG, JPG…)." });
  const done = await Promise.allSettled(images.map((f) => fileToCompressedDataUrl(f)));
  if (done.some((r) => r.status === "rejected")) toast.error("Image illisible", { description: "Une capture n'a pas pu être ajoutée." });
  return done.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

const pastedImages = (e: React.ClipboardEvent) =>
  [...(e.clipboardData?.items ?? [])].filter((i) => i.type.startsWith("image/")).map((i) => i.getAsFile());

/** Image déjà ajoutée, avec son bouton « Retirer ». */
function Preview({ src, onRemove }: { src: string; onRemove: () => void }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Capture du trade" className="max-h-56 w-full object-contain" />
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100"
      >
        <Trash2 className="size-3" /> Retirer
      </button>
    </>
  );
}

/** Zone d'ajout : un clic colle l'image du presse-papiers ; ⌘V, glisser-déposer ou fichier en secours. */
function DropZone({ onFiles, multiple, more }: { onFiles: (files: (File | null)[]) => void; multiple?: boolean; more?: boolean }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /** Clic : colle directement l'image du presse-papiers (capture copiée). */
  const pasteFromClipboard = async () => {
    try {
      const files: File[] = [];
      for (const it of await navigator.clipboard.read()) {
        const type = it.types.find((t) => t.startsWith("image/"));
        if (type) files.push(new File([await it.getType(type)], "capture.png", { type }));
      }
      if (files.length) onFiles(files);
      else toast("Aucune image dans le presse-papiers", { description: "Copie ta capture (⌘⇧4 / Win+Maj+S) puis clique à nouveau." });
    } catch {
      // Navigateur sans accès direct au presse-papiers : la zone reste sélectionnée, ⌘V colle ici
      toast("Appuie sur ⌘V / Ctrl+V pour coller la capture");
    }
  };

  return (
    <div data-add-shot={more || undefined}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = ""; // permet de rechoisir le même fichier
        }}
      />
      <button
        type="button"
        onClick={() => void pasteFromClipboard()}
        // ⌘V uniquement dans la zone sélectionnée (pas dans toutes les zones de la page)
        onPaste={(e) => {
          const files = pastedImages(e);
          if (!files.length) return;
          e.preventDefault();
          e.stopPropagation();
          onFiles(files);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFiles([...e.dataTransfer.files]);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          more ? "gap-0.5 py-3" : "gap-1.5 py-6",
          over ? "border-info bg-info/5" : "border-input hover:bg-accent/50",
        )}
      >
        {!more && <ImagePlus className="size-6 text-muted-foreground" strokeWidth={1.5} />}
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
          {more && <ImagePlus className="size-4 text-muted-foreground" strokeWidth={1.5} />}
          {more ? "Ajouter une autre capture" : "Clique pour coller ta capture"}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {more ? "clique pour coller, ou glisse des images" : multiple ? "ou glisse une ou plusieurs images" : "ou glisse une image"} ·{" "}
          <span
            role="link"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="underline hover:text-foreground"
          >
            {multiple ? "choisir des fichiers" : "choisir un fichier"}
          </span>
        </span>
      </button>
    </div>
  );
}

/** Une seule capture (revue « après » des bilans). */
export function ScreenshotDrop({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const add = async (files: (File | null)[]) => {
    const [first] = await readImages(files.slice(0, 1));
    if (first) onChange(first);
  };
  if (!value) return <DropZone onFiles={(files) => void add(files)} />;
  return (
    <div
      tabIndex={0}
      onPaste={(e) => {
        const files = pastedImages(e);
        if (!files.length) return;
        e.preventDefault();
        e.stopPropagation();
        void add(files);
      }}
      title="⌘V pour remplacer"
      className="group relative overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <Preview src={value} onRemove={() => onChange(undefined)} />
    </div>
  );
}

/** Autant de captures qu'on veut : celles déjà ajoutées, puis une zone pour en ajouter d'autres. */
export function ScreenshotsDrop({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  // La lecture d'une image prend un instant : on ajoute toujours à la liste la plus récente
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  const add = async (files: (File | null)[]) => {
    const images = await readImages(files);
    const { value: current, onChange: commit } = latest.current;
    const next = [...new Set([...current, ...images])];
    if (next.length > current.length) {
      latest.current.value = next;
      commit(next);
    } else if (images.length) toast("Cette capture est déjà ajoutée");
  };

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className={cn("grid gap-2", value.length > 1 && "sm:grid-cols-2")}>
          {value.map((src, i) => (
            <li key={src} className="group relative flex items-center overflow-hidden rounded-lg border bg-muted">
              <Preview src={src} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <DropZone multiple more={value.length > 0} onFiles={(files) => void add(files)} />
    </div>
  );
}
