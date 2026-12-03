-- =====================================================================
--  Le RÉSULTAT affiché : l'indice de pollution d'un spot.
--
--  Neptune enregistre, pour chaque session, le niveau de pollution ressenti
--  (pollution_level : none / low / moderate / high). L'indice d'un spot est la
--  moyenne de ces niveaux, convertis en score par la fonction ci-dessous.
--
--  Cette fonction est LA seule définition du score : elle est utilisée par la
--  requête du résultat (server/resultat.js) ET par la vue lue par le contrôle
--  (migration-detective.sql). Le calcul affiché et le calcul vérifié ne peuvent
--  donc pas diverger.
-- =====================================================================
CREATE OR REPLACE FUNCTION score_pollution(niveau "SessionPollutionLevel")
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE niveau
           WHEN 'none'     THEN 0
           WHEN 'low'      THEN 1
           WHEN 'moderate' THEN 2
           WHEN 'high'     THEN 3
         END
$$;
