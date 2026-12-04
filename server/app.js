// =====================================================================
//  Serveur de démonstration sur la base de NEPTUNE (projet national) :
//  il affiche l'indice de pollution des spots, calculé sur les vraies tables
//  de Neptune (spots, surf_sessions), et y branche le module Data Detective.
//
//  L'application est exportée sans démarrer de serveur : index.js la lance en local,
//  api/index.js (à la racine du dépôt) la sert sur Vercel.
// =====================================================================
import express from 'express';
import pg from 'pg';
import { calculerClassement } from './resultat.js';
import { creerDetective } from './detective/index.js';
import { configDetective } from './detective.config.js';

// NUMERIC (latitude, longitude) → nombre JS au lieu de texte
pg.types.setTypeParser(1700, parseFloat);
// DATE → garder "AAAA-MM-JJ" tel quel (évite les décalages de fuseau horaire)
pg.types.setTypeParser(1082, (v) => v);

// Connexion : DATABASE_URL (base hébergée, avec SSL) ou PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE (.env)
function creerPool() {
  const url = process.env.DATABASE_URL;
  if (!url) return new pg.Pool();
  const local = ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
  // En serverless, chaque instance garde peu de connexions
  return new pg.Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, max: 3 });
}

export const pool = creerPool();
const app = express();
app.use(express.json());

// --- Route de l'application : le résultat affiché (aucun contrôle ici) ---
app.get('/api/classement', async (req, res) => {
  res.json({ classement: await calculerClassement(pool) });
});

// --- Les spots de Neptune et leurs coordonnées (pour la carte du résultat) ---
app.get('/api/spots', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT name || ' (' || city || ')' AS spot, lat, lng FROM spots ORDER BY country_code, name`,
  );
  res.json({ spots: rows });
});

// --- Module Data Detective : une seule ligne pour le brancher ---
app.use('/api/detective', creerDetective({ pool, config: configDetective }));

// Express 5 transmet ici les erreurs des routes async
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erreur: `Erreur serveur : ${err.message}` });
});

export default app;
