-- =====================================================================
--  Données de départ, au format de Neptune. Toutes CORRECTES : aucune anomalie.
--  Les anomalies ne sont ajoutées que pendant la démo (« Injecter une anomalie »,
--  origine = 'simulation'), puis retirées par « Réinitialiser ».
--
--  - spots : les 42 spots officiels de Neptune (prisma/seed-data/spots.json),
--    statut 'pending' comme leur script scripts/seedSpots.ts (verified: false).
--  - users : 4 surfeurs de démonstration (adresses fictives en .test, pas de mot de passe).
--  - surf_sessions : 18 sessions cohérentes avec les règles de l'entité SurfSession
--    de Neptune (durée = fin − début, entre 1 et 720 min ; niveau « none » ⇔ aucun type ;
--    review_status 'unreviewed' si modéré/fort ou chimique/bactériologique, sinon 'not_flagged' ;
--    les plus anciennes déjà validées par la modération).
-- =====================================================================

INSERT INTO users (id, email, password_hash, display_name, email_verified_at, preferred_sport, home_region, updated_at)
VALUES
  (gen_random_uuid(), 'lea@exemple.test',   'demo:pas-de-connexion', 'Léa',   CURRENT_TIMESTAMP, 'surf',      'Pays basque',  CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'mikel@exemple.test', 'demo:pas-de-connexion', 'Mikel', CURRENT_TIMESTAMP, 'surf',      'Gipuzkoa',     CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'tom@exemple.test',   'demo:pas-de-connexion', 'Tom',   CURRENT_TIMESTAMP, 'bodyboard', 'Cornouailles', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ines@exemple.test',  'demo:pas-de-connexion', 'Inês',  CURRENT_TIMESTAMP, 'sup',       'Lisbonne',     CURRENT_TIMESTAMP);

INSERT INTO spots (id, name, city, country_code, admin_area_code, lat, lng, timezone, seabed, break_type, status, updated_at)
SELECT gen_random_uuid(), name, city, country_code, admin_area_code, lat, lng, timezone,
       seabed::spot_seabed, break_type::spot_break_type, 'pending', CURRENT_TIMESTAMP
FROM (VALUES
  ('Grande Plage', 'Biarritz', 'FR', '64', 43.484, -1.561, 'Europe/Paris', 'unknown', 'beach'),
  ('Cote des Basques', 'Biarritz', 'FR', '64', 43.474, -1.568, 'Europe/Paris', 'unknown', 'beach'),
  ('Marbella', 'Biarritz', 'FR', '64', 43.465, -1.572, 'Europe/Paris', 'unknown', 'beach'),
  ('Ilbarritz', 'Bidart', 'FR', '64', 43.458, -1.578, 'Europe/Paris', 'unknown', 'beach'),
  ('Parlementia', 'Guethary', 'FR', '64', 43.425, -1.609, 'Europe/Paris', 'unknown', 'point'),
  ('Lafitenia', 'Saint-Jean-de-Luz', 'FR', '64', 43.411, -1.625, 'Europe/Paris', 'unknown', 'point'),
  ('Les Cavaliers', 'Anglet', 'FR', '64', 43.526, -1.526, 'Europe/Paris', 'unknown', 'beach'),
  ('La Barre', 'Anglet', 'FR', '64', 43.53, -1.523, 'Europe/Paris', 'unknown', 'beach'),
  ('La Graviere', 'Soorts-Hossegor', 'FR', '40', 43.668, -1.443, 'Europe/Paris', 'unknown', 'beach'),
  ('La Nord', 'Soorts-Hossegor', 'FR', '40', 43.661, -1.444, 'Europe/Paris', 'unknown', 'beach'),
  ('Les Estagnots', 'Seignosse', 'FR', '40', 43.681, -1.44, 'Europe/Paris', 'unknown', 'beach'),
  ('Le Penon', 'Seignosse', 'FR', '40', 43.704, -1.433, 'Europe/Paris', 'unknown', 'beach'),
  ('Lacanau Ocean', 'Lacanau', 'FR', '33', 45, -1.202, 'Europe/Paris', 'unknown', 'beach'),
  ('La Torche', 'Plomeur', 'FR', '29', 47.837, -4.349, 'Europe/Paris', 'unknown', 'beach'),
  ('La Palue', 'Crozon', 'FR', '29', 48.205, -4.554, 'Europe/Paris', 'unknown', 'beach'),
  ('Siouville', 'Siouville-Hague', 'FR', '50', 49.565, -1.846, 'Europe/Paris', 'unknown', 'beach'),
  ('Mundaka', 'Mundaka', 'ES', 'BI', 43.41, -2.698, 'Europe/Madrid', 'unknown', 'rivermouth'),
  ('Sopelana', 'Sopela', 'ES', 'BI', 43.387, -2.987, 'Europe/Madrid', 'unknown', 'beach'),
  ('Zurriola', 'San Sebastian', 'ES', 'SS', 43.326, -1.974, 'Europe/Madrid', 'unknown', 'beach'),
  ('Zarautz', 'Zarautz', 'ES', 'SS', 43.289, -2.166, 'Europe/Madrid', 'unknown', 'beach'),
  ('Somo', 'Ribamontan al Mar', 'ES', 'S', 43.459, -3.748, 'Europe/Madrid', 'unknown', 'beach'),
  ('Liencres', 'Pielagos', 'ES', 'S', 43.449, -3.959, 'Europe/Madrid', 'unknown', 'beach'),
  ('Rodiles', 'Villaviciosa', 'ES', 'O', 43.532, -5.381, 'Europe/Madrid', 'unknown', 'beach'),
  ('Salinas', 'Castrillon', 'ES', 'O', 43.579, -5.956, 'Europe/Madrid', 'unknown', 'beach'),
  ('Pantin', 'Valdovino', 'ES', 'C', 43.642, -8.109, 'Europe/Madrid', 'unknown', 'beach'),
  ('Razo', 'Carballo', 'ES', 'C', 43.295, -8.718, 'Europe/Madrid', 'unknown', 'beach'),
  ('Supertubos', 'Peniche', 'PT', '10', 39.341, -9.36, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Baleal', 'Peniche', 'PT', '10', 39.371, -9.336, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Praia do Norte', 'Nazare', 'PT', '10', 39.608, -9.083, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Ribeira d Ilhas', 'Ericeira', 'PT', '11', 38.987, -9.42, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Foz do Lizandro', 'Ericeira', 'PT', '11', 38.941, -9.418, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Carcavelos', 'Cascais', 'PT', '11', 38.678, -9.334, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Guincho', 'Cascais', 'PT', '11', 38.733, -9.473, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Arrifana', 'Aljezur', 'PT', '08', 37.294, -8.867, 'Europe/Lisbon', 'unknown', 'beach'),
  ('Fistral', 'Newquay', 'GB', 'CON', 50.417, -5.104, 'Europe/London', 'unknown', 'beach'),
  ('Watergate Bay', 'Newquay', 'GB', 'CON', 50.443, -5.041, 'Europe/London', 'unknown', 'beach'),
  ('Perranporth', 'Perranporth', 'GB', 'CON', 50.348, -5.156, 'Europe/London', 'unknown', 'beach'),
  ('Polzeath', 'Polzeath', 'GB', 'CON', 50.576, -4.916, 'Europe/London', 'unknown', 'beach'),
  ('Croyde', 'Croyde', 'GB', 'DEV', 51.13, -4.24, 'Europe/London', 'unknown', 'beach'),
  ('Woolacombe', 'Woolacombe', 'GB', 'DEV', 51.169, -4.215, 'Europe/London', 'unknown', 'beach'),
  ('Langland Bay', 'Swansea', 'GB', 'SWA', 51.566, -4.01, 'Europe/London', 'unknown', 'beach'),
  ('Llangennith', 'Llangennith', 'GB', 'SWA', 51.601, -4.302, 'Europe/London', 'unknown', 'beach')
) AS v(name, city, country_code, admin_area_code, lat, lng, timezone, seabed, break_type);

-- Heures locales du spot (fuseau du spot). La session est enregistrée à sa fin (created_at = ended_at).
INSERT INTO surf_sessions (id, user_id, spot_id, started_at, ended_at, duration_minutes, products_used,
                           pollution_level, pollution_types, review_status, created_at, updated_at)
SELECT gen_random_uuid(), u.id, sp.id, d.debut, d.debut + make_interval(mins => v.duree), v.duree,
       v.produits::"SessionProduct"[], v.niveau::"SessionPollutionLevel", v.types::"SessionPollutionType"[],
       v.revue::"SessionReviewStatus", d.debut + make_interval(mins => v.duree), d.debut + make_interval(mins => v.duree)
FROM (VALUES
  -- La Barre (Anglet), à l'embouchure de l'Adour : (2 + 2 + 2 + 1 + 1) / 5 = 1,6
  ('mikel@exemple.test', 'La Barre', 'Anglet', '2026-11-08 09:30', 90,  'moderate', '{chemical}',              '{sunscreen}', 'validated'),
  ('lea@exemple.test',   'La Barre', 'Anglet', '2026-11-12 15:00', 60,  'moderate', '{debris,chemical}',       '{sunscreen}', 'validated'),
  ('tom@exemple.test',   'La Barre', 'Anglet', '2026-11-16 11:00', 105, 'moderate', '{debris}',                '{}',          'validated'),
  ('ines@exemple.test',  'La Barre', 'Anglet', '2026-11-21 17:00', 45,  'low',      '{debris}',                '{}',          'not_flagged'),
  ('mikel@exemple.test', 'La Barre', 'Anglet', '2026-11-26 10:30', 80,  'low',      '{debris}',                '{sunscreen}', 'not_flagged'),
  -- Grande Plage (Biarritz) : (3 + 2 + 1 + 0) / 4 = 1,5
  ('lea@exemple.test',   'Grande Plage', 'Biarritz', '2026-11-14 09:00', 90,  'high',     '{debris,bacteriological}', '{sunscreen}', 'validated'),
  ('mikel@exemple.test', 'Grande Plage', 'Biarritz', '2026-11-18 16:30', 60,  'moderate', '{debris}',                 '{}',          'validated'),
  ('tom@exemple.test',   'Grande Plage', 'Biarritz', '2026-11-22 10:00', 120, 'low',      '{debris}',                 '{}',          'not_flagged'),
  ('ines@exemple.test',  'Grande Plage', 'Biarritz', '2026-11-27 08:15', 75,  'none',     '{}',                       '{sunscreen}', 'not_flagged'),
  -- Zurriola (San Sebastian) : (2 + 1 + 1) / 3 = 1,3
  ('mikel@exemple.test', 'Zurriola', 'San Sebastian', '2026-11-09 12:00', 90, 'moderate', '{debris}', '{}',          'validated'),
  ('lea@exemple.test',   'Zurriola', 'San Sebastian', '2026-11-19 09:45', 60, 'low',      '{debris}', '{sunscreen}', 'not_flagged'),
  ('tom@exemple.test',   'Zurriola', 'San Sebastian', '2026-11-25 14:00', 70, 'low',      '{debris}', '{}',          'not_flagged'),
  -- Carcavelos (Cascais) : (1 + 1 + 0) / 3 = 0,7
  ('ines@exemple.test',  'Carcavelos', 'Cascais', '2026-11-10 08:00', 90,  'low',  '{debris}', '{}',          'not_flagged'),
  ('ines@exemple.test',  'Carcavelos', 'Cascais', '2026-11-17 18:00', 60,  'low',  '{debris}', '{sunscreen}', 'not_flagged'),
  ('tom@exemple.test',   'Carcavelos', 'Cascais', '2026-11-24 09:00', 120, 'none', '{}',       '{}',          'not_flagged'),
  -- Fistral (Newquay) : (0 + 1 + 0) / 3 = 0,3
  ('tom@exemple.test',   'Fistral', 'Newquay', '2026-11-11 08:30', 60, 'none', '{}',       '{}',          'not_flagged'),
  ('lea@exemple.test',   'Fistral', 'Newquay', '2026-11-20 13:00', 90, 'low',  '{debris}', '{sunscreen}', 'not_flagged'),
  ('mikel@exemple.test', 'Fistral', 'Newquay', '2026-11-28 10:00', 75, 'none', '{}',       '{}',          'not_flagged')
) AS v(email, spot, ville, heure_locale, duree, niveau, types, produits, revue)
JOIN users u  ON u.email = v.email
JOIN spots sp ON sp.name = v.spot AND sp.city = v.ville
CROSS JOIN LATERAL (SELECT (v.heure_locale::timestamp AT TIME ZONE sp.timezone) AS debut) d;
