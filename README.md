# 🌊 Mers polluées — module « Data Detective »

Défi **Data Detective : peut-on faire confiance à ce résultat ?** (BGH Experts & Conseils, Nuit de l'Info 2026).

Sur un résultat affiché par l'application (le classement des mers polluées), un bouton
**« Peut-on faire confiance à ce résultat ? »** montre d'où vient le chiffre, détecte les problèmes
de données, affiche le résultat corrigé à côté du résultat actuel, et laisse un humain accepter ou
non la correction, avec un motif enregistré.

> *Le système détecte et explique. L'humain décide. Tout est enregistré.*

## Stack

PostgreSQL 17 · Node.js + Express 5 · React + Vite

## Lancer le projet

Prérequis : Node.js 20.6 ou plus (testé avec 24), PostgreSQL 17. Si `psql` n'est pas reconnu, utiliser
`& "C:\Program Files\PostgreSQL\17\bin\psql.exe"` à la place.

```powershell
# 1. Créer la base (ou tout remettre à zéro ; fonctionne même si l'API tourne)
psql -U postgres -f db/setup.sql

# 2. API (terminal 1)
cd server
copy .env.example .env      # puis remplir PGPASSWORD, JOURNAL_SECRET et DEMO_MODE=true (démo) dans .env
npm install
npm test                    # 4 tests (schéma PostgreSQL dédié, les données de démo ne sont pas touchées)
npm run dev                 # http://localhost:3001

# 3. Interface (terminal 2)
cd client
npm install
npm run dev                 # http://localhost:5173
```

## Architecture : l'application + un module à brancher

```
server/
├── index.js               l'application (son API) + 1 ligne pour brancher le module
├── resultat.js            LA fonction de calcul du résultat (utilisée par l'app ET par la simulation)
├── detective.config.js    configuration du module pour cette table (seul fichier à adapter)
└── detective/             le module, indépendant de l'application
    ├── index.js           routes /api/detective/...
    ├── regles.js          3 règles certaines (doublon, manquante, impossible) + 1 suspecte (doublon probable) → SQL
    ├── journal.js         historique signé HMAC-SHA256 + empreinte des données
    └── sql.js             validation des noms de colonnes
test/detective.test.js     4 tests (npm test) dans un schéma PostgreSQL dédié

client/src/
├── App.jsx, components/   l'application (en-tête, classement)
└── detective/             le module : bouton, panneau, onglets, badge, limites, outils de démo

db/
├── setup.sql              crée la base de démonstration
├── migration-detective.sql ajouts du module à une base existante (colonnes statut/origine + historique)
├── seed.sql               13 mesures correctes
└── demo-falsifier.sql     modification manuelle de l'historique (pour la démo)
```

### Intégrer le module dans l'application de l'équipe

1. Lancer `db/migration-detective.sql` sur leur base (uniquement des ajouts).
2. Copier `server/detective/` et adapter `detective.config.js` (table, colonnes, fonction de calcul).
3. Ajouter dans leur serveur : `app.use('/api/detective', creerDetective({ pool, config }))`.
4. Copier `client/src/detective/` et, dans leur page : `useDetective()`, `<BoutonConfiance>` à côté du
   résultat, `<PanneauDetective>`, `<BadgeCorrige>`, `<OutilsDemo>`, `<ToastDetective>`.

## Ce que demande le jury, et où c'est

| Exigence | Dans l'application |
|---|---|
| Consulter les données sources ou la règle de calcul | Onglet **Preuve** : règle, calcul complet `(78 + 60 + 52 + 58) = 248 ÷ 4 = 62,0`, requête SQL réellement exécutée, données sources |
| Rejouer une incohérence et comparer avant / après | **Injecter une anomalie** ou **Essayez vous-même** (en-tête), puis onglets **Anomalies** et **Avant / après** (valeur, rang et nombre de mesures) |
| Accepter la correction ou laisser à vérifier, choix et motif consultables | Boutons sur chaque anomalie (nom + motif obligatoires), onglet **Historique** |

## Principes

- **La vérification est demandée par l'utilisateur** : à l'ouverture, seul le résultat est affiché.
- **Une seule formule** : le résultat corrigé est calculé par la même fonction (`resultat.js`) que le résultat affiché, en écartant des mesures via le paramètre `$1`.
- **La requête affichée est celle qui s'exécute.**
- **Vérifier ne modifie rien** : seule une décision écrit dans la base.
- **On ne supprime jamais** : une mesure corrigée passe au statut `ignoree` ; la preuve reste.
- **Historique « tamper-evident »** : chaque décision est signée en HMAC-SHA256 avec `JOURNAL_SECRET` (dans `.env`, jamais dans la base) et contient la signature de la précédente, un numéro de séquence unique et l'empreinte SHA-256 des données au moment de la décision. Une modification, suppression ou insertion faite après coup dans la base est **détectée** par « Vérifier l'historique ». L'accès à la base seul ne suffit pas pour recalculer des signatures valides. Elle n'est pas *empêchée* : quelqu'un qui a le secret ET la base pourrait tout refaire.
- **Pas de fourche dans la chaîne** : chaque décision est écrite dans une transaction qui prend `pg_advisory_xact_lock` ; deux clics simultanés donnent une seule décision.
- **Détection par règles explicites, sans IA** : un outil sur la confiance doit être prévisible.
- **Deux niveaux de gravité** : une anomalie *certaine* (doublon exact, donnée manquante, valeur impossible) propose une correction ; un *soupçon* (doublon probable, à 1 point près) ne propose jamais de correction, seulement « laisser à vérifier », et ne change jamais le classement.
- **Honnêteté** : jamais « fiable » ; on affiche « Aucune anomalie détectée (N règles) » et un bloc « Limites du contrôle » (onglet Anomalies) dit ce que les règles ne voient pas.
- **Fragilité visible** : chaque moyenne indique « basé sur N mesures », et l'avant / après montre le changement (ex. 5 → 4).

## Scénario de démo (2 minutes)

Avant de commencer : **Réinitialiser** (pastille « Mode démo »). L'état de départ est toujours le même
(13 mesures, aucune décision ; la mesure injectée porte toujours le n°14).

1. **(10 s)** Le classement : Mer Noire 1ère (63,0), Méditerranée 2e (62,0). « Voici ce que l'application dit à l'utilisateur. »
2. **(10 s)** **Vérifier ce résultat** → « Aucune anomalie détectée (4 règles) ». « Ce n'est pas une garantie : les limites du contrôle sont affichées. »
3. **(20 s)** Onglet **Preuve** : le calcul `(78 + 60 + 52 + 58) = 248 ÷ 4 = 62,0`. Survoler le **78** : la mesure source (Golfe de Gabès) s'allume. La requête exécutée.
4. **(15 s)** **Mode démo → Un doublon → Injecter une anomalie**. La Méditerranée passe 1ère avec 65,2 : le classement change.
5. **(20 s)** Onglet **Anomalies** : lire la phrase « Pourquoi le chiffre change ? ». Puis activer **Aperçu corrigé** sur le classement : les mers échangent leur place sous les yeux du jury (rien n'est enregistré).
6. **(15 s)** Votre nom, motif « Saisie en double » → **Accepter la correction**. Le classement affiche « corrigé (décision n°1) ».
7. **(10 s)** Onglet **Historique** : auteur, règle, avant → après, motif, empreinte.
8. **(20 s)** Dans un terminal : `psql -U postgres -d pollution -f db/demo-falsifier.sql`, puis **Vérifier l'historique** → « chaîne rompue à la décision n°1 ».

**Bonus « Trouvez l'erreur »** (30 s) : **Mode démo → Mystère : trouvez l'erreur → Injecter une anomalie**. Une anomalie est cachée au hasard, aucun indice n'est affiché. Le jury choisit son suspect dans les données sources, puis **Révéler**.

Si le jury demande « essayez un autre cas » : **Une valeur manquante** ou **Une valeur impossible**, puis **Injecter une anomalie**.
Ou mieux, laisser le jury saisir lui-même : **Mode démo → Essayez vous-même** (mer, date, niveau). Exemples :
Méditerranée / 2026-11-10 / 78 → doublon ; 79 → doublon probable (soupçon : pas de bouton « Accepter ») ; niveau vide → donnée manquante ; 250 → valeur impossible ;
une date future → valeur impossible ; une valeur normale → aucune anomalie.

Le mode démo n'existe que si `DEMO_MODE=true` dans `server/.env` (sinon les routes `/api/detective/demo/*`
répondent 404 et les outils sont masqués) : « Réinitialiser » efface l'historique, il ne doit jamais être
actif dans l'application réelle.

**Plan B** si la machine ou le réseau lâche : la vidéo de secours de l'équipe. Pour repartir de zéro en 5 secondes :
`psql -U postgres -f db/setup.sql` (fonctionne même si l'API tourne).

### Réponses préparées

- **Pourquoi ces règles ?** Les trois types de problèmes nommés par le défi : doublon, donnée manquante, valeur impossible. Les bornes viennent de la définition des données (indice 0–100, coordonnées GPS). Le doublon probable n'est qu'un soupçon : il ne corrige jamais rien.
- **Votre historique, on peut le falsifier ?** On peut modifier la base, mais pas recalculer les signatures sans la clé du serveur : la falsification est détectée (démo, étape 8). Détectée, pas empêchée.
- **Vos « 3 règles », ça prouve que les données sont justes ?** Non, et l'application le dit : voir « Limites du contrôle ».
- **Et si la valeur est légitime ?** C'est le rôle de « Laisser à vérifier » : rien n'est modifié, la décision et le motif sont tracés.
- **Peut-il contrôler d'autres résultats ?** Oui : le module est configurable (`detective.config.js`) et les règles s'appliquent à n'importe quelle table.
