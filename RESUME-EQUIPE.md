# Nuit de l'Info 2026 : où on en est (défi Data Detective)

> **⚠️ Mise à jour du 4 décembre :** ce résumé décrit l'ancienne version (classement des mers, 13 mesures).
> Le module tourne maintenant sur **la base de Neptune** (spots, sessions de surf, indice de pollution des
> spots). À jour : **README.md** (lancement, démo, réponses) et **CHECKLIST-JURY.md** (état et reste à faire).

**Sujet national :** pollution (classement des mers polluées)
**Défi choisi :** *Data Detective : peut-on faire confiance à ce résultat ?* (BGH Experts & Conseils)
**Stack :** PostgreSQL 17, Express 5, React 19 + Vite. Node-RED est prévu, mais son rôle reste à décider.
**Dossier :** `C:\dev\nuitinfo`

---

## 1. L'idée en une phrase

À côté d'un résultat affiché par l'appli (le classement des mers les plus polluées), un bouton **« Vérifier ce résultat »** :

- montre d'où vient le chiffre ;
- détecte les problèmes de données ;
- compare le résultat actuel avec le résultat corrigé ;
- laisse un humain **accepter** la correction ou la **laisser à vérifier**, avec un motif enregistré dans un historique infalsifiable.

> *Le système détecte et explique. L'humain décide. Tout est enregistré.*

On a suivi le plan d'équipe : **on fait la solution seule d'abord, puis on l'intègre** dans l'appli du sujet national.

---

## 2. Ce qui est fait et qui marche

### Les 3 exigences du jury

| Exigence du défi | Où c'est dans l'appli |
|---|---|
| Voir les données sources et la règle de calcul | Onglet **Preuve** : la règle, le calcul complet `(78 + 60 + 52 + 58) = 248 ÷ 4 = 62,0`, la requête SQL **réellement exécutée** et les données sources |
| Rejouer une incohérence et comparer avant / après | **Mode démo → Injecter une anomalie**, puis les onglets **Anomalies** et **Avant / après** |
| Accepter la correction ou la laisser « à vérifier », avec un motif consultable | Boutons sur chaque anomalie (nom et motif obligatoires), puis l'onglet **Historique** |

### Détection (règles SQL, sans IA, donc prévisible)

- **Doublon** : même mer, même date, même valeur (`GROUP BY … HAVING`).
- **Valeur manquante** : `IS NULL`.
- **Valeur impossible** : indice hors de 0–100, coordonnées GPS invalides ou date dans le futur.

### Principes techniques (bons arguments devant le jury)

- **Une seule formule de calcul** (`server/resultat.js`). Le résultat affiché et le résultat corrigé passent par la même fonction ; on écarte seulement des mesures via un paramètre `$1::int[]`.
- **La requête affichée est exactement celle qui s'exécute.**
- **Vérifier ne modifie rien.** Seule une décision humaine écrit en base.
- **On ne supprime jamais rien.** Une mesure écartée prend le statut `ignoree` (ou `a_verifier`), et la preuve reste. Les cas injectés pour la démo sont marqués `origine = 'simulation'`.
- **Historique « tamper-evident ».** Chaque décision contient l'empreinte SHA-256 de la précédente. Le bouton **« Vérifier l'historique »** détecte toute modification faite après coup directement en base.
- **Les données de base sont propres** : 13 mesures correctes, aucune donnée falsifiée. Les anomalies sont injectées seulement pendant la démo.
- **Module branchable.** Tout le module est isolé dans `server/detective/` et `client/src/detective/`, configuré par un seul fichier, `detective.config.js`.

### Design et ergonomie (déjà soignés)

- La vérification ne se lance **que si l'utilisateur la demande**. À l'ouverture, seul le classement est affiché.
- Le panneau a 4 onglets accessibles au clavier (flèches, Début, Fin).
- On ferme la vérification avec le bouton **« × Fermer la vérification »** ou la touche **Échap**.
- La barre **« Périmètre »** indique la mer filtrée et propose **« ↻ Relancer le contrôle »**.
- Les outils de démo sont regroupés dans une pastille discrète **« Mode démo »**, séparée des vraies fonctions.
- Des notifications (toasts) apparaissent sans jamais cacher le formulaire de décision. Elles sont violettes pour un cas simulé.
- Après une décision, un badge « corrigé (décision n°X) » s'affiche dans le classement.
- Mode sombre, nombres au format français (65,2), favicon, aucune erreur dans la console.
- L'affichage a été vérifié par captures d'écran sur ordinateur (1440 px) et sur mobile (400 px).

---

## 3. Lancer le projet

```powershell
# 1. Base de données (crée ou remet à zéro la base "pollution")
psql -U postgres -f db/setup.sql

# 2. API (terminal 1)
cd server
copy .env.example .env      # mettre son mot de passe PostgreSQL dans .env (jamais commité)
npm install
npm run dev                 # http://localhost:3001

# 3. Interface (terminal 2)
cd client
npm install
npm run dev                 # http://localhost:5173
```

---

## 4. Organisation du code

```
server/
├── index.js               API de l'appli + 1 ligne pour brancher le module
├── resultat.js            LA fonction de calcul du classement
├── detective.config.js    config du module (table, colonnes, calcul) : seul fichier à adapter
└── detective/
    ├── index.js           routes /api/detective/ : controle, decisions, journal, journal/verifier, corrections, demo/injecter, demo/reinitialiser
    ├── regles.js          les 3 règles traduites en SQL
    ├── journal.js         chaîne SHA-256 de l'historique
    └── sql.js             validation des noms de colonnes (anti-injection)

client/src/
├── App.jsx, components/   l'appli (en-tête, classement)
└── detective/             bouton, panneau, 4 onglets, badge, mode démo, toasts, hook useDetective

db/
├── setup.sql              crée la base de démo
├── migration-detective.sql  uniquement des ajouts (colonnes statut/origine + table historique)
├── seed.sql               13 mesures propres
└── demo-falsifier.sql     falsifie l'historique pour la démo
```

---

## 5. Scénario de démo (2 minutes)

1. **Classement :** Mer Noire 1ère (63,0), Méditerranée 2e (62,0).
2. On clique sur **Vérifier ce résultat**. Le contrôle affiche « Aucune anomalie », toutes les mers sont « Fiables ».
3. Onglet **Preuve** : le calcul détaillé, les données sources et la requête exécutée.
4. **Mode démo → Un doublon → Injecter une anomalie.** La Méditerranée passe **1ère avec 65,2**.
5. Onglet **Anomalies** : « Mesure #14 : doublon de la #1 ». Le résultat actuel est 65,2 (rang 1), le résultat corrigé 62,0 (rang 2). **L'ordre du classement change.**
6. On saisit son nom et le motif « Saisie en double », puis on clique sur **Accepter la correction**.
7. Le classement affiche « corrigé (décision n°1) ». L'onglet **Historique** montre l'auteur, la règle, l'avant → après et le motif.
8. Dans un terminal : `psql -U postgres -d pollution -f db/demo-falsifier.sql`, puis **Vérifier l'historique**. Le message « chaîne rompue à la décision n°1 » apparaît : la falsification est détectée.

Pour recommencer : **Réinitialiser**. Si le jury demande un autre cas, il y a aussi **valeur manquante** et **valeur impossible**.

**Réponses prêtes :**
- *Pourquoi ces règles ?* Ce sont les 3 problèmes nommés par le défi. Les bornes viennent de la définition des données.
- *Et si la valeur est légitime ?* On clique sur « Laisser à vérifier » : rien n'est modifié, mais la décision est tracée.
- *Ça marche sur d'autres données ?* Oui, il suffit d'adapter `detective.config.js`.

---

## 6. Ce qui reste à faire (pistes pour gagner)

### Priorité 1 : intégrer le module dans l'appli du sujet national
C'est la prochaine étape prévue. Il nous faut le code de l'appli de l'équipe, ou au minimum :
- le **nom de la table** et ses **colonnes** ;
- le **chiffre ou classement affiché** que l'on veut vérifier.

Ensuite il y a 4 étapes, toutes décrites dans le README :
1. Lancer `migration-detective.sql`.
2. Copier `detective/` et adapter `detective.config.js`.
3. Ajouter `app.use('/api/detective', …)`.
4. Poser les composants React à côté du résultat.

### Priorité 2 : décider du rôle de Node-RED (pas encore tranché)
Idées possibles, à valider en équipe :
- un **flux d'import** des mesures (CSV ou API ouverte) vers PostgreSQL, qui lance le contrôle à chaque arrivée de données ;
- un **contrôle planifié** (toutes les X minutes) qui appelle `/api/detective/controle` et envoie une **alerte** s'il trouve une anomalie ou si l'historique est rompu ;
- un tableau de bord Node-RED simple (nombre d'anomalies, état de la chaîne).

### Autres idées pour se démarquer
- **Répéter la démo** plusieurs fois et chronométrer. Enregistrer une **vidéo de secours** au cas où le réseau ou la machine lâche.
- Préparer des **slides courtes** qui reprennent le tableau des exigences (section 2) : le jury voit tout de suite qu'on coche tout.
- Ajouter quelques **tests automatiques** sur les règles et la chaîne SHA-256 (argument de sérieux).
- Prévoir l'**export de l'historique** (CSV ou PDF) pour l'audit.
- Ajouter **d'autres règles** si les données réelles en ont besoin (par exemple un écart anormal par rapport à la moyenne d'une mer).
- **Déployer** une version en ligne si le défi la demande ou la valorise.

---

## 7. À ne pas oublier
- Le fichier `server/.env` contient le mot de passe de la base. **Ne jamais le commiter ni l'envoyer** : il est déjà exclu par `.gitignore`.
- Le README du projet (`README.md`) contient l'architecture complète et le guide d'intégration.
