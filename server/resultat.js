// =====================================================================
//  Le calcul du RÉSULTAT affiché par l'application : le classement des mers.
//
//  C'est LA fonction utilisée partout : par la page de l'application ET par
//  Data Detective pour simuler une correction. Une seule formule, une seule
//  requête : le résultat corrigé est donc calculé exactement comme l'original.
//
//  $1 = liste des mesures à écarter (vide pour le résultat réel).
// =====================================================================
export const REQUETE_CLASSEMENT = `SELECT mer,
       ROUND(AVG(niveau), 1)::float AS niveau_moyen,
       COUNT(niveau)::int           AS nb_mesures,
       SUM(niveau)::int             AS somme
FROM mesures
WHERE statut <> 'ignoree'
  AND NOT (id = ANY($1::int[]))
GROUP BY mer
HAVING COUNT(niveau) > 0
ORDER BY niveau_moyen DESC, mer`;

export async function calculerClassement(db, exclues = []) {
  const { rows } = await db.query(REQUETE_CLASSEMENT, [exclues]);
  return rows.map((ligne, i) => ({ rang: i + 1, ...ligne }));
}
