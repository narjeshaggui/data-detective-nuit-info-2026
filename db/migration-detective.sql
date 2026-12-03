-- =====================================================================
--  Module Data Detective : ajouts à la base de l'application.
--  ⚠️ Uniquement des AJOUTS : aucune colonne ni donnée existante n'est supprimée.
--  À lancer une fois sur la base de l'équipe au moment de l'intégration
--  (adapter « mesures » si leur table porte un autre nom).
-- =====================================================================

-- statut  : 'valide' | 'ignoree' (correction acceptée) | 'a_verifier' (laissée à vérifier)
-- origine : 'reelle' | 'simulation' (ajoutée par « Injecter une anomalie » pendant la démo)
ALTER TABLE mesures ADD COLUMN IF NOT EXISTS statut  VARCHAR(20) NOT NULL DEFAULT 'valide';
ALTER TABLE mesures ADD COLUMN IF NOT EXISTS origine VARCHAR(20) NOT NULL DEFAULT 'reelle';

-- Historique des décisions. Chaque ligne est signée (HMAC-SHA256, secret côté serveur)
-- et contient la signature de la précédente : toute modification après coup casse la
-- chaîne et devient visible (« tamper-evident »).
CREATE TABLE IF NOT EXISTS detective_decisions (
    id              SERIAL PRIMARY KEY,
    numero          INTEGER      NOT NULL UNIQUE,  -- position dans la chaîne : 1, 2, 3…
    utilisateur     VARCHAR(60)  NOT NULL,
    mesure_id       INTEGER      REFERENCES mesures(id),
    groupe          VARCHAR(100),          -- ex. la mer concernée
    type            VARCHAR(20),           -- 'doublon' | 'manquante' | 'incoherente'
    regle           TEXT,                  -- la règle appliquée, en clair
    description     TEXT,                  -- ex. « Mesure #14 : doublon de la mesure #1 »
    avant           TEXT,                  -- résultat avant correction
    apres           TEXT,                  -- résultat estimé après correction
    decision        VARCHAR(20),           -- 'acceptee' | 'a_verifier'
    motif           TEXT         NOT NULL,
    date            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    hash_precedent  CHAR(64)     NOT NULL,
    hash            CHAR(64)     NOT NULL,
    empreinte_donnees CHAR(64)              -- SHA-256 des mesures « id:valeur » au moment de la décision
);

-- Bases déjà migrées avec une version précédente du module (ajouts seulement)
ALTER TABLE detective_decisions ADD COLUMN IF NOT EXISTS numero INTEGER;
ALTER TABLE detective_decisions ADD COLUMN IF NOT EXISTS empreinte_donnees CHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS detective_decisions_numero_unique ON detective_decisions (numero);
