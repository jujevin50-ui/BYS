"use client";

import { ArrowRight, FilePlus2, FolderOpen, History, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLastHandle, supportsFileSystemAccess } from "@/lib/data/file-repository";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";

function Choice({
  icon: Icon,
  title,
  description,
  onClick,
  tone,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  onClick: () => void;
  tone: string;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-4 rounded-xl border bg-card p-4 text-left shadow-soft transition-[box-shadow,transform,border-color] duration-150 hover:border-foreground/15 hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 active:scale-[0.99]"
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[10px]", tone)}>
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-[13px] text-muted-foreground">{description}</span>
      </span>
      <ArrowRight className="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.75} />
    </button>
  );
}

export function StartScreen() {
  const { data, booting, createNew, openFile, loadDemo, reopenLast } = useStore();
  const router = useRouter();
  const [newOpen, setNewOpen] = useState(false);
  const [names, setNames] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);
  const [lastFile, setLastFile] = useState<string | null>(null);
  const [fsa, setFsa] = useState(true);

  useEffect(() => {
    if (data) router.replace("/dashboard");
  }, [data, router]);

  useEffect(() => {
    setFsa(supportsFileSystemAccess());
    void getLastHandle().then((h) => setLastFile(h?.name ?? null));
  }, []);

  const go = async (fn: () => Promise<boolean> | void) => {
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok !== false) router.push("/dashboard");
  };

  // Ouverture automatique du dernier fichier en cours : pas d'écran d'accueil qui clignote
  if (booting || data) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <div className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          <span className="size-4 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-primary motion-reduce:animate-none" />
          Ouverture…
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden p-6">
      {/* halo discret aux couleurs des 2 traders */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-1/4 size-[420px] rounded-full bg-traderA/15 blur-[120px]" />
        <div className="absolute -right-32 bottom-1/4 size-[420px] rounded-full bg-traderB/15 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-[460px] overflow-hidden rounded-[14px] border bg-window/90 shadow-window backdrop-blur-xl">
        <div className="space-y-6 p-6 sm:p-8">
          <div className="text-center">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-blue-500 shadow-pop">
              <svg viewBox="0 0 24 24" className="size-7 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 17l5-5 4 3 7-8" />
                <path d="M15 7h4v4" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Bienvenue</h1>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Le journal de trading forex de votre binôme. Vos données restent dans un fichier .json, chez vous.
            </p>
          </div>

          <div className="space-y-2.5">
            {lastFile && (
              <>
                <Button size="lg" className="h-12 w-full text-sm" autoFocus disabled={busy} onClick={() => void go(reopenLast)}>
                  <History /> Reprendre {lastFile}
                </Button>
                <p className="px-2 pb-2 text-center text-[11px] leading-relaxed text-muted-foreground">
                  Dans la fenêtre du navigateur, choisis <strong className="font-medium text-foreground">« Autoriser à chaque visite »</strong> : le
                  fichier s&apos;ouvrira ensuite tout seul au lancement de l&apos;app.
                </p>
              </>
            )}
            <Choice
              icon={FilePlus2}
              title="Nouveau track record"
              description="Crée un fichier pour vous deux"
              tone="bg-traderA/15 text-traderA"
              onClick={() => setNewOpen(true)}
            />
            <Choice
              icon={FolderOpen}
              title="Ouvrir un fichier .json"
              description="Charge un track record existant"
              tone="bg-traderB/15 text-traderB"
              onClick={() => void go(openFile)}
            />
            <Choice
              icon={Sparkles}
              title="Données de démo"
              description="Explore l'app avec 5 mois de trades fictifs"
              tone="bg-secondary text-foreground"
              onClick={() => void go(loadDemo)}
            />
          </div>

          <p className="text-center text-[11px] text-muted-foreground">
            {fsa
              ? "Sauvegarde automatique directement dans le fichier choisi."
              : "Votre navigateur ne permet pas l'écriture directe : l'enregistrement télécharge une copie du fichier."}
          </p>
        </div>
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-sm">
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void go(() => createNew(names.a, names.b));
            }}
          >
            <DialogHeader>
              <DialogTitle>Nouveau track record</DialogTitle>
              <DialogDescription>Vos deux prénoms. Vous pourrez les modifier plus tard.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="na" className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-traderA" /> Trader 1 (ambre)
                </Label>
                <Input id="na" autoFocus required placeholder="Moi" value={names.a} onChange={(e) => setNames({ ...names, a: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nb" className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-traderB" /> Trader 2 (bleu)
                </Label>
                <Input id="nb" required placeholder="Mon ami" value={names.b} onChange={(e) => setNames({ ...names, b: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={busy}>
                {fsa ? "Choisir l'emplacement…" : "Créer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
