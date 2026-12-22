"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useTrackRecord } from "@/lib/data/store";
import type { BrokerZone, TrackRecord } from "@/lib/types";
import { MFX_ERRORS, type MfxAccount, type MfxErrorCode, type MfxResponse } from "./api";
import { deleteCredentials, loadCredentials, saveCredentials, type MfxCredentials } from "./credentials";
import { changesOf, changeZone, createLinkedAccount, emptyReport, linkedAccounts, mergeAccount, setLink, type SyncReport } from "./merge";

/** Délai minimal entre deux synchronisations automatiques : Myfxbook limite les connexions */
const AUTO_EVERY = 60 * 60_000;
export const NEW_ACCOUNT = "new";

interface MyfxbookValue {
  /** null : pas connecté sur cet appareil · undefined : lecture en cours */
  email: string | null | undefined;
  /** Comptes Myfxbook ; null tant qu'ils n'ont pas été lus */
  accounts: MfxAccount[] | null;
  busy: boolean;
  error: string | null;
  connect: (email: string, password: string) => Promise<void>;
  disconnect: () => Promise<void>;
  /** Relit les comptes et importe les trades des comptes reliés */
  sync: () => Promise<void>;
  /** Relie un compte Myfxbook à un compte de l'app, à un nouveau compte (NEW_ACCOUNT) ou à aucun (null) */
  link: (account: MfxAccount, target: string | null) => Promise<void>;
  setZone: (accountId: string, zone: BrokerZone) => void;
}

const Context = createContext<MyfxbookValue | null>(null);

class SyncError extends Error {
  constructor(readonly code: MfxErrorCode) {
    super(MFX_ERRORS[code]);
  }
}

async function request(c: MfxCredentials, ids: number[]): Promise<MfxResponse> {
  let res: Response;
  try {
    res = await fetch("/api/myfxbook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...c, ids }),
    });
  } catch {
    throw new SyncError("unavailable");
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body) return body as MfxResponse;
  throw new SyncError(body?.code in MFX_ERRORS ? (body.code as MfxErrorCode) : "unavailable");
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function describe(r: SyncReport) {
  return [
    r.added && plural(r.added, "trade importé", "trades importés"),
    r.opened && plural(r.opened, "position en cours", "positions en cours"),
    r.closed && plural(r.closed, "position clôturée", "positions clôturées"),
    r.linked && plural(r.linked, "saisie manuelle reliée", "saisies manuelles reliées"),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function MyfxbookProvider({ children }: { children: ReactNode }) {
  const { data, trader, applySync } = useTrackRecord();
  /** Un accès Myfxbook par trader et par fichier */
  const owner = `${data.createdAt}:${trader}`;
  const [state, setState] = useState<{ owner: string; credentials: MfxCredentials | null; accounts: MfxAccount[] | null; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const current = state?.owner === owner ? state : null;

  const dataRef = useRef(data);
  dataRef.current = data;
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const running = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void loadCredentials(owner).then((credentials) => {
      if (!cancelled) setState({ owner, credentials, accounts: null, error: null });
    });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  /** Interroge Myfxbook puis applique `prepare` et la fusion sur les données du moment. */
  const run = useCallback(
    async (
      credentials: MfxCredentials,
      ids: number[],
      { quiet, prepare }: { quiet?: boolean; prepare?: (d: TrackRecord, res: MfxResponse) => TrackRecord } = {},
    ) => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        const res = await request(credentials, ids);
        const next = { ...credentials, session: res.session };
        await saveCredentials(owner, next);
        // Le trader ou le fichier a changé pendant l'attente : ces trades ne sont pas les siens
        if (ownerRef.current !== owner) return false;
        setState({ owner, credentials: next, accounts: res.accounts, error: null });

        const report = emptyReport();
        const before = dataRef.current;
        let after = prepare ? prepare(before, res) : before;
        for (const { accountId, link } of linkedAccounts(after, trader)) {
          const payload = res.data.find((x) => x.id === link.id);
          if (!payload) continue;
          const merged = mergeAccount(after, trader, accountId, res.accounts.find((a) => a.id === link.id)?.balance, payload);
          after = merged.data;
          for (const k of Object.keys(report) as (keyof SyncReport)[]) report[k] += merged.report[k];
        }
        if (after !== before) applySync(() => after, !!prepare || changesOf(report) > 0);
        if (changesOf(report)) toast.success("Myfxbook synchronisé", { description: describe(report) });
        else if (!quiet && ids.length) toast("Myfxbook : rien de nouveau");
        return true;
      } catch (e) {
        const message = e instanceof SyncError ? e.message : "La synchronisation a échoué.";
        setState((s) => (s?.owner === owner ? { ...s, error: message } : s));
        if (!quiet) toast.error("Myfxbook", { description: message });
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [owner, trader, applySync],
  );

  const linkedIds = useCallback(() => linkedAccounts(dataRef.current, trader).map((l) => l.link.id), [trader]);

  /* Synchronisation à l'ouverture et au retour sur l'app, au plus une fois par heure ; arrêtée après une erreur. */
  const credentials = current?.credentials ?? null;
  const failed = !!current?.error;
  useEffect(() => {
    if (!credentials || failed) return;
    const check = () => {
      const links = linkedAccounts(dataRef.current, trader);
      if (document.visibilityState !== "visible" || !links.length) return;
      if (links.every(({ link }) => link.lastSyncAt && Date.now() - Date.parse(link.lastSyncAt) < AUTO_EVERY)) return;
      void run(credentials, linkedIds(), { quiet: true });
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [credentials, failed, trader, run, linkedIds]);

  const value = useMemo<MyfxbookValue>(
    () => ({
      email: current ? (current.credentials?.email ?? null) : undefined,
      accounts: current?.accounts ?? null,
      busy,
      error: current?.error ?? null,
      connect: async (email, password) => {
        await run({ email, password }, linkedIds());
      },
      disconnect: async () => {
        await deleteCredentials(owner);
        setState({ owner, credentials: null, accounts: null, error: null });
      },
      sync: async () => {
        if (credentials) await run(credentials, linkedIds());
      },
      link: async (account, target) => {
        const unlink = (d: TrackRecord) =>
          linkedAccounts(d, trader)
            .filter((l) => l.link.id === account.id)
            .reduce((acc, l) => setLink(acc, trader, l.accountId, undefined), d);
        if (target === null) {
          applySync(unlink, true);
          toast("Compte dissocié", { description: "Les trades déjà importés restent dans l'app." });
          return;
        }
        if (!credentials) return;
        await run(credentials, [account.id], {
          prepare: (d, res) => {
            const payload = res.data.find((x) => x.id === account.id);
            const fresh = res.accounts.find((a) => a.id === account.id);
            if (!payload || !fresh) return d;
            const link = { id: fresh.id, name: fresh.name, zone: "mt" as const };
            const base = unlink(d);
            if (target !== NEW_ACCOUNT) return setLink(base, trader, target, link);
            const created = createLinkedAccount(base, trader, fresh, payload, link.zone);
            return setLink(created.data, trader, created.accountId, link);
          },
        });
      },
      setZone: (accountId, zone) => applySync((d) => changeZone(d, trader, accountId, zone), true),
    }),
    [current, busy, owner, credentials, trader, run, linkedIds, applySync],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useMyfxbook() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useMyfxbook doit être utilisé dans <MyfxbookProvider>");
  return ctx;
}
