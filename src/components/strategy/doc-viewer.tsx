"use client";

import { Download, FileWarning } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { StrategyDoc } from "@/lib/types";

function toBlob(dataUrl: string) {
  const [head, b64] = dataUrl.split(",");
  const type = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export function kindOf(d: Pick<StrategyDoc, "name" | "type">) {
  const ext = d.name.toLowerCase().split(".").pop() ?? "";
  if (d.type === "application/pdf" || ext === "pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (["html", "htm"].includes(ext) || d.type === "text/html") return "html";
  if (["txt", "md"].includes(ext) || d.type.startsWith("text/")) return "text";
  return "other";
}

/** Contenu d'un document (PDF, .docx, texte), affiché tel quel dans la page. */
export function DocPreview({ doc }: { doc: StrategyDoc }) {
  const [url, setUrl] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const kind = kindOf(doc);

  useEffect(() => {
    setUrl(null);
    setHtml(null);
    setText(null);
    setError(false);
    const blob = toBlob(doc.dataUrl);
    let objectUrl: string | null = null;
    if (kind === "pdf") {
      objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      setUrl(objectUrl);
    } else if (kind === "docx") {
      void (async () => {
        try {
          const mammoth = await import("mammoth/mammoth.browser");
          const res = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
          setHtml(res.value);
        } catch {
          setError(true);
        }
      })();
    } else if (kind === "html") {
      void blob.text().then(setHtml);
    } else if (kind === "text") {
      void blob.text().then(setText);
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, kind]);

  return (
    <div className="size-full overflow-auto bg-muted/30 scrollbar-thin">
      {kind === "pdf" && url && <iframe src={url} title={doc.name} className="size-full border-0" />}
      {kind === "docx" && html !== null && (
        <article
          className="mx-auto my-6 max-w-[800px] rounded-lg bg-white p-10 text-[14px] leading-relaxed text-neutral-900 shadow-soft [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:font-semibold [&_img]:max-w-full [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-3 [&_table]:my-3 [&_td]:border [&_td]:p-1.5 [&_ul]:list-disc"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
      {kind === "html" && html !== null && (
        // HTML isolé dans un iframe sans scripts
        <iframe srcDoc={html} sandbox="" title={doc.name} className="size-full border-0 bg-white" />
      )}
      {kind === "docx" && html === null && !error && <p className="p-10 text-center text-[13px] text-muted-foreground">Chargement…</p>}
      {kind === "text" && text !== null && <pre className="mx-auto my-6 max-w-[800px] whitespace-pre-wrap rounded-lg bg-card p-8 text-[13px]">{text}</pre>}
      {(kind === "other" || error) && (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-[13px] text-muted-foreground">
          <FileWarning className="size-8" strokeWidth={1.5} />
          Aperçu impossible pour ce format (ancien .doc, .odt…).
          <br />
          Enregistre-le en PDF ou en .docx pour le voir ici, ou télécharge-le.
        </div>
      )}
    </div>
  );
}

/** Aperçu plein écran */
export function DocViewer({ doc, onClose }: { doc: StrategyDoc | null; onClose: () => void }) {
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[calc(92dvh/var(--app-zoom,1))] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        {doc && (
          <>
            <div className="flex items-center gap-3 border-b px-4 py-3 pr-12">
              <DialogTitle className="min-w-0 flex-1 truncate text-[14px] font-semibold">{doc.name}</DialogTitle>
              <a href={doc.dataUrl} download={doc.name} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-muted-foreground hover:bg-accent hover:text-foreground">
                <Download className="size-3.5" /> Télécharger
              </a>
            </div>
            <div className="min-h-0 flex-1">
              <DocPreview doc={doc} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
