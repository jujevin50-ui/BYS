"use client";

import { HoldButton } from "@/components/ui/hold-button";
import { Download, FileText, Paperclip, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { DocPreview, kindOf } from "@/components/strategy/doc-viewer";
import { Button } from "@/components/ui/button";
import { useTrackRecord } from "@/lib/data/store";
import type { StrategyDoc } from "@/lib/types";
import { usePersistentState } from "@/lib/use-persistent-state";
import { cn, uid } from "@/lib/utils";

const MAX = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.odt,.txt,.md,.rtf,.html,.htm,application/pdf";
const KIND_LABEL = { pdf: "PDF", docx: "Word", html: "HTML", text: "Texte", other: "Document" } as const;

function readAsDataUrl(file: File) {
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

function size(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo` : `${Math.ceil(n / 1024)} Ko`;
}

export default function StrategiesPage() {
  const { data, trader: id, updateTrader, canAutoSave, repoLabel } = useTrackRecord();
  const trader = data.traders.find((t) => t.id === id)!;
  const docs = trader.strategyDocs ?? [];
  const [selectedId, setSelectedId] = usePersistentState<string>(`tr-strategy-doc-${id}`, "", (v): v is string => typeof v === "string");
  const selected = docs.find((d) => d.id === selectedId) ?? docs[0] ?? null;
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | File[]) => {
    const added: StrategyDoc[] = [];
    for (const f of [...files]) {
      if (f.size > MAX) {
        toast.error(`${f.name} dépasse 10 Mo`);
        continue;
      }
      added.push({ id: uid("doc"), name: f.name, type: f.type, size: f.size, dataUrl: await readAsDataUrl(f), addedAt: new Date().toISOString() });
    }
    if (!added.length) return;
    updateTrader(trader.id, { strategyDocs: [...docs, ...added] });
    setSelectedId(added[0].id);
    const what = added.length > 1 ? `${added.length} documents ajoutés` : `${added[0].name} ajouté`;
    if (canAutoSave) toast.success(what, { description: `Enregistré dans ${repoLabel}` });
    else toast.warning(what, { description: "Pas de fichier lié : fais ⌘S pour l'enregistrer." });
  };

  const remove = (d: StrategyDoc) => {
    updateTrader(trader.id, { strategyDocs: docs.filter((x) => x.id !== d.id) });
    if (selected?.id === d.id) setSelectedId("");
  };

  return (
    <div
      className="flex h-[calc(100dvh/var(--app-zoom,1)-7rem)] flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void add(e.dataTransfer.files);
      }}
    >
      <PageHeader
        title="Stratégie"
        subtitle={trader.name}
        period={false}
        actions={
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <Paperclip /> Importer
          </Button>
        }
      />
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void add(e.target.files);
          e.target.value = "";
        }}
      />

      {docs.length === 0 ? (
        <button
          onClick={() => input.current?.click()}
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-[13px] text-muted-foreground transition-colors hover:bg-accent/40",
            drag && "border-info bg-info/5",
          )}
        >
          <Paperclip className="size-6" strokeWidth={1.5} />
          Glisse tes PDF, Word ou HTML ici, ou clique pour importer
        </button>
      ) : (
        <div className={cn("flex min-h-0 flex-1 overflow-hidden rounded-xl border bg-card", drag && "ring-2 ring-info")}>
          {/* Liste */}
          <ul className="w-[280px] shrink-0 space-y-1 overflow-y-auto border-r p-2 scrollbar-thin">
            {docs.map((d) => {
              const active = selected?.id === d.id;
              return (
                <li key={d.id}>
                  <button
                    onClick={() => setSelectedId(d.id)}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-lg border-l-[3px] px-3 py-2.5 text-left transition-colors",
                      active ? "border-info bg-info/10" : "border-transparent hover:bg-accent/60",
                    )}
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{d.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        <span className="text-cat">{KIND_LABEL[kindOf(d)]}</span> · {size(d.size)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Aperçu */}
          {selected && (
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-2 border-b px-4 py-2.5">
                <h2 className="min-w-0 flex-1 truncate text-[14px] font-semibold">{selected.name}</h2>
                <Button variant="secondary" size="sm" asChild>
                  <a href={selected.dataUrl} download={selected.name}>
                    <Download /> Télécharger
                  </a>
                </Button>
                <HoldButton variant="ghost" size="icon-sm" aria-label={`Supprimer ${selected.name}`} onConfirm={() => remove(selected)}>
                  <Trash2 />
                </HoldButton>
              </div>
              <div className="min-h-0 flex-1">
                <DocPreview key={selected.id} doc={selected} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
