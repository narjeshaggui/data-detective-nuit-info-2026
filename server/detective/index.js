// =====================================================================
//  Module « Data Detective » — à brancher sur n'importe quelle app Express :
//
//    app.use('/api/detective', creerDetective({ pool, config }));
//
//  GET  /controle            règle, requête, données sources, anomalies, avant/après
//  POST /decisions           accepter la correction ou la laisser à vérifier (motif obligatoire)
//  GET  /journal             historique des décisions
//  GET  /journal/verifier    recalcule la chaîne d'empreintes
//  GET  /corrections         dernière correction acceptée par groupe (badge « corrigé »)
//  GET  /demo                le mode démo est-il actif ? (404 sinon ; DEMO_MODE=true dans .env)
//  POST /demo/ajouter        « Essayez vous-même » : une mesure libre { sea, date, index }
//  POST /demo/injecter       ajoute un cas simulé (doublon, manquante, incohérente)
//  POST /demo/reinitialiser  retire les cas simulés et les décisions de démo
// =====================================================================
import express from 'express';
import { randomInt } from 'node:crypto';
import { construireRegles } from './regles.js';
import { HASH_INITIAL, VERROU_JOURNAL, calculerHash, empreinteDonnees, verifierChaine } from './journal.js';
import { ident } from './sql.js';

const TYPES = ['doublon', 'manquante', 'incoherente'];
const ORDRE_TYPES = { doublon: 0, manquante: 1, incoherente: 2 };
// certaine : la correction est objectivement juste (on peut l'accepter)
// suspecte : simple soupçon — jamais de correction proposée, seulement « laisser à vérifier »
const ORDRE_GRAVITE = { certaine: 0, suspecte: 1 };
const estCertaine = (a) => a.gravite === 'certaine';

export function creerDetective({ pool, config }) {
  const router = express.Router();
  const T = ident(config.table);
  const ID = ident(config.id);
  const G = ident(config.groupe);
  const V = ident(config.valeur);
  const regles = construireRegles(config);
  const R = config.resultat;

  // ---------------------------------------------------------------
  // Le résultat, calculé par la fonction DE L'APPLICATION
  // ---------------------------------------------------------------
  async function calculer(exclues = []) {
    const lignes = await config.calculer(pool, exclues);
    return lignes.map((l) => ({ rang: l.rang, groupe: l[R.groupe], valeur: l[R.valeur], nb: l[R.nb], somme: l[R.somme] }));
  }

  async function lireMesures() {
    const { rows } = await pool.query(`SELECT * FROM ${T} ORDER BY ${ID}`);
    return rows.map((r) => ({
      id: r[config.id],
      groupe: r[config.groupe],
      valeur: r[config.valeur],
      statut: r.statut,
      origine: r.origine,
      donnees: r,
    }));
  }

  async function detecter(mesures) {
    const parId = new Map(mesures.map((m) => [m.id, m]));
    const resultats = await Promise.all(
      regles.map(async (r) => {
        const { rows } = await pool.query(r.sql);
        return r.versAnomalies(rows).map((a) => {
          const m = parId.get(a.mesure_id);
          return {
            ...a,
            cle: `${r.type}-${a.mesure_id}`,
            type: r.type,
            gravite: r.gravite ?? 'certaine',
            regle: r.regle,
            sql: r.sql,
            groupe: m?.groupe,
            statut: m?.statut,
            origine: m?.origine,
          };
        });
      }),
    );
    const toutes = resultats.flat();
    return {
      aTraiter: toutes.filter((a) => a.statut === 'valide'),
      enAttente: toutes.filter((a) => a.statut === 'a_verifier'),
    };
  }

  function impact(groupe, avant, apres) {
    const a = avant.find((l) => l.groupe === groupe) ?? null;
    const b = apres.find((l) => l.groupe === groupe) ?? null;
    // Les mers qui échangent leur place avec celle-ci (pour expliquer le changement en une phrase)
    const position = (liste, g) => liste.findIndex((l) => l.groupe === g);
    const croisements = { passe_devant: [], passe_derriere: [] };
    if (a && b) {
      for (const autre of avant) {
        if (autre.groupe === groupe || position(apres, autre.groupe) < 0) continue;
        const devantAvant = position(avant, groupe) < position(avant, autre.groupe);
        const devantApres = position(apres, groupe) < position(apres, autre.groupe);
        if (!devantAvant && devantApres) croisements.passe_devant.push(autre.groupe);
        if (devantAvant && !devantApres) croisements.passe_derriere.push(autre.groupe);
      }
    }
    return {
      groupe,
      avant: a,
      apres: b,
      valeur_change: a?.valeur !== b?.valeur,
      ordre_change: avant.map((l) => l.groupe).join() !== apres.map((l) => l.groupe).join(),
      ...croisements,
    };
  }

  const ampleur = (a) =>
    a.impact
      ? Math.abs((a.impact.avant?.valeur ?? 0) - (a.impact.apres?.valeur ?? 0)) + (a.impact.ordre_change ? 1000 : 0)
      : 0;

  const fr = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const texteLigne = (groupe, l) =>
    l ? `${groupe} : ${fr(l.valeur)} (rang ${l.rang}, ${l.nb} mesures)` : `${groupe} : absente du classement`;

  // ---------------------------------------------------------------
  // Vérification (lancée UNIQUEMENT à la demande de l'utilisateur)
  // ---------------------------------------------------------------
  router.get('/controle', async (req, res) => {
    const mesures = await lireMesures();
    const { aTraiter, enAttente } = await detecter(mesures);
    const avant = await calculer([]);

    // L'avant / après n'est calculé que pour les anomalies certaines : un soupçon ne corrige rien
    const anomalies = [];
    for (const a of aTraiter) {
      anomalies.push({ ...a, impact: estCertaine(a) ? impact(a.groupe, avant, await calculer([a.mesure_id])) : null });
    }
    // Les certaines d'abord, les doublons en tête, puis par impact ; les soupçons à la fin
    anomalies.sort(
      (x, y) =>
        ORDRE_GRAVITE[x.gravite] - ORDRE_GRAVITE[y.gravite] ||
        (ORDRE_TYPES[x.type] ?? 9) - (ORDRE_TYPES[y.type] ?? 9) ||
        ampleur(y) - ampleur(x),
    );

    const apres = await calculer([...new Set(aTraiter.filter(estCertaine).map((a) => a.mesure_id))]);

    const { rows: motifs } = await pool.query(
      `SELECT DISTINCT ON (mesure_id) mesure_id, motif, utilisateur
       FROM detective_decisions WHERE decision = 'a_verifier'
       ORDER BY mesure_id, id DESC`,
    );
    const motifParMesure = new Map(motifs.map((m) => [m.mesure_id, m]));

    res.json({
      regle_calcul: config.regleCalcul,
      requete_resultat: config.requeteResultat,
      libelles: config.libelles,
      etiquette: config.etiquette ?? null,
      colonnes: config.colonnes,
      limites: config.limites,
      nb_regles: regles.length,
      mesures,
      anomalies,
      en_attente: enAttente.map((a) => ({ ...a, decision: motifParMesure.get(a.mesure_id) ?? null })),
      avant,
      apres,
    });
  });

  // ---------------------------------------------------------------
  // Décision de l'utilisateur
  // ---------------------------------------------------------------
  router.post('/decisions', async (req, res) => {
    const { type, mesure_id, decision, motif, utilisateur } = req.body ?? {};

    if (!['acceptee', 'a_verifier'].includes(decision)) {
      return res.status(400).json({ erreur: 'Décision invalide : « acceptee » ou « a_verifier » attendu.' });
    }
    const motifPropre = typeof motif === 'string' ? motif.trim() : '';
    if (!motifPropre) return res.status(400).json({ erreur: 'Le motif est obligatoire.' });
    if (motifPropre.length > 500) return res.status(400).json({ erreur: 'Motif trop long (500 caractères max).' });
    const qui = typeof utilisateur === 'string' ? utilisateur.trim() : '';
    if (!qui) return res.status(400).json({ erreur: 'Indiquez votre nom : il est enregistré dans l’historique.' });
    if (qui.length > 60) return res.status(400).json({ erreur: 'Nom trop long (60 caractères max).' });

    // On revérifie côté serveur que l'anomalie existe toujours : on ne fait pas confiance au client.
    const mesures = await lireMesures();
    const { aTraiter } = await detecter(mesures);
    const anomalie = aTraiter.find((a) => a.type === type && a.mesure_id === Number(mesure_id));
    if (!anomalie) return res.status(409).json({ erreur: "Cette anomalie n'existe plus ou a déjà été traitée." });
    if (!estCertaine(anomalie) && decision === 'acceptee') {
      return res.status(400).json({ erreur: 'Un soupçon ne peut pas être corrigé automatiquement : laissez-le à vérifier.' });
    }

    // Un soupçon ne change rien au résultat : « après » = « avant »
    const actuel = await calculer([]);
    const effet = impact(anomalie.groupe, actuel, estCertaine(anomalie) ? await calculer([anomalie.mesure_id]) : actuel);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Une seule décision à la fois : lire le dernier maillon puis insérer le suivant (pas de fourche)
      await client.query('SELECT pg_advisory_xact_lock($1)', [VERROU_JOURNAL]);

      // Sous le verrou, la mesure doit toujours être à traiter (deux clics simultanés = une seule décision)
      const { rows: [actuelle] } = await client.query(`SELECT statut FROM ${T} WHERE ${ID} = $1`, [anomalie.mesure_id]);
      if (actuelle?.statut !== 'valide') {
        await client.query('ROLLBACK');
        return res.status(409).json({ erreur: 'Cette anomalie vient d’être traitée par quelqu’un d’autre.' });
      }

      const { rows: [dernier] } = await client.query(
        'SELECT numero, hash FROM detective_decisions ORDER BY numero DESC LIMIT 1',
      );
      // Les données sur lesquelles la décision s'appuie (mesures prises en compte à cet instant)
      const { rows: considerees } = await client.query(
        `SELECT ${ID} AS id, ${V} AS valeur FROM ${T} WHERE statut <> 'ignoree' ORDER BY ${ID}`,
      );

      const ligne = {
        numero: (dernier?.numero ?? 0) + 1,
        hash_precedent: dernier?.hash ?? HASH_INITIAL,
        empreinte_donnees: empreinteDonnees(considerees),
        utilisateur: qui,
        mesure_id: anomalie.mesure_id,
        groupe: anomalie.groupe,
        type: anomalie.type,
        regle: anomalie.regle,
        description: anomalie.titre,
        avant: texteLigne(anomalie.groupe, effet.avant),
        apres: texteLigne(anomalie.groupe, effet.apres),
        decision,
        motif: motifPropre,
        date: new Date(),
      };
      const hash = calculerHash(ligne);

      const { rows: [inseree] } = await client.query(
        `INSERT INTO detective_decisions
           (numero, utilisateur, mesure_id, groupe, type, regle, description, avant, apres, decision, motif, date,
            hash_precedent, hash, empreinte_donnees)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
        [ligne.numero, ligne.utilisateur, ligne.mesure_id, ligne.groupe, ligne.type, ligne.regle, ligne.description,
         ligne.avant, ligne.apres, ligne.decision, ligne.motif, ligne.date, ligne.hash_precedent, hash,
         ligne.empreinte_donnees],
      );
      // On ne supprime jamais : la mesure change seulement de statut (la preuve reste)
      await client.query(`UPDATE ${T} SET statut = $1 WHERE ${ID} = $2`, [
        decision === 'acceptee' ? 'ignoree' : 'a_verifier',
        anomalie.mesure_id,
      ]);
      await client.query('COMMIT');
      res.status(201).json(inseree);
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  });

  // ---------------------------------------------------------------
  // Historique et vérification de l'intégrité
  // ---------------------------------------------------------------
  router.get('/journal', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM detective_decisions ORDER BY numero');
    res.json({ decisions: rows, dernier_hash: rows.at(-1)?.hash ?? HASH_INITIAL });
  });

  router.get('/journal/verifier', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM detective_decisions ORDER BY numero');
    res.json({ ...verifierChaine(rows), nb_decisions: rows.length, verifie_le: new Date() });
  });

  // Pour le badge « corrigé (décision n°…) » à côté du résultat
  router.get('/corrections', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (groupe) groupe, numero AS decision_id, date
       FROM detective_decisions WHERE decision = 'acceptee'
       ORDER BY groupe, numero DESC`,
    );
    res.json(rows);
  });

  // ---------------------------------------------------------------
  // Outils de démo — disponibles seulement avec DEMO_MODE=true dans .env
  // (« Réinitialiser » efface l'historique : jamais exposé dans l'app réelle)
  // ---------------------------------------------------------------
  router.use('/demo', (req, res, next) => {
    if (process.env.DEMO_MODE === 'true') return next();
    res.status(404).json({ erreur: 'Mode démo désactivé (mettre DEMO_MODE=true dans .env).' });
  });

  router.get('/demo', (req, res) => res.json({ actif: true }));

  // Colonnes de la table, sauf l'identifiant et les colonnes du module
  async function colonnesCopiables() {
    const { rows } = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = $1
         AND column_name NOT IN ($2, 'statut', 'origine')
       ORDER BY ordinal_position`,
      [config.table, config.id],
    );
    return rows.map((c) => ({ nom: ident(c.column_name), type: c.data_type }));
  }

  // « Essayez vous-même » : le jury saisit librement une mer, une date et une valeur.
  // Les autres colonnes (station, coordonnées…) sont reprises d'une mesure réelle de la
  // même mer — de la même date si possible — pour qu'un vrai doublon soit reconnu.
  router.post('/demo/ajouter', async (req, res) => {
    const { sea, date, index } = req.body ?? {};
    const mer = typeof sea === 'string' ? sea.trim() : '';
    if (!mer || mer.length > 100) {
      return res.status(400).json({ erreur: 'La mer est obligatoire (100 caractères max).' });
    }
    const jour = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!jour || Number.isNaN(jour.getTime()) || jour.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({ erreur: 'Date invalide : format AAAA-MM-JJ attendu.' });
    }
    // Vide = valeur manquante (pour tester cette règle). Hors bornes autorisé (règle « impossible »).
    const vide = index === null || index === undefined || index === '';
    const valeur = vide ? null : Number(index);
    if (!vide && (typeof index === 'boolean' || !Number.isFinite(valeur))) {
      return res.status(400).json({ erreur: 'La valeur doit être un nombre, ou rester vide.' });
    }

    if (!config.date) return res.status(500).json({ erreur: 'Colonne de date absente de la configuration.' });
    const D = ident(config.date);
    const colonnes = await colonnesCopiables();
    const typeValeur = colonnes.find((c) => c.nom === V)?.type;
    if (valeur !== null && ['integer', 'smallint', 'bigint'].includes(typeValeur) && !Number.isInteger(valeur)) {
      return res.status(400).json({ erreur: `Le ${config.valeur} doit être un nombre entier.` });
    }

    const { rows: [modele] } = await pool.query(
      `SELECT * FROM ${T} WHERE ${G} = $1 AND origine = 'reelle'
       ORDER BY (${D} = $2::date) DESC, ${ID} LIMIT 1`,
      [mer, date],
    );
    const autres = colonnes.map((c) => c.nom).filter((n) => ![G, V, D].includes(n));
    const noms = [G, V, D, ...autres];
    const valeurs = [mer, valeur, date, ...autres.map((n) => modele?.[n] ?? null)];

    try {
      const { rows: [nouvelle] } = await pool.query(
        `INSERT INTO ${T} (${noms.join(', ')}, origine)
         VALUES (${noms.map((_, i) => `$${i + 1}`).join(', ')}, 'simulation')
         RETURNING ${ID} AS id`,
        valeurs,
      );
      const reprise = modele ? ` ; autres champs repris de la mesure #${modele[config.id]}` : ' ; mer inconnue : autres champs vides';
      res.status(201).json({
        mesure_id: nouvelle.id,
        groupe: mer,
        description: `Mesure #${nouvelle.id} (${mer}, ${date}) : ${config.valeur} = ${valeur ?? 'vide'}${reprise}`,
      });
    } catch (e) {
      // Texte trop long pour la colonne, ou valeur hors du type de la colonne
      if (['22001', '22003', '22P02'].includes(e.code)) {
        return res.status(400).json({ erreur: `Valeur refusée par la base : ${e.message}` });
      }
      throw e;
    }
  });

  router.post('/demo/injecter', async (req, res) => {
    const demande = req.body?.type ?? 'doublon';
    if (![...TYPES, 'mystere'].includes(demande)) return res.status(400).json({ erreur: 'Type de cas inconnu.' });
    // « Trouvez l'erreur » : type, mer et mesure tirés au hasard (le jury doit chercher)
    const mystere = demande === 'mystere';
    const type = mystere ? TYPES[randomInt(TYPES.length)] : demande;

    // Sinon on vise la 2e du classement : un doublon de sa plus forte mesure peut la faire passer 1ère
    const classement = await calculer([]);
    const cible = mystere ? classement[randomInt(classement.length || 1)] : (classement[1] ?? classement[0]);
    if (!cible) return res.status(409).json({ erreur: 'Aucune donnée dans la table.' });

    const { rows: [source] } = await pool.query(
      `SELECT * FROM ${T}
       WHERE ${G} = $1 AND statut = 'valide' AND origine = 'reelle' AND ${V} IS NOT NULL
       ORDER BY ${mystere ? 'random()' : `${V} DESC, ${ID}`} LIMIT 1`,
      [cible.groupe],
    );
    if (!source) return res.status(409).json({ erreur: 'Aucune mesure réelle à copier.' });

    const noms = (await colonnesCopiables()).map((c) => c.nom);
    const valeurImpossible = (config.bornes?.[config.valeur]?.[1] ?? 100) * 2.5;
    const selection = noms.map((n) => {
      if (n !== V || type === 'doublon') return n;
      return type === 'manquante' ? 'NULL' : String(valeurImpossible);
    });

    const { rows: [nouvelle] } = await pool.query(
      `INSERT INTO ${T} (${noms.join(', ')}, origine)
       SELECT ${selection.join(', ')}, 'simulation' FROM ${T} WHERE ${ID} = $1
       RETURNING ${ID} AS id`,
      [source[config.id]],
    );

    const src = source[config.id];
    const descriptions = {
      doublon: `doublon de la mesure #${src}`,
      manquante: `copie de la mesure #${src} sans ${config.valeur}`,
      incoherente: `${config.valeur} = ${valeurImpossible}, une valeur impossible`,
    };
    res.status(201).json({
      mesure_id: nouvelle.id,
      type,
      mystere,
      groupe: cible.groupe,
      description: `Mesure #${nouvelle.id} (${cible.groupe}) : ${descriptions[type]}`,
    });
  });

  router.post('/demo/reinitialiser', async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('TRUNCATE detective_decisions RESTART IDENTITY');
      await client.query(`DELETE FROM ${T} WHERE origine = 'simulation'`);
      await client.query(`UPDATE ${T} SET statut = 'valide' WHERE statut <> 'valide'`);
      await client.query(
        `SELECT setval(pg_get_serial_sequence($1, $2), (SELECT COALESCE(MAX(${ID}), 0) + 1 FROM ${T}), false)`,
        [config.table, config.id],
      );
      await client.query('COMMIT');
      res.json({ ok: true });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  });

  return router;
}
