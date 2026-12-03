-- Données de départ : 13 mesures correctes, sans anomalie.
-- Le contrôle Data Detective reste actif : si une donnée en double, manquante
-- ou impossible arrive dans la base, il la détectera à la vérification suivante.
INSERT INTO mesures (mer, station, latitude, longitude, polluant, niveau, date_mesure) VALUES
-- Méditerranée (moyenne 62,0)
('Méditerranée', 'Golfe de Gabès',     34.00000,  10.40000, 'Phosphates', 78, '2026-11-10'),
('Méditerranée', 'Golfe de Naples',    40.80000,  14.20000, 'Plastique',  60, '2026-11-12'),
('Méditerranée', 'Détroit de Sicile',  37.20000,  11.50000, 'Pétrole',    52, '2026-11-15'),
('Méditerranée', 'Baie de Marseille',  43.28000,   5.33000, 'Plastique',  58, '2026-11-20'),
-- Mer Noire (moyenne 63,0)
('Mer Noire',    'Odessa',             46.45000,  30.80000, 'Pétrole',    61, '2026-11-08'),
('Mer Noire',    'Varna',              43.20000,  27.95000, 'Plastique',  65, '2026-11-14'),
('Mer Noire',    'Batoumi',            41.65000,  41.60000, 'Métaux',     63, '2026-11-21'),
-- Mer du Nord (moyenne 53,5)
('Mer du Nord',  'Rotterdam',          51.95000,   4.00000, 'Métaux',     52, '2026-11-05'),
('Mer du Nord',  'Helgoland',          54.18000,   7.88000, 'Plastique',  55, '2026-11-18'),
-- Mer Baltique (moyenne 48,5)
('Mer Baltique', 'Gdańsk',             54.40000,  18.70000, 'Engrais',    47, '2026-11-09'),
('Mer Baltique', 'Riga',               57.00000,  24.00000, 'Engrais',    50, '2026-11-16'),
-- Mer Rouge (moyenne 42,0)
('Mer Rouge',    'Djeddah',            21.50000,  39.10000, 'Pétrole',    40, '2026-11-07'),
('Mer Rouge',    'Hurghada',           27.25000,  33.85000, 'Plastique',  44, '2026-11-19');
