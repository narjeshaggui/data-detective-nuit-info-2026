// =====================================================================
//  Tests minimaux du module Data Detective sur le schéma de NEPTUNE
//  (node --test, sans dépendance). Ils tournent dans un schéma PostgreSQL
//  dédié « detective_test », créé puis supprimé : les données de démo
//  (schéma public) ne sont jamais touchées.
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

const SCHEMA = 'detective_test';
const admin = new pg.Pool({ max: 1 });
const pool = new pg.Pool({ options: `-c search_path=${SCHEMA}` });
let serveur;
let API;

// Identifiants lisibles pour les tests : la session n vaut …00n
const S = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LEA = '10000000-0000-4000-8000-000000000001';
const TOM = '10000000-0000-4000-8000-000000000002';
const SPOT = '20000000-0000-4000-8000-000000000001';

// Une session au format Neptune. Début en heure de Paris ; enregistrée à sa fin (created_at), sauf si précisé.
async function session(n, { user = LEA, debut, duree = 60, fin, niveau, types = [], cree }) {
  await pool.query(
    `INSERT INTO surf_sessions (id, user_id, spot_id, started_at, ended_at, duration_minutes, pollution_level,
                                pollution_types, review_status, created_at, updated_at)
     SELECT $1, $2, $3, d, COALESCE($9::timestamptz, d + make_interval(mins => $5)), $5, $6, $7,
            'not_flagged', COALESCE($8::timestamptz, d + make_interval(mins => $5)), CURRENT_TIMESTAMP
     FROM (SELECT ($4::timestamp AT TIME ZONE 'Europe/Paris') AS d) x`,
    [S(n), user, SPOT, debut, duree, niveau, types, cree ?? null, fin ?? null],
  );
}

// Grande Plage (Biarritz) : (3 + 2 + 1 + 0) / 4 = 1,5
async function donneesDeBase() {
  await session(1, { debut: '2026-11-14 09:00', duree: 90, niveau: 'high', types: ['debris', 'bacteriological'] });
  await session(2, { user: TOM, debut: '2026-11-18 16:30', niveau: 'moderate', types: ['debris'] });
  await session(3, { debut: '2026-11-22 10:00', duree: 120, niveau: 'low', types: ['debris'] });
  await session(4, { user: TOM, debut: '2026-11-27 08:15', duree: 75, niveau: 'none' });
}

before(async () => {
  const lire = (f) => readFile(new URL(`../../db/${f}`, import.meta.url), 'utf8');
  await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}`);
  // Même ordre que db/setup.sql : Neptune, le résultat, puis les ajouts du module
  for (const f of ['neptune-schema.sql', 'resultat-indice.sql', 'migration-detective.sql']) {
    await pool.query(await lire(f));
  }
  await pool.query(
    `INSERT INTO users (id, email, password_hash, display_name, updated_at) VALUES
       ($1, 'lea@exemple.test', 'x', 'Léa', CURRENT_TIMESTAMP), ($2, 'tom@exemple.test', 'x', 'Tom', CURRENT_TIMESTAMP)`,
    [LEA, TOM],
  );
  await pool.query(
    `INSERT INTO spots (id, name, city, country_code, admin_area_code, lat, lng, timezone, seabed, break_type, updated_at)
     VALUES ($1, 'Grande Plage', 'Biarritz', 'FR', '64', 43.484, -1.561, 'Europe/Paris', 'unknown', 'beach', CURRENT_TIMESTAMP)`,
    [SPOT],
  );

  const app = express();
  app.use(express.json());
  app.use('/api/detective', creerDetective({ pool, config: configDetective }));
  await new Promise((ok) => (serveur = app.listen(0, ok)));
  API = `http://localhost:${serveur.address().port}/api/detective`;
});

beforeEach(async () => {
  await pool.query('TRUNCATE detective_decisions RESTART IDENTITY');
  await pool.query('DELETE FROM surf_sessions');
  await donneesDeBase();
});

after(async () => {
  serveur?.close();
  await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
  await Promise.all([pool.end(), admin.end()]);
});

test('formule : l’indice affiché et l’indice corrigé sortent de la même fonction', async () => {
  const [spot] = await calculerClassement(pool);
  assert.equal(spot.spot, 'Grande Plage (Biarritz)');
  assert.equal(spot.indice, 1.5); // (3 + 2 + 1 + 0) / 4
  assert.equal(spot.nb_sessions, 4);
  assert.equal(spot.somme, 6);

  // On écarte la session n°1 (forte = 3) via le paramètre $1 : (2 + 1 + 0) / 3 = 1,0
  const [corrige] = await calculerClassement(pool, [S(1)]);
  assert.equal(corrige.indice, 1.0);
  assert.equal(corrige.nb_sessions, 3);

  // Le contrôle lit les mêmes scores que le résultat (une seule définition : score_pollution)
  const { rows: [vue] } = await pool.query('SELECT SUM(score)::int AS somme, COUNT(*)::int AS nb FROM detective_sessions');
  assert.deepEqual(vue, { somme: 6, nb: 4 });

  // Une session « ignoree » (correction acceptée) est exclue du résultat affiché, comme dans la simulation
  await pool.query(`UPDATE surf_sessions SET statut = 'ignoree' WHERE id = $1`, [S(1)]);
  assert.equal((await calculerClassement(pool))[0].indice, 1.0);

  // Une session rejetée par la modération de Neptune n'est comptée ni par l'indice ni par le contrôle
  await pool.query(`UPDATE surf_sessions SET review_status = 'rejected' WHERE id = $1`, [S(2)]);
  assert.equal((await calculerClassement(pool))[0].indice, 0.5); // (1 + 0) / 2
  const { rows: [{ nb }] } = await pool.query('SELECT COUNT(*)::int AS nb FROM detective_sessions');
  assert.equal(nb, 3);
});

test('règles : doublon, donnée manquante, valeurs impossibles et doublon probable, sessions normales épargnées', async () => {
  const tard = '2026-12-01 12:00:00+00'; // les cas arrivent après les sessions de base
  // 5 : même formulaire envoyé deux fois (copie exacte de 1)
  await session(5, { debut: '2026-11-14 09:00', duree: 90, niveau: 'high', types: ['debris', 'bacteriological'], cree: tard });
  // 6 : niveau signalé, mais aucun type de pollution
  await session(6, { debut: '2026-11-15 09:00', niveau: 'moderate', types: [], cree: tard });
  // 7 : durée nulle ; 8 : niveau « aucune » avec un type ; 9 : durée enregistrée ≠ fin − début
  await session(7, { debut: '2026-11-16 09:00', duree: 0, niveau: 'low', types: ['debris'], cree: tard });
  await session(8, { debut: '2026-11-17 09:00', niveau: 'none', types: ['chemical'], cree: tard });
  await session(9, { debut: '2026-11-18 09:00', duree: 60, fin: '2026-11-18 12:00:00+01', niveau: 'low', types: ['debris'], cree: tard });
  // 10 : même surfeur, même spot, 5 minutes après la session 1, niveau différent → soupçon
  await session(10, { debut: '2026-11-14 09:05', duree: 90, niveau: 'moderate', types: ['debris'], cree: tard });
  // 11 : dans le futur
  await session(11, { debut: '2030-01-01 09:00', niveau: 'low', types: ['debris'], cree: tard });

  const trouvees = {};
  const gravites = {};
  for (const r of construireRegles(configDetective)) {
    const { rows } = await pool.query(r.sql);
    trouvees[r.type] = r.versAnomalies(rows).map((a) => a.mesure_id).sort();
    gravites[r.type] = r.gravite;
  }

  assert.deepEqual(trouvees.doublon, [S(5)]); // l'originale (1, enregistrée en premier) est gardée
  assert.deepEqual(trouvees.manquante, [S(6)]);
  assert.deepEqual(trouvees.incoherente, [S(7), S(8), S(9), S(11)]);
  // 10 contre 1 et 5 : un soupçon, jamais une correction ; la paire exacte (1, 5) n'est pas re-signalée
  assert.deepEqual(trouvees.quasi_doublon, [S(10)]);
  assert.equal(gravites.quasi_doublon, 'suspecte');
  assert.deepEqual(
    ['doublon', 'manquante', 'incoherente'].map((t) => gravites[t]),
    ['certaine', 'certaine', 'certaine'],
  );
  const signalees = new Set(Object.values(trouvees).flat());
  for (const normale of [1, 2, 3, 4]) assert.ok(!signalees.has(S(normale)), `session ${normale} signalée à tort`);
});

test('mode démo : les routes /demo sont indisponibles sans DEMO_MODE=true', async () => {
  const precedent = process.env.DEMO_MODE;
  const ajouter = () =>
    fetch(`${API}/demo/ajouter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spot: 'Grande Plage (Biarritz)', debut: '2026-11-14T09:00', duree: 0, niveau: 'low', types: ['debris'] }),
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

test('cas rejoué : jamais enregistré, détecté par les vraies règles, décision tracée', async () => {
  const precedent = process.env.DEMO_MODE;
  const post = async (chemin, corps) => {
    const rep = await fetch(API + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    return { statut: rep.status, corps: await rep.json() };
  };
  const nbSessions = async () => (await pool.query('SELECT COUNT(*)::int AS n FROM surf_sessions')).rows[0].n;
  try {
    process.env.DEMO_MODE = 'true';
    // Rejouer un doublon et une saisie libre (durée 0) : la base ne bouge pas
    const injection = await post('/demo/injecter', { type: 'doublon' });
    assert.equal(injection.statut, 201);
    const essai = await post('/demo/ajouter', {
      spot: 'Grande Plage (Biarritz)', debut: '2026-11-20T09:00', duree: 0, niveau: 'low', types: ['debris'],
      scenario: [injection.corps.cas],
    });
    assert.equal(essai.statut, 201);
    const scenario = [injection.corps.cas, essai.corps.cas];
    assert.equal(await nbSessions(), 4);

    // Le contrôle les voit : même requête, mêmes règles (transaction annulée ensuite)
    const { corps: c } = await post('/controle', { scenario });
    assert.equal(c.mesures.length, 6);
    assert.deepEqual(c.anomalies.filter((a) => a.gravite === 'certaine').map((a) => a.type).sort(), ['doublon', 'incoherente']);
    assert.equal(c.avant[0].valeur, 1.7); // (3 + 2 + 1 + 0 + 3 + 1) / 6 = 1,67
    assert.equal(c.apres[0].valeur, 1.5); // (3 + 2 + 1 + 0) / 4
    assert.equal(await nbSessions(), 4);

    // La décision sur le cas rejoué est enregistrée (choix + motif), le cas lui-même ne l'est pas
    const d = await post('/decisions', {
      type: 'doublon', mesure_id: injection.corps.cas.id, decision: 'acceptee', motif: 'Double envoi',
      utilisateur: 'test', scenario,
    });
    assert.equal(d.statut, 201);
    assert.equal(d.corps.simulation, true);
    assert.equal(d.corps.mesure_id, null);
    assert.equal(d.corps.reference, injection.corps.cas.id);
    assert.equal(await nbSessions(), 4);
    const { rows: [{ n }] } = await pool.query(`SELECT COUNT(*)::int AS n FROM surf_sessions WHERE statut <> 'valide'`);
    assert.equal(n, 0); // aucune vraie session n'a changé
    // Pas de badge « corrigé » sur le résultat réel pour un cas rejoué
    assert.deepEqual(await (await fetch(`${API}/corrections`)).json(), []);
    assert.equal((await (await fetch(`${API}/journal/verifier`)).json()).ok, true);

    // Un scénario forgé est refusé ; sans DEMO_MODE, les cas rejoués n'existent pas
    assert.equal((await post('/controle', { scenario: [{ id: 'x', cas: 'injection' }] })).statut, 400);
    delete process.env.DEMO_MODE;
    assert.equal((await post('/controle', { scenario })).statut, 404);
  } finally {
    if (precedent === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = precedent;
  }
});

test('chaîne : un historique valide est intact, une modification directe en base est détectée', async () => {
  const post = (chemin, corps) =>
    fetch(API + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const verifier = async () => (await fetch(`${API}/journal/verifier`)).json();

  // Deux doublons (copies exactes des sessions 1 et 2, enregistrées plus tard), puis deux décisions par la vraie route
  await pool.query(
    `INSERT INTO surf_sessions (id, user_id, spot_id, started_at, ended_at, duration_minutes, pollution_level,
                                pollution_types, review_status, created_at, updated_at)
     SELECT CASE id WHEN $1::uuid THEN $3::uuid ELSE $4::uuid END, user_id, spot_id, started_at, ended_at,
            duration_minutes, pollution_level, pollution_types, review_status, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
     FROM surf_sessions WHERE id IN ($1, $2)`,
    [S(1), S(2), S(5), S(6)],
  );
  for (const [mesure_id, decision] of [[S(5), 'acceptee'], [S(6), 'a_verifier']]) {
    const rep = await post('/decisions', { type: 'doublon', mesure_id, decision, motif: 'test', utilisateur: 'test' });
    assert.equal(rep.status, 201);
  }
  // Le même clic une deuxième fois : refusé, pas de seconde décision
  const encore = await post('/decisions', { type: 'doublon', mesure_id: S(5), decision: 'acceptee', motif: 'test', utilisateur: 'test' });
  assert.equal(encore.status, 409);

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
