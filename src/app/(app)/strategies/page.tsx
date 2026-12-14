"use client";

import { Download, FileText, Maximize2, Paperclip, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { DocPreview, DocViewer } from "@/components/strategy/doc-viewer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { useTrackRecord } from "@/lib/data/store";
import { fdate } from "@/lib/format";
import type { StrategyDoc } from "@/lib/types";
import { uid } from "@/lib/utils";

const MAX = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.odt,.txt,.md,.rtf,application/pdf";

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
  const [text, setText] = useState(trader.strategyText ?? "");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState<StrategyDoc | null>(null);
  useEffect(() => setText(trader.strategyText ?? ""), [trader.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Enregistre le texte 600 ms après la dernière frappe
  useEffect(() => {
    if (text === (trader.strategyText ?? "")) return;
    const t = setTimeout(() => updateTrader(trader.id, { strategyText: text }), 600);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (files: FileList | File[]) => {
    const list = [...files];
    const added: StrategyDoc[] = [];
    for (const f of list) {
      if (f.size > MAX) {
        toast.error(`${f.name} dépasse 10 Mo`);
        continue;
      }
      added.push({ id: uid("doc"), name: f.name, type: f.type, size: f.size, dataUrl: await readAsDataUrl(f), addedAt: new Date().toISOString() });
    }
    if (!added.length) return;
    updateTrader(trader.id, { strategyDocs: [...docs, ...added] });
    // Les documents sont stockés dans le fichier .json de l'app (sauvegarde automatique)
    const what = added.length > 1 ? `${added.length} documents ajoutés` : `${added[0].name} ajouté`;
    if (canAutoSave) toast.success(what, { description: `Enregistré dans ${repoLabel}` });
    else toast.warning(what, { description: "Pas de fichier lié : fais ⌘S pour l'enregistrer." });
  };

  return (
    <>
      <PageHeader title="Stratégie" subtitle={trader.name} period={false} />
      <div className="mx-auto max-w-5xl space-y-4">
        <Card className="p-0">
          <Textarea
            aria-label="Ma stratégie"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Décris ta stratégie : setups, conditions d'entrée, gestion du risque, sorties…"
            className="min-h-[360px] resize-y border-0 bg-transparent p-5 text-[14px] leading-relaxed shadow-none focus-visible:ring-0"
          />
        </Card>

        <Card
          className={drag ? "border-primary bg-primary/5 p-4" : "p-4"}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void add(e.dataTransfer.files);
          }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold">Documents</h2>
            <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>
              <Paperclip /> Importer
            </Button>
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
          </div>
          {docs.length ? (
            <div className="space-y-4">
              {docs.map((d) => (
                <div key={d.id} className="overflow-hidden rounded-lg border">
                  <div className="flex items-center gap-3 border-b bg-card px-3 py-2">
                    <FileText className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{d.name}</span>
                    <span className="hidden shrink-0 text-[11px] text-muted-foreground tabular sm:inline">
                      {size(d.size)} · {fdate(d.addedAt, "d MMM yyyy")}
                    </span>
                    <button aria-label={`Agrandir ${d.name}`} onClick={() => setViewing(d)} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                      <Maximize2 className="size-4" strokeWidth={1.75} />
                    </button>
                    <a href={d.dataUrl} download={d.name} aria-label={`Télécharger ${d.name}`} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                      <Download className="size-4" strokeWidth={1.75} />
                    </a>
                    <button
                      aria-label={`Supprimer ${d.name}`}
                      onClick={() => confirm(`Supprimer ${d.name} ?`) && updateTrader(trader.id, { strategyDocs: docs.filter((x) => x.id !== d.id) })}
                      className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-loss"
                    >
                      <Trash2 className="size-4" strokeWidth={1.75} />
                    </button>
                  </div>
                  <div className="h-[75vh]">
                    <DocPreview doc={d} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed py-8 text-center text-[13px] text-muted-foreground">
              Glisse tes PDF ou documents ici, ou clique sur « Importer ».
            </p>
          )}
        </Card>
      </div>
      <DocViewer doc={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
