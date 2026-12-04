# Data Detective : checklist du jury et état réel (4 décembre 2026)

Comparaison entre l'énoncé officiel du défi BGH, ce qui est fait dans `C:\dev\nuitinfo`,
et le projet national **Neptune** (`github.com/YoussefAchraf/neptune-be`, branche `dev`,
qui contient depuis le 3/12 au soir le travail de `feature/008-backend-003-008`).

Légende : ✅ fait et vérifié · ⚠️ partiel · ❌ pas fait

---

## 1. Ce que l'énoncé exige

| # | Exigence de l'énoncé | État | Où / preuve |
|---|---|---|---|
| E1 | Intégrer le contrôle **à l'application du sujet national** | ⚠️ | **Base de données : fait.** Le module tourne sur les tables de Neptune (`users`, `spots`, `surf_sessions`, DDL identique). **Reste** : le porter dans le dépôt Neptune (TypeScript / Prisma) et poser l'interface dans `rt-fe`. Voir §4. |
| E2 | Choisir un **résultat déjà affiché** | ⚠️ | Résultat : **indice de pollution des spots**, calculé sur `surf_sessions`. Neptune ne l'affiche pas encore : il faut l'ajouter à la fiche spot (`rt-fe`). |
| E3 | Expliquer d'où vient le résultat : **données sources ou règle de calcul** | ✅ | Onglet **Preuve** : règle en clair, calcul pas à pas `(3 + 2 + 1 + 0) = 6 ÷ 4 = 1,5`, requête SQL réellement exécutée, sessions sources, survol d'un nombre → session source allumée. |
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
| **Intégration au projet national** | ⚠️ | Données et schéma de Neptune : ✅. Code dans leur dépôt et bouton dans `rt-fe` : à faire (§4). |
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

## 4. Ce qu'il reste à faire dans Neptune (l'équipe)

Neptune est en **TypeScript strict, Clean Architecture, Prisma 7, OpenAPI d'abord, Jest**. Notre code est en
JavaScript avec `pg` : il faut le **porter**, la logique et le SQL restent les mêmes.

1. **Migration Prisma additive** : reprendre `db/resultat-indice.sql` et `db/migration-detective.sql`
   (fonction `score_pollution`, colonnes `statut` / `origine`, vue, table `detective_decisions`).
   Ajouter `statut` et `origine` au modèle `SurfSession` du `schema.prisma` + modèle `DetectiveDecision`.
2. **Use case `GetSpotPollutionIndex`** (une seule fonction, avec la liste des sessions à écarter) : c'est
   `server/resultat.js`. Route publique `GET /v1/spots/pollution-index` (ou sur la fiche spot).
3. **Use cases du module** : contrôle, décision, historique, vérification ; repository Prisma avec
   `$queryRaw` paramétré pour les règles (le SQL de `server/detective/regles.js`, généré depuis la config).
4. **Routes** `/v1/detective/...` (contrôle, décisions, journal, corrections), contrat OpenAPI, tests Jest
   (reprendre les 4 cas de `server/test/detective.test.js`). Décision réservée aux `moderator` /
   `super_admin` (leur rôle existe déjà dans `users.platform_role`).
5. **`JOURNAL_SECRET`** dans leur configuration (`src/config/env`), jamais dans la base ni dans git.
6. **Interface `rt-fe`** : afficher l'indice sur la fiche spot / un classement, et brancher les composants de
   `client/src/detective/` (bouton à côté du résultat, panneau, badge « corrigé »).
7. Les outils de démo restent derrière `DEMO_MODE=true` : jamais activés en production.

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
| Base de données du projet national | ✅ |
| Code dans le dépôt Neptune + bouton dans `rt-fe` | ❌ (§4) |

## 6. Ce qu'il faut de l'équipe pour finir

1. **Valider le résultat** : « indice de pollution d'un spot » (ou en proposer un autre).
2. **L'accès au dépôt frontend `rt-fe`** pour poser le bouton à côté de ce résultat.
3. **Confirmer** que les sessions `rejected` par la modération sont exclues de l'indice (c'est le choix actuel).
4. **Qui porte le module** en TypeScript dans `neptune-be` (branche à partir de `dev`).
