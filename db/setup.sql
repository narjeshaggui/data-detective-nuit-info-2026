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

-- ---------------------------------------------------------------------
-- 1. La table de l'application (telle que l'équipe pourrait l'avoir)
-- ---------------------------------------------------------------------
CREATE TABLE mesures (
    id           SERIAL PRIMARY KEY,
    mer          VARCHAR(50),
    station      VARCHAR(100),
    latitude     NUMERIC(8,5),
    longitude    NUMERIC(8,5),
    polluant     VARCHAR(50),
    niveau       INTEGER,          -- indice de pollution de 0 à 100
    date_mesure  DATE
);

-- ---------------------------------------------------------------------
-- 2. Les ajouts du module Data Detective (même fichier qu'à l'intégration)
-- ---------------------------------------------------------------------
\ir migration-detective.sql

-- ---------------------------------------------------------------------
-- 3. Les données de départ (correctes, sans anomalie)
-- ---------------------------------------------------------------------
\ir seed.sql

-- Classement attendu :
--   1. Mer Noire 63,0 · 2. Méditerranée 62,0 · 3. Mer du Nord 53,5
--   4. Mer Baltique 48,5 · 5. Mer Rouge 42,0
-- « Injecter une anomalie » (doublon) copie la mesure la plus haute de la 2e mer
-- (Golfe de Gabès, 78) : la Méditerranée passe à 65,2 et devient 1ère.
SELECT mer, ROUND(AVG(niveau), 1) AS niveau_moyen, COUNT(niveau) AS nb_mesures
FROM mesures
WHERE statut <> 'ignoree'
GROUP BY mer
ORDER BY niveau_moyen DESC;
