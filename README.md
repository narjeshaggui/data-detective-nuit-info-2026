# 🌊 Neptune — module « Data Detective »

Défi **Data Detective : peut-on faire confiance à ce résultat ?** (BGH Experts & Conseils, Nuit de l'Info 2026).

Le module tourne sur **la base du projet national Neptune** (tables `users`, `spots`, `surf_sessions`, DDL
identique à leurs migrations). Sur un résultat calculé à partir de ces données, l'**indice de pollution des
spots**, un bouton **« Peut-on faire confiance à ce résultat ? »** montre d'où vient le chiffre, détecte les
problèmes de données, affiche le résultat corrigé à côté du résultat actuel, et laisse un humain accepter ou
non la correction, avec un motif enregistré.

> *Le système détecte et explique. L'humain décide. Tout est enregistré.*

## Stack

PostgreSQL 17 · Node.js + Express 5 · React + Vite

## Lancer le projet

Prérequis : Node.js 20.6 ou plus (testé avec 24), PostgreSQL 13 ou plus (testé avec 17). Si `psql` n'est
pas reconnu, utiliser `& "C:\Program Files\PostgreSQL\17\bin\psql.exe"` à la place.

```powershell
# 1. Créer la base (ou tout remettre à zéro ; fonctionne même si l'API tourne)
psql -U postgres -f db/setup.sql

# 2. API (terminal 1)
cd server
copy .env.example .env      # puis remplir PGPASSWORD, JOURNAL_SECRET et DEMO_MODE=true (démo) dans .env
npm install
npm test                    # 5 tests (schéma PostgreSQL dédié, les données de démo ne sont pas touchées)
npm run dev                 # http://localhost:3001

# 3. Interface (terminal 2)
cd client
npm install
npm run dev                 # http://localhost:5173
```

## Les données : celles de Neptune

| Fichier | Contenu |
|---|---|
| `db/neptune-schema.sql` | `users`, `spots`, `surf_sessions` : copie exacte du DDL des migrations Prisma de Neptune (branche `dev`), enums compris. Rien n'y est modifié. |
| `db/resultat-indice.sql` | `score_pollution(niveau)` : aucune = 0, faible = 1, modérée = 2, forte = 3. **Seule** définition du score, utilisée par le résultat et par le contrôle. |
| `db/migration-detective.sql` | Ajouts du module, **additifs** : colonnes `statut` / `origine` sur `surf_sessions`, vue `detective_sessions` (lecture), table `detective_decisions` (historique). |
| `db/neptune-seed.sql` | Les 42 spots officiels de Neptune (`prisma/seed-data/spots.json`), 4 surfeurs fictifs, 18 sessions **correctes** (cohérentes avec la validation de l'entité `SurfSession`). |
| `db/demo-falsifier.sql` | Modification manuelle de l'historique (pour la démo). |

**Le résultat contrôlé** : indice d'un spot = moyenne des scores de ses sessions, hors sessions rejetées par
la modération (`review_status = 'rejected'`) et sessions écartées par une correction acceptée.

## Architecture : l'application + un module à brancher

```
server/
├── index.js               l'API (le résultat) + 1 ligne pour brancher le module
├── resultat.js            LA fonction de calcul de l'indice (utilisée par l'app ET par la simulation)
├── detective.config.js    configuration du module pour Neptune (seul fichier à adapter)
└── detective/             le module, indépendant de l'application
    ├── index.js           routes /api/detective/...
    ├── regles.js          3 règles certaines (doublon, manquante, impossible) + 1 suspecte (doublon probable) → SQL
    ├── journal.js         historique signé HMAC-SHA256 + empreinte des données
    └── sql.js             validation des noms de colonnes
test/detective.test.js     5 tests (npm test) sur le schéma Neptune, dans un schéma PostgreSQL dédié

client/src/
├── App.jsx, components/   la page (en-tête, classement des spots, carte des spots)
│                          affichage.js : les valeurs montrées, partagées par la liste et la carte
└── detective/             le module : bouton, panneau, onglets, badge, limites, outils de démo
```

Le module **lit** la vue `detective_sessions` (spot, surfeur, score et heure locale en clair) et **écrit**
seulement dans `surf_sessions` (le statut d'une session, et les cas simulés de la démo).

### Les règles, sur les vraies colonnes de Neptune

| Règle | Gravité | Condition |
|---|---|---|
| Doublon | certaine | même `user_id`, `spot_id`, `started_at`, `ended_at`, `pollution_level`, `pollution_types` (formulaire envoyé deux fois) |
| Donnée manquante | certaine | un niveau de pollution signalé sans aucun `pollution_types` |
| Valeur impossible | certaine | `duration_minutes` hors de 1–720, `started_at` dans le futur, `duration_minutes` ≠ fin − début, niveau « aucune » avec des types (les limites de la validation de `SurfSession`) |
| Doublon probable | suspecte | même surfeur, même spot, débuts à moins de 10 minutes |

## Ce que demande le jury, et où c'est

| Exigence | Dans l'application |
|---|---|
| Consulter les données sources ou la règle de calcul | Onglet **Preuve** : règle, calcul complet `(3 + 2 + 1 + 0) = 6 ÷ 4 = 1,5`, requête SQL réellement exécutée, sessions sources (surfeur, début, durée, niveau, types) |
| Rejouer une incohérence et comparer avant / après | **Rejouer une anomalie** ou **Essayez vous-même** (en-tête), jamais enregistrés dans la base,, puis onglets **Anomalies** et **Avant / après** (valeur, rang et nombre de sessions) |
| Accepter la correction ou laisser à vérifier, choix et motif consultables | Boutons sur chaque anomalie (nom + motif obligatoires), onglet **Historique** |

## Principes

- **La vérification est demandée par l'utilisateur** : à l'ouverture, seul le résultat est affiché.
- **Une seule formule** : le résultat corrigé est calculé par la même fonction (`resultat.js`) que le résultat affiché, en écartant des sessions via le paramètre `$1`. Le score vient d'une seule fonction SQL (`score_pollution`).
- **La requête affichée est celle qui s'exécute.**
- **Vérifier ne modifie rien** : seule une décision écrit dans la base.
- **Un cas rejoué n'est jamais enregistré** : le navigateur garde sa « recette » ; à chaque contrôle, le serveur l'insère dans une transaction, lance la vraie requête et les vraies règles, puis annule tout (`ROLLBACK`). Le classement réel de la base ne change pas. La décision prise sur un cas rejoué, elle, est enregistrée et signée (choix + motif consultables, comme l'exige le défi), marquée « cas rejoué ».
- **On ne supprime jamais** : une session corrigée passe au statut `ignoree` ; la preuve reste.
- **Ajouts seulement** sur le schéma de Neptune : aucune colonne existante n'est modifiée.
- **Historique « tamper-evident »** : chaque décision est signée en HMAC-SHA256 avec `JOURNAL_SECRET` (dans `.env`, jamais dans la base) et contient la signature de la précédente, un numéro de séquence unique et l'empreinte SHA-256 des données au moment de la décision. Une modification, suppression ou insertion faite après coup dans la base est **détectée** par « Vérifier l'historique ». Elle n'est pas *empêchée* : quelqu'un qui a le secret ET la base pourrait tout refaire.
- **Pas de fourche dans la chaîne** : chaque décision est écrite dans une transaction qui prend `pg_advisory_xact_lock` ; deux clics simultanés donnent une seule décision.
- **Détection par règles explicites, sans IA** : un outil sur la confiance doit être prévisible.
- **Deux niveaux de gravité** : une anomalie *certaine* propose une correction ; un *soupçon* (doublon probable) ne propose jamais de correction, seulement « laisser à vérifier », et ne change jamais le classement.
- **Honnêteté** : jamais « fiable » ; on affiche « Aucune anomalie détectée (N règles) » et un bloc « Limites du contrôle » (onglet Anomalies) dit ce que les règles ne voient pas.
- **Fragilité visible** : chaque indice indique « basé sur N sessions », et l'avant / après montre le changement (ex. 5 → 4).

## Scénario de démo (2 minutes)

Avant de commencer : **Réinitialiser** (pastille « Mode démo »). L'état de départ est toujours le même
(18 sessions, aucune décision). Les identifiants sont des UUID comme dans Neptune : on les affiche en
version courte (`#3f2a9c1e`).

1. **(10 s)** Le classement : La Barre (Anglet) 1er (1,6), Grande Plage (Biarritz) 2e (1,5). « Voici ce que Neptune dit aux surfeurs. »
2. **(10 s)** **Vérifier ce résultat** → « Aucune anomalie détectée (4 règles) ». « Ce n'est pas une garantie : les limites du contrôle sont affichées. »
3. **(20 s)** Onglet **Preuve** : le calcul `(3 + 2 + 1 + 0) = 6 ÷ 4 = 1,5`. Survoler le **3** : la session source (Léa, 14/11 9 h, niveau forte) s'allume. La requête exécutée.
4. **(15 s)** **Mode démo → Un doublon → Rejouer une anomalie**. Grande Plage passe 1ère avec 1,8 : le classement change, et un bandeau dit que rien n’est enregistré dans la base.
5. **(20 s)** Onglet **Anomalies** : lire la phrase « Pourquoi le chiffre change ? ». Puis activer **Aperçu corrigé** sur le classement : les spots échangent leur place (rien n'est enregistré).
6. **(15 s)** Votre nom, motif « Formulaire envoyé deux fois » → **Accepter la correction**. Le classement affiche « corrigé (décision n°1) ».
7. **(10 s)** Onglet **Historique** : auteur, règle, avant → après, motif, empreinte.
8. **(20 s)** Dans un terminal : `psql -U postgres -d pollution -f db/demo-falsifier.sql`, puis **Vérifier l'historique** → « chaîne rompue à la décision n°1 ».

**Bonus « Trouvez l'erreur »** (30 s) : **Mode démo → Mystère : trouvez l'erreur → Rejouer une anomalie**. Une anomalie est cachée au hasard, aucun indice n'est affiché. Le jury choisit son suspect dans les sessions sources, puis **Révéler**.

**La carte des spots** (à côté de la liste, ou dessous quand le panneau est ouvert) montre les **mêmes valeurs**
que le classement, à la position de chaque spot : un cercle = l'indice du spot (taille et couleur), **pas une
zone de pollution** ; plus pâle = basé sur peu de sessions ; gris = aucune session. Survoler une ligne allume
son cercle et inversement ; cliquer un cercle vérifie ce spot. Après vérification, un anneau orange marque les
anomalies (pointillé : cas rejoué) ; l'aperçu corrigé anime les cercles ; en mode mystère, aucun indice.
Dessinée en SVG, sans bibliothèque ni connexion (fonctionne hors ligne).

Si le jury demande « essayez un autre cas » : **Une donnée manquante** ou **Une valeur impossible**, puis **Rejouer une anomalie**.
Ou mieux, laisser le jury saisir lui-même : **Mode démo → Essayez vous-même** (spot, début, durée, niveau, types).
Les valeurs proposées reprennent une vraie session : envoyées telles quelles → doublon. Début décalé de 5 min →
doublon probable (soupçon : pas de bouton « Accepter ») ; niveau sans aucun type → donnée manquante ;
durée 0 ou plus de 720, ou début dans le futur → valeur impossible ; une session normale → aucune anomalie.

Le mode démo n'existe que si `DEMO_MODE=true` dans `server/.env` (sinon les routes `/api/detective/demo/*`
répondent 404 et les outils sont masqués) : « Réinitialiser » efface l'historique, il ne doit jamais être
actif dans l'application réelle.

**Plan B** si la machine ou le réseau lâche : la vidéo de secours de l'équipe. Pour repartir de zéro en 5 secondes :
`psql -U postgres -f db/setup.sql` (fonctionne même si l'API tourne).

### Réponses préparées

- **C'est vraiment la base de Neptune ?** Oui : `db/neptune-schema.sql` est le DDL de leurs migrations, sans modification, et les 42 spots viennent de leur fichier de seed. Nos ajouts sont additifs (`migration-detective.sql`).
- **Pourquoi ces règles ?** Les trois types de problèmes nommés par le défi : doublon, donnée manquante, valeur impossible. Les limites sont celles que Neptune applique déjà à la saisie (durée 1–720 min, niveau « aucune » ⇔ aucun type) : le contrôle retrouve ce qui a contourné cette validation (import, écriture directe en base). Le doublon probable n'est qu'un soupçon : il ne corrige jamais rien.
- **Vous avez mis de fausses données dans la base pour la démo ?** Non : un cas rejoué n'existe que dans une transaction annulée. La base garde ses 18 sessions ; seules les décisions humaines sont enregistrées.
- **Votre historique, on peut le falsifier ?** On peut modifier la base, mais pas recalculer les signatures sans la clé du serveur : la falsification est détectée (démo, étape 8). Détectée, pas empêchée.
- **Vos « 4 règles », ça prouve que les données sont justes ?** Non, et l'application le dit : voir « Limites du contrôle ». Le niveau signalé reste un ressenti.
- **Et si la valeur est légitime ?** C'est le rôle de « Laisser à vérifier » : rien n'est modifié, la décision et le motif sont tracés.
- **Peut-il contrôler d'autres résultats ?** Oui : le module est configurable (`detective.config.js`) et les règles s'appliquent à n'importe quelle table ou vue.
