// =====================================================================
//  Module « Data Detective » — à brancher sur n'importe quelle app Express :
//
//    app.use('/api/detective', creerDetective({ pool, config }));
//
//  GET  /controle            règle, requête, données sources, anomalies, avant/après
//  POST /controle            idem, avec des cas rejoués { scenario } (mode démo)
//  POST /decisions           accepter la correction ou la laisser à vérifier (motif obligatoire)
//  GET  /journal             historique des décisions
//  GET  /journal/verifier    recalcule la chaîne de signatures
//  GET  /corrections         dernière correction acceptée par groupe (badge « corrigé »)
//  GET  /demo                le mode démo est-il actif ? (404 sinon ; DEMO_MODE=true dans .env)
//  POST /demo/injecter       prépare un cas rejoué (doublon, manquante, incohérente, mystère)
//  POST /demo/ajouter        « Essayez vous-même » : prépare un cas rejoué saisi librement
//  POST /demo/reinitialiser  efface les décisions de démo
//
//  CAS REJOUÉS : ils ne sont JAMAIS enregistrés dans la base. Le navigateur garde leur
//  « recette » ; à chaque contrôle, le serveur les insère dans une transaction, lance la
//  vraie requête et les vraies règles, puis annule tout (ROLLBACK). Seule la décision
//  humaine (choix + motif) est enregistrée, comme l'exige le défi.
//
//  config.table : ce que le contrôle LIT (une table ou une vue) ;
//  config.tableEcriture : où les décisions écrivent le statut (par défaut, la même).
// =====================================================================
import express from 'express';
import { randomInt, randomUUID } from 'node:crypto';
import { construireRegles, ref } from './regles.js';
import { HASH_INITIAL, VERROU_JOURNAL, calculerHash, empreinteDonnees, verifierChaine } from './journal.js';
import { ident } from './sql.js';

const TYPES = ['doublon', 'manquante', 'incoherente'];
const ORDRE_TYPES = { doublon: 0, manquante: 1, incoherente: 2 };
// certaine : la correction est objectivement juste (on peut l'accepter)
// suspecte : simple soupçon — jamais de correction proposée, seulement « laisser à vérifier »
const ORDRE_GRAVITE = { certaine: 0, suspecte: 1 };
const estCertaine = (a) => a.gravite === 'certaine';
// Identifiants entiers ou UUID : on compare toujours leur texte
const memeId = (a, b) => String(a) === String(b);
const demoActive = () => process.env.DEMO_MODE === 'true';

const STATUTS = ['valide', 'ignoree', 'a_verifier'];
const MAX_CAS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Valeur refusée par la base (texte trop long, nombre ou date hors du type de la colonne) → 400
const ERREURS_SAISIE = ['22001', '22003', '22007', '22008', '22P02'];

// Erreur due à la requête (cas rejoué invalide…) : renvoyée en 400 avec son message
class ErreurDemande extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export function creerDetective({ pool, config }) {
  const router = express.Router();
  const T = ident(config.table);
  const W = ident(config.tableEcriture ?? config.table);
  const ID = ident(config.id);
  const ORDRE = ident(config.ordre ?? config.id);
  const G = ident(config.groupe);
  const V = ident(config.valeur);
  const regles = construireRegles(config);
  const R = config.resultat;
  const el = config.libelles?.element ?? 'mesure';
  const El = el[0].toUpperCase() + el.slice(1);

  // ---------------------------------------------------------------
  // Le résultat, calculé par la fonction DE L'APPLICATION
  // (db = le pool, ou la connexion de la transaction qui contient les cas rejoués)
  // ---------------------------------------------------------------
  async function calculer(db, exclues = []) {
    const lignes = await config.calculer(db, exclues);
    return lignes.map((l) => ({ rang: l.rang, groupe: l[R.groupe], valeur: l[R.valeur], nb: l[R.nb], somme: l[R.somme] }));
  }

  async function lireMesures(db) {
    const { rows } = await db.query(`SELECT * FROM ${T} ORDER BY ${ORDRE}, ${ID}`);
    return rows.map((r) => ({
      id: r[config.id],
      groupe: r[config.groupe],
      valeur: r[config.valeur],
      statut: r.statut,
      origine: r.origine,
      donnees: r,
    }));
  }

  async function detecter(db, mesures) {
    const parId = new Map(mesures.map((m) => [String(m.id), m]));
    const toutes = [];
    // Une requête après l'autre : une connexion de transaction n'en exécute qu'une à la fois
    for (const r of regles) {
      const { rows } = await db.query(r.sql);
      for (const a of r.versAnomalies(rows)) {
        const m = parId.get(String(a.mesure_id));
        toutes.push({
          ...a,
          cle: `${r.type}-${a.mesure_id}`,
          type: r.type,
          gravite: r.gravite ?? 'certaine',
          regle: r.regle,
          sql: r.sql,
          groupe: m?.groupe,
          statut: m?.statut,
          origine: m?.origine,
        });
      }
    }
    return {
      aTraiter: toutes.filter((a) => a.statut === 'valide'),
      enAttente: toutes.filter((a) => a.statut === 'a_verifier'),
    };
  }

  function impact(groupe, avant, apres) {
    const a = avant.find((l) => l.groupe === groupe) ?? null;
    const b = apres.find((l) => l.groupe === groupe) ?? null;
    // Les groupes qui échangent leur place avec celui-ci (pour expliquer le changement en une phrase)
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
    l ? `${groupe} : ${fr(l.valeur)} (rang ${l.rang}, ${l.nb} ${el}${l.nb > 1 ? 's' : ''})` : `${groupe} : absent du classement`;

  // ---------------------------------------------------------------
  // Cas rejoués : jamais enregistrés, appliqués dans une transaction annulée
  // ---------------------------------------------------------------
  let infos = null; // colonnes de la table d'écriture, lues une fois
  async function infosTable() {
    if (infos) return infos;
    const { rows } = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position`,
      [config.tableEcriture ?? config.table],
    );
    const exclues = [config.id, 'statut', 'origine', ...(config.copie?.exclues ?? [])];
    const typeId = rows.find((c) => c.column_name === config.id)?.data_type;
    infos = {
      copiables: rows.filter((c) => !exclues.includes(c.column_name)).map((c) => ident(c.column_name)),
      uuid: typeId === 'uuid',
      typeId: typeId === 'uuid' ? 'uuid' : 'bigint',
    };
    return infos;
  }

  // Identifiant d'un cas rejoué : un UUID, ou un entier négatif (jamais celui d'une vraie ligne)
  async function nouvelIdentifiant() {
    return (await infosTable()).uuid ? randomUUID() : -randomInt(1, 2 ** 31 - 1);
  }

  // Le scénario vient du navigateur : on revérifie tout, on ne lui fait pas confiance
  async function lireScenario(brut) {
    if (brut === undefined || brut === null) return [];
    if (!Array.isArray(brut)) throw new ErreurDemande('Scénario invalide.');
    if (brut.length === 0) return [];
    if (!demoActive()) throw new ErreurDemande('Les cas rejoués n’existent qu’en mode démo.', 404);
    if (brut.length > MAX_CAS) throw new ErreurDemande(`Trop de cas rejoués (${MAX_CAS} au plus).`);
    const { uuid } = await infosTable();
    const idValide = (v) => (uuid ? typeof v === 'string' && UUID.test(v) : Number.isInteger(v) && v < 0);
    return brut.map((c) => {
      const ok =
        c && typeof c === 'object' && idValide(c.id) && STATUTS.includes(c.statut) &&
        ((c.cas === 'injection' && config.injections?.[c.type] && (uuid ? UUID.test(String(c.source)) : Number.isInteger(c.source))) ||
          (c.cas === 'essai' && c.saisie && typeof c.saisie === 'object'));
      if (!ok) throw new ErreurDemande('Cas rejoué invalide.');
      return c;
    });
  }

  async function appliquerScenario(db, scenario) {
    const { copiables, typeId } = await infosTable();
    for (const cas of scenario) {
      if (cas.cas === 'injection') {
        // Copie d'une vraie ligne, avec les valeurs propres au cas (expressions SQL de la configuration)
        const remplacer = { ...(config.copie?.valeurs ?? {}), ...config.injections[cas.type].valeurs };
        const { rowCount } = await db.query(
          `INSERT INTO ${W} (${ID}, ${copiables.join(', ')}, statut, origine)
           SELECT CAST($1 AS ${typeId}), ${copiables.map((n) => remplacer[n] ?? n).join(', ')}, $2, 'simulation'
           FROM ${W} WHERE ${ID} = $3 AND origine = 'reelle'`,
          [cas.id, cas.statut, cas.source],
        );
        if (!rowCount) throw new ErreurDemande(`Cas rejoué invalide : la ${el} copiée n’existe pas.`);
      } else {
        const essai = await config.preparerEssai(db, cas.saisie);
        if (essai.erreur) throw new ErreurDemande(essai.erreur);
        const noms = Object.keys(essai.valeurs).map(ident);
        // L'ordre d'arrivée suit l'ordre des cas (clock_timestamp avance même dans la transaction)
        const ordre = ORDRE !== ID && !noms.includes(ORDRE) ? `, ${ORDRE}` : '';
        await db.query(
          `INSERT INTO ${W} (${ID}, ${noms.join(', ')}, statut, origine${ordre})
           VALUES ($1, ${noms.map((_, i) => `$${i + 3}`).join(', ')}, $2, 'simulation'${ordre ? ', clock_timestamp()' : ''})`,
          [cas.id, cas.statut, ...Object.values(essai.valeurs)],
        );
      }
    }
  }

  // Exécute fn sur les données réelles + les cas rejoués, puis ANNULE : rien n'est écrit
  async function avecScenario(scenario, fn) {
    if (!scenario.length) return fn(pool);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await appliquerScenario(client, scenario);
      return await fn(client);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  }

  // ---------------------------------------------------------------
  // Vérification (lancée UNIQUEMENT à la demande de l'utilisateur)
  // ---------------------------------------------------------------
  async function controler(db) {
    const mesures = await lireMesures(db);
    const { aTraiter, enAttente } = await detecter(db, mesures);
    const avant = await calculer(db, []);

    // L'avant / après n'est calculé que pour les anomalies certaines : un soupçon ne corrige rien
    const anomalies = [];
    for (const a of aTraiter) {
      anomalies.push({ ...a, impact: estCertaine(a) ? impact(a.groupe, avant, await calculer(db, [a.mesure_id])) : null });
    }
    // Les certaines d'abord, les doublons en tête, puis par impact ; les soupçons à la fin
    anomalies.sort(
      (x, y) =>
        ORDRE_GRAVITE[x.gravite] - ORDRE_GRAVITE[y.gravite] ||
        (ORDRE_TYPES[x.type] ?? 9) - (ORDRE_TYPES[y.type] ?? 9) ||
        ampleur(y) - ampleur(x),
    );

    const apres = await calculer(db, [...new Set(aTraiter.filter(estCertaine).map((a) => a.mesure_id))]);

    const { rows: motifs } = await db.query(
      `SELECT DISTINCT ON (reference) reference, motif, utilisateur
       FROM detective_decisions WHERE decision = 'a_verifier'
       ORDER BY reference, id DESC`,
    );
    const motifParLigne = new Map(motifs.map((m) => [m.reference, m]));

    return {
      regle_calcul: config.regleCalcul,
      requete_resultat: config.requeteResultat,
      libelles: config.libelles,
      etiquette: config.etiquette ?? null,
      colonnes: config.colonnes,
      limites: config.limites,
      nb_regles: regles.length,
      mesures,
      anomalies,
      en_attente: enAttente.map((a) => ({ ...a, decision: motifParLigne.get(String(a.mesure_id)) ?? null })),
      avant,
      apres,
    };
  }

  router.get('/controle', async (req, res) => {
    res.json(await controler(pool));
  });

  router.post('/controle', async (req, res) => {
    const scenario = await lireScenario(req.body?.scenario);
    res.json(await avecScenario(scenario, controler));
  });

  // ---------------------------------------------------------------
  // Décision de l'utilisateur : la seule chose enregistrée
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
    const scenario = await lireScenario(req.body?.scenario);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Une seule décision à la fois : deux clics simultanés donnent une seule décision, sans fourche
      await client.query('SELECT pg_advisory_xact_lock($1)', [VERROU_JOURNAL]);

      // On revérifie côté serveur que l'anomalie existe toujours (avec les cas rejoués, annulés ensuite)
      await client.query('SAVEPOINT scenario');
      await appliquerScenario(client, scenario);
      const { aTraiter } = await detecter(client, await lireMesures(client));
      const anomalie = aTraiter.find((a) => a.type === type && memeId(a.mesure_id, mesure_id));
      if (!anomalie) {
        await client.query('ROLLBACK');
        return res.status(409).json({ erreur: "Cette anomalie n'existe plus ou a déjà été traitée." });
      }
      if (!estCertaine(anomalie) && decision === 'acceptee') {
        await client.query('ROLLBACK');
        return res.status(400).json({ erreur: 'Un soupçon ne peut pas être corrigé automatiquement : laissez-le à vérifier.' });
      }
      // Un soupçon ne change rien au résultat : « après » = « avant »
      const actuel = await calculer(client, []);
      const effet = impact(
        anomalie.groupe,
        actuel,
        estCertaine(anomalie) ? await calculer(client, [anomalie.mesure_id]) : actuel,
      );
      // Les données sur lesquelles la décision s'appuie (lignes prises en compte à cet instant)
      const { rows: considerees } = await client.query(
        `SELECT ${ID} AS id, ${V} AS valeur FROM ${T} WHERE statut <> 'ignoree' ORDER BY ${ID}`,
      );
      // Les cas rejoués disparaissent ici : rien d'autre que la décision ne sera écrit
      await client.query('ROLLBACK TO SAVEPOINT scenario');

      const simulation = anomalie.origine === 'simulation';
      const { rows: [dernier] } = await client.query(
        'SELECT numero, hash FROM detective_decisions ORDER BY numero DESC LIMIT 1',
      );
      const ligne = {
        numero: (dernier?.numero ?? 0) + 1,
        hash_precedent: dernier?.hash ?? HASH_INITIAL,
        empreinte_donnees: empreinteDonnees(considerees),
        utilisateur: qui,
        mesure_id: simulation ? null : anomalie.mesure_id, // un cas rejoué n'existe pas dans la table
        reference: String(anomalie.mesure_id),
        simulation,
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
           (numero, utilisateur, mesure_id, reference, simulation, groupe, type, regle, description, avant, apres,
            decision, motif, date, hash_precedent, hash, empreinte_donnees)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
        [ligne.numero, ligne.utilisateur, ligne.mesure_id, ligne.reference, ligne.simulation, ligne.groupe, ligne.type,
         ligne.regle, ligne.description, ligne.avant, ligne.apres, ligne.decision, ligne.motif, ligne.date,
         ligne.hash_precedent, hash, ligne.empreinte_donnees],
      );
      // Une vraie ligne : on ne supprime jamais, elle change seulement de statut (la preuve reste)
      if (!simulation) {
        await client.query(`UPDATE ${W} SET statut = $1 WHERE ${ID} = $2`, [
          decision === 'acceptee' ? 'ignoree' : 'a_verifier',
          anomalie.mesure_id,
        ]);
      }
      await client.query('COMMIT');
      res.status(201).json(inseree);
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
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

  // Pour le badge « corrigé (décision n°…) » à côté du résultat : seulement les corrections réelles
  router.get('/corrections', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (groupe) groupe, numero AS decision_id, date
       FROM detective_decisions WHERE decision = 'acceptee' AND NOT simulation
       ORDER BY groupe, numero DESC`,
    );
    res.json(rows);
  });

  // ---------------------------------------------------------------
  // Outils de démo — disponibles seulement avec DEMO_MODE=true dans .env
  // (« Réinitialiser » efface l'historique : jamais exposé dans l'app réelle)
  // ---------------------------------------------------------------
  router.use('/demo', (req, res, next) => {
    if (demoActive()) return next();
    res.status(404).json({ erreur: 'Mode démo désactivé (mettre DEMO_MODE=true dans .env).' });
  });

  router.get('/demo', async (req, res) => {
    const modeleEssai = typeof config.modeleEssai === 'function' ? await config.modeleEssai(pool) : null;
    res.json({ actif: true, modeleEssai });
  });

  // Les types de cas que l'application sait fabriquer (config.injections)
  const typesInjectables = TYPES.filter((t) => config.injections?.[t]);

  // Prépare un cas rejoué (sa recette) ; le navigateur le renverra à chaque contrôle. Rien n'est écrit.
  router.post('/demo/injecter', async (req, res) => {
    const demande = req.body?.type ?? 'doublon';
    if (![...typesInjectables, 'mystere'].includes(demande)) {
      return res.status(400).json({ erreur: 'Type de cas inconnu.' });
    }
    const scenario = await lireScenario(req.body?.scenario);
    // « Trouvez l'erreur » : type, groupe et ligne tirés au hasard (le jury doit chercher)
    const mystere = demande === 'mystere';
    const type = mystere ? typesInjectables[randomInt(typesInjectables.length)] : demande;

    const { cible, source } = await avecScenario(scenario, async (db) => {
      // Sinon on vise le 2e du classement : une copie de sa plus forte valeur peut le faire passer 1er
      const classement = await calculer(db, []);
      const cible = mystere ? classement[randomInt(classement.length || 1)] : (classement[1] ?? classement[0]);
      if (!cible) throw new ErreurDemande('Aucune donnée dans la table.', 409);
      const { rows: [source] } = await db.query(
        `SELECT ${ID} AS id FROM ${T}
         WHERE ${G} = $1 AND statut = 'valide' AND origine = 'reelle' AND ${V} IS NOT NULL
         ORDER BY ${mystere ? 'random()' : `${V} DESC, ${ORDRE}, ${ID}`} LIMIT 1`,
        [cible.groupe],
      );
      if (!source) throw new ErreurDemande(`Aucune ${el} réelle à copier.`, 409);
      return { cible, source };
    });

    const cas = { id: await nouvelIdentifiant(), cas: 'injection', type, source: source.id, statut: 'valide' };
    await avecScenario([...scenario, cas], async () => {}); // le cas s'applique bien (puis tout est annulé)
    const description = config.injections[type].description.replace('{source}', ref(source.id));
    res.status(201).json({
      cas,
      mesure_id: cas.id,
      type,
      mystere,
      groupe: cible.groupe,
      description: `${El} ${ref(cas.id)} (${cible.groupe}) : ${description}`,
    });
  });

  // « Essayez vous-même » : le jury saisit librement une ligne ; l'application (config.preparerEssai)
  // la traduit en colonnes de sa table. Les valeurs impossibles sont acceptées : le contrôle doit les trouver.
  router.post('/demo/ajouter', async (req, res) => {
    if (typeof config.preparerEssai !== 'function') {
      return res.status(404).json({ erreur: '« Essayez vous-même » n’est pas configuré.' });
    }
    const { scenario: brut, ...saisie } = req.body ?? {};
    const scenario = await lireScenario(brut);
    const essai = await avecScenario(scenario, (db) => config.preparerEssai(db, saisie));
    if (essai.erreur) return res.status(400).json({ erreur: essai.erreur });

    const cas = { id: await nouvelIdentifiant(), cas: 'essai', saisie, statut: 'valide' };
    await avecScenario([...scenario, cas], async () => {}); // la base accepte bien ces valeurs (puis tout est annulé)
    res.status(201).json({
      cas,
      mesure_id: cas.id,
      groupe: essai.groupe,
      description: `${El} ${ref(cas.id)} (${essai.description})`,
    });
  });

  router.post('/demo/reinitialiser', async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('TRUNCATE detective_decisions RESTART IDENTITY');
      // Les cas rejoués ne sont jamais écrits ; on remet seulement les statuts des vraies lignes
      await client.query(`UPDATE ${W} SET statut = 'valide' WHERE statut <> 'valide'`);
      await client.query('COMMIT');
      res.json({ ok: true });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  });

  // Erreurs de la requête (cas rejoué invalide, valeur refusée par la base) → message clair
  router.use((err, req, res, next) => {
    if (err instanceof ErreurDemande) return res.status(err.statut).json({ erreur: err.message });
    if (ERREURS_SAISIE.includes(err.code)) return res.status(400).json({ erreur: `Valeur refusée par la base : ${err.message}` });
    next(err);
  });

  return router;
}
