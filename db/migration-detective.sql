-- =====================================================================
--  Module Data Detective : ajouts à la base de Neptune.
--  ⚠️ Uniquement des AJOUTS : aucune colonne ni donnée existante n'est supprimée
--  ou modifiée. À lancer une fois sur la base de l'équipe (après resultat-indice.sql).
--  Côté Neptune, ce sera une migration Prisma additive (voir CHECKLIST-JURY.md).
-- =====================================================================

-- statut  : 'valide' | 'ignoree' (correction acceptée) | 'a_verifier' (laissée à vérifier)
-- origine : 'reelle' | 'simulation'. Un cas rejoué pendant la démo n'est JAMAIS enregistré :
--           il n'existe que dans une transaction annulée (ROLLBACK) le temps du contrôle.
ALTER TABLE surf_sessions ADD COLUMN IF NOT EXISTS statut  VARCHAR(20) NOT NULL DEFAULT 'valide';
ALTER TABLE surf_sessions ADD COLUMN IF NOT EXISTS origine VARCHAR(20) NOT NULL DEFAULT 'reelle';

-- ---------------------------------------------------------------------
-- Ce que le contrôle LIT : les sessions prises en compte par l'indice
-- (les sessions rejetées par la modération de Neptune n'en font pas partie),
-- avec le spot, le surfeur et le score en clair. Lecture seule : les décisions
-- écrivent dans surf_sessions.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW detective_sessions AS
SELECT s.id,
       sp.name || ' (' || sp.city || ')'                AS spot,
       score_pollution(s.pollution_level)               AS score,
       u.display_name                                   AS surfeur,
       to_char(s.started_at AT TIME ZONE sp.timezone, 'YYYY-MM-DD HH24:MI') AS debut_local,
       CASE s.pollution_level
         WHEN 'none' THEN 'aucune' WHEN 'low' THEN 'faible'
         WHEN 'moderate' THEN 'modérée' WHEN 'high' THEN 'forte'
       END                                              AS niveau,
       -- NULL = information manquante : un niveau de pollution sans aucun type
       CASE
         WHEN COALESCE(cardinality(s.pollution_types), 0) > 0 THEN
           (SELECT string_agg(CASE t WHEN 'debris' THEN 'déchets' WHEN 'chemical' THEN 'chimique'
                                     WHEN 'bacteriological' THEN 'bactériologique' END, ', ')
            FROM unnest(s.pollution_types) AS t)
         WHEN s.pollution_level = 'none' THEN 'aucun'
       END                                              AS types_pollution,
       EXTRACT(EPOCH FROM s.started_at) / 60            AS debut_en_minutes,
       s.user_id, s.spot_id, s.started_at, s.ended_at, s.duration_minutes,
       s.pollution_level, s.pollution_types, s.review_status, s.created_at,
       s.statut, s.origine
FROM surf_sessions s
JOIN spots sp     ON sp.id = s.spot_id
LEFT JOIN users u ON u.id = s.user_id
WHERE s.review_status <> 'rejected';

-- Historique des décisions. Chaque ligne est signée (HMAC-SHA256, secret côté serveur)
-- et contient la signature de la précédente : toute modification après coup casse la
-- chaîne et devient visible (« tamper-evident »).
CREATE TABLE IF NOT EXISTS detective_decisions (
    id              SERIAL PRIMARY KEY,
    numero          INTEGER      NOT NULL UNIQUE,  -- position dans la chaîne : 1, 2, 3…
    utilisateur     VARCHAR(60)  NOT NULL,
    mesure_id       UUID         REFERENCES surf_sessions(id),  -- la session concernée (NULL pour un cas rejoué)
    reference       VARCHAR(64)  NOT NULL,     -- l'identifiant de la ligne jugée (réelle ou cas rejoué)
    simulation      BOOLEAN      NOT NULL DEFAULT false,  -- true : décision prise sur un cas rejoué (démo)
    groupe          VARCHAR(220),          -- le spot concerné, ex. « Grande Plage (Biarritz) »
    type            VARCHAR(20),           -- 'doublon' | 'manquante' | 'incoherente' | 'quasi_doublon'
    regle           TEXT,                  -- la règle appliquée, en clair
    description     TEXT,                  -- ex. « Session #3f2a9c1e : doublon de la session #a1b2c3d4 »
    avant           TEXT,                  -- résultat avant correction
    apres           TEXT,                  -- résultat estimé après correction
    decision        VARCHAR(20),           -- 'acceptee' | 'a_verifier'
    motif           TEXT         NOT NULL,
    date            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    hash_precedent  CHAR(64)     NOT NULL,
    hash            CHAR(64)     NOT NULL,
    empreinte_donnees CHAR(64)              -- SHA-256 des sessions « id:score » au moment de la décision
);
