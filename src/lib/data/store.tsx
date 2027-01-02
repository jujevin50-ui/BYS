"use client";

import { accountOptions } from "@/lib/accounts";
import { setAmountsHidden } from "@/lib/format";
import { readStored, writeStored } from "@/lib/use-persistent-state";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import { PERIOD_LABELS } from "@/lib/types";
import type { AnalysisInput, ExitType, AnalysisStatus, OpenPositionInput, PeriodFilter, ReviewInput, StrategyInput, TradeInput, Trader, TraderFilter, TraderId, TrackRecord } from "@/lib/types";
import type { TrackRecordRepository } from "./repository";
import { FileRepository, MemoryRepository, downloadJson, pickCopy, supportsFileSystemAccess } from "./file-repository";
import { createEmptyTrackRecord } from "./schema";
import { createDemoTrackRecord } from "./demo";
import * as M from "./mutations";
import { applyDiff, hasActivity, importCopy as mergeCopy, mergeRecords, stampChanges } from "./merge";

const CLOSED_KEY = "tr-closed";

/** Une action : l'état juste avant et juste après (on n'annule que cette différence) */
type Change = { before: TrackRecord; after: TrackRecord };

const isPeriod = (v: unknown): v is PeriodFilter => typeof v === "string" && v in PERIOD_LABELS;
const isRecordOf =
  <T,>(ok: (v: unknown) => v is T) =>
  (v: unknown): v is Record<string, T> =>
    !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(ok);

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

interface StoreValue {
  data: TrackRecord | null;
  /** Vrai pendant la tentative d'ouverture automatique du dernier fichier au lancement */
  booting: boolean;
  repoLabel: string;
  canAutoSave: boolean;
  saveState: SaveState;
  lastSavedAt: Date | null;

  /* Démarrage */
  createNew: (nameA: string, nameB: string) => Promise<boolean>;
  openFile: () => Promise<boolean>;
  reopenLast: () => Promise<boolean>;
  loadDemo: () => void;
  close: () => void;

  /* Persistance */
  save: () => Promise<void>;
  /** Actualise (logo) : synchronise les deux traders avec le fichier, annonce le résultat et réaffiche la page. */
  refresh: () => Promise<void>;
  /** Incrémenté à chaque actualisation (sert de clé pour réafficher la page). */
  refreshKey: number;
  /** Copie tout dans un nouveau fichier et continue dedans (`shared` : fichier à partager avec le binôme) */
  saveAs: (shared?: boolean) => Promise<void>;
  /** Fusionne une autre copie du journal dans le fichier ouvert */
  importCopy: () => Promise<void>;
  /** Envoie les données ouvertes dans le fichier partagé avec le binôme, puis continue dedans */
  sendToShared: () => Promise<void>;

  /* Mutations */
  addTrade: (t: TradeInput) => void;
  updateTrade: (id: string, patch: Partial<TradeInput>) => void;
  deleteTrade: (id: string) => void;
  upsertReview: (r: ReviewInput) => void;
  deleteReview: (id: string) => void;
  updateTrader: (id: TraderId, patch: Partial<Omit<Trader, "id" | "color">>) => void;
  upsertStrategy: (input: StrategyInput, id?: string) => void;
  deleteStrategy: (id: string) => void;
  updateSettings: (patch: Partial<Pick<TrackRecord, "name" | "currency" | "pairs">>) => void;

  /* Desk : positions en cours et analyses */
  openPosition: (p: OpenPositionInput) => void;
  updatePosition: (id: string, patch: Partial<OpenPositionInput>) => void;
  closePosition: (id: string, result: { r: number; pnl: number; gross?: number; riskPercent?: number; notes?: string; rating?: number; exitType?: ExitType; commission?: number; swap?: number }) => void;
  deletePosition: (id: string) => void;
  upsertAnalysis: (a: AnalysisInput, id?: string) => void;
  setAnalysisStatus: (id: string, status: AnalysisStatus) => void;
  cancelAnalysis: (id: string, reason: string) => void;
  setAnalysisFeedback: (id: string, traderId: TraderId, vote: "up" | "down" | null, note?: string) => void;
  deleteAnalysis: (id: string) => void;

  /* Filtres globaux. `trader` = membre actif (choisi dans la sidebar) : toutes les pages sont à son nom. */
  /** Période de la page affichée (chaque membre a la sienne, page par page) */
  period: PeriodFilter;
  setPeriod: (p: PeriodFilter) => void;
  trader: TraderId;
  setTrader: (t: TraderId) => void;
  /** Filtre de compte de la page affichée (chaque membre a le sien, page par page) : « all » ou une valeur de `accountOptions` */
  accountFilter: string;
  /** Membres dont les comptes sont proposés dans le filtre de la page */
  accountScope: TraderFilter;
  setAccountFilter: (a: string) => void;
  /** Seul filtre de membre dans une page : celui du Dashboard (binôme, ou un membre) */
  dashboardScope: TraderFilter;
  setDashboardScope: (t: TraderFilter) => void;
  /** Montants remplacés par des points partout (réglage de cet appareil) */
  hideAmounts: boolean;
  setHideAmounts: (v: boolean) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

const AUTOSAVE_DELAY = 800;
/** Relecture du fichier partagé (ne lit que sa date tant qu'il n'a pas changé) */
const PULL_EVERY = 5000;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<TrackRecord | null>(null);
  const [repo, setRepo] = useState<TrackRecordRepository | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [defaultPeriod, setPeriodState] = useState<PeriodFilter>("90d");
  const [trader, setTraderState] = useState<TraderId>("a");
  const [dashboardScopes, setDashboardScopes] = useState<Partial<Record<TraderId, TraderFilter>>>({});
  const [hideAmounts, setHideAmountsState] = useState(false);
  // Pendant le rendu : les composants qui suivent formatent leurs montants avec la bonne valeur
  setAmountsHidden(hideAmounts);
  const setHideAmounts = useCallback((v: boolean) => setHideAmountsState(writeStored("tr-hide-amounts", v)), []);
  /** Vue du Dashboard : chaque membre a la sienne */
  const dashboardScope = dashboardScopes[trader] ?? "all";
  /* Filtres propres à chaque membre et à chaque page (période, compte), mémorisés entre deux visites */
  const page = usePathname().split("/")[1] || "dashboard";
  const [periods, setPeriods] = useState<Record<string, PeriodFilter>>({});
  const [accounts, setAccounts] = useState<Record<string, string>>({});
  useEffect(() => {
    const p = localStorage.getItem("tr-period"); // ancien réglage commun : sert de valeur de départ
    if (isPeriod(p)) setPeriodState(p);
    setHideAmountsState(readStored("tr-hide-amounts", false, (v): v is boolean => typeof v === "boolean"));
    setPeriods(readStored("tr-periods", {}, isRecordOf(isPeriod)));
    setAccounts(readStored("tr-accounts", {}, isRecordOf((v): v is string => typeof v === "string")));
  }, []);
  // Les clés sans membre datent d'avant les filtres par membre : elles servent de valeur de départ
  const periodKey = `${trader}:${page}`;
  const period = periods[periodKey] ?? periods[page] ?? defaultPeriod;
  /** Membres visibles sur la page : les deux sur le Desk et le Dashboard en vue binôme */
  const accountScope: TraderFilter = page === "dashboard" ? dashboardScope : page === "desk" ? "all" : trader;
  const accountKey = `${trader}:${page}:${accountScope}`;
  // Compte mémorisé qui n'existe pas dans le fichier ouvert : « Tous les comptes »
  const storedAccount = accounts[accountKey] ?? accounts[`${page}:${accountScope}`] ?? "all";
  const accountFilter = data && accountOptions(data.traders, accountScope).some((o) => o.value === storedAccount) ? storedAccount : "all";
  const setPeriod = useCallback((p: PeriodFilter) => {
    setPeriods((prev) => writeStored("tr-periods", { ...prev, [periodKey]: p }));
  }, [periodKey]);
  const setAccountFilter = useCallback((a: string) => {
    setAccounts((prev) => writeStored("tr-accounts", { ...prev, [accountKey]: a }));
  }, [accountKey]);

  /* Membre actif et vue du dashboard mémorisés entre deux visites + couleur d'accent du membre */
  useEffect(() => {
    const saved = localStorage.getItem("tr-trader");
    if (saved === "a" || saved === "b") setTraderState(saved);
    const isScope = (v: unknown): v is TraderFilter => v === "all" || v === "a" || v === "b";
    setDashboardScopes(readStored("tr-dashboard-scopes", {}, isRecordOf(isScope)));
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute("data-trader", trader);
  }, [trader]);
  const setTrader = useCallback((t: TraderId) => {
    setTraderState(t);
    localStorage.setItem("tr-trader", t);
  }, []);
  const setDashboardScope = useCallback((t: TraderFilter) => {
    setDashboardScopes((prev) => writeStored("tr-dashboard-scopes", { ...prev, [trader]: t }));
  }, [trader]);

  const dataRef = useRef(data);
  dataRef.current = data;
  const repoRef = useRef(repo);
  repoRef.current = repo;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Historique pour Ctrl+Z / Ctrl+Maj+Z */
  const past = useRef<Change[]>([]);
  const future = useRef<Change[]>([]);
  /* Synchronisation : modifications pas encore écrites, file d'attente, dernière erreur affichée */
  const pending = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const lastError = useRef("");

  const attach = useCallback((r: TrackRecordRepository, d: TrackRecord) => {
    try {
      sessionStorage.removeItem(CLOSED_KEY);
    } catch {}
    if (timer.current) clearTimeout(timer.current);
    pending.current = false;
    repoRef.current = r;
    dataRef.current = d;
    setRepo(r);
    past.current = [];
    future.current = [];
    setData(d);
    setSaveState(r.canAutoSave ? "saved" : r.kind === "memory" ? "idle" : "dirty");
    setLastSavedAt(r.canAutoSave ? new Date() : null);
  }, []);

  /** Ouvre un fichier, complété par ce que cet appareil y avait écrit et qui aurait disparu entre-temps. */
  const attachFile = useCallback(async (r: FileRepository) => {
    const fromFile = await r.load();
    const copy = await r.localCopy();
    const m = copy ? mergeRecords(fromFile, copy) : null;
    attach(r, m ? m.data : fromFile);
    if (m?.changedLocal) pending.current = true; // réécrit au prochain passage
    else r.keepLocalCopy(fromFile);
  }, [attach]);

  /* ------------------------------ Persistance ----------------------------- */

  /**
   * Synchronise avec le fichier : relit ce que le binôme y a écrit, fusionne, puis écrit si on a du nouveau.
   * Une seule à la fois ; `write` force l'écriture (⌘S), `full` relit tout et laisse l'appelant annoncer le résultat (logo).
   * Retourne le message d'erreur, ou null si tout va bien.
   */
  const sync = useCallback((opts: { write?: boolean; silent?: boolean; full?: boolean } = {}): Promise<string | null> => {
    const { write = false, silent = true, full = false } = opts;
    const run = async (): Promise<string | null> => {
      const r = repoRef.current;
      if (!r || !dataRef.current || r.kind === "memory") return null;
      if (!r.canAutoSave && !write) return null;

      const fail = (message: string) => {
        if (!pending.current && silent) return message; // simple relecture : on réessaiera au prochain passage
        setSaveState("error");
        if (!full && (!silent || lastError.current !== message)) toast.error("Échec de l'enregistrement", { description: message });
        lastError.current = message;
        return message;
      };

      let remote: TrackRecord | "empty" | null = null;
      for (let attempt = 0; ; attempt++) {
        try {
          remote = (await r.pull?.(full)) ?? null;
          break;
        } catch (e) {
          // Fichier en cours de remplacement par le service de partage : on n'écrit jamais par-dessus sans l'avoir lu
          if (attempt >= 2) return fail(`Fichier illisible pour l'instant : ${e instanceof Error ? e.message : String(e)}`);
          await new Promise((ok) => setTimeout(ok, 400));
        }
      }
      if (repoRef.current !== r || !dataRef.current) return null;
      if (remote === "empty") pending.current = true;
      else if (remote) {
        const m = mergeRecords(dataRef.current, remote);
        if (m.changedLocal) {
          dataRef.current = m.data;
          setData(m.data);
        }
        if (m.changedRemote) pending.current = true;
        if (m.changedLocal && !m.changedRemote && r instanceof FileRepository) r.keepLocalCopy(m.data);
      }
      if (!pending.current && !write) return null;

      const d = dataRef.current;
      setSaveState("saving");
      const res = await r.save(d);
      if (repoRef.current !== r) return null;
      if (res.status === "saved" || res.status === "downloaded") {
        lastError.current = "";
        // Modifié pendant l'écriture : l'enregistrement automatique suivant s'en charge
        pending.current = dataRef.current !== d;
        setSaveState(pending.current ? "dirty" : "saved");
        setLastSavedAt(new Date());
        if (r instanceof FileRepository) r.keepLocalCopy(d);
        if (!silent) toast.success(res.status === "saved" ? "Enregistré" : "Copie téléchargée", { description: r.label });
      } else if (res.status === "error") {
        pending.current = true;
        return fail(res.message);
      } else {
        setSaveState("dirty");
      }
      return null;
    };
    const done = queue.current.then(run);
    queue.current = done.catch(() => {});
    return done;
  }, []);

  // Le binôme écrit dans le même fichier : on le relit régulièrement, et dès qu'on revient sur l'app
  useEffect(() => {
    if (!repo?.canAutoSave) return;
    const pull = () => void sync();
    const id = setInterval(pull, PULL_EVERY);
    window.addEventListener("focus", pull);
    document.addEventListener("visibilitychange", pull);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", pull);
      document.removeEventListener("visibilitychange", pull);
    };
  }, [repo, sync]);

  const saveAs = useCallback(async (shared = false) => {
    const d = dataRef.current;
    if (!d) return;
    if (!supportsFileSystemAccess()) {
      downloadJson(d);
      setSaveState("saved");
      setLastSavedAt(new Date());
      toast.success("Copie téléchargée", {
        description: "Ton navigateur ne permet pas l'écriture directe : rouvre ce fichier la prochaine fois.",
      });
      return;
    }
    try {
      // Nom daté pour le fichier partagé : il ne remplace pas l'ancien dans le même dossier
      const r = await FileRepository.create(d, shared ? `-partage-${format(new Date(), "yyyy-MM-dd")}` : "");
      if (!r) return;
      if (timer.current) clearTimeout(timer.current);
      repoRef.current = r;
      setRepo(r);
      pending.current = dataRef.current !== d;
      r.keepLocalCopy(d);
      setSaveState("saved");
      setLastSavedAt(new Date());
      if (shared)
        toast.success("Fichier partagé créé", {
          description: `${d.traders.map((t) => `${t.name} : ${d.trades.filter((x) => x.traderId === t.id).length}`).join(" · ")} trades copiés dans ${r.label}. Partage-le maintenant avec ton binôme, en « Éditeur ».`,
          duration: 12_000,
        });
      else toast.success("Enregistré", { description: r.label });
      if (pending.current) void sync(); // modifié pendant le choix du fichier
    } catch (e) {
      toast.error("Échec de l'enregistrement", { description: String(e) });
    }
  }, [sync]);

  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(async () => {
    const r = repoRef.current;
    const options = { id: "sync" }; // plusieurs clics : un seul message à l'écran
    try {
      if (r instanceof FileRepository && r.canAutoSave) {
        if (!(await r.ensureAccess())) throw new Error("Autorise l'accès au fichier pour synchroniser.");
        if (timer.current) clearTimeout(timer.current);
        const error = await sync({ full: true });
        if (error) throw new Error(error);
        const d = dataRef.current;
        if (d) {
          const count = (id: TraderId) => d.trades.filter((t) => t.traderId === id).length;
          const missing = d.traders.filter((t) => !count(t.id));
          toast.success("Synchronisé avec le fichier", {
            ...options,
            description: [
              `${d.traders.map((t) => `${t.name} : ${count(t.id)} trade${count(t.id) > 1 ? "s" : ""}`).join(" · ")} dans ${r.label}.`,
              ...(missing.length === 1 ? [`Aucun trade de ${missing[0].name} : vérifie que vous ouvrez tous les deux ce même fichier.`] : []),
            ].join(" "),
          });
        }
      } else {
        toast("Pas de fichier synchronisé", {
          ...options,
          description: r?.kind === "memory" ? "Ces données ne sont pas encore dans un fichier." : "Ouvre le fichier partagé dans Chrome ou Edge pour synchroniser.",
        });
      }
    } catch (e) {
      toast.error("Synchronisation impossible", { ...options, description: e instanceof Error ? e.message : String(e) });
    }
    setRefreshKey((k) => k + 1);
  }, [sync]);

  const save = useCallback(async () => {
    const r = repoRef.current;
    if (!r) return;
    if (timer.current) clearTimeout(timer.current);
    if (r.kind === "memory") return saveAs();
    await sync({ write: true, silent: false });
  }, [saveAs, sync]);

  /* Remplace les données puis planifie l'autosave. */
  const commit = useCallback(
    (next: TrackRecord) => {
      pending.current = true;
      dataRef.current = next;
      setData(next);
      setSaveState("dirty");
      if (repoRef.current?.canAutoSave) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void sync(), AUTOSAVE_DELAY);
      }
    },
    [sync],
  );

  /* Applique une mutation (annulable avec Ctrl+Z). */
  const mutate = useCallback(
    (fn: (d: TrackRecord) => TrackRecord) => {
      const d = dataRef.current;
      if (!d) return;
      const raw = fn(d);
      if (raw === d) return;
      const next = stampChanges(d, raw);
      past.current.push({ before: d, after: next });
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      commit(next);
    },
    [commit],
  );

  const undo = useCallback(() => {
    const change = past.current.pop();
    const d = dataRef.current;
    if (!change || !d) return toast("Rien à annuler");
    future.current.push(change);
    commit(stampChanges(d, applyDiff(d, change.after, change.before)));
    toast("Action annulée", { action: { label: "Rétablir", onClick: () => redoRef.current() } });
  }, [commit]);
  const redo = useCallback(() => {
    const change = future.current.pop();
    const d = dataRef.current;
    if (!change || !d) return toast("Rien à rétablir");
    past.current.push(change);
    commit(stampChanges(d, applyDiff(d, change.before, change.after)));
    toast("Action rétablie");
  }, [commit]);
  const redoRef = useRef(redo);
  const undoRef = useRef(undo);
  undoRef.current = undo;
  redoRef.current = redo;

  /* Raccourcis : Ctrl/⌘+Z annule, Ctrl/⌘+Maj+Z ou Ctrl+Y rétablit (hors champs de saisie : annulation native du texte) */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (!dataRef.current) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  /* Avertit avant de quitter si des modifications ne sont pas sur le disque. */
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "saving") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  /* ------------------------------- Démarrage ------------------------------ */

  // Efface les identifiants laissés sur l'appareil par l'ancienne liaison Myfxbook, retirée de l'app.
  useEffect(() => {
    try {
      indexedDB.deleteDatabase("track-record-myfxbook");
    } catch {
      /* stockage indisponible : rien à effacer */
    }
  }, []);

  // Au lancement : rouvre directement le dernier fichier si le navigateur le permet sans clic.
  const [booting, setBooting] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (sessionStorage.getItem(CLOSED_KEY)) return; // fichier fermé volontairement dans cet onglet
        const r = await FileRepository.reopenLast({ silent: true });
        if (r && !cancelled) await attachFile(r);
      } catch {
        /* fichier déplacé ou supprimé : on reste sur l'écran d'accueil */
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attachFile]);

  const createNew = useCallback(
    async (nameA: string, nameB: string) => {
      const d = createEmptyTrackRecord(nameA, nameB, `Track Record ${nameA} & ${nameB}`);
      try {
        if (supportsFileSystemAccess()) {
          const r = await FileRepository.create(d);
          if (!r) return false;
          attach(r, d);
        } else {
          attach(new MemoryRepository(d, "Nouveau · non enregistré"), d);
        }
        return true;
      } catch (e) {
        toast.error("Impossible de créer le fichier", { description: String(e) });
        return false;
      }
    },
    [attach],
  );

  const openFile = useCallback(async () => {
    try {
      const r = await FileRepository.open();
      if (!r) return false;
      await attachFile(r);
      toast.success("Fichier ouvert", { description: r.label });
      return true;
    } catch (e) {
      toast.error("Fichier invalide", { description: e instanceof Error ? e.message : String(e) });
      return false;
    }
  }, [attachFile]);

  const reopenLast = useCallback(async () => {
    try {
      const r = await FileRepository.reopenLast();
      if (!r) return false;
      await attachFile(r);
      toast.success("Fichier rouvert", { description: r.label });
      return true;
    } catch (e) {
      toast.error("Impossible de rouvrir le fichier", { description: e instanceof Error ? e.message : String(e) });
      return false;
    }
  }, [attachFile]);

  /** Ajoute au journal ouvert ce que contient une autre copie (l'autre fichier n'est pas modifié). */
  const importCopy = useCallback(async () => {
    try {
      const other = await pickCopy();
      const d = dataRef.current;
      if (!other || !d) return;
      const next = mergeCopy(d, other);
      const had = new Set(d.trades.map((t) => t.id));
      const count = (id: TraderId) => next.trades.filter((t) => t.traderId === id && !had.has(t.id)).length;
      mutate(() => next);
      toast.success("Copie fusionnée", {
        description: next.traders.map((t) => `${t.name} : +${count(t.id)} trade${count(t.id) > 1 ? "s" : ""}`).join(" · "),
        duration: 10_000,
        action: { label: "Annuler", onClick: () => undoRef.current() },
      });
    } catch (e) {
      toast.error("Fichier invalide", { description: e instanceof Error ? e.message : String(e) });
    }
  }, [mutate]);

  const sendToShared = useCallback(async () => {
    const current = repoRef.current;
    if (!current || current.kind === "memory") {
      toast.error("Rien à envoyer", { description: "Ce sont des données de démo ou un journal pas encore enregistré." });
      return;
    }
    try {
      const target = await FileRepository.pickShared();
      if (!target) return;
      if (current instanceof FileRepository && (await target.isSameFile(current))) {
        await sync({ write: true });
        toast.success("Déjà connecté", { description: `Tu travailles déjà dans ${target.label}, tout y est enregistré.` });
        return;
      }
      const shared = await target.load();
      // L'ancien fichier reste complet : on y écrit ce qui était en attente avant de le quitter
      if (timer.current) clearTimeout(timer.current);
      await sync();
      const d = dataRef.current;
      if (!d || repoRef.current !== current) return;
      // Fichier partagé encore vide : nos réglages (devise, nom) servent de base
      const next = hasActivity(shared) ? mergeCopy(shared, d) : mergeCopy(d, shared);
      attach(target, stampChanges(shared, next));
      pending.current = true;
      await sync();
      if (pending.current) return; // l'erreur est déjà affichée, l'écriture sera retentée
      target.remember();
      toast.success("Données envoyées", {
        description: `${next.traders.map((t) => `${t.name} : ${next.trades.filter((x) => x.traderId === t.id).length}`).join(" · ")} trades dans ${target.label}. Tu travailles maintenant dedans.`,
        duration: 10_000,
      });
    } catch (e) {
      toast.error("Données non envoyées", { description: e instanceof Error ? e.message : String(e) });
    }
  }, [attach, sync]);

  const loadDemo = useCallback(() => {
    const d = createDemoTrackRecord();
    attach(new MemoryRepository(d), d);
  }, [attach]);

  const close = useCallback(() => {
    try {
      sessionStorage.setItem(CLOSED_KEY, "1");
    } catch {}
    if (timer.current) clearTimeout(timer.current);
    pending.current = false;
    repoRef.current = null;
    dataRef.current = null;
    setData(null);
    setRepo(null);
    setSaveState("idle");
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      data,
      booting,
      repoLabel: repo?.label ?? "",
      canAutoSave: repo?.canAutoSave ?? false,
      saveState,
      lastSavedAt,
      refresh,
      refreshKey,
      createNew,
      openFile,
      reopenLast,
      loadDemo,
      close,
      save,
      saveAs,
      importCopy,
      sendToShared,
      addTrade: (t) => {
        mutate((d) => M.addTrade(d, t).data);
        toast.success("Trade ajouté", { description: `${t.pair} · ${t.direction === "long" ? "Long" : "Short"}` });
      },
      updateTrade: (id, patch) => mutate((d) => M.updateTrade(d, id, patch)),
      deleteTrade: (id) => {
        mutate((d) => M.deleteTrade(d, id));
        toast("Trade supprimé", { action: { label: "Annuler", onClick: () => undoRef.current() } });
      },
      upsertReview: (r) => {
        mutate((d) => M.upsertReview(d, r).data);
        toast.success("Bilan enregistré");
      },
      deleteReview: (id) => mutate((d) => M.deleteReview(d, id)),
      updateTrader: (id, patch) => mutate((d) => M.updateTrader(d, id, patch)),
      upsertStrategy: (input, id) => {
        mutate((d) => M.upsertStrategy(d, input, id));
        toast.success(id ? "Stratégie mise à jour" : "Stratégie créée", { description: input.name });
      },
      deleteStrategy: (id) => {
        mutate((d) => M.deleteStrategy(d, id));
        toast("Stratégie supprimée", { action: { label: "Annuler", onClick: () => undoRef.current() } });
      },
      updateSettings: (patch) => mutate((d) => M.updateSettings(d, patch)),
      openPosition: (p) => {
        mutate((d) => M.openPosition(d, p).data);
        toast.success("Position ouverte", { description: `${p.pair} · ${p.direction === "long" ? "Long" : "Short"}` });
      },
      updatePosition: (id, patch) => mutate((d) => M.updatePosition(d, id, patch)),
      closePosition: (id, result) => {
        mutate((d) => M.closePosition(d, id, result));
        toast.success("Position clôturée", { description: "Le trade est ajouté au journal" });
      },
      deletePosition: (id) => {
        mutate((d) => M.deletePosition(d, id));
        toast("Position supprimée", { action: { label: "Annuler", onClick: () => undoRef.current() } });
      },
      upsertAnalysis: (a, id) => {
        mutate((d) => M.upsertAnalysis(d, a, id));
        toast.success(id ? "Analyse mise à jour" : "Analyse publiée", { description: `${a.pair} · ${a.timeframe}` });
      },
      setAnalysisStatus: (id, status) => mutate((d) => M.setAnalysisStatus(d, id, status)),
      cancelAnalysis: (id, reason) => {
        const already = dataRef.current?.analyses.find((a) => a.id === id)?.status === "invalidated";
        mutate((d) => M.cancelAnalysis(d, id, reason));
        if (already) toast.success("Raison enregistrée");
        else toast("Analyse annulée", { description: "Retrouve-la dans l'onglet Annulées", action: { label: "Rétablir", onClick: () => undoRef.current() } });
      },
      setAnalysisFeedback: (id, traderId, vote, note = "") =>
        mutate((d) => M.setAnalysisFeedback(d, id, vote ? { traderId, vote, note } : { traderId, remove: true })),
      deleteAnalysis: (id) => {
        mutate((d) => M.deleteAnalysis(d, id));
        toast("Analyse supprimée", { action: { label: "Annuler", onClick: () => undoRef.current() } });
      },
      period,
      setPeriod,
      trader,
      setTrader,
      dashboardScope,
      setDashboardScope,
      accountFilter,
      accountScope,
      setAccountFilter,
      hideAmounts,
      setHideAmounts,
    }),
    [data, booting, repo, saveState, lastSavedAt, refresh, refreshKey, createNew, openFile, reopenLast, loadDemo, close, save, saveAs, importCopy, sendToShared, mutate, period, setPeriod, trader, setTrader, dashboardScope, setDashboardScope, accountFilter, accountScope, setAccountFilter, hideAmounts, setHideAmounts],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore doit être utilisé dans <StoreProvider>");
  return ctx;
}

/** Variante qui garantit que les données sont chargées (pages de l'app). */
export function useTrackRecord() {
  const s = useStore();
  if (!s.data) throw new Error("Aucun track record chargé");
  return { ...s, data: s.data };
}
