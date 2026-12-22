import { MFX_ERRORS, type MfxAccount, type MfxErrorCode, type MfxHistoryTrade, type MfxOpenTrade, type MfxResponse } from "./api";
import type { MfxCredentials } from "./credentials";

/**
 * API Myfxbook, appelée directement depuis le navigateur (elle autorise toutes les origines) :
 * les identifiants vont de l'appareil à Myfxbook, sans passer par un serveur de l'app.
 */
const API = "https://www.myfxbook.com/api";

export class MfxError extends Error {
  constructor(readonly code: MfxErrorCode | "session") {
    super(code === "session" ? MFX_ERRORS.unavailable : MFX_ERRORS[code]);
  }
}

async function call<T>(method: string, params: Record<string, string>): Promise<T> {
  let body: { error?: boolean; message?: string } & T;
  try {
    // POST : les identifiants ne passent jamais dans une URL
    const res = await fetch(`${API}/${method}.json`, { method: "POST", body: new URLSearchParams(params), credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20_000) });
    body = await res.json();
  } catch {
    throw new MfxError("unavailable");
  }
  if (body.error) {
    const message = body.message ?? "";
    if (/max login/i.test(message)) throw new MfxError("limit");
    if (/session/i.test(message)) throw new MfxError("session");
    throw new MfxError(method === "login" ? "login" : "unavailable");
  }
  return body;
}

async function read(session: string, ids: number[]): Promise<MfxResponse> {
  const { accounts = [] } = await call<{ accounts?: MfxAccount[] }>("get-my-accounts", { session });
  const own = ids.filter((id) => accounts.some((a) => a.id === id));
  const data = await Promise.all(
    own.map(async (id) => {
      const [h, o] = await Promise.all([
        call<{ history?: MfxHistoryTrade[] }>("get-history", { session, id: String(id) }),
        call<{ openTrades?: MfxOpenTrade[] }>("get-open-trades", { session, id: String(id) }),
      ]);
      return { id, history: h.history ?? [], openTrades: o.openTrades ?? [] };
    }),
  );
  return {
    session,
    accounts: accounts.map(({ id, name, balance, currency, demo, server }) => ({ id, name, balance, currency, demo, server: { name: server?.name } })),
    data,
  };
}

/** Lit les comptes, et les trades des comptes `ids`. Garde la session en cours si elle est encore valable. */
export async function fetchMyfxbook({ email, password, session }: MfxCredentials, ids: number[]): Promise<MfxResponse> {
  if (session) {
    try {
      return await read(session, ids);
    } catch (e) {
      if (!(e instanceof MfxError) || e.code !== "session") throw e;
    }
  }
  const login = await call<{ session?: string }>("login", { email, password });
  if (!login.session) throw new MfxError("login");
  // La session peut arriver déjà encodée pour une URL : l'envoi l'encoderait une seconde fois
  return read(/%[0-9a-f]{2}/i.test(login.session) ? decodeURIComponent(login.session) : login.session, ids);
}
