-- =====================================================================
--  Base "pollution" — Nuit de l'Info 2026 / défi Data Detective
--  Lancer avec :  psql -U postgres -f C:\dev\nuitinfo\db\setup.sql
--  ⚠️ Recrée la base à zéro à chaque exécution.
-- =====================================================================

-- WITH (FORCE) : fonctionne même si l'API est encore connectée (PostgreSQL 13+)
SET client_min_messages = warning;
DROP DATABASE IF EXISTS pollution WITH (FORCE);
CREATE DATABASE pollution;
\c pollution
SET client_encoding = 'UTF8';
SET client_min_messages = warning;

-- 1. Les tables du projet national Neptune (DDL identique à leurs migrations)
\ir neptune-schema.sql

-- 2. Le résultat affiché : l'indice de pollution d'un spot (une seule définition du score)
\ir resultat-indice.sql

-- 3. Les ajouts du module Data Detective (additifs, même fichier qu'à l'intégration)
\ir migration-detective.sql

-- 4. Les données de départ (correctes, sans anomalie)
\ir neptune-seed.sql

-- Classement attendu :
--   1. La Barre (Anglet) 1,6 · 2. Grande Plage (Biarritz) 1,5 · 3. Zurriola (San Sebastian) 1,3
--   4. Carcavelos (Cascais) 0,7 · 5. Fistral (Newquay) 0,3
-- « Injecter une anomalie » (doublon) copie la session la plus polluée du 2e spot
-- (Grande Plage, niveau fort = 3) : Grande Plage passe à 1,8 et devient 1er.
SELECT sp.name || ' (' || sp.city || ')' AS spot,
       ROUND(AVG(score_pollution(s.pollution_level)), 1) AS indice,
       COUNT(*) AS nb_sessions
FROM surf_sessions s
JOIN spots sp ON sp.id = s.spot_id
WHERE s.statut <> 'ignoree' AND s.review_status <> 'rejected'
GROUP BY sp.id, sp.name, sp.city
ORDER BY indice DESC, spot;
