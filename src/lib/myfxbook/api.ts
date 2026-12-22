/* Contrat entre l'app et la route /api/myfxbook, et formes renvoyées par Myfxbook (https://www.myfxbook.com/api). */

export interface MfxAccount {
  id: number;
  name: string;
  balance: number;
  currency: string;
  demo: boolean;
  server?: { name?: string };
}

export interface MfxOpenTrade {
  /** MM/dd/yyyy HH:mm, à l'heure du serveur du broker */
  openTime: string;
  symbol: string;
  /** Buy, Sell, ou un ordre en attente (Buy Limit…) */
  action: string;
  openPrice: number;
  tp: number;
  sl: number;
}

export interface MfxHistoryTrade extends MfxOpenTrade {
  closeTime: string;
  closePrice: number;
  /** Résultat brut, hors swap et commission */
  profit: number;
  /** Swap */
  interest: number;
  commission: number;
}

export interface MfxAccountData {
  id: number;
  history: MfxHistoryTrade[];
  openTrades: MfxOpenTrade[];
}

export interface MfxRequest {
  email: string;
  password: string;
  /** Session d'une requête précédente, essayée avant de se reconnecter */
  session?: string;
  /** Comptes dont on veut les trades */
  ids: number[];
}

export interface MfxResponse {
  session: string;
  accounts: MfxAccount[];
  data: MfxAccountData[];
}

/** login : identifiants refusés · limit : trop de connexions · unavailable : Myfxbook ne répond pas */
export type MfxErrorCode = "login" | "limit" | "unavailable";

export const MFX_ERRORS: Record<MfxErrorCode, string> = {
  login: "Myfxbook refuse la connexion : vérifie l'e-mail et le mot de passe.",
  limit: "Trop de connexions : connecte-toi une fois sur myfxbook.com, puis réessaie.",
  unavailable: "Myfxbook ne répond pas. Réessaie dans quelques minutes.",
};
