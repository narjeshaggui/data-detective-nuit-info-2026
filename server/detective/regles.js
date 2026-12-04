// =====================================================================
//  Les règles de contrôle, construites à partir de la configuration :
//  3 règles « certaines » (doublon, donnée manquante, valeur impossible)
//  et 1 règle « suspecte » (doublon probable), qui ne corrige jamais rien.
//  Chaque règle = un texte lisible + la requête SQL qui trouve les lignes
//  qui ne la respectent pas. La requête affichée est celle qui s'exécute.
// =====================================================================
import { ident, nombreSur } from './sql.js';

const ACTIVES = `statut <> 'ignoree'`;

// Référence courte d’une ligne : « #14 » (entier) ou « #3f2a9c1e » (fin d’un UUID : la fin, car des
// identifiants générés en série, comme ceux des données de Neptune, partagent souvent le même début)
export const ref = (id) => `#${typeof id === 'number' ? id : String(id).slice(-8)}`;
const texteSql = (t) => `'${String(t).replace(/'/g, "''")}'`;

export function construireRegles(config) {
  const T = ident(config.table);
  const ID = ident(config.id);
  // L'ordre d'arrivée des lignes : la première arrivée est l'originale, les suivantes sont les copies
  const ORDRE = ident(config.ordre ?? config.id);
  const el = config.libelles?.element ?? 'mesure';
  const El = el[0].toUpperCase() + el.slice(1);
  const regles = [];

  // 1. Doublon : la même ligne enregistrée plusieurs fois
  if (config.doublon?.length) {
    const cles = config.doublon.map(ident);
    regles.push({
      type: 'doublon',
      gravite: 'certaine',
      regle: `Une même ${el} (${config.doublon.join(', ')} identiques) ne doit être comptée qu’une seule fois.`,
      sql: `SELECT (ARRAY_AGG(${ID} ORDER BY ${ORDRE}, ${ID}))[1] AS original,
       ARRAY_AGG(${ID} ORDER BY ${ORDRE}, ${ID}) AS ids
FROM ${T}
WHERE ${ACTIVES}
GROUP BY ${cles.join(', ')}
HAVING COUNT(*) > 1`,
      versAnomalies: (lignes) =>
        lignes.flatMap((l) =>
          l.ids
            .filter((id) => id !== l.original)
            .map((id) => ({
              mesure_id: id,
              ids: l.ids,
              original: l.original,
              titre: `${El} ${ref(id)} : doublon de la ${el} ${ref(l.original)}`,
            })),
        ),
    });
  }

  // 2. Donnée manquante : un champ obligatoire est vide
  if (config.obligatoires?.length) {
    const cols = config.obligatoires.map(ident);
    regles.push({
      type: 'manquante',
      gravite: 'certaine',
      regle: `Une ${el} doit avoir : ${config.obligatoires.join(', ')}.`,
      sql: `SELECT ${ID} AS id,
       ARRAY_REMOVE(ARRAY[${cols.map((c) => `CASE WHEN ${c} IS NULL THEN '${c}' END`).join(', ')}], NULL) AS manquants
FROM ${T}
WHERE ${ACTIVES}
  AND (${cols.map((c) => `${c} IS NULL`).join(' OR ')})`,
      versAnomalies: (lignes) =>
        lignes.map((l) => ({
          mesure_id: l.id,
          ids: [l.id],
          titre: `${El} ${ref(l.id)} : ${l.manquants.join(', ')} manquant${l.manquants.length > 1 ? 's' : ''}`,
        })),
    });
  }

  // 3. Valeur impossible : hors des bornes, date dans le futur, ou incohérence entre colonnes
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
    // CURRENT_TIMESTAMP : valable pour une date (aujourd'hui reste permis) comme pour un horodatage
    conditions.push(`${c} > CURRENT_TIMESTAMP`);
    raisons.push(`CASE WHEN ${c} > CURRENT_TIMESTAMP THEN '${c} = ' || ${c} || ' (dans le futur)' END`);
  }
  // Conditions entre colonnes, écrites en SQL dans la configuration (code de l'équipe, jamais saisi par l'utilisateur)
  for (const { condition, raison } of config.incoherences ?? []) {
    conditions.push(`(${condition})`);
    raisons.push(`CASE WHEN ${condition} THEN ${texteSql(raison)} END`);
  }
  if (conditions.length) {
    const textes = [
      ...Object.entries(config.bornes ?? {}).map(([c, [a, b]]) => `${c} entre ${a} et ${b}`),
      ...(config.pasDansLeFutur ?? []).map((c) => `${c} pas dans le futur`),
      ...(config.incoherences ?? []).map((i) => i.regle),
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
        lignes.map((l) => ({ mesure_id: l.id, ids: [l.id], titre: `${El} ${ref(l.id)} : ${l.raisons.join(', ')}` })),
    });
  }

  // 4. Doublon probable (SOUPÇON) : mêmes clés, et une colonne (par défaut la valeur) presque identique.
  //    Gravité « suspecte » : jamais de correction proposée, ne change jamais le classement.
  //    Les paires exactement identiques sont déjà traitées par la règle 1 : elles sont exclues ici.
  const qd = config.quasiDoublon;
  if (qd?.cles?.length) {
    const P = ident(qd.colonne ?? config.valeur);
    const tol = nombreSur(qd.tolerance);
    const egalites = qd.cles.map(ident).map((c) => `a.${c} = b.${c}`);
    const pasExacte = config.doublon?.length
      ? `NOT (${config.doublon.map(ident).map((c) => `a.${c} IS NOT DISTINCT FROM b.${c}`).join(' AND ')})`
      : `a.${P} <> b.${P}`;
    regles.push({
      type: 'quasi_doublon',
      gravite: 'suspecte',
      regle:
        qd.regle ??
        `Deux ${el}s avec ${qd.cles.join(', ')} identiques et un ${P} qui diffère ` +
          `d’au plus ${tol} sont peut-être la même ${el}. Soupçon seulement : un humain doit confirmer.`,
      sql: `SELECT b.${ID} AS id, ARRAY_AGG(a.${ID} ORDER BY a.${ORDRE}, a.${ID}) AS proches
FROM ${T} a
JOIN ${T} b
  ON ${egalites.join('\n AND ')}
 AND (a.${ORDRE}, a.${ID}) < (b.${ORDRE}, b.${ID})
 AND ABS(a.${P} - b.${P}) <= ${tol}
 AND ${pasExacte}
WHERE a.${ACTIVES} AND b.${ACTIVES}
GROUP BY b.${ID}`,
      versAnomalies: (lignes) =>
        lignes.map((l) => ({
          mesure_id: l.id,
          ids: [...l.proches, l.id],
          titre: `${El} ${ref(l.id)} : presque identique à la ${el} ${l.proches.map(ref).join(', ')}`,
        })),
    });
  }

  return regles;
}
