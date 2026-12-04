// =====================================================================
//  Met en ligne la base de démonstration : une base PostgreSQL hébergée (Neon, Supabase…)
//  reçoit le schéma de Neptune, ses données de développement et les ajouts du module.
//
//  Usage (depuis server/) :
//    node --env-file=.env --env-file=.env.enligne scripts/deployer-en-ligne.mjs
//
//  - .env          : la base locale de Neptune (PGHOST, PGDATABASE… ; source des données)
//  - .env.enligne  : DATABASE_URL_EN_LIGNE=postgresql://… (la base hébergée ; jamais commitée)
//
//  Étapes, toutes relançables :
//    1. les migrations de Neptune (prisma migrate deploy, dans neptune-be) ;
//    2. les spots, les sessions et les seuls surfeurs qui les ont signalées (comptes de développement
//       de Neptune ; mot de passe rendu inutilisable) ;
//    3. nos ajouts : db/resultat-indice.sql puis db/migration-detective.sql ;
//    4. le classement obtenu, pour vérifier.
//  L'adresse de la base n'est jamais affichée.
// =====================================================================
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { calculerClassement } from '../resultat.js';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '../..');
const neptuneBe = resolve(process.env.NEPTUNE_BE ?? resolve(racine, '../neptune/neptune-be'));
const cible = process.env.DATABASE_URL_EN_LIGNE;

if (!cible) {
  console.error('DATABASE_URL_EN_LIGNE manquant : le mettre dans server/.env.enligne (voir README, section 3).');
  process.exit(1);
}
const hote = (() => {
  try {
    return new URL(cible).hostname;
  } catch {
    console.error('DATABASE_URL_EN_LIGNE n’est pas une adresse postgresql://… valide.');
    process.exit(1);
  }
})();
console.log(`Base en ligne : ${hote}`);

// 1. Schéma de Neptune, par ses propres migrations
if (!existsSync(resolve(neptuneBe, 'prisma/migrations'))) {
  console.error(`neptune-be introuvable (${neptuneBe}). Indiquer son dossier avec NEPTUNE_BE=…`);
  process.exit(1);
}
console.log('1/4 Migrations de Neptune (prisma migrate deploy)…');
// Les migrations passent par la connexion directe : l'adresse « -pooler » de Neon (PgBouncer) ne les supporte pas
const directe = (() => {
  const u = new URL(cible);
  u.hostname = u.hostname.replace('-pooler.', '.');
  return u.toString();
})();
// Commande fixe, sans aucune valeur saisie : l'adresse passe par l'environnement seulement
const migration = spawnSync('npx prisma migrate deploy', {
  cwd: neptuneBe,
  env: { ...process.env, DATABASE_URL: directe },
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: true,
  encoding: 'utf8',
});
// Prisma peut répéter l'adresse : on la masque avant d'afficher
const masquer = (t) => (t ?? '').split(cible).join('<base en ligne>').split(directe).join('<base en ligne>');
if (migration.status !== 0) {
  console.error(masquer(migration.stdout) + masquer(migration.stderr));
  process.exit(1);
}
console.log(masquer(migration.stdout).trim().split('\n').slice(-2).join('\n'));

const source = new pg.Pool(); // PGHOST, PGDATABASE… de .env
// Les bases hébergées exigent SSL ; une base locale (pour essayer le script) non
const local = ['localhost', '127.0.0.1'].includes(hote);
const enLigne = new pg.Pool({ connectionString: cible, ssl: local ? false : { rejectUnauthorized: false } });

// Copie des lignes : mêmes colonnes des deux côtés ; une ligne déjà présente est laissée telle quelle
async function copier(client, table, lignes) {
  if (!lignes.length) return 0;
  const colonnes = Object.keys(lignes[0]);
  const liste = colonnes.map((c) => `"${c}"`).join(', ');
  let n = 0;
  for (const ligne of lignes) {
    const valeurs = colonnes.map((c) => ligne[c]);
    const params = colonnes.map((_, i) => `$${i + 1}`).join(', ');
    const r = await client.query(`INSERT INTO ${table} (${liste}) VALUES (${params}) ON CONFLICT (id) DO NOTHING`, valeurs);
    n += r.rowCount;
  }
  return n;
}

try {
  // 2. Les données : on lit la base locale (sans nos colonnes, ajoutées à l'étape 3)
  console.log('2/4 Données de Neptune…');
  const { rows: users } = await source.query(
    `SELECT id, email, '!compte-de-demo-sans-connexion' AS password_hash, status, created_at, updated_at,
            display_name, email_verified_at, platform_role
     FROM users WHERE id IN (SELECT DISTINCT user_id FROM surf_sessions WHERE user_id IS NOT NULL)`,
  );
  const ext = users.filter((u) => !u.email.endsWith('@neptune.local'));
  if (ext.length) {
    console.error(`Arrêt : ${ext.length} surfeur(s) sans adresse @neptune.local. Seuls les comptes de démo partent en ligne.`);
    process.exit(1);
  }
  const { rows: spots } = await source.query(
    `SELECT id, name, city, country_code, admin_area_code, lat, lng, timezone, seabed, break_type, status,
            NULL::uuid AS submitted_by, NULL::uuid AS verified_by, created_at, updated_at FROM spots`,
  );
  const { rows: sessions } = await source.query(
    `SELECT id, user_id, spot_id, started_at, ended_at, duration_minutes, swimmers_count, watermen_count,
            fishing_boats_count, leisure_boats_count, sailing_boats_count, products_used, products_other,
            pollution_level, pollution_types, notes, forecast_at_session, review_status, health_reminder_sent_at,
            created_at, updated_at
     FROM surf_sessions WHERE origine = 'reelle'`,
  );

  const client = await enLigne.connect();
  try {
    await client.query('BEGIN');
    const nU = await copier(client, 'users', users);
    const nSp = await copier(client, 'spots', spots);
    const nSe = await copier(client, 'surf_sessions', sessions);
    await client.query('COMMIT');
    console.log(`   ajoutés : ${nU} surfeurs, ${nSp} spots, ${nSe} sessions (sur ${users.length}, ${spots.length}, ${sessions.length})`);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }

  // 3. Nos ajouts, additifs et relançables
  console.log('3/4 Ajouts du module Data Detective…');
  for (const f of ['db/resultat-indice.sql', 'db/migration-detective.sql']) {
    await enLigne.query(readFileSync(resolve(racine, f), 'utf8'));
    console.log(`   ${f}`);
  }

  // 4. Vérification
  console.log('4/4 Classement obtenu sur la base en ligne :');
  for (const l of await calculerClassement(enLigne)) {
    console.log(`   ${l.rang}. ${l.spot} : ${Number(l.indice).toFixed(1).replace('.', ',')} (${l.nb_sessions} sessions)`);
  }
  const { rows: [t] } = await enLigne.query('SELECT count(*)::int AS n FROM surf_sessions');
  console.log(`Terminé : ${t.n} sessions en ligne.`);
} finally {
  await source.end();
  await enLigne.end();
}
