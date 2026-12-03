// Outils d'affichage et textes du module.
export const nombre = (n) =>
  n == null ? '—' : n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const ecart = (avant, apres) => {
  if (avant == null || apres == null) return '—';
  const d = Math.round((apres - avant) * 10) / 10;
  if (d === 0) return '0';
  return `${d > 0 ? '+' : '−'}${nombre(Math.abs(d))}`;
};

export const dateHeure = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export const pluriel = (n, mot, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

export const LIBELLES_TYPE = {
  doublon: 'Doublon',
  manquante: 'Donnée manquante',
  incoherente: 'Valeur impossible',
  quasi_doublon: 'Doublon probable',
};

// Certaine : la correction est objectivement juste. Suspecte : un soupçon, jamais corrigé automatiquement.
export const LIBELLES_GRAVITE = {
  certaine: 'Anomalie certaine',
  suspecte: 'Soupçon, à confirmer',
};

// Une phrase simple, compréhensible sans connaître la technique
export const EXPLICATIONS = {
  doublon: 'Cette mesure est enregistrée deux fois : elle est comptée en trop dans la moyenne. La correction est certaine : on n’en garde qu’une.',
  manquante: 'Il manque une information : la mesure ne peut pas être exploitée correctement.',
  incoherente: 'Cette valeur ne peut pas exister : elle fausse le calcul. Si elle est pourtant juste, laissez-la à vérifier.',
  quasi_doublon:
    'Même station, même jour, même endroit, et un niveau presque identique : c’est peut-être la même mesure saisie deux fois. Ce n’est qu’un soupçon.',
};

// Motifs proposés en un clic (l'utilisateur peut toujours écrire le sien)
export const SUGGESTIONS = {
  doublon: ['Saisie en double', 'Double envoi du capteur'],
  manquante: ['Mesure non transmise', 'À compléter par la station'],
  incoherente: ['Erreur de saisie', 'Capteur défaillant', 'À confirmer avec la station'],
  quasi_doublon: ['À confirmer avec la station', 'Deux prélèvements distincts'],
};

export const TYPES_INJECTION = [
  { id: 'doublon', libelle: 'Un doublon' },
  { id: 'manquante', libelle: 'Une valeur manquante' },
  { id: 'incoherente', libelle: 'Une valeur impossible' },
  { id: 'mystere', libelle: 'Mystère : trouvez l’erreur' },
];
