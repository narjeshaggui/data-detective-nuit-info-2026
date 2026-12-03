-- =====================================================================
--  Schéma du projet national NEPTUNE (github.com/YoussefAchraf/neptune-be, branche dev)
--
--  Copie EXACTE du DDL généré par leurs migrations Prisma, dans leur état final :
--    20261122050618_init + 20261203181155_neptune_auth_core  → users
--    20261203211042_spots                                     → spots
--    20261203214808_surf_sessions                             → surf_sessions
--  Seules les 3 tables utiles au résultat contrôlé sont reprises (pas les jetons,
--  les prévisions ni l'audit des exports). Ne rien modifier ici : les ajouts du
--  module Data Detective sont dans migration-detective.sql, et ils sont ADDITIFS.
--  Les identifiants sont des UUID générés par l'application (pas de valeur par défaut).
-- =====================================================================

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TYPE "user_status" AS ENUM ('active', 'disabled');
CREATE TYPE "platform_role" AS ENUM ('waterman', 'moderator', 'super_admin');
CREATE TYPE "water_sport" AS ENUM ('surf', 'bodyboard', 'kitesurf', 'windsurf', 'sup', 'swim', 'other');

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "status" "user_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deletion_requested_at" TIMESTAMPTZ(3),
    "display_name" VARCHAR(50) NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "health_consent_at" TIMESTAMPTZ(3),
    "health_consent_version" VARCHAR(20),
    "home_region" VARCHAR(100),
    "platform_role" "platform_role" NOT NULL DEFAULT 'waterman',
    "preferred_sport" "water_sport",

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_created_at_idx" ON "users"("created_at" DESC);

-- ---------------------------------------------------------------------
-- spots
-- ---------------------------------------------------------------------
CREATE TYPE "spot_seabed" AS ENUM ('sand', 'rock', 'reef', 'mixed', 'unknown');
CREATE TYPE "spot_break_type" AS ENUM ('beach', 'reef', 'point', 'rivermouth', 'other');
CREATE TYPE "spot_status" AS ENUM ('pending', 'verified', 'rejected');

CREATE TABLE "spots" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "country_code" CHAR(2) NOT NULL,
    "admin_area_code" VARCHAR(10) NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "timezone" TEXT NOT NULL,
    "seabed" "spot_seabed" NOT NULL,
    "break_type" "spot_break_type" NOT NULL,
    "status" "spot_status" NOT NULL DEFAULT 'pending',
    "submitted_by" UUID,
    "verified_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "spots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "spots_status_lat_lng_idx" ON "spots"("status", "lat", "lng");
CREATE INDEX "spots_submitted_by_idx" ON "spots"("submitted_by");
CREATE INDEX "spots_verified_by_idx" ON "spots"("verified_by");
CREATE UNIQUE INDEX "spots_country_code_city_name_key" ON "spots"("country_code", "city", "name");
ALTER TABLE "spots" ADD CONSTRAINT "spots_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "spots" ADD CONSTRAINT "spots_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------
-- surf_sessions : une session = un signalement de pollution sur un spot
-- ---------------------------------------------------------------------
CREATE TYPE "SessionProduct" AS ENUM ('sunscreen', 'perfume_deodorant', 'moisturizer', 'makeup', 'fuel', 'cigarettes', 'fertilizers_pesticides', 'paints', 'other');
CREATE TYPE "SessionPollutionLevel" AS ENUM ('none', 'low', 'moderate', 'high');
CREATE TYPE "SessionPollutionType" AS ENUM ('debris', 'chemical', 'bacteriological');
CREATE TYPE "SessionReviewStatus" AS ENUM ('not_flagged', 'unreviewed', 'validated', 'rejected');

CREATE TABLE "surf_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "spot_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "swimmers_count" INTEGER,
    "watermen_count" INTEGER,
    "fishing_boats_count" INTEGER,
    "leisure_boats_count" INTEGER,
    "sailing_boats_count" INTEGER,
    "products_used" "SessionProduct"[],
    "products_other" VARCHAR(100),
    "pollution_level" "SessionPollutionLevel" NOT NULL,
    "pollution_types" "SessionPollutionType"[],
    "notes" VARCHAR(500),
    "forecast_at_session" JSONB,
    "review_status" "SessionReviewStatus" NOT NULL,
    "health_reminder_sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "surf_sessions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "surf_sessions_user_id_started_at_id_idx" ON "surf_sessions"("user_id", "started_at" DESC, "id" DESC);
CREATE INDEX "surf_sessions_spot_id_started_at_idx" ON "surf_sessions"("spot_id", "started_at");
ALTER TABLE "surf_sessions" ADD CONSTRAINT "surf_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "surf_sessions" ADD CONSTRAINT "surf_sessions_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "surf_sessions_unreviewed_idx" ON "surf_sessions" ("created_at") WHERE "review_status" = 'unreviewed';
CREATE INDEX "surf_sessions_reminder_idx" ON "surf_sessions" ("ended_at") WHERE "health_reminder_sent_at" IS NULL;
