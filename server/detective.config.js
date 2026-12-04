// =====================================================================
//  Configuration du module Data Detective pour NEPTUNE (sessions de surf).
//  À l'intégration, c'est le seul fichier à adapter à la base de l'équipe.
// =====================================================================
import { calculerClassement, REQUETE_CLASSEMENT } from './resultat.js';

const NIVEAUX = ['none', 'low', 'moderate', 'high'];
const TYPES_POLLUTION = ['debris', 'chemical', 'bacteriological'];
const NIVEAUX_FR = { none: 'aucune', low: 'faible', moderate: 'modérée', high: 'forte' };

export const configDetective = {
  // Ce que le contrôle LIT : la vue des sessions prises en compte (db/migration-detective.sql)
  table: 'detective_sessions',
  // Où les décisions ÉCRIVENT le statut, et où la démo ajoute ses cas simulés : la vraie table de Neptune
  tableEcriture: 'surf_sessions',
  id: 'id',
  ordre: 'created_at', // la session enregistrée en premier est l'originale, les suivantes sont des copies
  groupe: 'spot', // ce qui est classé
  valeur: 'score', // ce qui est moyenné (score_pollution du niveau signalé)

  // Le résultat affiché : la fonction de l'application (la même partout)
  calculer: calculerClassement,
  requeteResultat: REQUETE_CLASSEMENT,
  resultat: { groupe: 'spot', valeur: 'indice', nb: 'nb_sessions', somme: 'somme' },
  regleCalcul:
    'Indice d’un spot = somme des scores des sessions ÷ nombre de sessions. Score d’une session = niveau de ' +
    'pollution signalé par le surfeur : aucune = 0, faible = 1, modérée = 2, forte = 3. Les sessions rejetées ' +
    'par la modération de Neptune et celles écartées par une correction acceptée ne sont pas comptées.',

  // Les 3 règles de contrôle (une par type de problème cité dans le défi), sur les vraies colonnes de Neptune
  // 1. Doublon : le même formulaire envoyé deux fois
  doublon: ['user_id', 'spot_id', 'started_at', 'ended_at', 'pollution_level', 'pollution_types'],
  // 2. Donnée manquante : types_pollution est vide quand un niveau de pollution est signalé
  obligatoires: ['score', 'started_at', 'ended_at', 'types_pollution'],
  // 3. Valeur impossible : les mêmes limites que la validation de l'entité SurfSession de Neptune
  bornes: { duration_minutes: [1, 720] },
  pasDansLeFutur: ['started_at'],
  incoherences: [
    {
      regle: 'duration_minutes = fin − début',
      raison: 'duration_minutes différent de fin − début',
      condition: 'duration_minutes <> EXTRACT(EPOCH FROM (ended_at - started_at)) / 60',
    },
    {
      regle: 'aucun type de pollution si le niveau est « aucune »',
      raison: 'niveau « aucune » mais des types de pollution signalés',
      condition: "pollution_level = 'none' AND COALESCE(cardinality(pollution_types), 0) > 0",
    },
  ],

  // Règle « suspecte » : doublon probable (jamais corrigé automatiquement).
  // TOLÉRANCE = 10 minutes : un surfeur ne commence pas deux sessions sur le même spot à
  // moins de 10 minutes d'écart ; au-delà, deux sessions distinctes deviennent plausibles.
  quasiDoublon: {
    cles: ['user_id', 'spot_id'],
    colonne: 'debut_en_minutes',
    tolerance: 10,
    regle:
      'Deux sessions du même surfeur (user_id) sur le même spot (spot_id) qui commencent à moins de 10 minutes ' +
      'd’écart sont peut-être la même session envoyée deux fois. Soupçon seulement : un humain doit confirmer.',
  },

  // Affichage
  libelles: { groupe: 'Spot', valeur: 'Score', resultat: 'Indice moyen', element: 'session' },
  etiquette: 'surfeur', // ce qui nomme une session dans les explications (« la session #3f2a9c1e (Léa) »)
  colonnes: [
    { cle: 'surfeur', libelle: 'Surfeur' },
    { cle: 'debut_local', libelle: 'Début (heure locale)' },
    { cle: 'duration_minutes', libelle: 'Durée (min)', nombre: true },
    { cle: 'niveau', libelle: 'Niveau' },
    { cle: 'score', libelle: 'Score', nombre: true },
    { cle: 'types_pollution', libelle: 'Types' },
  ],

  // Ce que le contrôle ne peut PAS détecter (l'honnêteté renforce la confiance)
  limites: [
    'Un niveau plausible mais faux (« faible » au lieu de « modérée ») passe toutes les règles.',
    'Un surfeur qui sous-estime ou exagère toujours la pollution n’est pas détecté.',
    'Une session jamais enregistrée (aucune ligne dans la base) n’est pas détectée.',
    'Le niveau signalé est un ressenti : le contrôle vérifie la cohérence des données, pas la vérité.',
    'Le contrôle propose, c’est l’humain qui décide.',
  ],

  // ------------------------------------------------------------------
  // Outils de démo (DEMO_MODE=true) : comment fabriquer un cas simulé.
  // Une copie reprend toutes les colonnes de la session source, sauf celles listées.
  // Les valeurs sont des expressions SQL évaluées sur la session source.
  // ------------------------------------------------------------------
  // created_at = l'instant d'ajout (clock_timestamp avance même dans une transaction) : l'ordre d'arrivée
  // des cas rejoués est respecté, la copie vient toujours après l'originale
  copie: { exclues: [], valeurs: { created_at: 'clock_timestamp()', updated_at: 'CURRENT_TIMESTAMP' } },
  injections: {
    doublon: { valeurs: {}, description: 'copie exacte de la session {source} (formulaire envoyé deux fois)' },
    manquante: {
      // Le lendemain, pour ne pas ressembler à un doublon ; le niveau est gardé, les types disparaissent
      valeurs: {
        started_at: "started_at + interval '1 day'",
        ended_at: "ended_at + interval '1 day'",
        pollution_types: `'{}'::"SessionPollutionType"[]`,
      },
      description: 'copie de la session {source}, le lendemain, sans type de pollution',
    },
    incoherente: {
      valeurs: {
        started_at: "date_trunc('hour', CURRENT_TIMESTAMP) + interval '2 days'",
        ended_at: "date_trunc('hour', CURRENT_TIMESTAMP) + interval '2 days' + make_interval(mins => duration_minutes)",
      },
      description: 'copie de la session {source}, datée dans 2 jours : impossible',
    },
  },

  // « Essayez vous-même » : valeurs de départ du formulaire = une vraie session de la base (la plus récente
  // qui compte dans l'indice). Envoyées telles quelles, elles créent donc un vrai doublon, quelle que soit la base.
  async modeleEssai(db) {
    const { rows: [m] } = await db.query(
      `SELECT sp.name || ' (' || sp.city || ')' AS spot,
              to_char(s.started_at AT TIME ZONE sp.timezone, 'YYYY-MM-DD"T"HH24:MI') AS debut,
              s.duration_minutes AS duree, s.pollution_level::text AS niveau, s.pollution_types::text[] AS types
       FROM surf_sessions s JOIN spots sp ON sp.id = s.spot_id
       WHERE s.origine = 'reelle' AND s.statut = 'valide' AND s.review_status <> 'rejected'
         AND cardinality(s.pollution_types) > 0
       ORDER BY s.started_at DESC LIMIT 1`,
    );
    return m ?? null;
  },

  // « Essayez vous-même » : transforme la saisie du jury en une session de Neptune.
  // Renvoie { erreur } ou { valeurs, groupe, description }. Les valeurs impossibles sont
  // volontairement acceptées : c'est le contrôle qui doit les trouver.
  async preparerEssai(db, corps) {
    const { spot, debut, duree, niveau, types } = corps ?? {};
    const libelle = typeof spot === 'string' ? spot.trim() : '';
    if (!libelle) return { erreur: 'Le spot est obligatoire.' };
    if (typeof debut !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(debut)) {
      return { erreur: 'Début invalide : date et heure attendues.' };
    }
    if (!Number.isInteger(duree) || Math.abs(duree) > 100_000) {
      return { erreur: 'La durée doit être un nombre entier de minutes.' };
    }
    if (!NIVEAUX.includes(niveau)) return { erreur: 'Niveau de pollution inconnu.' };
    if (!Array.isArray(types) || types.some((t) => !TYPES_POLLUTION.includes(t)) || new Set(types).size !== types.length) {
      return { erreur: 'Types de pollution invalides.' };
    }

    const { rows: [lieu] } = await db.query(
      `SELECT id, timezone, ($2::timestamp AT TIME ZONE timezone) AS debut,
              ($2::timestamp AT TIME ZONE timezone) + make_interval(mins => $3) AS fin
       FROM spots WHERE name || ' (' || city || ')' = $1`,
      [libelle, debut, duree],
    );
    if (!lieu) return { erreur: `Spot inconnu : « ${libelle} ». Choisissez un spot de la liste.` };

    // Le surfeur est repris de la session réelle la plus proche sur ce spot : un vrai doublon est ainsi reconnu
    const { rows: [modele] } = await db.query(
      `SELECT s.user_id, u.display_name FROM surf_sessions s LEFT JOIN users u ON u.id = s.user_id
       WHERE s.spot_id = $1 AND s.origine = 'reelle'
       ORDER BY ABS(EXTRACT(EPOCH FROM (s.started_at - $2::timestamptz))), s.created_at LIMIT 1`,
      [lieu.id, lieu.debut],
    );
    const signale = niveau === 'moderate' || niveau === 'high' || types.some((t) => t !== 'debris');
    return {
      groupe: libelle,
      valeurs: {
        user_id: modele?.user_id ?? null,
        spot_id: lieu.id,
        started_at: lieu.debut,
        ended_at: lieu.fin,
        duration_minutes: duree,
        pollution_level: niveau,
        pollution_types: TYPES_POLLUTION.filter((t) => types.includes(t)), // ordre de l'enum, comme les données
        review_status: signale ? 'unreviewed' : 'not_flagged',
        updated_at: new Date(),
      },
      description:
        `${libelle}, ${debut.replace('T', ' ')}, ${duree} min, niveau ${NIVEAUX_FR[niveau]}, ` +
        `${types.length ? `${types.length} type${types.length > 1 ? 's' : ''}` : 'aucun type'}` +
        (modele?.display_name ? ` ; surfeur repris de la session la plus proche (${modele.display_name})` : ''),
    };
  },
};
