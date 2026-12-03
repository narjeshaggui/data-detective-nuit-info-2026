# Data Detective : checklist du jury et état réel (3 décembre 2026)

Comparaison entre l'énoncé officiel du défi BGH, ce qui est fait dans `C:\dev\nuitinfo`,
et le projet national **Neptune** (`github.com/YoussefAchraf/neptune-be`, branche la plus avancée :
`feature/008-backend-003-008`).

Légende : ✅ fait et vérifié · ⚠️ partiel · ❌ pas fait

---

## 1. Ce que l'énoncé exige

| # | Exigence de l'énoncé | État | Où / preuve |
|---|---|---|---|
| E1 | Intégrer le contrôle **à l'application du sujet national** | ❌ | Le module tourne dans une app de démo (« Observatoire des mers »), pas dans Neptune. Voir §3. |
| E2 | Choisir un **résultat déjà affiché** | ❌ | Neptune n'affiche encore **aucun** résultat calculé sur la pollution (voir §3). |
| E3 | Expliquer d'où vient le résultat : **données sources ou règle de calcul** | ✅ | Onglet **Preuve** : règle en clair, calcul pas à pas `(78 + 60 + 52 + 58) = 248 ÷ 4 = 62,0`, requête SQL réellement exécutée, tableau des données sources, survol d'un nombre → mesure source allumée. |
| E4 | Montrer ce qui change si une donnée est **manquante, incohérente ou en double** | ✅ | 3 règles certaines : doublon, donnée manquante, valeur impossible (+ 1 soupçon : doublon probable). |
| E5 | **Rejouer** un cas d'incohérence | ✅ | Mode démo : Injecter (doublon / manquante / impossible / mystère) et **Essayez vous-même** (saisie libre par le jury). |
| E6 | **Comparer** résultat initial et résultat estimé après correction | ✅ | Carte d'anomalie (actuel → corrigé, rang, nb de mesures), onglet **Avant / après**, interrupteur **Aperçu corrigé** animé, phrase « Pourquoi le chiffre change ? ». |
| E7 | **Accepter** la correction ou **laisser à vérifier** | ✅ | Deux boutons par anomalie. Un soupçon n'a que « Laisser à vérifier ». |
| E8 | Le **choix et le motif restent consultables** | ✅ | Nom + motif obligatoires (vérifiés côté serveur), onglet **Historique**, badge « corrigé (décision n°X) » sur le classement. |
| E9 | « Un seul résultat et un seul contrôle suffisent » | ✅ | Un résultat (le classement), un bouton « Vérifier ce résultat ». |
| E10 | Technologies libres, **IA facultative** | ✅ | Aucune IA : règles SQL explicites, prévisibles. |

## 2. Les 4 critères de notation

| Critère du jury | État | Commentaire |
|---|---|---|
| **Intégration au projet national** | ❌ **bloquant** | Tout le reste est prêt, mais le jury note d'abord ceci. C'est la priorité absolue (§4). |
| **Clarté de la preuve** | ✅ | Règle, calcul, requête exécutée, sources, phrase « pourquoi », lien calcul ↔ données, limites du contrôle affichées. |
| **Justesse de l'effet montré** | ✅ | Une seule fonction de calcul (`resultat.js`) pour l'affiché ET le corrigé ; le classement affiché exclut les mesures `ignoree`. Prouvé par test automatique. |
| **Décision utilisateur et traçabilité** | ✅ | Historique signé HMAC-SHA256, numéro de séquence unique, empreinte des données, falsification détectée (`demo-falsifier.sql`), décisions simultanées sans fourche. |

## 3. Ce qu'on a trouvé dans Neptune (le projet national)

- **Ce n'est pas un « classement des mers polluées »**. Neptune = spots de surf, prévisions, carnet de
  sessions et données anonymisées de qualité de l'eau.
- **Stack différente du module** : TypeScript strict, Clean Architecture (domain / use-cases / interface /
  infrastructure, vérifiée par lint), **Prisma 7** (pas de SQL brut), contrat OpenAPI d'abord, Jest,
  PostgreSQL 16. Notre module est en JavaScript avec `pg` : il faut le **porter**, pas le copier.
- **Backend seulement** : l'interface (`rt-fe`) est dans un autre dépôt. Il faut ce dépôt pour poser le
  bouton « à côté du résultat affiché ».
- **Les données de pollution existent** : table `surf_sessions`, une ligne par session, avec
  `spot_id`, `user_id`, `started_at`, `ended_at`, `duration_minutes`,
  `pollution_level` (`none` / `low` / `moderate` / `high`), `pollution_types`, `review_status`
  (`not_flagged` / `unreviewed` / `validated` / `rejected`). 42 spots dans `prisma/seed-data/spots.json`.
- **Aucun résultat agrégé n'est calculé ni affiché** aujourd'hui (pas de score, pas de classement, pas de
  moyenne de pollution). Les routes existantes : liste/détail de spots, prévisions, sessions de l'utilisateur,
  export CSV.
- Le travail le plus récent est sur `feature/008-backend-003-008`, pas encore dans `dev`.

## 4. Plan d'intégration proposé (à valider par l'équipe)

**Le résultat :** « indice de pollution d'un spot » = moyenne des niveaux signalés sur ses sessions
(`none` = 0, `low` = 1, `moderate` = 2, `high` = 3), affiché sur la fiche du spot et dans un classement
« spots les plus pollués ». C'est le même principe que notre classement : une moyenne par groupe.

**Les règles, adaptées aux vraies colonnes :**

| Règle | Gravité | Condition sur `surf_sessions` |
|---|---|---|
| Doublon | certaine | même `user_id`, `spot_id`, `started_at`, `pollution_level` (double envoi du formulaire) |
| Incohérente | certaine | `ended_at <= started_at`, `started_at` dans le futur, `duration_minutes` ≠ fin − début, `pollution_level = 'none'` avec des `pollution_types` |
| Manquante | certaine | session dont le spot n'a pas de coordonnées, ou champs obligatoires vides (imports directs en base) |
| Doublon probable | suspecte | même spot et même utilisateur, débuts à moins de 10 minutes |

**La décision :** colonne `detective_status` ajoutée à `surf_sessions` (migration Prisma **additive**) +
modèle `DetectiveDecision` (historique signé). Le calcul de l'indice exclut `ignoree` et, à décider avec
l'équipe, les sessions `review_status = 'rejected'` (modération déjà existante).

**Travail à faire dans Neptune :** use case `GetSpotPollutionIndex` (une seule fonction, avec la liste des
sessions à écarter), use cases du module (contrôle, décision, historique, vérification), repository Prisma
(`$queryRaw` paramétré pour les règles), contrôleur + routes `/v1/spots/:spotId/detective/...`, contrat
OpenAPI, tests Jest, puis les composants React dans `rt-fe`.

## 5. Conformité à ce qu'on s'était fixé (brief de l'équipe + nos règles)

| Règle | État |
|---|---|
| Pas d'IA, pas de Node-RED, pas d'authentification ajoutée, pas d'export PDF/CSV | ✅ |
| SQL paramétré uniquement, noms de colonnes validés (`sql.js`) | ✅ |
| On ne supprime jamais une donnée (statut `ignoree` / `a_verifier`) | ✅ |
| Vérifier ne modifie rien ; seule une décision écrit | ✅ |
| La requête affichée est celle qui s'exécute | ✅ |
| Formulation honnête (jamais « fiable »), limites du contrôle affichées | ✅ |
| Données de départ propres (13 mesures), anomalies injectées seulement en démo | ✅ |
| Outils de démo seulement avec `DEMO_MODE=true` | ✅ |
| `.env` jamais commité, `.env.example` sans valeur | ✅ |
| `npm test` passe (4 tests) ; démo rejouée 3 fois sans erreur console | ✅ |
| Interface en français | ✅ |
| « Fiable » remplacé par « Aucune anomalie détectée (N règles) » | ✅ (affiche 4 règles depuis l'ajout du doublon probable) |
| Intégration dans l'app nationale (tâche 1 du brief) | ❌ |

## 6. Ce qu'il faut de l'équipe pour finir

1. **Valider le résultat choisi** : « indice de pollution d'un spot » (ou en proposer un autre déjà affiché).
2. **L'accès au dépôt frontend `rt-fe`** pour poser le bouton à côté de ce résultat.
3. **Décider** si les sessions `rejected` par la modération sont exclues de l'indice.
4. **La branche cible** (`dev` ou `feature/008-backend-003-008`).
