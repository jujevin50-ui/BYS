import { NextResponse } from "next/server";
import type { MfxAccount, MfxErrorCode, MfxHistoryTrade, MfxOpenTrade, MfxRequest, MfxResponse } from "@/lib/myfxbook/api";

/**
 * Relais vers l'API Myfxbook. Rien n'est conservé ni journalisé ici.
 * La session Myfxbook est liée à l'adresse IP, qui change d'un appel à l'autre sur Vercel :
 * connexion et lecture se font donc dans la même requête.
 */
export const maxDuration = 60;

const API = "https://www.myfxbook.com/api";
const MAX_ACCOUNTS = 10;

class MfxError extends Error {
  constructor(readonly code: MfxErrorCode | "session") {
    super(code);
  }
}

async function call<T>(method: string, params: Record<string, string>): Promise<T> {
  const query = Object.entries(params)
    // Une session déjà encodée ne doit pas l'être deux fois
    .map(([k, v]) => `${k}=${k === "session" && v.includes("%") ? v : encodeURIComponent(v)}`)
    .join("&");
  let body: { error?: boolean; message?: string } & T;
  try {
    const res = await fetch(`${API}/${method}.json?${query}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
    body = await res.json();
  } catch {
    // L'erreur d'origine peut contenir l'URL, donc le mot de passe : on ne la propage pas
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

function parse(raw: unknown): MfxRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const { email, password, session, ids } = raw as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) return null;
  if (!Array.isArray(ids) || ids.length > MAX_ACCOUNTS || !ids.every((i) => Number.isSafeInteger(i))) return null;
  return { email, password, session: typeof session === "string" && session ? session : undefined, ids };
}

export async function POST(req: Request) {
  // Réservé aux pages de l'app
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return new NextResponse(null, { status: 403 });
  const input = parse(await req.json().catch(() => null));
  if (!input) return new NextResponse(null, { status: 400 });

  try {
    if (input.session) {
      try {
        return NextResponse.json(await read(input.session, input.ids));
      } catch (e) {
        if (!(e instanceof MfxError) || e.code !== "session") throw e;
      }
    }
    const { session } = await call<{ session?: string }>("login", { email: input.email, password: input.password });
    if (!session) throw new MfxError("login");
    return NextResponse.json(await read(session, input.ids));
  } catch (e) {
    const code: MfxErrorCode = e instanceof MfxError && e.code !== "session" ? e.code : "unavailable";
    return NextResponse.json({ code }, { status: code === "login" ? 401 : code === "limit" ? 429 : 502 });
  }
}
