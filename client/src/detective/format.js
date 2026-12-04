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

// Référence courte d’une ligne : « #14 » (entier) ou « #3f2a9c1e » (fin d’un UUID : la fin, car des
// identifiants générés en série, comme ceux des données de Neptune, partagent souvent le même début)
export const ref = (id) => `#${typeof id === 'number' ? id : String(id).slice(-8)}`;
// Le nom d'une ligne contrôlée, donné par la configuration du serveur (« session » pour Neptune)
export const element = (controle) => controle?.libelles?.element ?? 'mesure';
export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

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
  doublon: 'Cette session est enregistrée deux fois : elle est comptée en trop dans la moyenne. La correction est certaine : on n’en garde qu’une.',
  manquante: 'Il manque une information : la session ne peut pas être exploitée correctement.',
  incoherente: 'Cette session ne peut pas exister telle quelle : elle fausse le calcul. Si elle est pourtant juste, laissez-la à vérifier.',
  quasi_doublon:
    'Même surfeur, même spot, et un début à quelques minutes d’écart : c’est peut-être la même session envoyée deux fois. Ce n’est qu’un soupçon.',
};

// Motifs proposés en un clic (l'utilisateur peut toujours écrire le sien)
export const SUGGESTIONS = {
  doublon: ['Formulaire envoyé deux fois', 'Saisie en double'],
  manquante: ['Types de pollution non renseignés', 'À compléter par le surfeur'],
  incoherente: ['Erreur de saisie', 'Date ou durée impossible', 'À confirmer avec le surfeur'],
  quasi_doublon: ['À confirmer avec le surfeur', 'Deux sessions distinctes'],
};

export const TYPES_INJECTION = [
  { id: 'doublon', libelle: 'Un doublon' },
  { id: 'manquante', libelle: 'Une donnée manquante' },
  { id: 'incoherente', libelle: 'Une valeur impossible' },
  { id: 'mystere', libelle: 'Mystère : trouvez l’erreur' },
];
