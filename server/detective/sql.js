// Les noms de tables et de colonnes viennent de la configuration et sont insérés
// dans le SQL : on n'accepte que des noms simples pour éviter toute injection.
export function ident(nom) {
  if (typeof nom !== 'string' || !/^[a-z_][a-z0-9_]*$/.test(nom)) {
    throw new Error(`Nom de table ou de colonne invalide dans la configuration : « ${nom} »`);
  }
  return nom;
}

export function nombreSur(n) {
  if (!Number.isFinite(n)) throw new Error(`Borne invalide dans la configuration : « ${n} »`);
  return n;
}
