"use client";

import { formatDistanceToNow, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SettingsGroup, SettingsRow } from "@/components/ui/settings-group";
import { accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { money } from "@/lib/format";
import type { MfxAccount } from "@/lib/myfxbook/api";
import { linkedAccounts, ZONE_LABELS } from "@/lib/myfxbook/merge";
import { NEW_ACCOUNT, useMyfxbook } from "@/lib/myfxbook/provider";
import type { BrokerZone, Trader } from "@/lib/types";
import { cn } from "@/lib/utils";

function ConnectForm() {
  const { connect, busy, error } = useMyfxbook();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <form
      className="space-y-3 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        void connect(email.trim(), password);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mfx-email">E-mail Myfxbook</Label>
          <Input id="mfx-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mfx-password">Mot de passe</Label>
          <Input id="mfx-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>
      {error && <p role="alert" className="text-xs text-loss">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="max-w-sm text-xs text-muted-foreground">Chiffrés sur cet appareil et envoyés seulement à Myfxbook, jamais écrits dans ton fichier.</p>
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Connexion…" : "Connecter"}
        </Button>
      </div>
    </form>
  );
}

function AccountRow({ account, trader }: { account: MfxAccount; trader: Trader }) {
  const { data } = useTrackRecord();
  const { link, setZone, busy } = useMyfxbook();
  const links = linkedAccounts(data, trader.id);
  const linked = links.find((l) => l.link.id === account.id);
  // Un compte de l'app ne reçoit qu'un compte Myfxbook
  const free = accountsOf(trader).filter((a) => !a.myfxbook || a.id === linked?.accountId);
  return (
    <div className="space-y-2.5 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium">{account.name}</p>
          <p className="text-xs text-muted-foreground">
            {[account.server?.name, account.demo ? "Démo" : "Réel"].filter(Boolean).join(" · ")} · <span className="tabular">{money(account.balance, account.currency)}</span>
          </p>
        </div>
        <NativeSelect
          aria-label={`Compte de l'app pour ${account.name}`}
          className="w-56"
          disabled={busy}
          value={linked?.accountId ?? ""}
          onChange={(e) => void link(account, e.target.value || null)}
        >
          <option value="">Non relié</option>
          {!linked && <option value={NEW_ACCOUNT}>Créer un nouveau compte</option>}
          <optgroup label="Relier à">
            {free.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </optgroup>
        </NativeSelect>
      </div>
      {linked && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="text-xs text-muted-foreground">Heure du serveur du broker</p>
          <NativeSelect
            aria-label={`Heure du serveur pour ${account.name}`}
            className="w-56"
            disabled={busy}
            value={linked.link.zone}
            onChange={(e) => setZone(linked.accountId, e.target.value as BrokerZone)}
          >
            {(Object.keys(ZONE_LABELS) as BrokerZone[]).map((z) => (
              <option key={z} value={z}>
                {ZONE_LABELS[z]}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      {account.currency !== data.currency && (
        <p className="text-xs text-warn">
          Compte en {account.currency}, app en {data.currency} : les montants sont importés sans conversion.
        </p>
      )}
    </div>
  );
}

/** Connexion Myfxbook du trader actif : accès, comptes reliés, synchronisation. */
export function MyfxbookSettings({ trader }: { trader: Trader }) {
  const { data } = useTrackRecord();
  const { email, accounts, busy, error, sync, disconnect } = useMyfxbook();
  const links = linkedAccounts(data, trader.id);
  const lastSync = links.map((l) => l.link.lastSyncAt ?? "").sort().at(-1);
  if (email === undefined) return null;

  return (
    <SettingsGroup title="Myfxbook" description="Importe tes trades automatiquement ; la saisie manuelle reste disponible">
      {email === null ? (
        <ConnectForm />
      ) : (
        <>
          <SettingsRow label={email} hint="Connecté sur cet appareil">
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void disconnect()}>
              Déconnecter
            </Button>
          </SettingsRow>
          {accounts?.map((a) => <AccountRow key={a.id} account={a} trader={trader} />)}
          {accounts?.length === 0 && <p className="px-4 py-3 text-xs text-muted-foreground">Aucun compte de trading sur ce profil Myfxbook.</p>}
          <SettingsRow
            label="Synchronisation"
            hint={
              error ? (
                <span role="alert" className="text-loss">{error}</span>
              ) : links.length ? (
                <>
                  {lastSync ? `Dernière ${formatDistanceToNow(parseISO(lastSync), { locale: fr, addSuffix: true })}` : "Pas encore faite"} · les 50 dernières opérations de chaque compte
                </>
              ) : accounts ? (
                "Relie un compte pour importer ses trades"
              ) : (
                "Charge tes comptes pour en relier un"
              )
            }
          >
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void sync()}>
              <RefreshCw className={cn(busy && "animate-spin motion-reduce:animate-none")} /> {accounts || links.length ? "Synchroniser" : "Charger les comptes"}
            </Button>
          </SettingsRow>
        </>
      )}
    </SettingsGroup>
  );
}
