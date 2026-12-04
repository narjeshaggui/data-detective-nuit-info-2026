// =====================================================================
//  Ce que la page montre du résultat, partagé par la liste ET la carte :
//  les deux affichent toujours exactement les mêmes valeurs.
//  - normal : le classement réel de la base ;
//  - cas rejoués (démo) : le classement calculé avec eux (rien n'est enregistré) ;
//  - aperçu corrigé : le classement si les corrections certaines étaient acceptées.
// =====================================================================

// Score maximal d'une session (niveau « forte »)
export const INDICE_MAX = 3;

export const compterParGroupe = (liste) => {
  const m = new Map();
  for (const a of liste) m.set(a.groupe, (m.get(a.groupe) ?? 0) + 1);
  return m;
};

const depuisControle = (l) => ({ spot: l.groupe, indice: l.valeur, nb_sessions: l.nb, rang: l.rang });

export function resultatAffiche(classement, detective) {
  const verifie = detective.ouvert && !detective.cache;
  const base = detective.rejoue ? detective.controle.avant.map(depuisControle) : classement;
  const actuelParSpot = new Map(base.map((l) => [l.spot, l]));
  const lignes = detective.apercu
    ? detective.controle.apres.map((l) => ({ ...depuisControle(l), actuel: actuelParSpot.get(l.groupe) }))
    : base;
  const anomalies = verifie ? detective.controle.anomalies : [];
  return {
    verifie,
    lignes,
    anomaliesParSpot: compterParGroupe(anomalies),
    attenteParSpot: verifie ? compterParGroupe(detective.controle.en_attente) : new Map(),
    // Spots touchés par un cas rejoué (contour pointillé sur la carte)
    spotsRejoues: new Set(anomalies.filter((a) => a.origine === 'simulation').map((a) => a.groupe)),
    nbCorrections: anomalies.filter((a) => a.gravite !== 'suspecte').length,
  };
}

// Cliquer un spot (dans la liste ou sur la carte) : vérifier CE résultat, ou concentrer l'enquête sur lui
export function cliquerSpot(detective, spot) {
  if (detective.etat === 'en_cours') return;
  if (!detective.ouvert) return detective.verifier(spot);
  if (detective.cache) return;
  detective.setGroupe(detective.groupe === spot ? null : spot);
}
