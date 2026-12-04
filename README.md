# 🌊 Neptune · Data Detective

### Peut-on faire confiance à ce résultat ?

*Défi « Data Detective » de BGH Experts & Conseils, Nuit de l'Info 2026, sur le projet national **Neptune**.*

<p align="center">
  <img src="docs/captures/01-accueil.png" alt="La page : le classement des spots les plus pollués et la carte des spots" width="900">
</p>

Neptune permet aux surfeurs de signaler la pollution qu'ils rencontrent sur leurs spots. À partir de ces
signalements, l'application affiche un chiffre simple : **l'indice de pollution de chaque spot**. Un surfeur
qui lit « Les Cavaliers : 2,4 » va décider d'aller à l'eau ou non à cause de ce chiffre.

Mais ce chiffre n'est juste que si les données le sont. Un formulaire envoyé deux fois, un signalement
incomplet, une durée de session impossible, et le classement change sans que personne ne s'en rende compte.

Nous avons donc ajouté à côté du résultat un bouton **« Vérifier ce résultat »**. Il montre d'où vient le
chiffre, cherche les données douteuses, calcule ce que deviendrait le résultat après correction, et laisse un
humain décider. Chaque décision est signée et reste consultable.

> **Le système détecte et explique. L'humain décide. Tout est enregistré.**

L'application est **intégrée dans Neptune** : elle s'affiche telle quelle dans la page « Indice pollution » du
site, et elle lit **la base de données de Neptune** (ses spots, ses surfeurs, ses sessions). Les décisions prises
ici sont visibles par Neptune, et inversement. Voir [section 6](#6-intégration-au-projet-national-neptune).

---

## Sommaire

1. [Le projet en une minute](#1-le-projet-en-une-minute)
2. [Ce que demande le défi, et où le voir](#2-ce-que-demande-le-défi-et-où-le-voir)
3. [Démarrer le projet](#3-démarrer-le-projet)
4. [Visite guidée, écran par écran](#4-visite-guidée-écran-par-écran)
5. [Comment ça marche](#5-comment-ça-marche)
6. [Intégration au projet national Neptune](#6-intégration-au-projet-national-neptune)
7. [Architecture du code](#7-architecture-du-code)
8. [Base de données](#8-base-de-données)
9. [API](#9-api)
10. [Configuration](#10-configuration)
11. [Tests et vérifications](#11-tests-et-vérifications)
12. [Ce que le contrôle ne fait pas](#12-ce-que-le-contrôle-ne-fait-pas)
13. [La démo en 2 minutes](#13-la-démo-en-2-minutes)
14. [Questions que le jury pourrait poser](#14-questions-que-le-jury-pourrait-poser)
15. [Choix techniques et crédits](#15-choix-techniques-et-crédits)

---

## 1. Le projet en une minute

| | |
|---|---|
| **Le résultat contrôlé** | L'indice de pollution des spots de surf : la moyenne des niveaux de pollution signalés par les surfeurs (0 = aucune, 3 = forte). |
| **Les données** | Les vraies tables de Neptune (`users`, `spots`, `surf_sessions`), avec leur schéma exact et leurs 42 spots officiels. |
| **Ce que fait le contrôle** | Il montre le calcul et les données sources, détecte 3 types d'anomalies certaines (doublon, donnée manquante, valeur impossible) et 1 soupçon (doublon probable), puis compare le résultat actuel et le résultat corrigé. |
| **Qui décide** | Toujours un humain : « Accepter la correction » ou « Laisser à vérifier », avec son nom et un motif obligatoires. |
| **La trace** | Un historique signé (HMAC-SHA256) : une modification faite en douce dans la base est détectée. |
| **Rejouer un cas** | En mode démo, on peut rejouer une incohérence ou en saisir une soi-même. **Rien n'est enregistré dans la base** : seules les décisions le sont. |
| **IA** | Aucune. Des règles écrites, lisibles et testées : un outil qui parle de confiance doit être prévisible. |

Quelques chiffres : **1** seule formule pour le résultat affiché et le résultat corrigé, **4** règles,
**5** tests automatiques, **42** spots sur la carte, **0** donnée supprimée (une session corrigée est
écartée, jamais effacée).

---

## 2. Ce que demande le défi, et où le voir

L'énoncé du défi demande de prendre **un résultat déjà affiché** par l'application du sujet national et de
permettre à l'utilisateur de vérifier s'il peut lui faire confiance. Voici chaque demande de l'énoncé, et
l'endroit où le jury peut la voir.

| Ce que demande l'énoncé | Où le voir | Section |
|---|---|---|
| Choisir un résultat affiché par l'application | Le classement « Spots les plus pollués » et la carte des spots | [4.1](#41-le-résultat-affiché) |
| Consulter les données sources ou la règle de calcul | Onglet **Preuve** : règle, calcul pas à pas, requête SQL exécutée, sessions sources | [4.3](#43-doù-vient-le-chiffre--longlet-preuve) |
| Montrer ce qui change si une donnée est manquante, incohérente ou en double | Onglet **Anomalies** et la phrase « Pourquoi le chiffre change ? » | [4.5](#45-ce-qui-change--longlet-anomalies) |
| Rejouer un cas d'incohérence | **Rejouer une anomalie** et **Essayez vous-même** (mode démo) | [4.4](#44-rejouer-une-incohérence) |
| Comparer le résultat initial et le résultat estimé après correction | Onglet **Avant / après**, **Aperçu corrigé**, carte animée | [4.6](#46-comparer-avant-et-après-correction) |
| Accepter la correction ou laisser la donnée à vérifier | Deux boutons sur chaque anomalie | [4.7](#47-décider) |
| Le choix et le motif restent consultables | Onglet **Historique**, signé et vérifiable | [4.8](#48-retrouver-le-choix-et-le-motif--lhistorique) |
| Un seul résultat et un seul contrôle suffisent | Un résultat (l'indice des spots), un bouton | [4.2](#42-vérifier-ce-résultat) |
| Intégration au projet national | **Dans Neptune** : l'application s'affiche dans la page « Indice pollution », lit la base de Neptune et synchronise ses décisions avec elle (branches `feature/020-data-detective`) | [6](#6-intégration-au-projet-national-neptune) |

Le détail critère par critère, avec l'état de chaque point, est dans [CHECKLIST-JURY.md](CHECKLIST-JURY.md).

---

## 3. Démarrer le projet

### Ce qu'il faut installer

| Outil | Version | Pourquoi |
|---|---|---|
| [Node.js](https://nodejs.org) | 20.6 ou plus (testé avec 24) | L'API et l'interface. L'option `--env-file` est nécessaire. |
| [PostgreSQL](https://www.postgresql.org/download/) | 13 ou plus (testé avec 17) | La base. `DROP DATABASE … WITH (FORCE)` est nécessaire. |
| Un navigateur récent | Chrome, Edge, Firefox | L'interface. |

Une connexion internet n'est utile que pour le fond détaillé de la carte ; sans elle, un fond simplifié prend
le relais (voir [5.6](#56-la-carte)).

### Étape 1 : choisir la base

Deux possibilités :

- **A. La base de Neptune (ce que demande le défi, et la version intégrée).** Voir l'encadré ci-dessous.
- **B. Une base de démonstration autonome**, `pollution`, avec des données de départ connues : pratique pour
  rejouer la démo sans Neptune. C'est la suite de cette étape.

> **A. Brancher l'application sur la base de Neptune**
>
> 1. Dans `neptune-be` (branche `feature/020-data-detective`), appliquer d'abord les migrations de Neptune :
>    `npm run db:deploy`. Elles ajoutent notamment la colonne `quality_status` utilisée par la synchronisation.
> 2. Puis, depuis ce dossier, ajouter nos objets (uniquement additifs, relançables sans risque) :
>    ```powershell
>    psql -U postgres -d neptune_dev -f db/resultat-indice.sql
>    psql -U postgres -d neptune_dev -f db/migration-detective.sql
>    ```
> 3. Dans `server/.env`, mettre `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` et `PGDATABASE` de la base de Neptune
>    (`neptune_dev` en local).
> 4. Lancer les tests sur la base de démonstration plutôt que sur celle de Neptune, pour n'y laisser aucune
>    trace : `$env:PGDATABASE="pollution"; npm test`.
>
> ⚠️ **Avertissement pour l'équipe Neptune.** Nos ajouts (colonnes `statut` et `origine`, vue, table
> `detective_decisions`, fonction, déclencheur) ne sont **pas déclarés dans le schéma Prisma** de Neptune. Si
> quelqu'un lance `prisma migrate dev` sur cette base, Prisma détecte une différence (*drift*) et **propose de
> réinitialiser la base, ce qui efface toutes les données**. Il faut répondre non. Pour appliquer les
> migrations de Neptune, utiliser `npm run db:deploy` (`prisma migrate deploy`), qui ne réinitialise jamais.

**B. Base de démonstration autonome.** Depuis le dossier du projet :

```powershell
psql -U postgres -f db/setup.sql
```

Ce script crée la base `pollution`, y installe les tables de Neptune, les ajouts du module et les données de
départ, puis affiche le classement attendu. On peut le relancer à tout moment pour **tout remettre à zéro**,
même si l'API tourne.

> Sous Windows, si `psql` n'est pas reconnu : `& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f db/setup.sql`

### Étape 2 : configurer et lancer l'API

```powershell
cd server
copy .env.example .env
npm install
```

Ouvrir `server/.env` et remplir trois valeurs :

| Variable | Valeur |
|---|---|
| `PGPASSWORD` | Le mot de passe de l'utilisateur `postgres` |
| `JOURNAL_SECRET` | Une clé longue et aléatoire, générée avec `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `DEMO_MODE` | `true` pour la démo (outils pour rejouer des cas). Ne jamais l'activer en production. |

Puis :

```powershell
npm test        # 5 tests, dans un schéma à part : les données de démo ne sont pas touchées
npm run dev     # l'API démarre sur http://localhost:3001
```

### Étape 3 : lancer l'interface

Dans un second terminal :

```powershell
cd client
npm install
npm run dev     # http://localhost:5173
```

Ouvrir **http://localhost:5173**. En développement, Vite transmet les appels `/api/...` à l'API : il n'y a
rien d'autre à configurer.

### Étape 4 : vérifier que tout marche

**Sur la base de Neptune** (données de développement de Neptune : `db:seed-spots`, `db:seed-dev`,
`db:seed-data-detective`), la page affiche le même classement que l'API de Neptune
(`GET /v1/data-detective/pollution-index`) :

| Rang | Spot | Indice | Sessions |
|---|---|---|---|
| 1 | Les Cavaliers (Anglet) | 2,4 | 5 |
| 2 | Grande Plage (Biarritz) | 2,0 | 7 |
| 3 | La Barre (Anglet) | 2,0 | 4 |
| 4 | La Graviere (Soorts-Hossegor) | 1,3 | 4 |
| 5 | Cote des Basques (Biarritz) | 1,0 | 4 |
| 6 | Parlementia (Guethary) | 0,3 | 3 |

Le contrôle y trouve déjà, sans rien rejouer, un **doublon probable** réel à Grande Plage.

**Sur la base de démonstration** (c'est aussi ce que `db/setup.sql` affiche à la fin) :

| Rang | Spot | Indice | Sessions |
|---|---|---|---|
| 1 | La Barre (Anglet) | 1,6 | 5 |
| 2 | Grande Plage (Biarritz) | 1,5 | 4 |
| 3 | Zurriola (San Sebastian) | 1,3 | 3 |
| 4 | Carcavelos (Cascais) | 0,7 | 3 |
| 5 | Fistral (Newquay) | 0,3 | 3 |

### Si quelque chose ne marche pas

| Symptôme | Cause probable | Solution |
|---|---|---|
| `psql` n'est pas reconnu | PostgreSQL n'est pas dans le PATH | Utiliser le chemin complet (voir étape 1) |
| L'API s'arrête avec « JOURNAL_SECRET manquant » | `.env` incomplet | Remplir `JOURNAL_SECRET` (étape 2) |
| La page affiche « Problème : … Vérifiez que le serveur Express (port 3001) et PostgreSQL sont démarrés » | L'API ou la base ne répond pas | Relancer `npm run dev` dans `server`, vérifier `PGPASSWORD` |
| Pas d'outils de démo (« Rejouer une anomalie »…) dans l'en-tête | `DEMO_MODE` n'est pas `true` | Mettre `DEMO_MODE=true` dans `.env` et relancer l'API |
| La page « Indice pollution » de Neptune reste vide | L'application (port 5173) n'est pas lancée, ou `VITE_DATA_DETECTIVE_URL` pointe ailleurs | Lancer l'interface (étape 3), vérifier `VITE_DATA_DETECTIVE_URL` dans le `.env` de `neptune-fe` |
| La carte affiche « Pas de connexion : fond de carte simplifié » | Pas de connexion internet | Normal hors ligne : un fond de secours (côtes simplifiées) remplace les tuiles, les cercles et les valeurs restent justes |
| Les données de la démo sont « sales » | Une démo précédente | Bouton **Réinitialiser**, ou relancer `db/setup.sql` (base de démonstration seulement). Sur la base de Neptune, **Réinitialiser** remet toutes les sessions au statut « comptée » (`quality_status = included`) et vide notre historique `detective_decisions` ; il n'efface aucune session. |

### Mettre en ligne (base hébergée + Vercel)

L'application en ligne utilise une base PostgreSQL hébergée (par exemple [Neon](https://neon.tech), gratuit)
qui reçoit **le schéma de Neptune, ses données de développement et nos ajouts**.

1. **Créer la base** sur Neon (ou Supabase) et copier son adresse de connexion (`postgresql://…`).
2. La coller dans `server/.env.enligne` (fichier jamais commité) : `DATABASE_URL_EN_LIGNE=postgresql://…`.
3. **Remplir la base**, depuis `server/` (avec `neptune-be` cloné à côté de ce dépôt, dans `../neptune/`) :
   ```powershell
   node --env-file=.env --env-file=.env.enligne scripts/deployer-en-ligne.mjs
   ```
   Le script applique les migrations de Neptune (`prisma migrate deploy`), copie les 42 spots, les 27 sessions et
   les seuls surfeurs qui les ont signalées (comptes de développement `@neptune.local`, mot de passe rendu
   inutilisable), ajoute nos deux fichiers SQL, puis affiche le classement obtenu. Il est relançable et
   n'affiche jamais l'adresse de la base.
4. **Vercel** : importer le dépôt GitHub (racine du dépôt ; `vercel.json` règle l'installation, la
   construction de `client/` et l'API `api/index.js`, qui sert la même application Express que `server/`).
   Variables d'environnement à définir :

   | Variable | Valeur |
   |---|---|
   | `DATABASE_URL` | L'adresse de la base hébergée (la même qu'à l'étape 2) |
   | `JOURNAL_SECRET` | Une clé longue et aléatoire (différente de celle du poste local) |
   | `DEMO_MODE` | `true` (outils de démo pour le jury) |

5. Dans `neptune-fe`, `VITE_DATA_DETECTIVE_URL` peut alors pointer vers l'adresse Vercel.

> En ligne, le mode démo est ouvert à tous : n'importe quel visiteur peut **Réinitialiser** (historique vidé,
> statuts remis à « comptée »). Aucune session n'est jamais effacée, et les cas rejoués ne sont jamais écrits.

---

## 4. Visite guidée, écran par écran

La visite suit l'ordre de l'énoncé : le résultat, d'où il vient, ce qui change quand une donnée est fausse,
la comparaison, la décision, la trace.

### 4.1 Le résultat affiché

À l'ouverture, la page montre seulement le résultat, comme l'application le ferait : le classement des
spots les plus pollués et la carte des spots. Aucun contrôle n'est lancé tant que l'utilisateur ne le demande
pas. Chaque indice indique sur combien de sessions il repose (« basé sur 5 sessions ») : un chiffre basé sur
3 signalements est plus fragile qu'un chiffre basé sur 300.

La **carte** montre exactement les mêmes valeurs que la liste, à la position réelle des spots :

<table>
  <tr>
    <td width="50%"><img src="docs/captures/02-carte-survol.png" alt="Survol d'un spot : la bulle reprend les valeurs de la liste"></td>
    <td width="50%"><img src="docs/captures/02b-carte-cote-basque.png" alt="Zoom sur la côte basque"></td>
  </tr>
  <tr>
    <td>Survoler une ligne de la liste allume son cercle sur la carte, et inversement. La bulle reprend l'indice, le rang et le nombre de sessions.</td>
    <td>Le bouton <b>Côte basque</b> zoome sur la zone où plusieurs spots sont à quelques kilomètres les uns des autres.</td>
  </tr>
</table>

| Sur la carte | Signification |
|---|---|
| Cercle (taille et couleur) | L'indice du spot. **Ce n'est pas une zone de pollution** : nous n'avons pas de données de surface, et la légende le dit. |
| Numéro dans le cercle | Le rang du spot, le même que dans la liste |
| Étiquette « nom · indice » | Affichée quand il y a la place ; sinon, la bulle de survol la remplace |
| Cercle plus pâle | Indice basé sur peu de sessions |
| Point gris | Spot de Neptune sans aucune session : pas d'indice |
| Anneau orange (après vérification) | Une anomalie a été détectée sur ce spot ; en pointillé, elle vient d'un cas rejoué |

### 4.2 Vérifier ce résultat

<p align="center">
  <img src="docs/captures/03-verification.png" alt="Vérification sur la base de Neptune : un soupçon trouvé à Grande Plage" width="620">
</p>

Le bouton **Vérifier ce résultat** ouvre le panneau de vérification. On peut aussi cliquer sur un seul spot
(dans la liste ou sur la carte) pour ne vérifier que lui.

Sur la base de Neptune, le contrôle trouve tout de suite **un vrai soupçon** : à Grande Plage, deux sessions
du même surfeur commencent à 5 minutes d'écart (#00000015 et #00000016). C'est un *doublon probable* : il ne
corrige rien, un humain doit confirmer. Sur un spot sans problème, il répond « **Aucune anomalie détectée
(4 règles)** ». Il ne dit jamais que le résultat est « fiable » : il dit ce qu'il a vérifié, et le bloc **Limites du contrôle** dit ce qu'il ne
voit pas (voir [section 12](#12-ce-que-le-contrôle-ne-fait-pas)). Vérifier ne modifie rien dans la base.

### 4.3 D'où vient le chiffre : l'onglet Preuve

<p align="center">
  <img src="docs/captures/04-preuve.png" alt="Onglet Preuve : règle de calcul, calcul pas à pas et session source" width="620">
</p>

L'onglet **Preuve** répond à la première question de l'énoncé : d'où vient ce chiffre ?

- **La règle**, en français : indice = somme des scores ÷ nombre de sessions, avec le barème
  (aucune 0, faible 1, modérée 2, forte 3).
- **Le calcul pas à pas** pour chaque spot, avec les vraies valeurs de la base de Neptune, par exemple
  `(3 + 2 + 3 + 2 + 2) = 12 ÷ 5 = 2,4` pour Les Cavaliers. Les valeurs touchées par une anomalie sont encadrées.
- **Le lien calcul ↔ données** : survoler un nombre du calcul allume la session dont il vient (ici, le premier 3
  des Cavaliers : session #00000001, surfeur « Dev Super Admin », 14/11 à 6 h, niveau « forte », chimique et
  bactériologique).
- **La requête SQL réellement exécutée** par l'application, pas une copie approximative.
- **Les données sources** : les 27 sessions de Neptune, avec surfeur, début, durée, niveau et types de pollution.

### 4.4 Rejouer une incohérence

L'énoncé demande de pouvoir **rejouer** un cas d'incohérence. En mode démo, la barre d’outils en haut de la page propose
deux façons de le faire.

**Rejouer une anomalie** : on choisit un doublon, une donnée manquante, une valeur impossible, ou un mystère
(voir [4.9](#49-bonus--trouvez-lerreur)). Le classement est recalculé avec ce cas, par la même requête :

<p align="center">
  <img src="docs/captures/05-cas-rejoue.png" alt="Un doublon rejoué : Grande Plage passe de 2,0 à 2,1" width="900">
</p>

Ici, la session #00000013 de Grande Plage (score 3) a été « envoyée deux fois ». Grande Plage passe de 2,0 à
**2,1** et compte 8 sessions au lieu de 7. Un bandeau violet rappelle que **rien n'est enregistré dans la base** : le cas n'existe que le temps du
calcul (voir [5.4](#54-un-cas-rejoué-nest-jamais-enregistré)).

<table>
  <tr>
    <td width="45%"><img src="docs/captures/13-essayez.png" alt="Formulaire Essayez vous-même"></td>
    <td>
      <b>Essayez vous-même</b> : le jury saisit lui-même une session (spot, début, durée, niveau, types) et le
      contrôle la juge. Les valeurs proposées sont une vraie session de la base (sur Neptune : la plus récente,
      #00000014, Grande Plage, 02/12 à 7 h) :
      <ul>
        <li>envoyée telle quelle → <b>doublon</b> ;</li>
        <li>début décalé de 5 minutes → <b>doublon probable</b> (un soupçon) ;</li>
        <li>un niveau sans aucun type → <b>donnée manquante</b> ;</li>
        <li>durée 0 ou plus de 720 min, ou début dans le futur → <b>valeur impossible</b> ;</li>
        <li>une session normale → <b>aucune anomalie</b>.</li>
      </ul>
    </td>
  </tr>
</table>

### 4.5 Ce qui change : l'onglet Anomalies

<p align="center">
  <img src="docs/captures/06-anomalie.png" alt="Carte d'anomalie : doublon, pourquoi le chiffre change, actuel et corrigé" width="620">
</p>

Chaque anomalie a sa carte :

- **Ce qui est détecté** : « Session #537b3f64 : doublon de la session #00000013 ». Les identifiants sont des
  UUID, comme dans Neptune, affichés en version courte (leurs 8 derniers caractères : les identifiants de
  démonstration de Neptune ont tous le même début).
- **Sa gravité** : *anomalie certaine* (une correction est proposée) ou *soupçon* (rien n'est corrigé).
- **Pourquoi le chiffre change ?** en une phrase : « Grande Plage (Biarritz) passe de 2,1 à 2,0 parce que la
  session #537b3f64 (Dev Waterman), score 3, est comptée deux fois : c'est une copie de la session #00000013. »
- **L'effet chiffré** : actuel 2,1 (rang 2, 8 sessions) → corrigé 2,0 (rang 2, 7 sessions), écart −0,1, et un
  avertissement quand l'ordre du classement change.
- Sous le doublon rejoué, le **vrai soupçon** de la base (#00000016 presque identique à #00000015) : seul
  « Laisser à vérifier » est proposé.
- **La règle et la requête** du contrôle, dépliables.

### 4.6 Comparer avant et après correction

<p align="center">
  <img src="docs/captures/09-avant-apres.png" alt="Onglet Avant / après : tableau comparatif" width="620">
</p>

L'onglet **Avant / après** compare tout le classement : valeur actuelle, valeur corrigée, écart, rang et
nombre de sessions. Le résultat corrigé est calculé **par la même requête** que le résultat affiché, en
écartant les sessions en cause : on compare deux chiffres calculés exactement de la même façon.

<table>
  <tr>
    <td width="50%"><img src="docs/captures/07-apercu.png" alt="Aperçu corrigé dans le classement"></td>
    <td width="50%"><img src="docs/captures/08-carte-apercu.png" alt="Aperçu corrigé sur la carte"></td>
  </tr>
  <tr>
    <td>L'interrupteur <b>Aperçu corrigé</b> montre le classement comme si les corrections étaient acceptées : les lignes se déplacent, l'ancienne valeur est barrée. Rien n'est enregistré.</td>
    <td>La carte suit : les cercles changent de taille, la bulle montre l'ancienne valeur barrée, l'anneau orange (pointillé pour un cas rejoué) marque le spot touché.</td>
  </tr>
</table>

### 4.7 Décider

<p align="center">
  <img src="docs/captures/10-decision.png" alt="La décision : motif et deux boutons" width="620">
</p>

La décision revient toujours à un humain, avec deux choix :

- **Accepter la correction** : la session est écartée du calcul (statut `ignoree`). Elle n'est **jamais
  supprimée** : la preuve reste dans la base.
- **Laisser à vérifier** : rien n'est modifié, mais la décision et son motif sont enregistrés.

Le **nom** et le **motif** sont obligatoires (vérifiés aussi par le serveur). Des motifs courants sont
proposés en un clic (« Formulaire envoyé deux fois », « Saisie en double »…), mais on peut écrire le sien.
Un **soupçon** n'a que le bouton « Laisser à vérifier » : on ne corrige pas automatiquement ce qui n'est pas
certain.

Après une correction acceptée sur une vraie session, le spot affiche un badge **« corrigé (décision n°X) »**
dans le classement. Une décision prise sur un cas rejoué est enregistrée dans l'historique, mais ne touche
jamais les données réelles : elle n'affiche donc pas ce badge.

### 4.8 Retrouver le choix et le motif : l'historique

<table>
  <tr>
    <td width="50%"><img src="docs/captures/11-historique-intact.png" alt="Historique intact"></td>
    <td width="50%"><img src="docs/captures/12-historique-falsifie.png" alt="Historique modifié après coup : falsification détectée"></td>
  </tr>
  <tr>
    <td>Chaque décision : qui, quand, quelle règle, avant → après, le motif, la signature et l'empreinte des données au moment de la décision. Une décision prise sur un cas rejoué porte le badge « cas rejoué ».</td>
    <td>Nous avons modifié le motif <b>directement dans la base</b>, sans passer par l'application. <b>Vérifier l'historique</b> le détecte : « La chaîne de signatures est rompue à la décision n°1 ».</td>
  </tr>
</table>

### 4.9 Bonus : trouvez l'erreur

<p align="center">
  <img src="docs/captures/14-mystere.png" alt="Mode mystère : une anomalie cachée à trouver" width="900">
</p>

Le mode **Mystère** cache une anomalie au hasard, sans aucun indice : pas de pastille, pas d'anneau sur la
carte, seul l'onglet Preuve est ouvert. Le jury cherche dans le calcul et les données sources, choisit son
suspect, puis **Révéler** montre ce que le contrôle avait trouvé. C'est une façon de sentir à quel point une
erreur de données est invisible à l'œil nu.

### 4.10 Sur téléphone

<p align="center">
  <img src="docs/captures/15-mobile.png" alt="La page sur un écran de téléphone" width="300">
</p>

L'interface s'adapte aux petits écrans : la liste, la carte et le panneau s'empilent. Elle se pilote aussi au
clavier (Tab, Entrée, Espace, Échap pour fermer le panneau) et suit le mode sombre du système.

---

## 5. Comment ça marche

### 5.1 Le résultat : l'indice de pollution d'un spot

**Indice d'un spot = moyenne des scores de ses sessions**, arrondie à 0,1.

| Niveau signalé (`pollution_level`) | Score |
|---|---|
| `none` (aucune) | 0 |
| `low` (faible) | 1 |
| `moderate` (modérée) | 2 |
| `high` (forte) | 3 |

Ne sont pas comptées : les sessions rejetées par la modération de Neptune (`review_status = 'rejected'`) et
celles écartées par une correction acceptée (`statut = 'ignoree'`).

Voici la requête, telle qu'elle s'exécute ([server/resultat.js](server/resultat.js)) :

```sql
SELECT sp.name || ' (' || sp.city || ')'              AS spot,
       ROUND(AVG(score_pollution(s.pollution_level)), 1)::float AS indice,
       COUNT(*)::int                                     AS nb_sessions,
       SUM(score_pollution(s.pollution_level))::int      AS somme
FROM surf_sessions s
JOIN spots sp ON sp.id = s.spot_id
WHERE s.statut <> 'ignoree'
  AND s.review_status <> 'rejected'
  AND NOT (s.id = ANY($1::uuid[]))      -- les sessions à écarter (vide pour le résultat réel)
GROUP BY sp.id, sp.name, sp.city
ORDER BY indice DESC, spot
```

### 5.2 Une seule formule pour le résultat affiché et le résultat corrigé

C'est le point qui garantit la justesse de l'effet montré. Il n'y a **qu'une** fonction de calcul
(`calculerClassement`) et **qu'une** définition du score (la fonction SQL `score_pollution`).

- Le résultat affiché : `calculerClassement(db, [])`.
- Le résultat corrigé : `calculerClassement(db, [sessions en cause])`.

Le chiffre « après » ne peut donc pas être calculé autrement que le chiffre « avant ». Un test automatique le
vérifie (voir [11](#11-tests-et-vérifications)).

### 5.3 Les règles de contrôle

Les règles portent sur les **vraies colonnes de Neptune**. Leurs limites sont celles que Neptune applique déjà
à la saisie (entité `SurfSession` : durée de 1 à 720 minutes, niveau « aucune » sans type). Le contrôle
retrouve donc ce qui a contourné cette validation : un import, une écriture directe en base, un bug.

| Règle | Gravité | Ce qu'elle cherche | Ce qu'elle propose |
|---|---|---|---|
| **Doublon** | certaine | Même surfeur, spot, début, fin, niveau et types (formulaire envoyé deux fois). La plus ancienne est l'originale. | Écarter la copie |
| **Donnée manquante** | certaine | Un niveau de pollution signalé sans aucun type | Écarter la session |
| **Valeur impossible** | certaine | Durée hors de 1 à 720 min ; début dans le futur ; durée différente de fin − début ; niveau « aucune » avec des types | Écarter la session |
| **Doublon probable** | suspecte | Même surfeur, même spot, débuts à moins de 10 minutes (hors doublons exacts) | Rien : « laisser à vérifier » seulement |

Chaque règle est une requête SQL paramétrée, générée depuis [server/detective.config.js](server/detective.config.js),
et affichée telle qu'elle s'exécute. Par exemple, le doublon :

```sql
SELECT (ARRAY_AGG(id ORDER BY created_at, id))[1] AS original,
       ARRAY_AGG(id ORDER BY created_at, id) AS ids
FROM detective_sessions
WHERE statut <> 'ignoree'
GROUP BY user_id, spot_id, started_at, ended_at, pollution_level, pollution_types
HAVING COUNT(*) > 1
```

### 5.4 Un cas rejoué n'est jamais enregistré

L'énoncé demande de **rejouer** une incohérence, pas de salir les données de Neptune. Nous avons donc choisi
qu'un cas rejoué n'existe que le temps d'un calcul :

1. le navigateur garde seulement la « recette » du cas (par exemple « doublon de la session #00000013 ») ;
2. à chaque contrôle, le serveur ouvre une transaction, y insère le cas, lance la vraie requête et les vraies
   règles ;
3. puis il **annule tout** (`ROLLBACK`). La base garde ses sessions (27 sur Neptune), quoi qu'il arrive.

Le serveur ne fait pas confiance à la recette envoyée par le navigateur : il la revérifie entièrement (format
des identifiants, type de cas, 30 cas au plus, mode démo actif), et refuse le reste (400, ou 404 hors mode
démo).

La **décision** prise sur un cas rejoué est, elle, enregistrée et signée, car l'énoncé demande que le choix et
le motif restent consultables. Elle est marquée « cas rejoué » et n'est jamais appliquée aux données réelles.

### 5.5 Les décisions et l'historique signé

À chaque décision, le serveur :

1. vérifie le nom (60 caractères au plus) et le motif (500 au plus) ;
2. prend un verrou (`pg_advisory_xact_lock`) : deux clics simultanés donnent une seule décision ;
3. **relance le contrôle** pour vérifier que l'anomalie existe toujours (sinon : 409, « déjà traitée ») ;
4. refuse d'« accepter » un simple soupçon (400) ;
5. écrit la décision, signée.

La signature est un **HMAC-SHA256** calculé avec `JOURNAL_SECRET`, une clé qui n'est que dans le `.env` du
serveur, jamais dans la base ni dans git. Chaque décision contient :

- un numéro de séquence unique (1, 2, 3…) ;
- la signature de la décision précédente : les décisions forment une **chaîne** ;
- l'**empreinte SHA-256 des données** au moment de la décision (la liste des sessions et de leurs scores).

**Vérifier l'historique** recalcule toute la chaîne. Une modification, une suppression ou une insertion faite
directement dans la base casse la chaîne à l'endroit exact où elle a eu lieu.

Nous sommes honnêtes sur la limite : la falsification est **détectée, pas empêchée**. Quelqu'un qui possède
à la fois la clé du serveur et l'accès à la base pourrait tout recalculer.

### 5.6 La carte

- Une vraie carte, avec [Leaflet](https://leafletjs.com) et le fond [OpenStreetMap](https://www.openstreetmap.org),
  atténué pour que les cercles ressortent (assombri en mode sombre).
- Les valeurs viennent du même code que la liste ([affichage.js](client/src/components/affichage.js)) : la carte
  et la liste ne peuvent pas se contredire.
- Zoom avec les boutons + / −, le double-clic, ou la molette après un clic sur la carte (la molette ne bloque
  pas le défilement de la page). Raccourcis **Tous les spots** et **Côte basque**.
- Les cercles trop proches sont écartés et reliés à leur vraie position par un trait ; les étiquettes ne se
  chevauchent jamais (sans place, la bulle de survol les remplace).
- **Sans connexion**, un fond de secours intégré (côtes simplifiées) remplace les tuiles, avec un message. Les
  cercles, les valeurs et toutes les fonctions restent justes : la démo ne dépend pas du réseau de la salle.

---

## 6. Intégration au projet national Neptune

L'intégration se fait à trois niveaux :

1. **L'écran.** Notre application s'affiche **telle quelle** dans la page « Indice pollution » du site Neptune
   (menu principal), dans un cadre (`<iframe>`). Rien n'est redessiné : ce sont les mêmes écrans, les mêmes
   outils de démo, aux couleurs du site.
2. **Les données.** L'application lit **la base PostgreSQL de Neptune** : ses tables `spots`, `users` et
   `surf_sessions`, telles qu'elles sont. Le classement affiché est identique à celui de l'API de Neptune.
3. **Les décisions.** Un déclencheur garde notre statut et celui de Neptune **synchronisés dans les deux sens**
   (voir [8](#8-base-de-données)) : une session écartée ici est exclue pour Neptune, et inversement.

Côté Neptune, le travail est sur une branche locale `feature/020-data-detective` dans chacun des deux dépôts
(`neptune-be`, `neptune-fe`). Rien n'a été poussé sur leur GitHub : c'est à l'équipe de l'ouvrir en
*pull request*.

### 6.1 Ce que voit un utilisateur de Neptune

| Où dans Neptune | Ce qui apparaît |
|---|---|
| **Page « Indice pollution »** (menu) | Notre application complète : classement, carte, **Vérifier ce résultat** (Preuve, Anomalies, Avant / après, Historique signé), outils de démo (**Rejouer une anomalie**, **Essayez vous-même**, **Réinitialiser**) |
| **Fiche d'un spot** et aperçu sur la carte | L'**indice de pollution** du spot (calculé par l'API de Neptune avec la même formule) et le lien **« Peut-on faire confiance à ce résultat ? »**, qui ouvre la page « Indice pollution » |

![La page « Indice pollution » de Neptune, avec notre application intégrée](docs/captures/17-neptune-indice.png)

![Un doublon rejoué dans Neptune : anomalie, explication et avant / après](docs/captures/18-neptune-anomalie.png)

![La fiche spot de Neptune avec son indice et la question](docs/captures/16-neptune-fiche-spot.png)

L'adresse de l'application intégrée se règle dans `neptune-fe` avec `VITE_DATA_DETECTIVE_URL` (par défaut
`http://localhost:5173`).

### 6.2 Ce qui a été ajouté au backend (`neptune-be`)

Ces points d'accès donnent à Neptune son propre indice (fiche spot) et le statut `quality_status` que notre
application synchronise. Ils restent disponibles pour une future interface native.

| Point d'accès | Rôle |
|---|---|
| `GET /v1/data-detective/pollution-index` | Le résultat affiché : le classement des spots (public) |
| `POST /v1/data-detective/checks` | Le contrôle : 4 règles, preuve, avant / après ; cas rejoués **en mémoire** (jamais enregistrés) |
| `POST /v1/data-detective/decisions` | La décision (modérateurs) : accepter ou laisser à vérifier, avec un motif |
| `GET /v1/data-detective/decisions` | L'historique et la vérification de la chaîne de signatures |

- **Une seule formule**, en code pur et testé (`src/domain/services/pollutionIndex.ts`), pour le classement
  affiché, l'avant / après du contrôle et celui de la décision.
- **Les mêmes règles** que notre module (doublon, valeur manquante, valeur impossible : certaines ; doublon
  probable : soupçon).
- **Les cas rejoués ne touchent jamais la base** : ils sont ajoutés à une copie des données, le temps d'une
  requête. Une décision sur un cas rejoué est enregistrée (marquée « cas rejoué ») sans modifier aucune donnée.
- **Une décision n'est prise qu'une fois** : le serveur redétecte l'anomalie, prend un verrou, et ne change le
  statut que si la session est encore « comptée ». Trois décisions envoyées en même temps : une acceptée, deux
  refusées (409).
- **Historique signé** (HMAC-SHA256, clé `DATA_DECISION_SECRET` connue du serveur seulement), avec l'empreinte
  des données. Une ligne modifiée directement dans la base est détectée et montrée.
- **Migration Prisma additive** (`20261204120000_data_quality`) : une colonne `quality_status` sur
  `surf_sessions` (valeur par défaut `included`) et une table `data_quality_decisions`. Rien n'est supprimé ni
  renommé. Une session n'est jamais effacée : elle change de statut.
- **Vie privée** : les surfeurs apparaissent sous un pseudonyme (S1, S2…), les auteurs des décisions par leur
  nom affiché seulement.
- Documentation OpenAPI, page `docs/features/data-detective.md`, ligne de CHANGELOG, et un script de démo
  `npm run db:seed-data-detective` (données valides seulement ; `-- --reset` efface les décisions de démo).

À noter : l'API de Neptune refuse déjà à la saisie les valeurs manquantes ou impossibles. Le contrôle protège
donc surtout contre les **doublons**, que l'API ne peut pas bloquer, et contre les données arrivées par un autre
chemin (import, SQL direct, ancienne version). C'est pour cela que la démo rejoue ces cas au lieu de les écrire.

### 6.3 Vérifié

| Dépôt | Vérification complète de l'équipe (`npm run verify`) |
|---|---|
| `neptune-be` | lint, règles de l'équipe, docs, typage, **106 tests** : tout passe |
| `neptune-fe` | lint (ESLint, oxlint, stylelint), règles, docs, typage, **169 tests**, build : tout passe |

Parcours vérifié en vrai, dans un navigateur, sur la base de développement de Neptune (`neptune_dev`) : la page
« Indice pollution » affiche notre application, son classement est identique à celui de l'API de Neptune, le
contrôle se lance, un doublon rejoué est détecté sans rien écrire dans la base (27 sessions avant et après),
aucune erreur dans la console. La synchronisation des statuts a été testée dans les deux sens.

### 6.4 Lancer Neptune avec l'intégration (en local)

```bash
# Backend (neptune-be, branche feature/020-data-detective) : .env avec DATABASE_URL et JWT_ACCESS_SECRET
npm ci && npm run db:deploy && npm run db:seed-spots && npm run db:seed-dev && npm run db:seed-data-detective
npm run dev                      # http://localhost:4000
# Frontend (neptune-fe, même branche)
npm ci && npm run dev            # http://localhost:3000 -> menu « Indice pollution »
# Notre application (ce dépôt), branchée sur la même base : voir 3, étape 1, option A
cd server && npm run dev         # API, http://localhost:3001
cd client && npm run dev         # écran, http://localhost:5173 (affiché dans Neptune)
```

La page « Indice pollution » est publique. Connexion à Neptune (pour les autres pages) : `moderator@neptune.local`,
mot de passe `neptune-dev-password` (comptes de développement de Neptune, jamais utilisés en production).

> **Déploiement Docker de Neptune.** Sa configuration nginx (`docker/nginx/security-headers.conf`) interdit
> aujourd'hui tout cadre (`default-src 'self'`). Pour afficher l'application dans ce déploiement, l'équipe doit
> y ajouter l'adresse de l'application dans `frame-src` (par exemple `frame-src 'self' https://…`).

### 6.5 Et la base de démonstration autonome ?

Pour rejouer la démo sans Neptune, `db/setup.sql` crée une base `pollution` avec une **copie exacte** du
schéma de Neptune : mêmes tables, mêmes règles, même formule. L'application fonctionne de la même façon sur
les deux bases. Ce que nous avons repris de Neptune :

| Ce que nous avons repris de Neptune | D'où |
|---|---|
| Les tables `users`, `spots`, `surf_sessions` et leurs types (enums), index et clés étrangères, **à l'identique** | Les migrations Prisma (`prisma/migrations/*/migration.sql`) |
| Les 42 spots officiels, au statut `pending` | `prisma/seed-data/spots.json` et `scripts/seedSpots.ts` |
| Les limites de validation d'une session (durée 1 à 720 min, niveau « aucune » sans type) | L'entité `src/domain/entities/SurfSession.ts` |
| Le rôle de modération (`review_status`) : les sessions rejetées ne comptent pas | Le schéma de `surf_sessions` |

Ses ajouts sont aussi **uniquement additifs** ([db/migration-detective.sql](db/migration-detective.sql)).

## 7. Architecture du code

Une application (le résultat) et un **module indépendant** qui s'y branche. Le module ne connaît pas Neptune :
tout ce qui est propre à Neptune est dans un seul fichier de configuration.

```
nuitinfo/
├── db/                          scripts SQL (section 8)
├── api/index.js                 point d'entrée Vercel : sert server/app.js (voir vercel.json)
├── server/                      API : Node.js + Express 5
│   ├── app.js                   le résultat + une ligne pour brancher le module
│   ├── index.js                 démarrage en local (port 3001)
│   ├── scripts/deployer-en-ligne.mjs  remplit une base hébergée (section 3, « Mettre en ligne »)
│   ├── resultat.js              LA fonction de calcul (résultat affiché ET corrigé)
│   ├── detective.config.js      tout ce qui est propre à Neptune : le seul fichier à adapter
│   ├── detective/               le module, indépendant de l'application
│   │   ├── index.js             routes : contrôle, décisions, historique, démo
│   │   ├── regles.js            les règles → SQL paramétré
│   │   ├── journal.js           historique signé (HMAC-SHA256) et empreinte des données
│   │   └── sql.js               validation des noms de colonnes
│   └── test/detective.test.js   5 tests automatiques
├── client/                      interface : React 19 + Vite
│   └── src/
│       ├── App.jsx              la page
│       ├── components/          l'application : en-tête, classement, carte
│       │   └── affichage.js     les valeurs montrées, partagées par la liste et la carte
│       └── detective/           le module côté interface : bouton, panneau, onglets, badge, démo
└── docs/captures/               les captures d'écran de ce README
```

Brancher le module sur une application Express tient en une ligne :

```js
app.use('/api/detective', creerDetective({ pool, config: configDetective }));
```

Côté interface : le hook `useDetective()`, le composant `BoutonConfiance` à côté du résultat, et
`PanneauDetective`.

---

## 8. Base de données

`db/setup.sql` recrée la base `pollution` et exécute, dans l'ordre :

| # | Fichier | Contenu |
|---|---|---|
| 1 | [neptune-schema.sql](db/neptune-schema.sql) | Les tables de Neptune, **copie exacte** de leurs migrations |
| 2 | [resultat-indice.sql](db/resultat-indice.sql) | `score_pollution(niveau)` : la seule définition du score |
| 3 | [migration-detective.sql](db/migration-detective.sql) | Les ajouts du module, additifs |
| 4 | [neptune-seed.sql](db/neptune-seed.sql) | 42 spots, 4 surfeurs fictifs, 18 sessions correctes |

Un dernier script ne sert qu'à la démo : [demo-falsifier.sql](db/demo-falsifier.sql) modifie à la main une
décision dans la base, pour montrer que l'historique le détecte.

| Ajout du module | Rôle |
|---|---|
| `surf_sessions.statut` | `valide` (par défaut), `ignoree` (correction acceptée), `a_verifier` (laissée à vérifier) |
| `surf_sessions.origine` | `reelle` (par défaut) ; `simulation` n'existe que dans la transaction annulée d'un cas rejoué |
| Vue `detective_sessions` | Ce que lit le contrôle : spot, surfeur, score, heure locale, niveau et types en clair |
| Table `detective_decisions` | L'historique : décision, motif, auteur, avant / après, référence, `simulation`, signatures, empreinte |
| Déclencheur `detective_sync_statut` | Seulement si la colonne `quality_status` de Neptune existe : garde `statut` et `quality_status` alignés |

**Synchronisation avec Neptune.** Sur la base de Neptune, le déclencheur traduit chaque changement de statut,
dans les deux sens, au moment de l'écriture :

| Notre `statut` | `quality_status` de Neptune | Sens |
|---|---|---|
| `valide` | `included` | La session compte dans l'indice |
| `ignoree` | `excluded` | Correction acceptée : la session ne compte plus |
| `a_verifier` | `to_review` | Laissée à vérifier par un humain |

À l'installation, notre statut est d'abord aligné sur celui de Neptune. Sur la base de démonstration, qui n'a
pas `quality_status`, le déclencheur n'est pas créé.

**Avertissement Prisma.** Ces ajouts ne sont pas dans le `schema.prisma` de Neptune : ne jamais lancer
`prisma migrate dev` sur une base qui les contient (Prisma proposerait de la réinitialiser). Utiliser
`npm run db:deploy`. Voir [3, étape 1](#3-démarrer-le-projet).

---

## 9. API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/classement` | Le résultat affiché |
| GET | `/api/spots` | Les 42 spots et leurs coordonnées (carte) |
| GET | `/api/detective/controle` | Le contrôle : preuve, anomalies, avant / après. Ne modifie rien. |
| POST | `/api/detective/controle` | Pareil, avec des cas rejoués (annulés après le calcul) |
| POST | `/api/detective/decisions` | Enregistre une décision : `acceptee` ou `a_verifier`, nom et motif obligatoires |
| GET | `/api/detective/journal` | L'historique |
| GET | `/api/detective/journal/verifier` | Recalcule la chaîne de signatures |
| GET | `/api/detective/corrections` | Les corrections acceptées (badge « corrigé ») |

Routes de démo, disponibles seulement avec `DEMO_MODE=true` (sinon 404) : `GET /demo`,
`POST /demo/injecter` (rejouer un cas), `POST /demo/ajouter` (essai libre), `POST /demo/reinitialiser`.

Codes d'erreur : **400** demande invalide, **404** mode démo désactivé, **409** anomalie déjà traitée.

---

## 10. Configuration

### `server/.env` (jamais commité ; modèle dans `.env.example`)

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Adresse complète d'une base hébergée (avec SSL) ; si elle est définie, elle remplace les variables `PG*` |
| `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | Connexion à PostgreSQL : la base de Neptune (`neptune_dev` en local) ou la base de démonstration `pollution` |
| `PORT` | Port de l'API (3001) |
| `JOURNAL_SECRET` | La clé qui signe l'historique |
| `DEMO_MODE` | `true` pour les outils de démo, jamais en production |

### `server/detective.config.js`

Le seul fichier à changer pour contrôler un autre résultat ou une autre table : la table lue, la table écrite,
le regroupement et la valeur, les règles (clés du doublon, colonnes obligatoires, bornes, dates futures,
incohérences, tolérance du doublon probable), les libellés, les **limites du contrôle** affichées, et la façon
de rejouer chaque anomalie en démo.

Les noms de colonnes sont validés, et toutes les valeurs passent en paramètres SQL.

---

## 11. Tests et vérifications

```powershell
cd server
npm test
```

Les tests tournent sur le schéma de Neptune, dans un schéma PostgreSQL à part (`detective_test`) : les données
de la démo ne sont jamais touchées.

| Test | Ce qu'il prouve |
|---|---|
| **formule** | L'indice affiché et l'indice corrigé sortent de la même fonction ; les sessions écartées et rejetées ne comptent pas ; la vue et le calcul sont cohérents |
| **règles** | Les 4 règles trouvent leurs cas ; les sessions normales sont épargnées |
| **mode démo** | Les routes de démo n'existent pas sans `DEMO_MODE=true` |
| **cas rejoué** | Jamais enregistré (la base garde ses sessions), détecté par les vraies règles, décision tracée ; un scénario forgé est refusé |
| **chaîne** | Un historique valide est intact ; une modification directe en base est détectée ; un double clic donne une seule décision |

En plus des tests, nous avons rejoué toute la démo dans un navigateur automatisé, sur grand écran (1440 px) et
sur téléphone (400 px) : vérification, survol, cas rejoués, aperçu, décision, historique, falsification,
essais libres, mystère, carte. Aucune erreur dans la console. Les captures de ce README viennent de ce
parcours.

---

## 12. Ce que le contrôle ne fait pas

Un outil qui parle de confiance doit dire ses propres limites. L'application les affiche dans le bloc
**Limites du contrôle** :

- Un niveau plausible mais faux (« faible » au lieu de « modérée ») passe toutes les règles.
- Un surfeur qui sous-estime ou exagère toujours la pollution n'est pas détecté.
- Une session jamais enregistrée n'est pas détectée.
- Le niveau signalé est un ressenti : le contrôle vérifie la cohérence des données, pas la vérité.
- Le contrôle propose ; c'est l'humain qui décide.

C'est pour cela que l'application n'écrit jamais « ce résultat est fiable », mais « aucune anomalie détectée
(4 règles) ».

---

## 13. La démo en 2 minutes

Avant de commencer : **Réinitialiser** (barre d’outils en haut de la page). L'état de départ est toujours le même.

| # | Durée | Action | Ce qu'on montre |
|---|---|---|---|
| 1 | 10 s | La page | Le classement et la carte. Survoler un cercle : sa ligne s'allume. |
| 2 | 10 s | **Vérifier ce résultat** | Un vrai soupçon dans la base de Neptune (Grande Plage, 2 sessions à 5 min d'écart), et les limites. |
| 3 | 20 s | Onglet **Preuve** | `(3 + 2 + 3 + 2 + 2) = 12 ÷ 5 = 2,4`. Survoler le premier 3 : sa session s'allume. |
| 4 | 15 s | **Un doublon → Rejouer une anomalie** | Grande Plage passe de 2,0 à 2,1 ; anneau pointillé sur la carte ; « rien n'est enregistré ». |
| 5 | 20 s | **Anomalies**, puis **Aperçu corrigé** | « Pourquoi le chiffre change ? » ; les lignes et les cercles bougent. |
| 6 | 15 s | Nom + « Formulaire envoyé deux fois » → **Accepter la correction** | La décision est signée. |
| 7 | 10 s | **Historique** | Auteur, règle, avant → après, motif, empreinte. |
| 8 | 20 s | `psql -U postgres -d neptune_dev -f db/demo-falsifier.sql`, puis **Vérifier l'historique** | « Chaîne rompue à la décision n°1 ». |

Si le jury veut un autre cas : **Essayez vous-même**. S'il veut jouer : **Mystère : trouvez l'erreur**.

Pour repartir de zéro : **Réinitialiser** (ou, sur la base de démonstration, `psql -U postgres -f db/setup.sql`).

---

## 14. Questions que le jury pourrait poser

**C'est vraiment la base de Neptune ?**
Oui. L'application lit directement la base PostgreSQL de Neptune : ses spots, ses surfeurs et ses sessions,
dans leurs tables d'origine. Le classement affiché est identique à celui que calcule l'API de Neptune. Nos
ajouts sont tous additifs, et le statut de chaque session est synchronisé avec le `quality_status` de Neptune.
(La base de démonstration autonome, elle, est une copie exacte du schéma de Neptune.)

**C'est vraiment intégré dans Neptune ?**
Oui. L'application s'affiche dans la page « Indice pollution » du site Neptune et utilise sa base. Côté Neptune,
le code est dans `neptune-be` et `neptune-fe`, sur une branche `feature/020-data-detective`, avec une migration
Prisma additive et leur vérification complète au vert (106 et 169 tests). Rien n'a été poussé sur leurs dépôts :
c'est à l'équipe d'ouvrir la *pull request*.

**Vous avez mis de fausses données dans la base pour la démo ?**
Non. Un cas rejoué n'existe que dans une transaction annulée. La base garde ses sessions (27 sur la base de
Neptune, 18 sur la base de démonstration) ; seules les décisions humaines sont enregistrées.

**Pourquoi ces règles ?**
Ce sont les trois problèmes cités par l'énoncé : donnée manquante, incohérente, en double. Leurs limites sont
celles que Neptune applique déjà à la saisie. Le doublon probable n'est qu'un soupçon : il ne corrige rien.

**Comment être sûr que le chiffre corrigé est juste ?**
Il est calculé par la même fonction et la même requête que le chiffre affiché, seule la liste des sessions
écartées change. Un test le vérifie.

**On peut falsifier votre historique ?**
On peut modifier la base, mais pas refaire les signatures sans la clé du serveur : la falsification est
détectée (démo, étape 8). Détectée, pas empêchée.

**« Aucune anomalie », ça veut dire que les données sont justes ?**
Non, et l'application le dit : voir les limites du contrôle. Le niveau signalé reste un ressenti.

**Et si la valeur est légitime ?**
C'est le rôle de « Laisser à vérifier » : rien n'est modifié, la décision et le motif sont tracés.

**Le cercle sur la carte, c'est la zone polluée ?**
Non, c'est l'indice du spot, et la légende le dit. Nous n'avons pas de données de surface.

**Pourquoi pas d'IA ?**
Un outil qui juge la confiance doit être prévisible : chaque anomalie vient d'une règle écrite, visible et
testée.

**Ça marche pour un autre résultat ?**
Oui : le module est configurable ([detective.config.js](server/detective.config.js)) et s'applique à
n'importe quelle table ou vue.

---

## 15. Choix techniques et crédits

| Choix | Pourquoi |
|---|---|
| PostgreSQL 17 | La base de Neptune ; les règles sont du SQL lisible et exécuté tel quel |
| Node.js + Express 5 | Une API simple ; le module se branche en une ligne |
| React 19 + Vite | Une interface rapide à développer et à faire tourner |
| Leaflet 1.9 | Une vraie carte, légère (une seule dépendance ajoutée à l'interface) |
| Pas d'IA, pas d'authentification ajoutée, pas d'export | Rester sur ce que demande le défi : un résultat, un contrôle, une décision tracée |

**Crédits**

- Données et schéma : le projet national **Neptune** (Nuit de l'Info 2026).
- Fond de carte : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), données sous
  licence ODbL.
- Carte : [Leaflet](https://leafletjs.com) (licence BSD-2).

*Réalisé pendant la Nuit de l'Info 2026, défi « Data Detective : peut-on faire confiance à ce résultat ? »
de BGH Experts & Conseils.*
