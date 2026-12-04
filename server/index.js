// =====================================================================
//  Serveur de démonstration sur la base de NEPTUNE (projet national) :
//  il affiche l'indice de pollution des spots, calculé sur les vraies tables
//  de Neptune (spots, surf_sessions), et y branche le module Data Detective.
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

// Lit PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE depuis .env
const pool = new pg.Pool();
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

const PORT = Number(process.env.PORT ?? 3001);
app.listen(PORT, () => console.log(`API prête sur http://localhost:${PORT}`));
