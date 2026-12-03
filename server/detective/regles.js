// =====================================================================
//  Les règles de contrôle, construites à partir de la configuration :
//  3 règles « certaines » (doublon, donnée manquante, valeur impossible)
//  et 1 règle « suspecte » (doublon probable), qui ne corrige jamais rien.
//  Chaque règle = un texte lisible + la requête SQL qui trouve les lignes
//  qui ne la respectent pas. La requête affichée est celle qui s'exécute.
// =====================================================================
import { ident, nombreSur } from './sql.js';

const ACTIVES = `statut <> 'ignoree'`;

export function construireRegles(config) {
  const T = ident(config.table);
  const ID = ident(config.id);
  const regles = [];

  // 1. Doublon : la même mesure enregistrée plusieurs fois
  if (config.doublon?.length) {
    const cles = config.doublon.map(ident);
    regles.push({
      type: 'doublon',
      gravite: 'certaine',
      regle: `Une même mesure (${config.doublon.join(', ')} identiques) ne doit être comptée qu’une seule fois.`,
      sql: `SELECT MIN(${ID}) AS original, ARRAY_AGG(${ID} ORDER BY ${ID}) AS ids
FROM ${T}
WHERE ${ACTIVES}
GROUP BY ${cles.join(', ')}
HAVING COUNT(*) > 1`,
      versAnomalies: (lignes) =>
        lignes.flatMap((l) =>
          l.ids
            .filter((id) => id !== l.original)
            .map((id) => ({ mesure_id: id, ids: l.ids, titre: `Mesure #${id} : doublon de la mesure #${l.original}` })),
        ),
    });
  }

  // 2. Donnée manquante : un champ obligatoire est vide
  if (config.obligatoires?.length) {
    const cols = config.obligatoires.map(ident);
    regles.push({
      type: 'manquante',
      gravite: 'certaine',
      regle: `Une mesure doit avoir : ${config.obligatoires.join(', ')}.`,
      sql: `SELECT ${ID} AS id,
       ARRAY_REMOVE(ARRAY[${cols.map((c) => `CASE WHEN ${c} IS NULL THEN '${c}' END`).join(', ')}], NULL) AS manquants
FROM ${T}
WHERE ${ACTIVES}
  AND (${cols.map((c) => `${c} IS NULL`).join(' OR ')})`,
      versAnomalies: (lignes) =>
        lignes.map((l) => ({
          mesure_id: l.id,
          ids: [l.id],
          titre: `Mesure #${l.id} : ${l.manquants.join(', ')} manquant${l.manquants.length > 1 ? 's' : ''}`,
        })),
    });
  }

  // 3. Valeur impossible : hors des bornes, ou date dans le futur
  const conditions = [];
  const raisons = [];
  for (const [col, [min, max]] of Object.entries(config.bornes ?? {})) {
    const c = ident(col);
    const [a, b] = [nombreSur(min), nombreSur(max)];
    conditions.push(`${c} NOT BETWEEN ${a} AND ${b}`);
    raisons.push(`CASE WHEN ${c} NOT BETWEEN ${a} AND ${b} THEN '${c} = ' || ${c} || ' (attendu entre ${a} et ${b})' END`);
  }
  for (const col of config.pasDansLeFutur ?? []) {
    const c = ident(col);
    conditions.push(`${c} > CURRENT_DATE`);
    raisons.push(`CASE WHEN ${c} > CURRENT_DATE THEN '${c} = ' || ${c} || ' (dans le futur)' END`);
  }
  if (conditions.length) {
    const textes = [
      ...Object.entries(config.bornes ?? {}).map(([c, [a, b]]) => `${c} entre ${a} et ${b}`),
      ...(config.pasDansLeFutur ?? []).map((c) => `${c} pas dans le futur`),
    ];
    regles.push({
      type: 'incoherente',
      gravite: 'certaine',
      regle: `Une valeur doit être possible : ${textes.join(', ')}.`,
      sql: `SELECT ${ID} AS id,
       ARRAY_REMOVE(ARRAY[
         ${raisons.join(',\n         ')}
       ], NULL) AS raisons
FROM ${T}
WHERE ${ACTIVES}
  AND (${conditions.join('\n       OR ')})`,
      versAnomalies: (lignes) =>
        lignes.map((l) => ({ mesure_id: l.id, ids: [l.id], titre: `Mesure #${l.id} : ${l.raisons.join(', ')}` })),
    });
  }

  // 4. Doublon probable (SOUPÇON) : mêmes clés, niveau presque identique.
  //    Gravité « suspecte » : jamais de correction proposée, ne change jamais le classement.
  //    Les paires exactement identiques sont déjà traitées par la règle 1 (V <> V les exclut).
  const qd = config.quasiDoublon;
  if (qd?.cles?.length) {
    const V = ident(config.valeur);
    const tol = nombreSur(qd.tolerance);
    const egalites = qd.cles.map(ident).map((c) => `a.${c} = b.${c}`);
    regles.push({
      type: 'quasi_doublon',
      gravite: 'suspecte',
      regle:
        `Deux mesures avec ${qd.cles.join(', ')} identiques et un ${config.valeur} qui diffère ` +
        `d’au plus ${tol} sont peut-être la même mesure. Soupçon seulement : un humain doit confirmer.`,
      sql: `SELECT b.${ID} AS id, ARRAY_AGG(a.${ID} ORDER BY a.${ID}) AS proches
FROM ${T} a
JOIN ${T} b
  ON ${egalites.join('\n AND ')}
 AND a.${ID} < b.${ID}
 AND a.${V} <> b.${V}
 AND ABS(a.${V} - b.${V}) <= ${tol}
WHERE a.${ACTIVES} AND b.${ACTIVES}
GROUP BY b.${ID}`,
      versAnomalies: (lignes) =>
        lignes.map((l) => ({
          mesure_id: l.id,
          ids: [...l.proches, l.id],
          titre: `Mesure #${l.id} : presque identique à la mesure ${l.proches.map((p) => `#${p}`).join(', ')}`,
        })),
    });
  }

  return regles;
}
