# Data Detective : checklist du jury et état réel (4 décembre 2026)

Comparaison entre l'énoncé officiel du défi BGH, ce qui est fait dans `C:\dev\nuitinfo`,
et le projet national **Neptune** (`neptune-be` et `neptune-fe`, partis de la branche `dev`).
L'intégration est sur une branche locale `feature/020-data-detective` dans chacun des deux dépôts
(**rien n'est poussé** : l'équipe ouvre la *pull request*).

Légende : ✅ fait et vérifié · ⚠️ partiel · ❌ pas fait

---

## 1. Ce que l'énoncé exige

| # | Exigence de l'énoncé | État | Où / preuve |
|---|---|---|---|
| E1 | Intégrer le contrôle **à l'application du sujet national** | ✅ | **Dans Neptune** : notre application s'affiche telle quelle dans la page « Indice pollution » du site (`neptune-fe`), lit **la base de Neptune**, et son statut est synchronisé avec le `quality_status` de Neptune (déclencheur). Backend `neptune-be` : indice, contrôle, décisions, migration additive, OpenAPI, tests. Voir §4. |
| E2 | Choisir un **résultat déjà affiché** | ✅ | **Indice de pollution des spots**, calculé sur `surf_sessions`, désormais affiché par Neptune sur chaque fiche spot, dans l'aperçu de la carte et dans un classement ; le lien « Peut-on faire confiance à ce résultat ? » est à côté de chaque indice. |
| E3 | Expliquer d'où vient le résultat : **données sources ou règle de calcul** | ✅ | Onglet **Preuve** : règle en clair, calcul pas à pas `(3 + 2 + 3 + 2 + 2) = 12 ÷ 5 = 2,4` (Les Cavaliers, base de Neptune), requête SQL réellement exécutée, sessions sources, survol d'un nombre → session source allumée. |
| E4 | Montrer ce qui change si une donnée est **manquante, incohérente ou en double** | ✅ | 3 règles certaines sur les vraies colonnes (doublon, types manquants, date/durée impossible) + 1 soupçon (doublon probable). |
| E5 | **Rejouer** un cas d'incohérence | ✅ | Mode démo, **sans rien enregistrer dans la base** (transaction annulée) : Rejouer (doublon / manquante / impossible / mystère) et **Essayez vous-même** (spot, début, durée, niveau, types). |
| E6 | **Comparer** résultat initial et résultat estimé après correction | ✅ | Carte d'anomalie (actuel → corrigé, rang, nb de sessions), onglet **Avant / après**, **Aperçu corrigé** animé, « Pourquoi le chiffre change ? ». |
| E7 | **Accepter** la correction ou **laisser à vérifier** | ✅ | Deux boutons par anomalie. Un soupçon n'a que « Laisser à vérifier ». |
| E8 | Le **choix et le motif restent consultables** | ✅ | Nom + motif obligatoires (vérifiés côté serveur), onglet **Historique**, badge « corrigé (décision n°X) ». |
| E9 | « Un seul résultat et un seul contrôle suffisent » | ✅ | Un résultat (l'indice des spots), un bouton « Vérifier ce résultat ». |
| E10 | Technologies libres, **IA facultative** | ✅ | Aucune IA : règles SQL explicites, prévisibles. |

## 2. Les 4 critères de notation

| Critère du jury | État | Commentaire |
|---|---|---|
| **Intégration au projet national** | ✅ | Application affichée dans Neptune et branchée sur sa base ; code dans les dépôts Neptune, dans leur architecture et leurs règles ; `npm run verify` de l'équipe au vert (backend 106 tests, frontend 169 tests + build). Parcours vérifié dans le navigateur sur les vrais serveurs (§4). |
| **Clarté de la preuve** | ✅ | Règle, calcul, requête exécutée, sessions sources, phrase « pourquoi », lien calcul ↔ données, limites affichées. |
| **Justesse de l'effet montré** | ✅ | Une seule fonction de calcul (`resultat.js`) et une seule définition du score (`score_pollution`) pour l'affiché ET le corrigé. Prouvé par test automatique. |
| **Décision utilisateur et traçabilité** | ✅ | Historique signé HMAC-SHA256, numéro de séquence unique, empreinte des données, falsification détectée, décisions simultanées sans fourche. |

## 3. Ce qui a été intégré de Neptune (fait)

- **Schéma** : `db/neptune-schema.sql` = DDL de leurs migrations Prisma `init`, `neptune_auth_core`, `spots`,
  `surf_sessions` dans leur état final (UUID, enums, index, clés étrangères). Seules les 3 tables utiles sont
  reprises (pas les jetons, prévisions, audits d'export).
- **Données** : les 42 spots de `prisma/seed-data/spots.json` (statut `pending` comme `scripts/seedSpots.ts`),
  4 surfeurs fictifs, 18 sessions correctes et cohérentes avec la validation de l'entité `SurfSession`.
- **Résultat** : indice de pollution d'un spot = moyenne de `score_pollution(pollution_level)`
  (none 0, low 1, moderate 2, high 3), hors `review_status = 'rejected'` et hors sessions écartées.
- **Ajouts du module, additifs** : `surf_sessions.statut`, `surf_sessions.origine`, vue `detective_sessions`,
  table `detective_decisions` (`mesure_id` UUID → `surf_sessions.id`).
- **Règles** : doublon (`user_id, spot_id, started_at, ended_at, pollution_level, pollution_types`), donnée
  manquante (niveau signalé sans type), valeur impossible (durée hors 1–720, début futur, durée ≠ fin − début,
  « aucune » avec des types), doublon probable (même surfeur et spot, débuts à moins de 10 min).
- **Vérifié** : `npm test` 5/5 sur ce schéma (dont « un cas rejoué n’est jamais enregistré ») ; parcours complet de démo dans le navigateur (vérifier, survol,
  injecter, aperçu, décision, historique, essais libres, mystère, réinitialiser) sans erreur console, en
  1440 px et 400 px ; build client OK ; état propre identique après « Réinitialiser ».

## 4. Ce qui a été fait dans Neptune

Neptune est en **TypeScript strict, Clean Architecture, Prisma, OpenAPI, Jest / Vitest**. Le module a été
**porté** dans ce cadre (mêmes règles, même formule), sans contourner aucune de leurs règles (ESLint de
frontières, politique de code, tokens CSS, i18n fr / en).

**Backend `neptune-be`** (commits `67ad389`, `bce7926`)

1. **Migration Prisma additive** `20261204120000_data_quality` : colonne `surf_sessions.quality_status`
   (`included` par défaut) et table `data_quality_decisions`. Rien de supprimé ni renommé.
2. **Domaine pur et testé** : `computePollutionIndex` (une seule formule pour l'affiché, l'avant / après du
   contrôle et celui de la décision), règles de contrôle, chaîne de décisions signée.
3. **Use cases** : indice, contrôle (cas rejoués **en mémoire**, jamais écrits), décision, historique.
4. **Routes** : `GET /v1/data-detective/pollution-index` (public), `POST /checks` (connecté),
   `POST /decisions` et `GET /decisions` (décision réservée aux `moderator` / `super_admin`).
5. **Sûreté** : anomalie redétectée par le serveur, un soupçon ne peut pas être accepté (422), verrou et
   changement de statut conditionnel (décisions simultanées : 201, 409, 409), signatures HMAC-SHA256 avec
   `DATA_DECISION_SECRET` (obligatoire en production, jamais dans la base ni dans git).
6. OpenAPI, `docs/features/data-detective.md`, CHANGELOG, script de démo `npm run db:seed-data-detective`.

**Interface `neptune-fe`** (commits `761417b`, `c4efb0e`)

1. **Page « Indice pollution »** (menu) : notre application complète, **telle quelle**, dans un cadre
   (`VITE_DATA_DETECTIVE_URL`, par défaut `http://localhost:5173`) : classement, carte, Preuve, Anomalies,
   Avant / après, Historique signé, Rejouer une anomalie, Essayez vous-même, Réinitialiser.
2. **Carte d'indice** (valeur, niveau, rang) sur la **fiche spot** et dans l'**aperçu de la carte**, avec le
   lien « Peut-on faire confiance à ce résultat ? » vers cette page.
3. Textes en français et en anglais, tests Vitest.

**Base de données** : notre application lit la base de Neptune (`neptune_dev` en local). Ses ajouts
(`db/resultat-indice.sql`, `db/migration-detective.sql`) sont additifs ; un déclencheur synchronise
`statut` ↔ `quality_status` dans les deux sens (`valide`↔`included`, `ignoree`↔`excluded`,
`a_verifier`↔`to_review`). Classement identique à celui de l'API de Neptune.

**Vérifié en vrai** sur une base séparée `neptune_dev` : connexion modérateur, contrôle, rejeu, refus d'un
soupçon (422), décision, historique, falsification détectée puis restaurée, décisions simultanées ; parcours
navigateur sans erreur console. Captures : `docs/captures/16` à `18`.

## 5. Conformité à ce qu'on s'était fixé (brief de l'équipe + nos règles)

| Règle | État |
|---|---|
| Pas d'IA, pas de Node-RED, pas d'authentification ajoutée, pas d'export PDF/CSV | ✅ |
| SQL paramétré uniquement, noms de colonnes validés (`sql.js`) | ✅ |
| On ne supprime jamais une donnée (statut `ignoree` / `a_verifier`) | ✅ |
| Schéma de Neptune non modifié : ajouts seulement | ✅ |
| Vérifier ne modifie rien ; seule une décision écrit | ✅ |
| La requête affichée est celle qui s'exécute | ✅ |
| Formulation honnête (jamais « fiable »), limites du contrôle affichées | ✅ |
| Données de départ propres (18 sessions), anomalies injectées seulement en démo | ✅ |
| Outils de démo seulement avec `DEMO_MODE=true` | ✅ |
| `.env` jamais commité, `.env.example` sans valeur | ✅ |
| `npm test` passe (5 tests) ; démo rejouée sans erreur console | ✅ |
| Cas rejoués jamais enregistrés dans la base ; seules les décisions (choix + motif) le sont | ✅ |
| Carte des spots : mêmes valeurs que la liste, cercle = indice (pas une zone). Une dépendance ajoutée (Leaflet), choix validé ; fond OpenStreetMap, la carte reste utilisable sans connexion | ✅ |
| Interface en français | ✅ |
| Base de données du projet national : l'application lit la base de Neptune | ✅ |
| Application affichée dans Neptune + code dans ses dépôts (`neptune-be`, `neptune-fe`) | ✅ (§4) |

## 6. Ce qu'il faut de l'équipe pour finir

1. **Relire et pousser** les branches `feature/020-data-detective` (backend et frontend), puis ouvrir les
   *pull requests* vers `dev`. Le numéro `020` est provisoire : le remplacer par le vrai numéro de tâche.
2. **Définir `DATA_DECISION_SECRET`** (32 caractères ou plus) dans la configuration de production.
3. **Confirmer** que les sessions `rejected` par la modération sont exclues de l'indice (c'est le choix actuel).
4. **Base en ligne** : donner (en privé, jamais dans un message public) l'adresse de connexion de la base de
   Neptune en ligne et l'accord d'y ajouter nos objets ; y déployer d'abord les migrations de la branche
   (`npm run db:deploy`), puis nos deux fichiers SQL.
5. ⚠️ **Ne jamais lancer `prisma migrate dev`** sur cette base : nos ajouts ne sont pas dans `schema.prisma`,
   Prisma proposerait de la réinitialiser (perte des données). Utiliser `npm run db:deploy`.
6. **Docker / nginx** : ajouter l'adresse de l'application dans `frame-src` de
   `docker/nginx/security-headers.conf`, sinon le cadre de la page « Indice pollution » reste bloqué.
