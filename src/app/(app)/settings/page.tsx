"use client";

import { Command, Download, FilePlus2, Landmark, LogOut, Merge, Send, Monitor, Moon, Sun } from "lucide-react";
import { useUI } from "@/components/app/ui-state";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { ListEditor } from "@/components/ui/list-editor";
import { Switch } from "@/components/ui/switch";
import { Segmented } from "@/components/ui/segmented";
import { ConfluenceEditor } from "@/components/settings/confluence-editor";
import { SettingsGroup, SettingsRow } from "@/components/ui/settings-group";
import { downloadJson } from "@/lib/data/file-repository";
import { useTrackRecord } from "@/lib/data/store";
import { useTheme, type ThemePreference } from "@/lib/theme";
import type { Currency, Trader } from "@/lib/types";

/** Champ texte qui n'enregistre qu'à la sortie (évite une sauvegarde par frappe). */
function BlurInput({ value, onCommit, className, ...rest }: { value: string; onCommit: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Input
      {...rest}
      className={className}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() && v !== value && onCommit(v.trim())}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

function TraderSettings({ trader }: { trader: Trader }) {
  const { updateTrader } = useTrackRecord();
  return (
    <SettingsGroup
      title={`Trader · ${trader.name}`}
      description={trader.id === "a" ? "Couleur violette" : "Couleur turquoise"}
    >
      <SettingsRow label="Prénom">
        <div className="flex items-center gap-2">
          <TraderAvatar trader={trader} size={22} />
          <BlurInput value={trader.name} onCommit={(name) => updateTrader(trader.id, { name })} className="w-44" />
        </div>
      </SettingsRow>
      <SettingsRow label="Compte de trading" hint="Broker, capital, risque par trade">
        <Button variant="secondary" size="sm" asChild>
          <Link href="/account">
            <Landmark /> Ouvrir le compte
          </Link>
        </Button>
      </SettingsRow>
      <SettingsRow label="Confluences" hint="Cochées sur chaque trade ; leurs points font le score du setup" stacked>
        <ConfluenceEditor value={trader.confluences} onChange={(confluences) => updateTrader(trader.id, { confluences })} />
      </SettingsRow>
    </SettingsGroup>
  );
}

export default function SettingsPage() {
  const { data, trader, updateSettings, repoLabel, canAutoSave, saveAs, importCopy, sendToShared, save, close, saveState, hideAmounts, setHideAmounts } = useTrackRecord();
  const { preference, setPreference } = useTheme();
  const router = useRouter();
  const { setPaletteOpen } = useUI();
  const traders = data.traders.filter((t) => t.id === trader);

  return (
    <>
      <PageHeader title="Paramètres" period={false} />

      <div className="mx-auto max-w-2xl space-y-8">
        <SettingsGroup title="Général">
          <SettingsRow label="Nom du track record">
            <BlurInput value={data.name} onCommit={(name) => updateSettings({ name })} className="w-60" />
          </SettingsRow>
          <SettingsRow label="Devise" hint="Affichage des montants (aucune conversion)">
            <Segmented
              aria-label="Devise"
              value={data.currency as Currency}
              onChange={(currency) => updateSettings({ currency })}
              options={[
                { value: "USD", label: "$ USD" },
                { value: "EUR", label: "€ EUR" },
                { value: "GBP", label: "£ GBP" },
              ]}
            />
          </SettingsRow>
          <SettingsRow label="Masquer les montants" hint="Remplacés par des points sur toutes les pages ; les % et les R restent visibles">
            <Switch checked={hideAmounts} onCheckedChange={setHideAmounts} aria-label="Masquer les montants" />
          </SettingsRow>
          <SettingsRow label="Apparence" hint="Préférence enregistrée sur cet appareil">
            <Segmented<ThemePreference>
              aria-label="Apparence"
              value={preference}
              onChange={setPreference}
              options={[
                { value: "system", label: <span className="inline-flex items-center gap-1"><Monitor className="size-3.5" /> Système</span> },
                { value: "light", label: <span className="inline-flex items-center gap-1"><Sun className="size-3.5" /> Clair</span> },
                { value: "dark", label: <span className="inline-flex items-center gap-1"><Moon className="size-3.5" /> Sombre</span> },
              ]}
            />
          </SettingsRow>
        </SettingsGroup>

        {traders.map((t) => (
          <TraderSettings key={t.id} trader={t} />
        ))}

        <SettingsGroup title="Paires suivies" description="Proposées dans le formulaire de trade et les stratégies (liste commune)">
          <SettingsRow label="Paires" stacked>
            <ListEditor
              value={data.pairs}
              onChange={(pairs) => updateSettings({ pairs })}
              placeholder="+ paire"
              transform={(v) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Fichier">
          <SettingsRow
            label={repoLabel}
            hint={canAutoSave ? "Enregistré et relu en continu : si ton binôme ouvre ce même fichier, vos trades se rejoignent tout seuls" : "Pas d'écriture directe : enregistre pour garder tes changements"}
          >
            <Button variant="secondary" size="sm" onClick={() => void save()}>
              Enregistrer
            </Button>
          </SettingsRow>
          <SettingsRow label="Envoyer mes données dans le fichier synchro" hint="Choisis le fichier partagé avec ton binôme : tout y est ajouté, rien n'est effacé, et tu continues dedans">
            <Button size="sm" onClick={() => void sendToShared()}>
              <Send /> Envoyer
            </Button>
          </SettingsRow>
          <SettingsRow label="Créer un nouveau fichier partagé" hint="Copie toutes vos données dans un nouveau fichier, à placer dans ton dossier Google Drive. L'ancien reste intact">
            <Button variant="secondary" size="sm" onClick={() => void saveAs(true)}>
              <FilePlus2 /> Créer
            </Button>
          </SettingsRow>
          <SettingsRow label="Fusionner une autre copie" hint="Ajoute ici les trades d'un autre fichier du journal, sans rien effacer">
            <Button variant="secondary" size="sm" onClick={() => void importCopy()}>
              <Merge /> Choisir
            </Button>
          </SettingsRow>
          <SettingsRow label="Télécharger une copie" hint="Sauvegarde ponctuelle, le fichier actuel reste ouvert">
            <Button variant="secondary" size="sm" onClick={() => downloadJson(data)}>
              <Download /> Télécharger
            </Button>
          </SettingsRow>
          <SettingsRow label="Fermer le fichier" hint="Retour à l'écran d'accueil">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if ((saveState === "dirty" || saveState === "error") && !confirm("Des modifications ne sont pas enregistrées. Fermer quand même ?")) return;
                close();
                router.push("/");
              }}
            >
              <LogOut /> Fermer
            </Button>
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Raccourcis clavier">
          <SettingsRow label="Palette de commandes" hint="Recherche et actions rapides · ⌘K">
            <Button variant="secondary" size="sm" onClick={() => setPaletteOpen(true)}>
              <Command /> Ouvrir
            </Button>
          </SettingsRow>
          {[
            ["Nouveau trade", "N"],
            ["Enregistrer", "⌘ S"],
            ["Palette de commandes", "⌘ K"],
            ["Coller une capture (dans la modale)", "⌘ V"],
          ].map(([l, k]) => (
            <SettingsRow key={l} label={l}>
              <Kbd className="ml-0 h-6 px-2 text-[11px]">{k}</Kbd>
            </SettingsRow>
          ))}
        </SettingsGroup>
      </div>
    </>
  );
}
