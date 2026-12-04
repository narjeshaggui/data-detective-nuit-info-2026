# 🌊 Neptune : module « Data Detective »

> **Peut-on faire confiance à ce résultat ?**
> Défi BGH Experts & Conseils, Nuit de l'Info 2026.
>
> *Le système détecte et explique. L'humain décide. Tout est enregistré.*

Le module se branche sur **la base de données du projet national Neptune** (tables `users`, `spots`,
`surf_sessions`, DDL identique à leurs migrations). Il contrôle un résultat calculé à partir de ces données :
l'**indice de pollution des spots de surf**.

Un bouton **« Vérifier ce résultat »**, placé à côté du classement, permet de :

1. voir **d'où vient le chiffre** (règle de calcul, calcul pas à pas, requête SQL exécutée, sessions sources) ;
2. **détecter** les données en double, manquantes ou impossibles ;
3. **comparer** le résultat actuel et le résultat corrigé ;
4. **accepter** la correction ou la **laisser à vérifier**, avec un nom et un motif enregistrés dans un
   historique signé.

---

## Sommaire

1. [Démarrage rapide](#1-démarrage-rapide)
2. [Le résultat contrôlé](#2-le-résultat-contrôlé)
3. [Ce que voit l'utilisateur](#3-ce-que-voit-lutilisateur)
4. [Les règles de contrôle](#4-les-règles-de-contrôle)
5. [Principes de conception](#5-principes-de-conception)
6. [Architecture](#6-architecture)
7. [Base de données](#7-base-de-données)
8. [API](#8-api)
9. [Configuration](#9-configuration)
10. [Tests](#10-tests)
11. [Mode démo](#11-mode-démo)
12. [Scénario de démo (2 minutes)](#12-scénario-de-démo-2-minutes)
13. [Réponses préparées pour le jury](#13-réponses-préparées-pour-le-jury)
14. [Correspondance avec l'énoncé](#14-correspondance-avec-lénoncé)
15. [Limites connues et suite](#15-limites-connues-et-suite)

---

## 1. Démarrage rapide

### Prérequis

| Outil | Version |
|---|---|
| Node.js | 20.6 ou plus (testé avec 24) : `--env-file` est nécessaire |
| PostgreSQL | 13 ou plus (testé avec 17) : `DROP DATABASE … WITH (FORCE)` est nécessaire |

Stack : **PostgreSQL 17 · Node.js + Express 5 · React 19 + Vite**. Aucune IA. Seul service externe : les tuiles
OpenStreetMap du fond de carte (la page et le contrôle fonctionnent sans elles).

### Installation

```powershell
# 1. Créer la base « pollution » (ou tout remettre à zéro ; fonctionne même si l'API tourne)
psql -U postgres -f db/setup.sql

# 2. API (terminal 1)
cd server
copy .env.example .env      # puis remplir PGPASSWORD, JOURNAL_SECRET et DEMO_MODE=true (voir §9)
npm install
npm test                    # 5 tests, dans un schéma dédié : les données de démo ne sont pas touchées
npm run dev                 # http://localhost:3001

# 3. Interface (terminal 2)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Si `psql` n'est pas reconnu sous Windows, utiliser `& "C:\Program Files\PostgreSQL\17\bin\psql.exe"`.

En développement, Vite redirige `/api/...` vers Express (port 3001) : pas de configuration CORS à prévoir.

### Vérifier que tout marche

`db/setup.sql` affiche à la fin le classement attendu :

| Rang | Spot | Indice | Sessions |
|---|---|---|---|
| 1 | La Barre (Anglet) | 1,6 | 5 |
| 2 | Grande Plage (Biarritz) | 1,5 | 4 |
| 3 | Zurriola (San Sebastian) | 1,3 | 3 |
| 4 | Carcavelos (Cascais) | 0,7 | 3 |
| 5 | Fistral (Newquay) | 0,3 | 3 |

La page `http://localhost:5173` doit afficher le même classement, avec la carte des spots à côté.

---

## 2. Le résultat contrôlé

**Indice de pollution d'un spot** = moyenne des scores de ses sessions de surf.

| Niveau signalé (`pollution_level`) | Score |
|---|---|
| `none` (aucune) | 0 |
| `low` (faible) | 1 |
| `moderate` (modérée) | 2 |
| `high` (forte) | 3 |

Sont exclues du calcul :

- les sessions rejetées par la modération de Neptune (`review_status = 'rejected'`) ;
- les sessions écartées par une correction acceptée (`statut = 'ignoree'`).

Exemple affiché dans l'onglet **Preuve** pour Grande Plage : `(3 + 2 + 1 + 0) = 6 ÷ 4 = 1,5`.

Le score est défini **une seule fois**, par la fonction SQL `score_pollution` (`db/resultat-indice.sql`).
Le calcul est fait **une seule fois**, par `server/resultat.js`, pour le résultat affiché comme pour le
résultat corrigé (voir §5).

---

## 3. Ce que voit l'utilisateur

### La page

- **Classement « Spots les plus pollués »** : rang, indice, barre de 0 à 3, et « basé sur N sessions ».
- **Carte des spots** : à côté du classement (ou dessous quand le panneau de vérification est ouvert).
- **Bouton « Vérifier ce résultat »** : à l'ouverture, seul le résultat est affiché ; la vérification est
  demandée par l'utilisateur. Cliquer sur un spot (dans la liste ou sur la carte) vérifie ce spot seulement.

### Le panneau de vérification

| Onglet | Contenu |
|---|---|
| **Preuve** | Règle en clair, calcul pas à pas, requête SQL réellement exécutée, sessions sources (surfeur, début, durée, niveau, types). Survoler un nombre du calcul allume la session d'où il vient. |
| **Anomalies** | Une carte par anomalie : ce qui est détecté, la phrase « Pourquoi le chiffre change ? », l'effet (actuel → corrigé, rang, nombre de sessions), les boutons de décision. En bas, le bloc **Limites du contrôle**. |
| **Avant / après** | Le classement actuel et le classement corrigé, côte à côte. |
| **Historique** | Toutes les décisions : auteur, règle, avant → après, motif, empreinte des données. Bouton **Vérifier l'historique**. |

Autres éléments :

- **Aperçu corrigé** (interrupteur sur le classement) : le classement s'anime pour montrer ce qu'il serait si
  les corrections proposées étaient acceptées. Rien n'est enregistré.
- **Badge « corrigé (décision n°X) »** sur un spot dont une correction a été acceptée.
- **Périmètre** : la vérification peut porter sur tous les spots ou sur un seul.

### La carte des spots

La carte montre **les mêmes valeurs que la liste** (elles viennent du même code,
`client/src/components/affichage.js`), à la position réelle des 42 spots de Neptune, sur une vraie carte (**Leaflet** + fond **OpenStreetMap**).

| Élément | Signification |
|---|---|
| Cercle (taille et couleur) | L'indice du spot, **pas une zone de pollution** |
| Numéro dans le cercle | Le rang du spot, le même que dans la liste |
| Étiquette « nom · indice » | Affichée quand il y a la place ; sinon, la bulle de survol la remplace |
| Cercle plus pâle | Indice basé sur peu de sessions |
| Point gris | Spot sans aucune session : pas d'indice |
| Anneau orange | Anomalie détectée (après vérification) |
| Anneau orange en pointillé | Anomalie venant d'un cas rejoué (démo) |
| Trait fin | Relie un cercle écarté pour la lisibilité à la vraie position du spot |

- **Survol lié** : survoler une ligne allume son cercle, et inversement. La bulle affiche le spot, l'indice,
  le rang, le nombre de sessions et les anomalies.
- **Clic** sur un cercle : vérifie ce spot, ou concentre la vérification sur lui si le panneau est ouvert.
- **Zoom et déplacement** : boutons + / −, glisser, double-clic ; la molette zoome après un clic sur la carte
  (elle ne bloque pas le défilement de la page). Raccourcis **Tous les spots** et **Côte basque** (plusieurs
  spots à quelques kilomètres les uns des autres). Les cercles trop proches sont écartés et reliés à leur vraie
  position par un trait.
- **Aperçu corrigé** : les cercles changent de taille avec une animation ; la bulle montre l'ancienne valeur
  barrée.
- **Mode mystère** : aucun anneau, aucun indice.
- **Sans connexion** : le fond de carte ne s'affiche pas (un message le dit), mais les cercles, les valeurs et
  toutes les fonctions restent justes. Mention obligatoire « © les contributeurs d'OpenStreetMap » affichée.
- Fond atténué en CSS pour que les cercles ressortent ; assombri en mode sombre. Accessible au clavier (Tab, puis
  Entrée ou Espace).

---

## 4. Les règles de contrôle

Les règles portent sur les **vraies colonnes de Neptune**. Leurs limites reprennent la validation que
Neptune applique déjà à la saisie (entité `SurfSession`) : le contrôle retrouve ce qui a contourné cette
validation (import, écriture directe en base, bug).

| Règle | Gravité | Condition | Effet proposé |
|---|---|---|---|
| **Doublon** | certaine | Même `user_id`, `spot_id`, `started_at`, `ended_at`, `pollution_level` et `pollution_types` (formulaire envoyé deux fois). La plus ancienne (`created_at`) est l'originale. | Écarter la copie |
| **Donnée manquante** | certaine | Un niveau de pollution signalé sans aucun `pollution_types` | Écarter la session |
| **Valeur impossible** | certaine | `duration_minutes` hors de 1 à 720 ; `started_at` dans le futur ; `duration_minutes` différent de fin − début ; niveau « aucune » avec des types | Écarter la session |
| **Doublon probable** | suspecte | Même surfeur, même spot, débuts à moins de 10 minutes (hors doublons exacts) | Aucune : « laisser à vérifier » seulement |

- Une anomalie **certaine** propose une correction : **Accepter la correction** ou **Laisser à vérifier**.
- Un **soupçon** ne propose jamais de correction et ne change jamais le classement.
- Les règles sont générées en SQL paramétré depuis `server/detective.config.js`.

---

## 5. Principes de conception

| Principe | Comment il est tenu |
|---|---|
| **La vérification est demandée** | À l'ouverture, seul le résultat est affiché. |
| **Une seule formule** | Le résultat corrigé est calculé par la même fonction (`resultat.js`) que le résultat affiché, en écartant des sessions via le paramètre `$1`. Un test le prouve. |
| **La requête affichée est celle qui s'exécute** | L'onglet Preuve montre le texte exact de la requête. |
| **Vérifier ne modifie rien** | Seule une décision écrit dans la base. |
| **Un cas rejoué n'est jamais enregistré** | Voir ci-dessous. |
| **On ne supprime jamais** | Une session corrigée passe au statut `ignoree` ; la preuve reste dans la base. |
| **Ajouts seulement** | Aucune colonne existante de Neptune n'est modifiée. |
| **Historique signé** | Toute falsification après coup est détectée. Voir ci-dessous. |
| **Règles explicites, sans IA** | Un outil sur la confiance doit être prévisible et explicable. |
| **Honnêteté** | L'application n'affirme jamais qu'un résultat est fiable : elle affiche « Aucune anomalie détectée (N règles) » et les **limites du contrôle**. |
| **Fragilité visible** | Chaque indice indique « basé sur N sessions » ; la carte pâlit les indices basés sur peu de sessions. |

### Les cas rejoués ne sont jamais enregistrés

Le défi demande de **rejouer** une incohérence, pas de salir les données. Donc :

1. le navigateur garde seulement la « recette » du cas (par exemple « doublon de telle session ») ;
2. à chaque contrôle, le serveur ouvre une transaction, insère le cas, exécute la vraie requête et les vraies
   règles, puis **annule tout** (`ROLLBACK`) ;
3. le classement réel de la base ne change pas : la base garde ses 18 sessions.

La **décision** prise sur un cas rejoué est, elle, enregistrée et signée (le choix et le motif doivent rester
consultables, comme l'exige le défi). Elle est marquée « cas rejoué » et n'est jamais appliquée aux données
réelles.

### L'historique signé

- Chaque décision est signée en **HMAC-SHA256** avec `JOURNAL_SECRET` (dans `.env`, jamais dans la base ni
  dans git).
- Elle contient la signature de la décision précédente (chaîne), un numéro de séquence unique et
  l'**empreinte SHA-256 des données** au moment de la décision.
- **Vérifier l'historique** détecte toute modification, suppression ou insertion faite après coup dans la base.
- Chaque décision est écrite dans une transaction qui prend `pg_advisory_xact_lock` : deux clics simultanés
  donnent une seule décision, sans fourche dans la chaîne.
- Limite assumée : la falsification est **détectée, pas empêchée**. Quelqu'un qui possède le secret ET l'accès
  à la base pourrait tout recalculer.

---

## 6. Architecture

Une application (le résultat) et un **module indépendant** qui s'y branche.

```
server/
├── index.js               l'API du résultat + 1 ligne pour brancher le module
├── resultat.js            LA fonction de calcul de l'indice (résultat affiché ET corrigé)
├── detective.config.js    configuration du module pour Neptune (le seul fichier à adapter)
├── detective/             le module, indépendant de l'application
│   ├── index.js           routes /api/detective/... (contrôle, décisions, historique, démo)
│   ├── regles.js          les règles → SQL paramétré
│   ├── journal.js         historique signé HMAC-SHA256 + empreinte des données
│   └── sql.js             validation des noms de colonnes
└── test/detective.test.js 5 tests (node --test)

client/src/
├── App.jsx                la page
├── components/            l'application : en-tête, classement, carte
│   ├── Classement.jsx
│   ├── Carte.jsx
│   └── affichage.js       les valeurs montrées, partagées par la liste et la carte
└── detective/             le module côté interface
    ├── useDetective.js    l'état du module (contrôle, périmètre, aperçu, cas rejoués)
    ├── api.js             appels à /api/detective
    ├── BoutonConfiance.jsx, PanneauDetective.jsx, BadgeCorrige.jsx, BoutonApercu.jsx
    ├── OngletPreuve.jsx, OngletAnomalies.jsx, OngletComparaison.jsx, OngletHistorique.jsx
    ├── CarteAnomalie.jsx, LimitesControle.jsx, pourquoi.js, format.js
    └── OutilsDemo.jsx, BandeauMystere.jsx, ToastDetective.jsx (démo)

db/                        scripts SQL (voir §7)
```

### Brancher le module

Côté serveur, une ligne suffit :

```js
app.use('/api/detective', creerDetective({ pool, config: configDetective }));
```

Côté interface : `useDetective()`, puis `BoutonConfiance` à côté du résultat et `PanneauDetective`.

Le module **lit** la vue `detective_sessions` (spot, surfeur, score et heure locale en clair). Il **écrit**
seulement le statut d'une session dans `surf_sessions` (après une décision acceptée) et les décisions dans
`detective_decisions`.

---

## 7. Base de données

`db/setup.sql` recrée la base `pollution` et exécute les fichiers dans cet ordre :

| Ordre | Fichier | Contenu |
|---|---|---|
| 1 | `db/neptune-schema.sql` | `users`, `spots`, `surf_sessions` et leurs enums : **copie exacte** du DDL des migrations Prisma de Neptune (branche `dev`). Rien n'y est modifié. |
| 2 | `db/resultat-indice.sql` | La fonction `score_pollution(niveau)` : la seule définition du score. |
| 3 | `db/migration-detective.sql` | Les ajouts du module, **additifs** (voir ci-dessous). |
| 4 | `db/neptune-seed.sql` | Les 42 spots officiels de Neptune (`prisma/seed-data/spots.json`), 4 surfeurs fictifs, 18 sessions **correctes**. |

Un autre script sert seulement à la démo : `db/demo-falsifier.sql` modifie à la main une décision dans la
base, pour montrer que l'historique détecte la falsification.

### Ajouts du module

| Objet | Rôle |
|---|---|
| `surf_sessions.statut` | `valide` (par défaut), `ignoree` (correction acceptée), `a_verifier` (laissée à vérifier) |
| `surf_sessions.origine` | `reelle` (par défaut) ; `simulation` n'existe que dans la transaction annulée d'un cas rejoué |
| Vue `detective_sessions` | Ce que lit le module : libellé du spot, surfeur, score, heure locale, niveau en français, types (hors sessions rejetées) |
| Table `detective_decisions` | L'historique : décision, motif, auteur, avant / après, référence de la session, `simulation`, signature, chaînage |

Les identifiants sont des UUID, comme dans Neptune ; l'interface les affiche en version courte (`#3f2a9c1e`).

---

## 8. API

### Application

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/classement` | Le classement des spots (le résultat affiché) |
| GET | `/api/spots` | Les 42 spots avec leurs coordonnées (pour la carte) |

### Module Data Detective (`/api/detective`)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/controle` | Lance le contrôle : preuve, anomalies, classement avant / après. Ne modifie rien. |
| POST | `/controle` | Pareil, avec des cas rejoués (`scenario`) appliqués puis annulés |
| POST | `/decisions` | Enregistre une décision : `type`, `mesure_id`, `decision` (`acceptee` ou `a_verifier`), `motif`, `utilisateur` (nom et motif obligatoires) |
| GET | `/journal` | L'historique des décisions |
| GET | `/journal/verifier` | Vérifie la chaîne de signatures et les empreintes |
| GET | `/corrections` | Les corrections acceptées (pour le badge « corrigé ») |

Routes de démo, disponibles seulement si `DEMO_MODE=true` (sinon 404) :

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/demo` | Indique que le mode démo est actif |
| POST | `/demo/injecter` | Prépare un cas rejoué : doublon, donnée manquante, valeur impossible ou mystère |
| POST | `/demo/ajouter` | Prépare un cas rejoué saisi à la main (« Essayez vous-même ») |
| POST | `/demo/reinitialiser` | Efface l'historique et remet les statuts à `valide` |

Codes d'erreur : **400** (demande invalide), **404** (démo désactivée), **409** (anomalie déjà traitée ou
disparue, par exemple après un double clic).

---

## 9. Configuration

### `server/.env` (copié depuis `.env.example`, jamais commité)

| Variable | Rôle |
|---|---|
| `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | Connexion PostgreSQL (`PGDATABASE=pollution`) |
| `PORT` | Port de l'API (3001 par défaut) |
| `JOURNAL_SECRET` | Clé qui signe l'historique. Longue et aléatoire : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `DEMO_MODE` | `true` pour activer les outils de démo. **Jamais en production.** |

### `server/detective.config.js`

Le seul fichier à adapter pour contrôler un autre résultat ou une autre table :

- la table ou vue lue, la table écrite, la colonne d'ordre, le regroupement et la valeur ;
- les règles : clés du doublon, colonnes obligatoires, bornes, dates qui ne peuvent pas être dans le futur,
  incohérences en SQL, tolérance du doublon probable ;
- les libellés affichés, les colonnes des sessions sources, les **limites du contrôle** ;
- la démo : comment rejouer chaque type d'anomalie.

Les noms de colonnes sont validés (`sql.js`) et toutes les valeurs passent en paramètres SQL.

---

## 10. Tests

```powershell
cd server
npm test
```

Les 5 tests tournent sur le schéma Neptune, dans un schéma PostgreSQL dédié (`detective_test`) : les données
de démo ne sont pas touchées.

| Test | Ce qu'il prouve |
|---|---|
| **formule** | L'indice affiché et l'indice corrigé sortent de la même fonction ; exclusion des sessions `ignoree` et `rejected` ; cohérence avec la vue |
| **règles** | Doublon, donnée manquante, valeurs impossibles et doublon probable détectés ; les sessions normales épargnées |
| **mode démo** | Les routes `/demo` répondent 404 sans `DEMO_MODE=true` |
| **cas rejoué** | Jamais enregistré, détecté par les vraies règles, décision tracée (`simulation = true`) ; scénario forgé refusé (400) |
| **chaîne** | Un historique valide est intact ; une modification directe en base est détectée ; un double clic donne une seule décision (409) |

---

## 11. Mode démo

Activé par `DEMO_MODE=true` dans `server/.env`. Les outils apparaissent dans l'en-tête (pastille
« Mode démo ») :

| Outil | Effet |
|---|---|
| **Rejouer une anomalie** | Un doublon, une donnée manquante, une valeur impossible, ou **Mystère : trouvez l'erreur** (anomalie cachée au hasard, aucun indice affiché) |
| **Essayez vous-même** | Formulaire : spot, début, durée, niveau, types. Les valeurs proposées reprennent une vraie session. |
| **Réinitialiser** | Efface l'historique et les cas rejoués : retour à l'état de départ |

Un bandeau violet rappelle que le classement montré inclut des cas simulés et que **rien n'est enregistré dans
la base ; seules les décisions le sont**.

Avec **Essayez vous-même** :

| Saisie | Résultat |
|---|---|
| Valeurs proposées, envoyées telles quelles | Doublon |
| Début décalé de 5 minutes | Doublon probable (soupçon : pas de bouton « Accepter ») |
| Un niveau sans aucun type | Donnée manquante |
| Durée 0 ou plus de 720, ou début dans le futur | Valeur impossible |
| Une session normale | Aucune anomalie |

> ⚠️ « Réinitialiser » efface l'historique : le mode démo ne doit jamais être actif dans l'application réelle.

---

## 12. Scénario de démo (2 minutes)

**Avant de commencer** : **Réinitialiser**. L'état de départ est toujours le même (18 sessions, aucune
décision).

| # | Durée | Action | Ce qu'on dit / montre |
|---|---|---|---|
| 1 | 10 s | Montrer le classement et la carte | « Voici ce que Neptune dit aux surfeurs. » La Barre 1ʳᵉ (1,6), Grande Plage 2ᵉ (1,5). Survoler un cercle : la ligne s'allume. |
| 2 | 10 s | **Vérifier ce résultat** | « Aucune anomalie détectée (4 règles) ». « Ce n'est pas une garantie : les limites du contrôle sont affichées. » |
| 3 | 20 s | Onglet **Preuve** | Le calcul `(3 + 2 + 1 + 0) = 6 ÷ 4 = 1,5`. Survoler le **3** : la session source (Léa, 14/11 9 h, niveau forte) s'allume. La requête exécutée. |
| 4 | 15 s | **Mode démo → Un doublon → Rejouer une anomalie** | Grande Plage passe 1ʳᵉ avec 1,8. Anneau orange en pointillé sur la carte. Le bandeau dit que rien n'est enregistré. |
| 5 | 20 s | Onglet **Anomalies**, puis **Aperçu corrigé** | Lire « Pourquoi le chiffre change ? ». Les spots échangent leur place, les cercles changent de taille. |
| 6 | 15 s | Nom + motif « Formulaire envoyé deux fois » → **Accepter la correction** | La décision est enregistrée et signée. |
| 7 | 10 s | Onglet **Historique** | Auteur, règle, avant → après, motif, empreinte, badge « cas rejoué ». |
| 8 | 20 s | Terminal : `psql -U postgres -d pollution -f db/demo-falsifier.sql`, puis **Vérifier l'historique** | « Chaîne rompue à la décision n°1 » : la falsification est détectée. |

**Bonus « Trouvez l'erreur » (30 s)** : **Mode démo → Mystère : trouvez l'erreur → Rejouer une anomalie**. Le
jury choisit son suspect dans les sessions sources, puis **Révéler**.

**Si le jury demande un autre cas** : **Une donnée manquante** ou **Une valeur impossible**, ou mieux, le
laisser saisir lui-même avec **Essayez vous-même** (§11).

**Plan B** : la vidéo de secours de l'équipe. Pour repartir de zéro en 5 secondes :
`psql -U postgres -f db/setup.sql` (fonctionne même si l'API tourne).

---

## 13. Réponses préparées pour le jury

**C'est vraiment la base de Neptune ?**
Oui. `db/neptune-schema.sql` est le DDL de leurs migrations, sans modification, et les 42 spots viennent de
leur fichier de seed. Nos ajouts sont additifs (`migration-detective.sql`).

**Pourquoi ces règles ?**
Ce sont les trois problèmes nommés par le défi : doublon, donnée manquante, valeur impossible. Les limites
sont celles que Neptune applique déjà à la saisie (durée de 1 à 720 minutes, niveau « aucune » sans type) : le
contrôle retrouve ce qui a contourné cette validation. Le doublon probable n'est qu'un soupçon : il ne corrige
jamais rien.

**Vous avez mis de fausses données dans la base pour la démo ?**
Non. Un cas rejoué n'existe que dans une transaction annulée. La base garde ses 18 sessions ; seules les
décisions humaines sont enregistrées.

**Votre historique, on peut le falsifier ?**
On peut modifier la base, mais pas recalculer les signatures sans la clé du serveur : la falsification est
détectée (démo, étape 8). Détectée, pas empêchée.

**Vos « 4 règles » prouvent que les données sont justes ?**
Non, et l'application le dit : voir « Limites du contrôle ». Le niveau signalé reste un ressenti.

**Et si la valeur est légitime ?**
C'est le rôle de « Laisser à vérifier » : rien n'est modifié, la décision et le motif sont tracés.

**Le cercle sur la carte, c'est la zone polluée ?**
Non, et la légende le dit : le cercle représente l'indice du spot (taille et couleur), pas une surface. Nous
n'avons pas de données de zone.

**Peut-il contrôler d'autres résultats ?**
Oui. Le module est configurable (`detective.config.js`) et les règles s'appliquent à n'importe quelle table ou
vue.

**Pourquoi pas d'IA ?**
Un outil qui juge la confiance doit être prévisible et explicable : chaque anomalie vient d'une règle écrite,
visible, testée.

---

## 14. Correspondance avec l'énoncé

| Exigence du défi | Où c'est dans l'application |
|---|---|
| Choisir un résultat affiché | Classement « Spots les plus pollués » et carte des spots |
| Consulter les données sources ou la règle de calcul | Onglet **Preuve** |
| Montrer ce qui change si une donnée est manquante, incohérente ou en double | 3 règles certaines + 1 soupçon (§4), onglet **Anomalies** |
| Rejouer un cas d'incohérence | **Rejouer une anomalie** et **Essayez vous-même**, jamais enregistrés |
| Comparer résultat initial et résultat corrigé | Carte d'anomalie, onglet **Avant / après**, **Aperçu corrigé** |
| Accepter la correction ou laisser à vérifier | Deux boutons par anomalie (un seul pour un soupçon) |
| Le choix et le motif restent consultables | Onglet **Historique**, signé et vérifiable |
| Un seul résultat, un seul contrôle | L'indice des spots, un bouton « Vérifier ce résultat » |
| IA facultative | Aucune IA |

Le détail, critère par critère, est dans [CHECKLIST-JURY.md](CHECKLIST-JURY.md).

---

## 15. Limites connues et suite

### Limites du contrôle (affichées dans l'application)

- Un niveau plausible mais faux (« faible » au lieu de « modérée ») passe toutes les règles.
- Un surfeur qui sous-estime ou exagère toujours la pollution n'est pas détecté.
- Une session jamais enregistrée n'est pas détectée.
- Le niveau signalé est un ressenti : le contrôle vérifie la cohérence des données, pas la vérité.
- Le contrôle propose ; c'est l'humain qui décide.

### Intégration dans le dépôt Neptune (à faire)

Neptune est en TypeScript (Clean Architecture, Prisma, OpenAPI, Jest). La logique et le SQL restent les
mêmes ; il faut les porter :

1. migration Prisma additive (`resultat-indice.sql` + `migration-detective.sql`) ;
2. use case de l'indice de pollution (`resultat.js`) et sa route ;
3. use cases et routes du module, avec les tests ;
4. `JOURNAL_SECRET` dans leur configuration ;
5. interface dans `rt-fe` : l'indice sur la fiche spot ou un classement, et les composants de
   `client/src/detective/`.

Le plan détaillé est dans [CHECKLIST-JURY.md](CHECKLIST-JURY.md), §4.
