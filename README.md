# Track Record · Forex à deux

Web app de track record de trading forex pour 2 traders. Next.js 16 (App Router) · TypeScript · Tailwind · composants shadcn/ui (Radix) · Recharts · lucide-react.

Les données restent **chez vous**, dans un fichier `.json` :

- **Chrome, Edge, Arc, Brave** : la File System Access API écrit directement dans le fichier (sauvegarde automatique 800 ms après chaque modification). Le dernier fichier est mémorisé : « Rouvrir … » sur l'écran d'accueil.
- **Ouverture automatique** : au lancement, le dernier fichier s'ouvre directement, sans écran d'accueil, dès que le navigateur a gardé l'autorisation. Pour cela, au premier « Reprendre », choisir **« Autoriser à chaque visite »** dans la fenêtre de Chrome, ou **installer l'app** (icône ⊕ dans la barre d'adresse, ou menu → *Installer Track Record*) : une app installée garde l'accès au fichier. Après « Fermer le fichier », l'onglet reste sur l'écran d'accueil.
- **Safari, Firefox** : ⌘S télécharge une copie à jour du fichier ; rouvrez ce fichier la fois suivante.

## Démarrer en local

```bash
npm install
npm run dev
```

Ouvrir http://localhost:3000.

## Déployer sur Vercel

Aucune variable d'environnement ni base de données n'est nécessaire : tout se passe dans le navigateur, sauf la synchronisation Myfxbook, qui passe par une petite route serveur (`/api/myfxbook`).

1. Pousser le dépôt sur GitHub.
2. Sur vercel.com : **Add New → Project**, importer le dépôt. Vercel détecte Next.js tout seul (build `next build`, Node 20+).
3. **Deploy**. Chaque push sur la branche de production redéploie automatiquement.

Ou en ligne de commande :

```bash
npx vercel --prod
```

La File System Access API exige HTTPS, ce que Vercel fournit par défaut.

## Espaces : binôme ou un trader

En haut de la sidebar, **Espace** : *Binôme*, ou l'un des deux traders. Choisir un trader met **toute l'app à son nom** : dashboard, trade log, calendrier, bilans, stats, stratégies, compte, paramètres et formulaire de trade (le trader y est verrouillé). La couleur d'accent prend la sienne (ambre ou bleu). Le choix est mémorisé sur l'appareil.

Chaque trader a ses propres **stratégies**, son **compte** (broker, capital, % de risque) et ses **règles** de bilan. Si le P&L d'un trade est laissé vide, il est calculé à partir de R × le montant risqué du compte.

Les fichiers créés avant cette version sont migrés automatiquement à l'ouverture.

## Desk : le poste de travail du binôme

La page **Desk** réunit ce qui se passe *avant*, *pendant* et *après* le trade :

- **Analyses de setups** : une fiche à remplir (paire, biais, timeframe, stratégie, contexte, entrée / SL / TP avec R:R, confluences, invalidation, date de validité, capture). Le partenaire donne son avis (👍 / 👎 + commentaire). « Déclencher la position » ouvre un trade en cours pré-rempli depuis la fiche.
- **Trades en cours** : positions ouvertes, avec le risque engagé. « Clôturer » demande le prix de sortie ; R et P&L sont calculés automatiquement, puis le trade rejoint le journal. Les positions ouvertes ne comptent jamais dans les stats. Un panneau compact apparaît aussi sur le dashboard.
- **Bilans journaliers** : les 10 derniers jours ouvrés, les deux traders côte à côte. Pour chaque jour : plan respecté (≥ 80 % des règles cochées), partiel (≥ 50 %), non respecté, ou bilan manquant, avec le P&L et l'état mental. En tête : % moyen de respect du plan, bilans remplis et série de jours « plan respecté ». Un clic sur un jour compare le plan prévu la veille, les règles cochées, ce qui a marché et les erreurs.

## Myfxbook

*Paramètres → Myfxbook* : chaque trader connecte son compte Myfxbook, puis relie un ou plusieurs comptes de trading à ceux de l'app. Les trades clôturés et en cours sont importés à l'ouverture de l'app (au plus une fois par heure) ou avec « Synchroniser ». La saisie manuelle reste disponible partout.

- **Identifiants** : chiffrés sur l'appareil (IndexedDB), jamais écrits dans le fichier `.json`. La route `/api/myfxbook` les transmet à Myfxbook sans les conserver : sa session est liée à l'adresse IP, le serveur peut donc devoir se reconnecter.
- **Doublons** : un trade saisi à la main et retrouvé chez Myfxbook est relié, jamais recopié ; seuls ses champs vides sont complétés. Un trade importé puis supprimé n'est pas réimporté.
- **Limite de Myfxbook** : l'API ne donne que les 50 dernières opérations de chaque compte.
- **Fusion** : `src/lib/myfxbook/merge.ts` (fonctions pures).

## Raccourcis

| Touche | Action |
| --- | --- |
| `N` | Nouveau trade |
| `A` | Nouvelle analyse |
| `⌘/Ctrl + S` | Enregistrer |
| `⌘/Ctrl + K` | Palette de commandes |
| `⌘V` dans la modale | Coller une capture d'écran |

## Arborescence

```
src/
├── app/
│   ├── layout.tsx              # polices, providers, toasts
│   ├── page.tsx                # écran de démarrage
│   ├── globals.css             # thème clair/sombre (suit le système)
│   └── (app)/                  # pages protégées (données chargées)
│       ├── layout.tsx          # garde + fenêtre macOS
│       ├── dashboard/page.tsx
│       ├── desk/page.tsx       # analyses, trades en cours, bilans journaliers
│       ├── trades/page.tsx
│       ├── calendar/page.tsx
│       ├── reviews/page.tsx
│       ├── stats/page.tsx
│       ├── strategies/page.tsx
│       ├── account/page.tsx
│       └── settings/page.tsx
├── components/
│   ├── ui/                     # primitives shadcn (button, card, dialog, sheet, switch, segmented…)
│   ├── app/                    # file-bar, sidebar, sélecteur d'espace, page-header, palette ⌘K, raccourcis, écran d'accueil
│   ├── charts/                 # tooltip, sparkline, jauge
│   ├── dashboard/              # KPI, equity curve, face à face, petits graphiques, mini-calendrier
│   ├── trades/                 # tableau, filtres, sheet de détail, formulaire, dépôt de capture
│   ├── calendar/               # grille mensuelle, panneau du jour
│   ├── reviews/                # stats auto, formulaire, historique
│   ├── stats/                  # tableaux de répartition
│   ├── desk/                   # fiche d'analyse, positions ouvertes, clôture, bilans journaliers
│   ├── strategies/             # carte et formulaire de stratégie
│   └── account/                # carte et formulaire de compte
└── lib/
    ├── types.ts                # modèle de données
    ├── stats.ts                # calculs (winrate, PF, drawdown, séries…)
    ├── periods.ts              # périodes et bilans
    ├── format.ts               # formats FR (montants, R, dates)
    ├── account.ts              # solde, 1R, drawdown %, rendement mensuel
    ├── discipline.ts           # respect du plan jour par jour
    ├── theme.tsx               # thème Système / Clair / Sombre
    └── data/
        ├── repository.ts       # interface de persistance
        ├── file-repository.ts  # fichier .json (FSA + téléchargement en secours)
        ├── supabase-repository.ts  # squelette pour la migration
        ├── mutations.ts        # fonctions pures de modification
        ├── schema.ts           # création / validation / migration du fichier
        ├── demo.ts             # données de démo
        └── store.tsx           # contexte React : état, autosave, filtres
```

## Migrer vers Supabase

L'UI ne parle qu'au store, qui délègue à un `TrackRecordRepository`. Il suffit d'implémenter `SupabaseRepository` (schéma SQL suggéré en tête du fichier) et de le passer au store. Les captures iraient dans Supabase Storage plutôt qu'en base64.
