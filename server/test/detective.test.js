// =====================================================================
//  Tests minimaux du module Data Detective (node --test, sans dépendance).
//  Ils tournent dans un schéma PostgreSQL dédié « detective_test », créé puis
//  supprimé : les données de démo (schéma public) ne sont jamais touchées.
//
//  Lancer depuis server/ :  npm test
// =====================================================================
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import express from 'express';
import pg from 'pg';

// Le journal exige une clé : on en fournit une pour les tests si .env n'en a pas
process.env.JOURNAL_SECRET ??= 'cle-de-test-uniquement';

const { calculerClassement } = await import('../resultat.js');
const { configDetective } = await import('../detective.config.js');
const { construireRegles } = await import('../detective/regles.js');
const { creerDetective } = await import('../detective/index.js');

pg.types.setTypeParser(1700, parseFloat);
pg.types.setTypeParser(1082, (v) => v);

const SCHEMA = 'detective_test';
const admin = new pg.Pool({ max: 1 });
const pool = new pg.Pool({ options: `-c search_path=${SCHEMA}` });
let serveur;
let API;

const TABLE_MESURES = `CREATE TABLE mesures (
  id SERIAL PRIMARY KEY, mer VARCHAR(50), station VARCHAR(100),
  latitude NUMERIC(8,5), longitude NUMERIC(8,5), polluant VARCHAR(50),
  niveau INTEGER, date_mesure DATE)`;

// Jeu de test : la Méditerranée de la démo, (78 + 60 + 52 + 58) / 4 = 62,0
const MEDITERRANEE = `INSERT INTO mesures (mer, station, latitude, longitude, polluant, niveau, date_mesure) VALUES
  ('Méditerranée', 'Golfe de Gabès',    34.0, 10.4, 'Phosphates', 78, '2026-11-10'),
  ('Méditerranée', 'Golfe de Naples',   40.8, 14.2, 'Plastique',  60, '2026-11-12'),
  ('Méditerranée', 'Détroit de Sicile', 37.2, 11.5, 'Pétrole',    52, '2026-11-15'),
  ('Méditerranée', 'Baie de Marseille', 43.28, 5.33, 'Plastique', 58, '2026-11-20')`;

before(async () => {
  const migration = await readFile(new URL('../../db/migration-detective.sql', import.meta.url), 'utf8');
  await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}`);
  await pool.query(TABLE_MESURES);
  await pool.query(migration);

  const app = express();
  app.use(express.json());
  app.use('/api/detective', creerDetective({ pool, config: configDetective }));
  await new Promise((ok) => (serveur = app.listen(0, ok)));
  API = `http://localhost:${serveur.address().port}/api/detective`;
});

beforeEach(async () => {
  await pool.query('TRUNCATE detective_decisions, mesures RESTART IDENTITY CASCADE');
  await pool.query(MEDITERRANEE);
});

after(async () => {
  serveur?.close();
  await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
  await Promise.all([pool.end(), admin.end()]);
});

test('formule : la moyenne affichée et la moyenne corrigée sortent de la même fonction', async () => {
  const [med] = await calculerClassement(pool);
  assert.equal(med.niveau_moyen, 62.0); // (78 + 60 + 52 + 58) / 4
  assert.equal(med.nb_mesures, 4);
  assert.equal(med.somme, 248);

  // On écarte la mesure n°1 (78) via le paramètre $1 : (60 + 52 + 58) / 3 = 56,666… → 56,7
  const [corrigee] = await calculerClassement(pool, [1]);
  assert.equal(corrigee.niveau_moyen, 56.7);
  assert.equal(corrigee.nb_mesures, 3);

  // Une mesure au statut « ignoree » est exclue du résultat affiché, comme dans la simulation
  await pool.query(`UPDATE mesures SET statut = 'ignoree' WHERE id = 1`);
  const [affichee] = await calculerClassement(pool);
  assert.equal(affichee.niveau_moyen, 56.7);
});

test('règles : doublon, valeur manquante et valeur impossible détectés, mesure normale épargnée', async () => {
  await pool.query(`INSERT INTO mesures (mer, station, latitude, longitude, polluant, niveau, date_mesure) VALUES
    ('Méditerranée', 'Golfe de Gabès', 34.0, 10.4, 'Phosphates', 78,   '2026-11-10'), -- 5 : doublon de 1
    ('Méditerranée', 'Golfe de Gabès', 34.0, 10.4, 'Phosphates', NULL, '2026-11-11'), -- 6 : niveau manquant
    ('Méditerranée', 'Golfe de Gabès', 34.0, 10.4, 'Phosphates', 250,  '2026-11-12'), -- 7 : impossible
    ('Méditerranée', 'Golfe de Gabès', 34.0, 10.4, 'Phosphates', 79,   '2026-11-10')  -- 8 : doublon probable`);

  const trouvees = {};
  const gravites = {};
  for (const r of construireRegles(configDetective)) {
    const { rows } = await pool.query(r.sql);
    trouvees[r.type] = r.versAnomalies(rows).map((a) => a.mesure_id);
    gravites[r.type] = r.gravite;
  }

  assert.deepEqual(trouvees.doublon, [5]);
  assert.deepEqual(trouvees.manquante, [6]);
  assert.deepEqual(trouvees.incoherente, [7]);
  // 79 contre 78 : un soupçon, jamais une correction ; la paire exacte (1, 5) n'est pas re-signalée
  assert.deepEqual(trouvees.quasi_doublon, [8]);
  assert.equal(gravites.quasi_doublon, 'suspecte');
  assert.deepEqual(
    ['doublon', 'manquante', 'incoherente'].map((t) => gravites[t]),
    ['certaine', 'certaine', 'certaine'],
  );
  const signalees = new Set(Object.values(trouvees).flat());
  for (const normale of [1, 2, 3, 4]) assert.ok(!signalees.has(normale), `mesure ${normale} signalée à tort`);
});

test('mode démo : les routes /demo sont indisponibles sans DEMO_MODE=true', async () => {
  const precedent = process.env.DEMO_MODE;
  const ajouter = () =>
    fetch(`${API}/demo/ajouter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sea: 'Méditerranée', date: '2026-11-10', index: 250 }),
    });
  try {
    delete process.env.DEMO_MODE;
    assert.equal((await ajouter()).status, 404);
    assert.equal((await fetch(`${API}/demo/reinitialiser`, { method: 'POST' })).status, 404);

    process.env.DEMO_MODE = 'true';
    assert.equal((await ajouter()).status, 201);
  } finally {
    if (precedent === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = precedent;
  }
});

test('chaîne : un historique valide est intact, une modification directe en base est détectée', async () => {
  const post = (chemin, corps) =>
    fetch(API + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const verifier = async () => (await fetch(`${API}/journal/verifier`)).json();

  // Deux doublons injectés, puis deux décisions prises par la vraie route
  await pool.query(`INSERT INTO mesures (mer, station, latitude, longitude, polluant, niveau, date_mesure)
    SELECT mer, station, latitude, longitude, polluant, niveau, date_mesure FROM mesures WHERE id IN (1, 2)`);
  for (const [mesure_id, decision] of [[5, 'acceptee'], [6, 'a_verifier']]) {
    const rep = await post('/decisions', { type: 'doublon', mesure_id, decision, motif: 'test', utilisateur: 'test' });
    assert.equal(rep.status, 201);
  }

  let v = await verifier();
  assert.equal(v.ok, true);
  assert.equal(v.nb_decisions, 2);

  // Modification directe de la décision n°2, sans passer par l'application
  await pool.query(`UPDATE detective_decisions SET motif = 'modifié en douce' WHERE numero = 2`);
  v = await verifier();
  assert.equal(v.ok, false);
  assert.equal(v.premiere_ligne_cassee, 2);

  // Le fraudeur recalcule une empreinte SHA-256 « classique » : sans le secret, ça ne passe pas
  const { rows: [d] } = await pool.query('SELECT * FROM detective_decisions WHERE numero = 2');
  const forge = createHash('sha256').update(JSON.stringify(d)).digest('hex');
  await pool.query('UPDATE detective_decisions SET hash = $1 WHERE numero = 2', [forge]);
  v = await verifier();
  assert.equal(v.ok, false);
  assert.equal(v.premiere_ligne_cassee, 2);
});
