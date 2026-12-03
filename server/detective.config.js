// =====================================================================
//  Configuration du module Data Detective pour CETTE application.
//  À l'intégration, c'est le seul fichier à adapter à la table de l'équipe.
// =====================================================================
import { calculerClassement, REQUETE_CLASSEMENT } from './resultat.js';

export const configDetective = {
  // La table contrôlée et ses colonnes clés
  table: 'mesures',
  id: 'id',
  groupe: 'mer', // ce qui est classé
  valeur: 'niveau', // ce qui est moyenné
  date: 'date_mesure', // la date d'une mesure (formulaire « Essayez vous-même »)

  // Le résultat affiché : la fonction de l'application (la même partout)
  calculer: calculerClassement,
  requeteResultat: REQUETE_CLASSEMENT,
  resultat: { groupe: 'mer', valeur: 'niveau_moyen', nb: 'nb_mesures', somme: 'somme' },
  regleCalcul:
    'Niveau moyen d’une mer = somme des niveaux ÷ nombre de mesures ayant un niveau. ' +
    'Les mesures écartées par une correction acceptée ne sont pas comptées.',

  // Les 3 règles de contrôle (une par type de problème cité dans le défi)
  doublon: ['mer', 'station', 'polluant', 'niveau', 'date_mesure'],
  obligatoires: ['niveau', 'latitude', 'longitude', 'date_mesure'],
  bornes: { niveau: [0, 100], latitude: [-90, 90], longitude: [-180, 180] },
  pasDansLeFutur: ['date_mesure'],

  // Règle « suspecte » : doublon probable (jamais corrigé automatiquement).
  // TOLÉRANCE = 1 point d'indice : le niveau est un entier de 0 à 100, donc 1 point est le
  // plus petit écart possible (arrondi ou ressaisie). Au-delà, deux mesures différentes du
  // même jour au même endroit deviennent plausibles et le soupçon perd son sens.
  quasiDoublon: {
    cles: ['mer', 'station', 'polluant', 'date_mesure', 'latitude', 'longitude'],
    tolerance: 1.0,
  },

  // Affichage
  libelles: { groupe: 'Mer', valeur: 'Niveau', resultat: 'Niveau moyen' },
  etiquette: 'station', // la colonne qui nomme une mesure dans les explications (« la mesure #14 (Golfe de Gabès) »)
  colonnes: [
    { cle: 'station', libelle: 'Station' },
    { cle: 'polluant', libelle: 'Polluant' },
    { cle: 'niveau', libelle: 'Niveau', nombre: true },
    { cle: 'latitude', libelle: 'Lat.', nombre: true },
    { cle: 'longitude', libelle: 'Long.', nombre: true },
    { cle: 'date_mesure', libelle: 'Date' },
  ],

  // Ce que le contrôle ne peut PAS détecter (l'honnêteté renforce la confiance)
  limites: [
    'Une valeur plausible mais fausse (par exemple 55 au lieu de 45) passe toutes les règles.',
    'Une erreur systématique de capteur (toutes ses mesures décalées) n’est pas détectée.',
    'Une mesure absente en entier (aucune ligne dans la base) n’est pas détectée.',
    'La source elle-même peut être erronée : le contrôle vérifie la cohérence, pas la vérité.',
    'Le contrôle propose, c’est l’humain qui décide.',
  ],
};
