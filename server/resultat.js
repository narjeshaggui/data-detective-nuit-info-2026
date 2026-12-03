// =====================================================================
//  Le calcul du RÉSULTAT affiché : l'indice de pollution des spots de Neptune.
//
//  Indice d'un spot = moyenne des niveaux de pollution signalés dans ses sessions
//  (score_pollution : none = 0, low = 1, moderate = 2, high = 3).
//
//  C'est LA fonction utilisée partout : par la page de l'application ET par
//  Data Detective pour simuler une correction. Une seule formule, une seule
//  requête : le résultat corrigé est donc calculé exactement comme l'original.
//
//  $1 = liste des sessions à écarter (vide pour le résultat réel).
// =====================================================================
export const REQUETE_CLASSEMENT = `SELECT sp.name || ' (' || sp.city || ')'              AS spot,
       ROUND(AVG(score_pollution(s.pollution_level)), 1)::float AS indice,
       COUNT(*)::int                                     AS nb_sessions,
       SUM(score_pollution(s.pollution_level))::int      AS somme
FROM surf_sessions s
JOIN spots sp ON sp.id = s.spot_id
WHERE s.statut <> 'ignoree'
  AND s.review_status <> 'rejected'
  AND NOT (s.id = ANY($1::uuid[]))
GROUP BY sp.id, sp.name, sp.city
ORDER BY indice DESC, spot`;

export async function calculerClassement(db, exclues = []) {
  const { rows } = await db.query(REQUETE_CLASSEMENT, [exclues]);
  return rows.map((ligne, i) => ({ rang: i + 1, ...ligne }));
}
